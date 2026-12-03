import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import {
  User, Employee, Leave, Attendance, JobOpening, Candidate,
  PayrollRecord, OrganizationSettings, WorkLog, Project
} from './models/index.js';
import { connectDB } from './config/db.js';
import { todayStr } from './utils.js';

dotenv.config();
await connectDB();

try {
  await Promise.all([
    User.deleteMany(),
    Employee.deleteMany(),
    Leave.deleteMany(),
    Attendance.deleteMany(),
    JobOpening.deleteMany(),
    Candidate.deleteMany(),
    PayrollRecord.deleteMany(),
    OrganizationSettings.deleteMany(),
    WorkLog.deleteMany(),
    Project.deleteMany()
  ]);

  await User.create([
    { name: 'Ayush Prajapati (CEO)', email: 'ayushprajapati45576@gmail.com', password: await bcrypt.hash('12345678', 10), role: 'superadmin' },
    { name: 'Jordan Lee (CEO)', email: 'admin@cc.com', password: await bcrypt.hash('admin123', 10), role: 'superadmin' },
    { name: 'Priya Sharma', email: 'manager@cc.com', password: await bcrypt.hash('manager123', 10), role: 'manager' }
  ]);

  const emps = await Employee.create([
    ['Avery Morgan', 'Senior Product Designer', 'Design', 'Active'],
    ['Liam Chen', 'HR Manager', 'People', 'Active'],
    ['Sophie Nguyen', 'Frontend Engineer', 'Engineering', 'Active'],
    ['Noah Williams', 'Backend Engineer', 'Engineering', 'Active'],
    ['Emma Richardson', 'Finance Officer', 'Finance', 'Active'],
    ['Daniel Thompson', 'UX Researcher', 'Research', 'Active'],
    ['Mia Patel', 'Content Strategist', 'Marketing', 'Onboarding'],
    ['Jack Lawson', 'Payroll Specialist', 'Payroll', 'Active'],
    ['Chloe Martin', 'Operations Manager', 'Operations', 'Active'],
    ['Ethan Brooks', 'QA Engineer', 'Quality', 'Inactive']
  ].map(([name, role, dept, status]) => ({
    name, role, dept, status,
    email: name.split(' ')[0].toLowerCase() + '@cc.com'
  })));

  const noah = emps.find((employee) => employee.name === 'Noah Williams');
  await User.create({
    name: 'Noah Williams',
    email: 'noah@cc.com',
    password: await bcrypt.hash('employee123', 10),
    role: 'employee',
    employee: noah._id
  });

  const liam = emps.find((employee) => employee.name === 'Liam Chen');
  if (liam) {
    await User.create({
      name: 'Liam Chen (HR)',
      email: 'liam@cc.com',
      password: await bcrypt.hash('admin123', 10),
      role: 'admin',
      employee: liam._id
    });
  }

  const dateOffset = (offset) => {
    const date = new Date(`${todayStr()}T00:00:00.000Z`);
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
  };
  const startOfDay = (offset) => new Date(`${dateOffset(offset)}T00:00:00.000Z`);

  await Leave.create([
    { employee: emps[0]._id, type: 'Annual', days: 5, startDate: startOfDay(10) },
    { employee: emps[3]._id, type: 'Carer', days: 1, startDate: startOfDay(1) },
    { employee: emps[6]._id, type: 'Additional', days: 2, startDate: startOfDay(14) },
    { employee: emps[5]._id, type: 'Annual', days: 3, startDate: startOfDay(30) },
    { employee: emps[2]._id, type: 'Sick', days: 2, startDate: startOfDay(-3), state: 'Approved' }
  ]);

  const attendanceRows = [];
  const attendanceStatuses = ['Present', 'Present', 'Late', 'Present', 'Missing punch', 'Absent', 'Leave', 'Present', 'Late', 'Present'];
  for (let daysAgo = 6; daysAgo >= 0; daysAgo--) {
    for (const [index, employee] of emps.entries()) {
      const status = attendanceStatuses[(index + daysAgo) % attendanceStatuses.length];
      attendanceRows.push({
        employee: employee._id,
        date: dateOffset(-daysAgo),
        status,
        clockIn: ['Missing punch', 'Absent', 'Leave'].includes(status) ? '' : status === 'Late' ? '09:20' : '08:45',
        clockOut: daysAgo > 0 && ['Present', 'Late'].includes(status) ? '17:30' : '',
        clockInAt: ['Missing punch', 'Absent', 'Leave'].includes(status) ? null : new Date(`${dateOffset(-daysAgo)}T09:00:00.000Z`),
        clockOutAt: daysAgo > 0 && ['Present', 'Late'].includes(status) ? new Date(`${dateOffset(-daysAgo)}T17:30:00.000Z`) : null,
        hours: ['Missing punch', 'Absent', 'Leave'].includes(status) ? 0 : status === 'Late' ? 7.5 : 8
      });
    }
  }
  await Attendance.insertMany(attendanceRows);

  const jobs = await JobOpening.create([
    { title: 'Product Designer', dept: 'Design', location: 'Sydney', description: 'Design intuitive workforce experiences.' },
    { title: 'Frontend Engineer', dept: 'Engineering', location: 'Hybrid', description: 'Build accessible HR products with React.' },
    { title: 'People Operations Specialist', dept: 'People', location: 'Sydney', description: 'Support employee programs and operations.', status: 'On hold' }
  ]);
  await Candidate.create([
    { name: 'Taylor Reed', email: 'taylor.reed@example.com', job: jobs[0]._id, stage: 'Interview' },
    { name: 'Morgan Ellis', email: 'morgan.ellis@example.com', job: jobs[1]._id, stage: 'Screening' },
    { name: 'Casey Rivera', email: 'casey.rivera@example.com', job: jobs[0]._id, stage: 'Applied' }
  ]);

  const currentPeriod = todayStr().slice(0, 7);
  const salarySamples = [
    { employee: emps[0]._id, basePay: 7200, additions: 250, deductions: 350 },
    { employee: emps[1]._id, basePay: 6800, additions: 150, deductions: 300 },
    { employee: emps[2]._id, basePay: 6400, additions: 200, deductions: 280 },
    { employee: emps[3]._id, basePay: 5600, additions: 150, deductions: 240 },
    { employee: emps[4]._id, basePay: 5900, additions: 100, deductions: 250 }
  ];
  const payrollHistory = [];
  for (let monthsAgo = 5; monthsAgo >= 0; monthsAgo--) {
    const periodDate = new Date(`${currentPeriod}-01T00:00:00.000Z`);
    periodDate.setUTCMonth(periodDate.getUTCMonth() - monthsAgo);
    const period = periodDate.toISOString().slice(0, 7);
    salarySamples.forEach((sample, index) => payrollHistory.push({
      ...sample,
      basePay: sample.basePay + (5 - monthsAgo) * 35,
      period,
      status: monthsAgo === 0 && index === 1 ? 'Draft' : 'Paid'
    }));
  }
  await PayrollRecord.create(payrollHistory);

  await OrganizationSettings.create({
    key: 'organization',
    companyName: 'GoatLabs HR',
    location: 'Sydney',
    currency: 'AUD'
  });

  const adminUser = await User.findOne({ role: 'admin' });

  // Seed Projects (Admin assigned + Shared)
  const [projOverseas, projHrms, projMobile] = await Project.create([
    {
      name: 'Overseas Client Website',
      client: 'Overseas Global Ltd',
      description: 'E-commerce platform and client portal for international expansion.',
      status: 'Active',
      assignedEmployees: [noah._id, emps[2]._id, emps[0]._id],
      createdBy: adminUser?._id,
      createdByType: 'admin'
    },
    {
      name: 'HRMS Portal 2.0',
      client: 'Internal - GoatLabs',
      description: 'Core workforce management, daily task tracking, and time attendance.',
      status: 'Active',
      assignedEmployees: [noah._id, emps[2]._id],
      createdBy: adminUser?._id,
      createdByType: 'admin'
    },
    {
      name: 'Mobile App Redesign',
      client: 'GoatLabs Mobile',
      description: 'React Native companion app for clocking in and task submission.',
      status: 'On Hold',
      assignedEmployees: [emps[0]._id],
      createdBy: adminUser?._id,
      createdByType: 'admin'
    }
  ]);

  // Seed sample Daily Tasks & Work Logs for employees with project associations
  await WorkLog.create([
    {
      employee: noah._id,
      date: dateOffset(0),
      tasks: [
        {
          title: 'Refactored auth middleware for JWT token refresh',
          status: 'Completed',
          hours: 3.5,
          description: 'Added proper expiry validation and error handling.',
          project: projHrms._id,
          projectName: projHrms.name
        },
        {
          title: 'Database schema indexing for attendance logs',
          status: 'Completed',
          hours: 2,
          description: 'Optimized query speeds on date and employee fields.',
          project: projHrms._id,
          projectName: projHrms.name
        },
        {
          title: 'Payment gateway webhooks integration',
          status: 'In Progress',
          hours: 1.5,
          description: 'Setup Stripe and PayPal webhook listeners.',
          project: projOverseas._id,
          projectName: projOverseas.name
        }
      ],
      summary: 'Completed backend security improvements and optimized query performance.',
      nextDayPlan: 'Complete Stripe webhook testing on overseas site.',
      workingHours: 7,
      submitted: true,
      submittedAt: new Date(),
      reviewStatus: 'Pending',
      adminRemarks: ''
    },
    {
      employee: emps[2]._id, // Sophie Nguyen (Frontend Engineer)
      date: dateOffset(0),
      tasks: [
        {
          title: 'Built overseas product catalog showcase page',
          status: 'Completed',
          hours: 4,
          description: 'Responsive multi-currency product grid.',
          project: projOverseas._id,
          projectName: projOverseas.name
        },
        {
          title: 'Connected daily work log submission with Day Complete modal',
          status: 'Completed',
          hours: 3,
          description: 'Ensured employees enter tasks before finishing workday.',
          project: projHrms._id,
          projectName: projHrms.name
        }
      ],
      summary: 'Delivered overseas catalog page and updated modal.',
      nextDayPlan: 'Polish animations and responsive layout.',
      workingHours: 7,
      submitted: true,
      submittedAt: new Date(),
      reviewStatus: 'Approved',
      adminRemarks: 'Excellent work Sophie! Catalog looks stunning.',
      reviewedBy: adminUser?._id,
      reviewedAt: new Date()
    },
    {
      employee: emps[0]._id, // Avery Morgan (Senior Product Designer)
      date: dateOffset(0),
      tasks: [
        {
          title: 'Designed Figma wireframes for overseas checkout flow',
          status: 'Completed',
          hours: 4.5,
          description: 'Checkout screens for overseas clients.',
          project: projOverseas._id,
          projectName: projOverseas.name
        },
        {
          title: 'User testing session with operations team',
          status: 'In Progress',
          hours: 2.5,
          description: 'Gathered feedback on daily clock-out workflow.',
          project: projHrms._id,
          projectName: projHrms.name
        }
      ],
      summary: 'Delivered high-fidelity mockups for checkout and ran testing.',
      nextDayPlan: 'Finalize component library tokens.',
      workingHours: 7,
      submitted: true,
      submittedAt: new Date(),
      reviewStatus: 'Reviewed',
      adminRemarks: 'Great progress. Let’s align tomorrow morning.',
      reviewedBy: adminUser?._id,
      reviewedAt: new Date()
    },
    {
      employee: noah._id,
      date: dateOffset(-1),
      tasks: [
        {
          title: 'Setup REST endpoints for daily work log management',
          status: 'Completed',
          hours: 5,
          description: 'Created routes, controllers, and tracking.',
          project: projHrms._id,
          projectName: projHrms.name
        },
        {
          title: 'Overseas currency exchange rate worker job',
          status: 'Completed',
          hours: 3,
          description: 'Automated hourly rates synchronization.',
          project: projOverseas._id,
          projectName: projOverseas.name
        }
      ],
      summary: 'Built API foundation and scheduled background rates sync.',
      nextDayPlan: 'Refactor auth middleware and prepare indexing.',
      workingHours: 8,
      submitted: true,
      submittedAt: new Date(Date.now() - 86400000),
      reviewStatus: 'Approved',
      adminRemarks: 'Well documented API endpoints. Keep it up!',
      reviewedBy: adminUser?._id,
      reviewedAt: new Date(Date.now() - 80000000)
    }
  ]);

  console.log('Seeded HRMS sample data with Projects & Daily Tasks. Login: admin@cc.com / admin123');
} finally {
  await mongoose.disconnect();
}
