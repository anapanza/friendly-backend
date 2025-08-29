// public/js/api.js
import { getUserId } from './auth.js'; // ajusta la ruta si difiere

export const api = {
  async request(path, { method = 'GET', body, headers = {} } = {}) {
    const opts = { method, headers: { 'Content-Type': 'application/json', ...headers } };
    if (body !== undefined) opts.body = JSON.stringify(body);

    const uid = getUserId();
    if (uid) opts.headers['X-User-Id'] = String(uid);

    const res = await fetch(path, opts);
    let data;
    try { data = await res.json(); } catch { data = null; }
    if (!res.ok) {
      const msg = (data && (data.error || data.message)) || res.statusText;
      throw new Error(msg);
    }
    return data;
  },
  // ...


  get(path) { return this.request(path); },
  post(path, body) { return this.request(path, { method: 'POST', body }); },
  patch(path, body) { return this.request(path, { method: 'PATCH', body }); },
  del(path) { return this.request(path, { method: 'DELETE' }); },
};
