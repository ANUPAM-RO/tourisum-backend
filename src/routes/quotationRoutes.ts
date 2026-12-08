import express from 'express';
import {
  getQuotations,
  getQuotation,
  getQuotationImages,
  getSharedQuotation,
  createQuotation,
  updateQuotation,
  duplicateQuotation,
  deleteQuotation,
} from '../controllers/quotationController';
import { protect, staff } from '../middleware/auth';

const router = express.Router();

// Public: customers open their quotation through the share link.
router.get('/share/:token', getSharedQuotation);

router.get('/', protect, staff, getQuotations);
// Before '/:id', so "images" is not read as a quotation id.
router.get('/images', protect, staff, getQuotationImages);
router.get('/:id', protect, staff, getQuotation);
router.post('/', protect, staff, createQuotation);
router.put('/:id', protect, staff, updateQuotation);
router.post('/:id/duplicate', protect, staff, duplicateQuotation);
router.delete('/:id', protect, staff, deleteQuotation);

export default router;
