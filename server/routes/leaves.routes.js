import express from 'express';
import leavesController from '../controllers/leaves.controller.js';

const router = express.Router();
router.use(leavesController);

export default router;