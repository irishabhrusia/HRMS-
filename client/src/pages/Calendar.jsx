import { useEffect, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, List, Plus } from 'lucide-react';
import { api } from '../api.js';
import { confirmModal } from '../confirm.jsx';
import { Card, Modal } from '../ui.jsx';

const TYPES = ['Public', 'Company', 'Optional'];
const TYPE_COLORS = { Public: '#2f80ed', Company: '#9b51e0', Optional: '#f2994a' };
const TYPE_BACKGROUNDS = { Public: '#e6f1ff', Company: '#f2eaff', Optional: '#fff1df' };
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const dateString = (year, month, day) => `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
const todayString = () => {
  const today = new Date();
  return dateString(today.getFullYear(), today.getMonth(), today.getDate());
};
const emptyHoliday = (date = '') => ({ date, name: '', type: 'Company', note: '' });

export default function Calendar({ role }) {
  const admin = ['superadmin', 'admin'].includes(role);
  const now = new Date();
  const currentYear = now.getFullYear();
  const yearOptions = Array.from({ length: 9 }, (_, i) => currentYear - 4 + i);

  const [year, setYear] = useState(currentYear);
  const [monthDate, setMonthDate] = useState(new Date(currentYear, now.getMonth(), 1));
  const [view, setView] = useState('Calendar');
  const [holidays, setHolidays] = useState([]);
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api(`/holidays?year=${year}`).then((rows) => {
      if (active) { setHolidays(rows); setError(''); }
    }).catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [year]);

  const moveMonth = (amount) => {
    const next = new Date(monthDate.getFullYear(), monthDate.getMonth() + amount, 1);
    setMonthDate(next);
    setYear(next.getFullYear());
  };
  const openHoliday = (holiday) => {
    setError('');
    if (admin) setForm({ ...emptyHoliday(), ...holiday });
    else setSelected(holiday);
  };
  const openNew = (date) => {
    setError('');
    setForm(emptyHoliday(date));
  };
  const save = async () => {
    if (!form.name.trim()) return setError('Enter a holiday name.');
    try {
      const body = { ...form, name: form.name.trim(), note: form.note || '' };
      if (form._id) await api(`/holidays/${form._id}`, { method: 'PUT', body });
      else await api('/holidays', { method: 'POST', body });
      setForm(null);
      setError('');
      setHolidays(await api(`/holidays?year=${year}`));
    } catch (err) { setError(err.message); }
  };
  const remove = async () => {
    const ok = await confirmModal({
      title: 'Delete Holiday?',
      message: `Delete "${form.name}"?`
    });
    if (!ok) return;
    try {
      await api(`/holidays/${form._id}`, { method: 'DELETE' });
      setForm(null);
      setHolidays(await api(`/holidays?year=${year}`));
    } catch (err) { setError(err.message); }
  };

  const month = monthDate.getMonth();
  const calendarYear = monthDate.getFullYear();
  const dayCount = new Date(calendarYear, month + 1, 0).getDate();
  // Starts on Sunday (0: Sun, 1: Mon, ... 6: Sat)
  const leadingDays = new Date(calendarYear, month, 1).getDay();
  const rowCount = Math.ceil((leadingDays + dayCount) / 7);
  const cells = Array.from({ length: rowCount * 7 }, (_, index) => {
    const day = index - leadingDays + 1;
    return day > 0 && day <= dayCount ? day : null;
  });
  const holidaysByDate = holidays.reduce((map, holiday) => {
    map.set(holiday.date, [...(map.get(holiday.date) || []), holiday]);
    return map;
  }, new Map());
  const weekday = (date) => {
    const [dateYear, dateMonth, dateDay] = date.split('-').map(Number);
    return new Date(dateYear, dateMonth - 1, dateDay).toLocaleDateString('en-GB', { weekday: 'long' });
  };
  const displayDate = (date) => {
    const [dateYear, dateMonth, dateDay] = date.split('-').map(Number);
    return new Date(dateYear, dateMonth - 1, dateDay).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  };

  return (
    <>
      <div className="row">
        <div><h1>Calendar</h1><p className="sub">Company holidays and days off.</p></div>
        <div className="tools calendar-toolbar">
          <select aria-label="Calendar year" value={year} onChange={(event) => {
            const nextYear = Number(event.target.value);
            setYear(nextYear);
            setMonthDate(new Date(nextYear, month, 1));
          }}>
            {yearOptions.map((value) => <option key={value}>{value}</option>)}
          </select>
          <div className="calendar-toggle">
            <button className={`btn${view === 'Calendar' ? ' p' : ''}`} onClick={() => setView('Calendar')}><CalendarDays size={16} /> Calendar</button>
            <button className={`btn${view === 'List' ? ' p' : ''}`} onClick={() => setView('List')}><List size={16} /> List</button>
          </div>
          {admin && <button className="btn p" onClick={() => openNew(dateString(year, month, Math.min(now.getDate(), new Date(year, month + 1, 0).getDate())))}><Plus size={16} /> Add holiday</button>}
        </div>
      </div>
      {error && !form && <div className="err" role="alert">{error}</div>}
      {view === 'Calendar' ? (
        <Card title="Holiday calendar" right={<div className="calendar-month-tools"><button className="icon-btn" aria-label="Previous month" onClick={() => moveMonth(-1)}><ChevronLeft size={18} /></button><b>{monthDate.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</b><button className="icon-btn" aria-label="Next month" onClick={() => moveMonth(1)}><ChevronRight size={18} /></button></div>}>
          <div className="calendar-legend">{TYPES.map((type) => <span key={type}><i style={{ background: TYPE_COLORS[type] }} />{type}</span>)}</div>
          {loading ? <p className="sub">Loading holidays…</p> : (
            <div className="calendar-grid">
              {WEEKDAYS.map((day) => <div className="calendar-weekday" key={day}>{day}</div>)}
              {cells.map((day, index) => {
                if (!day) return <div className="calendar-cell calendar-cell-empty" key={`empty-${index}`} />;
                const date = dateString(calendarYear, month, day);
                const weekend = index % 7 === 0 || index % 7 === 6; // Sunday or Saturday
                const dayHolidays = holidaysByDate.get(date) || [];
                return (
                  <div key={date} className={`calendar-cell${weekend ? ' calendar-weekend' : ''}${date === todayString() ? ' calendar-today' : ''}`} onClick={() => admin && !dayHolidays.length && openNew(date)}>
                    <span className="calendar-day-number">{day}</span>
                    {dayHolidays.map((holiday) => <button key={holiday._id} className="calendar-chip" style={{ color: TYPE_COLORS[holiday.type], background: TYPE_BACKGROUNDS[holiday.type] }} title={`${holiday.name}${holiday.note ? ` — ${holiday.note}` : ''}`} onClick={(event) => { event.stopPropagation(); openHoliday(holiday); }}>{holiday.name}</button>)}
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      ) : (
        <Card title={`Holidays (${holidays.length})`}>
          {loading ? <p className="sub">Loading holidays…</p> : <div className="tw"><table>
            <thead><tr><th>Date</th><th>Holiday</th><th>Type</th><th>What to do</th></tr></thead>
            <tbody>{holidays.length ? holidays.map((holiday) => <tr key={holiday._id} className="calendar-list-row" onClick={() => openHoliday(holiday)}>
              <td>{displayDate(holiday.date)}</td><td>{holiday.name}</td><td><span className="calendar-type" style={{ color: TYPE_COLORS[holiday.type], background: TYPE_BACKGROUNDS[holiday.type] }}>{holiday.type}</span></td><td>{holiday.note || '-'}</td>
            </tr>) : <tr><td colSpan={4}>No holidays added yet.</td></tr>}</tbody>
          </table></div>}
        </Card>
      )}
      {selected && <Modal title={selected.name} onClose={() => setSelected(null)}>
        <div className="calendar-holiday-detail"><p>{displayDate(selected.date)}</p><span className="calendar-type" style={{ color: TYPE_COLORS[selected.type], background: TYPE_BACKGROUNDS[selected.type] }}>{selected.type}</span><h4>What to do</h4><p>{selected.note || 'No special instructions.'}</p></div>
      </Modal>}
      {form && <Modal title={form._id ? 'Edit holiday' : 'Add holiday'} onClose={() => setForm(null)}>
        <label>Date</label><input type="date" value={form.date} onChange={(event) => setForm({ ...form, date: event.target.value })} />
        <label>Holiday name</label><input maxLength="100" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        <label>Type</label><select value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>{TYPES.map((type) => <option key={type}>{type}</option>)}</select>
        <label>What to do</label><textarea maxLength="300" value={form.note || ''} onChange={(event) => setForm({ ...form, note: event.target.value })} />
        {error && <div className="err" role="alert">{error}</div>}
        <div className="modal-f">{form._id && <button className="btn" onClick={remove}>Delete</button>}<button className="btn" onClick={() => setForm(null)}>Cancel</button><button className="btn p" onClick={save}>Save</button></div>
      </Modal>}
    </>
  );
}
