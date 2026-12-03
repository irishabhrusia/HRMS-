import { useState } from 'react';
import { Search, Plus, Pencil, Trash2, Users, UserCheck, Plane, UserPlus, KeyRound } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell } from 'recharts';
import { api } from '../api.js';
import { confirmModal } from '../confirm.jsx';
import { Stat, Card, Pill, Modal, useFetch, COLORS } from '../ui.jsx';

const DEPTS = ['Executive', 'People', 'Engineering', 'Design', 'Finance', 'Research', 'Marketing', 'Payroll', 'Operations', 'Quality', 'Sales'];
const EMPTY = { name: '', role: '', email: '', dept: 'Design', status: 'Active', employeeCode: '', designation: '', location: '', joiningDate: '', employmentType: '', phone: '', monthlySalary: '', reportingManager: '', password: '' };

function AdminEmployees({ role }) {
  const [list, reload] = useFetch('/employees');
  const [leaves] = useFetch('/leaves');
  const [settings] = useFetch('/settings');
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('All');
  const [form, setForm] = useState(null);
  const [err, setErr] = useState('');
  const canEdit = ['superadmin', 'admin'].includes(role);
  if (!list || !leaves) return <p>Loading…</p>;

  const today = new Date().toLocaleDateString('en-CA');
  const leaveStatus = (employee) => {
    const employeeLeaves = leaves.filter((leave) => leave.employee?._id === employee._id);
    if (employeeLeaves.some((leave) => leave.state === 'Pending')) return 'Pending approval';
    const currentlyOnApprovedLeave = employeeLeaves.some((leave) => {
      if (leave.state !== 'Approved') return false;
      const start = new Date(leave.startDate).toISOString().slice(0, 10);
      const end = new Date(`${start}T00:00:00.000Z`);
      end.setUTCDate(end.getUTCDate() + leave.days - 1);
      return start <= today && end.toISOString().slice(0, 10) >= today;
    });
    return currentlyOnApprovedLeave ? 'On leave' : employee.status;
  };
  const shown = list.filter((e) => (status === 'All' || leaveStatus(e) === status) && (e.name + e.role + e.email + e.dept).toLowerCase().includes(q.toLowerCase()));
  const count = (s) => list.filter((employee) => leaveStatus(employee) === s).length;
  const byDept = Object.entries(list.reduce((m, e) => ({ ...m, [e.dept]: (m[e.dept] || 0) + 1 }), {})).map(([name, value]) => ({ name, value }));

  const save = async () => {
    if (!form.name.trim() || !form.role.trim()) return setErr('Enter the full name and role to save.');
    if (!/^\S+@\S+\.\S+$/.test(form.email)) return setErr('Enter a valid email address, like name@mail.com.');
    if (form.password && form.password.length < 8) return setErr('Password must be at least 8 characters');
    if (form.loginPending && !form.password) return setErr('Password must be at least 8 characters');
    try {
      const { password, loginPending, ...employeeForm } = form;
      const body = {
        ...employeeForm,
        employeeCode: form.employeeCode || '',
        designation: form.designation || '',
        location: form.location || '',
        joiningDate: form.joiningDate || '',
        employmentType: form.employmentType || '',
        phone: form.phone || '',
        monthlySalary: form.monthlySalary == null || form.monthlySalary === '' ? '' : form.monthlySalary,
        reportingManager: form.reportingManager || ''
      };
      const employee = form._id
        ? await api('/employees/' + form._id, { method: 'PUT', body })
        : await api('/employees', { method: 'POST', body });
      if (password) {
        try {
          await api('/employees/' + employee._id + '/login', { method: 'POST', body: { password } });
        } catch (e) {
          if (!form._id) setForm({ ...form, _id: employee._id, loginPending: true });
          setErr(e.message);
          reload();
          return;
        }
      }
      setForm(null); setErr(''); reload();
    } catch (e) { setErr(e.message); }
  };
  const remove = async (e) => {
    const ok = await confirmModal({
      title: 'Delete Employee?',
      message: 'Delete ' + e.name + '? Their leave requests, attendance, payroll records, and login will be removed.'
    });
    if (!ok) return;
    await api('/employees/' + e._id, { method: 'DELETE' });
    reload();
  };
  const createLogin = async (e) => {
    const password = window.prompt('Set a password for ' + e.name + ' (at least 8 characters):');
    if (password === null) return;
    try {
      await api('/employees/' + e._id + '/login', { method: 'POST', body: { password } });
      alert('Login created for ' + e.email);
    } catch (error) {
      alert(error.message);
    }
  };

  return (
    <>
      <div className="row">
        <div><h1>Employees</h1><p className="sub">Manage records, onboarding, leave and compliance in one place.</p></div>
        {canEdit && <button className="btn p" onClick={() => { setErr(''); setForm(EMPTY); }}><Plus size={16} /> Add employee</button>}
      </div>
      <div className="grid4">
        <Stat icon={Users} color="#2f80ed" label="All employees" value={list.length} />
        <Stat icon={UserCheck} color="#27ae60" label="Active" value={count('Active')} />
        <Stat icon={Plane} color="#f2994a" label="On leave" value={count('On leave')} />
        <Stat icon={UserPlus} color="#9b51e0" label="Onboarding" value={count('Onboarding')} />
      </div>
      <Card title="Employees by department">
        <ResponsiveContainer width="100%" height={170}>
          <BarChart data={byDept}>
            <XAxis dataKey="name" fontSize={12} /><YAxis allowDecimals={false} width={28} /><Tooltip />
            <Bar dataKey="value" name="Employees" radius={[6, 6, 0, 0]}>{byDept.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Bar>
          </BarChart>
        </ResponsiveContainer>
      </Card>
      <div style={{ height: 12 }} />
      <Card title={`All employees (${shown.length})`} right={
        <div className="tools">
          <div className="search"><Search size={16} color="#2f80ed" /><input placeholder="Search employees" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>{['All', 'Active', 'Pending approval', 'On leave', 'Onboarding', 'Inactive'].map((s) => <option key={s}>{s}</option>)}</select>
        </div>}>
        <div className="tw"><table>
          <thead><tr><th>Employee</th><th>Status</th><th>Role</th>{canEdit && <th>Monthly salary</th>}<th>Contact</th><th>Phone</th><th>Department</th>{canEdit && <th></th>}</tr></thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={canEdit ? 8 : 6}>No employees match. Clear the search or add a new employee.</td></tr>}
            {shown.map((e, i) => (
              <tr key={e._id}>
                <td>
                  <span className="av" style={{ background: COLORS[i % 7] + '22', color: COLORS[i % 7] }}>{e.name.split(' ').map((w) => w[0]).slice(0, 2).join('')}</span>
                  {e.name}
                  {e.employeeCode && <small style={{ display: 'block', color: '#6b7b8a', marginLeft: 42 }}>{e.employeeCode}</small>}
                  {e.reportingManager ? (
                    <small style={{ display: 'block', color: '#0284c7', marginLeft: 42, fontWeight: 500 }}>
                      ↳ Reports to: {list.find(m => m._id === e.reportingManager)?.name || 'Manager'}
                    </small>
                  ) : (
                    <small style={{ display: 'block', color: '#94a3b8', marginLeft: 42, fontStyle: 'italic' }}>
                      ↳ No manager (Top level)
                    </small>
                  )}
                </td>
                <td><Pill s={leaveStatus(e)} /></td><td>{e.role}</td>{canEdit && <td>{e.monthlySalary == null ? '–' : `${e.monthlySalary} ${settings?.currency || 'AUD'}`}</td>}<td>{e.email}</td><td>{e.phone || '–'}</td><td><span className="pill info">{e.dept}</span></td>
                {canEdit && <td className="act">
                  <button className="icon-btn" onClick={() => createLogin(e)} aria-label="Create login"><KeyRound size={16} color="#14b8a6" /></button>
                  <button className="icon-btn" onClick={() => { setErr(''); setForm({ ...EMPTY, ...e, joiningDate: e.joiningDate?.slice(0, 10) || '', reportingManager: e.reportingManager || '' }); }} aria-label="Edit"><Pencil size={16} color="#2f80ed" /></button>
                  <button className="icon-btn" onClick={() => remove(e)} aria-label="Delete"><Trash2 size={16} color="#eb5757" /></button>
                </td>}
              </tr>
            ))}
          </tbody>
        </table></div>
      </Card>
      {form && (
        <Modal title={form._id ? 'Edit employee' : 'Add employee'} onClose={() => setForm(null)}>
          <label>Full name</label><input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Olivia Chen" />
          <label>Role</label><input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="e.g. Frontend Engineer" />
          <label>Email address</label><input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="name@mail.com" />
          <label>Department</label><select value={form.dept} onChange={(e) => setForm({ ...form, dept: e.target.value })}>{DEPTS.map((d) => <option key={d}>{d}</option>)}</select>
          <label>Status</label><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>{['Active', 'On leave', 'Onboarding', 'Inactive'].map((s) => <option key={s}>{s}</option>)}</select>
          <label>Employee code</label><input value={form.employeeCode || ''} onChange={(e) => setForm({ ...form, employeeCode: e.target.value })} />
          <label>Designation</label><input value={form.designation || ''} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
          <label>Work location</label><input value={form.location || ''} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          <label>Joining date</label><input type="date" value={form.joiningDate || ''} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} />
          <label>Employment type</label><select value={form.employmentType || ''} onChange={(e) => setForm({ ...form, employmentType: e.target.value })}><option value="">Select employment type</option>{['Full-time', 'Part-time', 'Contract', 'Intern'].map((type) => <option key={type}>{type}</option>)}</select>
          <label>Reporting manager</label>
          <select value={form.reportingManager || ''} onChange={(e) => setForm({ ...form, reportingManager: e.target.value })}>
            <option value="">No manager (CEO / Top level)</option>
            {list.filter((employee) => employee._id !== form._id).map((employee) => (
              <option key={employee._id} value={employee._id}>
                {employee.name} — {employee.role} ({employee.dept})
              </option>
            ))}
          </select>
          <label>Phone number</label><input type="text" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <label>Monthly salary ({settings?.currency || 'AUD'})</label><input type="number" min="0" step="0.01" value={form.monthlySalary ?? ''} onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })} />
          <small>Used by the payroll calculator. Only admins can see this.</small>
          {(!form._id || form.loginPending) && <><label>Password for employee login</label><input type="password" autoComplete="new-password" value={form.password || ''} onChange={(e) => setForm({ ...form, password: e.target.value })} /><small>Optional. Use at least 8 characters; leave blank to create a login later.</small></>}
          {err && <div className="err">{err}</div>}
          <div className="modal-f"><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn p" onClick={save}>Save employee</button></div>
        </Modal>
      )}
    </>
  );
}

function EmployeeDirectory() {
  const [employees] = useFetch('/directory');
  const [q, setQ] = useState('');
  const [department, setDepartment] = useState('All departments');
  const [status, setStatus] = useState('All');
  if (!employees) return <p>Loading…</p>;

  const departments = [...new Set(employees.map((employee) => employee.dept).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const shown = employees.filter((employee) =>
    (department === 'All departments' || employee.dept === department) &&
    (status === 'All' || employee.status === status) &&
    [employee.name, employee.role, employee.email, employee.phone, employee.dept].join(' ').toLowerCase().includes(q.toLowerCase())
  );

  return (
    <>
      <div className="row"><div><h1>Employee directory</h1><p className="sub">Find your colleagues.</p></div></div>
      <Card title={`Colleagues (${shown.length})`} right={
        <div className="tools">
          <div className="search"><Search size={16} color="#2f80ed" /><input placeholder="Search colleagues" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          <select value={department} onChange={(e) => setDepartment(e.target.value)}><option>All departments</option>{departments.map((dept) => <option key={dept}>{dept}</option>)}</select>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>{['All', 'Active', 'On leave', 'Onboarding', 'Inactive'].map((value) => <option key={value}>{value}</option>)}</select>
        </div>}>
        <div className="tw" style={{ overflowX: 'auto' }}><table style={{ minWidth: 760 }}>
          <thead><tr><th>Employee</th><th>Role</th><th>Contact</th><th>Phone</th><th>Department</th><th>Status</th></tr></thead>
          <tbody>
            {shown.length === 0 && <tr><td colSpan={6}>No colleagues match your search.</td></tr>}
            {shown.map((employee, index) => (
              <tr key={employee._id}>
                <td><span className="av" style={{ background: COLORS[index % 7] + '22', color: COLORS[index % 7] }}>{employee.name.split(' ').map((word) => word[0]).slice(0, 2).join('')}</span>{employee.name}</td>
                <td>{employee.role}</td><td>{employee.email}</td><td>{employee.phone || '–'}</td><td><span className="pill info">{employee.dept}</span></td><td><Pill s={employee.status} /></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </Card>
    </>
  );
}

export default function Employees({ role }) {
  return role === 'employee' ? <EmployeeDirectory /> : <AdminEmployees role={role} />;
}
