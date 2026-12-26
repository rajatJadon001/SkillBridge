import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from './auth';
import { Notice } from './ui';

function PasswordField({
  label,
  value,
  onChange,
  hint,
  mode,
}) {
  const [visible, setVisible] = useState(false);
  const isNew = mode === 'new';
  return (
    <div className="field">
      <label htmlFor="password">{label}</label>
      <div className="with-button">
        <input
          id="password"
          type={visible ? 'text' : 'password'}
          required
          minLength={isNew ? 10 : undefined}
          maxLength={72}
          autoComplete={
            isNew ? 'new-password' : 'current-password'
          }
          value={value}
          onChange={onChange}
        />
        <button
          type="button"
          className="link"
          onClick={() => setVisible(!visible)}
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
      {hint && <small className="hint">{hint}</small>}
    </div>
  );
}

export function Login() {
  const {
    login,
    forgotPassword,
    verifyResetCode,
    resetPassword,
    resendVerification,
    verifyEmail,
  } = useAuth();
  const [form, setForm] = useState({
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [verificationPending, setVerificationPending] =
    useState(false);
  const [resetView, setResetView] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(form);
      setVerificationPending(true);
      setBusy(false);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  if (verificationPending) {
    return (
      <EmailVerification
        email={form.email}
        onVerify={(code) =>
          verifyEmail({ email: form.email, code })
        }
        onResend={() => resendVerification(form)}
        onBack={() => setVerificationPending(false)}
      />
    );
  }

  if (resetView) {
    return (
      <ResetPasswordForm
        onBack={() => setResetView(false)}
        forgotPassword={forgotPassword}
        verifyResetCode={verifyResetCode}
        resetPassword={resetPassword}
      />
    );
  }

  return (
    <form
      className="card auth"
      onSubmit={submit}
    >
      <h1>Welcome back</h1>
      <p className="muted">
        Sign in to continue to SkillBridge.
      </p>
      <div className="field">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={form.email}
          onChange={(e) =>
            setForm({ ...form, email: e.target.value })
          }
        />
      </div>
      <PasswordField
        label="Password"
        value={form.password}
        onChange={(e) =>
          setForm({ ...form, password: e.target.value })
        }
      />
      <div className="field align-right">
        <button
          type="button"
          className="link"
          onClick={() => setResetView(true)}
        >
          Forgot password?
        </button>
      </div>
      <Notice>{error}</Notice>
      <button
        className="btn primary block"
        disabled={busy}
      >
        {busy ? 'Signing in…' : 'Sign in'}
      </button>
      <p className="muted center auth-signup-prompt">
        New here?{' '}
        <Link to="/register">Create an account</Link>
      </p>
    </form>
  );
}

function ResetPasswordForm({
  onBack,
  forgotPassword,
  verifyResetCode,
  resetPassword,
}) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [stage, setStage] = useState('email');

  const requestCode = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await forgotPassword({ email });
      setStage('otp');
      setNotice('A reset code was sent to your email.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const verifyCode = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await verifyResetCode({ email, code });
      setStage('password');
      setNotice('Code verified. Set your new password below.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const submitNewPassword = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      setBusy(false);
      return;
    }

    try {
      await resetPassword({ email, code, password });
      setNotice('Password updated. You can sign in with your new password.');
      setCode('');
      setPassword('');
      setConfirmPassword('');
      setStage('email');
      setTimeout(() => onBack(), 1200);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (stage === 'email') {
    return (
      <form className="card auth" onSubmit={requestCode}>
        <h1>Reset your password</h1>
        <p className="muted">
          Enter your email address to receive a reset code.
        </p>
        <div className="field">
          <label htmlFor="reset-email">Email</label>
          <input
            id="reset-email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>
        <Notice>{error}</Notice>
        <Notice type="success">{notice}</Notice>
        <button className="btn primary block" disabled={busy}>
          {busy ? 'Sending code…' : 'Send reset code'}
        </button>
        <p className="muted center">
          <button type="button" className="link" onClick={onBack}>
            Back to sign in
          </button>
        </p>
      </form>
    );
  }

  if (stage === 'otp') {
    return (
      <form className="card auth" onSubmit={verifyCode}>
        <h1>Enter reset code</h1>
        <p className="muted">
          We sent a 6-digit code to <strong>{email}</strong>.
        </p>
        <div className="field">
          <label htmlFor="reset-code">Reset code</label>
          <input
            id="reset-code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            value={code}
            onChange={(event) =>
              setCode(
                event.target.value.replace(/\D/g, '').slice(0, 6),
              )
            }
          />
        </div>
        <Notice>{error}</Notice>
        <Notice type="success">{notice}</Notice>
        <button className="btn primary block" disabled={busy}>
          {busy ? 'Verifying code…' : 'Verify code'}
        </button>
        <p className="muted center">
          <button type="button" className="link" onClick={() => setStage('email')}>
            Use a different email
          </button>
        </p>
      </form>
    );
  }

  return (
    <form className="card auth" onSubmit={submitNewPassword}>
      <h1>Create new password</h1>
      <p className="muted">Choose a strong new password for your account.</p>
      <div className="field">
        <label htmlFor="new-password">New password</label>
        <input
          id="new-password"
          type="password"
          required
          minLength={10}
          maxLength={72}
          autoComplete="new-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <small className="hint">
          At least 10 characters, with a letter and a number.
        </small>
      </div>
      <div className="field">
        <label htmlFor="confirm-password">Confirm password</label>
        <input
          id="confirm-password"
          type="password"
          required
          minLength={10}
          maxLength={72}
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />
      </div>
      <Notice>{error}</Notice>
      <Notice type="success">{notice}</Notice>
      <button className="btn primary block" disabled={busy}>
        {busy ? 'Saving password…' : 'Save password'}
      </button>
      <p className="muted center">
        <button type="button" className="link" onClick={onBack}>
          Back to sign in
        </button>
      </p>
    </form>
  );
}

const roles = [
  [
    'student',
    'Student',
    'Find projects and build experience',
  ],
  [
    'business',
    'Business',
    'Post projects and find talent',
  ],
];

export function Register() {
  const { register, resendVerification, verifyEmail } = useAuth();
  const [form, setForm] = useState({
    role: 'student',
    name: '',
    email: '',
    password: '',
    organization: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [verificationPending, setVerificationPending] =
    useState(false);
  const set = (key) => (e) =>
    setForm({ ...form, [key]: e.target.value });

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    const body =
      form.role === 'student'
        ? { ...form, organization: undefined }
        : form;
    try {
      await register(body);
      setVerificationPending(true);
      setBusy(false);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  if (verificationPending) {
    return (
      <EmailVerification
        email={form.email}
        onVerify={(code) =>
          verifyEmail({ email: form.email, code })
        }
        onResend={() =>
          resendVerification({
            email: form.email,
            password: form.password,
          })
        }
        onBack={() => setVerificationPending(false)}
      />
    );
  }

  return (
    <form
      className="card auth"
      onSubmit={submit}
    >
      <h1>Create your account</h1>
      <p className="muted">It's free and takes a minute.</p>
      <div
        className="roles"
        role="radiogroup"
        aria-label="Account type"
      >
        {roles.map(([value, title, text]) => (
          <button
            type="button"
            key={value}
            role="radio"
            aria-checked={form.role === value}
            className={`role ${form.role === value ? 'on' : ''}`}
            onClick={() =>
              setForm({ ...form, role: value })
            }
          >
            <strong>{title}</strong>
            <span>{text}</span>
          </button>
        ))}
      </div>
      <div className="field">
        <label htmlFor="name">Your name</label>
        <input
          id="name"
          required
          maxLength={80}
          value={form.name}
          onChange={set('name')}
        />
      </div>
      {form.role === 'business' && (
        <div className="field">
          <label htmlFor="org">Business name</label>
          <input
            id="org"
            required
            maxLength={120}
            value={form.organization}
            onChange={set('organization')}
          />
        </div>
      )}
      <div className="field">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={form.email}
          onChange={set('email')}
        />
      </div>
      <PasswordField
        label="Password"
        mode="new"
        value={form.password}
        onChange={set('password')}
        hint="At least 10 characters, with a letter and a number."
      />
      <Notice>{error}</Notice>
      <button
        className="btn primary block"
        disabled={busy}
      >
        {busy ? 'Creating account…' : 'Create account'}
      </button>
      <p className="muted center auth-signup-prompt">
        Already have an account?{' '}
        <Link to="/login">Sign in</Link>
      </p>
    </form>
  );
}

function EmailVerification({
  email,
  onVerify,
  onResend,
  onBack,
}) {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await onVerify(code);
      navigate('/dashboard');
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  const resend = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await onResend();
      setCode('');
      setNotice('A new verification code was sent to your email.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card auth" onSubmit={submit}>
      <h1>Verify your email</h1>
      <p className="muted">
        Enter the 6-digit code sent to <strong>{email}</strong>.
        The code expires in 10 minutes.
      </p>
      <div className="field">
        <label htmlFor="verification-code">Verification code</label>
        <input
          id="verification-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          value={code}
          onChange={(event) =>
            setCode(event.target.value.replace(/\D/g, '').slice(0, 6))
          }
        />
      </div>
      <Notice>{error}</Notice>
      <Notice type="success">{notice}</Notice>
      <button className="btn primary block" disabled={busy}>
        {busy ? 'Verifying…' : 'Verify email'}
      </button>
      <p className="muted center">
        Didn't get a code?{' '}
        <button
          type="button"
          className="link"
          disabled={busy}
          onClick={resend}
        >
          Resend code
        </button>
      </p>
      <button
        type="button"
        className="link"
        disabled={busy}
        onClick={onBack}
      >
        Use a different account
      </button>
    </form>
  );
}
