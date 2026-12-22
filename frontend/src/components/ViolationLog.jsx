import Icon from './Icons';
import { downloadCsv, fmtTime } from '../utils';

export default function ViolationLog({ events, onClear }) {
  return (
    <section className="card log">
      <div className="log-head">
        <h2 className="card-title">Violation log <span className="badge">{events.length}</span></h2>
        <div className="log-actions">
          <button className="btn ghost sm" disabled={!events.length} onClick={() => downloadCsv(events)}><Icon name="download" size={15} /> Export CSV</button>
          <button className="btn ghost sm" disabled={!events.length} onClick={onClear}><Icon name="reset" size={15} /> Reset session</button>
        </div>
      </div>
      {events.length === 0 ? (
        <div className="empty">
          <Icon name="check-circle" size={30} />
          <p>No violations so far. Detected violations appear here with a snapshot, the time and the confidence.</p>
        </div>
      ) : (
        <ul className="events">
          {events.map((e) => (
            <li key={e.id} className={`event ${e.cls}`}>
              {e.snapshot ? <img src={e.snapshot} alt={`Snapshot: ${e.label}`} /> : <div className="noimg" />}
              <div className="event-main">
                <b><i className="dot" />{e.label}</b>
                <span>{fmtTime(e.time)} · {e.source}</span>
              </div>
              <span className="conf">{Math.round(e.confidence * 100)}%</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
