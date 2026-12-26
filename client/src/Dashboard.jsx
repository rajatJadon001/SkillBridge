import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { API_BASE, api } from './api';
import { useAuth } from './auth';
import { useAutoRefresh } from './useAutoRefresh';
import { Badge, Fact, Notice, money, timeAgo } from './ui';


function StudentDashboard() {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const load = useCallback(() => {
    api('/applications/mine')
      .then((data) => setApplications(data.applications))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useAutoRefresh(load);

  const withdraw = async (id) => {
    if (!window.confirm('Withdraw this application?'))
      return;
    try {
      await api(`/applications/${id}`, {
        method: 'DELETE',
      });
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const count = (status) =>
    applications.filter((a) => a.status === status).length;

  const statusOptions = [
    { value: 'all', label: 'All' },
    { value: 'pending', label: 'Pending' },
    { value: 'accepted', label: 'Accepted' },
    { value: 'rejected', label: 'Rejected' },
  ];

  const visibleApplications =
    statusFilter === 'all'
      ? applications
      : applications.filter(
          (application) =>
            application.status === statusFilter,
        );

  return (
    <>
      <div className="section-head">
        <h1>My applications</h1>
        <Link
          className="btn primary"
          to="/"
        >
          Find more projects
        </Link>
      </div>
      <div
        className="stats"
        role="tablist"
        aria-label="Application status filters"
      >
        {statusOptions.map(({ value, label }) => (
          <button
            key={value}
            type="button"
            className={`fact ${statusFilter === value ? 'active' : ''}`}
            aria-pressed={statusFilter === value}
            onClick={() => setStatusFilter(value)}
          >
            <span className="fact-label">{label}</span>
            <span className="fact-value">
              {value === 'all'
                ? applications.length
                : count(value)}
            </span>
          </button>
        ))}
      </div>
      <Notice>{error}</Notice>
      {loading && <p className="muted">Loading…</p>}
      {!loading && applications.length === 0 && (
        <div className="empty">
          <h3>You haven't applied to anything yet</h3>
          <p className="muted">
            Browse open projects and apply to one.
          </p>
          <Link
            className="btn primary"
            to="/"
          >
            Browse projects
          </Link>
        </div>
      )}
      {!loading &&
        applications.length > 0 &&
        visibleApplications.length === 0 && (
          <div className="empty">
            <h3>
              {statusFilter === 'all'
                ? 'No applications found'
                : `No ${statusFilter} applications found`}
            </h3>
            <p className="muted">
              {statusFilter === 'all'
                ? 'You do not have any applications yet.'
                : `You do not have any ${statusFilter} applications yet.`}
            </p>
          </div>
        )}
      <div className="stack">
        {visibleApplications.map((app) => (
          <article
            className="card row-card"
            key={app.id}
          >
            <div>
              <h3>
                <Link to={`/projects/${app.project_id}`}>
                  {app.title}
                </Link>
              </h3>
              <p className="muted">
                {app.organization} · Applied{' '}
                {timeAgo(app.created_at)}
              </p>
              {app.status === 'accepted' && (
                <p className="good">
                  You're in! The business will contact you
                  by email.
                </p>
              )}
              {app.status === 'accepted' && app.certificate_enabled && (
                <p className="good">
                  Certificate ready. Download it from your application.
                </p>
              )}
              {app.status === 'accepted' && app.project_status === 'completed' && (
                <Link
                  className="btn ghost small"
                  to={`/projects/${app.project_id}`}
                >
                  Leave project feedback
                </Link>
              )}
            </div>
            <div className="row-actions">
              <Badge status={app.status} />
              {app.status === 'pending' && (
                <button
                  className="btn ghost small"
                  onClick={() => withdraw(app.id)}
                >
                  Withdraw
                </button>
              )}
              {app.status === 'accepted' && app.certificate_enabled && (
                <a
                  className="btn primary small"
                  href={`${API_BASE}/applications/${app.id}/certificate`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Download certificate
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}

/* Business */

const blank = {
  title: '',
  description: '',
  skills: '',
  budget: 0,
  duration_days: 0,
  location: '',
  remote: false,
};

function PostForm({ onDone, onCancel }) {
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');
  const set = (key) => (e) =>
    setForm({
      ...form,
      [key]: e.target.value,
    });

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    try {
      await api('/projects', {
        method: 'POST',
        body: {
          ...form,
          budget: Number(form.budget),
          duration_days: Number(form.duration_days),
        },
      });
      onDone();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <form
      className="card post-form"
      onSubmit={submit}
    >
      <h2>Post a new project</h2>
      <div className="field">
        <label htmlFor="title">Project title</label>
        <input
          id="title"
          required
          minLength={5}
          maxLength={120}
          placeholder="Enter your project title"
          value={form.title}
          onChange={set('title')}
        />
      </div>
      <div className="field">
        <label htmlFor="desc">What needs to be done?</label>
        <textarea
          id="desc"
          required
          rows={5}
          minLength={20}
          maxLength={3000}
          value={form.description}
          onChange={set('description')}
        />
        <small className="hint">
          At least 20 characters.
        </small>
      </div>
      <div className="field">
        <label htmlFor="skills">Skills needed</label>
        <input
          id="skills"
          maxLength={200}
          placeholder="Enter your skills and seperated by comma"
          value={form.skills}
          onChange={set('skills')}
        />
      </div>
      <div className="two">
        <div className="field">
          <label htmlFor="budget">Budget INR</label>
          <input
            id="budget"
            type="number"
            min={0}
            max={10000000}
            value={form.budget}
            onChange={set('budget')}
          />
          <small className="hint">
            Enter 0 for unpaid.
          </small>
        </div>
        <div className="field">
          <label htmlFor="days">Duration (days)</label>
          <input
            id="days"
            type="number"
            min={1}
            max={90}
            value={form.duration_days}
            onChange={set('duration_days')}
          />
          <small className="hint">1 to 90 days.</small>
        </div>
      </div>
      <div className="field">
        <label htmlFor="loc">Location</label>
        <input
          id="loc"
          required
          maxLength={100}
          placeholder="City or area"
          value={form.location}
          onChange={set('location')}
        />
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={form.remote}
          onChange={(e) =>
            setForm({ ...form, remote: e.target.checked })
          }
        />
        This work can be done remotely
      </label>
      <Notice>{error}</Notice>
      <div className="actions">
        <button className="btn primary">
          Publish project
        </button>
        <button
          type="button"
          className="btn ghost"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </form>
  );
}

function Applicants({ projectId }) {
  const [applications, setApplications] = useState(null);
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api(`/projects/${projectId}/applications`)
      .then((data) => {
        setApplications(data.applications);
        setError('');
      })
      .catch((e) => setError(e.message));
  }, [projectId]);

  useEffect(load, [load]);
  useAutoRefresh(load);

  const decide = async (id, status) => {
    try {
      await api(`/applications/${id}`, {
        method: 'PATCH',
        body: { status },
      });
      setApplications(
        applications.map((a) =>
          a.id === id ? { ...a, status } : a,
        ),
      );
    } catch (e) {
      setError(e.message);
    }
  };

  const toggleCertificate = async (id, enabled, sendEmail = false) => {
    try {
      const data = await api(`/applications/${id}/certificate`, {
        method: 'PATCH',
        body: { enabled, send_email: sendEmail },
      });
      setApplications(
        applications.map((app) =>
          app.id === id
            ? { ...app, certificate_enabled: data.certificateEnabled ? 1 : 0 }
            : app,
        ),
      );
      if (sendEmail && data.notificationSent) {
        setError('');
      }
    } catch (e) {
      setError(e.message);
    }
  };

  if (error) return <Notice>{error}</Notice>;
  if (!applications)
    return <p className="muted">Loading applicants…</p>;
  if (!applications.length) {
    return <p className="muted">No applications yet.</p>;
  }
  return (
    <div className="applicants">
      {applications.map((a) => (
        <div
          className="applicant"
          key={a.id}
        >
          <div className="applicant-head">
            <div>
              <strong>{a.name}</strong>
              <br />
              <a href={`mailto:${a.email}`}>{a.email}</a>
              {a.age != null && (
                <dl className="applicant-details">
                  <div>
                    <dt>Age</dt>
                    <dd>{a.age}</dd>
                  </div>
                  <div>
                    <dt>Contact</dt>
                    <dd>
                      <a href={`tel:${a.contact_number}`}>
                        {a.contact_number}
                      </a>
                    </dd>
                  </div>
                  <div>
                    <dt>Course</dt>
                    <dd>{a.course}</dd>
                  </div>
                  <div>
                    <dt>College</dt>
                    <dd>{a.college}</dd>
                  </div>
                </dl>
              )}
            </div>
            <Badge status={a.status} />
          </div>
          <p className="prose">{a.message}</p>
          {a.age != null && (
            <a
              className="btn ghost small"
              href={`${API_BASE}/applications/${a.id}/resume`}
            >
              Download resume
            </a>
          )}
          {a.status === 'pending' && (
            <div className="actions">
              <button
                className="btn primary small"
                onClick={() => decide(a.id, 'accepted')}
              >
                Accept
              </button>
              <button
                className="btn ghost small"
                onClick={() => decide(a.id, 'rejected')}
              >
                Decline
              </button>
            </div>
          )}
          {a.status === 'accepted' && (
            <div className="certificate-box">
              <label className="check inline-check">
                <input
                  type="checkbox"
                  checked={Boolean(a.certificate_enabled)}
                  onChange={(e) =>
                    toggleCertificate(
                      a.id,
                      e.target.checked,
                      false,
                    )
                  }
                />
                Certificate available
              </label>
              {a.certificate_enabled && (
                <>
                  <a
                    className="btn ghost small"
                    href={`${API_BASE}/applications/${a.id}/certificate`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Download certificate
                  </a>
                  <button
                    className="btn primary small"
                    onClick={() =>
                      toggleCertificate(a.id, true, true)
                    }
                  >
                    Send by email
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function ProjectFeedback({ projectId }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api(`/projects/${projectId}/feedback`)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((requestError) => {
        if (active) setError(requestError.message);
      });
    return () => {
      active = false;
    };
  }, [projectId]);

  if (error) return <Notice>{error}</Notice>;
  if (!data) return <p className="muted">Loading reviews and feedback…</p>;

  return (
    <div className="project-feedback-results">
      <section>
        <h3>Public reviews ({data.reviews.length})</h3>
        {data.reviews.length === 0 ? (
          <p className="muted">No public reviews yet.</p>
        ) : (
          data.reviews.map((item, index) => (
            <article className="project-feedback-item" key={`${item.student_name}-${item.created_at}-${index}`}>
              <p className="project-feedback-heading">
                <strong>{item.student_name}</strong>
                <span>{item.rating} / 5</span>
              </p>
              <p>{item.review}</p>
              <small className="muted">
                {new Date(item.created_at).toLocaleDateString()}
              </small>
            </article>
          ))
        )}
      </section>
      <section>
        <h3>Private feedback ({data.feedback.length})</h3>
        {data.feedback.length === 0 ? (
          <p className="muted">No private feedback yet.</p>
        ) : (
          data.feedback.map((item, index) => (
            <article className="project-feedback-item" key={`${item.email}-${item.created_at}-${index}`}>
              <p className="project-feedback-heading">
                <strong>{item.student_name}</strong>
                <a href={`mailto:${item.email}`}>{item.email}</a>
              </p>
              <p>{item.message}</p>
              <small className="muted">
                {new Date(item.created_at).toLocaleDateString()}
              </small>
            </article>
          ))
        )}
      </section>
    </div>
  );
}

function ProjectRow({ project, onChanged, onError }) {
  const [showApplicants, setShowApplicants] =
    useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showExtension, setShowExtension] = useState(false);
  const [extensionDays, setExtensionDays] = useState('7');

  const setStatus = async (status) => {
    try {
      await api(`/projects/${project.id}/status`, {
        method: 'PATCH',
        body: { status },
      });
      onChanged();
    } catch (e) {
      onError(e.message);
    }
  };

  const extendDeadline = async (event) => {
    event.preventDefault();
    const days = Number(extensionDays);
    if (!Number.isInteger(days) || days < 1 || days > 90) {
      onError('Enter an extension between 1 and 90 days.');
      return;
    }
    try {
      await api(`/projects/${project.id}/extend`, {
        method: 'PATCH',
        body: { days },
      });
      setShowExtension(false);
      onChanged();
    } catch (e) {
      onError(e.message);
    }
  };

  const remove = async () => {
    if (
      !window.confirm(
        'Delete this project and all its applications?',
      )
    ) {
      return;
    }
    try {
      await api(`/projects/${project.id}`, {
        method: 'DELETE',
      });
      onChanged();
    } catch (e) {
      onError(e.message);
    }
  };

  return (
    <article className="card">
      <div className="card-head">
        <div>
          <h3>
            <Link to={`/projects/${project.id}`}>
              {project.title}
            </Link>
          </h3>
          <p className="muted">
            Posted {timeAgo(project.created_at)} ·{' '}
            {project.applicants}{' '}
            {project.applicants === 1
              ? 'applicant'
              : 'applicants'}
            {project.deadline_at && (
              <>
                {' '}· Deadline{' '}
                {new Date(project.deadline_at).toLocaleDateString(
                  undefined,
                  { year: 'numeric', month: 'short', day: 'numeric' },
                )}
              </>
            )}
          </p>
        </div>
        <Badge status={project.status} />
      </div>
      <div className="facts">
        <Fact
          label="Budget"
          value={money(project.budget)}
        />
        <Fact
          label="Duration"
          value={`${project.duration_days} days`}
        />
        <Fact
          label="Where"
          value={
            project.remote ? 'Remote' : project.location
          }
        />
      </div>
      <div className="actions">
        <button
          className="btn primary small"
          onClick={() => setShowApplicants(!showApplicants)}
        >
          {showApplicants
            ? 'Hide applicants'
            : 'View applicants'}
        </button>
        <button
          className="btn ghost small"
          aria-expanded={showFeedback}
          onClick={() => setShowFeedback((shown) => !shown)}
        >
          {showFeedback ? 'Hide reviews' : 'Reviews & feedback'}
        </button>
        {project.status === 'open' && (
          <button
            className="btn ghost small"
            onClick={() => setStatus('closed')}
          >
            Close applications
          </button>
        )}
        {(project.status === 'closed' ||
          project.status === 'completed') && (
          <button
            className="btn ghost small"
            onClick={() => setStatus('open')}
          >
            Reopen
          </button>
        )}
        {(project.status === 'open' ||
          project.status === 'closed') && (
          <button
            className="btn ghost small"
            onClick={() => setStatus('in_progress')}
          >
            Start project
          </button>
        )}
        {project.status === 'in_progress' && (
          <button
            className="btn ghost small"
            onClick={() => setStatus('completed')}
          >
            Mark completed
          </button>
        )}
        {project.status !== 'completed' && (
          <button
            className="btn ghost small"
            onClick={() => setShowExtension(!showExtension)}
          >
            {showExtension ? 'Cancel extension' : 'Extend time'}
          </button>
        )}
        <button
          className="btn danger small"
          onClick={remove}
        >
          Delete
        </button>
      </div>
      {showExtension && project.status !== 'completed' && (
        <form className="actions deadline-extension-actions" onSubmit={extendDeadline}>
          <label className="field">
            Add days to deadline (1–90)
            <input
              type="number"
              min="1"
              max="90"
              step="1"
              required
              value={extensionDays}
              onChange={(event) => setExtensionDays(event.target.value)}
            />
          </label>
          <button className="btn primary small" type="submit">
            Extend deadline
          </button>
        </form>
      )}
      {showApplicants && (
        <Applicants projectId={project.id} />
      )}
      {showFeedback && <ProjectFeedback projectId={project.id} />}
    </article>
  );
}

function BusinessDashboard() {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [posting, setPosting] = useState(false);
  const [success, setSuccess] = useState('');

  const load = useCallback(() => {
    api('/projects/mine')
      .then((data) => setProjects(data.projects))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);
  useAutoRefresh(load);

  return (
    <>
      <div className="section-head">
        <h1>My projects</h1>
        {!posting && (
          <button
            className="btn primary"
            onClick={() => {
              setPosting(true);
              setSuccess('');
            }}
          >
            + Post a project
          </button>
        )}
      </div>
      <Notice type="success">{success}</Notice>
      <Notice>{error}</Notice>
      {posting && (
        <PostForm
          onCancel={() => setPosting(false)}
          onDone={() => {
            setPosting(false);
            setSuccess(
              'Your project is now live for students.',
            );
            load();
          }}
        />
      )}
      {loading && <p className="muted">Loading…</p>}
      {!loading && projects.length === 0 && !posting && (
        <div className="empty">
          <h3>You haven’t posted a project yet</h3>
          <p className="muted">
            Describe a short task and students will apply.
          </p>
        </div>
      )}
      <div className="stack">
        {projects.map((project) => (
          <ProjectRow
            key={project.id}
            project={project}
            onChanged={load}
            onError={setError}
          />
        ))}
      </div>
    </>
  );
}

export default function Dashboard() {
  const { user } = useAuth();

  return user.role === 'business' ? (
    <BusinessDashboard />
  ) : (
    <StudentDashboard />
  );
}
