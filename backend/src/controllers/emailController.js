import Email from '../models/Email.js';
import Notification from '../models/Notification.js';
import { createNotificationAndEmit } from '../utils/notificationHelper.js';
import { getUserByEmail, getUsersMap } from '../utils/userStore.js';
import { detectSpam } from '../utils/spamDetector.js';
import { buildEmailExportPayload } from '../utils/emailExporter.js';
import { summarizeEmailConversation } from '../utils/emailSummarizer.js';

// Format a date into a short HH:MM time string
const formatEmailTime = (dateObj) => {
  const d = new Date(dateObj);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

// Format a date as "Today, HH:MM" or "Mon DD, YYYY"
const formatEmailDate = (dateObj) => {
  const d = new Date(dateObj);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) {
    return `Today, ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

// Escape special regex characters in a string
const escapeRegExp = (string) => {
  return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

// Strip leading Re:/Fwd:/FW: prefixes from an email subject
const normalizeSubject = (subj) => {
  return (subj || '').replace(/^(\s*(Re|Fwd|FW):\s*)+/i, '').trim();
};

// Send an internal email, link it to a thread, and notify the recipient
export const sendEmail = async (req, res) => {
  try {
    const { to, subject, body, attachments = [], category = 'Direct Mail', threadId, replyTo, draftId, scheduledAt } = req.body;

    if (!to || !to.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Recipient email address is required.'
      });
    }

    if (!subject || !subject.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Email subject is required.'
      });
    }

    if (!body || !body.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Email body message is required.'
      });
    }

    const cleanTo = to.toLowerCase().trim();

    const recipientUser = await getUserByEmail(cleanTo, req.firebaseToken);
    if (!recipientUser) {
      return res.status(404).json({
        success: false,
        message: `Recipient is not registered`
      });
    }

    const snippetText = body.trim().replace(/\s+/g, ' ');
    const snippet = snippetText.length > 90 ? `${snippetText.slice(0, 90)}...` : snippetText;

    if (Array.isArray(attachments) && attachments.length > 0) {
      const totalSize = attachments.reduce((sum, a) => sum + (Number(a.size) || 0), 0);
      if (totalSize > 12 * 1024 * 1024) {
        return res.status(400).json({
          success: false,
          message: 'Total attachments size cannot exceed 12MB per email'
        });
      }
    }

    const validAttachments = Array.isArray(attachments)
      ? attachments.map((att) => ({
        name: att.name || 'attachment',
        size: Number(att.size) || 0,
        type: att.type || 'application/octet-stream',
        data: att.data || ''
      }))
      : [];

    const isSelfSend = req.user._id.toString() === recipientUser._id.toString();

    let resolvedThreadId = null;
    let resolvedReplyTo = null;

    if (replyTo) {
      const parent = await Email.findById(replyTo);
      if (parent) {
        resolvedReplyTo = parent._id;
        resolvedThreadId = parent.threadId || parent._id;
      }
    } else if (threadId) {
      resolvedThreadId = threadId;
    }

    if (!resolvedThreadId) {
      const cleanSubject = normalizeSubject(subject);
      const existingThreadEmail = await Email.findOne({
        isDraft: { $ne: true },
        $or: [
          { sender: req.user._id, recipient: recipientUser._id },
          { sender: recipientUser._id, recipient: req.user._id }
        ],
        subject: new RegExp('^(\\s*(Re|Fwd|FW):\\s*)*' + escapeRegExp(cleanSubject) + '$', 'i')
      }).sort({ createdAt: 1 });

      if (existingThreadEmail) {
        resolvedThreadId = existingThreadEmail.threadId || existingThreadEmail._id;
      }
    }

    let scheduleDate = null;
    if (scheduledAt) {
      scheduleDate = new Date(scheduledAt);
      if (Number.isNaN(scheduleDate.getTime())) {
        return res.status(400).json({
          success: false,
          message: 'Invalid scheduled date and time.'
        });
      }
      if (scheduleDate.getTime() <= Date.now()) {
        return res.status(400).json({
          success: false,
          message: 'Scheduled date and time must be in the future.'
        });
      }
    }

    const isScheduledEmail = Boolean(scheduleDate);
    const cleanSenderEmail = (req.user.email || '').toLowerCase().trim();
    const isKnownSpamSender = !isScheduledEmail
      ? Boolean(
          await Email.exists({
            recipient: recipientUser._id,
            senderEmail: cleanSenderEmail,
            isSpamByRecipient: true
          })
        )
      : false;
    const spamCheck = isScheduledEmail ? { isSpam: false, reason: '' } : detectSpam({ subject, body });
    const shouldFlagSpam = !isScheduledEmail && (isKnownSpamSender || spamCheck.isSpam);
    const resolvedSpamReason = isKnownSpamSender
      ? 'Sender previously marked as spam'
      : (spamCheck.isSpam ? spamCheck.reason : '');

    const newEmail = await Email.create({
      sender: req.user._id,
      senderName: req.user.name,
      senderEmail: req.user.email,
      recipient: recipientUser._id,
      recipientName: recipientUser.name,
      recipientEmail: recipientUser.email,
      subject: subject.trim(),
      body: body.trim(),
      snippet,
      attachments: validAttachments,
      category: category.trim() || 'Work',
      threadId: resolvedThreadId,
      replyTo: resolvedReplyTo,
      isRead: false,
      isStarredBySender: false,
      isStarredByRecipient: false,
      deletedByRecipient: false,
      deletedBySender: false,
      isSpamByRecipient: shouldFlagSpam,
      spamReason: resolvedSpamReason,
      spamDetectedAt: shouldFlagSpam ? new Date() : null,
      isScheduled: isScheduledEmail,
      scheduledAt: scheduleDate,
      scheduleStatus: isScheduledEmail ? 'pending' : 'none',
      sentAt: isScheduledEmail ? null : new Date()
    });

    if (!resolvedThreadId) {
      newEmail.threadId = newEmail._id;
      await newEmail.save();
    }

    if (draftId) {
      await Email.deleteOne({ _id: draftId, sender: req.user._id, isDraft: true });
    }

    const io = req.app.get('io');

    if (isScheduledEmail) {
      return res.status(201).json({
        success: true,
        message: `Email scheduled for ${scheduleDate.toLocaleString()}`,
        email: {
          id: newEmail._id,
          threadId: newEmail.threadId,
          replyTo: newEmail.replyTo,
          sender: newEmail.senderName,
          senderEmail: newEmail.senderEmail,
          recipient: newEmail.recipientName,
          recipientEmail: newEmail.recipientEmail,
          subject: newEmail.subject,
          body: newEmail.body,
          snippet: newEmail.snippet,
          attachments: newEmail.attachments,
          category: newEmail.category,
          time: formatEmailTime(scheduleDate),
          date: formatEmailDate(scheduleDate),
          createdAt: newEmail.createdAt,
          updatedAt: newEmail.updatedAt,
          sentAt: null,
          displayDate: scheduleDate,
          unread: false,
          starred: false,
          folder: 'scheduled',
          isScheduled: true,
          scheduledAt: scheduleDate,
          scheduleStatus: 'pending',
          isSent: false,
          canDelete: true
        }
      });
    }

    if (!newEmail.isSpamByRecipient) {
      await createNotificationAndEmit(io, {
        userId: recipientUser._id,
        title: `New Email from ${req.user.name}`,
        message: `${req.user.name} sent you an email: "${subject.trim()}"`,
        type: 'email',
        relatedEmail: newEmail._id,
        unread: true
      });
    }

    if (io) {
      io.to(recipientUser._id.toString()).emit('new_email', {
        id: newEmail._id,
        threadId: newEmail.threadId,
        sender: newEmail.senderName,
        senderEmail: newEmail.senderEmail,
        subject: newEmail.subject,
        snippet: newEmail.snippet,
        isSpam: newEmail.isSpamByRecipient,
        createdAt: newEmail.createdAt
      });
    }

    if (!isSelfSend) {
      await createNotificationAndEmit(io, {
        userId: req.user._id,
        title: 'Email Sent Successfully',
        message: `Message "${subject.trim()}" was successfully delivered to ${recipientUser.name} (${recipientUser.email}).`,
        type: 'email',
        relatedEmail: newEmail._id,
        unread: false
      });
    }

    return res.status(201).json({
      success: true,
      message: `Email successfully delivered to ${recipientUser.name} (${recipientUser.email})`,
      email: {
        id: newEmail._id,
        threadId: newEmail.threadId,
        replyTo: newEmail.replyTo,
        sender: newEmail.senderName,
        senderEmail: newEmail.senderEmail,
        recipient: newEmail.recipientName,
        recipientEmail: newEmail.recipientEmail,
        subject: newEmail.subject,
        body: newEmail.body,
        snippet: newEmail.snippet,
        attachments: newEmail.attachments,
        category: newEmail.category,
        time: formatEmailTime(newEmail.sentAt || newEmail.createdAt),
        date: formatEmailDate(newEmail.sentAt || newEmail.createdAt),
        createdAt: newEmail.createdAt,
        updatedAt: newEmail.updatedAt,
        sentAt: newEmail.sentAt || newEmail.createdAt,
        displayDate: newEmail.sentAt || newEmail.createdAt,
        unread: !newEmail.isRead,
        starred: false,
        folder: 'sent',
        isSpam: Boolean(newEmail.isSpamByRecipient),
        spamReason: newEmail.spamReason || '',
        isScheduled: false,
        isSent: true,
        canDelete: false
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Server error while sending email'
    });
  }
};

// Fetch emails for a specific folder (inbox, sent, starred, trash, or all)
export const getEmails = async (req, res) => {
  try {
    const { folder = 'inbox' } = req.query;
    const userId = req.user._id;

    let query = {};

    if (folder === 'inbox') {
      query = {
        recipient: userId,
        isDraft: { $ne: true },
        isScheduled: { $ne: true },
        isSpamByRecipient: { $ne: true },
        deletedByRecipient: false,
        permanentlyDeletedByRecipient: { $ne: true }
      };
    } else if (folder === 'sent') {
      query = {
        sender: userId,
        isDraft: { $ne: true },
        isScheduled: { $ne: true },
        scheduleStatus: { $ne: 'cancelled' }
      };
    } else if (folder === 'drafts') {
      query = {
        sender: userId,
        isDraft: true
      };
    } else if (folder === 'scheduled') {
      query = {
        sender: userId,
        isDraft: { $ne: true },
        isScheduled: true,
        scheduleStatus: { $in: ['pending', 'processing', 'failed'] }
      };
    } else if (folder === 'spam') {
      query = {
        recipient: userId,
        isDraft: { $ne: true },
        isScheduled: { $ne: true },
        isSpamByRecipient: true,
        deletedByRecipient: false,
        permanentlyDeletedByRecipient: { $ne: true }
      };
    } else if (folder === 'starred') {
      query = {
        $or: [
          { recipient: userId, isDraft: { $ne: true }, isScheduled: { $ne: true }, isSpamByRecipient: { $ne: true }, isStarredByRecipient: true, deletedByRecipient: false, permanentlyDeletedByRecipient: { $ne: true } },
          { sender: userId, isDraft: { $ne: true }, isScheduled: { $ne: true }, isStarredBySender: true }
        ]
      };
    } else if (folder === 'trash') {
      query = {
        recipient: userId,
        isDraft: { $ne: true },
        isScheduled: { $ne: true },
        deletedByRecipient: true,
        permanentlyDeletedByRecipient: { $ne: true }
      };
    } else {
      query = {
        $or: [
          { recipient: userId, isDraft: { $ne: true }, isScheduled: { $ne: true }, permanentlyDeletedByRecipient: { $ne: true } },
          { sender: userId, scheduleStatus: { $ne: 'cancelled' } }
        ]
      };
    }

    const sortField = folder === 'drafts'
      ? { updatedAt: -1 }
      : folder === 'scheduled'
        ? { scheduledAt: 1 }
        : { sentAt: -1, createdAt: -1 };
    const emails = await Email.find(query).sort(sortField);
    const emailUserIds = emails.flatMap((e) => [e.sender?.toString(), e.recipient?.toString()]).filter(Boolean);
    const usersMap = await getUsersMap(emailUserIds, req.firebaseToken);

    const formatted = emails.map((e) => {
      const isSentByMe = e.sender.toString() === userId.toString();
      const isStarred = isSentByMe ? e.isStarredBySender : e.isStarredByRecipient;
      const senderUser = usersMap.get(e.sender?.toString());
      const recipientUser = e.recipient ? usersMap.get(e.recipient?.toString()) : null;

      let emailFolder = 'inbox';
      if (e.isDraft) {
        emailFolder = 'drafts';
      } else if (e.isScheduled && e.scheduleStatus !== 'sent') {
        emailFolder = 'scheduled';
      } else if (isSentByMe && (folder === 'sent' || e.recipient.toString() !== userId.toString())) {
        emailFolder = 'sent';
      } else if (e.deletedByRecipient) {
        emailFolder = 'trash';
      } else if (e.isSpamByRecipient) {
        emailFolder = 'spam';
      }

      const displayDate = e.isDraft
        ? (e.updatedAt || e.createdAt)
        : e.isScheduled && e.scheduledAt
          ? e.scheduledAt
          : (e.sentAt || e.createdAt);

      return {
        id: e._id,
        threadId: e.threadId || e._id,
        replyTo: e.replyTo || null,
        sender: e.senderName,
        senderEmail: e.senderEmail,
        senderAvatar: senderUser?.avatar || '',
        recipient: e.recipientName || '',
        recipientEmail: e.recipientEmail || '',
        recipientAvatar: recipientUser?.avatar || '',
        subject: e.subject || '',
        body: e.body || '',
        snippet: e.snippet || '',
        attachments: e.attachments || [],
        category: e.category || 'General',
        time: formatEmailTime(displayDate),
        date: formatEmailDate(displayDate),
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
        sentAt: e.sentAt || null,
        displayDate,
        unread: (e.isDraft || e.isScheduled) ? false : (isSentByMe ? false : !e.isRead),
        starred: isStarred,
        folder: emailFolder,
        isDraft: Boolean(e.isDraft),
        isScheduled: Boolean(e.isScheduled && e.scheduleStatus !== 'sent'),
        scheduledAt: e.scheduledAt || null,
        scheduleStatus: e.scheduleStatus || 'none',
        scheduleError: e.scheduleError || '',
        isSpam: Boolean(e.isSpamByRecipient),
        spamReason: e.spamReason || '',
        isSent: (e.isDraft || e.isScheduled) ? false : isSentByMe,
        canDelete: (e.isDraft || e.isScheduled) ? true : !isSentByMe
      };
    });

    return res.status(200).json({
      success: true,
      count: formatted.length,
      emails: formatted
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch emails'
    });
  }
};

// Fetch all emails in a conversation thread and mark unread ones as read
export const getEmailThread = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const baseEmail = await Email.findById(id);
    if (!baseEmail) {
      return res.status(404).json({
        success: false,
        message: 'Email not found.'
      });
    }

    const isParticipant =
      baseEmail.sender.toString() === userId.toString() ||
      baseEmail.recipient.toString() === userId.toString();

    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to view this thread.'
      });
    }

    const targetThreadId = baseEmail.threadId || baseEmail._id;
    const cleanSubject = normalizeSubject(baseEmail.subject);

    const threadEmails = await Email.find({
      isDraft: { $ne: true },
      isScheduled: { $ne: true },
      $or: [
        { threadId: targetThreadId },
        { _id: targetThreadId },
        {
          $or: [
            { sender: baseEmail.sender, recipient: baseEmail.recipient },
            { sender: baseEmail.recipient, recipient: baseEmail.sender }
          ],
          subject: new RegExp('^(\\s*(Re|Fwd|FW):\\s*)*' + escapeRegExp(cleanSubject) + '$', 'i')
        }
      ]
    }).sort({ createdAt: 1 });

    const unreadIds = threadEmails
      .filter((e) => e.recipient.toString() === userId.toString() && !e.isRead)
      .map((e) => e._id);

    if (unreadIds.length > 0) {
      await Email.updateMany({ _id: { $in: unreadIds } }, { $set: { isRead: true } });
    }

    const threadUserIds = threadEmails.flatMap((e) => [e.sender?.toString(), e.recipient?.toString()]);
    const threadUsersMap = await getUsersMap(threadUserIds, req.firebaseToken);

    const sortedThreadEmails = [...threadEmails].sort(
      (a, b) => new Date(a.sentAt || a.createdAt) - new Date(b.sentAt || b.createdAt)
    );

    const formatted = sortedThreadEmails.map((e, index) => {
      const isSentByMe = e.sender.toString() === userId.toString();
      const isStarred = isSentByMe ? e.isStarredBySender : e.isStarredByRecipient;
      const senderUser = threadUsersMap.get(e.sender?.toString());
      const recipientUser = threadUsersMap.get(e.recipient?.toString());
      const msgDisplayDate = e.isDraft
        ? (e.updatedAt || e.createdAt)
        : (e.isScheduled && e.scheduledAt)
          ? e.scheduledAt
          : (e.sentAt || e.createdAt);

      return {
        id: e._id,
        threadId: e.threadId || targetThreadId,
        replyTo: e.replyTo || null,
        index: index + 1,
        isOriginal: index === 0,
        isLatest: index === sortedThreadEmails.length - 1,
        sender: e.senderName,
        senderEmail: e.senderEmail,
        senderAvatar: senderUser?.avatar || '',
        recipient: e.recipientName,
        recipientEmail: e.recipientEmail,
        recipientAvatar: recipientUser?.avatar || '',
        subject: e.subject,
        body: e.body,
        snippet: e.snippet,
        attachments: e.attachments || [],
        category: e.category || 'Direct Mail',
        time: formatEmailTime(msgDisplayDate),
        date: formatEmailDate(msgDisplayDate),
        createdAt: e.createdAt,
        updatedAt: e.updatedAt,
        sentAt: e.sentAt || null,
        displayDate: msgDisplayDate,
        unread: isSentByMe ? false : (unreadIds.some((uid) => uid.toString() === e._id.toString()) ? false : !e.isRead),
        starred: isStarred,
        isMe: isSentByMe,
        folder: isSentByMe ? 'sent' : (e.deletedByRecipient ? 'trash' : (e.isSpamByRecipient ? 'spam' : 'inbox')),
        isSpam: Boolean(e.isSpamByRecipient),
        spamReason: e.spamReason || '',
        canDelete: !isSentByMe
      };
    });

    return res.status(200).json({
      success: true,
      threadId: targetThreadId,
      subject: baseEmail.subject,
      normalizedSubject: cleanSubject,
      count: formatted.length,
      thread: formatted
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch email thread'
    });
  }
};

// Move a received email to trash, or permanently delete it if already trashed
export const deleteEmail = async (req, res) => {
  try {
    const { id } = req.params;
    const { permanent } = req.query;
    const email = await Email.findById(id);

    if (!email) {
      return res.status(404).json({
        success: false,
        message: 'Email not found.'
      });
    }

    const userId = req.user._id.toString();

    if (email.isDraft && email.sender.toString() === userId) {
      await Email.deleteOne({ _id: id });
      return res.status(200).json({
        success: true,
        action: 'permanent',
        message: 'Draft discarded.'
      });
    }

    if (email.isScheduled && email.scheduleStatus !== 'sent' && email.sender.toString() === userId) {
      await Email.deleteOne({ _id: id });
      return res.status(200).json({
        success: true,
        action: 'permanent',
        message: 'Scheduled email cancelled.'
      });
    }

    if (email.sender.toString() === userId) {
      return res.status(403).json({
        success: false,
        message: 'Compliance Policy: Sent emails cannot be deleted once sent. They are preserved as a permanent communication record.'
      });
    }

    if (email.recipient.toString() === userId) {

      if (email.deletedByRecipient || permanent === 'true') {
        email.permanentlyDeletedByRecipient = true;
        await email.save();
        return res.status(200).json({
          success: true,
          action: 'permanent',
          message: 'Email permanently deleted from trash.'
        });
      }

      email.deletedByRecipient = true;
      await email.save();
      return res.status(200).json({
        success: true,
        action: 'trash',
        message: 'Email moved to trash.'
      });
    }

    return res.status(403).json({
      success: false,
      message: 'You are not authorized to delete this email.'
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to delete email'
    });
  }
};

// Restore a trashed email back to the recipient's inbox
export const restoreEmail = async (req, res) => {
  try {
    const { id } = req.params;
    const email = await Email.findById(id);

    if (!email) {
      return res.status(404).json({
        success: false,
        message: 'Email not found.'
      });
    }

    const userId = req.user._id.toString();
    if (email.recipient.toString() === userId) {
      email.deletedByRecipient = false;
      email.permanentlyDeletedByRecipient = false;
      email.isSpamByRecipient = false;
      email.spamReason = '';
      email.spamDetectedAt = null;
      await email.save();
      return res.status(200).json({
        success: true,
        message: 'Email restored to inbox.'
      });
    }

    return res.status(403).json({
      success: false,
      message: 'You are not authorized to restore this email.'
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to restore email'
    });
  }
};

// Permanently purge all emails currently in the user's trash
export const emptyTrash = async (req, res) => {
  try {
    const userId = req.user._id;
    const result = await Email.updateMany(
      { recipient: userId, deletedByRecipient: true },
      { $set: { permanentlyDeletedByRecipient: true } }
    );

    return res.status(200).json({
      success: true,
      message: `Trash emptied successfully. ${result.modifiedCount} email(s) permanently purged.`
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to empty trash'
    });
  }
};

// Toggle the starred flag on an email for the sender or recipient
export const toggleStarEmail = async (req, res) => {
  try {
    const { id } = req.params;
    const email = await Email.findById(id);

    if (!email) {
      return res.status(404).json({
        success: false,
        message: 'Email not found.'
      });
    }

    const userId = req.user._id.toString();

    if (email.isDraft && email.sender.toString() === userId) {
      await Email.deleteOne({ _id: id });
      return res.status(200).json({
        success: true,
        action: 'permanent',
        message: 'Draft discarded.'
      });
    }

    if (email.isScheduled && email.scheduleStatus !== 'sent' && email.sender.toString() === userId) {
      await Email.deleteOne({ _id: id });
      return res.status(200).json({
        success: true,
        action: 'permanent',
        message: 'Scheduled email cancelled.'
      });
    }

    if (email.sender.toString() === userId) {
      email.isStarredBySender = !email.isStarredBySender;
    }
    if (email.recipient.toString() === userId) {
      email.isStarredByRecipient = !email.isStarredByRecipient;
    }

    await email.save();

    const isStarred = email.sender.toString() === userId ? email.isStarredBySender : email.isStarredByRecipient;

    return res.status(200).json({
      success: true,
      starred: isStarred
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to toggle star'
    });
  }
};

// Mark a received email as read
export const markEmailRead = async (req, res) => {
  try {
    const { id } = req.params;
    const email = await Email.findById(id);

    if (!email) {
      return res.status(404).json({
        success: false,
        message: 'Email not found.'
      });
    }

    if (email.recipient.toString() === req.user._id.toString()) {
      email.isRead = true;
      await email.save();
    }

    return res.status(200).json({
      success: true,
      message: 'Email marked as read'
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to mark email as read'
    });
  }
};

// Check if a recipient email address belongs to a registered user
export const checkRecipient = async (req, res) => {
  try {
    const { email } = req.query;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email query parameter required.' });
    }

    const cleanEmail = email.toLowerCase().trim();
    const user = await getUserByEmail(cleanEmail, req.firebaseToken);

    if (!user) {
      return res.status(200).json({
        success: true,
        exists: false,
        message: `User not registered`
      });
    }

    return res.status(200).json({
      success: true,
      exists: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to check recipient'
    });
  }
};

// Create or update a draft email for the current user
export const saveDraft = async (req, res) => {
  try {
    const targetDraftId = req.params.id || req.body.draftId || null;
    const { to = '', subject = '', body = '', attachments = [], category = 'Direct Mail', threadId = null, replyTo = null } = req.body;

    const cleanTo = (to || '').toLowerCase().trim();
    const cleanSubject = (subject || '').trim();
    const cleanBody = (body || '').trim();

    if (!cleanTo && !cleanSubject && !cleanBody && (!Array.isArray(attachments) || attachments.length === 0)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot save an empty draft.'
      });
    }

    if (Array.isArray(attachments) && attachments.length > 0) {
      const totalSize = attachments.reduce((sum, a) => sum + (Number(a.size) || 0), 0);
      if (totalSize > 12 * 1024 * 1024) {
        return res.status(400).json({
          success: false,
          message: 'Total attachments size cannot exceed 12MB per draft'
        });
      }
    }

    const validAttachments = Array.isArray(attachments)
      ? attachments.map((att) => ({
          name: att.name || 'attachment',
          size: Number(att.size) || 0,
          type: att.type || 'application/octet-stream',
          data: att.data || ''
        }))
      : [];

    let recipientUser = null;
    if (cleanTo) {
      recipientUser = await getUserByEmail(cleanTo, req.firebaseToken).catch(() => null);
    }

    const snippetText = cleanBody.replace(/\s+/g, ' ');
    const snippet = snippetText.length > 90 ? `${snippetText.slice(0, 90)}...` : snippetText;

    let draft;
    if (targetDraftId) {
      draft = await Email.findOne({ _id: targetDraftId, sender: req.user._id, isDraft: true });
      if (!draft) {
        return res.status(404).json({
          success: false,
          message: 'Draft not found.'
        });
      }
      draft.recipient = recipientUser ? recipientUser._id : '';
      draft.recipientName = recipientUser ? recipientUser.name : '';
      draft.recipientEmail = cleanTo;
      draft.subject = cleanSubject;
      draft.body = body || '';
      draft.snippet = snippet;
      draft.attachments = validAttachments;
      draft.category = (category || 'Direct Mail').trim() || 'Direct Mail';
      if (threadId) draft.threadId = threadId;
      if (replyTo) draft.replyTo = replyTo;
      await draft.save();
    } else {
      draft = await Email.create({
        sender: req.user._id,
        senderName: req.user.name,
        senderEmail: req.user.email,
        recipient: recipientUser ? recipientUser._id : '',
        recipientName: recipientUser ? recipientUser.name : '',
        recipientEmail: cleanTo,
        subject: cleanSubject,
        body: body || '',
        snippet,
        attachments: validAttachments,
        category: (category || 'Direct Mail').trim() || 'Direct Mail',
        threadId: threadId || undefined,
        replyTo: replyTo || undefined,
        isDraft: true,
        isRead: true
      });
    }

    const displayDate = draft.updatedAt || draft.createdAt;

    return res.status(targetDraftId ? 200 : 201).json({
      success: true,
      message: 'Draft saved',
      draft: {
        id: draft._id,
        threadId: draft.threadId || draft._id,
        replyTo: draft.replyTo || null,
        sender: draft.senderName,
        senderEmail: draft.senderEmail,
        recipient: draft.recipientName || '',
        recipientEmail: draft.recipientEmail || '',
        subject: draft.subject || '',
        body: draft.body || '',
        snippet: draft.snippet || '',
        attachments: draft.attachments || [],
        category: draft.category || 'Direct Mail',
        time: formatEmailTime(displayDate),
        date: formatEmailDate(displayDate),
        createdAt: draft.createdAt,
        updatedAt: draft.updatedAt,
        sentAt: null,
        displayDate,
        unread: false,
        starred: draft.isStarredBySender || false,
        folder: 'drafts',
        isDraft: true,
        isSent: false,
        canDelete: true
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to save draft'
    });
  }
};

// Mark or unmark a received email as spam
export const toggleSpamEmail = async (req, res) => {
  try {
    const { id } = req.params;
    const { isSpam, reason } = req.body || {};
    const email = await Email.findById(id);

    if (!email) {
      return res.status(404).json({
        success: false,
        message: 'Email not found.'
      });
    }

    const userId = req.user._id.toString();
    if (email.recipient.toString() !== userId) {
      return res.status(403).json({
        success: false,
        message: 'Only the recipient can mark or unmark an email as spam.'
      });
    }

    const nextSpam = typeof isSpam === 'boolean' ? isSpam : !email.isSpamByRecipient;
    email.isSpamByRecipient = nextSpam;
    if (nextSpam) {
      email.deletedByRecipient = false;
      email.spamReason = (reason || 'Marked as spam by recipient').trim();
      email.spamDetectedAt = new Date();
    } else {
      email.spamReason = '';
      email.spamDetectedAt = null;
      await Email.updateMany(
        {
          recipient: userId,
          senderEmail: email.senderEmail,
          isSpamByRecipient: true,
          permanentlyDeletedByRecipient: true
        },
        { $set: { isSpamByRecipient: false, spamReason: '', spamDetectedAt: null } }
      );
    }

    await email.save();

    return res.status(200).json({
      success: true,
      isSpam: email.isSpamByRecipient,
      folder: email.isSpamByRecipient ? 'spam' : 'inbox',
      message: email.isSpamByRecipient
        ? 'Email moved to Spam.'
        : 'Email marked as not spam and moved to Inbox.'
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update spam status'
    });
  }
};

// Permanently purge all emails currently in the user's spam folder
export const emptySpam = async (req, res) => {
  try {
    const userId = req.user._id;
    const result = await Email.updateMany(
      { recipient: userId, isSpamByRecipient: true, deletedByRecipient: false },
      { $set: { permanentlyDeletedByRecipient: true } }
    );

    return res.status(200).json({
      success: true,
      message: `Spam cleared successfully. ${result.modifiedCount} email(s) permanently deleted.`
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to empty spam'
    });
  }
};

// Update the scheduled send date/time of a pending scheduled email
export const rescheduleEmail = async (req, res) => {
  try {
    const { id } = req.params;
    const { scheduledAt } = req.body || {};

    if (!scheduledAt) {
      return res.status(400).json({
        success: false,
        message: 'New scheduled date and time is required.'
      });
    }

    const scheduleDate = new Date(scheduledAt);
    if (Number.isNaN(scheduleDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: 'Invalid scheduled date and time.'
      });
    }

    if (scheduleDate.getTime() <= Date.now()) {
      return res.status(400).json({
        success: false,
        message: 'Scheduled date and time must be in the future.'
      });
    }

    const email = await Email.findOne({
      _id: id,
      sender: req.user._id,
      isScheduled: true,
      scheduleStatus: { $in: ['pending', 'failed'] }
    });

    if (!email) {
      return res.status(404).json({
        success: false,
        message: 'Pending scheduled email not found.'
      });
    }

    email.scheduledAt = scheduleDate;
    email.scheduleStatus = 'pending';
    email.scheduleError = '';
    await email.save();

    return res.status(200).json({
      success: true,
      message: `Email rescheduled for ${scheduleDate.toLocaleString()}`,
      email: {
        id: email._id,
        scheduledAt: email.scheduledAt,
        scheduleStatus: email.scheduleStatus,
        time: formatEmailTime(email.scheduledAt),
        date: formatEmailDate(email.scheduledAt),
        displayDate: email.scheduledAt
      }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to reschedule email'
    });
  }
};

// Export selected emails, a thread, or a folder in ZIP (with attachments), JSON, CSV, HTML, or EML
export const exportEmails = async (req, res) => {
  try {
    const userId = req.user._id;
    const { emailIds, folder = 'inbox', format = 'zip', includeThread = false } = req.body || {};

    let emailsToExport = [];
    let label = `mailchat-${folder || 'emails'}`;

    if (Array.isArray(emailIds) && emailIds.length > 0) {
      if (includeThread && emailIds.length === 1) {
        const baseEmail = await Email.findById(emailIds[0]).lean();
        if (!baseEmail) {
          return res.status(404).json({ success: false, message: 'Email not found.' });
        }
        const isParticipant =
          baseEmail.sender.toString() === userId.toString() ||
          baseEmail.recipient.toString() === userId.toString();
        if (!isParticipant) {
          return res.status(403).json({ success: false, message: 'Not authorized to export this email.' });
        }

        const targetThreadId = baseEmail.threadId || baseEmail._id;
        const cleanSubject = normalizeSubject(baseEmail.subject);
        const threadMatches = await Email.find({
          isDraft: { $ne: true },
          isScheduled: { $ne: true },
          $or: [
            { threadId: targetThreadId },
            { _id: targetThreadId },
            {
              $or: [
                { sender: baseEmail.sender, recipient: baseEmail.recipient },
                { sender: baseEmail.recipient, recipient: baseEmail.sender }
              ],
              subject: {
                $regex: new RegExp(`^(\\s*(Re|Fwd|FW):\\s*)*${escapeRegExp(cleanSubject)}$`, 'i')
              }
            }
          ]
        }).select('subject senderName senderEmail recipientName recipientEmail category body sentAt createdAt updatedAt scheduledAt isDraft isScheduled threadId attachments').lean();
        emailsToExport = (threadMatches.length > 0 ? threadMatches : [baseEmail]).sort(
          (a, b) => new Date(a.sentAt || a.createdAt) - new Date(b.sentAt || b.createdAt)
        );
        label = baseEmail.subject || 'thread-export';
      } else {
        emailsToExport = await Email.find({
          _id: { $in: emailIds },
          $or: [
            { sender: userId, deletedBySender: { $ne: true } },
            { recipient: userId, permanentlyDeletedByRecipient: { $ne: true } }
          ]
        }).select('subject senderName senderEmail recipientName recipientEmail category body sentAt createdAt updatedAt scheduledAt isDraft isScheduled threadId attachments').sort({ sentAt: -1, createdAt: -1 }).lean();
        label = emailsToExport.length === 1 ? (emailsToExport[0].subject || 'email-export') : 'selected-emails';
      }
    } else {
      const folderQueryMap = {
        inbox: {
          recipient: userId,
          isDraft: { $ne: true },
          isScheduled: { $ne: true },
          deletedByRecipient: false,
          permanentlyDeletedByRecipient: { $ne: true },
          isSpamByRecipient: { $ne: true }
        },
        sent: {
          sender: userId,
          isDraft: { $ne: true },
          isScheduled: { $ne: true },
          deletedBySender: false,
          scheduleStatus: { $ne: 'cancelled' }
        },
        drafts: {
          sender: userId,
          isDraft: true,
          deletedBySender: false
        },
        scheduled: {
          sender: userId,
          isDraft: { $ne: true },
          isScheduled: true,
          scheduleStatus: { $in: ['pending', 'processing', 'failed'] },
          deletedBySender: false
        },
        starred: {
          $or: [
            { recipient: userId, isDraft: { $ne: true }, isScheduled: { $ne: true }, isStarredByRecipient: true, deletedByRecipient: false, permanentlyDeletedByRecipient: { $ne: true }, isSpamByRecipient: { $ne: true } },
            { sender: userId, isStarredBySender: true, deletedBySender: false }
          ]
        },
        spam: {
          recipient: userId,
          isDraft: { $ne: true },
          isScheduled: { $ne: true },
          isSpamByRecipient: true,
          deletedByRecipient: false,
          permanentlyDeletedByRecipient: { $ne: true }
        },
        trash: {
          recipient: userId,
          isDraft: { $ne: true },
          isScheduled: { $ne: true },
          deletedByRecipient: true,
          permanentlyDeletedByRecipient: { $ne: true }
        }
      };

      const query = folderQueryMap[folder] || {
        $or: [
          { sender: userId, deletedBySender: { $ne: true } },
          { recipient: userId, permanentlyDeletedByRecipient: { $ne: true } }
        ]
      };
      emailsToExport = await Email.find(query).select('subject senderName senderEmail recipientName recipientEmail category body sentAt createdAt updatedAt scheduledAt isDraft isScheduled threadId attachments').sort({ sentAt: -1, createdAt: -1 }).lean();
    }

    if (!emailsToExport || emailsToExport.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No emails found to export.'
      });
    }

    const exported = await buildEmailExportPayload(emailsToExport, format, label);
    res.setHeader('Content-Type', exported.contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${exported.filename}"`);
    res.setHeader('X-Export-Filename', exported.filename);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Disposition, X-Export-Filename');
    return res.status(200).send(exported.data);
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to export emails'
    });
  }
};

// Generate an AI summary of an email or email thread
export const summarizeEmailThread = async (req, res) => {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const baseEmail = await Email.findById(id);
    if (!baseEmail) {
      return res.status(404).json({
        success: false,
        message: 'Email not found.'
      });
    }

    const isParticipant =
      baseEmail.sender.toString() === userId.toString() ||
      baseEmail.recipient.toString() === userId.toString();

    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to summarize this thread.'
      });
    }

    const targetThreadId = baseEmail.threadId || baseEmail._id;
    const cleanSubject = normalizeSubject(baseEmail.subject);

    const threadEmails = await Email.find({
      isDraft: { $ne: true },
      isScheduled: { $ne: true },
      $or: [
        { threadId: targetThreadId },
        { _id: targetThreadId },
        {
          $or: [
            { sender: baseEmail.sender, recipient: baseEmail.recipient },
            { sender: baseEmail.recipient, recipient: baseEmail.sender }
          ],
          subject: {
            $regex: new RegExp(`^(\\s*(Re|Fwd|FW):\\s*)*${escapeRegExp(cleanSubject)}$`, 'i')
          }
        }
      ]
    });

    const sortedThread = (threadEmails.length > 0 ? threadEmails : [baseEmail]).sort(
      (a, b) => new Date(a.sentAt || a.createdAt) - new Date(b.sentAt || b.createdAt)
    );

    const summary = await summarizeEmailConversation(sortedThread, baseEmail.subject);

    return res.status(200).json({
      success: true,
      threadId: targetThreadId,
      subject: baseEmail.subject,
      summary
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to summarize email thread'
    });
  }
};
