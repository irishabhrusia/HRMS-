import express from 'express';
import mongoose from 'mongoose';
import { auth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { Project } from '../models/project.model.js';
import { WorkLog } from '../models/work-log.model.js';
import { Employee } from '../models/employee.model.js';

const router = express.Router();

// GET /projects: list projects with aggregated stats
router.get('/projects', auth(), asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status && ['Active', 'Completed', 'On Hold'].includes(req.query.status)) {
    filter.status = req.query.status;
  }
  if (req.query.search) {
    filter.name = { $regex: req.query.search.trim(), $options: 'i' };
  }

  const projects = await Project.find(filter)
    .populate('assignedEmployees', 'name email dept role')
    .populate('createdBy', 'name email role')
    .sort({ status: 1, updatedAt: -1 })
    .lean();

  // Aggregate stats from WorkLogs for all projects
  // Match tasks that belong to each project by project ID or name
  const projectStats = await WorkLog.aggregate([
    { $unwind: '$tasks' },
    {
      $match: {
        $or: [
          { 'tasks.project': { $exists: true, $ne: null } },
          { 'tasks.projectName': { $exists: true, $ne: '' } }
        ]
      }
    },
    {
      $group: {
        _id: {
          projectId: '$tasks.project',
          projectName: '$tasks.projectName'
        },
        totalHours: { $sum: '$tasks.hours' },
        taskCount: { $sum: 1 },
        completedCount: {
          $sum: { $cond: [{ $eq: ['$tasks.status', 'Completed'] }, 1, 0] }
        },
        uniqueDates: { $addToSet: '$date' },
        uniqueEmployees: { $addToSet: '$employee' }
      }
    }
  ]);

  // Map stats to projects
  const statsMap = new Map();
  for (const stat of projectStats) {
    const key = stat._id.projectId ? String(stat._id.projectId) : (stat._id.projectName || '').toLowerCase();
    const existing = statsMap.get(key) || {
      totalHours: 0,
      taskCount: 0,
      completedCount: 0,
      uniqueDates: new Set(),
      uniqueEmployees: new Set()
    };
    existing.totalHours += stat.totalHours || 0;
    existing.taskCount += stat.taskCount || 0;
    existing.completedCount += stat.completedCount || 0;
    stat.uniqueDates.forEach(d => existing.uniqueDates.add(d));
    stat.uniqueEmployees.forEach(e => existing.uniqueEmployees.add(String(e)));
    statsMap.set(key, existing);
  }

  const result = projects.map(proj => {
    const idKey = String(proj._id);
    const nameKey = (proj.name || '').toLowerCase();
    const statById = statsMap.get(idKey);
    const statByName = statsMap.get(nameKey);
    const combinedDates = new Set([
      ...(statById?.uniqueDates || []),
      ...(statByName?.uniqueDates || [])
    ]);
    const combinedEmployees = new Set([
      ...(statById?.uniqueEmployees || []),
      ...(statByName?.uniqueEmployees || [])
    ]);

    const totalHours = Math.round(((statById?.totalHours || 0) + (statByName?.totalHours || 0)) * 10) / 10;
    const taskCount = (statById?.taskCount || 0) + (statByName?.taskCount || 0);
    const completedCount = (statById?.completedCount || 0) + (statByName?.completedCount || 0);

    return {
      ...proj,
      stats: {
        totalHours,
        taskCount,
        completedCount,
        totalDays: combinedDates.size,
        employeeCount: combinedEmployees.size
      }
    };
  });

  res.json(result);
}));

// GET /projects/:id/tasks: detailed date-wise tasks breakdown for a project
router.get('/projects/:id/tasks', auth(), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Valid project ID required' });
  }

  const project = await Project.findById(req.params.id)
    .populate('assignedEmployees', 'name email dept role')
    .populate('createdBy', 'name email role');

  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }

  // Find all work logs containing tasks for this project
  const logs = await WorkLog.find({
    $or: [
      { 'tasks.project': project._id },
      { 'tasks.projectName': { $regex: `^${project.name}$`, $options: 'i' } }
    ]
  })
    .populate('employee', 'name email dept role')
    .sort({ date: -1 })
    .lean();

  // Extract matching tasks with dates and employees
  const projectTasks = [];
  const uniqueDates = new Set();
  const uniqueEmployees = new Map();
  let totalHours = 0;
  let completedCount = 0;

  for (const log of logs) {
    const matchingTasks = log.tasks.filter(t =>
      (t.project && String(t.project) === String(project._id)) ||
      (t.projectName && t.projectName.toLowerCase() === project.name.toLowerCase())
    );

    if (matchingTasks.length > 0) {
      uniqueDates.add(log.date);
      if (log.employee) {
        uniqueEmployees.set(String(log.employee._id), log.employee);
      }

      for (const t of matchingTasks) {
        totalHours += t.hours || 0;
        if (t.status === 'Completed') completedCount++;
        projectTasks.push({
          _id: t._id,
          date: log.date,
          employee: log.employee,
          workLogId: log._id,
          title: t.title,
          description: t.description,
          status: t.status,
          hours: t.hours || 0
        });
      }
    }
  }

  res.json({
    project,
    stats: {
      totalDays: uniqueDates.size,
      totalHours: Math.round(totalHours * 10) / 10,
      totalTasks: projectTasks.length,
      completedTasks: completedCount,
      employeeCount: uniqueEmployees.size,
      employees: Array.from(uniqueEmployees.values())
    },
    tasks: projectTasks
  });
}));

// POST /projects: Create a project (Admin or Employee)
router.post('/projects', auth(), asyncHandler(async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  if (!name) {
    return res.status(400).json({ error: 'Project name is required' });
  }

  // Case-insensitive check for existing project
  let existing = await Project.findOne({
    name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' }
  });

  if (existing) {
    // If admin is updating assignment or description, update it
    if (req.user.role === 'admin' || req.user.role === 'manager') {
      if (Array.isArray(req.body.assignedEmployees)) {
        existing.assignedEmployees = req.body.assignedEmployees.filter(id => mongoose.isValidObjectId(id));
      }
      if (req.body.client !== undefined) existing.client = String(req.body.client).trim();
      if (req.body.description !== undefined) existing.description = String(req.body.description).trim();
      if (req.body.status && ['Active', 'Completed', 'On Hold'].includes(req.body.status)) {
        existing.status = req.body.status;
      }
      await existing.save();
    }
    return res.json(existing);
  }

  const assignedEmployees = Array.isArray(req.body.assignedEmployees)
    ? req.body.assignedEmployees.filter(id => mongoose.isValidObjectId(id))
    : [];

  const createdByType = ['admin', 'manager'].includes(req.user.role) ? req.user.role : 'employee';

  const project = await Project.create({
    name,
    client: typeof req.body.client === 'string' ? req.body.client.trim() : '',
    description: typeof req.body.description === 'string' ? req.body.description.trim() : '',
    status: ['Active', 'Completed', 'On Hold'].includes(req.body.status) ? req.body.status : 'Active',
    assignedEmployees,
    createdBy: req.user.id,
    createdByType
  });

  const populated = await Project.findById(project._id)
    .populate('assignedEmployees', 'name email dept role')
    .populate('createdBy', 'name email role');

  res.status(201).json(populated);
}));

// PATCH /projects/:id: Update project details or status (Admin & Manager only)
router.patch('/projects/:id', auth('admin', 'manager'), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Valid project ID required' });
  }

  const project = await Project.findById(req.params.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }

  const update = {};
  if (req.body.name && typeof req.body.name === 'string' && req.body.name.trim()) {
    update.name = req.body.name.trim();
  }
  if (req.body.client !== undefined) {
    update.client = String(req.body.client).trim();
  }
  if (req.body.description !== undefined) {
    update.description = String(req.body.description).trim();
  }
  if (req.body.status && ['Active', 'Completed', 'On Hold'].includes(req.body.status)) {
    update.status = req.body.status;
  }
  if (Array.isArray(req.body.assignedEmployees)) {
    update.assignedEmployees = req.body.assignedEmployees.filter(id => mongoose.isValidObjectId(id));
  }

  const updated = await Project.findByIdAndUpdate(
    req.params.id,
    { $set: update },
    { new: true, runValidators: true }
  )
    .populate('assignedEmployees', 'name email dept role')
    .populate('createdBy', 'name email role');

  res.json(updated);
}));

// DELETE /projects/:id: Delete project (Admin only)
router.delete('/projects/:id', auth('admin'), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Valid project ID required' });
  }

  const project = await Project.findByIdAndDelete(req.params.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found' });
  }

  // Detach project reference from work logs but keep projectName string intact
  await WorkLog.updateMany(
    { 'tasks.project': req.params.id },
    { $set: { 'tasks.$[elem].project': null } },
    { arrayFilters: [{ 'elem.project': req.params.id }] }
  );

  res.json({ ok: true });
}));

export default router;

