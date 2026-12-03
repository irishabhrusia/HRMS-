import express from 'express';
import mongoose from 'mongoose';
import { nowTime, todayStr } from '../utils.js';
import { auth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { Attendance } from '../models/attendance.model.js';
import { Employee } from '../models/employee.model.js';
import { managerTeamIds } from '../utils.js';

const router = express.Router();
const validDate = (date) => {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
};
const attendanceStatuses = ['Present', 'Absent', 'Late', 'Leave', 'On time', 'Missing punch'];
const validateAttendance = (body, res, { requireEmployee = true } = {}) => {
  if (requireEmployee && !mongoose.isValidObjectId(body.employee))
    return res.status(400).json({ error: 'A valid employee ID is required' });
  if (!validDate(body.date))
    return res.status(400).json({ error: 'Date must be a valid date in YYYY-MM-DD format' });
  if (!attendanceStatuses.includes(body.status))
    return res.status(400).json({ error: 'Status must be Present, Absent, Late, Leave, or Missing punch' });
  if (typeof body.clockIn !== 'string' || (body.clockIn !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(body.clockIn)))
    return res.status(400).json({ error: 'Clock-in time must use HH:mm format' });
  if (typeof body.hours !== 'number' || !Number.isFinite(body.hours) || body.hours < 0 || body.hours > 24)
    return res.status(400).json({ error: 'Hours must be a number between 0 and 24' });
};

router.get('/attendance', auth(), asyncHandler(async (req, res) => {
  const teamIds = await managerTeamIds(req, res);
  if (res.headersSent) return;
  const date = req.query.date === undefined ? todayStr() : req.query.date;
  if (!validDate(date))
    return res.status(400).json({ error: 'Date must be a valid date in YYYY-MM-DD format' });
  const filter = { date };
  if (req.user.role === 'employee') {
    if (!req.user.employee) return res.status(403).json({ error: 'No employee profile linked to this login' });
    filter.employee = req.user.employee;
  }
  if (teamIds) filter.employee = { $in: teamIds };
  res.json(await Attendance.find(filter).populate('employee', 'name dept'));
}));
router.post('/attendance/clock-in', auth(), asyncHandler(async (req, res) => {
  if (!req.user.employee) return res.status(403).json({ error: 'No employee profile linked to this login' });
  const date = todayStr();
  if (await Attendance.exists({ employee: req.user.employee, date }))
    return res.status(409).json({ error: 'Attendance is already recorded for today' });
  const record = await Attendance.create({
    employee: req.user.employee, date, status: 'Present',
    clockIn: nowTime(), clockInAt: new Date(), hours: 0
  });
  res.status(201).json(record);
}));
router.post('/attendance/clock-out', auth(), asyncHandler(async (req, res) => {
  if (!req.user.employee) return res.status(403).json({ error: 'No employee profile linked to this login' });
  const record = await Attendance.findOne({ employee: req.user.employee, date: todayStr() });
  if (!record) return res.status(409).json({ error: 'Mark Present before completing the day' });
  if (!record.clockInAt) return res.status(409).json({ error: 'Your attendance for today was entered by an admin. Ask them to update it.' });
  if (record.clockOutAt) return res.status(409).json({ error: 'You have already completed today' });
  record.clockOut = nowTime();
  record.clockOutAt = new Date();
  record.hours = Math.min(24, Math.round(((record.clockOutAt - record.clockInAt) / 36e5) * 100) / 100);
  await record.save();
  res.json(record);
}));
router.get('/attendance/me/today', auth(), asyncHandler(async (req, res) => {
  if (!req.user.employee) return res.status(403).json({ error: 'No employee profile linked to this login' });
  const date = todayStr();
  res.json({ date, record: await Attendance.findOne({ employee: req.user.employee, date }) });
}));
router.get('/attendance/me', auth(), asyncHandler(async (req, res) => {
  if (!req.user.employee) return res.status(403).json({ error: 'No employee profile linked to this login' });
  res.json(await Attendance.find({ employee: req.user.employee }).sort({ date: -1 }).limit(30));
}));
router.post('/attendance', auth('admin'), asyncHandler(async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const attendance = {
    employee: body.employee,
    date: body.date,
    clockIn: body.clockIn ?? '',
    status: body.status ?? 'Present',
    hours: body.hours ?? 0
  };
  const error = validateAttendance(attendance, res);
  if (error) return error;
  if (!(await Employee.exists({ _id: attendance.employee })))
    return res.status(404).json({ error: 'Employee was not found' });
  const record = await Attendance.create(attendance);
  await record.populate('employee', 'name dept');
  res.status(201).json(record);
}));
router.patch('/attendance/:id', auth('admin'), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ error: 'A valid attendance record ID is required' });
  const record = await Attendance.findById(req.params.id);
  if (!record) return res.status(404).json({ error: 'Attendance record was not found' });
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const attendance = {
    employee: record.employee,
    date: record.date,
    clockIn: body.clockIn ?? '',
    status: body.status,
    hours: body.hours ?? 0
  };
  const error = validateAttendance(attendance, res, { requireEmployee: false });
  if (error) return error;
  record.clockIn = attendance.clockIn;
  record.status = attendance.status;
  record.hours = attendance.hours;
  await record.save();
  await record.populate('employee', 'name dept');
  res.json(record);
}));
router.delete('/attendance/:id', auth('admin'), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ error: 'A valid attendance record ID is required' });
  const record = await Attendance.findByIdAndDelete(req.params.id);
  if (!record) return res.status(404).json({ error: 'Attendance record was not found' });
  res.json({ ok: true });
}));

export default router;