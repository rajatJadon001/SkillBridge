import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api';
import { useAutoRefresh } from './useAutoRefresh';
import { Fact, Notice, Skills, money, timeAgo } from './ui';

function ProjectCard({ project }) {
  const where = project.remote
    ? 'Remote'
    : project.location;
  return (
    <article className="card project-card">
      <div className="card-head">
        <div>
          <h3>
            <Link to={`/projects/${project.id}`}>
              {project.title}
            </Link>
          </h3>
          <p className="muted">
            {project.organization} · Posted{' '}
            {timeAgo(project.created_at)}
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
        <Link
          className="btn primary small"
          to={`/projects/${project.id}`}
        >
          View project
        </Link>
      </div>
      <p className="clamp">{project.description}</p>
      <Skills list={project.skills} />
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
          value={where}
        />
      </div>
    </article>
  );
}

export default function Home() {
  const [search, setSearch] = useState('');
  const [remote, setRemote] = useState(false);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState('open');
  const [refreshTick, setRefreshTick] = useState(0);
  const [total, setTotal] = useState(0);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const requestId = useRef(0);

  useAutoRefresh(() => setRefreshTick((tick) => tick + 1));

  useEffect(() => {
    const currentRequest = ++requestId.current;
    setLoading(true);
    const timer = setTimeout(() => {
      const params = new URLSearchParams({
        q: search,
        page,
        status,
      });
      if (remote) params.set('remote', '1');
      api(`/projects?${params}`)
        .then((data) => {
          if (currentRequest === requestId.current) {
            setProjects(data.projects);
            setTotal(data.total);
            setError('');
          }
        })
        .catch((e) => {
          if (currentRequest === requestId.current) {
            setError(e.message);
          }
        })
        .finally(() => {
          if (currentRequest === requestId.current) {
            setLoading(false);
          }
        });
    }, 250);
    return () => clearTimeout(timer);
  }, [search, remote, page, status, refreshTick]);

  return (
    <>
      <section className="projects-page">
        <header className="projects-intro">
          <div>
            <p className="eyebrow">Project board</p>
            <h1>Find work that builds your next skill.</h1>
            <p className="info-intro">
              Browse short projects from local businesses and find a practical next step.
            </p>
          </div>
        </header>
        <div className="project-toolbar">
          <label className="project-search">
            <span>Search by title or skill</span>
            <input
              type="search"
              value={search}
              maxLength={60}
              placeholder="e.g. design, research, web development"
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="check remote-filter">
            <input
              type="checkbox"
              checked={remote}
              onChange={() => {
                setRemote(!remote);
                setPage(1);
              }}
            />
            Remote only
          </label>
        </div>
        <section className="project-results" aria-live="polite">
        <div className="section-head">
          <h2>
            {status === 'in_progress'
              ? 'In progress projects'
              : `${status[0].toUpperCase()}${status.slice(1)} projects`}
          </h2>
          {!loading && !error && (
            <span className="muted">
              {total === 0
                ? 'No projects'
                : `Showing ${(page - 1) * 10 + 1}–${Math.min(
                    page * 10,
                    total,
                  )} of ${total}`}
            </span>
          )}
        </div>
        <div className="project-status-tabs" aria-label="Project status">
          {[
            ['open', 'Open'],
            ['in_progress', 'In progress'],
            ['completed', 'Completed'],
            ['closed', 'Closed'],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={`btn small ${status === value ? 'primary' : 'ghost'}`}
              aria-pressed={status === value}
              onClick={() => {
                setStatus(value);
                setPage(1);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <Notice>{error}</Notice>
        {loading && (
          <p className="muted">Loading projects…</p>
        )}
        {!loading && !error && projects.length === 0 && (
          <div className="empty">
            <h3>No projects found</h3>
            <p className="muted">
              Try a different word, or turn off “Remote only”.
            </p>
          </div>
        )}
        <div className="grid">
          {projects.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
            />
          ))}
        </div>
        {total > 10 && (
          <div className="pager">
            <button
              className="btn ghost"
              disabled={loading || page === 1}
              onClick={() => setPage((current) => current - 1)}
            >
              Previous
            </button>
            <span className="muted">Page {page}</span>
            <button
              className="btn ghost"
              disabled={loading || page * 10 >= total}
              onClick={() => setPage((current) => current + 1)}
            >
              Next
            </button>
          </div>
        )}
        </section>
      </section>
    </>
  );
}