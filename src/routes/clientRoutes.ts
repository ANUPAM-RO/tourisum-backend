import express from 'express';
import {
  getClients, getClient, createClient, updateClient, setClientStatus, resetClientPassword, deleteClient, getMyAccount, updateMyBrand,
} from '../controllers/clientController';
import { protect, admin } from '../middleware/auth';
import { isClientRequest } from '../middleware/clientOnly';

const router = express.Router();

// The signed-in client's own account and branding.
router.get('/me', protect, isClientRequest, getMyAccount);
router.put('/me/brand', protect, isClientRequest, updateMyBrand);

// Super admin: client management.
router.get('/', protect, admin, getClients);
router.post('/', protect, admin, createClient);
router.get('/:id', protect, admin, getClient);
router.put('/:id', protect, admin, updateClient);
router.patch('/:id/status', protect, admin, setClientStatus);
router.post('/:id/reset-password', protect, admin, resetClientPassword);
router.delete('/:id', protect, admin, deleteClient);

export default router;
