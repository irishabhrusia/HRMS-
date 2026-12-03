import express from 'express';
import payrollController from '../controllers/payroll.controller.js';

const router = express.Router();
router.use(payrollController);

export default router;