import { useEffect, useState } from 'react';
import {
  ShieldCheck, Crown, User, Briefcase, Plus, Trash2, Pencil,
  Search, Check, AlertCircle, Info, Lock, KeyRound
} from 'lucide-react';
import { api } from '../api.js';
import { confirmModal } from '../confirm.jsx';
import { Card, Modal, COLORS } from '../ui.jsx';

export const RoleBadge = ({ role }) => {
  if (role === 'superadmin') {
    return (
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '3px 10px',
        borderRadius: 20,
        fontSize: 12,
        fontWeight: 700,
        background: '#fef3c7',
        color: '#b45309',
        border: '1px solid #fde68a'
      }}>
        <Crown size={14} color="#b45309" /> Super Admin (CEO)
      </span>
    );
  }
  if (role === 'admin') {
    return (
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '3px 10px',
        borderRadius: 20,
        fontSize: 12,
        fontWeight: 600,
        background: '#e0f2fe',
        color: '#0369a1',
        border: '1px solid #bae6fd'
      }}>
        <ShieldCheck size={14} color="#0284c7" /> Admin (HR / Ops)
      </span>
    );
  }
  if (role === 'manager') {
    return (
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '3px 10px',
        borderRadius: 20,
        fontSize: 12,
        fontWeight: 600,
        background: '#fff7ed',
        color: '#c2410c',
        border: '1px solid #fed7aa'
      }}>
        <Briefcase size={14} color="#ea580c" /> Manager
      </span>
    );
  }
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      padding: '3px 10px',
      borderRadius: 20,
      fontSize: 12,
      fontWeight: 500,
      background: '#f1f5f9',
      color: '#475569',
      border: '1px solid #e2e8f0'
    }}>
      <User size={13} color="#64748b" /> Employee
    </span>
  );
};

export default function UsersPage({ role, currentUser }) {
  const isSuperAdmin = role === 'superadmin' || ['ayushprajapati45576@gmail.com', 'admin@cc.com'].includes(currentUser?.email);

  const [users, setUsers] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');

  // Change Role Modal
  const [roleModalUser, setRoleModalUser] = useState(null);
  const [selectedNewRole, setSelectedNewRole] = useState('admin');
  const [roleModalPassword, setRoleModalPassword] = useState('');
  const [savingRole, setSavingRole] = useState(false);

  // Create User Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createEmail, setCreateEmail] = useState('');
  const [createPassword, setCreatePassword] = useState('');
  const [createRole, setCreateRole] = useState('admin');
  const [createEmployeeId, setCreateEmployeeId] = useState('');
  const [creatingUser, setCreatingUser] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [usersData, empsData] = await Promise.all([
        api('/users'),
        api('/employees').catch(() => [])
      ]);
      setUsers(usersData || []);
      setEmployees(empsData || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Open Change Role Modal
  const handleOpenChangeRole = (user) => {
    setRoleModalUser(user);
    const defaultRole = user.role || (user.employee?.dept === 'People' || user.employee?.role?.toLowerCase().includes('hr') ? 'admin' : 'employee');
    setSelectedNewRole(defaultRole);
    setRoleModalPassword('');
  };

  // Submit Role Change
  const handleSaveRole = async (e) => {
    e?.preventDefault();
    if (!roleModalUser?._id) return;

    setSavingRole(true);
    setError('');
    try {
      const updated = await api(`/users/${roleModalUser._id}/role`, {
        method: 'PATCH',
        body: {
          role: selectedNewRole,
          password: roleModalPassword.trim() || undefined
        }
      });
      setUsers(users.map(u => (u._id === updated._id || u.email === updated.email) ? { ...u, ...updated, role: updated.role, hasLogin: true } : u));
      setRoleModalUser(null);
      setSuccessMsg(`Role for ${updated.name} updated to ${updated.role === 'admin' ? 'Admin (HR / Operations)' : updated.role}!`);
      setTimeout(() => setSuccessMsg(''), 4000);
      loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingRole(false);
    }
  };

  // Delete User Login
  const handleDeleteUser = async (user) => {
    if (user.role === 'superadmin') {
      setError('Super Admin account cannot be deleted.');
      return;
    }
    const ok = await confirmModal({
      title: 'Delete User Account?',
      message: `Delete login credentials for ${user.name} (${user.email})? The employee profile will remain intact.`,
      confirmText: 'Delete User'
    });
    if (!ok) return;

    try {
      await api(`/users/${user._id}`, { method: 'DELETE' });
      setUsers(users.filter(u => u._id !== user._id));
      setSuccessMsg(`User login for ${user.name} deleted.`);
      setTimeout(() => setSuccessMsg(''), 4000);
      loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  // Create User Submit
  const handleCreateUserSubmit = async (e) => {
    e?.preventDefault();
    if (!createName.trim() || !createEmail.trim() || !createPassword.trim()) return;

    setCreatingUser(true);
    setError('');
    try {
      const newUser = await api('/users', {
        method: 'POST',
        body: {
          name: createName.trim(),
          email: createEmail.trim(),
          password: createPassword,
          role: createRole,
          employeeId: createEmployeeId || undefined
        }
      });
      setUsers([newUser, ...users]);
      setShowCreateModal(false);
      setCreateName('');
      setCreateEmail('');
      setCreatePassword('');
      setCreateRole('admin');
      setCreateEmployeeId('');
      setSuccessMsg(`User login for ${newUser.name} created successfully!`);
      setTimeout(() => setSuccessMsg(''), 4000);
      loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreatingUser(false);
    }
  };

  // Handle employee pick in create modal
  const handlePickEmployee = (empId) => {
    setCreateEmployeeId(empId);
    if (!empId) return;
    const emp = employees.find(e => e._id === empId);
    if (emp) {
      setCreateName(emp.name);
      setCreateEmail(emp.email || '');
      if (emp.dept === 'People' || emp.role?.toLowerCase().includes('hr')) {
        setCreateRole('admin');
      }
    }
  };

  // Filtered users
  const filteredUsers = users.filter(u => {
    if (roleFilter !== 'All' && u.role !== roleFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      const matchName = u.name?.toLowerCase().includes(q);
      const matchEmail = u.email?.toLowerCase().includes(q);
      const matchDept = u.employee?.dept?.toLowerCase().includes(q);
      const matchRole = u.employee?.role?.toLowerCase().includes(q);
      if (!matchName && !matchEmail && !matchDept && !matchRole) return false;
    }
    return true;
  });

  const superAdminCount = users.filter(u => u.role === 'superadmin').length;
  const adminCount = users.filter(u => u.role === 'admin').length;
  const managerCount = users.filter(u => u.role === 'manager').length;
  const employeeCount = users.filter(u => u.role === 'employee').length;

  return (
    <>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <ShieldCheck size={28} color="#9b51e0" /> Users & Role Directory
          </h1>
          <p className="sub">
            Company-wide organizational roles: CEO (Super Admin), HR (Admin), Managers, and Employees.
          </p>
        </div>

        {isSuperAdmin && (
          <button
            type="button"
            className="btn p"
            onClick={() => setShowCreateModal(true)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <Plus size={16} /> Create User Login
          </button>
        )}
      </div>

      {error && <div className="err" role="alert" style={{ marginBottom: 14 }}>{error}</div>}
      {successMsg && (
        <div style={{ background: '#e2f6ec', color: '#118a52', padding: '10px 14px', borderRadius: 9, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
          <Check size={18} /> {successMsg}
        </div>
      )}

      {/* Role Clarity & Access Banner */}
      <div style={{
        marginBottom: 16,
        padding: '12px 16px',
        background: isSuperAdmin ? '#fbf8ff' : '#f0f9ff',
        border: isSuperAdmin ? '1px solid #e9d5ff' : '1px solid #bae6fd',
        borderRadius: 10,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        color: isSuperAdmin ? '#6b21a8' : '#0369a1',
        fontSize: 13
      }}>
        {isSuperAdmin ? (
          <>
            <Crown size={22} color="#9333ea" style={{ flexShrink: 0 }} />
            <div>
              <b>Super Admin (CEO) Access:</b> You have master authority over all roles. You can make anyone an <b>Admin (HR)</b>, Manager, or Employee, reset passwords, and manage company logins.
            </div>
          </>
        ) : (
          <>
            <Info size={22} color="#0284c7" style={{ flexShrink: 0 }} />
            <div>
              <b>Role Directory & Transparency:</b> This page provides company-wide clarity so all employees know who the CEO (Super Admin) is and who the HR Administrators (Admin) are for operational approvals. Roles are managed by the CEO.
            </div>
          </>
        )}
      </div>

      {/* KPI Stats Ribbon */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: 12,
        marginBottom: 16
      }}>
        <div className="card" style={{ padding: '14px 16px' }}>
          <small style={{ color: '#64748b', display: 'block', textTransform: 'uppercase', fontSize: 11, fontWeight: 600 }}>Total Team</small>
          <b style={{ fontSize: 24, color: '#16222e' }}>{users.length} members</b>
        </div>
        <div className="card" style={{ padding: '14px 16px', borderTop: '3px solid #b45309' }}>
          <small style={{ color: '#b45309', display: 'block', textTransform: 'uppercase', fontSize: 11, fontWeight: 600 }}>Super Admin (CEO)</small>
          <b style={{ fontSize: 24, color: '#b45309' }}>{superAdminCount} CEO</b>
        </div>
        <div className="card" style={{ padding: '14px 16px', borderTop: '3px solid #0284c7' }}>
          <small style={{ color: '#0284c7', display: 'block', textTransform: 'uppercase', fontSize: 11, fontWeight: 600 }}>Admin (HR / Ops)</small>
          <b style={{ fontSize: 24, color: '#0284c7' }}>{adminCount} HR</b>
        </div>
        <div className="card" style={{ padding: '14px 16px', borderTop: '3px solid #ea580c' }}>
          <small style={{ color: '#ea580c', display: 'block', textTransform: 'uppercase', fontSize: 11, fontWeight: 600 }}>Managers</small>
          <b style={{ fontSize: 24, color: '#ea580c' }}>{managerCount} Leads</b>
        </div>
        <div className="card" style={{ padding: '14px 16px', borderTop: '3px solid #64748b' }}>
          <small style={{ color: '#64748b', display: 'block', textTransform: 'uppercase', fontSize: 11, fontWeight: 600 }}>Employees</small>
          <b style={{ fontSize: 24, color: '#475569' }}>{employeeCount} Staff</b>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="tools">
          <div className="search">
            <Search size={16} color="#6b7b8a" />
            <input
              placeholder="Search by name, email, department…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
            <option value="All">All Roles</option>
            <option value="superadmin">Super Admin (CEO)</option>
            <option value="admin">Admin (HR / Operations)</option>
            <option value="manager">Manager</option>
            <option value="employee">Employee</option>
          </select>
        </div>
      </div>

      {/* Users Table */}
      <Card title={`Company Users & Roles (${filteredUsers.length} shown)`}>
        {loading ? (
          <p style={{ color: '#6b7b8a', padding: '16px 0' }}>Loading user directory…</p>
        ) : filteredUsers.length === 0 ? (
          <p style={{ color: '#6b7b8a', fontStyle: 'italic', padding: '16px 0', textAlign: 'center' }}>
            No users found matching your search.
          </p>
        ) : (
          <div className="tw">
            <table>
              <thead>
                <tr>
                  <th>User & Email</th>
                  <th>Designation / Dept</th>
                  <th>System Role</th>
                  <th>Login Status</th>
                  <th style={{ textAlign: 'right' }}>
                    {isSuperAdmin ? 'Actions (CEO Only)' : 'Access'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((u, i) => {
                  const emp = u.employee;
                  const isCurrent = currentUser?._id === u._id || currentUser?.email === u.email;
                  return (
                    <tr key={u._id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span
                            className="av"
                            style={{
                              background: COLORS[i % COLORS.length] + '22',
                              color: COLORS[i % COLORS.length],
                              fontWeight: 700
                            }}
                          >
                            {u.name?.split(' ').map(w => w[0]).slice(0, 2).join('')}
                          </span>
                          <div>
                            <b style={{ color: '#16222e' }}>{u.name}</b>
                            {isCurrent && (
                              <span style={{ marginLeft: 6, fontSize: 11, color: '#1dbb8d', fontWeight: 600 }}>
                                (You)
                              </span>
                            )}
                            <small style={{ display: 'block', color: '#64748b' }}>{u.email}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        {emp ? (
                          <div>
                            <span style={{ fontSize: 13, fontWeight: 500 }}>{emp.role}</span>
                            <small style={{ display: 'block', color: '#6b7b8a' }}>{emp.dept}</small>
                          </div>
                        ) : (
                          <span style={{ fontSize: 12, color: '#94a3b8', fontStyle: 'italic' }}>
                            Executive / Direct Login
                          </span>
                        )}
                      </td>
                      <td>
                        <RoleBadge role={u.role} />
                      </td>
                      <td>
                        {u.hasLogin ? (
                          <span className="pill ok">Active Login</span>
                        ) : (
                          <span className="pill warn">No Login Yet</span>
                        )}
                      </td>
                      <td className="act" style={{ textAlign: 'right' }}>
                        {isSuperAdmin ? (
                          <div style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}>
                            <button
                              type="button"
                              className="btn p"
                              style={{ padding: '5px 10px', fontSize: 12 }}
                              onClick={() => handleOpenChangeRole(u)}
                              title={u.hasLogin ? "Change user's system role" : "Assign role and activate login"}
                            >
                              <Pencil size={13} /> {u.hasLogin ? 'Change Role' : 'Assign Role & Login'}
                            </button>
                            {u.role !== 'superadmin' && u.hasLogin && (
                              <button
                                type="button"
                                className="icon-btn"
                                style={{ padding: 4 }}
                                title="Delete user login"
                                onClick={() => handleDeleteUser(u)}
                              >
                                <Trash2 size={15} color="#eb5757" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span style={{ fontSize: 12, color: '#94a3b8', fontStyle: 'italic', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Lock size={12} /> View only
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* ========================================================================= */}
      {/* CHANGE ROLE MODAL (Super Admin / CEO only)                                */}
      {/* ========================================================================= */}
      {roleModalUser && (
        <Modal
          title={`Assign Role: ${roleModalUser.name}`}
          onClose={() => setRoleModalUser(null)}
        >
          <form onSubmit={handleSaveRole}>
            <div style={{ marginBottom: 14 }}>
              <p style={{ margin: '0 0 10px', fontSize: 13, color: '#64748b' }}>
                Select the system role and permissions for <b>{roleModalUser.name}</b> ({roleModalUser.email}).
              </p>

              <label style={{ fontWeight: 600, display: 'block', marginBottom: 6 }}>
                System Access Role *
              </label>
              <select
                value={selectedNewRole}
                onChange={(e) => setSelectedNewRole(e.target.value)}
                style={{ width: '100%', marginBottom: 12, fontSize: 14 }}
              >
                <option value="admin">Admin (HR / Operations) — Full employee management & daily approvals</option>
                <option value="manager">Manager — Team lead, reviews team projects & attendance</option>
                <option value="employee">Employee — Standard staff portal (clock-in, tasks, leaves)</option>
                <option value="superadmin">Super Admin (CEO) — Full unrestricted master authority</option>
              </select>

              <div style={{ marginBottom: 12 }}>
                <label style={{ fontWeight: 600, display: 'block', marginBottom: 4 }}>
                  {roleModalUser.hasLogin ? 'Reset Password (optional)' : 'Set Login Password (default: admin123)'}
                </label>
                <input
                  type="password"
                  autoComplete="new-password"
                  placeholder={roleModalUser.hasLogin ? 'Leave blank to keep existing password' : 'Enter login password (min 6 chars)...'}
                  value={roleModalPassword}
                  onChange={(e) => setRoleModalPassword(e.target.value)}
                />
                <small style={{ color: '#6b7b8a', display: 'block', marginTop: 3 }}>
                  {roleModalUser.hasLogin
                    ? 'Leave blank if you only want to change their role without resetting their password.'
                    : 'This employee does not have active login credentials. Assigning this role will activate their account.'}
                </small>
              </div>

              <div style={{
                padding: '10px 14px',
                background: selectedNewRole === 'admin' ? '#f0f9ff' : selectedNewRole === 'superadmin' ? '#fbf8ff' : '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 8,
                fontSize: 12,
                color: '#334155',
                lineHeight: 1.5
              }}>
                {selectedNewRole === 'admin' && (
                  <>
                    <b style={{ color: '#0369a1', display: 'block', marginBottom: 2 }}>Admin (HR / Operations) Permissions:</b>
                    Can manage all employee records, approve leaves, review and delete daily tasks, reassign projects, and oversee day-to-day operations.
                  </>
                )}
                {selectedNewRole === 'superadmin' && (
                  <>
                    <b style={{ color: '#9333ea', display: 'block', marginBottom: 2 }}>Super Admin (CEO) Permissions:</b>
                    Full master authority. Has access to User Management, can promote/demote HR Admins, and manage all company settings.
                  </>
                )}
                {selectedNewRole === 'manager' && (
                  <>
                    <b style={{ color: '#c2410c', display: 'block', marginBottom: 2 }}>Manager Permissions:</b>
                    Team supervision, project tracking, and reviewing tasks for assigned team members.
                  </>
                )}
                {selectedNewRole === 'employee' && (
                  <>
                    <b style={{ color: '#475569', display: 'block', marginBottom: 2 }}>Employee Permissions:</b>
                    Clock-in, task logging before submit, leave applications, and accessing personal directory.
                  </>
                )}
              </div>
            </div>

            <div className="modal-f">
              <button
                type="button"
                className="btn"
                onClick={() => setRoleModalUser(null)}
                disabled={savingRole}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn p"
                disabled={savingRole}
              >
                {savingRole ? 'Updating…' : 'Save Role Assignment'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* ========================================================================= */}
      {/* CREATE NEW USER LOGIN MODAL (Super Admin / CEO only)                       */}
      {/* ========================================================================= */}
      {showCreateModal && (
        <Modal
          title="Create New User Login"
          onClose={() => setShowCreateModal(false)}
        >
          <form onSubmit={handleCreateUserSubmit}>
            {employees.length > 0 && (
              <div style={{ marginBottom: 12 }}>
                <label style={{ fontWeight: 600 }}>Link Existing Employee (Optional)</label>
                <select
                  value={createEmployeeId}
                  onChange={(e) => handlePickEmployee(e.target.value)}
                >
                  <option value="">-- Choose employee to auto-fill details --</option>
                  {employees.map(emp => (
                    <option key={emp._id} value={emp._id}>
                      {emp.name} ({emp.dept} · {emp.role})
                    </option>
                  ))}
                </select>
                <small style={{ color: '#6b7b8a', display: 'block', marginTop: 3 }}>
                  Selecting an employee links this login to their profile, department, and work records.
                </small>
              </div>
            )}

            <div style={{ marginBottom: 12 }}>
              <label style={{ fontWeight: 600 }}>Full Name *</label>
              <input
                required
                placeholder="e.g. Liam Chen"
                value={createName}
                onChange={(e) => setCreateName(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ fontWeight: 600 }}>Email Address (Login ID) *</label>
              <input
                type="email"
                required
                placeholder="e.g. liam@cc.com"
                value={createEmail}
                onChange={(e) => setCreateEmail(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 12 }}>
              <label style={{ fontWeight: 600 }}>Password (min 6 characters) *</label>
              <input
                type="password"
                required
                minLength={6}
                placeholder="Enter password..."
                value={createPassword}
                onChange={(e) => setCreatePassword(e.target.value)}
              />
            </div>

            <div style={{ marginBottom: 14 }}>
              <label style={{ fontWeight: 600 }}>Initial Role *</label>
              <select value={createRole} onChange={(e) => setCreateRole(e.target.value)}>
                <option value="admin">Admin (HR / Operations) — Appoint as HR Administrator</option>
                <option value="manager">Manager — Team Lead</option>
                <option value="employee">Employee — Standard Staff Member</option>
                <option value="superadmin">Super Admin (CEO) — Executive Master Access</option>
              </select>
            </div>

            <div className="modal-f">
              <button
                type="button"
                className="btn"
                onClick={() => setShowCreateModal(false)}
                disabled={creatingUser}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn p"
                disabled={creatingUser || !createName.trim() || !createEmail.trim() || !createPassword.trim()}
              >
                {creatingUser ? 'Creating user…' : 'Create Login'}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
