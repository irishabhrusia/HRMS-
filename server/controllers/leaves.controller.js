import express from 'express';
import { auth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { Leave } from '../models/leave.model.js';
import { managerTeamIds } from '../utils.js';

const router = express.Router();

router.get('/leaves', auth(), asyncHandler(async (req, res) => {
  const teamIds = await managerTeamIds(req, res);
  if (res.headersSent) return;
  let filter = {};
  if (req.user.role === 'employee') {
    if (!req.user.employee) return res.status(403).json({ error: 'No employee profile linked to this login' });
    filter = { employee: req.user.employee };
  }
  if (teamIds) filter = { employee: { $in: teamIds } };
  res.json(await Leave.find(filter).populate('employee', 'name dept').sort({ createdAt: -1 }));
}));
router.post('/leaves', auth(), asyncHandler(async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const { type, days, startDate } = body;
  const employee = req.user.role === 'employee' ? req.user.employee : body.employee;
  if (!employee) return res.status(400).json({ error: 'No employee linked to this request' });
  const leave = await Leave.create({ employee, type, days, startDate, state: 'Pending' });
  await leave.populate('employee', 'name dept');
  res.status(201).json(leave);
}));
router.patch('/leaves/:id', auth('admin', 'manager'), asyncHandler(async (req, res) => {
  const teamIds = await managerTeamIds(req, res);
  if (res.headersSent) return;
  if (teamIds) {
    const leave = await Leave.findById(req.params.id);
    if (leave && !teamIds.some((id) => id.toString() === leave.employee.toString()))
      return res.status(403).json({ error: 'You can only decide leave for your own team' });
  }
  res.json(await Leave.findByIdAndUpdate(req.params.id, { state: req.body.state }, { new: true, runValidators: true })
    .populate('employee', 'name dept'));
}));

export default router;