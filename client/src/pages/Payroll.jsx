import { useEffect, useState } from 'react';
import { ArrowLeft, Check, Pencil, Plus, ReceiptText, Trash2, Wallet } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { api } from '../api.js';
import { confirmModal } from '../confirm.jsx';
import { Card, Modal, Pill, Stat } from '../ui.jsx';
import PayslipModal from '../components/PayslipModal.jsx';

const currentPeriod = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};
const emptyRecord = (period, employee = '') => ({
  employee, period, basePay: 0, additions: 0, deductions: 0, status: 'Draft'
});

export default function Payroll({ role }) {
  const [records, setRecords] = useState(null);
  const [employees, setEmployees] = useState([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [currency, setCurrency] = useState('AUD');
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [payslipRecordId, setPayslipRecordId] = useState(null);
  const canManage = ['superadmin', 'admin'].includes(role);

  const reload = async () => {
    setRecords(await api('/payroll'));
    setLoadError('');
  };

  useEffect(() => {
    let active = true;
    Promise.all([api('/payroll'), api('/employees'), api('/settings')])
      .then(([payrollRows, employeeRows, settings]) => {
        if (!active) return;
        setRecords(payrollRows);
        setEmployees(employeeRows);
        setCurrency(settings.currency);
      }).catch((err) => {
        if (active) {
          setRecords([]);
          setLoadError(err.message);
        }
      });
    return () => { active = false; };
  }, []);

  const money = (amount) => new Intl.NumberFormat(undefined, {
    style: 'currency', currency, maximumFractionDigits: 2
  }).format(amount || 0);
  const employee = canManage
    ? employees.find((item) => item._id === selectedEmployeeId)
    : employees[0];
  const employeeRecords = employee
    ? records?.filter((record) => record.employee?._id === employee._id)
      .sort((a, b) => b.period.localeCompare(a.period)) || []
    : [];
  const chartRecords = [...employeeRecords].reverse();
  const totalNet = employeeRecords.reduce((total, record) => total + record.netPay, 0);
  const paidNet = employeeRecords.filter((record) => record.status === 'Paid')
    .reduce((total, record) => total + record.netPay, 0);

  const save = async () => {
    if (!form.employee || !form.period || form.basePay < 0 || form.additions < 0 || form.deductions < 0)
      return setError('Select an employee and period, and enter non-negative amounts.');
    if (form.deductions > form.basePay + form.additions)
      return setError('Deductions cannot exceed total earnings.');
    try {
      const editing = Boolean(form._id);
      await api(editing ? `/payroll/${form._id}` : '/payroll', {
        method: editing ? 'PUT' : 'POST', body: form
      });
      setSelectedEmployeeId(form.employee);
      await reload();
      setForm(null);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  };

  const markPaid = async (record) => {
    try {
      await api(`/payroll/${record._id}`, {
        method: 'PUT',
        body: {
          employee: record.employee._id,
          period: record.period,
          basePay: record.basePay,
          additions: record.additions,
          deductions: record.deductions,
          status: 'Paid'
        }
      });
      await reload();
    } catch (err) {
      setLoadError(err.message);
    }
  };

  const remove = async (record) => {
    const ok = await confirmModal({
      title: 'Delete Payroll Record?',
      message: `Delete payroll record for ${record.employee?.name || 'this employee'}?`
    });
    if (!ok) return;
    try {
      await api(`/payroll/${record._id}`, { method: 'DELETE' });
      await reload();
    } catch (err) {
      setLoadError(err.message);
    }
  };

  if (!canManage && role !== 'employee')
    return <div className="err">Payroll is available to admins and employees only.</div>;
  if (records === null) return <p>{loadError || 'Loading payroll…'}</p>;

  return (
    <>
      {!canManage ? (
        <div className="row">
          <div><h1>My salary</h1><p className="sub">Your salary records and payment history.</p></div>
        </div>
      ) : selectedEmployeeId ? (
        <div className="row">
          <div>
            <button className="btn" onClick={() => setSelectedEmployeeId('')}><ArrowLeft size={16} />All employees</button>
            <h1 style={{ marginTop: 12 }}>{employee?.name || 'Employee salary'}</h1>
            <p className="sub">{employee?.dept} · Salary history and payment records</p>
          </div>
          <button className="btn p" disabled={!employee} onClick={() => {
            setError('');
            setForm(emptyRecord(currentPeriod(), employee?._id || ''));
          }}><Plus size={16} /> Add pay record</button>
        </div>
      ) : (
        <div className="row">
          <div><h1>Payroll</h1><p className="sub">Select an employee to view and manage their salary history.</p></div>
        </div>
      )}

      {loadError && <div className="err">{loadError}</div>}
      <p className="sub">Net pay is base pay + additions − deductions. Tax and statutory deductions are not estimated.</p>

      {!canManage && (
        <div className="grid4">
          <Stat icon={Wallet} color="#27ae60" label="Total net pay" value={money(totalNet)} note={`${employeeRecords.length} records`} />
          <Stat icon={Wallet} color="#2f80ed" label="Paid" value={money(paidNet)} note={`${employeeRecords.filter((record) => record.status === 'Paid').length} records`} />
        </div>
      )}

      {canManage && !selectedEmployeeId ? (
        <Card title={`Employees (${employees.length})`}>
          {employees.length === 0 ? <p className="sub">No employees found.</p> : (
            <div className="employee-list">
              {employees.map((item) => {
                const count = records.filter((record) => record.employee?._id === item._id).length;
                return (
                  <button className="employee-choice" key={item._id} onClick={() => setSelectedEmployeeId(item._id)}>
                    <span><b>{item.name}</b><small>{item.dept} · {item.role}</small></span>
                    <span className="sub">{count} {count === 1 ? 'record' : 'records'} →</span>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      ) : (
        <>
          {canManage && selectedEmployeeId && (
            <div className="grid4">
              <Stat icon={Wallet} color="#27ae60" label="Total net pay" value={money(totalNet)} note={`${employeeRecords.length} records`} />
              <Stat icon={Wallet} color="#2f80ed" label="Marked paid" value={money(paidNet)} note={`${employeeRecords.filter((record) => record.status === 'Paid').length} records`} />
            </div>
          )}
          <Card title="Monthly net pay">
            {chartRecords.length === 0 ? <p className="sub">No salary history to chart yet.</p> : (
              <ResponsiveContainer width="100%" height={260}>
                <LineChart data={chartRecords}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="period" />
                  <YAxis />
                  <Tooltip formatter={(value) => money(value)} />
                  <Line type="monotone" dataKey="netPay" name="Net pay" stroke="#2f80ed" strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </Card>
          <div style={{ height: 12 }} />
          <Card title="Salary records">
            <div className="tw"><table>
              <thead><tr>{canManage && <th>Employee</th>}<th>Period</th><th>Base pay</th><th>Additions</th><th>Deductions</th><th>Net pay</th><th>Status</th>{canManage && <th>Actions</th>}</tr></thead>
              <tbody>
                {employeeRecords.length === 0 && <tr><td colSpan={canManage ? 8 : 6}>No salary records yet.</td></tr>}
                {employeeRecords.map((record) => (
                  <tr key={record._id}>
                    {canManage && <td>{record.employee?.name || 'Removed employee'}</td>}
                    <td>{record.period}</td>
                    <td>{money(record.basePay)}</td>
                    <td>{money(record.additions)}</td>
                    <td>{money(record.deductions)}</td>
                    <td><b>{money(record.netPay)}</b></td>
                    <td><Pill s={record.status} />{!canManage && record.status === 'Paid' && <button className="icon-btn" aria-label="View payslip" title="View payslip" onClick={() => setPayslipRecordId(record._id)}><ReceiptText size={17} color="#2f80ed" /></button>}</td>
                    {canManage && <td className="act">
                      <button className="icon-btn" aria-label="View payslip" title="View payslip" onClick={() => setPayslipRecordId(record._id)}><ReceiptText size={17} color="#2f80ed" /></button>
                      {record.status !== 'Paid' && <button className="icon-btn" aria-label="Mark as paid" title="Mark as paid" onClick={() => markPaid(record)}><Check size={16} color="#27ae60" /></button>}
                      <button className="icon-btn" aria-label="Edit pay record" onClick={() => {
                        setError('');
                        setForm({ ...record, employee: record.employee?._id || '' });
                      }}><Pencil size={16} color="#2f80ed" /></button>
                      <button className="icon-btn" aria-label="Delete pay record" onClick={() => remove(record)}><Trash2 size={16} color="#eb5757" /></button>
                    </td>}
                  </tr>
                ))}
              </tbody>
            </table></div>
          </Card>
        </>
      )}

      {form && <Modal title={form._id ? 'Edit pay record' : 'Add pay record'} onClose={() => setForm(null)}>
        <label>Employee</label>
        <select value={form.employee} onChange={(event) => setForm({ ...form, employee: event.target.value })}>
          <option value="">Choose an employee</option>
          {employees.map((item) => <option key={item._id} value={item._id}>{item.name} · {item.dept}</option>)}
        </select>
        <label>Pay period</label><input type="month" value={form.period} onChange={(event) => setForm({ ...form, period: event.target.value })} />
        <label>Base pay ({currency})</label><input type="number" min="0" step="0.01" value={form.basePay} onChange={(event) => setForm({ ...form, basePay: Number(event.target.value) })} />
        <label>Additions ({currency})</label><input type="number" min="0" step="0.01" value={form.additions} onChange={(event) => setForm({ ...form, additions: Number(event.target.value) })} />
        <label>Deductions ({currency})</label><input type="number" min="0" step="0.01" value={form.deductions} onChange={(event) => setForm({ ...form, deductions: Number(event.target.value) })} />
        <label>Payment status</label><select value={form.status} onChange={(event) => setForm({ ...form, status: event.target.value })}><option>Draft</option><option>Paid</option></select>
        {error && <div className="err">{error}</div>}
        <div className="modal-f"><button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn p" onClick={save}>Save record</button></div>
      </Modal>}
      {payslipRecordId && <PayslipModal recordId={payslipRecordId} onClose={() => setPayslipRecordId(null)} />}
    </>
  );
}
