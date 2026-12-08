const API_BASE = (process.env.API_URL || 'http://localhost:3001').replace(/\/+$/, '');

export async function apiGet(path) {
  const res = await fetch(`${API_BASE}/api${path}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Response('Error consultando la API', { status: res.status });
  }
  return res.json();
}

export async function apiGetSafe(path, fallback = []) {
  try {
    return await apiGet(path);
  } catch {
    return fallback;
  }
}

export function asArray(value) {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.data)) return value.data;
  return [];
}
