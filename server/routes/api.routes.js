import express from 'express';
import authRoutes from './auth.routes.js';
import employeesRoutes from './employees.routes.js';
import leavesRoutes from './leaves.routes.js';
import recruitmentRoutes from './recruitment.routes.js';
import analyticsRoutes from './analytics.routes.js';
import payrollRoutes from './payroll.routes.js';
import settingsRoutes from './settings.routes.js';
import attendanceRoutes from './attendance.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import holidaysRoutes from './holidays.routes.js';
import documentsRoutes from './documents.routes.js';
import tasksRoutes from './tasks.routes.js';
import projectsRoutes from './projects.routes.js';
import usersRoutes from './users.routes.js';

const router = express.Router();

router.use(
	authRoutes,
	employeesRoutes,
	leavesRoutes,
	recruitmentRoutes,
	analyticsRoutes,
	payrollRoutes,
	settingsRoutes,
	attendanceRoutes,
	dashboardRoutes,
	holidaysRoutes,
	documentsRoutes,
	tasksRoutes,
	projectsRoutes,
	usersRoutes
);

export default router;
