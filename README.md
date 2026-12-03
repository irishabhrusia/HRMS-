# GoatLabs HRMS (MERN)

MongoDB + Express + React (Vite) + Node. Light theme, colorful Lucide icons, Recharts graphs.

## Run
Needs Node 18+ and MongoDB (local, or a free MongoDB Atlas URI). Server date-based attendance and seed data use the `TIMEZONE` environment variable, defaulting to `Asia/Kolkata`.

```bash
# 1) backend
cd server
npm install
cp .env.example .env      # set MONGO_URI if not using local MongoDB
npm run seed              # sample data + login users + daily tasks
npm run dev               # http://localhost:5000

# 2) frontend (new terminal)
cd client
npm install
npm run dev               # http://localhost:5173
```

Login: `admin@cc.com` / `admin123` (Super Admin - CEO), `liam@cc.com` / `admin123` (Admin - HR / Operations), `manager@cc.com` / `manager123` (Manager), or `noah@cc.com` / `employee123` (Employee).

## Roles & User Management
- **Super Admin (CEO)**: Full authority. Manages User Roles (`/api/users`), appoints HR Admins, and oversees organization-wide settings.
- **Admin (HR / Operations)**: Full day-to-day employee operations (Attendance, Leaves, Daily Tasks review, Project tracking, Directory).
- **Manager**: Team supervision, reviews team projects and attendance.
- **Employee**: Individual staff portal (Clock-in, task logging before submission, leave applications).
- **Users Directory (`/users`)**: Visible to all company members for complete role clarity and transparency. Only the CEO can alter user roles or create new logins.

## Backend structure

The Express backend is organized into an application setup (`server/app.js`), a startup entry point (`server/index.js`), MongoDB connection (`server/config/db.js`), Mongoose models (`server/models/`), shared middleware (`server/middleware/`), API routing (`server/routes/`), and API controllers (`server/controllers/`). Existing `/api` endpoints keep their current paths and response formats.

## API
POST /api/auth/login, GET /api/stats, CRUD /api/employees, GET/POST /api/leaves, PATCH /api/leaves/:id, GET/POST /api/attendance, GET/POST/PATCH /api/tasks, CRUD /api/projects, CRUD /api/jobs, CRUD /api/candidates, GET /api/analytics, CRUD /api/payroll, GET/PUT /api/settings

### Projects & Work Tracking

Employees and admins can create and assign projects (`CRUD /api/projects`, `GET /api/projects/:id/tasks`). Tasks logged in the daily work log are tagged with projects.
- `GET /api/projects`: Lists projects with aggregate analytics (total hours, distinct working days, tasks completed, contributor count).
- `GET /api/projects/:id/tasks`: Detailed date-wise breakdown of all tasks completed on a specific project across all team members.
- `POST /api/projects`: Create or self-register a project with optional client, description, and team assignments.
- `PATCH /api/projects/:id`: Update project details or status (`Active`, `Completed`, `On Hold`).

### Daily Tasks & Work Log Review

Employees can log their daily ToDo tasks, specify what they worked on ("Aaj kya kiya"), their working hours, and their plan for tomorrow ("Aage kya karunga"). Before marking the day complete, employees add their tasks so the admin knows what everyone worked on.

- `GET /api/tasks`: For employees, lists personal task logs. For admins/managers, lists all employees' task logs for a date (`?date=YYYY-MM-DD`), with optional `?overview=true` to view every employee's attendance and task submission status.
- `GET /api/tasks/me/today`: Returns today's task log and attendance record for the logged-in employee.
- `POST /api/tasks`: Create or update daily tasks (draft or submitted).
- `POST /api/tasks/submit-day-complete`: Clocks out the employee in Attendance and submits their daily work log in an atomic flow.
- `PATCH /api/tasks/:id/review`: Admin/Manager reviews an employee's work log (`Reviewed`, `Approved`, `Needs Changes`) and provides written remarks/feedback.

### Recruitment

Authenticated users can view job openings (`GET /api/jobs`); candidate records and email addresses are visible to admins and managers only (`GET /api/candidates`). Admins and managers can manage both resources. Job openings use `title`, `dept`, `location`, optional `description`, and `status` (`Open`, `On hold`, `Closed`). Candidates use `name`, `email`, `job` (job ID), and `stage` (`Applied`, `Screening`, `Interview`, `Offer`, `Hired`, `Rejected`). A job with candidates cannot be deleted until those candidates are moved or removed.

### Analytics

`GET /api/analytics?period=2026-10` returns employee headcount, department and status totals, leave requests starting in the selected month, daily attendance rates, and candidates added during the month. The Analytics screen can export this report as CSV.

### Payroll

Admins can view all payroll records and manage salary records (`GET/POST /api/payroll`, `PUT/DELETE /api/payroll/:id`). Employees can view only payroll records linked to their own profile with `GET /api/payroll`. The admin Payroll page groups salary history by employee and includes a monthly net-pay chart; employees use My salary to view their history. Records contain `employee`, `period` (`YYYY-MM`), `basePay`, `additions`, `deductions`, and `status` (`Draft` or `Paid`). Net pay is calculated as base pay + additions − deductions. Amounts are entered manually; the app does not estimate taxes or statutory deductions. Records are unique per employee and pay period; deleting an employee also removes their payroll records. Seed data includes six months of sample salary history.

### Settings

Authenticated users can view/update their own profile and change their password with `GET/PUT /api/settings/profile` and `PUT /api/settings/password`. Organization settings (`GET/PUT /api/settings`) are visible to signed-in users and editable by admins; supported currencies are AUD, INR, USD, GBP, and EUR.

### Create an attendance record

`POST /api/attendance` (admin only) requires a bearer token from `/api/auth/login`.

```json
{
  "employee": "EMPLOYEE_ID",
  "date": "2026-10-23",
  "clockIn": "09:05",
  "status": "Late",
  "hours": 7.5
}
```

`clockIn` uses `HH:mm`, `status` is `On time`, `Late`, or `Missing punch`, and `hours` must be between 0 and 24. Returns `201 Created` with the saved record and the employee's name and department. Invalid input returns `400`, a missing employee returns `404`, and a duplicate record for the same employee and date returns `409`. Missing/invalid authentication returns `401`; non-admin users receive `403`.

## Next steps
Add automated test coverage. Payroll currently uses manually entered amounts and does not calculate country-specific tax or statutory deductions.
