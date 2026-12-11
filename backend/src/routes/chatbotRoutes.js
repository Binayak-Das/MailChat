import express from 'express';
import {
  logChatbotQuery,
  getMyChatbotQueries,
  lookupAdminSolution
} from '../controllers/chatbotController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.post('/queries', logChatbotQuery);
router.get('/queries/my', getMyChatbotQueries);
router.get('/lookup', lookupAdminSolution);

export default router;
