export const API_BASE = import.meta.env.VITE_API || 'http://localhost:4000/api';
export async function api(path, { method = 'GET', body } = {},) {
  const isFormData = body instanceof FormData;
  const r = await fetch(API_BASE + path, {
    method,
    credentials: 'include',
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      'X-Requested-With': 'skillbridge',
    },
    body: body
      ? isFormData
        ? body
        : JSON.stringify(body)
      : undefined,
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Request failed');
  return d;
}
