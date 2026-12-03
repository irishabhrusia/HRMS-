import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const taskItemSchema = new Schema({
  title: { type: String, required: true, trim: true },
  description: { type: String, default: '', trim: true },
  status: {
    type: String,
    enum: ['Completed', 'In Progress', 'Planned'],
    default: 'Completed'
  },
  hours: { type: Number, min: 0, max: 24, default: 0 },
  project: { type: Schema.Types.ObjectId, ref: 'Project' },
  projectName: { type: String, default: '', trim: true }
}, { _id: true });

const workLogSchema = new Schema({
  employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
  date: { type: String, required: true },
  tasks: [taskItemSchema],
  summary: { type: String, default: '', trim: true },
  nextDayPlan: { type: String, default: '', trim: true },
  workingHours: { type: Number, min: 0, max: 24, default: 0 },
  submitted: { type: Boolean, default: false },
  submittedAt: { type: Date },
  reviewStatus: {
    type: String,
    enum: ['Pending', 'Reviewed', 'Approved', 'Needs Changes'],
    default: 'Pending'
  },
  adminRemarks: { type: String, default: '', trim: true },
  reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  reviewedAt: { type: Date }
}, { timestamps: true });

workLogSchema.index({ employee: 1, date: 1 }, { unique: true });
workLogSchema.index({ date: 1 });
workLogSchema.index({ 'tasks.projectName': 1 });
workLogSchema.index({ 'tasks.project': 1 });

export const WorkLog = model('WorkLog', workLogSchema);
