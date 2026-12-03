const TOKEN = 'hrms_token';
export const getToken = () => localStorage.getItem(TOKEN);
export const setToken = (t) => localStorage.setItem(TOKEN, t);
export const clearToken = () => localStorage.removeItem(TOKEN);

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + getToken() },
    body: body ? JSON.stringify(body) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && path !== '/auth/login') { clearToken(); location.reload(); }
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.');
  return data;
}
