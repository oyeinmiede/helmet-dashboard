import Icon from './Icons';

const ROWS = [
  { key: 'helmet', label: 'Helmet', icon: 'hard-hat', tone: 'good' },
  { key: 'vest', label: 'Vest', icon: 'vest', tone: 'sky' },
  { key: 'nohelmet', label: 'No helmet', icon: 'hard-hat', tone: 'bad' },
  { key: 'novest', label: 'No vest', icon: 'vest', tone: 'warn' },
];

export default function FrameCounts({ counts }) {
  return (
    <section className="card">
      <h2 className="card-title">Current frame</h2>
      <ul className="counts">
        {ROWS.map((r) => (
          <li key={r.key} className={`count-row t-${r.tone}`}>
            <span className="count-icon"><Icon name={r.icon} size={18} /></span>
            <span className="count-label">{r.label}</span>
            <b>{counts[r.key] || 0}</b>
          </li>
        ))}
      </ul>
    </section>
  );
}
