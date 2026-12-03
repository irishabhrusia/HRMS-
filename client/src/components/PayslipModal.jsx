import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Printer, X } from 'lucide-react';
import { api } from '../api.js';
import { Pill } from '../ui.jsx';

const formatDate = (value) => {
  const [year, month, day] = String(value).slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-GB');
};

export default function PayslipModal({ recordId, onClose }) {
  const [payslip, setPayslip] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api(`/payroll/${recordId}/payslip`)
      .then((data) => { if (active) setPayslip(data); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [recordId]);

  useEffect(() => {
    const closeOnEscape = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [onClose]);

  if (typeof document === 'undefined') return null;

  const print = () => {
    const old = document.title;
    document.title = `Payslip_${payslip.employee.name.replace(/\s+/g, '_')}_${payslip.record.period}`;
    const restoreTitle = () => {
      document.title = old;
      window.removeEventListener('afterprint', restoreTitle);
      window.clearTimeout(timeout);
    };
    const timeout = window.setTimeout(restoreTitle, 2000);
    window.addEventListener('afterprint', restoreTitle, { once: true });
    window.print();
  };
  const money = (amount) => new Intl.NumberFormat(undefined, {
    style: 'currency', currency: payslip.company.currency, maximumFractionDigits: 2
  }).format(amount || 0);

  return createPortal(
    <div className="payslip-overlay">
      <div className="payslip-actions">
        <button className="btn" onClick={print} disabled={!payslip}><Printer size={16} /> Print</button>
        <button className="btn" onClick={print} disabled={!payslip}><Download size={16} /> Download PDF</button>
        <button className="btn" onClick={onClose}><X size={16} /> Close</button>
        <span className="sub">To download, choose 'Save as PDF' in the print window.</span>
      </div>
      {loading && <div className="payslip-message">Loading payslip…</div>}
      {error && <div className="payslip-message err" role="alert">{error}</div>}
      {payslip && (
        <article id="payslip-print">
          <header className="payslip-company">
            <h1>{payslip.company.name}</h1>
            <p>{payslip.company.location}</p>
          </header>
          <h2 className="payslip-title">Payslip for {new Date(Number(payslip.record.period.slice(0, 4)), Number(payslip.record.period.slice(5, 7)) - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2>
          {payslip.record.status === 'Draft' && <div className="payslip-draft">DRAFT - not a final payslip</div>}
          <section className="payslip-details">
            {[
              ['Name', payslip.employee.name],
              ['Employee code', payslip.employee.employeeCode],
              [payslip.employee.designation ? 'Designation' : 'Role', payslip.employee.designation || payslip.employee.role],
              ['Department', payslip.employee.dept],
              ['Email', payslip.employee.email],
              ['Joining date', payslip.employee.joiningDate && formatDate(payslip.employee.joiningDate)],
              ['Employment type', payslip.employee.employmentType]
            ].filter(([, value]) => value != null && value !== '').map(([label, value]) => (
              <div key={label}><span>{label}</span><b>{value}</b></div>
            ))}
          </section>
          <div className="payslip-tables">
            <table>
              <thead><tr><th colSpan="2">Earnings</th></tr></thead>
              <tbody>
                <tr><td>Base pay</td><td>{money(payslip.record.basePay)}</td></tr>
                <tr><td>Additions</td><td>{money(payslip.record.additions)}</td></tr>
                <tr><th>Total earnings</th><th>{money(payslip.record.basePay + payslip.record.additions)}</th></tr>
              </tbody>
            </table>
            <table>
              <thead><tr><th colSpan="2">Deductions</th></tr></thead>
              <tbody><tr><td>Total deductions</td><td>{money(payslip.record.deductions)}</td></tr></tbody>
            </table>
          </div>
          <div className="payslip-net"><span>Net pay</span><b>{money(payslip.record.netPay)}</b></div>
          <div className="payslip-status"><Pill s={payslip.record.status} /></div>
          <footer className="payslip-footer">
            <p>This is a system-generated payslip and does not require a signature.</p>
            <p>Generated on {new Date().toLocaleDateString('en-GB')}</p>
          </footer>
        </article>
      )}
    </div>,
    document.body
  );
}
