export const money = (amount) => {
  if (!amount) return 'Unpaid';
  return '₹' + Number(amount).toLocaleString('en-IN');
};

export const timeAgo = (date) => {
  const days = Math.floor(
    (Date.now() - new Date(date).getTime()) / 86400000,
  );
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
};

export function Notice({ type = 'error', children }) {
  if (!children) return null;
  return (
    <p
      className={`notice ${type}`}
      role={type === 'error' ? 'alert' : 'status'}
    >
      {children}
    </p>
  );
}

export function Badge({ status }) {
  const label =
    status.charAt(0).toUpperCase() + status.slice(1);
  return <span className={`badge ${status}`}>{label}</span>;
}

export function Skills({ list }) {
  const skills = list
    .split(',')
    .map((skill) => skill.trim())
    .filter(Boolean);
  if (!skills.length) return null;
  return (
    <ul className="skills">
      {skills.map((skill) => (
        <li key={skill}>{skill}</li>
      ))}
    </ul>
  );
}

export function Fact({ label, value }) {
  return (
    <div className="fact">
      <span className="fact-label">{label}</span>
      <span className="fact-value">{value}</span>
    </div>
  );
}
