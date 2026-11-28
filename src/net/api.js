// Thin client for the game server's /api (accounts, saves, shop, payments).
// Same-origin only: the session lives in an HttpOnly cookie the page can't read.
// Every state-changing call sends `X-QC: 1`, which the server requires (CSRF guard).
export class ApiError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}
async function call(method, path, body) {
  let r;
  try {
    r = await fetch(path, { method, credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-qc': '1' }, body: body ? JSON.stringify(body) : undefined });
  } catch { throw new ApiError(0, 'offline', 'Could not reach the game server. Check your connection and try again.'); }
  let j = null;
  try { j = await r.json(); } catch { /* non-JSON (e.g. a static host's 404 page) */ }
  if (!r.ok) throw new ApiError(r.status, (j && j.error) || 'http_' + r.status, (j && j.message) || `The server replied ${r.status}.`);
  return j;
}
export const api = {
  // null when there is no account server (e.g. the game is on a static host)
  async status() { try { const r = await fetch('/api/status', { credentials: 'same-origin' }); if (!r.ok) return null; const j = await r.json(); return j && j.accounts ? j : null; } catch { return null; } },
  me: () => call('GET', '/api/me'),
  signup: (email, name, password) => call('POST', '/api/signup', { email, name, password }),
  login: (email, password) => call('POST', '/api/login', { email, password }),
  logout: () => call('POST', '/api/logout'),
  forgot: (email) => call('POST', '/api/password/forgot', { email }),
  reset: (token, password) => call('POST', '/api/password/reset', { token, password }),
  checkpoint: (level, stage, hp, fighter) => call('POST', '/api/story/checkpoint', { level, stage, hp, fighter }),
  complete: (level, fighter, rid) => call('POST', '/api/story/complete', { level, fighter, rid }),
  shop: () => call('GET', '/api/shop'),
  buy: (item, rid) => call('POST', '/api/shop/buy', { item, rid }),
  checkout: (pack) => call('POST', '/api/checkout', { pack }),
  order: (id) => call('GET', `/api/orders/${id}`),
  cancelOrder: (id) => call('POST', `/api/orders/${id}/cancel`),
};
