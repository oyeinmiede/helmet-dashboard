import Icon from './Icons';
import { fmtDuration } from '../utils';

export default function Kpis({ live, session, events }) {
  const uptime = session.startedAt ? (Date.now() - session.startedAt) / 1000 : 0;
  const helmet = events.filter((e) => e.cls === 'nohelmet').length;
  const vest = events.filter((e) => e.cls === 'novest').length;
  const c = live.compliance;
  const tone = c == null ? 'idle' : c >= 80 ? 'good' : c >= 50 ? 'warn' : 'bad';

  return (
    <section className="kpis">
      <article className={`card kpi tone-${tone}`}>
        <div className="kpi-top"><span className="kpi-icon"><Icon name="shield-check" /></span><span>Live compliance</span></div>
        <b className="kpi-value">{c == null ? '--' : `${Math.round(c)}%`}</b>
        <div className="meter"><i style={{ width: `${c == null ? 0 : c}%` }} /></div>
        <small>Share of detections in frame that are Helmet or Vest</small>
      </article>

      <article className={`card kpi tone-${events.length ? 'bad' : 'idle'}`}>
        <div className="kpi-top"><span className="kpi-icon"><Icon name="alert" /></span><span>Violations logged</span></div>
        <b className="kpi-value">{events.length}</b>
        <small>{helmet} no helmet · {vest} no vest</small>
      </article>

      <article className="card kpi tone-idle">
        <div className="kpi-top"><span className="kpi-icon"><Icon name="activity" /></span><span>Detection rate</span></div>
        <b className="kpi-value">{live.fps ? live.fps.toFixed(1) : '--'}<em> FPS</em></b>
        <small>Model {live.serverMs ? `${live.serverMs.toFixed(0)} ms` : '--'} · round trip {live.latency ? `${live.latency.toFixed(0)} ms` : '--'}</small>
      </article>

      <article className="card kpi tone-idle">
        <div className="kpi-top"><span className="kpi-icon"><Icon name="layers" /></span><span>Session</span></div>
        <b className="kpi-value">{session.frames}<em> frames</em></b>
        <small>Running time {fmtDuration(uptime)}</small>
      </article>
    </section>
  );
}
