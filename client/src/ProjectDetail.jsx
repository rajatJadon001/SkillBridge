import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from './api';
import { useAuth } from './auth';
import { useAutoRefresh } from './useAutoRefresh';
import {
  Badge,
  Fact,
  Notice,
  Skills,
  money,
  timeAgo,
} from './ui';

function ApplyPanel({ project }) {
  const { user } = useAuth();
  const [form, setForm] = useState({
    name: user?.name || '',
    age: '',
    email: user?.email || '',
    contactNumber: '',
    course: '',
    college: '',
    message: '',
  });
  const [resume, setResume] = useState(null);
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('form');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [notificationSent, setNotificationSent] = useState(true);
  const [busy, setBusy] = useState(false);

  const requestOtp = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const body = new FormData();
      body.append('projectId', project.id);
      Object.entries(form).forEach(([key, value]) =>
        body.append(key, value),
      );
      body.append('resume', resume);
      await api('/applications/verify-email', {
        method: 'POST',
        body,
      });
      setNotice(`A verification code was sent to ${form.email}.`);
      setStep('verify');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const verifyAndApply = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = await api('/applications/verify-email/confirm', {
        method: 'POST',
        body: { projectId: project.id, otp },
      });
      setNotificationSent(result.notificationSent);
      setStep('sent');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (project.status !== 'open') {
    return (
      <Notice type="info">
        This project is {project.status} and is not
        accepting applications.
      </Notice>
    );
  }
  if (!user) {
    return (
      <>
        <h3>Want to apply?</h3>
        <p className="muted">
          Sign in with a student account.
        </p>
        <Link
          className="btn primary block"
          to="/login"
        >
          Sign in
        </Link>
        <Link
          className="btn ghost block"
          to="/register"
        >
          Create account
        </Link>
      </>
    );
  }
  if (user.role !== 'student') {
    return (
      <p className="muted">
        Business accounts cannot apply. Sign in as a student
        to apply.
      </p>
    );
  }
  if (step === 'sent') {
    return (
      <>
        <Notice type="success">
          Your application was submitted
          {notificationSent
            ? ' and sent to the business.'
            : ', but the business email notification could not be sent. The business can still view your application in SkillBridge.'}
        </Notice>
        <Link
          className="btn primary block"
          to="/dashboard"
        >
          Track my applications
        </Link>
      </>
    );
  }
  const setField = (key) => (event) =>
    setForm((current) => ({
      ...current,
      [key]: event.target.value,
    }));

  if (step === 'verify') {
    return (
      <form onSubmit={verifyAndApply}>
        <h3>Verify your email</h3>
        <p className="muted">{notice}</p>
        <div className="field">
          <label htmlFor="application-otp">6-digit verification code</label>
          <input
            id="application-otp"
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            autoComplete="one-time-code"
            required
            value={otp}
            onChange={(event) =>
              setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))
            }
          />
          <small className="hint">The code expires in 10 minutes.</small>
        </div>
        <Notice>{error}</Notice>
        <button className="btn primary block" disabled={busy}>
          {busy ? 'Verifying…' : 'Verify and send application'}
        </button>
        <button
          type="button"
          className="btn ghost block"
          disabled={busy}
          onClick={() => {
            setStep('form');
            setOtp('');
            setNotice('');
          }}
        >
          Back to application
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={requestOtp}>
      <h3>Apply for this project</h3>
      <div className="two">
        <div className="field">
          <label htmlFor="applicant-name">Name</label>
          <input
            id="applicant-name"
            maxLength={80}
            required
            value={form.name}
            onChange={setField('name')}
          />
        </div>
        <div className="field">
          <label htmlFor="applicant-age">Age</label>
          <input
            id="applicant-age"
            type="number"
            min={16}
            max={100}
            required
            value={form.age}
            onChange={setField('age')}
          />
        </div>
      </div>
      <div className="two">
        <div className="field">
          <label htmlFor="applicant-email">Email for verification</label>
          <input
            id="applicant-email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={setField('email')}
          />
        </div>
        <div className="field">
          <label htmlFor="applicant-phone">Contact number</label>
          <input
            id="applicant-phone"
            type="tel"
            autoComplete="tel"
            maxLength={24}
            required
            value={form.contactNumber}
            onChange={setField('contactNumber')}
          />
        </div>
      </div>
      <div className="two">
        <div className="field">
          <label htmlFor="applicant-course">Course</label>
          <input
            id="applicant-course"
            maxLength={120}
            required
            value={form.course}
            onChange={setField('course')}
          />
        </div>
        <div className="field">
          <label htmlFor="applicant-college">College</label>
          <input
            id="applicant-college"
            maxLength={160}
            required
            value={form.college}
            onChange={setField('college')}
          />
        </div>
      </div>
      <div className="field">
        <label htmlFor="applicant-resume">Resume (PDF, up to 5 MB)</label>
        <input
          id="applicant-resume"
          type="file"
          accept="application/pdf,.pdf"
          required
          onChange={(event) =>
            setResume(event.target.files?.[0] || null)
          }
        />
      </div>
      <div className="field">
        <label htmlFor="message">Why are you a good fit?</label>
        <textarea
          id="message"
          rows={5}
          minLength={20}
          maxLength={2000}
          required
          value={form.message}
          placeholder="Share your skills, similar work and when you can start."
          onChange={setField('message')}
        />
      </div>
      <small className="hint">
        {form.message.length}/2000 · at least 20 characters
      </small>
      <Notice>{error}</Notice>
      <button className="btn primary block" disabled={busy}>
        {busy ? 'Sending code…' : 'Verify email and apply'}
      </button>
    </form>
  );
}

function ProjectFeedbackForm({ project }) {
  const { user } = useAuth();
  const [eligible, setEligible] = useState(false);
  const [eligibilityLoaded, setEligibilityLoaded] = useState(false);
  const [eligibilityError, setEligibilityError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user?.role !== 'student' || project.status !== 'completed') {
      setEligibilityLoaded(true);
      return undefined;
    }

    let active = true;
    api(`/projects/${project.id}/reviews`)
      .then((data) => {
        if (active) setEligible(data.canReview);
      })
      .catch((requestError) => {
        if (active) setEligibilityError(requestError.message);
      })
      .finally(() => {
        if (active) setEligibilityLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [project.id, project.status, user?.role]);

  if (user?.role !== 'student' || project.status !== 'completed') {
    return null;
  }
  if (eligibilityError) {
    return (
      <section className="card project-feedback">
        <h2>Project feedback</h2>
        <Notice>{eligibilityError}</Notice>
      </section>
    );
  }
  if (!eligibilityLoaded || !eligible) return null;

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSent(false);
    setSubmitting(true);
    try {
      await api(`/projects/${project.id}/feedback`, {
        method: 'POST',
        body: { message },
      });
      setMessage('');
      setSent(true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card project-feedback">
      <h2>Send private feedback to the business</h2>
      <p className="muted">
        Share feedback about your completed project. Your message will be
        emailed directly to the business and will not appear publicly.
      </p>
      <button
        className="btn ghost"
        type="button"
        aria-expanded={formOpen}
        aria-controls={`project-feedback-form-${project.id}`}
        onClick={() => setFormOpen((open) => !open)}
      >
        {formOpen ? 'Close feedback form' : 'Send private feedback'}
      </button>
      {formOpen && (
        <form
          id={`project-feedback-form-${project.id}`}
          className="feedback-form project-review-form"
          onSubmit={submit}
        >
          <div className="field">
            <label htmlFor={`project-feedback-message-${project.id}`}>
              Your feedback
            </label>
            <textarea
              id={`project-feedback-message-${project.id}`}
              required
              minLength={10}
              maxLength={3000}
              rows={4}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>
          {error && <p className="error-message" role="alert">{error}</p>}
          {sent && (
            <p className="success-message" role="status">
              Your feedback has been emailed to the business.
            </p>
          )}
          <button className="btn primary" type="submit" disabled={submitting}>
            {submitting ? 'Sending…' : 'Send feedback to business'}
          </button>
        </form>
      )}
    </section>
  );
}

function ProjectReviewForm({ project, existingReview, onSaved }) {
  const [rating, setRating] = useState(String(existingReview?.rating || 5));
  const [review, setReview] = useState(existingReview?.review || '');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSaved(false);
    setSubmitting(true);
    try {
      await api(`/projects/${project.id}/reviews`, {
        method: 'PUT',
        body: { rating, review },
      });
      setSaved(true);
      onSaved();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      id={`project-review-form-${project.id}`}
      className="feedback-form project-review-form"
      onSubmit={submit}
    >
      <h3>{existingReview ? 'Update your review' : 'Leave a review'}</h3>
      <div className="field">
        <label htmlFor={`project-review-rating-${project.id}`}>Rating</label>
        <select
          id={`project-review-rating-${project.id}`}
          required
          value={rating}
          onChange={(event) => setRating(event.target.value)}
        >
          <option value="5">5 - Excellent</option>
          <option value="4">4 - Very good</option>
          <option value="3">3 - Good</option>
          <option value="2">2 - Fair</option>
          <option value="1">1 - Poor</option>
        </select>
      </div>
      <div className="field">
        <label htmlFor={`project-review-text-${project.id}`}>Your review</label>
        <textarea
          id={`project-review-text-${project.id}`}
          required
          minLength={10}
          maxLength={2000}
          rows={4}
          value={review}
          onChange={(event) => setReview(event.target.value)}
        />
      </div>
      {error && <p className="error-message" role="alert">{error}</p>}
      {saved && (
        <p className="success-message" role="status">
          Your review has been saved.
        </p>
      )}
      <button className="btn primary" type="submit" disabled={submitting || saved}>
        {submitting
          ? 'Saving…'
          : saved
            ? 'Review submitted'
            : existingReview
              ? 'Update review'
              : 'Post review'}
      </button>
    </form>
  );
}

function ProjectReviews({ project }) {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  const loadReviews = useCallback(async () => {
    try {
      const result = await api(`/projects/${project.id}/reviews`);
      setData(result);
      setError('');
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [project.id]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);
  useAutoRefresh(loadReviews);

  return (
    <section className="card project-reviews">
      <h2>Project reviews</h2>
      {error && <Notice>{error}</Notice>}
      {data && (
        <p className="muted" role="status">
          {data.reviewCount
            ? `${data.averageRating.toFixed(1)} / 5 from ${data.reviewCount} ${data.reviewCount === 1 ? 'review' : 'reviews'}`
            : 'No reviews yet.'}
        </p>
      )}

      {user?.role === 'student' && project.status === 'completed' && (
        data?.canReview ? (
          <>
            <button
              className="btn ghost"
              type="button"
              aria-expanded={formOpen}
              aria-controls={`project-review-form-${project.id}`}
              onClick={() => setFormOpen((open) => !open)}
            >
              {formOpen
                ? 'Close review form'
                : data.myReview
                  ? 'Update project review'
                  : 'Write a project review'}
            </button>
            {formOpen && (
              <ProjectReviewForm
                project={project}
                existingReview={data.myReview}
                onSaved={async () => {
                  await loadReviews();
                }}
              />
            )}
          </>
        ) : (
          <p className="muted">
            {data && 'Only students accepted to this project can review it after completion.'}
            {!data && !error && 'Checking whether you can review this project…'}
          </p>
        )
      )}
      {!user && project.status === 'completed' && (
        <p className="muted">
          <Link to="/login">Sign in as a student</Link> to review this project
          if you were accepted.
        </p>
      )}

      {data?.reviews.length > 0 && (
        <div className="project-review-list">
          {data.reviews.map((item, index) => (
            <article className="project-review" key={`${item.name}-${item.created_at}-${index}`}>
              <p className="project-review-meta">
                <strong>{item.name}</strong>
                <span>{item.rating} / 5</span>
              </p>
              <p>{item.review}</p>
              <small className="muted">
                {new Date(item.created_at).toLocaleDateString()}
              </small>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export default function ProjectDetail() {
  const { id } = useParams();
  const [project, setProject] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api(`/projects/${id}`)
      .then((data) => {
        setProject(data.project);
        setError('');
      })
      .catch((e) => setError(e.message));
  }, [id]);

  useEffect(load, [load]);
  useAutoRefresh(load);

  if (error) {
    return (
      <div className="empty">
        <Notice>{error}</Notice>
        <Link
          className="btn primary"
          to="/"
        >
          Back to projects
        </Link>
      </div>
    );
  }
  if (!project) return <p className="muted">Loading…</p>;

  return (
    <>
      <Link
        to="/"
        className="back"
      >
        ← All projects
      </Link>
      <div className="detail">
        <article className="card">
          <div className="title-row">
            <h1>{project.title}</h1>
            <Badge status={project.status} />
          </div>
          <p className="muted">
            {project.organization} · Posted{' '}
            {timeAgo(project.created_at)}
          </p>
          <div className="facts big">
            <Fact
              label="Budget"
              value={money(project.budget)}
            />
            <Fact
              label="Duration"
              value={`${project.duration_days} days`}
            />
            <Fact
              label="Deadline"
              value={new Date(project.deadline_at).toLocaleDateString(
                undefined,
                { year: 'numeric', month: 'short', day: 'numeric' },
              )}
            />
            <Fact
              label="Where"
              value={
                project.remote
                  ? `Remote (${project.location})`
                  : project.location
              }
            />
          </div>
          <h2>About this project</h2>
          <p className="prose">{project.description}</p>
          {project.skills && (
            <>
              <h2>Skills needed</h2>
              <Skills list={project.skills} />
            </>
          )}
        </article>
        <aside className="card apply">
          <ApplyPanel project={project} />
        </aside>
      </div>
      <ProjectReviews project={project} />
      <ProjectFeedbackForm project={project} />
    </>
  );
}
