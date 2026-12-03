import express from 'express';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/user.model.js';
import { Employee } from '../models/employee.model.js';
import { auth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = express.Router();

// GET /users: View all users and all organizational employees
// Accessible to all logged-in members for company-wide role clarity
router.get('/users', auth(), asyncHandler(async (req, res) => {
  const [users, employees] = await Promise.all([
    User.find()
      .populate('employee', 'name email role dept status employeeCode')
      .select('-password')
      .sort({ role: 1, name: 1 })
      .lean(),
    Employee.find().lean()
  ]);

  const userEmployeeIdMap = new Map();
  const userEmailMap = new Map();

  for (const u of users) {
    if (u.employee?._id) userEmployeeIdMap.set(String(u.employee._id), u);
    else if (u.employee) userEmployeeIdMap.set(String(u.employee), u);
    if (u.email) userEmailMap.set(u.email.toLowerCase().trim(), u);
  }

  // Include employees who don't have a user login account yet
  const unlinkedEmployees = [];
  for (const emp of employees) {
    const empId = String(emp._id);
    const empEmail = (emp.email || '').toLowerCase().trim();
    if (!userEmployeeIdMap.has(empId) && !userEmailMap.has(empEmail)) {
      const isHrDept = emp.dept === 'People' || (emp.role || '').toLowerCase().includes('hr');
      unlinkedEmployees.push({
        _id: emp._id,
        name: emp.name,
        email: emp.email,
        role: isHrDept ? 'admin' : 'employee',
        employee: emp,
        isEmployeeOnly: true,
        hasLogin: false
      });
    }
  }

  let combined = [
    ...users.map(u => ({ ...u, hasLogin: true })),
    ...unlinkedEmployees
  ];

  if (req.query.role && ['superadmin', 'admin', 'manager', 'employee'].includes(req.query.role)) {
    combined = combined.filter(u => u.role === req.query.role);
  }

  if (req.query.search) {
    const q = req.query.search.toLowerCase().trim();
    combined = combined.filter(u =>
      (u.name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.employee?.dept || '').toLowerCase().includes(q) ||
      (u.employee?.role || '').toLowerCase().includes(q)
    );
  }

  res.json(combined);
}));

// POST /users: Create a new user login (Super Admin / CEO only)
router.post('/users', auth(), asyncHandler(async (req, res) => {
  if (req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Only Super Admin (CEO) can create user logins.' });
  }

  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  const role = ['superadmin', 'admin', 'manager', 'employee'].includes(req.body.role)
    ? req.body.role
    : 'employee';

  if (!name || !email) {
    return res.status(400).json({ error: 'Name and email are required.' });
  }
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
  }

  const existing = await User.findOne({ email });
  if (existing) {
    existing.role = role;
    existing.password = await bcrypt.hash(password, 10);
    if (req.body.employeeId && mongoose.isValidObjectId(req.body.employeeId)) {
      existing.employee = req.body.employeeId;
    }
    await existing.save();
    const updated = await User.findById(existing._id)
      .populate('employee', 'name email role dept status employeeCode')
      .select('-password');
    return res.json({ ...updated.toObject(), hasLogin: true });
  }

  let employeeId = null;
  if (req.body.employeeId && mongoose.isValidObjectId(req.body.employeeId)) {
    const emp = await Employee.findById(req.body.employeeId);
    if (emp) {
      employeeId = emp._id;
    }
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const newUser = await User.create({
    name,
    email,
    password: hashedPassword,
    role,
    employee: employeeId
  });

  const populated = await User.findById(newUser._id)
    .populate('employee', 'name email role dept status employeeCode')
    .select('-password');

  res.status(201).json({ ...populated.toObject(), hasLogin: true });
}));

// PATCH /users/:id/role: Promote or change a user's role (Super Admin / CEO only)
router.patch('/users/:id/role', auth(), asyncHandler(async (req, res) => {
  if (req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Only Super Admin (CEO) can change user roles.' });
  }

  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Valid user or employee ID required.' });
  }

  const targetRole = req.body.role;
  if (!['superadmin', 'admin', 'manager', 'employee'].includes(targetRole)) {
    return res.status(400).json({ error: 'Role must be superadmin, admin, manager, or employee.' });
  }

  // 1. Try finding in User collection
  let targetUser = await User.findById(req.params.id);

  // 2. If not found by User ID, check if it's an Employee ID
  if (!targetUser) {
    const emp = await Employee.findById(req.params.id);
    if (emp) {
      targetUser = await User.findOne({
        $or: [{ employee: emp._id }, { email: emp.email.toLowerCase().trim() }]
      });

      if (!targetUser) {
        // Automatically create a user login for this employee with target role
        const defaultPassword = req.body.password || 'admin123';
        const hashedPassword = await bcrypt.hash(defaultPassword, 10);
        targetUser = await User.create({
          name: emp.name,
          email: emp.email.toLowerCase().trim(),
          password: hashedPassword,
          role: targetRole,
          employee: emp._id
        });
      }
    }
  }

  if (!targetUser) {
    return res.status(404).json({ error: 'User or employee profile not found.' });
  }

  // Guard: Protect the last super admin from accidental demotion
  if (targetUser.role === 'superadmin' && targetRole !== 'superadmin') {
    const superAdminCount = await User.countDocuments({ role: 'superadmin' });
    if (superAdminCount <= 1) {
      return res.status(400).json({ error: 'Cannot demote the only Super Admin (CEO) in the company.' });
    }
  }

  targetUser.role = targetRole;
  if (req.body.password && typeof req.body.password === 'string' && req.body.password.trim().length >= 6) {
    targetUser.password = await bcrypt.hash(req.body.password.trim(), 10);
  }
  await targetUser.save();

  const updated = await User.findById(targetUser._id)
    .populate('employee', 'name email role dept status employeeCode')
    .select('-password');

  res.json({ ...updated.toObject(), hasLogin: true });
}));

// DELETE /users/:id: Remove a user login (Super Admin / CEO only)
router.delete('/users/:id', auth(), asyncHandler(async (req, res) => {
  if (req.user.role !== 'superadmin') {
    return res.status(403).json({ error: 'Only Super Admin (CEO) can delete user logins.' });
  }

  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Valid user ID required.' });
  }

  if (String(req.user.id) === String(req.params.id)) {
    return res.status(400).json({ error: 'You cannot delete your own Super Admin account.' });
  }

  let targetUser = await User.findById(req.params.id);
  if (!targetUser) {
    // Check if employee ID was passed
    targetUser = await User.findOne({ employee: req.params.id });
  }

  if (!targetUser) {
    return res.status(404).json({ error: 'User login not found.' });
  }

  if (targetUser.role === 'superadmin') {
    const superAdminCount = await User.countDocuments({ role: 'superadmin' });
    if (superAdminCount <= 1) {
      return res.status(400).json({ error: 'Cannot delete the only Super Admin (CEO).' });
    }
  }

  await User.findByIdAndDelete(targetUser._id);
  res.json({ ok: true });
}));

export default router;
