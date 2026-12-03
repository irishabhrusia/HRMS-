import { useEffect, useState, useCallback } from 'react';
import { X } from 'lucide-react';
import { api } from './api.js';

export const COLORS = ['#2f80ed', '#27ae60', '#f2994a', '#9b51e0', '#eb5757', '#14b8a6', '#e84393'];

export function useFetch(path) {
  const [data, setData] = useState(null);
  const load = useCallback(() => api(path).then(setData).catch(() => setData([])), [path]);
  useEffect(() => { load(); }, [load]);
  return [data, load];
}

export const Stat = ({ icon: Icon, color, label, value, note }) => (
  <div className="card stat">
    <div className="ico" style={{ background: color + '22', color }}><Icon size={24} /></div>
    <div><small>{label}</small><b>{value}</b>{note && <em style={{ color }}>{note}</em>}</div>
  </div>
);

export const Card = ({ title, right, children }) => (
  <div className="card">
    <div className="card-h"><h3>{title}</h3>{right}</div>
    {children}
  </div>
);

export const formatHours = (hours) => {
  const totalMinutes = Math.round(Number(hours || 0) * 60);
  const wholeHours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (wholeHours && minutes) return `${wholeHours} hr ${minutes} min`;
  if (wholeHours) return `${wholeHours} hr`;
  return `${minutes} min`;
};

const PILL = {
  Active: 'ok',
  Approved: 'ok',
  Reviewed: 'ok',
  Submitted: 'ok',
  Present: 'ok',
  'On time': 'ok',
  Completed: 'ok',
  Success: 'ok',
  Paid: 'ok',
  'On leave': 'warn',
  Leave: 'warn',
  Pending: 'warn',
  'Pending Review': 'warn',
  Draft: 'warn',
  'Pending approval': 'warn',
  Late: 'warn',
  Onboarding: 'info',
  'In Progress': 'info',
  Planned: 'info',
  Inactive: 'bad',
  Absent: 'bad',
  'Not marked': 'bad',
  'Not Submitted': 'bad',
  'Needs Changes': 'bad',
  Failed: 'bad',
  Rejected: 'bad',
  'Missing punch': 'bad'
};

export const Pill = ({ s }) => <span className={'pill ' + (PILL[s] || 'info')}>{s}</span>;

export function Modal({ title, onClose, children, className = '' }) {
  return (
    <div className="overlay" onClick={onClose}>
      <div className={`modal ${className}`} onClick={(e) => e.stopPropagation()}>
        <div className="card-h"><h3>{title}</h3><button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
        {children}
      </div>
    </div>
  );
}
