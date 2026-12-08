import express from 'express';
import { getQuotationDashboard, getActivity, getBranding } from '../controllers/dashboardController';
import { protect, staff } from '../middleware/auth';

const router = express.Router();

// Every figure is computed for the signed-in client; the super admin may pick a client with ?client=.
router.get('/quotations', protect, staff, getQuotationDashboard);
router.get('/activity', protect, staff, getActivity);
router.get('/branding', protect, staff, getBranding);

export default router;
