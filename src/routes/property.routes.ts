import { Router } from 'express';
import * as propertyController from '../controllers/property.controller';
import { authenticate, optionalAuth } from '../middlewares/authenticate';
import { propertyImageUpload } from '../middlewares/upload';
import { validate } from '../middlewares/validate';
import {
  createPropertySchema,
  listPropertiesQuerySchema,
  updatePropertySchema,
} from '../validators/property.validator';

const router = Router();

router.get(
  '/',
  optionalAuth,
  validate(listPropertiesQuerySchema, 'query'),
  propertyController.list,
);
router.get('/featured', optionalAuth, propertyController.featured);
router.get('/:id', optionalAuth, propertyController.detail);

router.post(
  '/',
  authenticate,
  propertyImageUpload.array('images', 8),
  validate(createPropertySchema),
  propertyController.create,
);

router.patch(
  '/:id',
  authenticate,
  propertyImageUpload.array('images', 8),
  validate(updatePropertySchema),
  propertyController.update,
);

router.delete('/:id', authenticate, propertyController.remove);
router.post('/:id/favorite', authenticate, propertyController.toggleFavorite);

export default router;
