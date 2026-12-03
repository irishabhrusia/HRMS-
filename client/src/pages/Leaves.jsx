import { useState } from 'react';
import { Plus, Check, X, Hourglass, CheckCircle2, XCircle, CalendarDays } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend } from 'recharts';
import { api } from '../api.js';
import { Stat, Card, Pill, Modal, useFetch, COLORS } from '../ui.jsx';

export default function Leaves({ role }) {
  const [list, reload] = useFetch('/leaves');
  const [emps] = useFetch('/employees');
  const [form, setForm] = useState(null);
  const [err, setErr] = useState('');
  const canDecide = ['superadmin', 'admin', 'manager'].includes(role);
  if (!list || !emps) return <p>Loading…</p>;
   const n = (s) => list.filter((l) => l.state === s).length;
  const columnCount = canDecide ? 5 : 4;
  const byType = Object.entries(list.reduce((m, l) => ({ ...m, [l.type]: (m[l.type] || 0) + l.days }), {})).map(([name, value]) => ({ name, value }));
  const decide = async (id, state) => { await api('/leaves/' + id, { method: 'PATCH', body: { state } }); reload(); };
  const save = async () => {
    if ((role !== 'employee' && !form.employee) || !form.startDate || form.days < 1) return setErr('Choose an employee, a start date and at least 1 day.');
    try { await api('/leaves', { method: 'POST', body: form }); setForm(null); setErr(''); reload(); } catch (e) { setErr(e.message); }
  };

  return (
    <>
      <div className="row">
        <div><h1>Leave management</h1><p className="sub">Manage approvals, capacity and leave cost from one workspace.</p></div>
        <button className="btn p" onClick={() => { setErr(''); setForm({ employee: emps[0]?._id || '', type: 'Annual', days: 1, startDate: '' }); }}><Plus size={16} /> Create request</button>
      </div>
      <div className="grid4">
        <Stat icon={Hourglass} color="#f2994a" label="Awaiting decision" value={n('Pending')} />
        <Stat icon={CheckCircle2} color="#27ae60" label="Approved" value={n('Approved')} />
        <Stat icon={XCircle} color="#eb5757" label="Rejected" value={n('Rejected')} />
        <Stat icon={CalendarDays} color="#2f80ed" label="Total days requested" value={list.reduce((a, l) => a + l.days, 0)} />
      </div>
      <div className="grid2">
        <Card title="Requests and approvals">
          <div className="tw"><table>
            <thead><tr><th>Employee</th><th>Request</th><th>Starts</th><th>Status</th>{canDecide && <th>Decision</th>}</tr></thead>
            <tbody>
              {list.length === 0 && <tr><td colSpan={columnCount}>{role === 'employee' ? 'You have no leave requests yet. Create your first one.' : 'No leave requests yet. Create the first one.'}</td></tr>}
              {list.map((l) => (
                <tr key={l._id}>
                  <td>{l.employee?.name || 'Removed employee'}</td>
                  <td>{l.type} · {l.days} {l.days > 1 ? 'days' : 'day'}</td>
                  <td>{new Date(l.startDate).toLocaleDateString()}</td>
                  <td><Pill s={l.state} /></td>
                  {canDecide && <td className="act">{l.state === 'Pending' && <>
                    <button className="icon-btn" onClick={() => decide(l._id, 'Approved')} aria-label="Approve"><Check size={18} color="#27ae60" /></button>
                    <button className="icon-btn" onClick={() => decide(l._id, 'Rejected')} aria-label="Reject"><X size={18} color="#eb5757" /></button></>}</td>}
                </tr>
              ))}
            </tbody>
          </table></div>
        </Card>
        <Card title="Leave days by type">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={byType} dataKey="value" nameKey="name" outerRadius={85} label>{byType.map((_, i) => <Cell key={i} fill={COLORS[(i + 2) % 7]} />)}</Pie>
              <Tooltip /><Legend />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>
      {form && (
        <Modal title="Create leave request" onClose={() => setForm(null)}>
          {role !== 'employee' && <><label>Employee</label><select value={form.employee} onChange={(e) => setForm({ ...form, employee: e.target.value })}>{emps.map((e) => <option key={e._id} value={e._id}>{e.name}</option>)}</select></>}
          <label>Leave type</label><select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>{['Annual', 'Carer', 'Sick', 'Additional'].map((t) => <option key={t}>{t}</option>)}</select>
          <label>Days</label><input type="number" min="1" value={form.days} onChange={(e) => setForm({ ...form, days: +e.target.value })} />
          <label>Start date</label><input type="date" value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          {err && <div className="err">{err}</div>}
          <div className="modal-f"><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn p" onClick={save}>Create request</button></div>
        </Modal>
      )}
    </>
  );
}
