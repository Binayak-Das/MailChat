import mongoose from 'mongoose';

const chatbotQuerySchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      index: true
    },
    userName: {
      type: String,
      trim: true,
      default: 'Unknown User'
    },
    userEmail: {
      type: String,
      trim: true,
      default: ''
    },
    query: {
      type: String,
      required: [true, 'Query text is required'],
      trim: true
    },
    botResponse: {
      type: String,
      required: true,
      trim: true
    },
    botStatus: {
      type: String,
      enum: ['matched', 'out_of_scope', 'restricted'],
      default: 'matched'
    },
    status: {
      type: String,
      enum: ['solved', 'pending'],
      default: 'pending',
      index: true
    },
    adminSolution: {
      type: String,
      trim: true,
      default: ''
    },
    solvedBy: {
      type: String,
      default: ''
    },
    solvedByName: {
      type: String,
      trim: true,
      default: ''
    },
    solvedAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

chatbotQuerySchema.index({ createdAt: -1 });
chatbotQuerySchema.index({ status: 1, createdAt: -1 });

export default mongoose.model('ChatbotQuery', chatbotQuerySchema);
