import { Users, UserCheck, CalendarClock, Activity } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, BarChart, Bar, Legend } from 'recharts';
import { Stat, Card, useFetch, COLORS } from '../ui.jsx';
import ClockCard from '../components/ClockCard.jsx';
import UpcomingHolidays from '../components/UpcomingHolidays.jsx';

export default function Dashboard({ role }) {
  const [s] = useFetch('/stats');
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  if (!s) return <>{role === 'employee' && <ClockCard />}<p>Loading…</p><UpcomingHolidays /></>;
  return (
    <>
      {role === 'employee' && <ClockCard />}
      <h1>{greeting}</h1>
      <p className="sub">Focus on the decisions that affect people and payroll today.</p>
      <div className="grid4">
        <Stat icon={Users} color="#2f80ed" label="Total employees" value={s.total} note={`${s.active} active`} />
        <Stat icon={Activity} color="#27ae60" label="Attendance today" value={s.attendanceToday + '%'} note="Live from clock-ins" />
        <Stat icon={CalendarClock} color="#f2994a" label="Leave awaiting decision" value={s.pending} note="Needs review" />
        <Stat icon={UserCheck} color="#9b51e0" label="Departments" value={s.byDept.length} note="Across the company" />
      </div>
      <div className="grid2">
        <Card title="Attendance trend, last 7 days">
          <ResponsiveContainer width="100%" height={250}>
            <AreaChart data={s.trend}>
              <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#2f80ed" stopOpacity={0.4} /><stop offset="95%" stopColor="#2f80ed" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e8eef5" />
              <XAxis dataKey="day" /><YAxis domain={[0, 100]} unit="%" /><Tooltip />
              <Area type="monotone" dataKey="rate" name="Attendance" stroke="#2f80ed" strokeWidth={3} fill="url(#g)" />
            </AreaChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Workforce status">
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie data={s.byStatus} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                {s.byStatus.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip /><Legend />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>
      <div className="grid2 even">
        <Card title="Headcount by department">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={s.byDept}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e8eef5" />
              <XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} /><Tooltip />
              <Bar dataKey="value" name="Employees" radius={[6, 6, 0, 0]}>
                {s.byDept.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
        <Card title="Leave days by type">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={s.leaveByType} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e8eef5" />
              <XAxis type="number" allowDecimals={false} /><YAxis type="category" dataKey="name" width={80} /><Tooltip />
              <Bar dataKey="value" name="Days" radius={[0, 6, 6, 0]}>
                {s.leaveByType.map((_, i) => <Cell key={i} fill={COLORS[(i + 2) % COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>
      </div>
      <UpcomingHolidays />
    </>
  );
}
