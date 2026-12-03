import mongoose from 'mongoose';
import { DOCUMENT_TYPES } from '../documents.config.js';

const { Schema, model } = mongoose;

export const EmployeeDocument = model('EmployeeDocument', new Schema({
  employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true, index: true },
  type: { type: String, enum: DOCUMENT_TYPES, required: true },
  title: { type: String, trim: true, maxlength: 100 },
  originalName: { type: String, required: true },
  mimeType: { type: String, required: true },
  size: { type: Number, required: true },
  fileId: { type: Schema.Types.ObjectId, required: true },
  uploadedAt: { type: Date, default: Date.now }
}));
