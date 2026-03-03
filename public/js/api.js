const API_BASE = '/api';

async function request(method, path, body = null) {
  const opts = {
    method,
    headers: { 'Content-Type': 'application/json' }
  };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(`${API_BASE}${path}`, opts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

export const api = {
  getDomains: () => request('GET', '/domains'),
  startSession: (domainIds) => request('POST', '/session/start', { domainIds }),
  gradeCard: (cardId, grade, domainIds) => request('POST', '/session/grade', { cardId, grade, domainIds }),
  endSession: (domainIds) => request('POST', '/session/end', { domainIds }),
  getDashboard: () => request('GET', '/dashboard'),
  resetProgress: () => request('POST', '/progress/reset')
};
