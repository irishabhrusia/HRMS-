import express from 'express';
import employeesController from '../controllers/employees.controller.js';

const router = express.Router();
router.use(employeesController);

export default router;