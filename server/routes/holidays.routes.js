import express from 'express';
import holidaysController from '../controllers/holidays.controller.js';

const router = express.Router();
router.use(holidaysController);

export default router;
