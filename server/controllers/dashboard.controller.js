import express from 'express';
import { auth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { Employee } from '../models/employee.model.js';
import { Leave } from '../models/leave.model.js';
import { Attendance } from '../models/attendance.model.js';

const router = express.Router();

router.get('/stats', auth(), asyncHandler(async (req, res) => {
  const name = (rows) => rows.map((row) => ({ name: row._id, value: row.value }));
  const [total, active, pending, byDept, byStatus, leaveByType, trendRaw] = await Promise.all([
    Employee.countDocuments(),
    Employee.countDocuments({ status: 'Active' }),
    Leave.countDocuments({ state: 'Pending' }),
    Employee.aggregate([{ $group: { _id: '$dept', value: { $sum: 1 } } }, { $sort: { value: -1 } }]),
    Employee.aggregate([{ $group: { _id: '$status', value: { $sum: 1 } } }]),
    Leave.aggregate([{ $group: { _id: '$type', value: { $sum: '$days' } } }]),
    Attendance.aggregate([
      {
        $group: {
          _id: '$date',
          total: { $sum: { $cond: [{ $eq: ['$status', 'Leave'] }, 0, 1] } },
          present: { $sum: { $cond: [{ $in: ['$status', ['Present', 'On time', 'Late']] }, 1, 0] } }
        }
      },
      { $sort: { _id: -1 } }, { $limit: 7 }, { $sort: { _id: 1 } }
    ])
  ]);
  const trend = trendRaw.map((row) => ({ day: row._id.slice(5), rate: Math.round((row.present / row.total) * 100) }));
  res.json({
    total, active, pending,
    attendanceToday: trend.length ? trend[trend.length - 1].rate : 0,
    byDept: name(byDept), byStatus: name(byStatus), leaveByType: name(leaveByType), trend
  });
}));

export default router;