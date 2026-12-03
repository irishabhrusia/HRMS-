import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CircleMinus, Flag, Pencil, Trash2, UserCheck } from 'lucide-react';
import { api } from '../api.js';
import { Pill, Modal, COLORS, Stat, Card, formatHours } from '../ui.jsx';
import ClockCard from '../components/ClockCard.jsx';

const localDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};
const EMPTY_ATTENDANCE = { status: 'Present', clockIn: '09:00', hours: 8 };
const STATUS_OPTIONS = ['Present', 'Absent', 'Late', 'Leave', 'Missing punch'];

export default function Attendance({ role }) {
  const navigate = useNavigate();
  const [date, setDate] = useState(localDate);
  const [rows, setRows] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loading, setLoading] = useState(true);
  const [myRows, setMyRows] = useState([]);
  const [myLoading, setMyLoading] = useState(true);
  const [myError, setMyError] = useState('');
  const canManage = ['superadmin', 'admin'].includes(role);

  const reload = async (selectedDate = date) => {
    const [attendanceRows, employeeRows] = await Promise.all([
      api(`/attendance?date=${encodeURIComponent(selectedDate)}`),
      api('/employees')
    ]);
    setRows(attendanceRows);
    setEmployees(employeeRows);
    setLoadError('');
  };

  useEffect(() => {
    if (role === 'employee') return undefined;
    let active = true;
    setLoading(true);
    setLoadError('');
    Promise.all([
      api(`/attendance?date=${encodeURIComponent(date)}`),
      api('/employees')
    ]).then(([attendanceRows, employeeRows]) => {
      if (!active) return;
      setRows(attendanceRows);
      setEmployees(employeeRows);
    }).catch((err) => {
      if (active) {
        setRows([]);
        setEmployees([]);
        setLoadError(err.message);
      }
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [date, role]);

  useEffect(() => {
    if (role !== 'employee') return undefined;
    let active = true;
    api('/attendance/me').then((records) => {
      if (active) setMyRows(records);
    }).catch((err) => {
      if (active) setMyError(err.message);
    }).finally(() => {
      if (active) setMyLoading(false);
    });
    return () => { active = false; };
  }, [role]);

  useEffect(() => {
    if (role === 'employee') return undefined;
    const interval = setInterval(() => {
      api(`/attendance?date=${encodeURIComponent(date)}`).then(setRows).catch(() => { });
    }, 30000);
    return () => clearInterval(interval);
  }, [date, role]);

  const attendanceFor = (employeeId) => rows.find((row) => row.employee?._id === employeeId);

  const save = async () => {
    try {
      const editing = Boolean(form._id);
      await api(editing ? `/attendance/${form._id}` : '/attendance', {
        method: editing ? 'PATCH' : 'POST',
        body: { employee: form.employee, date, status: form.status, clockIn: form.clockIn, hours: form.hours }
      });
      setForm(null);
      setError('');
      await reload();
    } catch (err) {
      setError(err.message);
    }
  };
  const remove = async (record) => {
    setActionError('');
    try {
      await api(`/attendance/${record._id}`, { method: 'DELETE' });
      await reload();
    } catch (err) {
      setActionError(err.message);
    }
  };
  const openForm = (employee, record) => {
    setError('');
    setForm({
      ...(record || EMPTY_ATTENDANCE),
      employee: employee._id,
      _id: record?._id
    });
  };

  if (role === 'employee') return (
    <>
      <ClockCard />
      {myError && <div className="err">{myError}</div>}
      {myLoading ? <p>Loading attendance…</p> : (
        <Card title="My last 30 days">
          <div className="tw"><table>
            <thead><tr><th>Date</th><th>Present at</th><th>Day complete at</th><th>Hours</th><th>Status</th></tr></thead>
            <tbody>
              {myRows.length === 0 ? <tr><td colSpan={5}>No attendance records yet.</td></tr> : myRows.map((record) => (
                <tr key={record._id}>
                  <td>{record.date}</td><td>{record.clockIn || '–'}</td><td>{record.clockOut || '–'}</td>
                  <td>{record.hours ? formatHours(record.hours) : '–'}</td><td><Pill s={record.status} /></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </Card>
      )}
    </>
  );

  const presentCount = rows.filter((record) => ['Present', 'On time', 'Late'].includes(record.status)).length;
  const completedCount = rows.filter((record) => record.clockOut).length;
  const notMarkedCount = Math.max(0, employees.length - rows.length);

  return (
    <>
      <div className="row">
        <div className="tools">
          <label htmlFor="attendance-date">Attendance date</label>
          <input id="attendance-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </div>
      </div>
      {loadError && <div className="err">{loadError} <button className="btn" onClick={() => {
        setLoading(true);
        setLoadError('');
        reload().catch((err) => setLoadError(err.message)).finally(() => setLoading(false));
      }}>Try again</button></div>}
      {loading ? <p>Loading attendance…</p> : loadError ? null : (
        <>
          {actionError && <div className="err" role="alert">{actionError}</div>}
          <div className="grid4">
            <Stat icon={UserCheck} color="#27ae60" label="Present" value={presentCount} />
            <Stat icon={Flag} color="#f2994a" label="Day complete" value={completedCount} />
            <Stat icon={CircleMinus} color="#eb5757" label="Not marked" value={notMarkedCount} />
          </div>
          <div className="card">
            <h3 style={{ marginBottom: 12 }}>Attendance records · {date}</h3>
            <div className="tw"><table>
              <thead><tr><th>Employee</th><th>Department</th><th>Clock in</th><th>Clock out</th><th>Status</th><th>Hours</th>{canManage && <th>Action</th>}</tr></thead>
              <tbody>
                {employees.length === 0 && <tr><td colSpan={canManage ? 7 : 6}>No employees found.</td></tr>}
                {employees.map((employee, index) => {
                  const record = attendanceFor(employee._id);
                  return (
                    <tr key={employee._id}>
                      <td><span className="av" style={{ background: COLORS[index % COLORS.length] + '22', color: COLORS[index % COLORS.length] }}>{employee.name.split(' ').map((word) => word[0]).slice(0, 2).join('')}</span>{employee.name}</td>
                      <td>{employee.dept}</td>
                      <td>{record?.clockIn || '–'}</td>
                      <td>{record?.clockOut ? <>{record.clockOut} <Pill s="Completed" /></> : '–'}</td>
                      <td>{record ? <Pill s={record.status} /> : <Pill s="Not marked" />}</td>
                      <td>{record?.hours ? formatHours(record.hours) : '–'}</td>
                      {canManage && <td className="act">
                        <button className="btn" onClick={() => openForm(employee, record)}><Pencil size={15} />{record ? 'Edit' : 'Mark attendance'}</button>
                        {record && <button className="icon-btn" title="Delete attendance" aria-label="Delete attendance" onClick={() => remove(record)}><Trash2 size={16} color="#eb5757" /></button>}
                      </td>}
                    </tr>
                  );
                })}
              </tbody>
            </table></div>
          </div>
        </>
      )}
      {form && <Modal title={form._id ? 'Update attendance' : 'Mark attendance'} onClose={() => setForm(null)}>
        <label>Employee</label><input value={employees.find((employee) => employee._id === form.employee)?.name || ''} disabled />
        <label>Date</label><input type="date" value={date} disabled />
        <label>Status</label>
        <select value={form.status} onChange={(event) => {
          const status = event.target.value;
          const noWorkLogged = ['Absent', 'Leave', 'Missing punch'].includes(status);
          setForm({
            ...form,
            status,
            clockIn: noWorkLogged ? '' : (form.clockIn || '09:00'),
            hours: noWorkLogged ? 0 : (form.hours || 8)
          });
        }}>
          {STATUS_OPTIONS.map((status) => <option key={status}>{status}</option>)}
        </select>
        <label>Clock-in time</label><input type="time" value={form.clockIn} disabled={['Absent', 'Leave', 'Missing punch'].includes(form.status)} onChange={(event) => setForm({ ...form, clockIn: event.target.value })} />
        <label>Hours worked</label><input type="number" min="0" max="24" step="0.5" value={form.hours} disabled={['Absent', 'Leave', 'Missing punch'].includes(form.status)} onChange={(event) => setForm({ ...form, hours: Number(event.target.value) })} />
        {error && <div className="err">{error}</div>}
        <div className="modal-f">
          <button className="btn" onClick={() => setForm(null)}>Cancel</button>
          <button className="btn p" onClick={save}>{form._id ? 'Save attendance' : 'Mark attendance'}</button>
        </div>
      </Modal>}
    </>
  );
}
