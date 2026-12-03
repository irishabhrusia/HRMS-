import express from 'express';
import analyticsController from '../controllers/analytics.controller.js';

const router = express.Router();
router.use(analyticsController);

export default router;