import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from './api';
import { useAuth } from './auth';

function MessageForm({ kind }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const signInMessage =
    kind === 'contact'
      ? 'You are not signed in. Please sign in first to send your message.'
      : 'You are not signed in. Please sign in first to submit your feedback.';

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSent(false);

    if (!user) {
      window.alert(signInMessage);
      navigate('/login');
      return;
    }

    setSubmitting(true);
    try {
      await api('/feedback', {
        method: 'POST',
        body: { kind, subject, message },
      });
      setSent(true);
      setSubject('');
      setMessage('');
    } catch (requestError) {
      if (requestError.message === 'Please sign in') {
        window.alert(signInMessage);
        navigate('/login');
        return;
      }
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form className="feedback-form" onSubmit={submit}>
      {user && (
        <p className="muted">Sending as {user.name} ({user.email})</p>
      )}
      <div className="field">
        <label htmlFor={`${kind}-subject`}>Subject</label>
        <input
          id={`${kind}-subject`}
          required
          minLength={2}
          maxLength={120}
          value={subject}
          onChange={(event) => setSubject(event.target.value)}
        />
      </div>
      <div className="field">
        <label htmlFor={`${kind}-message`}>Message</label>
        <textarea
          id={`${kind}-message`}
          required
          minLength={10}
          maxLength={3000}
          rows={6}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
        />
      </div>
      {error && <p className="error-message" role="alert">{error}</p>}
      {sent && <p className="success-message" role="status">Thanks. Your message has been received.</p>}
      <button className="btn primary" type="submit" disabled={submitting}>
        {submitting ? 'Sending…' : kind === 'contact' ? 'Send message' : 'Send feedback'}
      </button>
    </form>
  );
}

export function About() {
  return (
    <section className="info-page">
      <p className="eyebrow">About SkillBridge</p>
      <h1>Practical work. Real experience.</h1>
      <p className="info-intro">
        SkillBridge connects students with local businesses through short,
        clearly scoped projects that turn classroom skills into useful work.
      </p>
      <div className="info-columns">
        <article>
          <h2>For students</h2>
          <p>Find paid project work, build a portfolio, and learn from real briefs and feedback.</p>
        </article>
        <article>
          <h2>For businesses</h2>
          <p>Get focused support from emerging talent and make project needs visible to students.</p>
        </article>
      </div>
      <Link className="btn primary" to="/projects">Explore projects</Link>
    </section>
  );
}

export function Contact() {
  return (
    <section className="info-page">
      <p className="eyebrow">Contact</p>
      <h1>Talk to SkillBridge</h1>
      <p className="info-intro">Questions about a project, your account, or working with us? Send a message to the team.</p>
      <div className="form-panel">
        <MessageForm kind="contact" />
      </div>
    </section>
  );
}

export function Feedback() {
  return (
    <section className="info-page">
      <p className="eyebrow">Your perspective</p>
      <h1>Help us improve</h1>
      <p className="info-intro">Students and businesses can both share feedback about their SkillBridge experience.</p>
      <div className="form-panel">
        <MessageForm kind="feedback" />
      </div>
    </section>
  );
}