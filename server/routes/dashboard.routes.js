import express from 'express';
import dashboardController from '../controllers/dashboard.controller.js';

const router = express.Router();
router.use(dashboardController);

export default router;