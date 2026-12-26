import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api';
import { useAuth } from './auth';

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({
    name: '',
    email: '',
    organization: '',
    currentPassword: '',
    newPassword: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    if (!user) return;
    setForm((current) => ({
      ...current,
      name: user.name || '',
      email: user.email || '',
      organization: user.organization || '',
    }));
  }, [user]);

  const setValue = (key) => (event) => {
    setForm((current) => ({
      ...current,
      [key]: event.target.value,
    }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setSuccess('');

    const payload = {};
    if (form.name.trim() && form.name.trim() !== user.name) {
      payload.name = form.name.trim();
    }
    if (form.email.trim().toLowerCase() && form.email.trim().toLowerCase() !== user.email) {
      payload.email = form.email.trim().toLowerCase();
    }
    if (user.role === 'business') {
      const org = form.organization.trim();
      if (org && org !== (user.organization || '')) {
        payload.organization = org;
      }
    }
    if (form.currentPassword) {
      payload.currentPassword = form.currentPassword;
    }
    if (form.newPassword) {
      payload.newPassword = form.newPassword;
    }

    if (!Object.keys(payload).length) {
      setSuccess('You have not changed anything yet.');
      return;
    }

    setSaving(true);
    try {
      const response = await api('/auth/profile', {
        method: 'PUT',
        body: payload,
      });
      if (response.user) {
        await refreshUser();
      }
      setForm((current) => ({
        ...current,
        currentPassword: '',
        newPassword: '',
      }));
      setSuccess(
        response.message || 'Your profile has been updated.',
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  if (!user) {
    return null;
  }

  return (
    <div className="card profile-card">
      <div className="section-head">
        <div>
          <h1>Your profile</h1>
          <p className="muted">
            Update your personal details and account security.
          </p>
        </div>
        <Link className="btn ghost" to="/dashboard">
          Back to dashboard
        </Link>
      </div>

      <form onSubmit={submit} className="profile-form">
        <div className="two">
          <div className="field">
            <label htmlFor="profile-name">Full name</label>
            <input
              id="profile-name"
              value={form.name}
              onChange={setValue('name')}
              placeholder="Your full name"
            />
          </div>
          <div className="field">
            <label htmlFor="profile-email">Email</label>
            <input
              id="profile-email"
              type="email"
              value={form.email}
              onChange={setValue('email')}
              placeholder="you@example.com"
            />
          </div>
        </div>

        {user.role === 'business' && (
          <div className="field">
            <label htmlFor="profile-organization">Business name</label>
            <input
              id="profile-organization"
              value={form.organization}
              onChange={setValue('organization')}
              placeholder="Business or company name"
            />
          </div>
        )}

        <div className="field">
          <label htmlFor="profile-role">Account type</label>
          <input
            id="profile-role"
            value={user.role === 'business' ? 'Business' : 'Student'}
            readOnly
            disabled
          />
        </div>

        <div className="two">
          <div className="field">
            <label htmlFor="profile-current-password">Current password</label>
            <input
              id="profile-current-password"
              type="password"
              value={form.currentPassword}
              onChange={setValue('currentPassword')}
              placeholder="Required for email/password changes"
            />
          </div>
          <div className="field">
            <label htmlFor="profile-new-password">New password</label>
            <input
              id="profile-new-password"
              type="password"
              value={form.newPassword}
              onChange={setValue('newPassword')}
              placeholder="Leave blank to keep current password"
            />
          </div>
        </div>

        {error && <p className="error-message">{error}</p>}
        {success && <p className="success-message">{success}</p>}

        <div className="actions">
          <button className="btn primary" disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
