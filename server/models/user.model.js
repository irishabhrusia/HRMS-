import mongoose from 'mongoose';

const { Schema, model } = mongoose;

export const User = model('User', new Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,
  role: { type: String, enum: ['superadmin', 'admin', 'manager', 'employee'], default: 'employee' },
  employee: { type: Schema.Types.ObjectId, ref: 'Employee' }
}, { timestamps: true }));
