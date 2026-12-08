import express from 'express';
import { getTours, getTourBySlug, getAllToursAdmin, getTourTemplates, createTour, updateTour, deleteTour } from '../controllers/tourController';
import { protect, contentEditor, staff } from '../middleware/auth';
import { tourValidator } from '../validators/tourValidator';

const router = express.Router();

// Not cached: seat availability changes with every booking.
router.get('/', getTours);
router.get('/admin/all', protect, contentEditor, getAllToursAdmin);
// Every client (quotation-only too) starts quotations from these.
router.get('/admin/templates', protect, staff, getTourTemplates);
router.get('/:slug', getTourBySlug);
router.post('/', protect, contentEditor, tourValidator, createTour);
router.put('/:id', protect, contentEditor, tourValidator, updateTour);
router.delete('/:id', protect, contentEditor, deleteTour);

export default router;
