import { Router } from 'express';
import * as userController from '../controllers/user.controller';
import { authenticate } from '../middlewares/authenticate';
import { profilePhotoUpload } from '../middlewares/upload';
import { validate } from '../middlewares/validate';
import { changePasswordSchema, updateProfileSchema } from '../validators/user.validator';

const router = Router();

router.use(authenticate);

router.get('/me', userController.getProfile);
router.patch(
  '/me',
  profilePhotoUpload.single('profilePhoto'),
  validate(updateProfileSchema),
  userController.updateProfile,
);
router.patch('/me/password', validate(changePasswordSchema), userController.changePassword);
router.get('/me/properties', userController.myProperties);
router.get('/me/favorites', userController.myFavorites);

export default router;
