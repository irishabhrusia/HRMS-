import { Employee } from './models/employee.model.js';

export function todayStr() {
  const timeZone = process.env.TIMEZONE || 'Asia/Kolkata';
  return new Date().toLocaleDateString('en-CA', { timeZone });
}

export function nowTime() {
  const timeZone = process.env.TIMEZONE || 'Asia/Kolkata';
  return new Date().toLocaleTimeString('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false });
}

export async function managerTeamIds(req, res) {
  if (process.env.ENFORCE_TEAM_SCOPE !== 'true' || req.user.role !== 'manager') return null;
  if (!req.user.employee) {
    res.status(403).json({ error: 'No employee profile linked to this login' });
    return null;
  }
  const directReports = await Employee.find({ reportingManager: req.user.employee }).distinct('_id');
  return [...directReports, req.user.employee];
}
