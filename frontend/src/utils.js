export const COLORS = {
  helmet: '#22c55e',
  vest: '#38bdf8',
  nohelmet: '#ef4444',
  novest: '#f59e0b',
};

export function drawBoxes(ctx, detections, W, H, showLabels) {
  const lw = Math.max(2, W / 380);
  const fs = Math.max(12, W / 62);
  ctx.lineJoin = 'round';
  for (const d of detections) {
    const [x1, y1, x2, y2] = d.box;
    const x = x1 * W, y = y1 * H, w = (x2 - x1) * W, h = (y2 - y1) * H;
    const color = COLORS[d.key] || '#ffffff';
    ctx.lineWidth = d.violation ? lw * 1.5 : lw;
    ctx.strokeStyle = color;
    ctx.strokeRect(x, y, w, h);
    if (showLabels) {
      const text = `${d.label} ${Math.round(d.confidence * 100)}%`;
      ctx.font = `600 ${fs}px Inter, system-ui, sans-serif`;
      const tw = ctx.measureText(text).width + 12;
      const th = fs + 8;
      const ty = y - th < 0 ? y : y - th;
      ctx.fillStyle = color;
      ctx.fillRect(x, ty, tw, th);
      ctx.fillStyle = '#0b1220';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, x + 6, ty + th / 2 + 1);
    }
  }
}

let cap;

/** Draw the current video frame or image to a small canvas and return it as a JPEG blob. */
export function grabFrame(media, maxSide = 960) {
  const w = media.videoWidth || media.naturalWidth;
  const h = media.videoHeight || media.naturalHeight;
  if (!w || !h) return Promise.resolve(null);
  if (!cap) cap = document.createElement('canvas');
  const scale = Math.min(1, maxSide / Math.max(w, h));
  cap.width = Math.round(w * scale);
  cap.height = Math.round(h * scale);
  cap.getContext('2d').drawImage(media, 0, 0, cap.width, cap.height);
  return new Promise((resolve) => cap.toBlob(resolve, 'image/jpeg', 0.8));
}

/** Small JPEG thumbnail (data URL) of a canvas, used as the snapshot of a violation. */
export function makeThumb(canvas, width = 360) {
  if (!canvas || !canvas.width) return null;
  const t = document.createElement('canvas');
  t.width = width;
  t.height = Math.round((canvas.height / canvas.width) * width);
  t.getContext('2d').drawImage(canvas, 0, 0, t.width, t.height);
  return t.toDataURL('image/jpeg', 0.6);
}

let audio;
export function primeAudio() {
  if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === 'suspended') audio.resume();
}

export function beep() {
  if (!audio) return;
  const now = audio.currentTime;
  [880, 660].forEach((freq, i) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + i * 0.16);
    gain.gain.exponentialRampToValueAtTime(0.25, now + i * 0.16 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.16 + 0.15);
    osc.connect(gain).connect(audio.destination);
    osc.start(now + i * 0.16);
    osc.stop(now + i * 0.16 + 0.16);
  });
}

export const fmtTime = (d) => d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
export const fmtDuration = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function downloadCsv(events) {
  const rows = [['time', 'violation', 'confidence', 'source']].concat(
    events.map((e) => [e.time.toISOString(), e.label, e.confidence.toFixed(2), e.source])
  );
  const csv = rows.map((r) => r.join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `violation_log_${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
