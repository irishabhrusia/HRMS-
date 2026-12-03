import express from 'express';
import { auth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { Employee } from '../models/employee.model.js';
import { Leave } from '../models/leave.model.js';
import { Attendance } from '../models/attendance.model.js';
import { Candidate } from '../models/candidate.model.js';

const router = express.Router();

router.get('/analytics', auth(), asyncHandler(async (req, res) => {
  const period = req.query.period || new Date().toISOString().slice(0, 7);
  if (typeof period !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])$/.test(period))
    return res.status(400).json({ error: 'Period must use YYYY-MM format' });
  const start = `${period}-01`;
  const end = new Date(Date.UTC(Number(period.slice(0, 4)), Number(period.slice(5, 7)), 0)).toISOString().slice(0, 10);
  const startDate = new Date(`${start}T00:00:00.000Z`);
  const endDate = new Date(`${end}T23:59:59.999Z`);
  const [totalEmployees, activeEmployees, byDept, byStatus, leaveByState, attendanceRaw, candidateStagesRaw] = await Promise.all([
    Employee.countDocuments(),
    Employee.countDocuments({ status: 'Active' }),
    Employee.aggregate([{ $group: { _id: '$dept', value: { $sum: 1 } } }, { $sort: { value: -1 } }]),
    Employee.aggregate([{ $group: { _id: '$status', value: { $sum: 1 } } }, { $sort: { value: -1 } }]),
    Leave.aggregate([
      { $match: { startDate: { $gte: startDate, $lte: endDate } } },
      { $group: { _id: '$state', value: { $sum: 1 } } }, { $sort: { value: -1 } }
    ]),
    Attendance.aggregate([
      { $match: { date: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: '$date',
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $eq: ['$status', 'Missing punch'] }, 0, 1] } }
        }
      },
      { $sort: { _id: 1 } }
    ]),
    Candidate.aggregate([
      { $match: { createdAt: { $gte: startDate, $lte: endDate } } },
      { $group: { _id: '$stage', value: { $sum: 1 } } },
      { $sort: { value: -1 } }
    ])
  ]);
  res.json({
    period, totalEmployees, activeEmployees,
    byDept: byDept.map((row) => ({ name: row._id || 'Unassigned', value: row.value })),
    byStatus: byStatus.map((row) => ({ name: row._id, value: row.value })),
    leaveByState: leaveByState.map((row) => ({ name: row._id, value: row.value })),
    attendanceTrend: attendanceRaw.map((row) => ({
      day: row._id.slice(8), rate: Math.round((row.present / row.total) * 100)
    })),
    candidateStages: candidateStagesRaw.map((row) => ({ name: row._id, value: row.value }))
  });
}));

export default router;