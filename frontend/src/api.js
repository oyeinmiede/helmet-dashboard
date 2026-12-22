const BASE = import.meta.env.VITE_API_URL || '';

export async function detect(blob, conf) {
  const body = new FormData();
  body.append('file', blob, 'frame.jpg');

  const res = await fetch(`${BASE}/api/detect?conf=${conf}`, {
    method: 'POST',
    body
  });

  if (!res.ok) throw new Error(`Server error ${res.status}`);
  return res.json();
}

export async function health() {
  const res = await fetch(`${BASE}/api/health`);

  if (!res.ok) throw new Error('offline');
  return res.json();
}