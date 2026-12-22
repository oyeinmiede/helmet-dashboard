import Icon from './Icons';

export default function Header({ online, info, theme, onToggleTheme }) {
  const state = online === null ? 'checking' : online ? 'online' : 'offline';
  const text = online === null ? 'Connecting' : online ? 'Model online' : 'Backend offline';
  return (
    <header className="header">
      <div className="brand">
        <span className="brand-mark"><Icon name="shield-check" size={22} /></span>
        <div>
          <h1>SafeSite Watch</h1>
          <p>Helmet and safety-vest compliance monitoring</p>
        </div>
      </div>
      <div className="header-right">
        {info && online && (
          <span className="chip">{info.model} · {info.classes.length} classes · {info.imgsz}px</span>
        )}
        <span className={`status ${state}`}><i />{text}</span>
        <button className="icon-btn" onClick={onToggleTheme} aria-label="Toggle light and dark theme" title="Toggle theme">
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
      </div>
    </header>
  );
}
