import express from 'express';
import documentsController from '../controllers/documents.controller.js';

const router = express.Router();
router.use(documentsController);

export default router;
