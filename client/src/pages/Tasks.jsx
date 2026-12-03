import { useEffect, useState } from 'react';
import {
  ListTodo, CheckCircle2, Clock, Calendar, CheckSquare, Plus, Trash2, Pencil,
  AlertCircle, MessageSquare, Save, Flag, Check, ThumbsUp, Filter, Search, Eye,
  Folder, FolderOpen, Users, ArrowLeft, Briefcase, CalendarCheck, Lock
} from 'lucide-react';
import { api } from '../api.js';
import { confirmModal } from '../confirm.jsx';
import { Card, Pill, Modal, Stat, COLORS, formatHours } from '../ui.jsx';
import ProjectSelect from '../components/ProjectSelect.jsx';

const localDate = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export default function Tasks({ role }) {
  const [activeTab, setActiveTab] = useState('daily'); // 'daily' | 'projects'
  const [date, setDate] = useState(localDate);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Projects state
  const [projectsList, setProjectsList] = useState([]);
  const [selectedProjectForTask, setSelectedProjectForTask] = useState('');
  const [projectSearch, setProjectSearch] = useState('');
  const [projectStatusFilter, setProjectStatusFilter] = useState('All');
  const [selectedProjectView, setSelectedProjectView] = useState(null); // When inspecting a project
  const [projectDetailedData, setProjectDetailedData] = useState(null);
  const [loadingProjectDetails, setLoadingProjectDetails] = useState(false);

  // New Project Modal State
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectClient, setNewProjectClient] = useState('');
  const [newProjectDesc, setNewProjectDesc] = useState('');
  const [newProjectStatus, setNewProjectStatus] = useState('Active');
  const [newProjectAssignees, setNewProjectAssignees] = useState([]);
  const [allEmployeesList, setAllEmployeesList] = useState([]);
  const [savingProject, setSavingProject] = useState(false);

  // Edit Project Modal State (Admin / Manager)
  const [editingProject, setEditingProject] = useState(null);
  const [editProjectName, setEditProjectName] = useState('');
  const [editProjectClient, setEditProjectClient] = useState('');
  const [editProjectDesc, setEditProjectDesc] = useState('');
  const [editProjectStatus, setEditProjectStatus] = useState('Active');
  const [editProjectAssignees, setEditProjectAssignees] = useState([]);
  const [savingEditProject, setSavingEditProject] = useState(false);

  // Admin inline task edit inside Review Modal
  const [adminEditingTaskIndex, setAdminEditingTaskIndex] = useState(null);
  const [adminTaskTitle, setAdminTaskTitle] = useState('');
  const [adminTaskProject, setAdminTaskProject] = useState('');
  const [adminTaskHours, setAdminTaskHours] = useState('');
  const [adminTaskStatus, setAdminTaskStatus] = useState('Completed');

  // Employee state
  const [myTasks, setMyTasks] = useState([]);
  const [mySummary, setMySummary] = useState('');
  const [myNextPlan, setMyNextPlan] = useState('');
  const [myLog, setMyLog] = useState(null);
  const [myAttendance, setMyAttendance] = useState(null);
  const [myHistory, setMyHistory] = useState([]);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskHours, setNewTaskHours] = useState('');
  const [newTaskStatus, setNewTaskStatus] = useState('Completed');
  const [savingLog, setSavingLog] = useState(false);
  const [editingTaskIndex, setEditingTaskIndex] = useState(null);

  // Admin / Manager state
  const [overviewList, setOverviewList] = useState([]);
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [projectOverviewFilter, setProjectOverviewFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [reviewModalLog, setReviewModalLog] = useState(null);
  const [reviewStatusInput, setReviewStatusInput] = useState('Reviewed');
  const [adminRemarksInput, setAdminRemarksInput] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  // Load projects list
  const loadProjects = async () => {
    try {
      const data = await api('/projects');
      setProjectsList(data || []);
      if (!selectedProjectForTask && data && data.length > 0) {
        const active = data.find(p => p.status === 'Active') || data[0];
        setSelectedProjectForTask(active.name);
      }
    } catch {
      // Ignore
    }
  };

  // Load all employees for project assignment (admin / manager)
  const loadEmployeesForAssign = async () => {
    try {
      const data = await api('/employees');
      setAllEmployeesList(data || []);
    } catch {
      // Ignore
    }
  };

  // Load employee daily data
  const loadEmployeeData = async (targetDate = date) => {
    setLoading(true);
    setError('');
    try {
      const [todayData, historyLogs] = await Promise.all([
        api(`/tasks/me/today`),
        api('/tasks')
      ]);

      setMyAttendance(todayData.attendance || null);
      setMyHistory(historyLogs || []);

      if (targetDate === todayData.date) {
        setMyLog(todayData.log);
        setMyTasks(todayData.log?.tasks || []);
        setMySummary(todayData.log?.summary || '');
        setMyNextPlan(todayData.log?.nextDayPlan || '');
      } else {
        const pastLogRes = await api(`/tasks?date=${targetDate}`);
        const pastLog = pastLogRes && pastLogRes.length ? pastLogRes[0] : null;
        setMyLog(pastLog);
        setMyTasks(pastLog?.tasks || []);
        setMySummary(pastLog?.summary || '');
        setMyNextPlan(pastLog?.nextDayPlan || '');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Load admin overview data
  const loadAdminData = async (targetDate = date) => {
    setLoading(true);
    setError('');
    try {
      const queryParams = new URLSearchParams({ date: targetDate, overview: 'true' });
      if (projectOverviewFilter !== 'All') {
        queryParams.set('projectName', projectOverviewFilter);
      }
      const data = await api(`/tasks?${queryParams.toString()}`);
      setOverviewList(data.overview || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Load detailed breakdown for a specific project
  const loadProjectDetails = async (projectId) => {
    if (!projectId) return;
    setLoadingProjectDetails(true);
    try {
      const data = await api(`/projects/${projectId}/tasks`);
      setProjectDetailedData(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingProjectDetails(false);
    }
  };

  useEffect(() => {
    loadProjects();
    loadEmployeesForAssign();
  }, []);

  useEffect(() => {
    if (role === 'employee') {
      loadEmployeeData(date);
    } else {
      loadAdminData(date);
    }
  }, [date, role, projectOverviewFilter]);

  useEffect(() => {
    if (selectedProjectView) {
      loadProjectDetails(selectedProjectView._id);
    }
  }, [selectedProjectView]);

  // Employee action: Start editing task
  const handleStartEditTask = (index) => {
    const task = myTasks[index];
    setEditingTaskIndex(index);
    setNewTaskTitle(task.title);
    setNewTaskHours(task.hours ? String(task.hours) : '');
    setNewTaskStatus(task.status || 'Completed');
    setSelectedProjectForTask(task.projectName || '');
    setSuccessMsg('');
  };

  // Employee action: Cancel editing task
  const handleCancelEditTask = () => {
    setEditingTaskIndex(null);
    setNewTaskTitle('');
    setNewTaskHours('');
    setNewTaskStatus('Completed');
  };

  // Employee action: Add or update task
  const handleAddTask = (e) => {
    e?.preventDefault();
    if (!newTaskTitle.trim()) return;

    const taskObj = {
      title: newTaskTitle.trim(),
      status: newTaskStatus,
      hours: newTaskHours ? Number(newTaskHours) : 0,
      projectName: selectedProjectForTask.trim()
    };

    if (editingTaskIndex !== null) {
      setMyTasks(myTasks.map((t, i) => i === editingTaskIndex ? taskObj : t));
      setEditingTaskIndex(null);
      setSuccessMsg('Task updated in list. Click "Save draft" or "Submit log" to persist.');
    } else {
      setMyTasks([...myTasks, taskObj]);
      setSuccessMsg('');
    }
    setNewTaskTitle('');
    setNewTaskHours('');
  };

  // Employee action: Toggle task status
  const handleToggleTask = (index) => {
    setMyTasks(myTasks.map((t, i) => i === index ? {
      ...t,
      status: t.status === 'Completed' ? 'In Progress' : 'Completed'
    } : t));
  };

  // Employee action: Remove task
  const handleRemoveTask = async (index) => {
    const task = myTasks[index];
    const ok = await confirmModal({
      title: 'Delete Task?',
      message: `Delete "${task?.title || 'this task'}" from today's list?`,
      confirmText: 'Delete'
    });
    if (!ok) return;

    setMyTasks(myTasks.filter((_, i) => i !== index));
    if (editingTaskIndex === index) {
      handleCancelEditTask();
    }
  };

  // Employee action: Save draft / update tasks
  const handleSaveTasks = async (markSubmitted = false) => {
    setSavingLog(true);
    setError('');
    setSuccessMsg('');
    try {
      const payload = {
        date,
        tasks: myTasks,
        summary: mySummary,
        nextDayPlan: myNextPlan,
        workingHours: myAttendance?.hours || (myLog?.workingHours || 0),
        markSubmitted
      };
      const updated = await api('/tasks', {
        method: 'POST',
        body: payload
      });
      setMyLog(updated);
      setSuccessMsg(markSubmitted ? 'Tasks submitted for admin review!' : 'Daily tasks saved successfully!');
      setTimeout(() => setSuccessMsg(''), 4000);
      const historyLogs = await api('/tasks');
      setMyHistory(historyLogs || []);
      loadProjects();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingLog(false);
    }
  };

  // Admin action: Open review modal
  const handleOpenReview = (item) => {
    setReviewModalLog(item);
    setReviewStatusInput(item.workLog?.reviewStatus === 'Pending' ? 'Reviewed' : (item.workLog?.reviewStatus || 'Reviewed'));
    setAdminRemarksInput(item.workLog?.adminRemarks || '');
  };

  // Admin action: Delete entire work log
  const handleAdminDeleteLog = async (logId, empName) => {
    const ok = await confirmModal({
      title: 'Delete Daily Work Log?',
      message: `Delete daily work log for ${empName} (${date})? This action cannot be undone.`,
      confirmText: 'Delete'
    });
    if (!ok) return;

    try {
      await api(`/tasks/${logId}`, { method: 'DELETE' });
      setSuccessMsg(`Work log for ${empName} deleted successfully.`);
      setTimeout(() => setSuccessMsg(''), 4000);
      if (reviewModalLog?.workLog?._id === logId) {
        setReviewModalLog(null);
      }
      loadAdminData(date);
      loadProjects();
    } catch (err) {
      setError(err.message);
    }
  };

  // Admin action: Delete individual task item from modal
  const handleAdminDeleteTaskItem = async (taskIndex) => {
    if (!reviewModalLog?.workLog?._id) return;
    const taskToDelete = reviewModalLog.workLog.tasks[taskIndex];
    const ok = await confirmModal({
      title: 'Delete Task Item?',
      message: `Delete task "${taskToDelete?.title || 'item'}" from ${reviewModalLog.employee?.name}'s log?`,
      confirmText: 'Delete'
    });
    if (!ok) return;

    try {
      const res = await api(`/tasks/${reviewModalLog.workLog._id}/tasks/${taskIndex}`, {
        method: 'DELETE'
      });
      const updatedLog = res.log;
      setReviewModalLog({
        ...reviewModalLog,
        workLog: updatedLog
      });
      setOverviewList(overviewList.map(item => {
        if (item.workLog?._id === updatedLog._id) {
          return { ...item, workLog: updatedLog };
        }
        return item;
      }));
      setSuccessMsg('Task removed from work log.');
      setTimeout(() => setSuccessMsg(''), 4000);
      loadProjects();
    } catch (err) {
      setError(err.message);
    }
  };

  // Admin action: Save review & task updates
  const handleSaveReview = async () => {
    if (!reviewModalLog?.workLog?._id) return;
    setSavingReview(true);
    setError('');
    try {
      const updated = await api(`/tasks/${reviewModalLog.workLog._id}/review`, {
        method: 'PATCH',
        body: {
          reviewStatus: reviewStatusInput,
          adminRemarks: adminRemarksInput,
          tasks: reviewModalLog.workLog.tasks
        }
      });
      setOverviewList(overviewList.map(item => {
        if (item.workLog?._id === updated._id) {
          return { ...item, workLog: updated };
        }
        return item;
      }));
      setReviewModalLog(null);
      setSuccessMsg('Task review and changes saved successfully!');
      setTimeout(() => setSuccessMsg(''), 4000);
      loadProjects();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingReview(false);
    }
  };

  // Create Project handler (Admin or Employee)
  const handleCreateProjectSubmit = async (e) => {
    e?.preventDefault();
    if (!newProjectName.trim()) return;

    setSavingProject(true);
    setError('');
    try {
      const newProj = await api('/projects', {
        method: 'POST',
        body: {
          name: newProjectName.trim(),
          client: newProjectClient.trim(),
          description: newProjectDesc.trim(),
          status: newProjectStatus,
          assignedEmployees: newProjectAssignees
        }
      });
      setProjectsList(prev => {
        const filtered = prev.filter(p => p._id !== newProj._id);
        return [newProj, ...filtered];
      });
      setSelectedProjectForTask(newProj.name);
      setShowNewProjectModal(false);
      setNewProjectName('');
      setNewProjectClient('');
      setNewProjectDesc('');
      setNewProjectAssignees([]);
      setSuccessMsg(`Project "${newProj.name}" created successfully!`);
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingProject(false);
    }
  };

  // Toggle Project Status (Active <-> Completed)
  const handleToggleProjectStatus = async (project) => {
    const nextStatus = project.status === 'Completed' ? 'Active' : 'Completed';
    try {
      const updated = await api(`/projects/${project._id}`, {
        method: 'PATCH',
        body: { status: nextStatus }
      });
      setProjectsList(projectsList.map(p => p._id === updated._id ? { ...p, status: updated.status } : p));
      if (selectedProjectView?._id === project._id) {
        setSelectedProjectView({ ...selectedProjectView, status: updated.status });
        if (projectDetailedData?.project) {
          setProjectDetailedData({
            ...projectDetailedData,
            project: { ...projectDetailedData.project, status: updated.status }
          });
        }
      }
      setSuccessMsg(`Project marked as ${nextStatus}!`);
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      setError(err.message);
    }
  };

  // Start Editing Project (Admin / Manager)
  const handleStartEditProject = (proj, e) => {
    e?.stopPropagation();
    setEditingProject(proj);
    setEditProjectName(proj.name || '');
    setEditProjectClient(proj.client || '');
    setEditProjectDesc(proj.description || '');
    setEditProjectStatus(proj.status || 'Active');
    const assigneeIds = Array.isArray(proj.assignedEmployees)
      ? proj.assignedEmployees.map(emp => (typeof emp === 'object' ? emp._id : emp))
      : [];
    setEditProjectAssignees(assigneeIds);
  };

  // Submit Project Updates
  const handleUpdateProjectSubmit = async (e) => {
    e?.preventDefault();
    if (!editingProject?._id || !editProjectName.trim()) return;

    setSavingEditProject(true);
    setError('');
    try {
      const updated = await api(`/projects/${editingProject._id}`, {
        method: 'PATCH',
        body: {
          name: editProjectName.trim(),
          client: editProjectClient.trim(),
          description: editProjectDesc.trim(),
          status: editProjectStatus,
          assignedEmployees: editProjectAssignees
        }
      });
      setProjectsList(prev => prev.map(p => p._id === updated._id ? { ...p, ...updated, stats: p.stats } : p));
      if (selectedProjectView?._id === updated._id) {
        setSelectedProjectView(prev => ({ ...prev, ...updated }));
        if (projectDetailedData?.project) {
          setProjectDetailedData(prev => ({
            ...prev,
            project: { ...prev.project, ...updated }
          }));
        }
      }
      setEditingProject(null);
      setSuccessMsg(`Project "${updated.name}" updated successfully!`);
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingEditProject(false);
    }
  };

  // Delete Project (Admin only)
  const handleDeleteProject = async (proj, e) => {
    e?.stopPropagation();
    if (!proj?._id) return;
    const ok = await confirmModal({
      title: 'Delete Project?',
      message: `Are you sure you want to delete project "${proj.name}"? Existing tasks tagged under this project will retain their project name in history.`,
      confirmText: 'Delete Project'
    });
    if (!ok) return;

    try {
      await api(`/projects/${proj._id}`, { method: 'DELETE' });
      setProjectsList(prev => prev.filter(p => p._id !== proj._id));
      if (selectedProjectView?._id === proj._id) {
        setSelectedProjectView(null);
      }
      setSuccessMsg(`Project "${proj.name}" deleted successfully.`);
      setTimeout(() => setSuccessMsg(''), 4000);
    } catch (err) {
      setError(err.message);
    }
  };

  // Filtered projects for Project View
  const filteredProjectsForView = projectsList.filter(p => {
    if (projectStatusFilter !== 'All' && p.status !== projectStatusFilter) return false;
    if (projectSearch.trim()) {
      const q = projectSearch.toLowerCase();
      const matchName = p.name?.toLowerCase().includes(q);
      const matchClient = p.client?.toLowerCase().includes(q);
      if (!matchName && !matchClient) return false;
    }
    return true;
  });

  return (
    <>
      {/* Top Header & Tab Navigation */}
      <div className="row" style={{ alignItems: 'center' }}>
        <div>
          <h1>{activeTab === 'daily' ? (role === 'employee' ? 'My Daily Tasks & Work Log' : 'Daily Tasks & Work Log Review') : 'Project Analytics & Tracking'}</h1>
          <p className="sub">
            {activeTab === 'daily'
              ? 'Track, submit, and review daily tasks with project tags and hours.'
              : 'Inspect specific project history: exact days worked, total hours invested, and date-wise task details.'}
          </p>
        </div>

        {/* Tab Switcher & Create Project Button */}
        <div className="tools" style={{ alignItems: 'center' }}>
          <div style={{ display: 'inline-flex', background: '#eef3f7', padding: 3, borderRadius: 10 }}>
            <button
              type="button"
              className="btn"
              onClick={() => { setActiveTab('daily'); setSelectedProjectView(null); }}
              style={{
                border: 0,
                background: activeTab === 'daily' ? '#fff' : 'transparent',
                fontWeight: activeTab === 'daily' ? 600 : 400,
                padding: '6px 14px',
                fontSize: 13,
                boxShadow: activeTab === 'daily' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              <CalendarCheck size={15} color={activeTab === 'daily' ? '#1dbb8d' : '#6b7b8a'} /> Daily Logs
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setActiveTab('projects')}
              style={{
                border: 0,
                background: activeTab === 'projects' ? '#fff' : 'transparent',
                fontWeight: activeTab === 'projects' ? 600 : 400,
                padding: '6px 14px',
                fontSize: 13,
                boxShadow: activeTab === 'projects' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none'
              }}
            >
              <Folder size={15} color={activeTab === 'projects' ? '#2f80ed' : '#6b7b8a'} /> Projects & Tracking
            </button>
          </div>

          <button
            type="button"
            className="btn p"
            style={{ fontSize: 13, padding: '7px 12px' }}
            onClick={() => setShowNewProjectModal(true)}
          >
            <Plus size={15} /> {['superadmin', 'admin'].includes(role) ? 'Assign / New Project' : 'New Project'}
          </button>
        </div>
      </div>

      {error && <div className="err" role="alert" style={{ marginBottom: 14 }}>{error}</div>}
      {successMsg && (
        <div style={{ background: '#e2f6ec', color: '#118a52', padding: '10px 14px', borderRadius: 9, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Check size={18} /> {successMsg}
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 1: DAILY WORK LOGS VIEW                                               */}
      {/* ========================================================================= */}
      {activeTab === 'daily' && (
        <>
          {/* EMPLOYEE VIEW */}
          {role === 'employee' ? (
            <>
              {/* Date selection and status */}
              <div className="card" style={{ marginBottom: 14, background: '#f7fbf9' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div>
                      <span style={{ fontSize: 12, color: '#6b7b8a', display: 'block' }}>Viewing Date</span>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        style={{ width: 'auto', fontWeight: 600 }}
                      />
                    </div>
                    {myAttendance ? (
                      <span style={{ fontSize: 13, color: '#27ae60', marginTop: 12 }}>
                        • Present at {myAttendance.clockIn || '–'} {myAttendance.clockOut ? `· Day complete at ${myAttendance.clockOut}` : ''}
                      </span>
                    ) : (
                      <span style={{ fontSize: 13, color: '#6b7b8a', marginTop: 12 }}>• No clock-in recorded</span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 12, color: '#6b7b8a' }}>Submission & Review:</span>
                    {myLog?.submitted ? <Pill s={myLog.reviewStatus || 'Submitted'} /> : <Pill s="Draft" />}
                  </div>
                </div>

                {myLog?.adminRemarks && (
                  <div style={{ marginTop: 12, padding: '10px 12px', background: '#fff', border: '1px solid #dfeee9', borderRadius: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#1dbb8d', fontWeight: 600, fontSize: 12, marginBottom: 4 }}>
                      <MessageSquare size={15} /> Admin feedback ({myLog.reviewedBy?.name || 'Admin'}):
                    </div>
                    <p style={{ margin: 0, fontSize: 13, color: '#16222e' }}>{myLog.adminRemarks}</p>
                  </div>
                )}
              </div>

              {/* Submitted & Locked Alert Banner */}
              {Boolean(myLog?.submitted) && (
                <div style={{
                  marginBottom: 14,
                  padding: '12px 16px',
                  background: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: 8,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  color: '#166534',
                  fontSize: 13
                }}>
                  <Lock size={20} color="#16a34a" style={{ flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <b style={{ display: 'block', fontSize: 13, marginBottom: 2 }}>Daily Log Submitted & Locked</b>
                    Your tasks for {date} have been submitted for review. Edits and deletions are locked. If any project reassignments or corrections are needed, please contact your administrator.
                  </div>
                  <span className="pill green" style={{ whiteSpace: 'nowrap' }}>
                    Submitted
                  </span>
                </div>
              )}

              <div className="grid2 even">
                {/* LEFT: Task Input Form */}
                <Card
                  title={`1. Tasks completed (${myTasks.filter(t => t.status === 'Completed').length}/${myTasks.length} done)`}
                  right={
                    <span style={{ fontSize: 12, color: '#6b7b8a' }}>
                      Total: {myTasks.reduce((acc, t) => acc + (t.hours || 0), 0)} hrs
                    </span>
                  }
                >
                  {Boolean(myLog?.submitted) ? (
                    <div style={{
                      padding: '10px 14px',
                      background: '#f8fafc',
                      border: '1px dashed #cbd5e1',
                      borderRadius: 8,
                      marginBottom: 14,
                      fontSize: 12,
                      color: '#64748b',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8
                    }}>
                      <Lock size={15} color="#94a3b8" />
                      <span>Task adding and editing is locked because this day's work log has been submitted.</span>
                    </div>
                  ) : (
                    <form onSubmit={handleAddTask} style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
                      <ProjectSelect
                        value={selectedProjectForTask}
                        onChange={({ name }) => setSelectedProjectForTask(name)}
                        projects={projectsList}
                        onProjectCreated={(newProjName) => {
                          setProjectsList(prev => [{ name: newProjName, status: 'Active' }, ...prev]);
                        }}
                        placeholder="Select Project"
                        style={{ flex: '1 1 150px' }}
                      />
                      <input
                        style={{ flex: '2 1 180px' }}
                        placeholder={editingTaskIndex !== null ? "Edit task title..." : "What did you work on today?"}
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                      />
                      <input
                        type="number"
                        step="0.5"
                        min="0"
                        max="24"
                        placeholder="Hours"
                        style={{ width: 70 }}
                        value={newTaskHours}
                        onChange={(e) => setNewTaskHours(e.target.value)}
                      />
                      <select
                        style={{ width: 110 }}
                        value={newTaskStatus}
                        onChange={(e) => setNewTaskStatus(e.target.value)}
                      >
                        <option value="Completed">Completed</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Planned">Planned</option>
                      </select>
                      <button type="submit" className="btn p" style={{ padding: '8px 12px' }} disabled={!newTaskTitle.trim()}>
                        {editingTaskIndex !== null ? <><Check size={16} /> Update</> : <><Plus size={16} /> Add</>}
                      </button>
                      {editingTaskIndex !== null && (
                        <button type="button" className="btn" style={{ padding: '8px 12px' }} onClick={handleCancelEditTask}>
                          Cancel
                        </button>
                      )}
                    </form>
                  )}

                  {/* Tasks list */}
                  {myTasks.length === 0 ? (
                    <p style={{ color: '#6b7b8a', fontStyle: 'italic', margin: '14px 0' }}>
                      No tasks added for this day yet. Add your work items above!
                    </p>
                  ) : (
                    <div style={{ display: 'grid', gap: 8 }}>
                      {myTasks.map((task, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            padding: '10px 12px',
                            background: task.status === 'Completed' ? '#fbfdfc' : '#fff',
                            border: '1px solid #dfeee9',
                            borderRadius: 8
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 10,
                              flex: 1,
                              cursor: Boolean(myLog?.submitted) ? 'default' : 'pointer'
                            }}
                            onClick={() => !Boolean(myLog?.submitted) && handleToggleTask(idx)}
                            title={Boolean(myLog?.submitted) ? "Status locked (submitted)" : "Click to toggle status"}
                          >
                            <CheckCircle2
                              size={20}
                              color={task.status === 'Completed' ? '#27ae60' : task.status === 'In Progress' ? '#f2994a' : '#6b7b8a'}
                            />
                            <div>
                              <span style={{ fontSize: 13, fontWeight: 500, color: '#16222e' }}>
                                {task.title}
                              </span>
                              {task.projectName && (
                                <span style={{
                                  marginLeft: 8,
                                  fontSize: 11,
                                  background: '#e6f1ff',
                                  color: '#2f80ed',
                                  padding: '1px 7px',
                                  borderRadius: 4,
                                  fontWeight: 600,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4
                                }}>
                                  <Folder size={11} /> {task.projectName}
                                </span>
                              )}
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            {task.hours > 0 && <span style={{ fontSize: 12, color: '#6b7b8a' }}>{task.hours} hrs</span>}
                            <Pill s={task.status} />
                            {!Boolean(myLog?.submitted) && (
                              <>
                                <button
                                  type="button"
                                  className="icon-btn"
                                  onClick={() => handleStartEditTask(idx)}
                                  title="Edit task"
                                >
                                  <Pencil size={15} color="#2f80ed" />
                                </button>
                                <button
                                  type="button"
                                  className="icon-btn"
                                  onClick={() => handleRemoveTask(idx)}
                                  title="Delete task"
                                >
                                  <Trash2 size={15} color="#eb5757" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>

                {/* RIGHT: Daily Summary & Plan */}
                <Card title="2. Work summary & next day plan">
                  <div style={{ marginBottom: 14 }}>
                    <label style={{ fontWeight: 600, color: '#16222e' }}>
                      Plan for tomorrow / next work *
                    </label>
                    <textarea
                      placeholder="What are your goals or planned tasks for tomorrow / next working day?"
                      rows={3}
                      value={myNextPlan}
                      disabled={Boolean(myLog?.submitted)}
                      onChange={(e) => setMyNextPlan(e.target.value)}
                    />
                  </div>

                  <div style={{ marginBottom: 14 }}>
                    <label style={{ fontWeight: 600, color: '#16222e' }}>
                      Summary of today's work (Optional)
                    </label>
                    <textarea
                      placeholder="Any additional context, blockers, or details for the admin to review..."
                      rows={3}
                      value={mySummary}
                      disabled={Boolean(myLog?.submitted)}
                      onChange={(e) => setMySummary(e.target.value)}
                    />
                  </div>

                  {Boolean(myLog?.submitted) ? (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      marginTop: 18,
                      padding: '10px 14px',
                      background: '#f8fafc',
                      borderRadius: 8,
                      border: '1px solid #e2e8f0',
                      color: '#64748b',
                      fontSize: 13
                    }}>
                      <Lock size={16} color="#16a34a" />
                      <span>Log locked after submission. Contact an administrator if changes are required.</span>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 18 }}>
                      <button
                        type="button"
                        className="btn"
                        disabled={savingLog}
                        onClick={() => handleSaveTasks(false)}
                      >
                        <Save size={16} /> {savingLog ? 'Saving…' : 'Save draft'}
                      </button>
                      <button
                        type="button"
                        className="btn p"
                        disabled={savingLog || myTasks.length === 0}
                        onClick={() => handleSaveTasks(true)}
                      >
                        <CheckSquare size={16} /> {savingLog ? 'Submitting…' : 'Submit log for admin review'}
                      </button>
                    </div>
                  )}
                </Card>
              </div>

              {/* Task history table */}
              <div style={{ marginTop: 20 }}>
                <Card
                  title={`Task history (${myHistory.length} recorded)`}
                  right={
                    <span style={{ fontSize: 12, color: '#6b7b8a', display: 'flex', alignItems: 'center', gap: 5 }}>
                      <Clock size={14} color="#1dbb8d" /> All past work logs & tasks
                    </span>
                  }
                >
                  <div className="tw">
                    <table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Tasks & Projects</th>
                          <th>Plan for tomorrow</th>
                          <th>Hours</th>
                          <th>Status</th>
                          <th>Admin remarks</th>
                          <th style={{ textAlign: 'right' }}>Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {myHistory.length === 0 ? (
                          <tr><td colSpan={7} style={{ textAlign: 'center', padding: '16px 0', color: '#6b7b8a' }}>No past tasks recorded yet.</td></tr>
                        ) : (
                          myHistory.map((item) => (
                            <tr key={item._id} style={{ cursor: 'pointer' }} onClick={() => setDate(item.date)}>
                              <td><b>{item.date}</b></td>
                              <td>
                                <div>
                                  <b>{item.tasks?.filter(t => t.status === 'Completed').length || 0} done</b> / {item.tasks?.length || 0} total
                                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 3 }}>
                                    {Array.from(new Set(item.tasks?.map(t => t.projectName).filter(Boolean))).map(pName => (
                                      <span key={pName} style={{ fontSize: 10, background: '#e6f1ff', color: '#2f80ed', padding: '1px 5px', borderRadius: 4, fontWeight: 500 }}>
                                        {pName}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              </td>
                              <td style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {item.nextDayPlan || '–'}
                              </td>
                              <td>{item.workingHours ? formatHours(item.workingHours) : '–'}</td>
                              <td><Pill s={item.reviewStatus || (item.submitted ? 'Submitted' : 'Draft')} /></td>
                              <td>{item.adminRemarks || '–'}</td>
                              <td className="act" onClick={(e) => e.stopPropagation()}>
                                {item.submitted ? (
                                  <span style={{ fontSize: 12, color: '#64748b', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                    <Lock size={13} color="#94a3b8" /> Submitted (Locked)
                                  </span>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      className="btn"
                                      style={{ padding: '4px 8px', fontSize: 12 }}
                                      onClick={() => setDate(item.date)}
                                      title="Edit this day's tasks"
                                    >
                                      <Pencil size={13} /> Edit
                                    </button>
                                    <button
                                      type="button"
                                      className="icon-btn"
                                      style={{ padding: 4 }}
                                      title="Delete this day's log"
                                      onClick={async () => {
                                        const ok = await confirmModal({
                                          title: 'Delete Tasks for Date?',
                                          message: `Delete all tasks recorded for ${item.date}? This action cannot be undone.`,
                                          confirmText: 'Delete'
                                        });
                                        if (!ok) return;
                                        try {
                                          await api(`/tasks/${item._id}`, { method: 'DELETE' });
                                          setSuccessMsg(`Tasks for ${item.date} deleted.`);
                                          setTimeout(() => setSuccessMsg(''), 4000);
                                          loadEmployeeData(date);
                                        } catch (err) {
                                          setError(err.message);
                                        }
                                      }}
                                    >
                                      <Trash2 size={15} color="#eb5757" />
                                    </button>
                                  </>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </Card>
              </div>
            </>
          ) : (
            /* ADMIN / MANAGER REVIEW VIEW */
            <>
              {/* Admin filters */}
              <div className="row" style={{ marginTop: 8 }}>
                <div className="tools">
                  <div className="search">
                    <Search size={16} color="#6b7b8a" />
                    <input
                      placeholder="Search employee…"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <div>
                    <input
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      style={{ width: 'auto' }}
                      title="Select date to review"
                    />
                  </div>
                  <select value={projectOverviewFilter} onChange={(e) => setProjectOverviewFilter(e.target.value)}>
                    <option value="All">All projects</option>
                    {projectsList.map(p => <option key={p._id || p.name} value={p.name}>{p.name}</option>)}
                  </select>
                  <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)}>
                    <option value="All">All departments</option>
                    {[...new Set(overviewList.map(item => item.employee?.dept).filter(Boolean))].map(dept => (
                      <option key={dept} value={dept}>{dept}</option>
                    ))}
                  </select>
                  <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                    <option value="All">All review statuses</option>
                    <option value="Pending">Needs review (Pending)</option>
                    <option value="Reviewed">Reviewed</option>
                    <option value="Approved">Approved</option>
                    <option value="Needs Changes">Needs Changes</option>
                    <option value="Not Submitted">Not Submitted</option>
                  </select>
                </div>
              </div>

              {/* KPI Stats */}
              <div className="grid4" style={{ marginTop: 12 }}>
                <Stat icon={ListTodo} color="#2f80ed" label="Active employees" value={overviewList.length} />
                <Stat icon={CheckCircle2} color="#27ae60" label="Tasks submitted" value={overviewList.filter(item => item.workLog?.submitted).length} />
                <Stat icon={AlertCircle} color="#f2994a" label="Needs review" value={overviewList.filter(item => item.workLog?.submitted && item.workLog?.reviewStatus === 'Pending').length} />
                <Stat icon={Folder} color="#9b51e0" label="Active projects" value={projectsList.filter(p => p.status === 'Active').length} />
              </div>

              {/* Overview Table */}
              <div className="card" style={{ marginTop: 12 }}>
                <div className="card-h">
                  <h3>Employee Daily Work Logs · {date}</h3>
                  {projectOverviewFilter !== 'All' && (
                    <span style={{ fontSize: 12, background: '#e6f1ff', color: '#2f80ed', padding: '3px 9px', borderRadius: 6, fontWeight: 600 }}>
                      Filtered: {projectOverviewFilter}
                    </span>
                  )}
                </div>
                <div className="tw">
                  <table>
                    <thead>
                      <tr>
                        <th>Employee</th>
                        <th>Department</th>
                        <th>Attendance</th>
                        <th>Tasks & Projects</th>
                        <th>Plan for tomorrow</th>
                        <th>Review status</th>
                        <th>Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {overviewList.length === 0 ? (
                        <tr><td colSpan={7}>No employees found for this date.</td></tr>
                      ) : (
                        overviewList
                          .filter(item => {
                            if (deptFilter !== 'All' && item.employee?.dept !== deptFilter) return false;
                            if (statusFilter !== 'All') {
                              if (statusFilter === 'Not Submitted' && item.workLog?.submitted) return false;
                              if (statusFilter !== 'Not Submitted' && item.workLog?.reviewStatus !== statusFilter) return false;
                            }
                            if (searchQuery.trim()) {
                              const q = searchQuery.toLowerCase();
                              const name = item.employee?.name?.toLowerCase() || '';
                              const email = item.employee?.email?.toLowerCase() || '';
                              if (!name.includes(q) && !email.includes(q)) return false;
                            }
                            return true;
                          })
                          .map((item, index) => {
                            const emp = item.employee;
                            const log = item.workLog;
                            const att = item.attendance;
                            const completedTasks = log?.tasks?.filter(t => t.status === 'Completed') || [];

                            return (
                              <tr key={emp._id}>
                                <td>
                                  <span
                                    className="av"
                                    style={{
                                      background: COLORS[index % COLORS.length] + '22',
                                      color: COLORS[index % COLORS.length]
                                    }}
                                  >
                                    {emp.name.split(' ').map(n => n[0]).slice(0, 2).join('')}
                                  </span>
                                  <b>{emp.name}</b>
                                  <small style={{ display: 'block', color: '#6b7b8a' }}>{emp.role}</small>
                                </td>
                                <td>{emp.dept}</td>
                                <td>
                                  {att ? (
                                    <div>
                                      <span style={{ fontSize: 13 }}>{att.clockIn || '–'} → {att.clockOut || 'Present'}</span>
                                      <small style={{ display: 'block', color: '#6b7b8a' }}>
                                        {att.hours ? formatHours(att.hours) : 'Active'}
                                      </small>
                                    </div>
                                  ) : (
                                    <Pill s="Not marked" />
                                  )}
                                </td>
                                <td>
                                  {log ? (
                                    <div>
                                      <b>{completedTasks.length} done</b> / {log.tasks?.length || 0} total
                                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                                        {Array.from(new Set(log.tasks?.map(t => t.projectName).filter(Boolean))).map(pName => (
                                          <span key={pName} style={{ fontSize: 10, background: '#e6f1ff', color: '#2f80ed', padding: '1px 6px', borderRadius: 4, fontWeight: 600 }}>
                                            {pName}
                                          </span>
                                        ))}
                                      </div>
                                    </div>
                                  ) : (
                                    <span style={{ color: '#6b7b8a' }}>–</span>
                                  )}
                                </td>
                                <td style={{ maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {log?.nextDayPlan ? log.nextDayPlan : <span style={{ color: '#6b7b8a' }}>–</span>}
                                </td>
                                <td>
                                  {log?.submitted ? <Pill s={log.reviewStatus || 'Submitted'} /> : <Pill s="Not Submitted" />}
                                </td>
                                <td className="act">
                                  {log ? (
                                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                      <button
                                        className="btn"
                                        style={{ padding: '6px 12px', fontSize: 13 }}
                                        onClick={() => handleOpenReview(item)}
                                      >
                                        <Eye size={15} /> Review
                                      </button>
                                      {['superadmin', 'admin'].includes(role) && (
                                        <button
                                          type="button"
                                          className="icon-btn"
                                          style={{ padding: '6px', color: '#eb5757', border: '1px solid #fed7d7', borderRadius: 8 }}
                                          title={`Delete ${emp.name}'s task log for ${date}`}
                                          onClick={() => handleAdminDeleteLog(log._id, emp.name)}
                                        >
                                          <Trash2 size={15} color="#eb5757" />
                                        </button>
                                      )}
                                    </div>
                                  ) : (
                                    <small style={{ color: '#6b7b8a' }}>No tasks</small>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: PROJECTS ANALYTICS & SPECIFIC PROJECT BREAKDOWN                    */}
      {/* ========================================================================= */}
      {activeTab === 'projects' && (
        <>
          {/* If inspecting a specific project */}
          {selectedProjectView ? (
            <div>
              <div style={{ marginBottom: 14 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setSelectedProjectView(null)}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 12 }}
                >
                  <ArrowLeft size={16} /> Back to all projects
                </button>
              </div>

              {/* Project KPI Banner */}
              <div className="card" style={{ marginBottom: 16, borderLeft: '4px solid #2f80ed' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
                      <h2 style={{ margin: 0, fontSize: 22 }}>{selectedProjectView.name}</h2>
                      <Pill s={selectedProjectView.status} />
                    </div>
                    {selectedProjectView.client && (
                      <p style={{ margin: '2px 0 6px', color: '#6b7b8a', fontSize: 13 }}>
                        Client: <b>{selectedProjectView.client}</b>
                      </p>
                    )}
                    {selectedProjectView.description && (
                      <p style={{ margin: 0, color: '#334155', fontSize: 13, maxWidth: 650 }}>
                        {selectedProjectView.description}
                      </p>
                    )}
                  </div>

                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                    {['admin', 'manager'].includes(role) && (
                      <button
                        type="button"
                        className="btn"
                        onClick={(e) => handleStartEditProject(selectedProjectView, e)}
                        title="Edit project & assignments"
                      >
                        <Pencil size={15} color="#2f80ed" /> Edit Project
                      </button>
                    )}
                    {['superadmin', 'admin'].includes(role) && (
                      <button
                        type="button"
                        className="btn"
                        style={{ color: '#eb5757', borderColor: '#fde7e7', background: '#fdf2f2' }}
                        onClick={(e) => handleDeleteProject(selectedProjectView, e)}
                        title="Delete project"
                      >
                        <Trash2 size={15} color="#eb5757" /> Delete
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn"
                      onClick={() => handleToggleProjectStatus(selectedProjectView)}
                      style={{
                        background: selectedProjectView.status === 'Completed' ? '#e2f6ec' : '#fff',
                        borderColor: selectedProjectView.status === 'Completed' ? '#118a52' : '#dfeee9',
                        color: selectedProjectView.status === 'Completed' ? '#118a52' : '#16222e'
                      }}
                    >
                      <CheckCircle2 size={16} color={selectedProjectView.status === 'Completed' ? '#118a52' : '#6b7b8a'} />
                      {selectedProjectView.status === 'Completed' ? 'Completed (Click to Reopen)' : 'Mark as Completed'}
                    </button>
                  </div>
                </div>

                {/* Metrics ribbon */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))',
                  gap: 12,
                  marginTop: 18,
                  paddingTop: 16,
                  borderTop: '1px solid #dfeee9'
                }}>
                  <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 10 }}>
                    <small style={{ color: '#64748b', display: 'block', textTransform: 'uppercase', fontSize: 11, fontWeight: 600 }}>Total Days Worked</small>
                    <b style={{ fontSize: 24, color: '#2f80ed' }}>{projectDetailedData?.stats?.totalDays || 0} days</b>
                  </div>
                  <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 10 }}>
                    <small style={{ color: '#64748b', display: 'block', textTransform: 'uppercase', fontSize: 11, fontWeight: 600 }}>Total Hours Logged</small>
                    <b style={{ fontSize: 24, color: '#1dbb8d' }}>{projectDetailedData?.stats?.totalHours || 0} hrs</b>
                  </div>
                  <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 10 }}>
                    <small style={{ color: '#64748b', display: 'block', textTransform: 'uppercase', fontSize: 11, fontWeight: 600 }}>Tasks Completed</small>
                    <b style={{ fontSize: 24, color: '#27ae60' }}>
                      {projectDetailedData?.stats?.completedTasks || 0} / {projectDetailedData?.stats?.totalTasks || 0}
                    </b>
                  </div>
                  <div style={{ background: '#f8fafc', padding: '12px 14px', borderRadius: 10 }}>
                    <small style={{ color: '#64748b', display: 'block', textTransform: 'uppercase', fontSize: 11, fontWeight: 600 }}>Team Contributors</small>
                    <b style={{ fontSize: 24, color: '#9b51e0' }}>{projectDetailedData?.stats?.employeeCount || 0} people</b>
                  </div>
                </div>
              </div>

              {/* Date-wise Detailed Tasks Breakdown Table */}
              <div className="card">
                <div className="card-h">
                  <h3>Date-wise Task History · {selectedProjectView.name}</h3>
                  <span style={{ fontSize: 12, color: '#6b7b8a' }}>
                    Every single task logged on this project with dates and employees
                  </span>
                </div>

                {loadingProjectDetails ? (
                  <p style={{ color: '#6b7b8a', padding: '20px 0' }}>Loading project tasks breakdown…</p>
                ) : (!projectDetailedData?.tasks || projectDetailedData.tasks.length === 0) ? (
                  <p style={{ color: '#6b7b8a', fontStyle: 'italic', padding: '20px 0', textAlign: 'center' }}>
                    No tasks have been tagged under this project yet. Add tasks from My Tasks or Day Complete!
                  </p>
                ) : (
                  <div className="tw">
                    <table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Employee</th>
                          <th>Task Title & Context</th>
                          <th>Hours</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {projectDetailedData.tasks.map((task) => (
                          <tr key={task._id}>
                            <td style={{ whiteSpace: 'nowrap' }}>
                              <b>{task.date}</b>
                            </td>
                            <td>
                              <b>{task.employee?.name || 'Employee'}</b>
                              <small style={{ display: 'block', color: '#6b7b8a' }}>{task.employee?.role || task.employee?.dept}</small>
                            </td>
                            <td>
                              <span style={{ fontSize: 13, fontWeight: 500, color: '#16222e' }}>{task.title}</span>
                              {task.description && (
                                <small style={{ display: 'block', color: '#6b7b8a', marginTop: 2 }}>{task.description}</small>
                              )}
                            </td>
                            <td>{task.hours > 0 ? `${task.hours} hrs` : '–'}</td>
                            <td><Pill s={task.status} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* All Projects Grid & Overview */
            <>
              {/* Search & Filters */}
              <div className="row">
                <div className="tools">
                  <div className="search">
                    <Search size={16} color="#6b7b8a" />
                    <input
                      placeholder="Search project or client…"
                      value={projectSearch}
                      onChange={(e) => setProjectSearch(e.target.value)}
                    />
                  </div>
                  <select value={projectStatusFilter} onChange={(e) => setProjectStatusFilter(e.target.value)}>
                    <option value="All">All statuses</option>
                    <option value="Active">Active projects</option>
                    <option value="Completed">Completed projects</option>
                    <option value="On Hold">On Hold</option>
                  </select>
                </div>
              </div>

              {/* Projects Grid */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                gap: 14,
                marginTop: 14
              }}>
                {filteredProjectsForView.length === 0 ? (
                  <div className="card" style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '36px 20px', color: '#6b7b8a' }}>
                    <Folder size={36} color="#b5d5cb" style={{ margin: '0 auto 10px', display: 'block' }} />
                    <h4 style={{ margin: '0 0 6px', color: '#16222e' }}>No projects found</h4>
                    <p style={{ margin: '0 0 16px', fontSize: 13 }}>Create your first project or adjust search filters to get started.</p>
                    <button type="button" className="btn p" onClick={() => setShowNewProjectModal(true)}>
                      <Plus size={15} /> Create new project
                    </button>
                  </div>
                ) : (
                  filteredProjectsForView.map(proj => {
                    const stats = proj.stats || {};
                    return (
                      <div
                        key={proj._id}
                        className="card"
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          borderTop: proj.status === 'Completed' ? '3px solid #118a52' : proj.status === 'On Hold' ? '3px solid #f2994a' : '3px solid #2f80ed',
                          cursor: 'pointer',
                          transition: 'transform 0.15s, box-shadow 0.15s'
                        }}
                        onClick={() => setSelectedProjectView(proj)}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform = 'translateY(-2px)';
                          e.currentTarget.style.boxShadow = '0 8px 20px rgba(0,0,0,0.08)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = 'translateY(0)';
                          e.currentTarget.style.boxShadow = '0 1px 3px rgba(47,128,237,.06)';
                        }}
                      >
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 8 }}>
                            <h3 style={{ fontSize: 16, margin: 0, color: '#16222e' }}>{proj.name}</h3>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <Pill s={proj.status} />
                              {['admin', 'manager'].includes(role) && (
                                <button
                                  type="button"
                                  className="icon-btn"
                                  style={{ padding: 4 }}
                                  title="Edit project & assignments"
                                  onClick={(e) => handleStartEditProject(proj, e)}
                                >
                                  <Pencil size={14} color="#2f80ed" />
                                </button>
                              )}
                              {['superadmin', 'admin'].includes(role) && (
                                <button
                                  type="button"
                                  className="icon-btn"
                                  style={{ padding: 4 }}
                                  title="Delete project"
                                  onClick={(e) => handleDeleteProject(proj, e)}
                                >
                                  <Trash2 size={14} color="#eb5757" />
                                </button>
                              )}
                            </div>
                          </div>

                          {proj.client && (
                            <small style={{ display: 'block', color: '#64748b', marginBottom: 8, fontSize: 12 }}>
                              Client: <b>{proj.client}</b>
                            </small>
                          )}

                          {proj.description && (
                            <p style={{
                              margin: '0 0 12px',
                              color: '#6b7b8a',
                              fontSize: 12,
                              lineHeight: 1.45,
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden'
                            }}>
                              {proj.description}
                            </p>
                          )}
                        </div>

                        {/* Stats chips */}
                        <div>
                          <div style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(2, 1fr)',
                            gap: 8,
                            padding: '10px 0',
                            borderTop: '1px solid #dfeee9',
                            borderBottom: '1px solid #dfeee9',
                            margin: '8px 0 12px',
                            fontSize: 12
                          }}>
                            <div>
                              <span style={{ color: '#6b7b8a', display: 'block' }}>Days worked</span>
                              <b style={{ color: '#2f80ed', fontSize: 14 }}>{stats.totalDays || 0} days</b>
                            </div>
                            <div>
                              <span style={{ color: '#6b7b8a', display: 'block' }}>Total hours</span>
                              <b style={{ color: '#1dbb8d', fontSize: 14 }}>{stats.totalHours || 0} hrs</b>
                            </div>
                            <div>
                              <span style={{ color: '#6b7b8a', display: 'block' }}>Tasks done</span>
                              <b>{stats.completedCount || 0} / {stats.taskCount || 0}</b>
                            </div>
                            <div>
                              <span style={{ color: '#6b7b8a', display: 'block' }}>Team size</span>
                              <b>{stats.employeeCount || (proj.assignedEmployees?.length || 0)} members</b>
                            </div>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <span style={{ fontSize: 12, color: '#2f80ed', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              View date-wise tasks →
                            </span>
                            <button
                              type="button"
                              className="btn"
                              style={{ padding: '4px 8px', fontSize: 11 }}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleToggleProjectStatus(proj);
                              }}
                            >
                              {proj.status === 'Completed' ? 'Reopen' : 'Mark done'}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </>
      )}

      {/* ========================================================================= */}
      {/* REVIEW MODAL (Admin & Manager)                                           */}
      {/* ========================================================================= */}
      {reviewModalLog && (
        <Modal
          title={`Review daily tasks: ${reviewModalLog.employee?.name}`}
          onClose={() => setReviewModalLog(null)}
          className="audit-modal"
        >
          <div style={{ display: 'grid', gap: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f7f9fc', padding: '12px 16px', borderRadius: 10, border: '1px solid #dfeee9', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <b style={{ fontSize: 16 }}>{reviewModalLog.employee?.name}</b>
                <small style={{ display: 'block', color: '#6b7b8a' }}>{reviewModalLog.employee?.role} · {reviewModalLog.employee?.dept}</small>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: 13, display: 'block' }}>Date: <b>{date}</b></span>
                <small style={{ color: '#6b7b8a' }}>
                  Clock-in: {reviewModalLog.attendance?.clockIn || '–'} · Complete: {reviewModalLog.attendance?.clockOut || '–'} ({reviewModalLog.attendance?.hours || 0} hrs)
                </small>
              </div>
            </div>

            {/* Tasks section */}
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <h4 style={{ margin: 0, fontSize: 14 }}>1. Tasks completed today</h4>
                {['superadmin', 'admin'].includes(role) && reviewModalLog.workLog?.tasks?.length > 0 && (
                  <small style={{ color: '#6b7b8a' }}>Click trash to remove task</small>
                )}
              </div>
              {(!reviewModalLog.workLog?.tasks || reviewModalLog.workLog.tasks.length === 0) ? (
                <p style={{ color: '#6b7b8a', fontStyle: 'italic' }}>No tasks listed.</p>
              ) : (
                <div style={{ display: 'grid', gap: 6 }}>
                  {reviewModalLog.workLog.tasks.map((task, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '9px 12px',
                        background: '#fff',
                        border: '1px solid #dfeee9',
                        borderRadius: 8
                      }}
                    >
                      {adminEditingTaskIndex === idx ? (
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                          <ProjectSelect
                            value={adminTaskProject}
                            onChange={({ name }) => setAdminTaskProject(name)}
                            projects={projectsList}
                            placeholder="Select Project"
                            style={{ flex: '1 1 140px' }}
                          />
                          <input
                            style={{ flex: '2 1 160px', padding: '6px 8px', fontSize: 13 }}
                            value={adminTaskTitle}
                            onChange={(e) => setAdminTaskTitle(e.target.value)}
                            placeholder="Task title"
                          />
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            max="24"
                            style={{ width: 65, padding: '6px 8px', fontSize: 13 }}
                            value={adminTaskHours}
                            onChange={(e) => setAdminTaskHours(e.target.value)}
                            placeholder="Hrs"
                          />
                          <select
                            style={{ width: 110, padding: '6px 8px', fontSize: 12 }}
                            value={adminTaskStatus}
                            onChange={(e) => setAdminTaskStatus(e.target.value)}
                          >
                            <option value="Completed">Completed</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Planned">Planned</option>
                          </select>
                          <button
                            type="button"
                            className="btn p"
                            style={{ padding: '6px 10px', fontSize: 12 }}
                            onClick={() => {
                              const updatedTasks = reviewModalLog.workLog.tasks.map((t, i) => i === idx ? {
                                ...t,
                                title: adminTaskTitle.trim() || t.title,
                                projectName: adminTaskProject.trim(),
                                hours: adminTaskHours ? Number(adminTaskHours) : 0,
                                status: adminTaskStatus
                              } : t);
                              setReviewModalLog({
                                ...reviewModalLog,
                                workLog: { ...reviewModalLog.workLog, tasks: updatedTasks }
                              });
                              setAdminEditingTaskIndex(null);
                            }}
                          >
                            <Check size={14} /> Update
                          </button>
                          <button
                            type="button"
                            className="btn"
                            style={{ padding: '6px 10px', fontSize: 12 }}
                            onClick={() => setAdminEditingTaskIndex(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }}>
                            <CheckCircle2
                              size={18}
                              color={task.status === 'Completed' ? '#27ae60' : '#f2994a'}
                            />
                            <div>
                              <span style={{ fontSize: 13, fontWeight: 500 }}>{task.title}</span>
                              {task.projectName && (
                                <span style={{
                                  marginLeft: 8,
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
                            {task.hours > 0 && <small style={{ color: '#6b7b8a' }}>{task.hours} hrs</small>}
                            <Pill s={task.status} />
                            {['admin', 'manager'].includes(role) && (
                              <button
                                type="button"
                                className="icon-btn"
                                style={{ padding: 4 }}
                                title="Edit this task (change project or details)"
                                onClick={() => {
                                  setAdminEditingTaskIndex(idx);
                                  setAdminTaskTitle(task.title || '');
                                  setAdminTaskProject(task.projectName || '');
                                  setAdminTaskHours(task.hours ? String(task.hours) : '');
                                  setAdminTaskStatus(task.status || 'Completed');
                                }}
                              >
                                <Pencil size={14} color="#2f80ed" />
                              </button>
                            )}
                            {['superadmin', 'admin'].includes(role) && (
                              <button
                                type="button"
                                className="icon-btn"
                                style={{ padding: 4 }}
                                title="Delete this task item"
                                onClick={() => handleAdminDeleteTaskItem(idx)}
                              >
                                <Trash2 size={14} color="#eb5757" />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Next Day Plan */}
            <div style={{ background: '#fcfdfd', border: '1px solid #dfeee9', borderRadius: 9, padding: '12px 14px' }}>
              <h4 style={{ margin: '0 0 6px', fontSize: 13, color: '#1dbb8d' }}>
                2. Plan for tomorrow / next steps
              </h4>
              <p style={{ margin: 0, fontSize: 13, color: '#16222e', whiteSpace: 'pre-wrap' }}>
                {reviewModalLog.workLog?.nextDayPlan || 'No upcoming plan specified.'}
              </p>
            </div>

            {/* Work Summary if any */}
            {reviewModalLog.workLog?.summary && (
              <div style={{ background: '#f7f9fc', border: '1px solid #dfeee9', borderRadius: 9, padding: '12px 14px' }}>
                <h4 style={{ margin: '0 0 6px', fontSize: 13, color: '#6b7b8a' }}>Work summary & notes</h4>
                <p style={{ margin: 0, fontSize: 13, whiteSpace: 'pre-wrap' }}>
                  {reviewModalLog.workLog.summary}
                </p>
              </div>
            )}

            {/* Admin Review Action Box */}
            <div style={{ borderTop: '1px solid #dfeee9', paddingTop: 14 }}>
              <h4 style={{ margin: '0 0 10px', fontSize: 14 }}>Admin review & feedback</h4>
              <label>Review Decision</label>
              <select
                value={reviewStatusInput}
                onChange={(e) => setReviewStatusInput(e.target.value)}
                style={{ marginBottom: 10 }}
              >
                <option value="Reviewed">Reviewed</option>
                <option value="Approved">Approved</option>
                <option value="Needs Changes">Needs Changes</option>
              </select>

              <label>Remarks / Feedback for employee</label>
              <textarea
                placeholder="Write feedback, praise, or next instructions for the employee..."
                rows={3}
                value={adminRemarksInput}
                onChange={(e) => setAdminRemarksInput(e.target.value)}
              />
            </div>

            <div className="modal-f" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              {['superadmin', 'admin'].includes(role) ? (
                <button
                  type="button"
                  className="btn"
                  style={{ color: '#eb5757', borderColor: '#fde7e7', background: '#fdf2f2' }}
                  disabled={savingReview}
                  onClick={() => handleAdminDeleteLog(reviewModalLog.workLog._id, reviewModalLog.employee?.name)}
                >
                  <Trash2 size={15} color="#eb5757" /> Delete entire log
                </button>
              ) : <div />}

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn"
                  disabled={savingReview}
                  onClick={() => setReviewModalLog(null)}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="btn p"
                  disabled={savingReview}
                  onClick={handleSaveReview}
                >
                  {savingReview ? 'Saving review…' : 'Save review'}
                </button>
              </div>
            </div>
          </div>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* CREATE NEW PROJECT MODAL                                                  */}
      {/* ========================================================================= */}
      {showNewProjectModal && (
        <Modal
          title={['superadmin', 'admin'].includes(role) ? "Assign / Create New Project" : "Create New Project"}
          onClose={() => setShowNewProjectModal(false)}
        >
          <form onSubmit={handleCreateProjectSubmit}>
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontWeight: 600 }}>Project Name *</label>
              <input
                required
                placeholder="e.g. Overseas Client Website"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label>Client Name (Optional)</label>
              <input
                placeholder="e.g. Overseas Global Ltd"
                value={newProjectClient}
                onChange={(e) => setNewProjectClient(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label>Description / Scope (Optional)</label>
              <textarea
                rows={2}
                placeholder="Brief project goals or key deliverables..."
                value={newProjectDesc}
                onChange={(e) => setNewProjectDesc(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label>Project Status</label>
              <select value={newProjectStatus} onChange={(e) => setNewProjectStatus(e.target.value)}>
                <option value="Active">Active</option>
                <option value="On Hold">On Hold</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            {/* If Admin / Manager: Assign employees */}
            {['admin', 'manager'].includes(role) && allEmployeesList.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <label style={{ fontWeight: 600 }}>Assign Team Members</label>
                <div style={{
                  maxHeight: 130,
                  overflowY: 'auto',
                  border: '1px solid #dfeee9',
                  borderRadius: 8,
                  padding: 8,
                  background: '#fcfdfd'
                }}>
                  {allEmployeesList.map(emp => {
                    const isChecked = newProjectAssignees.includes(emp._id);
                    return (
                      <label
                        key={emp._id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          margin: '4px 0',
                          fontSize: 13,
                          cursor: 'pointer'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setNewProjectAssignees([...newProjectAssignees, emp._id]);
                            } else {
                              setNewProjectAssignees(newProjectAssignees.filter(id => id !== emp._id));
                            }
                          }}
                          style={{ width: 'auto' }}
                        />
                        <span><b>{emp.name}</b> <small style={{ color: '#6b7b8a' }}>({emp.role})</small></span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="modal-f">
              <button
                type="button"
                className="btn"
                onClick={() => setShowNewProjectModal(false)}
                disabled={savingProject}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn p"
                disabled={savingProject || !newProjectName.trim()}
              >
                {savingProject ? 'Creating…' : 'Create Project'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* EDIT PROJECT MODAL (Admin & Manager)                                      */}
      {/* ========================================================================= */}
      {editingProject && (
        <Modal
          title={`Edit Project: ${editingProject.name}`}
          onClose={() => setEditingProject(null)}
        >
          <form onSubmit={handleUpdateProjectSubmit}>
            <div style={{ marginBottom: 12 }}>
              <label style={{ fontWeight: 600 }}>Project Name *</label>
              <input
                required
                placeholder="e.g. Overseas Client Website"
                value={editProjectName}
                onChange={(e) => setEditProjectName(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label>Client Name (Optional)</label>
              <input
                placeholder="e.g. Overseas Global Ltd"
                value={editProjectClient}
                onChange={(e) => setEditProjectClient(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label>Description / Scope (Optional)</label>
              <textarea
                rows={2}
                placeholder="Brief project goals or key deliverables..."
                value={editProjectDesc}
                onChange={(e) => setEditProjectDesc(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label>Project Status</label>
              <select value={editProjectStatus} onChange={(e) => setEditProjectStatus(e.target.value)}>
                <option value="Active">Active</option>
                <option value="On Hold">On Hold</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            {/* Assign / Reassign team members */}
            {allEmployeesList.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <label style={{ fontWeight: 600, margin: 0 }}>Assign Team Members</label>
                  <small style={{ color: '#6b7b8a' }}>{editProjectAssignees.length} assigned</small>
                </div>
                <div style={{
                  maxHeight: 140,
                  overflowY: 'auto',
                  border: '1px solid #dfeee9',
                  borderRadius: 8,
                  padding: 8,
                  background: '#fcfdfd'
                }}>
                  {allEmployeesList.map(emp => {
                    const isChecked = editProjectAssignees.includes(emp._id);
                    return (
                      <label
                        key={emp._id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          margin: '4px 0',
                          fontSize: 13,
                          cursor: 'pointer'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setEditProjectAssignees([...editProjectAssignees, emp._id]);
                            } else {
                              setEditProjectAssignees(editProjectAssignees.filter(id => id !== emp._id));
                            }
                          }}
                          style={{ width: 'auto' }}
                        />
                        <span><b>{emp.name}</b> <small style={{ color: '#6b7b8a' }}>({emp.role} · {emp.dept})</small></span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="modal-f">
              <button
                type="button"
                className="btn"
                onClick={() => setEditingProject(null)}
                disabled={savingEditProject}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn p"
                disabled={savingEditProject || !editProjectName.trim()}
              >
                {savingEditProject ? 'Saving changes…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
