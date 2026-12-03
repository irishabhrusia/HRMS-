import express from 'express';
import recruitmentController from '../controllers/recruitment.controller.js';

const router = express.Router();
router.use(recruitmentController);

export default router;