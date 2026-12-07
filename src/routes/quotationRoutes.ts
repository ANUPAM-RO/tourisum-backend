import express from 'express';
import {
  getQuotations,
  getQuotation,
  getSharedQuotation,
  createQuotation,
  updateQuotation,
  duplicateQuotation,
  deleteQuotation,
} from '../controllers/quotationController';
import { protect, admin } from '../middleware/auth';

const router = express.Router();

// Public: customers open their quotation through the share link.
router.get('/share/:token', getSharedQuotation);

router.get('/', protect, admin, getQuotations);
router.get('/:id', protect, admin, getQuotation);
router.post('/', protect, admin, createQuotation);
router.put('/:id', protect, admin, updateQuotation);
router.post('/:id/duplicate', protect, admin, duplicateQuotation);
router.delete('/:id', protect, admin, deleteQuotation);

export default router;
