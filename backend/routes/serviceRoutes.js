import { Router } from 'express';
import { createService, getServiceById, getServices } from '../controller/serviceController.js';
import { authorize, protect } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', getServices);
router.get('/:id', getServiceById);
router.post('/', protect, authorize('Provider', 'Admin'), createService);

export default router;
