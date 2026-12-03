import { useEffect, useState } from 'react';
import { Download, Users } from 'lucide-react';
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { api } from '../api.js';
import { Card, COLORS, Stat } from '../ui.jsx';

const currentPeriod = () => new Date().toISOString().slice(0, 7);
const csvCell = (value) => {
  const text = String(value ?? '');
  const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replaceAll('"', '""')}"`;
};

export default function Analytics() {
  const [period, setPeriod] = useState(currentPeriod);
  const [report, setReport] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setReport(null);
    setError('');
    api(`/analytics?period=${encodeURIComponent(period)}`).then((data) => {
      if (active) setReport(data);
    }).catch((err) => {
      if (active) setError(err.message);
    });
    return () => { active = false; };
  }, [period]);

  const download = () => {
    if (!report) return;
    const lines = [
      ['Report', 'Value'],
      ['Period', report.period],
      ['Total employees', report.totalEmployees],
      ['Active employees', report.activeEmployees],
      ['', ''],
      ['Department', 'Employees'],
      ...report.byDept.map((row) => [row.name, row.value]),
      ['', ''],
      ['Leave state', 'Requests'],
      ...report.leaveByState.map((row) => [row.name, row.value]),
      ['', ''],
      ['Date', 'Attendance rate (%)'],
      ...report.attendanceTrend.map((row) => [`${report.period}-${row.day}`, row.rate]),
      ['', ''],
      ['Candidate stage', 'Candidates'],
      ...report.candidateStages.map((row) => [row.name, row.value])
    ];
    const blob = new Blob([lines.map((row) => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hrms-report-${report.period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="row">
        <div><h1>Analytics &amp; Reporting</h1><p className="sub">Explore workforce, attendance, leave and hiring trends.</p></div>
        <div className="tools">
          <input aria-label="Report month" type="month" value={period} onChange={(event) => setPeriod(event.target.value)} />
          <button className="btn p" disabled={!report} onClick={download}><Download size={16} /> Export CSV</button>
        </div>
      </div>
      {error && <div className="err">{error}</div>}
      {!report ? <p>Loading report…</p> : <>
        <div className="grid4">
          <Stat icon={Users} color="#2f80ed" label="Total employees" value={report.totalEmployees} />
          <Stat icon={Users} color="#27ae60" label="Active employees" value={report.activeEmployees} />
          <Stat icon={Users} color="#f2994a" label="Leave requests this month" value={report.leaveByState.reduce((total, row) => total + row.value, 0)} />
          <Stat icon={Users} color="#9b51e0" label="Candidates in pipeline" value={report.candidateStages.reduce((total, row) => total + row.value, 0)} />
        </div>
        <div className="grid2 even">
          <Card title="Attendance rate by day">
            {report.attendanceTrend.length === 0 ? <p className="sub">No attendance data for this month.</p> :
              <ResponsiveContainer width="100%" height={250}>
                <LineChart data={report.attendanceTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8eef5" />
                  <XAxis dataKey="day" /><YAxis domain={[0, 100]} unit="%" /><Tooltip />
                  <Line type="monotone" dataKey="rate" name="Attendance" stroke="#2f80ed" strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>}
          </Card>
          <Card title="Employees by department">
            {report.byDept.length === 0 ? <p className="sub">No employee data yet.</p> :
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={report.byDept}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8eef5" />
                  <XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} /><Tooltip />
                  <Bar dataKey="value" name="Employees" radius={[6, 6, 0, 0]}>
                    {report.byDept.map((row, index) => <Cell key={row.name} fill={COLORS[index % COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>}
          </Card>
          <Card title="Leave requests by status">
            {report.leaveByState.length === 0 ? <p className="sub">No leave requests starting this month.</p> :
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={report.leaveByState} dataKey="value" nameKey="name" outerRadius={85} label>
                    {report.leaveByState.map((row, index) => <Cell key={row.name} fill={COLORS[index % COLORS.length]} />)}
                  </Pie>
                  <Tooltip /><Legend />
                </PieChart>
              </ResponsiveContainer>}
          </Card>
          <Card title="Candidates by hiring stage">
            {report.candidateStages.length === 0 ? <p className="sub">No candidates in the pipeline yet.</p> :
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={report.candidateStages}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e8eef5" />
                  <XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} /><Tooltip />
                  <Bar dataKey="value" name="Candidates" fill="#9b51e0" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>}
          </Card>
        </div>
      </>}
    </>
  );
}
