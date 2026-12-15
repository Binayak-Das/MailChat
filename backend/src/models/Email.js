import mongoose from 'mongoose';

const attachmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  size: {
    type: Number,
    required: true
  },
  type: {
    type: String,
    required: true
  },
  data: {
    type: String,
    required: true
  }
});

const emailSchema = new mongoose.Schema(
  {
    sender: {
      type: String,
      required: true
    },
    senderName: {
      type: String,
      required: true,
      trim: true
    },
    senderEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    recipient: {
      type: String,
      default: ''
    },
    recipientName: {
      type: String,
      default: '',
      trim: true
    },
    recipientEmail: {
      type: String,
      default: '',
      lowercase: true,
      trim: true
    },
    subject: {
      type: String,
      default: '',
      trim: true
    },
    body: {
      type: String,
      default: ''
    },
    snippet: {
      type: String,
      default: ''
    },
    isDraft: {
      type: Boolean,
      default: false,
      index: true
    },
    attachments: [attachmentSchema],
    category: {
      type: String,
      default: 'Direct Mail'
    },
    threadId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Email',
      index: true
    },
    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Email'
    },
    isStarredBySender: {
      type: Boolean,
      default: false
    },
    isStarredByRecipient: {
      type: Boolean,
      default: false
    },
    isRead: {
      type: Boolean,
      default: false
    },
    deletedByRecipient: {
      type: Boolean,
      default: false
    },
    permanentlyDeletedByRecipient: {
      type: Boolean,
      default: false
    },

    deletedBySender: {
      type: Boolean,
      default: false
    },
    isSpamByRecipient: {
      type: Boolean,
      default: false,
      index: true
    },
    spamReason: {
      type: String,
      default: ''
    },
    spamDetectedAt: {
      type: Date,
      default: null
    },
    isScheduled: {
      type: Boolean,
      default: false,
      index: true
    },
    scheduledAt: {
      type: Date,
      default: null,
      index: true
    },
    scheduleStatus: {
      type: String,
      enum: ['none', 'pending', 'processing', 'sent', 'cancelled', 'failed'],
      default: 'none'
    },
    scheduleError: {
      type: String,
      default: ''
    },
    sentAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

emailSchema.index({ sender: 1, createdAt: -1 });
emailSchema.index({ sender: 1, isDraft: 1, updatedAt: -1 });
emailSchema.index({ recipient: 1, createdAt: -1 });
emailSchema.index({ recipient: 1, isSpamByRecipient: 1, createdAt: -1 });
emailSchema.index({ isScheduled: 1, scheduleStatus: 1, scheduledAt: 1 });
emailSchema.index({ recipientEmail: 1 });
emailSchema.index({ senderEmail: 1 });
emailSchema.index({ threadId: 1, createdAt: 1 });

export default mongoose.model('Email', emailSchema);
