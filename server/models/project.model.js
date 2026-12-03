import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const projectSchema = new Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    unique: true
  },
  client: {
    type: String,
    default: '',
    trim: true
  },
  description: {
    type: String,
    default: '',
    trim: true
  },
  status: {
    type: String,
    enum: ['Active', 'Completed', 'On Hold'],
    default: 'Active'
  },
  assignedEmployees: [{
    type: Schema.Types.ObjectId,
    ref: 'Employee'
  }],
  createdBy: {
    type: Schema.Types.ObjectId,
    ref: 'User'
  },
  createdByType: {
    type: String,
    enum: ['admin', 'manager', 'employee'],
    default: 'employee'
  }
}, { timestamps: true });

projectSchema.index({ status: 1 });
projectSchema.index({ assignedEmployees: 1 });

export const Project = model('Project', projectSchema);
