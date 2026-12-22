import Icon from './Icons';

export default function Settings({ settings, setSettings }) {
  const set = (k) => (e) => {
    const t = e.target;
    setSettings((s) => ({ ...s, [k]: t.type === 'checkbox' ? t.checked : Number(t.value) }));
  };
  return (
    <section className="card">
      <h2 className="card-title"><Icon name="sliders" size={16} /> Settings</h2>
      <label className="field">
        <span>Confidence threshold <b>{Math.round(settings.conf * 100)}%</b></span>
        <input type="range" min="0.1" max="0.9" step="0.05" value={settings.conf} onChange={set('conf')} />
      </label>
      <label className="field">
        <span>Alert cooldown <b>{settings.cooldown} s</b></span>
        <input type="range" min="1" max="30" step="1" value={settings.cooldown} onChange={set('cooldown')} />
        <small>One log entry per violation type in this window.</small>
      </label>
      <label className="field">
        <span>Max detections per second <b>{settings.maxFps}</b></span>
        <input type="range" min="1" max="15" step="1" value={settings.maxFps} onChange={set('maxFps')} />
      </label>
      <label className="toggle">
        <input type="checkbox" checked={settings.sound} onChange={set('sound')} />
        <span className="switch" /> Alert sound
      </label>
      <label className="toggle">
        <input type="checkbox" checked={settings.showLabels} onChange={set('showLabels')} />
        <span className="switch" /> Show labels on boxes
      </label>
    </section>
  );
}
