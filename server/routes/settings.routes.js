import express from 'express';
import settingsController from '../controllers/settings.controller.js';

const router = express.Router();
router.use(settingsController);

export default router;