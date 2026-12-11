import ChatbotQuery from '../models/ChatbotQuery.js';
import { createNotificationAndEmit } from '../utils/notificationHelper.js';

// Log a user's query to MailChat AI and its response
export const logChatbotQuery = async (req, res) => {
  try {
    const { query, botResponse, botStatus = 'matched' } = req.body;

    if (!query || !query.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Query text is required'
      });
    }

    if (!botResponse || !botResponse.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Bot response is required'
      });
    }

    const normalizedBotStatus = ['matched', 'out_of_scope', 'restricted'].includes(botStatus)
      ? botStatus
      : 'out_of_scope';
    const isSolvedByBot = normalizedBotStatus === 'matched';

    const record = await ChatbotQuery.create({
      userId: req.user._id.toString(),
      userName: req.user.name || req.user.email?.split('@')[0] || 'User',
      userEmail: req.user.email || '',
      query: query.trim(),
      botResponse: botResponse.trim(),
      botStatus: normalizedBotStatus,
      status: isSolvedByBot ? 'solved' : 'pending',
      solvedAt: isSolvedByBot ? new Date() : null
    });

    return res.status(201).json({
      success: true,
      queryRecord: record
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to log chatbot query'
    });
  }
};

// Fetch the current user's own chatbot query history
export const getMyChatbotQueries = async (req, res) => {
  try {
    const queries = await ChatbotQuery.find({ userId: req.user._id.toString() })
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      success: true,
      queries
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch chatbot queries'
    });
  }
};

// Lookup an existing admin-provided solution for a similar/same question
export const lookupAdminSolution = async (req, res) => {
  try {
    const raw = (req.query.q || '').trim();
    if (!raw) {
      return res.status(200).json({ success: true, found: false });
    }

    const normalize = (s) =>
      s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
    const targetNorm = normalize(raw);

    const solvedDocs = await ChatbotQuery.find({
      status: 'solved',
      adminSolution: { $ne: '' }
    })
      .sort({ solvedAt: -1, updatedAt: -1 })
      .limit(200)
      .lean();

    // 1. Exact normalized match
    const exact = solvedDocs.find((d) => normalize(d.query) === targetNorm);
    if (exact) {
      return res.status(200).json({
        success: true,
        found: true,
        solution: exact.adminSolution,
        solvedByName: exact.solvedByName || 'Administrator'
      });
    }

    // 2. High token-overlap match (>= 70% of meaningful tokens)
    const targetTokens = new Set(targetNorm.split(' ').filter((w) => w.length > 2));
    if (targetTokens.size > 0) {
      let best = null;
      let bestScore = 0;
      for (const doc of solvedDocs) {
        const docTokens = new Set(normalize(doc.query).split(' ').filter((w) => w.length > 2));
        if (docTokens.size === 0) continue;
        let overlap = 0;
        for (const t of targetTokens) {
          if (docTokens.has(t)) overlap++;
        }
        const ratio = overlap / Math.max(targetTokens.size, docTokens.size);
        if (ratio >= 0.7 && ratio > bestScore) {
          bestScore = ratio;
          best = doc;
        }
      }
      if (best) {
        return res.status(200).json({
          success: true,
          found: true,
          solution: best.adminSolution,
          solvedByName: best.solvedByName || 'Administrator'
        });
      }
    }

    return res.status(200).json({ success: true, found: false });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to lookup solution'
    });
  }
};

// Admin: fetch all users' chatbot queries with solved/pending stats
export const getAllChatbotQueries = async (req, res) => {
  try {
    const { status } = req.query;
    const filter = {};
    if (status === 'solved' || status === 'pending') {
      filter.status = status;
    }

    const [queries, total, solved, pending] = await Promise.all([
      ChatbotQuery.find(filter).sort({ createdAt: -1 }).lean(),
      ChatbotQuery.countDocuments(),
      ChatbotQuery.countDocuments({ status: 'solved' }),
      ChatbotQuery.countDocuments({ status: 'pending' })
    ]);

    return res.status(200).json({
      success: true,
      queries,
      stats: { total, solved, pending }
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch chatbot queries'
    });
  }
};

// Admin: provide a solution for a chatbot query and mark it as solved
export const solveChatbotQuery = async (req, res) => {
  try {
    const { queryId } = req.params;
    const { solution } = req.body;

    if (!solution || !solution.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Solution text is required'
      });
    }

    const queryRecord = await ChatbotQuery.findById(queryId);
    if (!queryRecord) {
      return res.status(404).json({
        success: false,
        message: 'Chatbot query not found'
      });
    }

    queryRecord.adminSolution = solution.trim();
    queryRecord.status = 'solved';
    queryRecord.solvedBy = req.user._id.toString();
    queryRecord.solvedByName = req.user.name || 'Administrator';
    queryRecord.solvedAt = new Date();
    await queryRecord.save();

    // Notify the user via Socket.IO & notification system
    try {
      const io = req.app.get('io');
      if (io) {
        io.to(queryRecord.userId).emit('chatbot_query_solved', {
          queryRecord: queryRecord.toObject()
        });
      }
      await createNotificationAndEmit(io, {
        recipientId: queryRecord.userId,
        type: 'system',
        title: 'Admin answered your MailChat AI query',
        message: `Your question "${queryRecord.query.slice(0, 60)}" has been answered: ${queryRecord.adminSolution.slice(0, 100)}`,
        metadata: { chatbotQueryId: queryRecord._id.toString() }
      });
    } catch {
      // Non-critical notification failure should not block admin response
    }

    return res.status(200).json({
      success: true,
      message: 'Solution saved and query marked as solved',
      queryRecord
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to save solution'
    });
  }
};
