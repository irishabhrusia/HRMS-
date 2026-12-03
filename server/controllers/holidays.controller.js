import express from 'express';
import mongoose from 'mongoose';
import { auth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { Holiday } from '../models/holiday.model.js';

const router = express.Router();
const HOLIDAY_TYPES = ['Public', 'Company', 'Optional'];
const validDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
};
const validateHoliday = (body, res) => {
  if (!validDate(body.date)) return res.status(400).json({ error: 'Date must be a valid date in YYYY-MM-DD format' });
  if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 100)
    return res.status(400).json({ error: 'Holiday name is required and must be 100 characters or fewer' });
  if (body.type !== undefined && !HOLIDAY_TYPES.includes(body.type))
    return res.status(400).json({ error: 'Choose a valid holiday type' });
  if (body.note !== undefined && (typeof body.note !== 'string' || body.note.trim().length > 300))
    return res.status(400).json({ error: 'Note must be 300 characters or fewer' });
};
const holidayFields = (body) => ({
  date: body.date,
  name: body.name.trim(),
  type: body.type || 'Company',
  note: typeof body.note === 'string' && body.note.trim() ? body.note.trim() : undefined
});

router.get('/holidays', auth(), asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.year !== undefined) {
    if (typeof req.query.year !== 'string' || !/^\d{4}$/.test(req.query.year) || Number(req.query.year) < 2000 || Number(req.query.year) > 2100)
      return res.status(400).json({ error: 'Year must be between 2000 and 2100' });
    filter.date = { $gte: `${req.query.year}-01-01`, $lte: `${req.query.year}-12-31` };
  }
  res.json(await Holiday.find(filter).sort({ date: 1 }));
}));
router.post('/holidays', auth('admin'), asyncHandler(async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const error = validateHoliday(body, res);
  if (error) return error;
  res.status(201).json(await Holiday.create(holidayFields(body)));
}));
router.put('/holidays/:id', auth('admin'), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'A valid holiday ID is required' });
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const error = validateHoliday(body, res);
  if (error) return error;
  const holiday = await Holiday.findByIdAndUpdate(req.params.id, holidayFields(body), { new: true, runValidators: true });
  if (!holiday) return res.status(404).json({ error: 'Holiday was not found' });
  res.json(holiday);
}));
router.delete('/holidays/:id', auth('admin'), asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'A valid holiday ID is required' });
  const holiday = await Holiday.findByIdAndDelete(req.params.id);
  if (!holiday) return res.status(404).json({ error: 'Holiday was not found' });
  res.json({ ok: true });
}));

export default router;
