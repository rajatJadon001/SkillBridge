import { Link } from 'react-router-dom';
import { useAuth } from './auth';

const steps = [
  ['01', 'Pick a project', 'Find a short project from a business with a real task to solve.'],
  ['02', 'Work through the brief', 'Turn the project brief into a useful contribution with a real team.'],
  ['03', 'Take the proof with you', 'Show how you think and what you can do—not just what you studied.'],
];

export default function Landing() {
  const { user } = useAuth();

  return (
    <div className="landing-page">
      <section className="home-hero">
        <div className="home-copy">
          <p className="eyebrow home-eyebrow">Real projects for emerging talent</p>
          <h1>Get experience by doing the work.</h1>
          <p className="home-intro">
            SkillBridge connects learners with local businesses that have a real
            task to solve. Choose a short project, work with a real team, and leave
            with something you can talk about.
          </p>
          <div className="home-actions">
            <Link className="btn accent" to="/projects">
              Browse project briefs
            </Link>
            <Link className="btn outline-light" to={user ? '/dashboard' : '/register'}>
              {user ? 'Go to my workspace' : 'Join SkillBridge'}
            </Link>
          </div>
          <p className="home-note">Short briefs <span /> Local businesses <span /> Real teams</p>
        </div>
        <figure className="home-image">
          <img
            src="/team-collaboration.jpg"
            alt="A team collaborating around laptops at a table"
          />
          <figcaption>Learn by contributing to work that needs doing.</figcaption>
        </figure>
      </section>

      <section className="home-steps" aria-labelledby="steps-title">
        <div className="home-steps-heading">
          <p className="eyebrow">How SkillBridge works</p>
          <h2 id="steps-title">A clear brief. A real team. Work you can point to.</h2>
        </div>
        <div className="home-steps-grid">
          {steps.map(([number, title, text]) => (
            <article key={number}>
              <span className="step-number">{number}</span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}