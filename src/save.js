import { newState, simulateOffline, migrate } from './sim.js';
import { MAX_OFFLINE } from './data.js';

const KEY = 'cryptofarm-save-v1';

export function save(s) {
  const { events, stats, ...data } = s;
  localStorage.setItem(KEY, JSON.stringify({ ...data, savedAt: Date.now() }));
}

export function load() {
  const s = newState();
  let offline = null;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY));
    if (raw?.version === 1) {
      const { savedAt, ...data } = raw;
      Object.assign(s, data);
      migrate(s);
      const secs = Math.min(MAX_OFFLINE, Math.max(0, (Date.now() - savedAt) / 1000));
      if (secs > 30) offline = { secs, value: simulateOffline(s, secs) };
    }
  } catch { /* sauvegarde corrompue : nouvelle partie */ }
  return { s, offline };
}

export function reset() { localStorage.removeItem(KEY); }
