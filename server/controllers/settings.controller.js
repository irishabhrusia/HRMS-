import express from 'express';
import bcrypt from 'bcryptjs';
import { auth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { OrganizationSettings } from '../models/organization-settings.model.js';
import { User } from '../models/user.model.js';

const router = express.Router();

router.get('/settings', auth(), asyncHandler(async (req, res) => {
  let settings = await OrganizationSettings.findOne({ key: 'organization' });
  if (!settings) settings = await OrganizationSettings.create({ key: 'organization' });
  res.json({ companyName: settings.companyName, location: settings.location, currency: settings.currency });
}));
router.put('/settings', auth('admin'), asyncHandler(async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (typeof body.companyName !== 'string' || !body.companyName.trim())
    return res.status(400).json({ error: 'Company name is required' });
  if (typeof body.location !== 'string' || !body.location.trim())
    return res.status(400).json({ error: 'Company location is required' });
  if (!['USD', 'INR', 'AUD', 'GBP', 'EUR'].includes(body.currency))
    return res.status(400).json({ error: 'Choose a supported currency' });
  const settings = await OrganizationSettings.findOneAndUpdate(
    { key: 'organization' },
    { companyName: body.companyName.trim(), location: body.location.trim(), currency: body.currency },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  res.json({ companyName: settings.companyName, location: settings.location, currency: settings.currency });
}));
router.get('/settings/profile', auth(), asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).select('name email role');
  if (!user) return res.status(404).json({ error: 'User was not found' });
  res.json(user);
}));
router.put('/settings/profile', auth(), asyncHandler(async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!name) return res.status(400).json({ error: 'Name is required' });
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email address' });
  const user = await User.findByIdAndUpdate(req.user.id, { name, email }, { new: true, runValidators: true }).select('name email role');
  if (!user) return res.status(404).json({ error: 'User was not found' });
  res.json(user);
}));
router.put('/settings/password', auth(), asyncHandler(async (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  if (typeof body.currentPassword !== 'string' || typeof body.newPassword !== 'string' || body.newPassword.length < 8)
    return res.status(400).json({ error: 'Enter your current password and a new password of at least 8 characters' });
  const user = await User.findById(req.user.id);
  if (!user) return res.status(404).json({ error: 'User was not found' });
  if (!(await bcrypt.compare(body.currentPassword, user.password)))
    return res.status(400).json({ error: 'Current password is incorrect' });
  user.password = await bcrypt.hash(body.newPassword, 10);
  await user.save();
  res.json({ ok: true });
}));

export default router;