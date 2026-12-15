import cron from 'node-cron';
import Email from '../models/Email.js';
import { createNotificationAndEmit } from './notificationHelper.js';
import { detectSpam } from './spamDetector.js';

let isProcessing = false;
let schedulerTask = null;

export const processScheduledEmails = async (io) => {
  if (isProcessing) return;
  isProcessing = true;

  try {
    const now = new Date();
    const dueEmails = await Email.find({
      isScheduled: true,
      scheduleStatus: 'pending',
      scheduledAt: { $lte: now }
    })
      .select('_id')
      .limit(50);

    for (const candidate of dueEmails) {
      const email = await Email.findOneAndUpdate(
        {
          _id: candidate._id,
          isScheduled: true,
          scheduleStatus: 'pending',
          scheduledAt: { $lte: new Date() }
        },
        { $set: { scheduleStatus: 'processing' } },
        { new: true }
      );

      if (!email) continue;

      try {
        const isSelfSend =
          email.sender?.toString() &&
          email.recipient?.toString() &&
          email.sender.toString() === email.recipient.toString();

        const isKnownSpamSender = email.recipient
          ? Boolean(
            await Email.exists({
              recipient: email.recipient,
              senderEmail: (email.senderEmail || '').toLowerCase().trim(),
              isSpamByRecipient: true
            })
          )
          : false;

        const spamCheck = detectSpam({ subject: email.subject, body: email.body });
        const shouldFlagSpam = isKnownSpamSender || spamCheck.isSpam;
        const resolvedSpamReason = isKnownSpamSender
          ? 'Sender previously marked as spam'
          : (spamCheck.isSpam ? spamCheck.reason : '');

        const deliveredAt = new Date();
        email.isScheduled = false;
        email.scheduleStatus = 'sent';
        email.scheduleError = '';
        email.sentAt = deliveredAt;
        email.isSpamByRecipient = shouldFlagSpam;
        email.spamReason = resolvedSpamReason;
        email.spamDetectedAt = shouldFlagSpam ? deliveredAt : null;

        await email.save();

        if (!email.isSpamByRecipient && email.recipient) {
          await createNotificationAndEmit(io, {
            userId: email.recipient,
            title: `New Email from ${email.senderName}`,
            message: `${email.senderName} sent you an email: "${email.subject}"`,
            type: 'email',
            relatedEmail: email._id,
            unread: true
          });
        }

        if (io && email.recipient) {
          io.to(email.recipient.toString()).emit('new_email', {
            id: email._id,
            threadId: email.threadId,
            sender: email.senderName,
            senderEmail: email.senderEmail,
            subject: email.subject,
            snippet: email.snippet,
            isSpam: email.isSpamByRecipient,
            createdAt: deliveredAt
          });
        }

        if (!isSelfSend && email.sender) {
          await createNotificationAndEmit(io, {
            userId: email.sender,
            title: 'Scheduled Email Sent',
            message: `Your scheduled email "${email.subject}" was delivered to ${email.recipientName} (${email.recipientEmail}).`,
            type: 'email',
            relatedEmail: email._id,
            unread: false
          });
        }

        if (io && email.sender) {
          io.to(email.sender.toString()).emit('scheduled_email_sent', {
            id: email._id,
            subject: email.subject,
            recipientName: email.recipientName,
            recipientEmail: email.recipientEmail,
            sentAt: deliveredAt
          });
        }
      } catch (err) {
        console.error(`Failed to deliver scheduled email ${email._id}:`, err);
        await Email.updateOne(
          { _id: email._id },
          {
            $set: {
              scheduleStatus: 'failed',
              scheduleError: err.message || 'Delivery failed'
            }
          }
        ).catch(() => { });
      }
    }
  } catch (err) {
    console.error('Error in email cron scheduler:', err);
  } finally {
    isProcessing = false;
  }
};


export const startEmailScheduler = (io) => {
  if (schedulerTask) return schedulerTask;

  // Run every 15 seconds for accurate calendar date & time delivery
  schedulerTask = cron.schedule('*/15 * * * * *', () => {
    processScheduledEmails(io);
  });

  // Also run once immediately on startup to catch any emails due while server was down
  processScheduledEmails(io);

  console.log('✅ Email Cron Scheduler started');
  return schedulerTask;
};
