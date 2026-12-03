import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Card } from '../ui.jsx';

export default function Settings({ role, onOrganizationChange, onUserChange }) {
  const [profile, setProfile] = useState(null);
  const [organization, setOrganization] = useState(null);
  const [password, setPassword] = useState({ currentPassword: '', newPassword: '' });
  const [profileMessage, setProfileMessage] = useState('');
  const [organizationMessage, setOrganizationMessage] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [error, setError] = useState('');
  const canManageOrganization = ['superadmin', 'admin'].includes(role);

  useEffect(() => {
    Promise.all([api('/settings/profile'), api('/settings')])
      .then(([user, settings]) => {
        setProfile({ name: user.name, email: user.email });
        setOrganization(settings);
      })
      .catch((err) => setError(err.message));
  }, []);

  const saveProfile = async () => {
    setProfileMessage('');
    setError('');
    try {
      const user = await api('/settings/profile', { method: 'PUT', body: profile });
      localStorage.setItem('hrms_user', JSON.stringify(user));
      onUserChange(user);
      setProfileMessage('Profile updated.');
    } catch (err) {
      setError(err.message);
    }
  };
  const saveOrganization = async () => {
    setOrganizationMessage('');
    setError('');
    try {
      const settings = await api('/settings', { method: 'PUT', body: organization });
      setOrganization(settings);
      onOrganizationChange(settings);
      setOrganizationMessage('Company settings saved.');
    } catch (err) {
      setError(err.message);
    }
  };
  const changePassword = async () => {
    setPasswordMessage('');
    setError('');
    try {
      await api('/settings/password', { method: 'PUT', body: password });
      setPassword({ currentPassword: '', newPassword: '' });
      setPasswordMessage('Password changed. You can continue using your current session.');
    } catch (err) {
      setError(err.message);
    }
  };

  if (!profile || !organization) return <p>{error || 'Loading settings…'}</p>;
  return (
    <>
      <div className="row">
        <div><h1>Settings</h1><p className="sub">Manage your account and company details.</p></div>
      </div>
      {error && <div className="err">{error}</div>}
      <div className="grid2 even">
        <Card title="My profile">
          <label>Display name</label><input maxLength="120" value={profile.name} onChange={(event) => setProfile({ ...profile, name: event.target.value })} />
          <label>Email address</label><input type="email" value={profile.email} onChange={(event) => setProfile({ ...profile, email: event.target.value })} />
          {profileMessage && <p className="sub">{profileMessage}</p>}
          <button className="btn p" style={{ marginTop: 12 }} onClick={saveProfile}>Save profile</button>
        </Card>
        <Card title="Change password">
          <label>Current password</label><input type="password" autoComplete="current-password" value={password.currentPassword} onChange={(event) => setPassword({ ...password, currentPassword: event.target.value })} />
          <label>New password (at least 8 characters)</label><input type="password" autoComplete="new-password" value={password.newPassword} onChange={(event) => setPassword({ ...password, newPassword: event.target.value })} />
          {passwordMessage && <p className="sub">{passwordMessage}</p>}
          <button className="btn p" style={{ marginTop: 12 }} onClick={changePassword}>Change password</button>
        </Card>
      </div>
      <Card title="Company settings">
        {!canManageOrganization && <p className="sub">Only admins can update company-wide settings.</p>}
        <label>Company name</label><input disabled={!canManageOrganization} maxLength="120" value={organization.companyName} onChange={(event) => setOrganization({ ...organization, companyName: event.target.value })} />
        <label>Location</label><input disabled={!canManageOrganization} maxLength="120" value={organization.location} onChange={(event) => setOrganization({ ...organization, location: event.target.value })} />
        <label>Currency</label><select disabled={!canManageOrganization} value={organization.currency} onChange={(event) => setOrganization({ ...organization, currency: event.target.value })}>
          <option value="AUD">AUD — Australian Dollar</option><option value="INR">INR — Indian Rupee</option><option value="USD">USD — US Dollar</option><option value="GBP">GBP — British Pound</option><option value="EUR">EUR — Euro</option>
        </select>
        {organizationMessage && <p className="sub">{organizationMessage}</p>}
        {canManageOrganization && <button className="btn p" style={{ marginTop: 12 }} onClick={saveOrganization}>Save company settings</button>}
      </Card>
    </>
  );
}
