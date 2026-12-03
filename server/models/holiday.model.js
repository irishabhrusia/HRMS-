import mongoose from 'mongoose';

const { Schema, model } = mongoose;
const isRealDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};

export const Holiday = model('Holiday', new Schema({
  date: { type: String, required: true, unique: true, validate: { validator: isRealDate, message: 'Date must be a real calendar date' } },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  type: { type: String, enum: ['Public', 'Company', 'Optional'], default: 'Company' },
  note: { type: String, trim: true, maxlength: 300 }
}, { timestamps: true }));
