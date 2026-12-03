import express from 'express';
import mongoose from 'mongoose';
import { auth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { Employee } from '../models/employee.model.js';
import { PayrollRecord } from '../models/payroll.model.js';
import { OrganizationSettings } from '../models/organization-settings.model.js';

const router = express.Router();
const payrollFields = (body) => ({
  employee: body.employee, period: body.period,
  basePay: body.basePay, additions: body.additions ?? 0,
  deductions: body.deductions ?? 0, status: body.status || 'Draft'
});
const validatePayroll = async (body, res) => {
  if (!mongoose.isValidObjectId(body.employee))
    return res.status(400).json({ error: 'A valid employee ID is required' });
  if (typeof body.period !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(body.period))
    return res.status(400).json({ error: 'Payroll period must use YYYY-MM format' });
  for (const field of ['basePay', 'additions', 'deductions']) {
    const amount = body[field] === undefined && field !== 'basePay' ? 0 : body[field];
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0)
      return res.status(400).json({ error: `${field} must be a non-negative number` });
  }
  if ((body.deductions || 0) > body.basePay + (body.additions || 0))
    return res.status(400).json({ error: 'Deductions cannot exceed total earnings' });
  if (!['Draft', 'Paid'].includes(body.status || 'Draft'))
    return res.status(400).json({ error: 'Payroll status must be Draft or Paid' });
  if (!(await Employee.exists({ _id: body.employee })))
    return res.status(404).json({ error: 'Employee was not found' });
};
const payrollResponse = (record) => ({
  ...record.toObject(),
  netPay: record.basePay + record.additions - record.deductions
});
router.get('/payroll', auth(), asyncHandler(async (req, res) => {
  if (req.user.role === 'employee') {
    if (!req.user.employee) return res.status(403).json({ error: 'No employee profile linked to this login' });
  } else if (req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You do not have access to payroll records' });
  }
  const filter = {};
  if (req.user.role === 'employee') filter.employee = req.user.employee;
  if (req.query.period !== undefined) {
    if (typeof req.query.period !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(req.query.period))
      return res.status(400).json({ error: 'Payroll period must use YYYY-MM format' });
    filter.period = req.query.period;
  }
  const records = await PayrollRecord.find(filter).populate('employee', 'name dept').sort({ period: -1, createdAt: -1 });
  res.json(records.map(payrollResponse));
}));
router.get('/payroll/:id/payslip', auth(), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ error: 'A valid payroll record ID is required' });
  if (req.user.role !== 'admin' && req.user.role !== 'employee')
    return res.status(403).json({ error: 'You do not have access to payroll records' });
  const record = await PayrollRecord.findById(req.params.id);
  if (!record || (req.user.role === 'employee' &&
    (!req.user.employee || record.employee.toString() !== req.user.employee.toString() || record.status !== 'Paid')))
    return res.status(404).json({ error: 'Payslip was not found' });
  const employee = await Employee.findById(record.employee)
    .select('name role dept email employeeCode designation joiningDate employmentType phone');
  if (!employee) return res.status(404).json({ error: 'Payslip was not found' });
  const settings = await OrganizationSettings.findOne({ key: 'organization' });
  const response = payrollResponse(record);
  res.json({
    company: {
      name: settings?.companyName || 'GoatLabs HR',
      location: settings?.location || 'Sydney',
      currency: settings?.currency || 'AUD'
    },
    employee: Object.fromEntries(['name', 'role', 'dept', 'email', 'employeeCode', 'designation', 'joiningDate', 'employmentType', 'phone']
      .filter((field) => employee[field] != null)
      .map((field) => [field, employee[field]])),
    record: {
      _id: response._id,
      period: response.period,
      basePay: response.basePay,
      additions: response.additions,
      deductions: response.deductions,
      netPay: response.netPay,
      status: response.status
    }
  });
}));
router.post('/payroll', auth('admin'), asyncHandler(async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const error = await validatePayroll(body, res);
  if (error) return error;
  const record = await PayrollRecord.create(payrollFields(body));
  await record.populate('employee', 'name dept');
  res.status(201).json(payrollResponse(record));
}));
router.put('/payroll/:id', auth('admin'), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ error: 'A valid payroll record ID is required' });
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const error = await validatePayroll(body, res);
  if (error) return error;
  const record = await PayrollRecord.findByIdAndUpdate(req.params.id, payrollFields(body), { new: true, runValidators: true })
    .populate('employee', 'name dept');
  if (!record) return res.status(404).json({ error: 'Payroll record was not found' });
  res.json(payrollResponse(record));
}));
router.delete('/payroll/:id', auth('admin'), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ error: 'A valid payroll record ID is required' });
  const record = await PayrollRecord.findByIdAndDelete(req.params.id);
  if (!record) return res.status(404).json({ error: 'Payroll record was not found' });
  res.json({ ok: true });
}));

export default router;