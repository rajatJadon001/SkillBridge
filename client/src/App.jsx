import { useEffect, useState } from 'react';
import { Routes, Route, Link, NavLink, Navigate } from 'react-router-dom';
import { useAuth } from './auth';
import Home from './Home';
import Landing from './Landing';
import ProjectDetail from './ProjectDetail';
import { Login, Register } from './AuthForms';
import Dashboard from './Dashboard';
import ProfilePage from './Profile';
import { About, Contact, Feedback } from './InfoPages';

export default function App() {
  const { user, ready, logout } = useAuth();
  const [theme, setTheme] = useState(
    () => localStorage.getItem('skillbridge-theme') || 'light',
  );
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('skillbridge-theme', theme);
  }, [theme]);

  const closeMenu = () => setMenuOpen(false);
  const canLeaveFeedback =
    user && (user.role === 'student' || user.role === 'business');

  const themeToggleButton = (
    <button
      type="button"
      className="btn ghost theme-toggle"
      aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
      title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
      aria-pressed={theme === 'dark'}
      onClick={() => {
        setTheme((current) => (current === 'light' ? 'dark' : 'light'));
        closeMenu();
      }}
    >
      {theme === 'light' ? (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M20.2 15.1A8.4 8.4 0 0 1 8.9 3.8 8.5 8.5 0 1 0 20.2 15.1Z"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="1.8"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle
            cx="12"
            cy="12"
            r="4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeWidth="1.8"
          />
        </svg>
      )}
      <span className="theme-toggle-label">
        {theme === 'light' ? 'Dark mode' : 'Light mode'}
      </span>
    </button>
  );

  if (!ready) return null;

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link
            to="/"
            className="brand"
          >
            <span
              className="brand-mark"              
              aria-hidden="true"
            />
            <span className="brand-copy">
              <span>SkillBridge</span>
              <small>PROJECT NETWORK</small>
            </span>
          </Link>
          <div className="header-actions">
            <nav className="nav" aria-label="Main">
              <NavLink to="/" end onClick={closeMenu}>
                Home
              </NavLink>
              <NavLink
                className="browse-projects"
                to="/projects"
                onClick={closeMenu}
              >
                Projects
              </NavLink>
              <NavLink to="/about" onClick={closeMenu}>
                About us
              </NavLink>
              <NavLink to="/contact" onClick={closeMenu}>
                Contact
              </NavLink>
              {canLeaveFeedback && (
                <NavLink to="/feedback" onClick={closeMenu}>
                  Feedback
                </NavLink>
              )}
              {user && (
                <NavLink to="/dashboard" onClick={closeMenu}>
                  {user.role === 'business'
                    ? 'My projects'
                    : 'My applications'}
                </NavLink>
              )}
            </nav>
            <div className="account">
              {user ? (
                <>
                  <button
                    className="btn ghost"
                    onClick={() => {
                      const confirmed = window.confirm(
                        'Are you sure you want to sign out?',
                      );
                      if (confirmed) {
                        logout();
                        closeMenu();
                      }
                    }}
                  >
                    Sign out
                  </button>
                  <Link
                    className="btn ghost"
                    to="/profile"
                    onClick={closeMenu}
                  >
                    Edit profile
                  </Link>
                  <Link
                    className="profile-avatar"
                    to="/profile"
                    aria-label="Open profile"
                    title="Profile"
                    onClick={closeMenu}
                  >
                    {user.name?.charAt(0)?.toUpperCase() || 'U'}
                  </Link>
                </>
              ) : (
                <>
                  <NavLink className="btn ghost" to="/login" end onClick={closeMenu}>
                    Sign in
                  </NavLink>
                  <NavLink className="btn primary" to="/register" end onClick={closeMenu}>
                    Sign up
                  </NavLink>
                </>
              )}
              {themeToggleButton}
            </div>

            <button
              type="button"
              className="menu-toggle"
              aria-label="Toggle navigation menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>

          {menuOpen && (
            <div className="mobile-menu">
              <NavLink
                className="btn ghost mobile-project-link"
                to="/projects"
                onClick={closeMenu}
              >
                Projects
              </NavLink>
              <NavLink className="btn ghost" to="/" end onClick={closeMenu}>
                Home
              </NavLink>
              <NavLink className="btn ghost" to="/about" onClick={closeMenu}>
                About us
              </NavLink>
              <NavLink className="btn ghost" to="/contact" onClick={closeMenu}>
                Contact
              </NavLink>
              {canLeaveFeedback && (
                <NavLink className="btn ghost" to="/feedback" onClick={closeMenu}>
                  Feedback
                </NavLink>
              )}
              <div className="mobile-account-unit">
                <p className="mobile-account-label">Account</p>
                {!user && (
                  <>
                    <NavLink className="btn ghost" to="/login" end onClick={closeMenu}>
                      Sign in
                    </NavLink>
                    <NavLink className="btn primary" to="/register" end onClick={closeMenu}>
                      Sign up
                    </NavLink>
                  </>
                )}
                {user && (
                  <>
                    <Link className="btn ghost" to="/dashboard" onClick={closeMenu}>
                      {user.role === 'business' ? 'My projects' : 'My applications'}
                    </Link>
                    <Link className="btn ghost" to="/profile" onClick={closeMenu}>
                      Edit profile
                    </Link>
                    <button
                      className="btn ghost"
                      onClick={() => {
                        const confirmed = window.confirm(
                          'Are you sure you want to sign out?',
                        );
                        if (confirmed) {
                          logout();
                          closeMenu();
                        }
                      }}
                    >
                      Sign out
                    </button>
                  </>
                )}
                {themeToggleButton}
              </div>
            </div>
          )}
        </div>
      </header>

      <main className="page">
        <Routes>
          <Route
            path="/"
            element={<Landing />}
          />
          <Route path="/projects" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route
            path="/contact"
            element={<Contact />}
          />
          <Route
            path="/feedback"
            element={
              canLeaveFeedback ? <Feedback /> : <Navigate to="/login" replace />
            }
          />
          <Route
            path="/projects/:id"
            element={<ProjectDetail />}
          />
          <Route
            path="/login"
            element={
              user ? (
                <Navigate to="/dashboard" />
              ) : (
                <Login />
              )
            }
          />
          <Route
            path="/register"
            element={
              user ? (
                <Navigate to="/dashboard" />
              ) : (
                <Register />
              )
            }
          />
          <Route
            path="/dashboard"
            element={
              user ? (
                <Dashboard />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="/profile"
            element={
              user ? (
                <ProfilePage />
              ) : (
                <Navigate to="/login" />
              )
            }
          />
          <Route
            path="*"
            element={
              <div className="empty">
                <h2>Page not found</h2>
                <Link
                  className="btn primary"
                  to="/"
                >
                  Back to projects
                </Link>
              </div>
            }
          />
        </Routes>
      </main>

      <footer className="footer">
        <nav className="footer-links" aria-label="Footer">
          <Link to="/about">About us</Link>
          <Link to="/contact">Contact us</Link>
          {canLeaveFeedback && <Link to="/feedback">Feedback</Link>}
        </nav>
        © 2026 SkillBridge. All rights reserved by <b>Rajat</b> and <b>Team</b>.
      </footer>
    </div>
  );
}
