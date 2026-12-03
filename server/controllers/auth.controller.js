import express from 'express';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { User } from '../models/user.model.js';
import { asyncHandler } from '../middleware/asyncHandler.js';

const router = express.Router();
const SECRET = process.env.JWT_SECRET || 'dev-secret';

// POST /auth/login: Standard authentication
router.post('/auth/login', asyncHandler(async (req, res) => {
  const email = (req.body.email || '').toLowerCase().trim();
  const password = req.body.password || '';

  const user = await User.findOne({ email });
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: 'Email or password is incorrect' });
  }

  const token = jwt.sign(
    { id: user._id, role: user.role, name: user.name, employee: user.employee },
    SECRET,
    { expiresIn: '8h' }
  );

  res.json({
    token,
    user: { _id: user._id, name: user.name, email: user.email, role: user.role }
  });
}));

export default router;
