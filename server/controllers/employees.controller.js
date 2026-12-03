import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { auth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { User } from '../models/user.model.js';
import { Employee } from '../models/employee.model.js';
import { Leave } from '../models/leave.model.js';
import { Attendance } from '../models/attendance.model.js';
import { PayrollRecord } from '../models/payroll.model.js';
import { managerTeamIds } from '../utils.js';
import { deleteEmployeeDocuments } from './documents.controller.js';

const router = express.Router();

router.get('/employees', auth(), asyncHandler(async (req, res) => {
  const teamIds = await managerTeamIds(req, res);
  if (res.headersSent) return;
  if (req.user.role === 'employee') {
    if (!req.user.employee) return res.status(403).json({ error: 'No employee profile linked to this login' });
    return res.json(await Employee.find({ _id: req.user.employee }).select('-monthlySalary'));
  }
  if (teamIds) return res.json(await Employee.find({ _id: { $in: teamIds } }).select('-monthlySalary').sort({ createdAt: -1 }));
  const employees = Employee.find().sort({ createdAt: -1 });
  if (req.user.role !== 'admin') employees.select('-monthlySalary');
  res.json(await employees);
}));
router.get('/directory', auth(), asyncHandler(async (req, res) => {
  res.json(await Employee.find().select('name role email phone dept status').sort({ name: 1 }));
}));
const OPTIONAL_EMPLOYEE_FIELDS = ['employeeCode', 'designation', 'location', 'joiningDate', 'employmentType', 'phone', 'monthlySalary', 'reportingManager'];
const employeeFields = (body) => ({
  name: body.name,
  role: body.role,
  email: typeof body.email === 'string' ? body.email.trim().toLowerCase() : body.email,
  dept: body.dept,
  status: body.status,
  ...Object.fromEntries(OPTIONAL_EMPLOYEE_FIELDS
    .filter((field) => Object.hasOwn(body, field))
    .map((field) => [field, body[field] == null || (typeof body[field] === 'string' && !body[field].trim()) ? undefined : field === 'monthlySalary' ? Math.round((Number(body[field]) + Number.EPSILON) * 100) / 100 : body[field]]))
});
const validateEmployeeEmail = (body, res) => {
  if (typeof body.email !== 'string' || !/^\S+@\S+\.\S+$/.test(body.email.trim()))
    return res.status(400).json({ error: 'Enter a valid employee email address' });
};
const validateOptionalEmployeeFields = async (body, res, employeeId) => {
  if (body.joiningDate !== undefined && body.joiningDate !== '') {
    const date = body.joiningDate;
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(`${date}T00:00:00.000Z`)) || new Date(`${date}T00:00:00.000Z`).toISOString().slice(0, 10) !== date)
      return res.status(400).json({ error: 'Joining date must be a valid date in YYYY-MM-DD format' });
  }
  if (body.phone != null && !(typeof body.phone === 'string' && !body.phone.trim()) && (typeof body.phone !== 'string' || !/^\+?[0-9 ()-]{7,15}$/.test(body.phone)))
    return res.status(400).json({ error: 'Phone number must be 7 to 15 digits' });
  if (body.monthlySalary != null && !(typeof body.monthlySalary === 'string' && !body.monthlySalary.trim())) {
    const salary = typeof body.monthlySalary === 'number' || typeof body.monthlySalary === 'string' ? Number(body.monthlySalary) : NaN;
    if (!Number.isFinite(salary) || salary < 0 || salary > 100000000)
      return res.status(400).json({ error: 'Monthly salary must be a number between 0 and 100000000' });
  }
  if (body.employmentType !== undefined && body.employmentType !== '' && !['Full-time', 'Part-time', 'Contract', 'Intern'].includes(body.employmentType))
    return res.status(400).json({ error: 'Employment type must be Full-time, Part-time, Contract, or Intern' });
  if (body.reportingManager === undefined || body.reportingManager === '') return;
  if (typeof body.reportingManager !== 'string' || !mongoose.isValidObjectId(body.reportingManager))
    return res.status(400).json({ error: 'A valid reporting manager ID is required' });
  if (employeeId && body.reportingManager === employeeId.toString())
    return res.status(400).json({ error: 'An employee cannot be their own reporting manager' });
  if (employeeId) {
    const currentEmp = await Employee.findById(employeeId).select('email');
    if (currentEmp?.email && ['ayushprajapati45576@gmail.com', 'admin@cc.com'].includes(currentEmp.email.toLowerCase())) {
      return res.status(400).json({ error: 'CEO (Super Admin) is at the top of the organization and cannot have a reporting manager.' });
    }
  }
  if (!(await Employee.exists({ _id: body.reportingManager })))
    return res.status(404).json({ error: 'Reporting manager was not found' });
  let managerId = body.reportingManager;
  for (let level = 0; level < 20 && managerId; level++) {
    if (employeeId && managerId.toString() === employeeId.toString()) {
      // Auto cycle breaker: If the selected manager was previously set to report to this employee,
      // unlink the reverse link so the new management structure applies without loop errors!
      await Employee.findByIdAndUpdate(body.reportingManager, { $unset: { reportingManager: 1 } });
      break;
    }
    const manager = await Employee.findById(managerId).select('reportingManager');
    managerId = manager?.reportingManager;
  }
};
router.post('/employees', auth('admin'), asyncHandler(async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const error = validateEmployeeEmail(body, res);
  if (error) return error;
  const optionalError = await validateOptionalEmployeeFields(body, res);
  if (optionalError) return optionalError;
  res.status(201).json(await Employee.create(employeeFields(body)));
}));
router.put('/employees/:id', auth('admin'), asyncHandler(async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const error = validateEmployeeEmail(body, res);
  if (error) return error;
  const employee = await Employee.findById(req.params.id);
  const optionalError = await validateOptionalEmployeeFields(body, res, employee?._id);
  if (optionalError) return optionalError;
  const fields = employeeFields(body);
  const unset = Object.fromEntries(OPTIONAL_EMPLOYEE_FIELDS.filter((field) => fields[field] === undefined && Object.hasOwn(body, field)).map((field) => [field, 1]));
  const setFields = Object.fromEntries(Object.entries(fields).filter(([field, value]) => !OPTIONAL_EMPLOYEE_FIELDS.includes(field) || value !== undefined));
  const update = { $set: setFields };
  if (Object.keys(unset).length) update.$unset = unset;
  const updatedEmployee = await Employee.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });

  // Automatically sync email and name to linked User login account
  await User.updateMany(
    { employee: req.params.id },
    { $set: { email: updatedEmployee.email.toLowerCase(), name: updatedEmployee.name } }
  );

  if (body.systemRole && ['superadmin', 'admin', 'manager', 'employee'].includes(body.systemRole)) {
    await User.updateMany(
      { $or: [{ employee: req.params.id }, { email: updatedEmployee.email.toLowerCase() }] },
      { $set: { role: body.systemRole } }
    );
  }

  res.json(updatedEmployee);
}));
router.post('/employees/:id/login', auth('admin'), asyncHandler(async (req, res) => {
  const emp = await Employee.findById(req.params.id);
  if (!emp) return res.status(404).json({ error: 'Employee was not found' });
  const password = req.body?.password;
  if (typeof password !== 'string' || password.length < 6)
    return res.status(400).json({ error: 'Password must be at least 6 characters' });

  const isHr = emp.dept === 'People' || (emp.role || '').toLowerCase().includes('hr');
  const role = ['superadmin', 'admin', 'manager', 'employee'].includes(req.body?.role)
    ? req.body.role
    : (isHr ? 'admin' : 'employee');

  const hashedPassword = await bcrypt.hash(password, 10);
  const existing = await User.findOne({
    $or: [{ employee: emp._id }, { email: emp.email.toLowerCase() }]
  });

  let user;
  if (existing) {
    existing.role = role;
    existing.password = hashedPassword;
    existing.employee = emp._id;
    user = await existing.save();
  } else {
    user = await User.create({
      name: emp.name,
      email: emp.email.toLowerCase(),
      password: hashedPassword,
      role,
      employee: emp._id
    });
  }

  res.status(201).json({
    ok: true,
    email: emp.email,
    user: { _id: user._id, name: user.name, role: user.role }
  });
}));
router.delete('/employees/:id', auth('admin'), asyncHandler(async (req, res) => {
  await Employee.findByIdAndDelete(req.params.id);
  await Promise.all([
    deleteEmployeeDocuments(req.params.id),
    Leave.deleteMany({ employee: req.params.id }),
    Attendance.deleteMany({ employee: req.params.id }),
    PayrollRecord.deleteMany({ employee: req.params.id }),
    User.deleteMany({ employee: req.params.id })
  ]);
  res.json({ ok: true });
}));

export default router;
