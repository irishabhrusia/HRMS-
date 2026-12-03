import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Flag, UserCheck, Plus, Trash2, CheckCircle2, ListTodo, Pencil, Check, Folder } from 'lucide-react';
import { api } from '../api.js';
import { confirmModal } from '../confirm.jsx';
import { Card, Pill, Modal, formatHours } from '../ui.jsx';
import ProjectSelect from './ProjectSelect.jsx';

const formatClock = (date) => date.toLocaleTimeString('en-GB', {
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false
});

const formatDuration = (seconds) => {
    const totalMinutes = Math.floor(Math.max(0, seconds) / 60);
    return `${String(Math.floor(totalMinutes / 60)).padStart(2, '0')}:${String(totalMinutes % 60).padStart(2, '0')}`;
};

const formatDate = (date) => {
    if (!date) return 'Loading date…';
    const [year, month, day] = date.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString(undefined, {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
    });
};

export default function ClockCard({ onStatusUpdate }) {
    const [now, setNow] = useState(() => new Date());
    const [today, setToday] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    // Modal state for Day Complete & Work Log submission
    const [showCompleteModal, setShowCompleteModal] = useState(false);
    const [tasks, setTasks] = useState([]);
    const [taskInput, setTaskInput] = useState('');
    const [taskHours, setTaskHours] = useState('');
    const [taskStatus, setTaskStatus] = useState('Completed');
    const [selectedProject, setSelectedProject] = useState('');
    const [projectsList, setProjectsList] = useState([]);
    const [summary, setSummary] = useState('');
    const [nextDayPlan, setNextDayPlan] = useState('');
    const [modalError, setModalError] = useState('');
    const [submittingModal, setSubmittingModal] = useState(false);
    const [existingLog, setExistingLog] = useState(null);
    const [editingIndex, setEditingIndex] = useState(null);

    const loadTodayData = async () => {
        try {
            const data = await api('/attendance/me/today');
            setToday(data);
            if (data?.record) {
                // Also load existing work log for today
                try {
                    const taskData = await api('/tasks/me/today');
                    if (taskData?.log) {
                        setExistingLog(taskData.log);
                        setTasks(taskData.log.tasks || []);
                        setSummary(taskData.log.summary || '');
                        setNextDayPlan(taskData.log.nextDayPlan || '');
                    }
                } catch {
                    // Ignore task log fetch failure
                }
            }
        } catch (err) {
            setError(err.message);
        }
    };

    useEffect(() => {
        loadTodayData();
        const t = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(t);
    }, []);

    const runAction = async (endpoint) => {
        setBusy(true);
        setError('');
        try {
            await api(endpoint, { method: 'POST' });
            await loadTodayData();
            if (onStatusUpdate) onStatusUpdate();
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const handleOpenCompleteModal = async () => {
        setModalError('');
        setShowCompleteModal(true);
        try {
            const projs = await api('/projects');
            setProjectsList(projs || []);
            if (!selectedProject && projs && projs.length > 0) {
                // Auto select first active project if none chosen yet
                const active = projs.find(p => p.status === 'Active') || projs[0];
                setSelectedProject(active.name);
            }
        } catch {
            // Ignore
        }
    };

    const handleStartEdit = (index) => {
        const task = tasks[index];
        setEditingIndex(index);
        setTaskInput(task.title);
        setTaskHours(task.hours ? String(task.hours) : '');
        setTaskStatus(task.status || 'Completed');
        setSelectedProject(task.projectName || '');
        setModalError('');
    };

    const handleCancelEdit = () => {
        setEditingIndex(null);
        setTaskInput('');
        setTaskHours('');
        setTaskStatus('Completed');
    };

    const handleAddTask = (e) => {
        e?.preventDefault();
        if (!taskInput.trim()) return;

        if (editingIndex !== null) {
            setTasks(tasks.map((t, i) => i === editingIndex ? {
                ...t,
                title: taskInput.trim(),
                status: taskStatus,
                hours: taskHours ? Number(taskHours) : 0,
                projectName: selectedProject.trim()
            } : t));
            setEditingIndex(null);
        } else {
            setTasks([
                ...tasks,
                {
                    title: taskInput.trim(),
                    status: taskStatus,
                    hours: taskHours ? Number(taskHours) : 0,
                    projectName: selectedProject.trim()
                }
            ]);
        }
        setTaskInput('');
        setTaskHours('');
        setModalError('');
    };

    const handleRemoveTask = async (index) => {
        const taskToDelete = tasks[index];
        const ok = await confirmModal({
            title: 'Delete Task?',
            message: `Delete "${taskToDelete?.title || 'this task'}" from today's list?`,
            confirmText: 'Delete'
        });
        if (!ok) return;

        setTasks(tasks.filter((_, i) => i !== index));
        if (editingIndex === index) {
            handleCancelEdit();
        }
    };

    const handleToggleTaskStatus = (index) => {
        setTasks(tasks.map((task, i) => {
            if (i !== index) return task;
            return {
                ...task,
                status: task.status === 'Completed' ? 'In Progress' : 'Completed'
            };
        }));
    };

    const handleSubmitDayComplete = async () => {
        if (tasks.length === 0 && !summary.trim()) {
            setModalError('Please add at least one task or a work summary before completing the day.');
            return;
        }

        setSubmittingModal(true);
        setModalError('');
        try {
            await api('/tasks/submit-day-complete', {
                method: 'POST',
                body: {
                    tasks,
                    summary: summary.trim(),
                    nextDayPlan: nextDayPlan.trim()
                }
            });
            setShowCompleteModal(false);
            await loadTodayData();
            if (onStatusUpdate) onStatusUpdate();
        } catch (err) {
            setModalError(err.message);
        } finally {
            setSubmittingModal(false);
        }
    };

    const record = today?.record;
    const enteredByAdmin = Boolean(record && !record.clockInAt);
    const canClockIn = Boolean(today && !record && !busy);
    const canClockOut = Boolean(record?.clockInAt && !record.clockOut) && !busy;
    const workedSeconds = record?.clockInAt ? Math.floor((now.getTime() - new Date(record.clockInAt).getTime()) / 1000) : 0;

    return (
        <>
            <Card
                title="Today's attendance & work"
                right={
                    <div style={{ textAlign: 'right' }}>
                        <b style={{ display: 'block', fontSize: 24, fontVariantNumeric: 'tabular-nums' }}>{formatClock(now)}</b>
                        <small>{formatDate(today?.date)}</small>
                    </div>
                }
            >
                {record && (enteredByAdmin ? (
                    <p>{record.status}{record.clockIn ? ` · clock-in at ${record.clockIn}` : ''}</p>
                ) : record.clockOut ? (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        <p style={{ margin: 0 }}>
                            Day completed at <b>{record.clockOut}</b> ({formatHours(record.hours)}) · {record.status}
                        </p>
                        <Link to="/tasks" className="btn" style={{ fontSize: 12, padding: '5px 10px' }}>
                            <ListTodo size={14} /> View daily work log
                        </Link>
                    </div>
                ) : (
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                        <p style={{ margin: 0 }}>
                            Working since <b>{record.clockIn}</b> ({formatDuration(workedSeconds)})
                        </p>
                        <Link to="/tasks" className="btn" style={{ fontSize: 12, padding: '5px 10px' }}>
                            <ListTodo size={14} /> My tasks
                        </Link>
                    </div>
                ))}

                {error && <div className="err" role="alert" style={{ marginBottom: 12 }}>{error}</div>}

                <div className="grid2 even" style={{ marginTop: 12 }}>
                    <div>
                        <button
                            className="btn p"
                            style={{ width: '100%', justifyContent: 'center' }}
                            disabled={!canClockIn}
                            onClick={() => runAction('/attendance/clock-in')}
                        >
                            <UserCheck size={17} /> Present
                        </button>
                        <small style={{ display: 'block', marginTop: 5, color: '#6b7b8a' }}>
                            {enteredByAdmin ? 'Entered by admin' : record ? 'Already marked' : !today ? 'Loading attendance…' : busy ? 'Saving…' : 'Start your day'}
                        </small>
                    </div>
                    <div>
                        <button
                            className="btn"
                            style={{ width: '100%', justifyContent: 'center', background: '#f2994a', borderColor: '#f2994a', color: '#fff', opacity: canClockOut ? 1 : 0.55 }}
                            disabled={!canClockOut}
                            onClick={handleOpenCompleteModal}
                        >
                            <Flag size={17} /> Day complete
                        </button>
                        <small style={{ display: 'block', marginTop: 5, color: '#6b7b8a' }}>
                            {enteredByAdmin ? 'Entered by admin' : !record ? 'Mark Present first' : record.clockOut ? 'Day complete' : 'Add tasks & finish day'}
                        </small>
                    </div>
                </div>
            </Card>

            {showCompleteModal && (
                <Modal title="Complete day & submit daily tasks" onClose={() => setShowCompleteModal(false)} className="task-complete-modal">
                    <p style={{ margin: '0 0 14px', color: '#6b7b8a', fontSize: 13 }}>
                        Before marking your day complete, please add today's tasks and your plan for tomorrow for admin review.
                    </p>

                    <div style={{ background: '#f7f9fc', border: '1px solid #dfeee9', borderRadius: 9, padding: '10px 14px', marginBottom: 14 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
                            <span>Clock-in time: <b>{record?.clockIn || '–'}</b></span>
                            <span>Time so far: <b>{formatDuration(workedSeconds)}</b></span>
                        </div>
                    </div>

                    <div style={{ marginBottom: 16 }}>
                        <label style={{ fontWeight: 600, color: '#16222e', fontSize: 13, marginBottom: 6 }}>
                            1. Tasks completed today *
                        </label>

                        {tasks.length > 0 && (
                            <div style={{ display: 'grid', gap: 6, marginBottom: 10 }}>
                                {tasks.map((task, idx) => (
                                    <div
                                        key={idx}
                                        style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 8,
                                            padding: '8px 10px',
                                            background: '#fff',
                                            border: '1px solid #dfeee9',
                                            borderRadius: 8
                                        }}
                                    >
                                        <div
                                            style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, cursor: 'pointer' }}
                                            onClick={() => handleToggleTaskStatus(idx)}
                                            title="Click to toggle status"
                                        >
                                            <CheckCircle2
                                                size={18}
                                                color={task.status === 'Completed' ? '#27ae60' : '#b86a00'}
                                            />
                                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                                <span style={{ fontSize: 13, fontWeight: 500 }}>
                                                    {task.title}
                                                </span>
                                                {task.projectName && (
                                                    <span style={{
                                                        fontSize: 11,
                                                        background: '#e6f1ff',
                                                        color: '#2f80ed',
                                                        padding: '1px 6px',
                                                        borderRadius: 4,
                                                        fontWeight: 600,
                                                        display: 'inline-flex',
                                                        alignItems: 'center',
                                                        gap: 3
                                                    }}>
                                                        <Folder size={11} /> {task.projectName}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                            {task.hours > 0 && <small style={{ color: '#6b7b8a' }}>{task.hours}h</small>}
                                            <Pill s={task.status} />
                                            <button
                                                type="button"
                                                className="icon-btn"
                                                onClick={() => handleStartEdit(idx)}
                                                title="Edit task"
                                                style={{ padding: 4 }}
                                            >
                                                <Pencil size={15} color="#2f80ed" />
                                            </button>
                                            <button
                                                type="button"
                                                className="icon-btn"
                                                onClick={() => handleRemoveTask(idx)}
                                                title="Delete task"
                                                style={{ padding: 4 }}
                                            >
                                                <Trash2 size={15} color="#eb5757" />
                                            </button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        <form onSubmit={handleAddTask} style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                            <ProjectSelect
                                value={selectedProject}
                                onChange={({ name }) => setSelectedProject(name)}
                                projects={projectsList}
                                onProjectCreated={(newProjName) => {
                                    setProjectsList(prev => [...prev, { name: newProjName, status: 'Active' }]);
                                }}
                                placeholder="Project"
                                style={{ flex: '1 1 150px' }}
                            />
                            <input
                                style={{ flex: '2 1 180px' }}
                                placeholder={editingIndex !== null ? "Edit task title..." : "Task title..."}
                                value={taskInput}
                                onChange={(e) => setTaskInput(e.target.value)}
                            />
                            <input
                                type="number"
                                step="0.5"
                                min="0"
                                max="24"
                                placeholder="Hours"
                                style={{ width: 75 }}
                                value={taskHours}
                                onChange={(e) => setTaskHours(e.target.value)}
                            />
                            <select
                                style={{ width: 120 }}
                                value={taskStatus}
                                onChange={(e) => setTaskStatus(e.target.value)}
                            >
                                <option value="Completed">Completed</option>
                                <option value="In Progress">In Progress</option>
                            </select>
                            <button type="submit" className="btn p" style={{ padding: '8px 12px' }} disabled={!taskInput.trim()}>
                                {editingIndex !== null ? <><Check size={16} /> Update</> : <><Plus size={16} /> Add</>}
                            </button>
                            {editingIndex !== null && (
                                <button type="button" className="btn" style={{ padding: '8px 12px' }} onClick={handleCancelEdit}>
                                    Cancel
                                </button>
                            )}
                        </form>
                    </div>

                    <div style={{ marginBottom: 14 }}>
                        <label style={{ fontWeight: 600, color: '#16222e', fontSize: 13, marginBottom: 4 }}>
                            2. Plan for tomorrow / next work
                        </label>
                        <textarea
                            placeholder="Tomorrow's plan, upcoming tasks, or dependencies..."
                            rows={2}
                            value={nextDayPlan}
                            onChange={(e) => setNextDayPlan(e.target.value)}
                        />
                    </div>

                    <div style={{ marginBottom: 14 }}>
                        <label style={{ fontWeight: 600, color: '#16222e', fontSize: 13, marginBottom: 4 }}>
                            3. Work summary / notes (Optional)
                        </label>
                        <textarea
                            placeholder="Overall summary of what was accomplished today..."
                            rows={2}
                            value={summary}
                            onChange={(e) => setSummary(e.target.value)}
                        />
                    </div>

                    {modalError && <div className="err" role="alert" style={{ marginBottom: 10 }}>{modalError}</div>}

                    <div className="modal-f">
                        <button
                            type="button"
                            className="btn"
                            disabled={submittingModal}
                            onClick={() => setShowCompleteModal(false)}
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            className="btn p"
                            style={{ background: '#f2994a', borderColor: '#f2994a' }}
                            disabled={submittingModal}
                            onClick={handleSubmitDayComplete}
                        >
                            <Flag size={16} /> {submittingModal ? 'Saving & completing…' : 'Submit tasks & complete day'}
                        </button>
                    </div>
                </Modal>
            )}
        </>
    );
}
