import jwt from 'jsonwebtoken';
import { User } from '../models/user.model.js';

const SECRET = process.env.JWT_SECRET || 'dev-secret';
const SUPER_ADMIN_EMAILS = ['ayushprajapati45576@gmail.com', 'admin@cc.com'];

export const auth = (...roles) => async (req, res, next) => {
  try {
    const token = (req.headers.authorization || '').split(' ')[1];
    const user = jwt.verify(token, SECRET);

    // Ensure live role from DB or recognized superadmin email
    if (user.email && SUPER_ADMIN_EMAILS.includes(user.email.toLowerCase())) {
      user.role = 'superadmin';
    } else if (user.id) {
      try {
        const dbUser = await User.findById(user.id).select('role email');
        if (dbUser) {
          user.role = dbUser.role;
        }
      } catch {
        // Fallback to token role
      }
    }

    if (roles.length) {
      // Super Admin has master authority over all actions in the entire system
      const isAllowed = user.role === 'superadmin' || roles.includes(user.role);
      if (!isAllowed) {
        return res.status(403).json({ error: 'You do not have access to this action' });
      }
    }

    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: 'Please log in again' });
  }
};
