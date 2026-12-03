import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const payrollSchema = new Schema({
  employee: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
  period: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
  basePay: { type: Number, min: 0, required: true },
  additions: { type: Number, min: 0, default: 0 },
  deductions: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ['Draft', 'Paid'], default: 'Draft' }
}, { timestamps: true });
payrollSchema.index({ employee: 1, period: 1 }, { unique: true });

export const PayrollRecord = model('PayrollRecord', payrollSchema);