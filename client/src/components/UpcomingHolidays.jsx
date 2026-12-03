import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Card } from '../ui.jsx';

const todayDate = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
};
const typeColors = { Public: '#2f80ed', Company: '#9b51e0', Optional: '#f2994a' };
const typeBackgrounds = { Public: '#e6f1ff', Company: '#f2eaff', Optional: '#fff1df' };

export default function UpcomingHolidays() {
  const [holidays, setHolidays] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const today = todayDate();
        const currentYear = Number(today.slice(0, 4));
        const current = await api(`/holidays?year=${currentYear}`);
        const upcoming = current.filter((holiday) => holiday.date >= today);
        if (upcoming.length < 3) {
          const nextYear = await api(`/holidays?year=${currentYear + 1}`);
          upcoming.push(...nextYear.filter((holiday) => holiday.date >= today));
        }
        if (active) { setHolidays(upcoming.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3)); setError(''); }
      } catch (err) {
        if (active) { setHolidays([]); setError(err.message); }
      }
    };
    load();
    return () => { active = false; };
  }, []);

  return (
    <Card title="Upcoming holidays">
      {holidays === null ? <p className="sub">Loading holidays…</p> : error ? <p className="err">{error}</p> : holidays.length === 0 ? <p className="sub">No upcoming holidays.</p> : (
        <div className="upcoming-holiday-list">{holidays.map((holiday) => {
          const [year, month, day] = holiday.date.split('-').map(Number);
          const date = new Date(year, month - 1, day);
          return <div className="upcoming-holiday" key={holiday._id}>
            <div className="upcoming-holiday-date">{date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</div>
            <div className="upcoming-holiday-info"><b>{holiday.name}</b><span className="calendar-type" style={{ color: typeColors[holiday.type], background: typeBackgrounds[holiday.type] }}>{holiday.type}</span>{holiday.note && <small>{holiday.note}</small>}</div>
          </div>;
        })}</div>
      )}
    </Card>
  );
}
