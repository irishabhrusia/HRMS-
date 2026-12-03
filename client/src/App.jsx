import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, NavLink, Navigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Users, CalendarCheck, CalendarDays, FolderOpen, Clock,
  UserSearch, BarChart3, Wallet, Settings as SettingsIcon, LogOut, Cloud,
  Bell, Menu, X, ArrowRight, BrainCircuit, Sparkles, Workflow, ExternalLink,
  Code2, ListTodo, ShieldCheck
} from 'lucide-react';
import { api, getToken, setToken, clearToken } from './api.js';
import { GlobalConfirmDialog } from './confirm.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Employees from './pages/Employees.jsx';
import Leaves from './pages/Leaves.jsx';
import Attendance from './pages/Attendance.jsx';
import Tasks from './pages/Tasks.jsx';
import Recruitment from './pages/Recruitment.jsx';
import Analytics from './pages/Analytics.jsx';
import Payroll from './pages/Payroll.jsx';
import Settings from './pages/Settings.jsx';
import Calendar from './pages/Calendar.jsx';
import Documents from './pages/Documents.jsx';
import UsersPage from './pages/Users.jsx';

const NAV = [
  ['/', 'Dashboard', LayoutDashboard, '#1dbb8d'],
  ['/users', 'Users & Roles', ShieldCheck, '#9b51e0'],
  ['/employees', 'Employee Directory', Users, '#2bb673'],
  ['/leave', 'Leave Management', CalendarCheck, '#f2994a'],
  ['/calendar', 'Calendar', CalendarDays, '#1ab38c'],
  ['/documents', 'Documents', FolderOpen, '#23b58a'],
  ['/attendance', 'Time & Attendance', Clock, '#27ae60'],
  ['/tasks', 'Task Review', ListTodo, '#2f80ed'],
  ['/recruitment', 'Recruitment / ATS', UserSearch, '#1dbb8d'],
  ['/analytics', 'Analytics & Reporting', BarChart3, '#2bb673'],
  ['/payroll', 'Payroll', Wallet, '#27ae60'],
  ['/settings', 'Settings', SettingsIcon, '#6b7b8a']
];
const employeeHiddenPaths = ['/recruitment'];
const adminOnlyPaths = [];

function Login({ onDone }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setErr('');
    setSubmitting(true);
    try {
      const d = await api('/auth/login', { method: 'POST', body: { email, password } });
      setToken(d.token);
      localStorage.setItem('hrms_user', JSON.stringify(d.user));
      onDone(d.user);
    } catch (e) {
      setErr(e.message);
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="login">
      <div className="card login-box">
        <div className="public-brand login-brand"><Cloud size={26} /> GoatLabs</div>
        <p className="sub">Sign in to manage your people.</p>
        <form onSubmit={submit}>
          <label htmlFor="login-email">Email address</label>
          <input id="login-email" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
          <label htmlFor="login-password">Password</label>
          <input id="login-password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          {err && <div className="err" role="alert">{err}</div>}
          <button className="btn p wide" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'}</button>
        </form>
      </div>
    </div>
  );
}

function LandingPage({ onSignIn }) {
  const capabilities = [
    { icon: BrainCircuit, title: 'Generative AI', detail: 'Design intelligent features that help products respond and adapt to people.' },
    { icon: Sparkles, title: 'Machine learning', detail: 'Turn useful data into product experiences that keep getting smarter.' },
    { icon: Workflow, title: 'Automation', detail: 'Simplify repetitive work and connect the steps that move your business forward.' }
  ];

  return (
    <div className="landing">
      <header className="landing-header">
        <a className="public-brand" href="#home"><Cloud size={28} /> GoatLabs<span className="brand-dot">.</span></a>

        <button className="btn landing-login" onClick={onSignIn}>Sign in <ArrowRight size={16} /></button>
      </header>
      <main>
        <section id="home" className="landing-hero">
          <div className="hero-copy">
            <span className="eyebrow"><span /> AI-FIRST PRODUCT STUDIO</span>
            <h1>Build what’s next.<br /><span>Make it intelligent.</span></h1>
            <p>GoatLabs creates adaptive, scalable digital product experiences with generative AI, machine learning, and automation.</p>
            <div className="hero-actions">
              <button className="btn p" onClick={onSignIn}>Sign in to your workspace <ArrowRight size={17} /></button>
              <a className="text-link" href="https://wegoatlabs.com/" target="_blank" rel="noreferrer">Explore GoatLabs <ExternalLink size={15} /></a>
            </div>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="orbiting-system">
              <div className="orbit orbit-one" />
              <div className="float-chip chip-ai"><BrainCircuit size={17} /> AI</div>
              <div className="float-chip chip-ml"><Sparkles size={17} /> ML</div>
              <div className="float-chip chip-auto"><Workflow size={17} /> AUTOMATION</div>
              <div className="float-chip chip-web"><Code2 size={17} /> WEB DEVELOPMENT</div>
            </div>
            <div className="orbit orbit-two" />
            <div className="hero-core"><Cloud size={56} strokeWidth={1.4} /><span>GOATLABS</span></div>
            <div className="hero-glow" />
          </div>
        </section>
        <section id="approach" className="approach-section">
          <div className="section-heading">
            <span className="eyebrow">OUR APPROACH</span>
            <h2>Technology that moves ideas forward.</h2>
            <p>We bring intelligent technology into useful product solutions, built to scale with what comes next.</p>
          </div>
          <div className="capability-grid">
            {capabilities.map(({ icon: Icon, title, detail }, index) => (
              <article className="capability-card" key={title}>
                <span className={`capability-icon capability-icon-${index}`}><Icon size={22} /></span>
                <h3>{title}</h3>
                <p>{detail}</p>
              </article>
            ))}
          </div>
        </section>
      </main>
      <footer className="landing-footer">
        <a className="public-brand" href="#home"><Cloud size={22} /> GoatLabs<span className="brand-dot">.</span></a>
        <span>AI-first digital product solutions</span>
        <a href="https://wegoatlabs.com/" target="_blank" rel="noreferrer">wegoatlabs.com <ExternalLink size={13} /></a>
      </footer>
    </div>
  );
}

function AppLayout({ user, setUser, organization, setOrganization, organizationError, setOrganizationError, onLogout }) {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const visibleNav = NAV.filter(([to]) => {
    if (user.role === 'employee' && employeeHiddenPaths.includes(to)) return false;
    if (!['superadmin', 'admin'].includes(user.role) && adminOnlyPaths.includes(to)) return false;
    if (to === '/payroll' && !['superadmin', 'admin', 'employee'].includes(user.role)) return false;
    return true;
  });
  const navLabel = (to, label) => {
    if (to === '/payroll' && user.role === 'employee') return 'My salary';
    if (to === '/tasks') return user.role === 'employee' ? 'My daily tasks' : 'Task review';
    return label;
  };
  useEffect(() => { setMobileMenuOpen(false); }, [location.pathname]);

  const userRoleDisplay = () => {
    if (user.role === 'superadmin') return { label: 'Super Admin (CEO)', color: '#b45309' };
    if (user.role === 'admin') return { label: 'Admin (HR / Ops)', color: '#0284c7' };
    if (user.role === 'manager') return { label: 'Manager', color: '#ea580c' };
    return { label: 'Employee', color: '#64748b' };
  };

  const roleMeta = userRoleDisplay();

  return (
    <div className="app">
      <nav>
        <div className="logo"><Cloud size={24} color="#2f80ed" /> GoatLabs</div>
        <div className="desktop-nav">
          {visibleNav.map(([to, label, Icon, c]) => (
            <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => 'nav' + (isActive ? ' on' : '')}>
              <span className="ico sm" style={{ background: c + '22', color: c }}><Icon size={17} /></span>{navLabel(to, label)}
            </NavLink>
          ))}
        </div>
        <div className="mobile-nav">
          <button
            className="menu-toggle"
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
          {mobileMenuOpen && <div id="mobile-navigation" className="mobile-menu">
            {visibleNav.map(([to, label, Icon, c]) => (
              <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => 'nav' + (isActive ? ' on' : '')}>
                <span className="ico sm" style={{ background: c + '22', color: c }}><Icon size={17} /></span>{navLabel(to, label)}
              </NavLink>
            ))}
          </div>}
        </div>
      </nav>
      <main>
        <div className="top">
          <div><b>{organization.companyName}</b><br /><small>{organization.location}</small>{organizationError && <div className="err">{organizationError}</div>}</div>
          <div className="top-r">
            <Bell size={20} color="#f2994a" />
            <div style={{ textAlign: 'right' }}>
              <b>{user.name}</b><br />
              <small style={{ fontWeight: 600, color: roleMeta.color }}>{roleMeta.label}</small>
            </div>
            <button className="icon-btn" title="Log out" onClick={onLogout}><LogOut size={18} color="#eb5757" /></button>
          </div>
        </div>
        <Routes>
          <Route path="/" element={<Dashboard role={user.role} />} />
          <Route path="/users" element={<UsersPage role={user.role} currentUser={user} />} />
          <Route path="/employees" element={<Employees role={user.role} />} />
          <Route path="/leave" element={<Leaves role={user.role} />} />
          <Route path="/calendar" element={<Calendar role={user.role} />} />
          <Route path="/documents" element={<Documents role={user.role} />} />
          <Route path="/attendance" element={<Attendance role={user.role} />} />
          <Route path="/tasks" element={<Tasks role={user.role} />} />
          <Route path="/recruitment" element={user.role === 'employee' ? <Navigate to="/" replace /> : <Recruitment role={user.role} />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/payroll" element={user.role === 'manager' ? <Navigate to="/" replace /> : <Payroll role={user.role} />} />
          <Route path="/settings" element={<Settings role={user.role} onUserChange={setUser} onOrganizationChange={(settings) => { setOrganization(settings); setOrganizationError(''); }} />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </div>
  );
}

export default function App() {
  const [authed, setAuthed] = useState(!!getToken());
  const [showLogin, setShowLogin] = useState(false);
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('hrms_user') || '{}'));
  const [organization, setOrganization] = useState({ companyName: 'GoatLabs HR', location: 'Sydney' });
  const [organizationError, setOrganizationError] = useState('');
  useEffect(() => {
    if (!authed) return;
    api('/settings').then(setOrganization).catch((err) => setOrganizationError(err.message));
  }, [authed]);
  return (
    <BrowserRouter>
      <GlobalConfirmDialog />
      {!authed && showLogin ? (
        <Login onDone={(nextUser) => {
          setUser(nextUser);
          setShowLogin(false);
          setAuthed(true);
        }} />
      ) : !authed ? (
        <LandingPage onSignIn={() => setShowLogin(true)} />
      ) : (
        <AppLayout
          user={user}
          setUser={setUser}
          organization={organization}
          setOrganization={setOrganization}
          organizationError={organizationError}
          setOrganizationError={setOrganizationError}
          onLogout={() => {
            clearToken();
            localStorage.removeItem('hrms_user');
            setUser({});
            setShowLogin(false);
            setAuthed(false);
          }}
        />
      )}
    </BrowserRouter>
  );
}
