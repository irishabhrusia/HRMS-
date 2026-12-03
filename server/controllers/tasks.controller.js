import express from 'express';
import mongoose from 'mongoose';
import { auth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { WorkLog } from '../models/work-log.model.js';
import { Attendance } from '../models/attendance.model.js';
import { Employee } from '../models/employee.model.js';
import { Project } from '../models/project.model.js';
import { nowTime, todayStr, managerTeamIds } from '../utils.js';

const router = express.Router();

const validDate = (date) => {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
};

// Helper to sanitize tasks and auto-register project if new
const sanitizeTasks = async (rawTasks, userId, userRole, employeeId) => {
  const cleanTasks = [];
  const list = Array.isArray(rawTasks) ? rawTasks : [];

  for (const t of list) {
    if (!t || typeof t.title !== 'string' || !t.title.trim()) continue;

    let projId = mongoose.isValidObjectId(t.project) ? t.project : null;
    let projName = typeof t.projectName === 'string' ? t.projectName.trim() : '';

    if (projName && !projId) {
      let existingProj = await Project.findOne({
        name: { $regex: `^${projName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
      });
      if (!existingProj) {
        existingProj = await Project.create({
          name: projName,
          createdBy: userId,
          createdByType: ['admin', 'manager'].includes(userRole) ? userRole : 'employee',
          assignedEmployees: employeeId ? [employeeId] : []
        });
      }
      projId = existingProj._id;
      projName = existingProj.name;
    } else if (projId && !projName) {
      const existingProj = await Project.findById(projId);
      if (existingProj) projName = existingProj.name;
    }

    cleanTasks.push({
      title: t.title.trim(),
      description: typeof t.description === 'string' ? t.description.trim() : '',
      status: ['Completed', 'In Progress', 'Planned'].includes(t.status) ? t.status : 'Completed',
      hours: typeof t.hours === 'number' && Number.isFinite(t.hours) ? Math.max(0, Math.min(24, t.hours)) : 0,
      project: projId,
      projectName: projName
    });
  }

  return cleanTasks;
};

// GET /tasks: list tasks/work logs
router.get('/tasks', auth(), asyncHandler(async (req, res) => {
  // If employee, return their own records (all history preserved permanently)
  if (req.user.role === 'employee') {
    if (!req.user.employee) {
      return res.status(403).json({ error: 'No employee profile linked to this login' });
    }
    const filter = { employee: req.user.employee };
    if (req.query.date) {
      if (!validDate(req.query.date)) {
        return res.status(400).json({ error: 'Invalid date format' });
      }
      filter.date = req.query.date;
      const log = await WorkLog.findOne(filter).populate('reviewedBy', 'name email');
      return res.json(log ? [log] : []);
    }

    if (req.query.projectName) {
      filter['tasks.projectName'] = { $regex: req.query.projectName.trim(), $options: 'i' };
    }
    if (req.query.project && mongoose.isValidObjectId(req.query.project)) {
      filter['tasks.project'] = req.query.project;
    }

    const logs = await WorkLog.find(filter)
      .sort({ date: -1 })
      .populate('reviewedBy', 'name email');

    return res.json(logs);
  }

  // Admin and manager overview
  const teamIds = await managerTeamIds(req, res);
  if (res.headersSent) return;

  const date = req.query.date || todayStr();
  if (!validDate(date)) {
    return res.status(400).json({ error: 'Invalid date format' });
  }

  // If allEmployees overview requested
  if (req.query.overview === 'true') {
    const empFilter = { status: { $ne: 'Inactive' } };
    if (teamIds) empFilter._id = { $in: teamIds };
    if (req.query.dept) empFilter.dept = req.query.dept;

    const [employees, attendanceList, workLogs] = await Promise.all([
      Employee.find(empFilter).select('name email dept role status').lean(),
      Attendance.find({ date }).lean(),
      WorkLog.find({ date }).populate('reviewedBy', 'name email').lean()
    ]);

    const attendanceMap = new Map(attendanceList.map(a => [String(a.employee), a]));
    const logMap = new Map(workLogs.map(l => [String(l.employee), l]));

    let overview = employees.map(emp => {
      const empId = String(emp._id);
      return {
        employee: emp,
        attendance: attendanceMap.get(empId) || null,
        workLog: logMap.get(empId) || null
      };
    });

    if (req.query.reviewStatus) {
      overview = overview.filter(item => {
        if (req.query.reviewStatus === 'Not Submitted') {
          return !item.workLog || !item.workLog.submitted;
        }
        return item.workLog?.reviewStatus === req.query.reviewStatus;
      });
    }

    if (req.query.projectName) {
      const pName = req.query.projectName.toLowerCase();
      overview = overview.filter(item =>
        item.workLog?.tasks?.some(t => t.projectName?.toLowerCase() === pName)
      );
    }

    return res.json({ date, overview });
  }

  const filter = { date };
  if (teamIds) filter.employee = { $in: teamIds };
  if (req.query.employee && mongoose.isValidObjectId(req.query.employee)) {
    filter.employee = req.query.employee;
  }
  if (req.query.reviewStatus) {
    filter.reviewStatus = req.query.reviewStatus;
  }
  if (req.query.projectName) {
    filter['tasks.projectName'] = { $regex: req.query.projectName.trim(), $options: 'i' };
  }

  const logs = await WorkLog.find(filter)
    .populate('employee', 'name dept role email')
    .populate('reviewedBy', 'name email')
    .sort({ updatedAt: -1 });

  res.json(logs);
}));

// GET /tasks/me/today: get today's work log and attendance for current user
router.get('/tasks/me/today', auth(), asyncHandler(async (req, res) => {
  if (!req.user.employee) {
    return res.status(403).json({ error: 'No employee profile linked to this login' });
  }
  const date = todayStr();
  const [log, attendance] = await Promise.all([
    WorkLog.findOne({ employee: req.user.employee, date }).populate('reviewedBy', 'name email'),
    Attendance.findOne({ employee: req.user.employee, date })
  ]);
  res.json({ date, log, attendance });
}));

// POST /tasks: save or update draft/daily tasks
router.post('/tasks', auth(), asyncHandler(async (req, res) => {
  const isEmployee = req.user.role === 'employee';
  const employeeId = isEmployee ? req.user.employee : (req.body.employee || req.user.employee);
  if (!employeeId || !mongoose.isValidObjectId(employeeId)) {
    return res.status(400).json({ error: 'A valid employee ID is required' });
  }

  const date = req.body.date || todayStr();
  if (!validDate(date)) {
    return res.status(400).json({ error: 'Invalid date format' });
  }

  // If employee is trying to modify, check if already submitted
  if (isEmployee) {
    const existingLog = await WorkLog.findOne({ employee: employeeId, date });
    if (existingLog && existingLog.submitted) {
      return res.status(400).json({
        error: 'This daily log has already been submitted and is locked. Contact your admin for any modifications.'
      });
    }
  }

  const cleanTasks = await sanitizeTasks(req.body.tasks, req.user.id, req.user.role, employeeId);

  const update = {
    tasks: cleanTasks,
    summary: typeof req.body.summary === 'string' ? req.body.summary.trim() : '',
    nextDayPlan: typeof req.body.nextDayPlan === 'string' ? req.body.nextDayPlan.trim() : '',
    workingHours: typeof req.body.workingHours === 'number' ? Math.max(0, Math.min(24, req.body.workingHours)) : 0
  };

  if (req.body.markSubmitted) {
    update.submitted = true;
    update.submittedAt = new Date();
  }

  const log = await WorkLog.findOneAndUpdate(
    { employee: employeeId, date },
    { $set: update },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).populate('employee', 'name dept role email').populate('reviewedBy', 'name email');

  res.status(200).json(log);
}));

// POST /tasks/submit-day-complete: Complete Day & Submit Daily Work Log
router.post('/tasks/submit-day-complete', auth(), asyncHandler(async (req, res) => {
  if (!req.user.employee) {
    return res.status(403).json({ error: 'No employee profile linked to this login' });
  }

  const date = todayStr();
  const cleanTasks = await sanitizeTasks(req.body.tasks, req.user.id, req.user.role, req.user.employee);

  const summary = typeof req.body.summary === 'string' ? req.body.summary.trim() : '';
  const nextDayPlan = typeof req.body.nextDayPlan === 'string' ? req.body.nextDayPlan.trim() : '';

  // Require at least one task or summary before completing the day
  if (cleanTasks.length === 0 && !summary) {
    return res.status(400).json({
      error: 'Please add your tasks or work summary before completing the day.'
    });
  }

  // Handle Attendance clock-out
  let attendance = await Attendance.findOne({ employee: req.user.employee, date });
  if (!attendance) {
    return res.status(409).json({ error: 'Please mark Present before completing the day.' });
  }
  if (!attendance.clockInAt) {
    return res.status(409).json({ error: 'Your attendance was entered by an admin. Ask them to update it.' });
  }

  if (!attendance.clockOutAt) {
    attendance.clockOut = nowTime();
    attendance.clockOutAt = new Date();
    attendance.hours = Math.min(24, Math.round(((attendance.clockOutAt - attendance.clockInAt) / 36e5) * 100) / 100);
    await attendance.save();
  }

  const workingHours = attendance.hours || 0;

  const log = await WorkLog.findOneAndUpdate(
    { employee: req.user.employee, date },
    {
      $set: {
        tasks: cleanTasks,
        summary,
        nextDayPlan,
        workingHours,
        submitted: true,
        submittedAt: new Date()
      }
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).populate('employee', 'name dept role email').populate('reviewedBy', 'name email');

  res.json({ ok: true, log, attendance });
}));

// PATCH /tasks/:id/review: Admin or Manager reviews the task/work log
router.patch('/tasks/:id/review', auth('admin', 'manager'), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Valid task log ID required' });
  }

  const allowedStatuses = ['Pending', 'Reviewed', 'Approved', 'Needs Changes'];
  const reviewStatus = req.body.reviewStatus || 'Reviewed';
  if (!allowedStatuses.includes(reviewStatus)) {
    return res.status(400).json({ error: `Review status must be one of: ${allowedStatuses.join(', ')}` });
  }

  const adminRemarks = typeof req.body.adminRemarks === 'string' ? req.body.adminRemarks.trim() : '';

  const updateSet = {
    reviewStatus,
    adminRemarks,
    reviewedBy: req.user.id,
    reviewedAt: new Date()
  };

  if (Array.isArray(req.body.tasks)) {
    updateSet.tasks = await sanitizeTasks(req.body.tasks, req.user.id, req.user.role, null);
  }

  const log = await WorkLog.findByIdAndUpdate(
    req.params.id,
    { $set: updateSet },
    { new: true }
  ).populate('employee', 'name dept role email').populate('reviewedBy', 'name email');

  if (!log) {
    return res.status(404).json({ error: 'Task log not found' });
  }

  res.json(log);
}));

// DELETE /tasks/:id/tasks/:taskIndex: Delete an individual task item from a work log
router.delete('/tasks/:id/tasks/:taskIndex', auth(), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Valid task log ID required' });
  }
  const taskIndex = Number(req.params.taskIndex);
  if (!Number.isInteger(taskIndex) || taskIndex < 0) {
    return res.status(400).json({ error: 'Valid task index required' });
  }

  const log = await WorkLog.findById(req.params.id);
  if (!log) {
    return res.status(404).json({ error: 'Task log not found' });
  }

  if (req.user.role === 'employee') {
    if (String(log.employee) !== String(req.user.employee)) {
      return res.status(403).json({ error: 'Unauthorized to edit this log' });
    }
    if (log.submitted) {
      return res.status(400).json({ error: 'Cannot delete tasks from a submitted daily log. Contact your admin.' });
    }
    if (log.reviewStatus !== 'Pending') {
      return res.status(400).json({ error: 'Cannot modify a log that has already been reviewed' });
    }
  }

  if (taskIndex >= log.tasks.length) {
    return res.status(400).json({ error: 'Task index out of range' });
  }

  log.tasks.splice(taskIndex, 1);
  await log.save();

  const updated = await WorkLog.findById(req.params.id)
    .populate('employee', 'name dept role email')
    .populate('reviewedBy', 'name email');

  res.json({ ok: true, log: updated });
}));

// DELETE /tasks/:id: Delete a work log
router.delete('/tasks/:id', auth(), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Valid task log ID required' });
  }

  const log = await WorkLog.findById(req.params.id);
  if (!log) {
    return res.status(404).json({ error: 'Task log not found' });
  }

  // Employee can only delete their own if not yet submitted or reviewed
  if (req.user.role === 'employee') {
    if (String(log.employee) !== String(req.user.employee)) {
      return res.status(403).json({ error: 'Unauthorized to delete this log' });
    }
    if (log.submitted) {
      return res.status(400).json({ error: 'Cannot delete a daily log that has already been submitted. Contact your admin.' });
    }
    if (log.reviewStatus !== 'Pending') {
      return res.status(400).json({ error: 'Cannot delete a log that has already been reviewed by admin' });
    }
  }

  await WorkLog.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
}));

export default router;
