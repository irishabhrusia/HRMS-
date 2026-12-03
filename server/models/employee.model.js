import mongoose from 'mongoose';

const { Schema, model } = mongoose;

export const Employee = model('Employee', new Schema({
  name: { type: String, required: true },
  role: { type: String, required: true },
  email: { type: String, required: true },
  dept: { type: String, required: true },
  status: { type: String, enum: ['Active', 'On leave', 'Onboarding', 'Inactive'], default: 'Active' },
  employeeCode: { type: String, trim: true },
  designation: { type: String, trim: true, maxlength: 100 },
  location: { type: String, trim: true, maxlength: 100 },
  joiningDate: Date,
  employmentType: { type: String, enum: ['Full-time', 'Part-time', 'Contract', 'Intern'] },
  phone: { type: String, trim: true },
  monthlySalary: { type: Number, min: 0, max: 100000000 },
  reportingManager: { type: Schema.Types.ObjectId, ref: 'Employee' }
}, { timestamps: true }));

Employee.schema.index({ employeeCode: 1 }, { unique: true, sparse: true });