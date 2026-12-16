import { useState, useEffect, useRef } from 'react';
import { cookieStorage } from '../../services/storage';
import { getSocket } from '../../services/socket';
import UserAvatar from '../common/UserAvatar';
import ScheduleCalendarModal from './ScheduleCalendarModal';
import {
  Inbox,
  Star,
  Send,
  Trash2,
  Search,
  Plus,
  RotateCw,
  Check,
  CheckCircle,
  Paperclip,
  Smile,
  Reply,
  Forward,
  Download,
  Lock,
  FileText,
  Loader2,
  X,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ArrowLeft,
  ChevronsUpDown,
  Save,
  ShieldAlert,
  ShieldCheck,
  CalendarClock,
  Clock,
  Sparkles,
  Archive,
  Copy
} from 'lucide-react';
import {
  getEmails,
  getEmailThread,
  deleteEmail,
  restoreEmail,
  emptyTrash,
  toggleStarEmail,
  markEmailAsRead,
  checkRecipientEmail,
  sendEmail,
  saveDraft,
  toggleSpamEmail,
  emptySpam,
  rescheduleEmail,
  exportEmails,
  summarizeEmailThread
} from '../../services/api';

// Strips Re:/Fwd: prefixes so replies and threads group together
const normalizeSubject = (subj) => {
  return (subj || '').replace(/^(\s*(Re|Fwd|FW):\s*)+/i, '').trim();
};

// Resolves the canonical ISO timestamp for an email in priority order
const getEmailTimestamp = (email) => {
  if (!email) return null;
  if (email.isScheduled && email.scheduledAt) return email.scheduledAt;
  if (email.isDraft) return email.updatedAt || email.createdAt || email.displayDate;
  return email.sentAt || email.createdAt || email.displayDate || email.updatedAt;
};

// Formats a timestamp for the compact email list in the user's local timezone
const formatMailListTime = (email) => {
  const raw = getEmailTimestamp(email);
  if (!raw) return email?.time || '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return email?.time || '';
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) {
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  }
  const isSameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString('en-US', isSameYear
    ? { month: 'short', day: 'numeric' }
    : { month: 'short', day: 'numeric', year: 'numeric' });
};

// Formats a full local date + time string for thread headers and tooltips
const formatMailFullDateTime = (email) => {
  const raw = getEmailTimestamp(email);
  if (!raw) return email?.date || email?.time || '';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return email?.date || email?.time || '';
  const now = new Date();
  const timeStr = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) {
    return `Today, ${timeStr}`;
  }
  const dateStr = d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
  return `${dateStr}, ${timeStr}`;
};

const EMOJI_CATEGORIES = [
  {
    name: 'Smileys',
    icon: '😊',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '😉', '😊', '😇',
      '🥰', '😍', '🤩', '😘', '😗', '😚', '😋', '😛', '😜', '🤪', '😝', '🤑',
      '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑', '😶', '😏', '😒', '🙄',
      '😬', '🤥', '😌', '😔', '😪', '😴', '😷', '🤒', '🤠', '🥳', '😎', '🤓',
      '🧐', '😕', '😟', '🙁', '😮', '😲', '😳', '🥺', '😦'
    ]
  },
  {
    name: 'Gestures',
    icon: '👍',
    emojis: [
      '👍', '👎', '👏', '🙌', '👐', '🤝', '✌️', '🤞', '🤟', '🤘', '👌', '🤌',
      '🤏', '👈', '👉', '👆', '👇', '☝️', '✋', '🤚', '🖐️', '🖖', '👋', '🤙',
      '💪', '🙏', '✍️', '👀'
    ]
  },
  {
    name: 'Reactions',
    icon: '❤️',
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕',
      '💞', '💓', '💗', '💖', '💘', '💝', '💟', '🔥', '✨', '🌟', '💫', '⭐',
      '💥', '💯', '🎉', '🎊', '🏆', '🥇', '🚀', '⚡', '☀️'
    ]
  },
  {
    name: 'Office & Work',
    icon: '💼',
    emojis: [
      '✉️', '📩', '📨', '📧', '📤', '📥', '📦', '🏷️', '📌', '📍', '📎', '📏',
      '📐', '📑', '📊', '📈', '📉', '📜', '📋', '📅', '📆', '🗂️', '📁', '📂',
      '🗄️', '💼', '💻', '🖥️', '📱', '🔒', '🔑', '💡', '⏰'
    ]
  }
];

// Email workspace module for reading, composing, replying, and organizing mail
export default function MailModule({ user = {}, showToast = () => {}, onUnreadCountChange }) {
  const token = cookieStorage.getItem('mailchat_token');

  const [emails, setEmails] = useState([]);
  const [emailsLoading, setEmailsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [mailFolder, setMailFolder] = useState('inbox');
  const [emailSearch, setEmailSearch] = useState('');
  const [selectedEmailIds, setSelectedEmailIds] = useState([]);
  const [selectedEmail, setSelectedEmail] = useState(null);

  const [composeOpen, setComposeOpen] = useState(false);
  const [editingDraftId, setEditingDraftId] = useState(null);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [composeData, setComposeData] = useState({ to: '', subject: '', body: '', category: 'Work' });
  const [attachments, setAttachments] = useState([]);
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);
  const [selectedEmojiCat, setSelectedEmojiCat] = useState('Smileys');
  const [isSending, setIsSending] = useState(false);
  const [composeError, setComposeError] = useState('');
  const [recipientChecking, setRecipientChecking] = useState(false);
  const [recipientValid, setRecipientValid] = useState(null);

  const [exportMenuOpen, setExportMenuOpen] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const [summaryData, setSummaryData] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  const [previewMedia, setPreviewMedia] = useState(null);
  const [scheduleModalOpen, setScheduleModalOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState(null);
  const [isScheduling, setIsScheduling] = useState(false);

  const [quickReplyText, setQuickReplyText] = useState('');
  const [threadMessages, setThreadMessages] = useState([]);
  const [threadLoading, setThreadLoading] = useState(false);
  const [collapsedMsgIds, setCollapsedMsgIds] = useState({});
  const [replyAttachments, setReplyAttachments] = useState([]);
  const [replyEmojiOpen, setReplyEmojiOpen] = useState(false);
  const [replyEmojiCat, setReplyEmojiCat] = useState('Smileys');
  const [isSendingReply, setIsSendingReply] = useState(false);

  const fileInputRef = useRef(null);
  const textareaRef = useRef(null);
  const emojiPickerRef = useRef(null);
  const threadEndRef = useRef(null);
  const replyFileInputRef = useRef(null);
  const replyTextareaRef = useRef(null);
  const replyEmojiPickerRef = useRef(null);

  useEffect(() => {
    // Closes open emoji pickers when clicking outside
    const handleOutsideClick = (e) => {
      if (emojiPickerRef.current && !emojiPickerRef.current.contains(e.target)) {
        setEmojiPickerOpen(false);
      }
      if (replyEmojiPickerRef.current && !replyEmojiPickerRef.current.contains(e.target)) {
        setReplyEmojiOpen(false);
      }
    };
    if (emojiPickerOpen || replyEmojiOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [emojiPickerOpen, replyEmojiOpen]);

  // Fetches all emails and refreshes the currently open thread
  const fetchEmailsData = async (showSpinner = false) => {
    if (!token) return;
    if (showSpinner) setIsRefreshing(true);
    try {
      const emailRes = await getEmails(token, 'all');
      if (emailRes && emailRes.emails) {
        setEmails(emailRes.emails);
      }
      if (selectedEmail) {
        try {
          const threadRes = await getEmailThread(token, selectedEmail.id);
          if (threadRes && threadRes.messages) {
            setThreadMessages(threadRes.messages);
          }
        } catch {}
      }
    } catch (err) {
      console.warn('Error refreshing emails:', err.message);
    } finally {
      if (showSpinner) setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (!token) {
      setEmailsLoading(false);
      return;
    }
    setEmailsLoading(true);
    fetchEmailsData(false).finally(() => {
      setEmailsLoading(false);
    });
  }, [user.email, token]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;
    const handleScheduledSent = (payload) => {
      showToast(`Scheduled email "${payload?.subject || 'Message'}" was delivered!`);
      fetchEmailsData(false);
    };
    socket.on('scheduled_email_sent', handleScheduledSent);
    return () => {
      socket.off('scheduled_email_sent', handleScheduledSent);
    };
  }, [token]);

  const inboxEmails = emails.filter((e) => e.folder === 'inbox');
  const unreadEmailCount = inboxEmails.filter((e) => e.unread).length;
  const starredEmailCount = emails.filter((e) => e.starred && !e.isDraft && !e.isScheduled && e.folder !== 'drafts' && e.folder !== 'spam').length;
  const draftsCount = emails.filter((e) => e.folder === 'drafts' || e.isDraft).length;
  const scheduledCount = emails.filter((e) => e.folder === 'scheduled' || e.isScheduled).length;
  const spamCount = emails.filter((e) => e.folder === 'spam').length;

  useEffect(() => {
    onUnreadCountChange?.(unreadEmailCount);
  }, [unreadEmailCount, onUnreadCountChange]);

  const displayedEmails = emails.filter((e) => {
    const isDraftItem = e.folder === 'drafts' || e.isDraft;
    const isScheduledItem = e.folder === 'scheduled' || e.isScheduled;
    if (mailFolder === 'drafts') {
      if (!isDraftItem) return false;
    } else if (isDraftItem) {
      return false;
    } else if (mailFolder === 'scheduled') {
      if (!isScheduledItem) return false;
    } else if (isScheduledItem) {
      return false;
    } else if (mailFolder === 'spam') {
      if (e.folder !== 'spam') return false;
    } else if (mailFolder === 'starred') {
      if (!e.starred || e.folder === 'spam') return false;
    } else if (mailFolder === 'sent') {
      if (e.folder !== 'sent' && !e.isSent) return false;
    } else {
      if (e.folder !== mailFolder) return false;
    }

    if (!emailSearch.trim()) return true;
    const q = emailSearch.toLowerCase();
    return (
      (e.subject && e.subject.toLowerCase().includes(q)) ||
      (e.sender && e.sender.toLowerCase().includes(q)) ||
      (e.recipient && e.recipient.toLowerCase().includes(q)) ||
      (e.snippet && e.snippet.toLowerCase().includes(q)) ||
      (e.senderEmail && e.senderEmail.toLowerCase().includes(q)) ||
      (e.recipientEmail && e.recipientEmail.toLowerCase().includes(q))
    );
  });

  // Returns the name and email of the other person in an email
  const getOtherParty = (targetEmail) => {
    if (!targetEmail) return { name: 'Recipient', email: '' };
    const myEmail = (user.email || '').toLowerCase().trim();
    if (targetEmail.senderEmail?.toLowerCase() === myEmail) {
      return {
        name: targetEmail.recipient || targetEmail.recipientEmail,
        email: targetEmail.recipientEmail
      };
    }
    return {
      name: targetEmail.sender || targetEmail.senderEmail,
      email: targetEmail.senderEmail
    };
  };

  // Counts how many messages belong to the same email thread
  const getThreadCount = (targetEmail) => {
    const cleanTargetSubj = normalizeSubject(targetEmail.subject).toLowerCase();
    const matches = emails.filter((e) => {
      if (targetEmail.threadId && e.threadId && targetEmail.threadId === e.threadId) return true;
      const cleanSubj = normalizeSubject(e.subject).toLowerCase();
      const sameParticipants =
        (e.senderEmail === targetEmail.senderEmail && e.recipientEmail === targetEmail.recipientEmail) ||
        (e.senderEmail === targetEmail.recipientEmail && e.recipientEmail === targetEmail.senderEmail);
      return sameParticipants && cleanSubj === cleanTargetSubj;
    });
    return matches.length;
  };

  // Stars or unstars an email and syncs the change with the server
  const handleToggleStar = async (id, e) => {
    e.stopPropagation();
    setEmails((prev) =>
      prev.map((item) => (item.id === id ? { ...item, starred: !item.starred } : item))
    );
    setThreadMessages((prev) =>
      prev.map((item) => (item.id === id ? { ...item, starred: !item.starred } : item))
    );
    if (selectedEmail && selectedEmail.id === id) {
      setSelectedEmail((prev) => (prev ? { ...prev, starred: !prev.starred } : null));
    }
    if (token) {
      try {
        await toggleStarEmail(token, id);
      } catch {}
    }
  };

  // Opens an email, loads its full thread, and marks it as read (or opens compose for drafts)
  const handleSelectEmail = async (email) => {
    if (email.folder === 'drafts' || email.isDraft) {
      handleOpenDraft(email);
      return;
    }
    setSelectedEmail(email);
    setQuickReplyText('');
    setReplyAttachments([]);
    setReplyEmojiOpen(false);
    setSummaryData(null);
    setSummaryError('');
    setExportMenuOpen(null);

    const cleanSubj = normalizeSubject(email.subject).toLowerCase();
    const localMatches = emails.filter((item) => {
      if (email.threadId && item.threadId && email.threadId === item.threadId) return true;
      const itemSubj = normalizeSubject(item.subject).toLowerCase();
      const sameParticipants =
        (item.senderEmail === email.senderEmail && item.recipientEmail === email.recipientEmail) ||
        (item.senderEmail === email.recipientEmail && item.recipientEmail === email.senderEmail);
      return sameParticipants && itemSubj === cleanSubj;
    }).sort((a, b) => new Date(getEmailTimestamp(a) || 0) - new Date(getEmailTimestamp(b) || 0));

    const initialThread = localMatches.length > 0 ? localMatches : [email];
    setThreadMessages(initialThread);

    const initialCollapsed = {};
    if (initialThread.length > 2) {
      initialThread.slice(1, -1).forEach((msg) => {
        initialCollapsed[msg.id] = true;
      });
    }
    setCollapsedMsgIds(initialCollapsed);

    if (email.unread) {
      setEmails((prev) =>
        prev.map((item) => (item.id === email.id ? { ...item, unread: false } : item))
      );
    }

    if (token) {
      if (email.unread) {
        markEmailAsRead(token, email.id).catch(() => {});
      }
      setThreadLoading(true);
      try {
        const res = await getEmailThread(token, email.id);
        if (res.success && res.thread && res.thread.length > 0) {
          setThreadMessages(res.thread);
          if (res.thread.length > 2) {
            const nextCollapsed = {};
            res.thread.slice(1, -1).forEach((msg) => {
              nextCollapsed[msg.id] = true;
            });
            setCollapsedMsgIds(nextCollapsed);
          }
        }
      } catch (err) {
        console.warn('Could not fetch thread from server:', err.message);
      } finally {
        setThreadLoading(false);
      }
    }
  };

  // Expands or collapses a single message inside a thread
  const toggleCollapseMessage = (msgId) => {
    setCollapsedMsgIds((prev) => ({
      ...prev,
      [msgId]: !prev[msgId]
    }));
  };

  // Expands or collapses all earlier messages in the open thread
  const toggleAllMessages = () => {
    const anyCollapsed = Object.values(collapsedMsgIds).some(Boolean);
    if (anyCollapsed) {
      setCollapsedMsgIds({});
    } else {
      const all = {};
      threadMessages.slice(0, -1).forEach((m) => {
        all[m.id] = true;
      });
      setCollapsedMsgIds(all);
    }
  };

  // Reads selected attachment files (up to 10MB) for a quick reply
  const handleReplyFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const maxFileSize = 10 * 1024 * 1024;

    files.forEach((file) => {
      if (file.size > maxFileSize) {
        showToast(`"${file.name}" exceeds 10MB limit.`);
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        setReplyAttachments((prev) => [
          ...prev,
          {
            name: file.name,
            size: file.size,
            type: file.type,
            data: reader.result
          }
        ]);
      };
      reader.readAsDataURL(file);
    });

    if (replyFileInputRef.current) {
      replyFileInputRef.current.value = '';
    }
  };

  // Removes an attachment from the quick reply draft
  const removeReplyAttachment = (idxToRemove) => {
    setReplyAttachments((prev) => prev.filter((_, idx) => idx !== idxToRemove));
  };

  // Inserts an emoji at the cursor position in the quick reply box
  const handleInsertReplyEmoji = (emoji) => {
    const textarea = replyTextareaRef.current;
    if (!textarea) {
      setQuickReplyText((prev) => prev + emoji);
      return;
    }
    const start = textarea.selectionStart ?? quickReplyText.length;
    const end = textarea.selectionEnd ?? quickReplyText.length;
    const nextText = quickReplyText.substring(0, start) + emoji + quickReplyText.substring(end);
    setQuickReplyText(nextText);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + emoji.length, start + emoji.length);
    }, 0);
  };

  // Selects or deselects all visible emails in the current folder
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedEmailIds(displayedEmails.map((e) => e.id));
    } else {
      setSelectedEmailIds([]);
    }
  };

  // Toggles selection checkbox for a single email row
  const handleToggleSelectEmail = (id, e) => {
    e.stopPropagation();
    setSelectedEmailIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // Marks all selected emails as read
  const handleMarkSelectedAsRead = () => {
    if (selectedEmailIds.length === 0) return;
    setEmails((prev) =>
      prev.map((e) => (selectedEmailIds.includes(e.id) ? { ...e, unread: false } : e))
    );
    selectedEmailIds.forEach((id) => {
      if (token) markEmailAsRead(token, id).catch(() => {});
    });
    setSelectedEmailIds([]);
    showToast('Marked as read');
  };

  // Pre-fills the compose modal to forward an email
  const handleForwardEmail = (target) => {
    const emailToForward = target || selectedEmail;
    if (!emailToForward) return;

    const subj = emailToForward.subject || '';
    const fwdSubject = subj.toLowerCase().startsWith('fwd:') ? subj : `Fwd: ${subj}`;

    const fwdBody = `\n\n---------- Forwarded message ---------
From: ${emailToForward.sender || emailToForward.senderEmail} <${emailToForward.senderEmail}>
Date: ${formatMailFullDateTime(emailToForward) || 'Recently'}
Subject: ${emailToForward.subject}
To: ${emailToForward.recipient || emailToForward.recipientEmail || 'me'}

${emailToForward.body || ''}`;

    setComposeData({
      to: '',
      subject: fwdSubject,
      body: fwdBody,
      category: emailToForward.category || 'Direct Mail'
    });

    setAttachments(Array.isArray(emailToForward.attachments) ? [...emailToForward.attachments] : []);
    setRecipientValid(null);
    setComposeError('');
    setComposeOpen(true);
    showToast('Forwarding email — enter recipient');
  };

  // Moves an email to trash or permanently deletes it
  const handleDeleteEmail = async (id, permanent = false) => {
    const target = emails.find((e) => e.id === id);
    if (!target) return;

    if (target.folder === 'sent' || target.isSent || target.canDelete === false) {
      showToast('⚠️ Sent emails cannot be deleted once sent (Permanent Record)');
      return;
    }

    const isAlreadyTrash = target.folder === 'trash' || target.folder === 'drafts' || target.isDraft || permanent;

    if (isAlreadyTrash) {
      setEmails((prev) => prev.filter((e) => e.id !== id));
      setSelectedEmailIds((prev) => prev.filter((item) => item !== id));
      if (selectedEmail?.id === id) {
        setSelectedEmail(null);
      }
      showToast(target.folder === 'drafts' || target.isDraft ? 'Draft discarded' : 'Email permanently deleted from trash');
      if (token) {
        try {
          await deleteEmail(token, id, true);
        } catch (err) {
          showToast(err.message || 'Failed to permanently delete email');
        }
      }
    } else {
      setEmails((prev) =>
        prev.map((e) => (e.id === id ? { ...e, folder: 'trash' } : e))
      );
      setSelectedEmailIds((prev) => prev.filter((item) => item !== id));
      if (selectedEmail?.id === id) {
        setSelectedEmail(null);
      }
      showToast('Email moved to trash');
      if (token) {
        try {
          await deleteEmail(token, id, false);
        } catch (err) {
          showToast(err.message || 'Failed to move email to trash');
        }
      }
    }
  };

  // Restores a trashed email back to the inbox
  const handleRestoreEmail = async (id) => {
    setEmails((prev) =>
      prev.map((e) => (e.id === id ? { ...e, folder: 'inbox' } : e))
    );
    setSelectedEmailIds((prev) => prev.filter((item) => item !== id));
    if (selectedEmail?.id === id) {
      setSelectedEmail((prev) => (prev ? { ...prev, folder: 'inbox' } : null));
    }
    showToast('Email restored to inbox');
    if (token) {
      try {
        await restoreEmail(token, id);
      } catch (err) {
        showToast(err.message || 'Failed to restore email');
      }
    }
  };

  // Permanently deletes all emails in the trash folder
  const handleEmptyTrash = async () => {
    const trashItems = emails.filter((e) => e.folder === 'trash');
    if (trashItems.length === 0) {
      showToast('Trash is already empty');
      return;
    }

    setEmails((prev) => prev.filter((e) => e.folder !== 'trash'));
    setSelectedEmailIds([]);
    if (selectedEmail?.folder === 'trash') {
      setSelectedEmail(null);
    }
    showToast(`Emptied ${trashItems.length} email(s) from trash`);
    if (token) {
      try {
        await emptyTrash(token);
      } catch (err) {
        showToast(err.message || 'Failed to empty trash');
      }
    }
  };

  // Moves selected emails to trash or deletes them permanently
  const handleDeleteSelected = async () => {
    if (selectedEmailIds.length === 0) return;

    const hasSent = selectedEmailIds.some((id) => {
      const email = emails.find((e) => e.id === id);
      return email && (email.folder === 'sent' || email.isSent || email.canDelete === false);
    });

    if (hasSent || mailFolder === 'sent') {
      showToast('⚠️ Sent emails cannot be deleted once sent (Permanent Record)');
      return;
    }

    const idsToProcess = [...selectedEmailIds];
    const isPermanentFolder =
      mailFolder === 'trash' ||
      mailFolder === 'drafts' ||
      mailFolder === 'spam' ||
      mailFolder === 'scheduled';

    if (isPermanentFolder) {
      setEmails((prev) => prev.filter((e) => !idsToProcess.includes(e.id)));
      setSelectedEmailIds([]);
      showToast(
        mailFolder === 'drafts'
          ? `${idsToProcess.length} draft(s) discarded`
          : mailFolder === 'scheduled'
            ? `${idsToProcess.length} scheduled email(s) cancelled`
            : `${idsToProcess.length} email(s) permanently deleted`
      );

      if (token) {
        for (const id of idsToProcess) {
          try {
            await deleteEmail(token, id, true);
          } catch {}
        }
      }
    } else {
      setEmails((prev) =>
        prev.map((e) => (idsToProcess.includes(e.id) ? { ...e, folder: 'trash' } : e))
      );
      setSelectedEmailIds([]);
      showToast(`${idsToProcess.length} email(s) moved to trash`);

      if (token) {
        for (const id of idsToProcess) {
          try {
            await deleteEmail(token, id, false);
          } catch {}
        }
      }
    }
  };

  // Restores all selected emails from trash to inbox
  const handleRestoreSelected = async () => {
    if (selectedEmailIds.length === 0) return;
    const idsToRestore = [...selectedEmailIds];

    setEmails((prev) =>
      prev.map((e) => (idsToRestore.includes(e.id) ? { ...e, folder: 'inbox' } : e))
    );
    setSelectedEmailIds([]);
    showToast(`${idsToRestore.length} email(s) restored to inbox`);

    if (token) {
      for (const id of idsToRestore) {
        try {
          await restoreEmail(token, id);
        } catch {}
      }
    }
  };

  // Marks or unmarks a single email as spam
  const handleToggleSpam = async (id, markAsSpam) => {
    const targetFolder = markAsSpam ? 'spam' : 'inbox';
    setEmails((prev) =>
      prev.map((e) =>
        e.id === id
          ? {
              ...e,
              folder: targetFolder,
              isSpam: markAsSpam,
              spamReason: markAsSpam ? 'Marked as spam by recipient' : ''
            }
          : e
      )
    );
    if (selectedEmail?.id === id) {
      setSelectedEmail(null);
    }
    showToast(markAsSpam ? 'Moved to Spam' : 'Marked as Not Spam — moved to Inbox');

    if (token) {
      try {
        await toggleSpamEmail(token, id, markAsSpam);
      } catch (err) {
        showToast(err.message || 'Failed to update spam status');
        fetchEmailsData(false);
      }
    }
  };

  // Exports selected emails, current folder, or active thread in ZIP (with attachments) or other formats
  const handleExportEmails = async (format = 'zip', scope = 'folder') => {
    if (!token || isExporting) return;
    setExportMenuOpen(null);
    setIsExporting(true);
    try {
      const payload = { format };
      if (scope === 'thread' && selectedEmail) {
        payload.emailIds = [selectedEmail.id];
        payload.includeThread = true;
      } else if (scope === 'selected' && selectedEmailIds.length > 0) {
        payload.emailIds = selectedEmailIds;
      } else {
        payload.folder = mailFolder;
      }

      const { blob, filename } = await exportEmails(token, payload);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast(`Exported ${filename}`);
    } catch (err) {
      showToast(err.message || 'Failed to export emails');
    } finally {
      setIsExporting(false);
    }
  };

  // Generates an AI summary for the currently open email conversation
  const handleSummarizeThread = async () => {
    if (!token || !selectedEmail || summaryLoading) return;
    setSummaryLoading(true);
    setSummaryError('');
    try {
      const res = await summarizeEmailThread(token, selectedEmail.id);
      setSummaryData(res.summary || null);
    } catch (err) {
      setSummaryError(err.message || 'Failed to summarize conversation');
      showToast(err.message || 'Failed to summarize conversation');
    } finally {
      setSummaryLoading(false);
    }
  };

  // Copies the generated AI summary to clipboard
  const handleCopySummary = async () => {
    if (!summaryData) return;
    const lines = [
      `AI Summary: ${selectedEmail?.subject || 'Email Thread'}`,
      '',
      `Overview: ${summaryData.overview}`,
      ...(summaryData.keyPoints?.length
        ? ['', 'Key Points:', ...summaryData.keyPoints.map((p) => `- ${p}`)]
        : []),
      ...(summaryData.actionItems?.length
        ? ['', 'Action Items:', ...summaryData.actionItems.map((a) => `- ${a}`)]
        : [])
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      showToast('Summary copied to clipboard');
    } catch {
      showToast('Could not copy summary');
    }
  };

  // Marks or unmarks all selected emails as spam
  const handleToggleSpamSelected = async (markAsSpam) => {
    if (selectedEmailIds.length === 0) return;
    const idsToUpdate = [...selectedEmailIds];
    const targetFolder = markAsSpam ? 'spam' : 'inbox';

    setEmails((prev) =>
      prev.map((e) =>
        idsToUpdate.includes(e.id)
          ? {
              ...e,
              folder: targetFolder,
              isSpam: markAsSpam,
              spamReason: markAsSpam ? 'Marked as spam by recipient' : ''
            }
          : e
      )
    );
    setSelectedEmailIds([]);
    showToast(
      markAsSpam
        ? `${idsToUpdate.length} email(s) reported as spam`
        : `${idsToUpdate.length} email(s) moved to Inbox`
    );

    if (token) {
      for (const id of idsToUpdate) {
        try {
          await toggleSpamEmail(token, id, markAsSpam);
        } catch {}
      }
    }
  };

  // Permanently deletes all emails in the spam folder
  const handleEmptySpam = async () => {
    const spamItems = emails.filter((e) => e.folder === 'spam');
    if (spamItems.length === 0) {
      showToast('Spam folder is already empty');
      return;
    }

    setEmails((prev) => prev.filter((e) => e.folder !== 'spam'));
    setSelectedEmailIds([]);
    if (selectedEmail?.folder === 'spam') {
      setSelectedEmail(null);
    }
    showToast(`Cleared ${spamItems.length} spam email(s) permanently`);
    if (token) {
      try {
        await emptySpam(token);
      } catch (err) {
        showToast(err.message || 'Failed to empty spam');
      }
    }
  };

  // Validates compose fields before opening the schedule calendar modal
  const handleOpenScheduleFromCompose = () => {
    setComposeError('');
    const cleanTo = composeData.to.trim().toLowerCase();
    const cleanSubject = composeData.subject.trim();
    const cleanBody = composeData.body.trim();

    if (!cleanTo) {
      setComposeError('Please provide a recipient email address before scheduling.');
      return;
    }
    if (!cleanSubject) {
      setComposeError('Please provide an email subject before scheduling.');
      return;
    }
    if (!cleanBody && attachments.length === 0) {
      setComposeError('Please write a message body or attach media before scheduling.');
      return;
    }
    setScheduleModalOpen(true);
  };

  // Schedules the composed email for the selected calendar date & time
  const handleConfirmScheduleCompose = async (scheduledAtIso) => {
    const cleanTo = composeData.to.trim().toLowerCase();
    const cleanSubject = composeData.subject.trim();
    const cleanBody = composeData.body.trim();

    setIsScheduling(true);
    setComposeError('');

    try {
      const sentFromDraftId = editingDraftId;
      const res = await sendEmail(
        {
          to: cleanTo,
          subject: cleanSubject,
          body: cleanBody || '(Media attachment)',
          attachments,
          category: composeData.category || 'Direct Mail',
          draftId: sentFromDraftId || undefined,
          scheduledAt: scheduledAtIso
        },
        token
      );

      if (res.success && res.email) {
        setEmails((prev) => {
          const withoutDraft = sentFromDraftId
            ? prev.filter((item) => item.id !== sentFromDraftId)
            : prev;
          return [res.email, ...withoutDraft];
        });

        setScheduleModalOpen(false);
        setEditingDraftId(null);
        setComposeData({ to: '', subject: '', body: '', category: 'Work' });
        setAttachments([]);
        setComposeOpen(false);
        setEmojiPickerOpen(false);
        setRecipientValid(null);

        setMailFolder('scheduled');
        setSelectedEmail(null);
        showToast(res.message || 'Email scheduled successfully!');
      }
    } catch (err) {
      setComposeError(err.message || 'Failed to schedule email.');
      showToast(err.message || 'Failed to schedule email');
      setScheduleModalOpen(false);
    } finally {
      setIsScheduling(false);
    }
  };

  // Reschedules an existing pending scheduled email
  const handleConfirmReschedule = async (scheduledAtIso) => {
    if (!rescheduleTarget) return;
    setIsScheduling(true);
    try {
      const res = await rescheduleEmail(token, rescheduleTarget.id, scheduledAtIso);
      if (res.success) {
        setEmails((prev) =>
          prev.map((item) =>
            item.id === rescheduleTarget.id
              ? {
                  ...item,
                  scheduledAt: res.email?.scheduledAt || scheduledAtIso,
                  scheduleStatus: 'pending',
                  time: res.email?.time || item.time,
                  date: res.email?.date || item.date
                }
              : item
          )
        );
        if (selectedEmail?.id === rescheduleTarget.id) {
          setSelectedEmail((prev) =>
            prev
              ? {
                  ...prev,
                  scheduledAt: res.email?.scheduledAt || scheduledAtIso,
                  scheduleStatus: 'pending'
                }
              : null
          );
        }
        setRescheduleTarget(null);
        showToast(res.message || 'Email rescheduled!');
      }
    } catch (err) {
      showToast(err.message || 'Failed to reschedule email');
    } finally {
      setIsScheduling(false);
    }
  };

  // Inserts an emoji at the cursor position in the compose body
  const handleInsertEmoji = (emoji) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setComposeData((prev) => ({ ...prev, body: prev.body + emoji }));
      return;
    }

    const start = textarea.selectionStart || 0;
    const end = textarea.selectionEnd || 0;
    const oldText = composeData.body;
    const newText = oldText.substring(0, start) + emoji + oldText.substring(end);
    setComposeData((prev) => ({ ...prev, body: newText }));

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + emoji.length, start + emoji.length);
    }, 0);
  };

  // Reads selected attachment files (up to 10MB) for a new email
  const handleFileSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const maxFileSize = 10 * 1024 * 1024;

    files.forEach((file) => {
      if (file.size > maxFileSize) {
        showToast(`"${file.name}" exceeds the 10MB limit.`);
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        setAttachments((prev) => [
          ...prev,
          {
            name: file.name,
            size: file.size,
            type: file.type || 'application/octet-stream',
            data: reader.result
          }
        ]);
        showToast(`Attached ${file.name}`);
      };
      reader.readAsDataURL(file);
    });

    e.target.value = '';
  };

  // Removes an attachment from the compose draft
  const removeAttachment = (index) => {
    setAttachments((prev) => prev.filter((_, i) => i !== index));
  };

  // Verifies whether the entered recipient email exists in MailChat
  const handleCheckRecipient = async () => {
    const emailVal = composeData.to.trim().toLowerCase();
    if (!emailVal || !emailVal.includes('@')) {
      setRecipientValid(null);
      return;
    }

    setRecipientChecking(true);
    try {
      const res = await checkRecipientEmail(token, emailVal);
      if (res.exists) {
        setRecipientValid({ exists: true, user: res.user });
        setComposeError('');
      } else {
        setRecipientValid({ exists: false });
        setComposeError(`Recipient "${emailVal}" does not exist in MailChat database.`);
      }
    } catch {
      setRecipientValid(null);
    } finally {
      setRecipientChecking(false);
    }
  };

  // Opens a blank compose modal
  const handleOpenNewCompose = () => {
    setEditingDraftId(null);
    setComposeData({ to: '', subject: '', body: '', category: 'Work' });
    setAttachments([]);
    setComposeError('');
    setRecipientValid(null);
    setComposeOpen(true);
  };

  // Opens an existing draft in the compose modal for editing
  const handleOpenDraft = (draft) => {
    setEditingDraftId(draft.id);
    setComposeData({
      to: draft.recipientEmail || '',
      subject: draft.subject || '',
      body: draft.body || '',
      category: draft.category || 'Work'
    });
    setAttachments(Array.isArray(draft.attachments) ? [...draft.attachments] : []);
    setComposeError('');
    setRecipientValid(null);
    setComposeOpen(true);
  };

  // Saves the current compose content as a draft
  const handleSaveDraft = async (silent = false) => {
    const cleanTo = composeData.to.trim().toLowerCase();
    const cleanSubject = composeData.subject.trim();
    const cleanBody = composeData.body.trim();

    if (!cleanTo && !cleanSubject && !cleanBody && attachments.length === 0) {
      if (!silent) {
        setComposeError('Write a recipient, subject, or message before saving a draft.');
      }
      return false;
    }

    if (!token) return false;
    setIsSavingDraft(true);
    setComposeError('');

    try {
      const res = await saveDraft(
        {
          draftId: editingDraftId || undefined,
          to: cleanTo,
          subject: cleanSubject,
          body: composeData.body,
          attachments,
          category: composeData.category || 'Direct Mail'
        },
        token
      );

      if (res.success && res.draft) {
        setEditingDraftId(res.draft.id);
        setEmails((prev) => {
          const exists = prev.some((e) => e.id === res.draft.id);
          if (exists) {
            return prev.map((e) => (e.id === res.draft.id ? res.draft : e));
          }
          return [res.draft, ...prev];
        });
        showToast('Draft saved');
        return true;
      }
      return false;
    } catch (err) {
      if (!silent) {
        setComposeError(err.message || 'Failed to save draft.');
        showToast(err.message || 'Failed to save draft');
      }
      return false;
    } finally {
      setIsSavingDraft(false);
    }
  };

  // Closes the compose modal, auto-saving as a draft if there is unsent content
  const handleCloseCompose = async () => {
    const hasContent =
      composeData.to.trim() ||
      composeData.subject.trim() ||
      composeData.body.trim() ||
      attachments.length > 0;

    if (hasContent && token && !isSending) {
      await handleSaveDraft(true);
    }

    setComposeOpen(false);
    setEmojiPickerOpen(false);
    setComposeError('');
  };

  // Discards the compose modal (and deletes the draft if editing one)
  const handleDiscardCompose = async () => {
    const draftToDelete = editingDraftId;
    setComposeOpen(false);
    setEditingDraftId(null);
    setComposeData({ to: '', subject: '', body: '', category: 'Work' });
    setAttachments([]);
    setComposeError('');
    setEmojiPickerOpen(false);
    setRecipientValid(null);

    if (draftToDelete) {
      setEmails((prev) => prev.filter((e) => e.id !== draftToDelete));
      showToast('Draft discarded');
      if (token) {
        try {
          await deleteEmail(token, draftToDelete, true);
        } catch {}
      }
    }
  };

  // Validates and sends a newly composed email
  const handleSendCompose = async (e) => {
    e.preventDefault();
    setComposeError('');

    const cleanTo = composeData.to.trim().toLowerCase();
    const cleanSubject = composeData.subject.trim();
    const cleanBody = composeData.body.trim();

    if (!cleanTo) {
      setComposeError('Please provide a recipient email address.');
      return;
    }
    if (!cleanSubject) {
      setComposeError('Please provide an email subject.');
      return;
    }
    if (!cleanBody && attachments.length === 0) {
      setComposeError('Please write a message body or attach media.');
      return;
    }

    setIsSending(true);

    try {
      const sentFromDraftId = editingDraftId;
      const res = await sendEmail(
        {
          to: cleanTo,
          subject: cleanSubject,
          body: cleanBody || '(Media attachment)',
          attachments,
          category: composeData.category || 'Direct Mail',
          draftId: sentFromDraftId || undefined
        },
        token
      );

      if (res.success && res.email) {
        setEmails((prev) => {
          const withoutDraft = sentFromDraftId
            ? prev.filter((item) => item.id !== sentFromDraftId)
            : prev;
          return [res.email, ...withoutDraft];
        });

        if (cleanTo === (user.email || '').toLowerCase()) {
          const inboxCopy = {
            ...res.email,
            folder: res.email.isSpam ? 'spam' : 'inbox',
            unread: true,
            canDelete: true
          };
          setEmails((prev) => [inboxCopy, ...prev]);
        }

        setEditingDraftId(null);
        setComposeData({ to: '', subject: '', body: '', category: 'Work' });
        setAttachments([]);
        setComposeOpen(false);
        setEmojiPickerOpen(false);
        setRecipientValid(null);

        setMailFolder('sent');
        setSelectedEmail(null);
        showToast(`Email delivered to ${res.email.recipient}! Displayed in Sent tab`);
      }
    } catch (err) {
      console.error('Send error:', err);
      setComposeError(err.message || 'Failed to deliver email.');
      showToast(err.message || 'Failed to deliver email');
    } finally {
      setIsSending(false);
    }
  };

  // Sends a reply to the currently open email thread
  const handleSendQuickReply = async (e) => {
    e.preventDefault();
    if ((!quickReplyText.trim() && replyAttachments.length === 0) || !selectedEmail) return;

    setIsSendingReply(true);
    const otherParty = getOtherParty(selectedEmail);
    const replySubject = selectedEmail.subject.toLowerCase().startsWith('re:')
      ? selectedEmail.subject
      : `Re: ${selectedEmail.subject}`;

    try {
      const res = await sendEmail(
        {
          to: otherParty.email,
          subject: replySubject,
          body: quickReplyText.trim(),
          attachments: replyAttachments,
          category: selectedEmail.category || 'Direct Mail',
          threadId: selectedEmail.threadId || selectedEmail.id,
          replyTo: selectedEmail.id
        },
        token
      );

      if (res.success && res.email) {
        const newReply = {
          ...res.email,
          index: threadMessages.length + 1,
          isOriginal: false,
          isLatest: true,
          isMe: true
        };

        setThreadMessages((prev) => [
          ...prev.map((m) => ({ ...m, isLatest: false })),
          newReply
        ]);

        setEmails((prev) => [res.email, ...prev]);
        setQuickReplyText('');
        setReplyAttachments([]);
        setReplyEmojiOpen(false);
        showToast(`Reply delivered to ${otherParty.name || otherParty.email}!`);

        setTimeout(() => {
          threadEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        }, 120);
      }
    } catch (err) {
      showToast(err.message || 'Failed to send reply');
    } finally {
      setIsSendingReply(false);
    }
  };

  return (
    <div className="flex-1 h-full min-h-0 flex flex-col bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">

      <div className="p-2.5 sm:p-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3 bg-slate-50/70 dark:bg-slate-950/60 shrink-0">
        <div className="flex items-center gap-2 max-w-full overflow-x-auto scrollbar-none pb-0.5 md:pb-0">
          <button
            onClick={handleOpenNewCompose}
            className="shrink-0 px-3.5 sm:px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-blue-600/20 flex items-center gap-1.5 sm:gap-2 transition-all cursor-pointer whitespace-nowrap active:scale-95"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Compose</span>
          </button>

          <div className="flex items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1 gap-1 shrink-0 overflow-x-auto scrollbar-none">
            <button
              onClick={() => { setMailFolder('inbox'); setSelectedEmail(null); }}
              className={`shrink-0 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                mailFolder === 'inbox' ? 'bg-blue-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Inbox className="w-3.5 h-3.5 shrink-0" />
              <span>Inbox</span>
              {unreadEmailCount > 0 && (
                <span className="text-[10px] bg-white/25 px-1.5 py-0.2 rounded-full shrink-0">
                  {unreadEmailCount}
                </span>
              )}
            </button>

            <button
              onClick={() => { setMailFolder('starred'); setSelectedEmail(null); }}
              className={`shrink-0 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                mailFolder === 'starred' ? 'bg-amber-500 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Star className="w-3.5 h-3.5 shrink-0" />
              <span>Starred</span>
              {starredEmailCount > 0 && (
                <span className="text-[10px] bg-white/25 px-1.5 py-0.2 rounded-full shrink-0">
                  {starredEmailCount}
                </span>
              )}
            </button>

            <button
              onClick={() => { setMailFolder('sent'); setSelectedEmail(null); }}
              className={`shrink-0 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                mailFolder === 'sent' ? 'bg-indigo-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Send className="w-3.5 h-3.5 shrink-0" />
              <span>Sent</span>
            </button>

            <button
              onClick={() => { setMailFolder('drafts'); setSelectedEmail(null); }}
              className={`shrink-0 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                mailFolder === 'drafts' ? 'bg-emerald-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <FileText className="w-3.5 h-3.5 shrink-0" />
              <span>Drafts</span>
              {draftsCount > 0 && (
                <span className="text-[10px] bg-white/25 px-1.5 py-0.2 rounded-full shrink-0">
                  {draftsCount}
                </span>
              )}
            </button>

            <button
              onClick={() => { setMailFolder('scheduled'); setSelectedEmail(null); }}
              className={`shrink-0 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                mailFolder === 'scheduled' ? 'bg-violet-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <CalendarClock className="w-3.5 h-3.5 shrink-0" />
              <span>Scheduled</span>
              {scheduledCount > 0 && (
                <span className="text-[10px] bg-white/25 px-1.5 py-0.2 rounded-full shrink-0">
                  {scheduledCount}
                </span>
              )}
            </button>

            <button
              onClick={() => { setMailFolder('spam'); setSelectedEmail(null); }}
              className={`shrink-0 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                mailFolder === 'spam' ? 'bg-orange-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>Spam</span>
              {spamCount > 0 && (
                <span className="text-[10px] bg-white/25 px-1.5 py-0.2 rounded-full shrink-0">
                  {spamCount}
                </span>
              )}
            </button>

            <button
              onClick={() => { setMailFolder('trash'); setSelectedEmail(null); }}
              className={`shrink-0 px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                mailFolder === 'trash' ? 'bg-rose-600 text-white' : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              <span>Trash</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative w-full md:w-72 shrink-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={emailSearch}
              onChange={(e) => setEmailSearch(e.target.value)}
              placeholder="Search in mail..."
              className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-blue-600 shadow-xs"
            />
            {emailSearch && (
              <button
                onClick={() => setEmailSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs p-1 cursor-pointer"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={() => fetchEmailsData(true)}
            disabled={isRefreshing}
            className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-600 text-slate-600 dark:text-slate-300 hover:text-blue-600 cursor-pointer transition-colors shrink-0 shadow-xs"
            title="Refresh emails"
          >
            <RotateCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
          </button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">

        <div className={`flex flex-col h-full bg-white dark:bg-slate-900 ${selectedEmail ? 'hidden' : 'w-full flex'}`}>
          <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <input
                type="checkbox"
                checked={displayedEmails.length > 0 && selectedEmailIds.length === displayedEmails.length}
                onChange={handleSelectAll}
                className="w-4 h-4 rounded accent-blue-600 cursor-pointer"
                title="Select All"
              />
              <button
                onClick={() => fetchEmailsData(true)}
                disabled={isRefreshing}
                className="p-1 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                title="Refresh emails"
              >
                <RotateCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
              </button>

              {selectedEmailIds.length > 0 && (
                <div className="flex items-center gap-1.5 pl-2 border-l border-slate-200 dark:border-slate-800">
                  <button
                    onClick={handleMarkSelectedAsRead}
                    className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 hover:text-blue-600 transition-colors cursor-pointer"
                    title="Mark as Read"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                  </button>

                  {mailFolder === 'trash' ? (
                    <>
                      <button
                        onClick={handleRestoreSelected}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 flex items-center gap-1 font-bold text-[11px] cursor-pointer shadow-xs transition-colors"
                        title="Restore selected to inbox"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        <span>Restore Selected</span>
                      </button>
                      <button
                        onClick={handleDeleteSelected}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 flex items-center gap-1 font-bold text-[11px] cursor-pointer shadow-xs transition-colors"
                        title="Permanently delete selected from trash"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Permanently</span>
                      </button>
                    </>
                  ) : mailFolder === 'spam' ? (
                    <>
                      <button
                        onClick={() => handleToggleSpamSelected(false)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 flex items-center gap-1 font-bold text-[11px] cursor-pointer shadow-xs transition-colors"
                        title="Mark selected as not spam"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Not Spam</span>
                      </button>
                      <button
                        onClick={handleDeleteSelected}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 flex items-center gap-1 font-bold text-[11px] cursor-pointer shadow-xs transition-colors"
                        title="Permanently delete selected spam"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Forever</span>
                      </button>
                    </>
                  ) : mailFolder === 'scheduled' ? (
                    <button
                      onClick={handleDeleteSelected}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 flex items-center gap-1 font-bold text-[11px] cursor-pointer shadow-xs transition-colors"
                      title="Cancel selected scheduled emails"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Cancel Scheduled</span>
                    </button>
                  ) : mailFolder === 'drafts' ? (
                    <button
                      onClick={handleDeleteSelected}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 flex items-center gap-1 font-bold text-[11px] cursor-pointer shadow-xs transition-colors"
                      title="Discard selected drafts"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Discard Drafts</span>
                    </button>
                  ) : mailFolder !== 'sent' ? (
                    <>
                      <button
                        onClick={() => handleToggleSpamSelected(true)}
                        className="px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/60 text-orange-700 dark:text-orange-400 border border-orange-200 dark:border-orange-800 hover:bg-orange-100 flex items-center gap-1 font-bold text-[11px] cursor-pointer shadow-xs transition-colors"
                        title="Report selected as Spam"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Report Spam</span>
                      </button>
                      <button
                        onClick={handleDeleteSelected}
                        className="px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800 hover:bg-rose-100 flex items-center gap-1 font-bold text-[11px] cursor-pointer shadow-xs transition-colors"
                        title="Move selected to Trash"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Move to Trash</span>
                      </button>
                    </>
                  ) : (
                    <span
                      className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-400 flex items-center gap-1 select-none"
                      title="Sent emails cannot be deleted (Permanent Audit Record)"
                    >
                      <Lock className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Sent (Locked)</span>
                    </span>
                  )}
                </div>
              )}

              {mailFolder === 'trash' && selectedEmailIds.length === 0 && displayedEmails.length > 0 && (
                <button
                  onClick={handleEmptyTrash}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
                  title="Empty all emails from trash permanently"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Empty Trash Now</span>
                </button>
              )}

              {mailFolder === 'spam' && selectedEmailIds.length === 0 && displayedEmails.length > 0 && (
                <button
                  onClick={handleEmptySpam}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/40 border border-orange-200 dark:border-orange-900/60 flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
                  title="Permanently delete all spam emails"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Empty Spam Now</span>
                </button>
              )}
              {displayedEmails.length > 0 && (
                <button
                  type="button"
                  onClick={() => setExportMenuOpen('toolbar')}
                  disabled={isExporting}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs disabled:opacity-60"
                  title={selectedEmailIds.length > 0 ? 'Export selected emails' : `Export ${mailFolder} folder`}
                >
                  {isExporting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Archive className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />}
                  <span>{selectedEmailIds.length > 0 ? `Export (${selectedEmailIds.length})` : 'Export'}</span>
                </button>
              )}
            </div>

            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 select-none">
              {displayedEmails.length} {displayedEmails.length === 1 ? 'message' : 'messages'}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
            {emailsLoading ? (
              <div className="py-20 flex flex-col items-center justify-center gap-2 text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
                <span className="text-xs font-semibold">Loading messages...</span>
              </div>
            ) : displayedEmails.length === 0 ? (
              mailFolder === 'starred' ? (
                <div className="py-20 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium flex flex-col items-center justify-center gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-500 flex items-center justify-center mb-1 shadow-xs">
                    <Star className="w-6 h-6 fill-amber-400/30 text-amber-500" />
                  </div>
                  <span className="font-bold text-slate-900 dark:text-white text-base">No Starred Messages</span>
                  <span className="text-xs text-slate-400 max-w-xs">
                    Click the star icon on any message to star it.
                  </span>
                </div>
              ) : mailFolder === 'drafts' ? (
                <div className="py-20 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium flex flex-col items-center justify-center gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center mb-1 shadow-xs">
                    <FileText className="w-6 h-6" />
                  </div>
                  <span className="font-bold text-slate-900 dark:text-white text-base">No Saved Drafts</span>
                  <span className="text-xs text-slate-400 max-w-xs">
                    Drafts you save or close while composing will appear here.
                  </span>
                </div>
              ) : mailFolder === 'scheduled' ? (
                <div className="py-20 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium flex flex-col items-center justify-center gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-violet-50 dark:bg-violet-950/40 text-violet-600 flex items-center justify-center mb-1 shadow-xs">
                    <CalendarClock className="w-6 h-6" />
                  </div>
                  <span className="font-bold text-slate-900 dark:text-white text-base">No Scheduled Emails</span>
                  <span className="text-xs text-slate-400 max-w-xs">
                    Use Schedule Send in Compose to pick a calendar date and time for automatic delivery.
                  </span>
                </div>
              ) : mailFolder === 'spam' ? (
                <div className="py-20 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium flex flex-col items-center justify-center gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-orange-50 dark:bg-orange-950/40 text-orange-500 flex items-center justify-center mb-1 shadow-xs">
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <span className="font-bold text-slate-900 dark:text-white text-base">No Spam Messages</span>
                  <span className="text-xs text-slate-400 max-w-xs">
                    Emails flagged as spam or reported by you will appear here.
                  </span>
                </div>
              ) : mailFolder === 'trash' ? (
                <div className="py-20 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium flex flex-col items-center justify-center gap-2">
                  <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mb-1 shadow-xs">
                    <Trash2 className="w-6 h-6" />
                  </div>
                  <span className="font-bold text-slate-900 dark:text-white text-base">Trash is Empty</span>
                  <span className="text-xs text-slate-400 max-w-xs">
                    Messages moved to trash will appear here.
                  </span>
                </div>
              ) : (
                <div className="py-20 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-medium flex flex-col items-center justify-center gap-2">
                  <Inbox className="w-8 h-8 text-slate-300 dark:text-slate-700" />
                  <span>No messages in {mailFolder}</span>
                </div>
              )
            ) : (
              displayedEmails.map((email) => {
                const isChecked = selectedEmailIds.includes(email.id);

                return (
                  <div
                    key={email.id}
                    onClick={() => handleSelectEmail(email)}
                    className={`p-3.5 sm:px-5 transition-colors cursor-pointer relative group flex items-center justify-between gap-3 ${
                      email.unread
                        ? 'bg-slate-50/80 dark:bg-slate-900/90 hover:bg-slate-100/90 dark:hover:bg-slate-800/80 font-medium'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/40 bg-white dark:bg-slate-900'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => handleToggleSelectEmail(email.id, e)}
                        className="w-4 h-4 rounded accent-blue-600 cursor-pointer shrink-0"
                      />

                      <button
                        type="button"
                        onClick={(e) => handleToggleStar(email.id, e)}
                        className="text-slate-400 hover:text-amber-400 cursor-pointer shrink-0 p-0.5"
                        title={email.starred ? 'Starred' : 'Not starred'}
                      >
                        <Star className={`w-4 h-4 ${email.starred ? 'fill-amber-400 text-amber-400' : ''}`} />
                      </button>

                      <div className="flex items-center gap-1.5 sm:gap-2 max-w-[110px] xs:max-w-[140px] sm:w-56 shrink-0 truncate">
                        {email.folder === 'drafts' || email.isDraft ? (
                          <span className="text-sm truncate font-semibold text-slate-700 dark:text-slate-300">
                            <span className="text-rose-600 dark:text-rose-400 font-bold mr-1.5">Draft</span>
                            {email.recipient || email.recipientEmail ? `To: ${email.recipient || email.recipientEmail}` : '(No Recipient)'}
                          </span>
                        ) : email.folder === 'scheduled' || email.isScheduled ? (
                          <span className="text-sm truncate font-semibold text-slate-700 dark:text-slate-300">
                            <span className="text-violet-600 dark:text-violet-400 font-bold mr-1.5">Scheduled</span>
                            To: {email.recipient || email.recipientEmail}
                          </span>
                        ) : (
                          <span className={`text-sm truncate ${email.unread ? 'font-bold text-slate-900 dark:text-white' : 'font-semibold text-slate-700 dark:text-slate-300'}`}>
                            {mailFolder === 'sent' || email.isSent ? `To: ${email.recipient || email.recipientEmail}` : email.sender}
                          </span>
                        )}
                        {getThreadCount(email) > 1 && !(email.folder === 'drafts' || email.isDraft) && (
                          <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 shrink-0 select-none">
                            {getThreadCount(email)}
                          </span>
                        )}
                        {email.unread && (
                          <span className="w-2 h-2 rounded-full bg-blue-600 shrink-0" />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 flex items-center gap-2 truncate">
                        <span className={`text-sm truncate ${email.unread ? 'font-bold text-slate-900 dark:text-slate-100' : 'font-medium text-slate-800 dark:text-slate-200'}`}>
                          {email.subject || '(No Subject)'}
                        </span>
                        {email.attachments && email.attachments.length > 0 && (
                          <Paperclip className="w-3.5 h-3.5 text-blue-500 shrink-0" title={`${email.attachments.length} attachment(s)`} />
                        )}
                        <span className="text-xs text-slate-400 dark:text-slate-500 truncate hidden md:inline">
                          — {email.snippet || (email.folder === 'drafts' || email.isDraft ? 'Click to continue editing' : '')}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                        {mailFolder === 'drafts' || email.isDraft ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteEmail(email.id, true);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                            title="Discard Draft"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ) : mailFolder === 'scheduled' || email.isScheduled ? (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRescheduleTarget(email);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-950/40 cursor-pointer transition-colors"
                              title="Reschedule date & time"
                            >
                              <CalendarClock className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteEmail(email.id, true);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                              title="Cancel scheduled email"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : mailFolder === 'spam' ? (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleSpam(email.id, false);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer transition-colors"
                              title="Not Spam (Move to Inbox)"
                            >
                              <ShieldCheck className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteEmail(email.id, true);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                              title="Delete Permanently"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : mailFolder === 'trash' ? (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRestoreEmail(email.id);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 cursor-pointer transition-colors"
                              title="Restore to Inbox"
                            >
                              <RotateCw className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteEmail(email.id, true);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                              title="Delete Permanently from Trash"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleForwardEmail(email);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                              title="Forward"
                            >
                              <Forward className="w-3.5 h-3.5" />
                            </button>
                            {email.folder !== 'sent' && !email.isSent && email.canDelete !== false ? (
                              <>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleSpam(email.id, true);
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-950/40 cursor-pointer transition-colors"
                                  title="Report Spam"
                                >
                                  <ShieldAlert className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteEmail(email.id, false);
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer transition-colors"
                                  title="Move to Trash"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            ) : (
                              <span className="p-1.5 text-slate-400" title="Sent (Locked)">
                                <Lock className="w-3.5 h-3.5 text-amber-500" />
                              </span>
                            )}
                          </>
                        )}
                      </div>

                      {email.isScheduled && email.scheduledAt ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-violet-50 dark:bg-violet-950/60 text-violet-700 dark:text-violet-300 border border-violet-200 dark:border-violet-800 whitespace-nowrap">
                          <Clock className="w-3 h-3" />
                          <span>
                            {new Date(email.scheduledAt).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit'
                            })}
                          </span>
                        </span>
                      ) : (
                        <>
                          {email.category && (
                            <span className="hidden lg:inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              {email.category}
                            </span>
                          )}
                          <span
                            className={`text-xs whitespace-nowrap ${email.unread ? 'font-bold text-slate-900 dark:text-white' : 'font-medium text-slate-500 dark:text-slate-400'}`}
                            title={formatMailFullDateTime(email)}
                          >
                            {formatMailListTime(email)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {selectedEmail && (
          <div className="flex-1 flex flex-col h-full bg-white dark:bg-slate-900 overflow-hidden">
            <div className="flex-1 flex flex-col h-full overflow-hidden">

              <div className="p-3 sm:p-5 border-b border-slate-200 dark:border-slate-800 shrink-0 bg-slate-50/60 dark:bg-slate-950/40">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-2.5">
                  <div className="flex items-center gap-2 min-w-0 overflow-x-auto scrollbar-none pb-0.5 sm:pb-0">
                    <button
                      onClick={() => setSelectedEmail(null)}
                      className="p-1.5 sm:px-3 sm:py-1.5 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors shrink-0 active:scale-95"
                      title="Back to all messages"
                    >
                      <ArrowLeft className="w-4 h-4 shrink-0" />
                      <span className="hidden sm:inline">All Messages</span>
                    </button>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300 shrink-0 truncate max-w-[130px] sm:max-w-none">
                      {selectedEmail.category || 'Direct Mail'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-300 select-none shrink-0 whitespace-nowrap">
                      <span>{threadMessages.length} {threadMessages.length === 1 ? 'mail' : 'mails in thread'}</span>
                      {threadLoading && <Loader2 className="w-3 h-3 animate-spin text-blue-600" />}
                    </span>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-1 sm:gap-1.5 shrink-0 overflow-x-auto scrollbar-none pt-1 sm:pt-0 border-t border-slate-200/60 dark:border-slate-800/60 sm:border-t-0">
                    {threadMessages.length > 1 && (
                      <button
                        type="button"
                        onClick={toggleAllMessages}
                        className="px-2 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-1 cursor-pointer transition-colors shadow-xs shrink-0"
                        title="Expand or collapse older replies"
                      >
                        <ChevronsUpDown className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">
                          {Object.values(collapsedMsgIds).some(Boolean) ? 'Expand All' : 'Collapse Older'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleSummarizeThread}
                      disabled={summaryLoading}
                      className="px-2 sm:px-3 py-1.5 rounded-xl text-xs font-bold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-800/70 flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors shrink-0 disabled:opacity-60"
                      title="Generate AI summary of this conversation"
                    >
                      {summaryLoading ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-600" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      )}
                      <span className="hidden md:inline">{summaryLoading ? 'Summarizing...' : 'AI Summarize'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setExportMenuOpen('reader')}
                      disabled={isExporting}
                      className="px-2 sm:px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors shrink-0 disabled:opacity-60"
                      title="Export thread in ZIP (with attachments) or other formats"
                    >
                      {isExporting ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
                      ) : (
                        <Archive className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      )}
                      <span className="hidden md:inline">Export</span>
                    </button>

                    <button
                      onClick={() => handleForwardEmail(selectedEmail)}
                      className="px-2 sm:px-3 py-1.5 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors shrink-0"
                      title="Forward thread"
                    >
                      <Forward className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                      <span className="hidden md:inline">Forward</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => fetchEmailsData(true)}
                      disabled={isRefreshing}
                      className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-blue-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition-colors shrink-0"
                      title="Refresh thread"
                    >
                      <RotateCw className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isRefreshing ? 'animate-spin text-blue-600' : ''}`} />
                    </button>

                    <button
                      onClick={(e) => handleToggleStar(selectedEmail.id, e)}
                      className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                      title="Star thread"
                    >
                      <Star className={`w-4 h-4 sm:w-4.5 sm:h-4.5 ${selectedEmail.starred ? 'fill-amber-400 text-amber-400' : ''}`} />
                    </button>

                    {selectedEmail.folder === 'sent' || selectedEmail.isSent || selectedEmail.canDelete === false ? (
                      <div
                        className="flex items-center gap-1 px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 text-amber-700 dark:text-amber-400 text-xs font-bold select-none shrink-0"
                        title="Compliance Policy: Sent emails cannot be deleted once sent."
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span className="hidden md:inline">Sent (Permanent)</span>
                      </div>
                    ) : selectedEmail.folder === 'scheduled' || selectedEmail.isScheduled ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => setRescheduleTarget(selectedEmail)}
                          className="px-2 py-1.5 rounded-xl text-xs font-bold text-violet-700 dark:text-violet-400 hover:bg-violet-50 dark:hover:bg-violet-950/40 bg-white dark:bg-slate-800 border border-violet-200 dark:border-violet-800 flex items-center gap-1 cursor-pointer shadow-xs transition-colors shrink-0"
                          title="Reschedule date & time"
                        >
                          <CalendarClock className="w-3.5 h-3.5 text-violet-600" />
                          <span className="hidden md:inline">Reschedule</span>
                        </button>
                        <button
                          onClick={() => handleDeleteEmail(selectedEmail.id, true)}
                          className="px-2 py-1.5 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800 flex items-center gap-1 cursor-pointer shadow-xs transition-colors shrink-0"
                          title="Cancel scheduled email"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                          <span className="hidden md:inline">Cancel Schedule</span>
                        </button>
                      </div>
                    ) : selectedEmail.folder === 'spam' ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleToggleSpam(selectedEmail.id, false)}
                          className="px-2 py-1.5 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 cursor-pointer shadow-xs transition-colors shrink-0"
                          title="Mark as Not Spam"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="hidden md:inline">Not Spam</span>
                        </button>
                        <button
                          onClick={() => handleDeleteEmail(selectedEmail.id, true)}
                          className="px-2 py-1.5 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800 flex items-center gap-1 cursor-pointer shadow-xs transition-colors shrink-0"
                          title="Delete permanently"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                          <span className="hidden md:inline">Delete Forever</span>
                        </button>
                      </div>
                    ) : selectedEmail.folder === 'trash' ? (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleRestoreEmail(selectedEmail.id)}
                          className="px-2 py-1.5 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 bg-white dark:bg-slate-800 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 cursor-pointer shadow-xs transition-colors shrink-0"
                          title="Restore email to inbox"
                        >
                          <RotateCw className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="hidden md:inline">Restore</span>
                        </button>
                        <button
                          onClick={() => handleDeleteEmail(selectedEmail.id, true)}
                          className="px-2 py-1.5 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800 flex items-center gap-1 cursor-pointer shadow-xs transition-colors shrink-0"
                          title="Delete permanently from trash"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                          <span className="hidden md:inline">Delete Permanently</span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          onClick={() => handleToggleSpam(selectedEmail.id, true)}
                          className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-950/40 cursor-pointer shrink-0"
                          title="Report Spam"
                        >
                          <ShieldAlert className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteEmail(selectedEmail.id, false)}
                          className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                          title="Move to trash"
                        >
                          <Trash2 className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                        </button>
                      </div>
                    )}

                    <button
                      onClick={() => setSelectedEmail(null)}
                      className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer flex items-center justify-center shrink-0"
                      title="Close email view"
                    >
                      <X className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
                    </button>
                  </div>
                </div>

                <h2 className="text-base sm:text-2xl font-extrabold text-slate-900 dark:text-white leading-tight break-words">
                  {normalizeSubject(selectedEmail.subject)}
                </h2>

                {(selectedEmail.folder === 'scheduled' || selectedEmail.isScheduled) && selectedEmail.scheduledAt && (
                  <div className="mt-3 p-3 rounded-xl bg-violet-50 dark:bg-violet-950/40 border border-violet-200 dark:border-violet-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 text-violet-800 dark:text-violet-300">
                      <CalendarClock className="w-4 h-4 shrink-0 text-violet-600" />
                      <span>
                        <strong>Scheduled Delivery:</strong>{' '}
                        {new Date(selectedEmail.scheduledAt).toLocaleString('en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                          year: 'numeric',
                          hour: 'numeric',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRescheduleTarget(selectedEmail)}
                      className="px-3 py-1 rounded-lg bg-white dark:bg-slate-900 border border-violet-300 dark:border-violet-800 text-violet-700 dark:text-violet-300 font-bold hover:bg-violet-100 cursor-pointer shrink-0"
                    >
                      Change Date / Time
                    </button>
                  </div>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-7 space-y-4">
                {!summaryData && !summaryLoading && threadMessages.length >= 3 && (
                  <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/80 dark:border-indigo-900/60 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 text-indigo-800 dark:text-indigo-300">
                      <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                      <span>
                        Lengthy conversation ({threadMessages.length} messages). Want a quick AI summary?
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleSummarizeThread}
                      className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer shrink-0 transition-colors"
                    >
                      Summarize Thread
                    </button>
                  </div>
                )}

                {summaryError && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
                    <span>{summaryError}</span>
                    <button type="button" onClick={() => setSummaryError('')} className="p-1 hover:opacity-70 cursor-pointer">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {summaryData && (
                  <div className="rounded-2xl border border-indigo-200 dark:border-indigo-800/70 bg-gradient-to-br from-indigo-50/80 via-white to-blue-50/60 dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-900 p-4 sm:p-5 shadow-xs space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <span>AI Conversation Summary</span>
                            {summaryData.stats?.readingTimeSaved && (
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300">
                                {summaryData.stats.readingTimeSaved}
                              </span>
                            )}
                          </div>
                          {summaryData.stats && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {summaryData.stats.messageCount} {summaryData.stats.messageCount === 1 ? 'message' : 'messages'} • {summaryData.stats.participantCount} {summaryData.stats.participantCount === 1 ? 'participant' : 'participants'}
                              {summaryData.stats.attachmentCount > 0 ? ` • ${summaryData.stats.attachmentCount} attachment(s)` : ''}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleCopySummary}
                          className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 flex items-center gap-1 cursor-pointer"
                          title="Copy summary"
                        >
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSummaryData(null)}
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-white/80 dark:hover:bg-slate-800 cursor-pointer"
                          title="Dismiss summary"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                      {summaryData.overview}
                    </p>

                    {summaryData.keyPoints && summaryData.keyPoints.length > 0 && (
                      <div className="space-y-1">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                          Key Points
                        </div>
                        <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                          {summaryData.keyPoints.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {summaryData.actionItems && summaryData.actionItems.length > 0 && (
                      <div className="space-y-1 pt-1 border-t border-indigo-100 dark:border-indigo-900/50">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                          Action Items &amp; Open Questions
                        </div>
                        <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-4">
                          {summaryData.actionItems.map((act, i) => (
                            <li key={i}>{act}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}

                {threadMessages.map((msg, idx) => {
                  const isMe = msg.senderEmail?.toLowerCase() === (user.email || '').toLowerCase().trim();
                  const isCollapsed = Boolean(collapsedMsgIds[msg.id]);
                  const isLatest = idx === threadMessages.length - 1;
                  const isOriginal = idx === 0;

                  return (
                    <div key={msg.id || idx} className="space-y-4">
                      {idx > 0 && (
                        <div className="flex items-center justify-center my-1 select-none">
                          <div className="h-5 w-0.5 bg-slate-200 dark:bg-slate-700" />
                        </div>
                      )}

                      <div
                        className={`rounded-2xl border transition-all ${
                          isLatest
                            ? 'bg-white dark:bg-slate-900 border-blue-200 dark:border-blue-900/60 shadow-sm'
                            : 'bg-white/90 dark:bg-slate-900/80 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        {isCollapsed ? (
                          <div
                            onClick={() => toggleCollapseMessage(msg.id)}
                            className="p-3.5 sm:p-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-2xl select-none"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <UserAvatar
                                src={isMe ? user?.avatar : msg.senderAvatar}
                                name={msg.sender}
                                fallback="U"
                                className={`w-8 h-8 rounded-xl text-xs ${
                                  isMe ? 'bg-blue-600 text-white' : 'bg-indigo-600 text-white'
                                }`}
                              />
                              <div className="min-w-0">
                                <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
                                  <span>{isMe ? 'You' : msg.sender}</span>
                                  {isMe && (
                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold">
                                      Me
                                    </span>
                                  )}
                                  <span className="text-[10px] text-slate-400 font-normal">
                                    #{idx + 1}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                  {msg.snippet || msg.body?.slice(0, 75)}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {msg.attachments && msg.attachments.length > 0 && (
                                <Paperclip className="w-3.5 h-3.5 text-blue-500 shrink-0" title={`${msg.attachments.length} attachment(s)`} />
                              )}
                              <span className="text-xs text-slate-400 font-medium whitespace-nowrap" title={formatMailFullDateTime(msg)}>
                                {formatMailFullDateTime(msg)}
                              </span>
                              <ChevronDown className="w-4 h-4 text-slate-400" />
                            </div>
                          </div>
                        ) : (
                          <div className="p-4 sm:p-5 sm:px-6">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
                              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                                <UserAvatar
                                  src={isMe ? user?.avatar : msg.senderAvatar}
                                  name={msg.sender}
                                  fallback="U"
                                  className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl text-xs sm:text-sm shadow-xs ${
                                    isMe ? 'bg-blue-600 text-white' : 'bg-indigo-600 text-white'
                                  }`}
                                />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
                                    <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                                      {isMe ? 'You' : msg.sender}
                                    </span>
                                    {isMe && (
                                      <span className="text-[9px] sm:text-[10px] px-1.5 py-0.2 rounded bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 font-bold shrink-0">
                                        Me
                                      </span>
                                    )}
                                    <span className="px-1.5 sm:px-2 py-0.2 sm:py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700 shrink-0">
                                      {isOriginal ? 'Original Email' : isLatest ? 'Latest Reply' : `Reply #${idx}`}
                                    </span>
                                  </div>
                                  <div className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium truncate mt-0.5 flex items-center gap-1">
                                    <span className="font-mono text-slate-400 truncate">&lt;{msg.senderEmail}&gt;</span>
                                    <span className="shrink-0">•</span>
                                    <span className="truncate">to {msg.recipient || msg.recipientEmail || 'me'}</span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between sm:justify-end gap-1.5 shrink-0 pl-11 sm:pl-0">
                                <span className="text-[11px] sm:text-xs text-slate-400 font-medium whitespace-nowrap" title={formatMailFullDateTime(msg)}>
                                  {formatMailFullDateTime(msg)}
                                </span>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleForwardEmail(msg)}
                                    className="p-1 sm:p-1.5 rounded-lg text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
                                    title="Forward message"
                                  >
                                    <Forward className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => handleToggleStar(msg.id, e)}
                                    className="p-1 sm:p-1.5 rounded-lg text-slate-400 hover:text-amber-400 cursor-pointer transition-colors"
                                    title="Star message"
                                  >
                                    <Star className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${msg.starred ? 'fill-amber-400 text-amber-400' : ''}`} />
                                  </button>
                                  {threadMessages.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => toggleCollapseMessage(msg.id)}
                                      className="p-1 sm:p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer transition-colors"
                                      title="Collapse message"
                                    >
                                      <ChevronUp className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="py-4 text-sm sm:text-base text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-line font-normal">
                              {msg.body}
                            </div>

                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 space-y-2">
                                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                                  <Paperclip className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                                  <span>Delivered Attachments ({msg.attachments.length})</span>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                                  {msg.attachments.map((att, aIdx) => (
                                    <div
                                      key={aIdx}
                                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 hover:bg-slate-100/70 dark:hover:bg-slate-900/60 transition-all flex flex-col justify-between"
                                    >
                                      {att.type?.startsWith('image/') ? (
                                        <div
                                          onClick={() => setPreviewMedia(att)}
                                          className="mb-2 relative rounded-lg overflow-hidden bg-slate-200 dark:bg-slate-800 h-28 flex items-center justify-center cursor-pointer group"
                                          title="Click to view full image"
                                        >
                                          <img src={att.data} alt={att.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                                          <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold">
                                            Enlarge
                                          </div>
                                        </div>
                                      ) : att.type?.startsWith('audio/') ? (
                                        <div className="mb-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 p-2 flex flex-col justify-center">
                                          <audio src={att.data} controls className="w-full h-8" />
                                        </div>
                                      ) : (
                                        <div className="mb-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 h-20 flex items-center justify-center text-blue-600 dark:text-blue-400">
                                          <FileText className="w-8 h-8" />
                                        </div>
                                      )}
                                      <div className="flex items-center justify-between gap-2">
                                        <div className="min-w-0">
                                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate" title={att.name}>
                                            {att.name}
                                          </p>
                                          <p className="text-[10px] text-slate-400 font-medium">
                                            {((att.size || 0) / 1024).toFixed(0)} KB
                                          </p>
                                        </div>
                                        <a
                                          href={att.data}
                                          download={att.name}
                                          className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white shrink-0 cursor-pointer shadow-xs transition-colors"
                                          title={`Download ${att.name}`}
                                        >
                                          <Download className="w-3.5 h-3.5" />
                                        </a>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {(() => {
                  const otherParty = getOtherParty(selectedEmail);
                  return (
                    <div className="mt-6 pt-2">
                      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-sm overflow-hidden focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/20 transition-all">
                        <div className="px-4 py-2.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                          <div className="flex items-center gap-2 text-xs font-bold text-slate-700 dark:text-slate-300">
                            <Reply className="w-3.5 h-3.5 text-blue-600" />
                            <span>Reply to {otherParty.name}</span>
                            <span className="text-[11px] font-normal text-slate-400 font-mono">
                              &lt;{otherParty.email}&gt;
                            </span>
                          </div>
                          <span className="text-[11px] font-medium text-slate-400 hidden sm:inline">
                            Conversation thread response
                          </span>
                        </div>

                        <form onSubmit={handleSendQuickReply} className="p-4 space-y-3">
                          <textarea
                            ref={replyTextareaRef}
                            rows={3}
                            value={quickReplyText}
                            onChange={(e) => setQuickReplyText(e.target.value)}
                            placeholder={`Reply to ${otherParty.name}...`}
                            className="w-full text-sm sm:text-base bg-transparent border-none text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none resize-none leading-relaxed"
                          />

                          {replyAttachments.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                              {replyAttachments.map((att, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center gap-1.5 pl-2 pr-1.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs shadow-xs"
                                >
                                  {att.type?.startsWith('image/') ? (
                                    <img src={att.data} alt={att.name} className="w-4 h-4 rounded object-cover shrink-0" />
                                  ) : (
                                    <FileText className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                                  )}
                                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[120px]">
                                    {att.name}
                                  </span>
                                  <span className="text-[10px] text-slate-400">
                                    ({(att.size / 1024).toFixed(0)} KB)
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => removeReplyAttachment(idx)}
                                    className="p-0.5 hover:text-rose-500 rounded text-slate-400 cursor-pointer"
                                    title="Remove attachment"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="relative flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                            <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                              <input
                                ref={replyFileInputRef}
                                type="file"
                                multiple
                                onChange={handleReplyFileSelect}
                                className="hidden"
                                accept="image/*,.pdf,.doc,.docx,.txt,.zip,.csv,.mp4,.mp3"
                              />

                              <button
                                type="button"
                                onClick={() => replyFileInputRef.current?.click()}
                                className="p-2 rounded-xl hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer relative"
                                title="Attach files (Images, PDFs, docs, videos)"
                              >
                                <Paperclip className="w-4 h-4" />
                                {replyAttachments.length > 0 && (
                                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center">
                                    {replyAttachments.length}
                                  </span>
                                )}
                              </button>

                              <div className="relative" ref={replyEmojiPickerRef}>
                                <button
                                  type="button"
                                  onClick={() => setReplyEmojiOpen(!replyEmojiOpen)}
                                  className={`p-2 rounded-xl hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-slate-800 transition-colors cursor-pointer ${
                                    replyEmojiOpen ? 'text-amber-500 bg-amber-50 dark:bg-slate-800' : ''
                                  }`}
                                  title="Insert emoji"
                                >
                                  <Smile className="w-4 h-4" />
                                </button>

                                {replyEmojiOpen && (
                                  <div className="absolute bottom-12 left-0 z-50 w-72 sm:w-80 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
                                    <div className="flex items-center gap-1 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800 overflow-x-auto scrollbar-none">
                                      {EMOJI_CATEGORIES.map((cat) => (
                                        <button
                                          key={cat.name}
                                          type="button"
                                          onClick={() => setReplyEmojiCat(cat.name)}
                                          className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                                            replyEmojiCat === cat.name
                                              ? 'bg-blue-600 text-white shadow-xs'
                                              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                                          }`}
                                        >
                                          <span>{cat.icon}</span>
                                          <span>{cat.name}</span>
                                        </button>
                                      ))}
                                    </div>
                                    <div className="grid grid-cols-6 sm:grid-cols-7 gap-1 max-h-44 overflow-y-auto p-1 scrollbar-none text-xl sm:text-2xl">
                                      {EMOJI_CATEGORIES.find((c) => c.name === replyEmojiCat)?.emojis.map((emoji, eIdx) => (
                                        <button
                                          key={eIdx}
                                          type="button"
                                          onClick={() => handleInsertReplyEmoji(emoji)}
                                          className="h-8 w-8 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer hover:scale-120 transition-transform active:scale-95"
                                          title={emoji}
                                        >
                                          {emoji}
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="flex items-center gap-2">
                              {(quickReplyText.trim() || replyAttachments.length > 0) && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setQuickReplyText('');
                                    setReplyAttachments([]);
                                  }}
                                  className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer transition-colors"
                                >
                                  Discard
                                </button>
                              )}
                              <button
                                type="submit"
                                disabled={isSendingReply || (!quickReplyText.trim() && replyAttachments.length === 0)}
                                className="px-5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white flex items-center gap-2 shadow-md shadow-blue-600/20 cursor-pointer transition-all active:scale-95"
                              >
                                {isSendingReply ? (
                                  <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    <span>Delivering...</span>
                                  </>
                                ) : (
                                  <>
                                    <Reply className="w-3.5 h-3.5" />
                                    <span>Send Reply</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </div>
                        </form>
                      </div>
                    </div>
                  );
                })()}

                <div ref={threadEndRef} />
              </div>
            </div>
          </div>
        )}
      </div>

      {composeOpen && (
        <div className="fixed inset-x-3 bottom-3 sm:inset-x-auto sm:right-6 sm:bottom-6 z-50 sm:w-140 max-h-[92vh] flex flex-col bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-bottom-5">
          <div className="px-4 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white flex items-center justify-between shrink-0 select-none">
            <div className="flex items-center gap-2">
              {editingDraftId ? <FileText className="w-4 h-4" /> : <Send className="w-4 h-4" />}
              <span className="font-bold text-sm">{editingDraftId ? 'Edit Draft' : 'New Message'}</span>
            </div>
            <button
              type="button"
              onClick={handleCloseCompose}
              className="p-1 hover:bg-white/20 rounded-lg cursor-pointer transition-colors"
              title="Save & Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleSendCompose} className="p-4 flex-1 flex flex-col overflow-y-auto space-y-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <span className="text-xs font-bold text-slate-500 dark:text-slate-400 w-12 shrink-0">To:</span>
                <input
                  type="email"
                  required
                  value={composeData.to}
                  onChange={(e) => {
                    setComposeData({ ...composeData, to: e.target.value });
                    setRecipientValid(null);
                    setComposeError('');
                  }}
                  onBlur={handleCheckRecipient}
                  placeholder="Enter recipient email address..."
                  className="flex-1 text-sm bg-transparent border-none text-slate-900 dark:text-white focus:outline-none placeholder:text-slate-400"
                />
                {recipientChecking && (
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                )}
                {recipientValid?.exists && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2 py-0.5 rounded-full shrink-0">
                    <Check className="w-3 h-3" />
                    <span>{recipientValid.user?.name || 'Verified User'}</span>
                  </span>
                )}
              </div>

              {composeError && (
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-900/70 text-rose-700 dark:text-rose-400 text-xs flex items-center gap-2 animate-in fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="font-semibold leading-relaxed">{composeError}</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 w-12 shrink-0">Subject:</span>
              <input
                type="text"
                required
                value={composeData.subject}
                onChange={(e) => setComposeData({ ...composeData, subject: e.target.value })}
                placeholder="Enter subject"
                className="flex-1 text-sm bg-transparent border-none text-slate-900 dark:text-white focus:outline-none placeholder:text-slate-400"
              />
            </div>

            <div className="flex-1 min-h-[140px] relative">
              <textarea
                ref={textareaRef}
                rows={6}
                value={composeData.body}
                onChange={(e) => setComposeData({ ...composeData, body: e.target.value })}
                placeholder="Write your email here..."
                className="w-full text-sm bg-transparent border-none text-slate-900 dark:text-white focus:outline-none placeholder:text-slate-400 resize-none leading-relaxed"
              />
            </div>

            {attachments.length > 0 && (
              <div className="pt-2 pb-1 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <Paperclip className="w-3 h-3 text-blue-600" />
                  <span>Attached Media ({attachments.length})</span>
                </div>
                <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto scrollbar-none">
                  {attachments.map((att, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 pl-2 pr-1.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs shadow-xs"
                    >
                      {att.type?.startsWith('image/') ? (
                        <img src={att.data} alt={att.name} className="w-5 h-5 rounded object-cover shrink-0" />
                      ) : (
                        <FileText className="w-4 h-4 text-blue-500 shrink-0" />
                      )}
                      <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[140px]">
                        {att.name}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        ({(att.size / 1024).toFixed(0)} KB)
                      </span>
                      <button
                        type="button"
                        onClick={() => removeAttachment(idx)}
                        className="p-0.5 hover:text-rose-500 rounded text-slate-400 cursor-pointer"
                        title="Remove attachment"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="relative flex items-center justify-between pt-3 border-t border-slate-200 dark:border-slate-800 shrink-0">
              <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                  accept="image/*,.pdf,.doc,.docx,.txt,.zip,.csv,.mp4,.mp3"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-2 rounded-xl hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors cursor-pointer relative"
                  title="Attach media files (Images, PDFs, docs, videos)"
                >
                  <Paperclip className="w-4 h-4" />
                  {attachments.length > 0 && (
                    <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {attachments.length}
                    </span>
                  )}
                </button>

                <div className="relative" ref={emojiPickerRef}>
                  <button
                    type="button"
                    onClick={() => setEmojiPickerOpen(!emojiPickerOpen)}
                    className={`p-2 rounded-xl hover:text-amber-500 hover:bg-amber-50 dark:hover:bg-slate-800 transition-colors cursor-pointer ${
                      emojiPickerOpen ? 'text-amber-500 bg-amber-50 dark:bg-slate-800' : ''
                    }`}
                    title="Insert emojis"
                  >
                    <Smile className="w-4 h-4" />
                  </button>

                  {emojiPickerOpen && (
                    <div className="absolute bottom-12 left-0 z-50 w-72 sm:w-80 p-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
                      <div className="flex items-center gap-1 pb-2 mb-2 border-b border-slate-100 dark:border-slate-800 overflow-x-auto scrollbar-none">
                        {EMOJI_CATEGORIES.map((cat) => (
                          <button
                            key={cat.name}
                            type="button"
                            onClick={() => setSelectedEmojiCat(cat.name)}
                            className={`px-2 py-1 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                              selectedEmojiCat === cat.name
                                ? 'bg-blue-600 text-white shadow-xs'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                          >
                            <span>{cat.icon}</span>
                            <span>{cat.name}</span>
                          </button>
                        ))}
                      </div>

                      <div className="grid grid-cols-6 sm:grid-cols-7 gap-1 max-h-48 overflow-y-auto p-1 scrollbar-none text-xl sm:text-2xl">
                        {EMOJI_CATEGORIES.find((c) => c.name === selectedEmojiCat)?.emojis.map((emoji, eIdx) => (
                          <button
                            key={eIdx}
                            type="button"
                            onClick={() => handleInsertEmoji(emoji)}
                            className="h-9 w-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer hover:scale-120 transition-transform active:scale-95"
                            title={emoji}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDiscardCompose}
                  disabled={isSending || isSavingDraft}
                  className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer transition-colors disabled:opacity-50"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveDraft(false)}
                  disabled={isSending || isSavingDraft}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                >
                  {isSavingDraft ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <Save className="w-3.5 h-3.5" />
                      <span>Save Draft</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleOpenScheduleFromCompose}
                  disabled={isSending || isSavingDraft || isScheduling}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
                  title="Schedule email for a specific calendar date & time"
                >
                  <CalendarClock className="w-3.5 h-3.5" />
                  <span>Schedule</span>
                </button>
                <button
                  type="submit"
                  disabled={isSending || isSavingDraft || isScheduling}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white flex items-center gap-2 shadow-md shadow-blue-600/20 cursor-pointer transition-all active:scale-95"
                >
                  {isSending ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Delivering...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>Send Email</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {previewMedia && (
        <div
          onClick={() => setPreviewMedia(null)}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl max-h-[90vh] bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden shadow-2xl flex flex-col"
          >
            <div className="px-4 py-3 bg-slate-950 flex items-center justify-between text-white border-b border-slate-800">
              <span className="font-bold text-sm truncate">{previewMedia.name}</span>
              <div className="flex items-center gap-2">
                <a
                  href={previewMedia.data}
                  download={previewMedia.name}
                  className="p-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
                  title="Download"
                >
                  <Download className="w-4 h-4" />
                </a>
                <button
                  onClick={() => setPreviewMedia(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-2 flex items-center justify-center overflow-auto max-h-[80vh]">
              <img src={previewMedia.data} alt={previewMedia.name} className="max-w-full max-h-[75vh] object-contain rounded-lg" />
            </div>
          </div>
        </div>
      )}
      <ScheduleCalendarModal
        isOpen={scheduleModalOpen}
        title="Schedule Email Send"
        confirmLabel="Schedule Email"
        onClose={() => setScheduleModalOpen(false)}
        onConfirm={handleConfirmScheduleCompose}
        isSubmitting={isScheduling}
      />

      <ScheduleCalendarModal
        isOpen={Boolean(rescheduleTarget)}
        initialDate={rescheduleTarget?.scheduledAt}
        title="Reschedule Email"
        confirmLabel="Update Schedule"
        onClose={() => setRescheduleTarget(null)}
        onConfirm={handleConfirmReschedule}
        isSubmitting={isScheduling}
      />

      {exportMenuOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          onClick={() => setExportMenuOpen(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/70 dark:bg-slate-950/40">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Archive className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {exportMenuOpen === 'reader'
                      ? 'Export Conversation'
                      : selectedEmailIds.length > 0
                        ? `Export ${selectedEmailIds.length} Selected Email(s)`
                        : `Export ${mailFolder.charAt(0).toUpperCase() + mailFolder.slice(1)} Folder`}
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Choose a format to download your emails
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setExportMenuOpen(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 space-y-1.5">
              {[
                {
                  fmt: 'zip',
                  title: 'ZIP Archive (Emails + Attachments)',
                  badge: 'Recommended'
                },
                {
                  fmt: 'eml',
                  title: 'EML Email File (.eml)'
                }
              ].map((opt) => {
                const scope =
                  exportMenuOpen === 'reader'
                    ? 'thread'
                    : selectedEmailIds.length > 0
                      ? 'selected'
                      : 'folder';
                return (
                  <button
                    key={opt.fmt}
                    type="button"
                    disabled={isExporting}
                    onClick={() => handleExportEmails(opt.fmt, scope)}
                    className="w-full text-left p-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 hover:bg-blue-50/50 dark:hover:bg-blue-950/30 transition-all flex items-center justify-between gap-3 cursor-pointer disabled:opacity-60"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                          {opt.title}
                        </span>
                        {opt.badge && (
                          <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300">
                            {opt.badge}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="px-2 py-1 rounded-lg text-[10px] font-mono font-bold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
                      .{opt.fmt}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
