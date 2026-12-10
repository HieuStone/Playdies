async function call(method, url, data) {
  const r = await fetch(url, {
    method, credentials: 'same-origin',
    headers: data ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || 'Có lỗi xảy ra'); e.status = r.status; throw e; }
  return j;
}
export const api = {
  me: () => call('GET', '/api/me'),
  login: (username, password) => call('POST', '/api/login', { username, password }),
  register: d => call('POST', '/api/register', d),
  logout: () => call('POST', '/api/logout'),
  quest: d => call('POST', '/api/quest', d),
  claimDaily: () => call('POST', '/api/daily/claim'),
  buy: item => call('POST', '/api/shop/buy', { item }),
  equip: (slot, item) => call('POST', '/api/shop/equip', { slot, item }),
  ackGifts: () => call('POST', '/api/gifts/ack'),
  skateFinish: d => call('POST', '/api/skate/finish', d),
  raceCreate: topic => call('POST', '/api/race/create', { topic }),
  raceJoin: code => call('POST', '/api/race/join', { code }),
  raceTopic: (code, topic) => call('POST', '/api/race/topic', { code, topic }),
  raceStart: code => call('POST', '/api/race/start', { code }),
  raceAgain: code => call('POST', '/api/race/again', { code }),
  raceAnswer: (code, q, choice) => call('POST', '/api/race/answer', { code, q, choice }),
  raceLeave: code => call('POST', '/api/race/leave', { code }),
  shop: () => fetch('data/shop.json').then(r => { if (!r.ok) throw new Error('Không tải được data/shop.json'); return r.json(); }),
  worlds: () => fetch('data/worlds.json').then(r => r.json()),
  dialogues: () => fetch('data/dialogues.json').then(r => { if (!r.ok) throw new Error('Không tải được data/dialogues.json'); return r.json(); }),
};
