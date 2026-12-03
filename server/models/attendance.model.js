import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const attendanceSchema = new Schema({
  employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
  date: { type: String, required: true },
  clockIn: String,
  clockOut: { type: String, default: '' },
  clockInAt: Date,
  clockOutAt: Date,
  status: { type: String, enum: ['Present', 'Absent', 'Late', 'Leave', 'On time', 'Missing punch'], default: 'On time' },
  hours: { type: Number, min: 0, max: 24, default: 0 }
});
attendanceSchema.index({ employee: 1, date: 1 }, { unique: true });

export const Attendance = model('Attendance', attendanceSchema);