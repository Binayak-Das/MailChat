import express from 'express';
import {
  sendEmail,
  saveDraft,
  getEmails,
  getEmailThread,
  deleteEmail,
  restoreEmail,
  emptyTrash,
  toggleStarEmail,
  markEmailRead,
  checkRecipient,
  toggleSpamEmail,
  emptySpam,
  rescheduleEmail,
  exportEmails,
  summarizeEmailThread
} from '../controllers/emailController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.use(protect);

router.post('/send', sendEmail);
router.post('/export', exportEmails);
router.post('/drafts', saveDraft);
router.put('/drafts/:id', saveDraft);
router.get('/', getEmails);
router.get('/check-recipient', checkRecipient);
router.get('/:id/thread', getEmailThread);
router.post('/:id/summarize', summarizeEmailThread);
router.delete('/trash/empty', emptyTrash);
router.delete('/spam/empty', emptySpam);
router.delete('/:id', deleteEmail);
router.patch('/:id/restore', restoreEmail);
router.patch('/:id/star', toggleStarEmail);
router.patch('/:id/read', markEmailRead);
router.patch('/:id/spam', toggleSpamEmail);
router.patch('/:id/reschedule', rescheduleEmail);

export default router;
