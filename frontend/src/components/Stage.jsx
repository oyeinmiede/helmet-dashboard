import { useCallback, useEffect, useRef, useState } from 'react';
import { detect } from '../api';
import { drawBoxes, grabFrame, makeThumb, primeAudio } from '../utils';
import Icon from './Icons';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SOURCES = [
  { id: 'webcam', icon: 'camera', label: 'Webcam' },
  { id: 'video', icon: 'video', label: 'Video file' },
  { id: 'image', icon: 'image', label: 'Image' },
];
const OFFLINE_MSG = 'Cannot reach the detection server. Check that the backend is running.';

export default function Stage({ settings, online, onResult, onStop, alert }) {
  const [source, setSource] = useState('webcam');
  const [running, setRunning] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [fileName, setFileName] = useState('');
  const videoRef = useRef(null);
  const imgRef = useRef(null);
  const canvasRef = useRef(null);
  const fileRef = useRef(null);
  const latest = useRef([]);
  const stream = useRef(null);
  const objectUrl = useRef(null);
  const settingsRef = useRef(settings);
  const onResultRef = useRef(onResult);
  const sourceRef = useRef(source);
  settingsRef.current = settings;
  onResultRef.current = onResult;
  sourceRef.current = source;

  const mediaEl = () => (sourceRef.current === 'image' ? imgRef.current : videoRef.current);

  // media frame + latest boxes, repainted every animation frame
  const render = useCallback(() => {
    const canvas = canvasRef.current;
    const m = mediaEl();
    if (!canvas || !m) return;
    const w = m.videoWidth || m.naturalWidth;
    const h = m.videoHeight || m.naturalHeight;
    if (!w || !h) return;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    ctx.drawImage(m, 0, 0, w, h);
    drawBoxes(ctx, latest.current, w, h, settingsRef.current.showLabels);
  }, []);

  useEffect(() => {
    let raf;
    const loop = () => {
      render();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [render]);

  // one detection request, then report the result upward
  const analyse = useCallback(async () => {
    const m = mediaEl();
    if (!m) return;
    const t0 = performance.now();
    const blob = await grabFrame(m);
    if (!blob) return;
    const res = await detect(blob, settingsRef.current.conf);
    latest.current = res.detections;
    render(); // so the snapshot already contains the boxes
    onResultRef.current(res, {
      latency: performance.now() - t0,
      source: sourceRef.current === 'webcam' ? 'Webcam' : fileName || 'File',
      getSnapshot: () => makeThumb(canvasRef.current),
    });
  }, [render, fileName]);

  // continuous detection loop for webcam and video
  useEffect(() => {
    if (!running || source === 'image') return undefined;
    let cancelled = false;
    (async () => {
      while (!cancelled) {
        const t0 = performance.now();
        const v = videoRef.current;
        try {
          if (v && v.readyState >= 2 && !v.paused && !v.ended) await analyse();
          setError('');
        } catch (e) {
          if (cancelled) break;
          setError(OFFLINE_MSG);
          await sleep(1500);
        }
        await sleep(Math.max(0, 1000 / settingsRef.current.maxFps - (performance.now() - t0)));
      }
    })();
    return () => { cancelled = true; };
  }, [running, source, analyse]);

  const stopMedia = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    const v = videoRef.current;
    if (v) {
      v.pause();
      if (v.srcObject) v.srcObject = null;
    }
  }, []);

  useEffect(() => () => { stopMedia(); if (objectUrl.current) URL.revokeObjectURL(objectUrl.current); }, [stopMedia]);

  const reset = () => {
    stopMedia();
    setRunning(false);
    setReady(false);
    setError('');
    latest.current = [];
    onStop();
  };

  const switchSource = (id) => {
    if (id === source) return;
    reset();
    setFileName('');
    setSource(id);
  };

  const start = async () => {
    setError('');
    primeAudio();
    const v = videoRef.current;
    try {
      if (source === 'webcam') {
        stream.current = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        v.srcObject = stream.current;
        v.muted = true;
        await v.play();
        setReady(true);
        setRunning(true);
      } else if (source === 'video') {
        if (!v.src) { fileRef.current.click(); return; }
        await v.play();
        setRunning(true);
      }
    } catch (e) {
      setError(source === 'webcam' ? 'Could not open the webcam. Allow camera access and try again.' : 'Could not play this video.');
    }
  };

  const stop = () => {
    stopMedia();
    setRunning(false);
    latest.current = [];
    onStop();
  };

  const onFile = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    setFileName(f.name);
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
    objectUrl.current = URL.createObjectURL(f);
    latest.current = [];
    setError('');
    primeAudio();
    if (source === 'image') {
      imgRef.current.onload = () => { setReady(true); analyse().catch(() => setError(OFFLINE_MSG)); };
      imgRef.current.src = objectUrl.current;
    } else {
      const v = videoRef.current;
      v.srcObject = null;
      v.src = objectUrl.current;
      v.loop = true;
      v.muted = true;
      v.onloadeddata = async () => { setReady(true); try { await v.play(); setRunning(true); } catch { /* the user can press Start */ } };
      v.load();
    }
  };

  const placeholder = {
    webcam: ['camera', 'Camera is off', online ? 'Press Start camera and allow access.' : 'Start the backend first.'],
    video: ['video', 'No video selected', online ? (fileName ? 'Loading video' : 'Choose a site video to analyse.') : 'Start the backend first.'],
    image: ['image', 'No image selected', online ? (fileName ? 'Loading image' : 'Choose a site photo to analyse.') : 'Start the backend first.'],
  }[source];

  return (
    <section className="card stage">
      <div className="stage-top">
        <div className="tabs" role="tablist" aria-label="Video source">
          {SOURCES.map((s) => (
            <button key={s.id} role="tab" aria-selected={source === s.id} className={`tab ${source === s.id ? 'active' : ''}`} onClick={() => switchSource(s.id)}>
              <Icon name={s.icon} size={16} /> {s.label}
            </button>
          ))}
        </div>
        <div className="stage-actions">
          {source !== 'webcam' && (
            <button className="btn ghost" onClick={() => fileRef.current.click()}>
              <Icon name="upload" size={16} /> {fileName ? 'Change file' : source === 'image' ? 'Choose image' : 'Choose video'}
            </button>
          )}
          {source === 'image' ? (
            <button className="btn primary" disabled={!ready || !online} onClick={() => analyse().catch(() => setError(OFFLINE_MSG))}>
              <Icon name="refresh" size={16} /> Analyse again
            </button>
          ) : running ? (
            <button className="btn danger" onClick={stop}><Icon name="stop" size={16} /> Stop</button>
          ) : (
            <button className="btn primary" disabled={!online} onClick={start}><Icon name="play" size={16} /> {source === 'webcam' ? 'Start camera' : 'Start'}</button>
          )}
        </div>
      </div>

      <div className={`viewport ${ready ? 'ready' : ''} ${alert.active ? 'alerting' : ''}`}>
        <canvas ref={canvasRef} />
        {!ready && (
          <div className="placeholder">
            <span className="placeholder-icon"><Icon name={placeholder[0]} size={30} /></span>
            <h3>{placeholder[1]}</h3>
            <p>{placeholder[2]}</p>
          </div>
        )}
        {running && <span className="live"><i /> Live</span>}
        <div className={`banner ${alert.active ? 'show' : ''}`} role="alert" aria-live="assertive">
          <Icon name="shield-alert" size={22} />
          <div>
            <b>Safety violation detected</b>
            <span>{alert.labels.join(', ') || ' '}</span>
          </div>
        </div>
      </div>

      {error && <p className="error"><Icon name="alert" size={16} /> {error}</p>}
      <video ref={videoRef} playsInline muted className="hidden" />
      <img ref={imgRef} alt="" className="hidden" />
      <input ref={fileRef} type="file" className="hidden" accept={source === 'image' ? 'image/*' : 'video/*'} onChange={onFile} />
    </section>
  );
}
