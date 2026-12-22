import { useCallback, useEffect, useRef, useState } from 'react';
import { health } from './api';
import { beep } from './utils';
import Header from './components/Header';
import Stage from './components/Stage';
import Kpis from './components/Kpis';
import FrameCounts from './components/FrameCounts';
import Settings from './components/Settings';
import ViolationLog from './components/ViolationLog';

const DEFAULTS = { conf: 0.4, cooldown: 5, maxFps: 8, sound: true, showLabels: true };
const EMPTY_LIVE = { counts: {}, compliance: null, latency: 0, serverMs: 0, fps: 0 };

function useStoredState(key, initial) {
  const [value, setValue] = useState(() => {
    try { return { ...initial, ...JSON.parse(localStorage.getItem(key) || '{}') }; } catch { return initial; }
  });
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ } }, [key, value]);
  return [value, setValue];
}

export default function App() {
  const [settings, setSettings] = useStoredState('safesite-settings', DEFAULTS);
  const [online, setOnline] = useState(null);
  const [info, setInfo] = useState(null);
  const [live, setLive] = useState(EMPTY_LIVE);
  const [session, setSession] = useState({ frames: 0, startedAt: null });
  const [events, setEvents] = useState([]);
  const [alertUntil, setAlertUntil] = useState({ until: 0, labels: [] });
  const [, tick] = useState(0);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem('safesite-theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    } catch { return 'light'; }
  });
  const lastLogged = useRef({});
  const frameTimes = useRef([]);
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem('safesite-theme', theme); } catch { /* ignore */ }
  }, [theme]);

  // backend health check
  useEffect(() => {
    let stop = false;
    const check = async () => {
      try { const h = await health(); if (!stop) { setInfo(h); setOnline(true); } } catch { if (!stop) setOnline(false); }
    };
    check();
    const id = setInterval(check, 8000);
    return () => { stop = true; clearInterval(id); };
  }, []);

  // keeps the alert banner timing accurate
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 300);
    return () => clearInterval(id);
  }, []);

  const handleResult = useCallback((res, meta) => {
    const nowMs = Date.now();
    const perf = performance.now();
    frameTimes.current = [...frameTimes.current.filter((t) => perf - t < 3000), perf];
    const span = (frameTimes.current.at(-1) - frameTimes.current[0]) / 1000;
    const fps = frameTimes.current.length > 1 ? (frameTimes.current.length - 1) / span : 0;

    const counts = {};
    for (const d of res.detections) counts[d.key] = (counts[d.key] || 0) + 1;
    const total = res.detections.length;
    const good = (counts.helmet || 0) + (counts.vest || 0);

    setLive((prev) => {
      let compliance = prev.compliance;
      if (total > 0) {
        const ratio = (good / total) * 100;
        compliance = prev.compliance == null ? ratio : prev.compliance * 0.7 + ratio * 0.3;
      }
      return { counts, compliance, latency: meta.latency, serverMs: res.inference_ms, fps };
    });
    setSession((s) => ({ frames: s.frames + 1, startedAt: s.startedAt || nowMs }));

    const violations = res.detections.filter((d) => d.violation);
    if (violations.length) {
      setAlertUntil({ until: nowMs + 2500, labels: [...new Set(violations.map((v) => v.label))] });
      const fresh = [];
      for (const key of new Set(violations.map((v) => v.key))) {
        if (nowMs - (lastLogged.current[key] || 0) < settingsRef.current.cooldown * 1000) continue;
        lastLogged.current[key] = nowMs;
        const best = violations.filter((v) => v.key === key).sort((a, b) => b.confidence - a.confidence)[0];
        fresh.push({ id: `${nowMs}-${key}`, time: new Date(nowMs), cls: key, label: best.label, confidence: best.confidence, source: meta.source, snapshot: meta.getSnapshot() });
      }
      if (fresh.length) {
        setEvents((e) => [...fresh, ...e].slice(0, 200));
        if (settingsRef.current.sound) beep();
      }
    }
  }, []);

  const handleStop = useCallback(() => {
    setLive((l) => ({ ...l, counts: {}, fps: 0 }));
    frameTimes.current = [];
  }, []);

  const clearSession = () => {
    setEvents([]);
    setSession({ frames: 0, startedAt: null });
    setLive(EMPTY_LIVE);
    lastLogged.current = {};
    setAlertUntil({ until: 0, labels: [] });
  };

  const alert = { active: Date.now() < alertUntil.until, labels: alertUntil.labels };

  return (
    <div className="app">
      <Header online={online} info={info} theme={theme} onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))} />
      <Kpis live={live} session={session} events={events} />
      <main className="layout">
        <div className="col-main">
          <Stage settings={settings} online={online} onResult={handleResult} onStop={handleStop} alert={alert} />
          <ViolationLog events={events} onClear={clearSession} />
        </div>
        <aside className="col-side">
          <FrameCounts counts={live.counts} />
          <Settings settings={settings} setSettings={setSettings} />
        </aside>
      </main>
      <footer className="footer">Final Year Project by Gabrielle Duere · Helmet and Safety-Vest Detection with YOLO</footer>
    </div>
  );
}
