import { Router } from 'express';
import mongoose from 'mongoose';
import authRoutes from './auth.routes';
import mediaRoutes from './media.routes';
import notificationRoutes from './notification.routes';
import propertyRoutes from './property.routes';
import userRoutes from './user.routes';

const router = Router();

router.get('/health', (_req, res) => {
  res.json({
    success: true,
    message: 'Ghorbari API is healthy',
    data: {
      status: 'ok',
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    },
  });
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/properties', propertyRoutes);
router.use('/notifications', notificationRoutes);
router.use('/media', mediaRoutes);

export default router;
