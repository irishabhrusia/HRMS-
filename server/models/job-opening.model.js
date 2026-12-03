import mongoose from 'mongoose';

const { Schema, model } = mongoose;

export const JobOpening = model('JobOpening', new Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  dept: { type: String, required: true, trim: true, maxlength: 80 },
  location: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, trim: true, maxlength: 2000, default: '' },
  status: { type: String, enum: ['Open', 'On hold', 'Closed'], default: 'Open' }
}, { timestamps: true }));