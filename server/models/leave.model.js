import mongoose from 'mongoose';

const { Schema, model } = mongoose;

export const Leave = model('Leave', new Schema({
  employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
  type: { type: String, enum: ['Annual', 'Carer', 'Sick', 'Additional'], required: true },
  days: { type: Number, min: 1, required: true },
  startDate: { type: Date, required: true },
  state: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' }
}, { timestamps: true }));