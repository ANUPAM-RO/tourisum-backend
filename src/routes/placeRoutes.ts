import express from 'express';
import {
  getAllPlaces,
  getPlaceBySlug,
  createPlace,
  updatePlace,
  deletePlace,
  addReview,
  getSimilarPlaces,
  getCategoryStats,
  getMapPlaces,
  getPlacesAdmin,
  getPlaceOptions,
} from '../controllers/placeController';
import { protect, contentEditor } from '../middleware/auth';
import { cacheMiddleware } from '../config/redis';
import { placeValidator, reviewValidator } from '../validators/placeValidator';

const router = express.Router();

router.get('/', cacheMiddleware, getAllPlaces);
router.get('/categories', cacheMiddleware, getCategoryStats);
router.get('/map', cacheMiddleware, getMapPlaces);
router.get('/similar/:id', cacheMiddleware, getSimilarPlaces);
// Dashboard lists: before '/:slug' so they are not read as a slug; never cached.
router.get('/admin/all', protect, contentEditor, getPlacesAdmin);
router.get('/admin/options', protect, contentEditor, getPlaceOptions);
router.get('/:slug', cacheMiddleware, getPlaceBySlug);
router.post('/:id/reviews', protect, reviewValidator, addReview);
router.post('/', protect, contentEditor, placeValidator, createPlace);
router.put('/:id', protect, contentEditor, placeValidator, updatePlace);
router.delete('/:id', protect, contentEditor, deletePlace);

export default router;
