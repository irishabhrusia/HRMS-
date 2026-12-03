import express from 'express';
import attendanceController from '../controllers/attendance.controller.js';

const router = express.Router();
router.use(attendanceController);

export default router;