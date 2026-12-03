import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';
import { User } from './models/user.model.js';

const port = process.env.PORT || 5000;

try {
  await connectDB();
  // Ensure Super Admin accounts
  await User.updateOne({ email: 'admin@cc.com', role: 'admin' }, { $set: { role: 'superadmin' } });
  await User.updateOne({ email: 'ayushprajapati45576@gmail.com' }, { $set: { role: 'superadmin' } });
  app.listen(port, () => console.log(`API running on http://localhost:${port}`));
} catch (error) {
  console.error('MongoDB connection failed:', error.name);
  process.exit(1);
}
