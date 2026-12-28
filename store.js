'use strict';
// Everything is kept on this phone, in localStorage: one entry per document. Nothing here is ever sent anywhere.
const store = (() => {
  const PRE = 'gym:', KINDS = ['types', 'exercises', 'workouts', 'meals', 'products'], subs = new Set();
  const read = k => { try { return JSON.parse(localStorage.getItem(PRE + k)); } catch { return null; } };
  const keyOf = path => path.split('/').slice(3).join('/'); // data/users/me/lists/meals/x -> lists/meals/x
  const list = kind => {
    const at = `${PRE}lists/${kind}/`, out = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(at)) { const v = read(k.slice(PRE.length)); if (v) out.push([k.slice(at.length), v]); } }
    return out;
  };
  const tell = key => subs.forEach(s => (s.key === key || key.startsWith(s.key + '/')) && s.run());
  const watch = (key, run) => { const s = { key, run }; subs.add(s); queueMicrotask(run); return () => subs.delete(s); };
  const doc = path => ({
    set: async v => { localStorage.setItem(PRE + keyOf(path), JSON.stringify(v)); },
    delete: async () => { localStorage.removeItem(PRE + keyOf(path)); },
    onSnapshot: f => watch(keyOf(path), () => { const v = read(keyOf(path)); f({ exists: !!v, data: () => v || undefined, metadata: { fromCache: false } }); })
  });
  const collection = (path, sort, max) => ({
    doc: id => doc(`${path}/${id}`),
    orderBy: (field, dir) => collection(path, [field, dir === 'desc' ? -1 : 1], max),
    limit: n => collection(path, sort, n),
    onSnapshot: f => watch(keyOf(path), () => {
      let rows = list(keyOf(path).split('/')[1]);
      if (sort) rows.sort(([, a], [, b]) => (a[sort[0]] > b[sort[0]] ? 1 : a[sort[0]] < b[sort[0]] ? -1 : 0) * sort[1]);
      if (max) rows = rows.slice(0, max);
      f({ docs: rows.map(([id, v]) => ({ id, data: () => v })), metadata: { fromCache: false } });
    })
  });
  // A second open window stays in step.
  addEventListener('storage', e => { if (e.key?.startsWith(PRE)) tell(e.key.slice(PRE.length)); });
  navigator.storage?.persist?.().catch(() => {});

  const plain = v => v && typeof v === 'object' && !Array.isArray(v), text = v => typeof v === 'string', time = v => Number.isFinite(v);
  const fits = {
    types: v => text(v.name) && text(v.color),
    exercises: v => text(v.name) && time(v.at) && ['side', 'stack', 'body'].includes(v.mode) && Array.isArray(v.types) && v.types.every(text) && Array.isArray(v.log) && v.log.every(l => plain(l) && time(l.at) && time(l.w)) && (v.w == null || time(v.w)),
    workouts: v => time(v.start) && (v.end == null || time(v.end)) && (v.items == null || plain(v.items) && Object.values(v.items).every(plain)),
    meals: v => text(v.day) && Array.isArray(v.items) && v.items.every(m => plain(m) && text(m.id) && text(m.n) && time(m.g)),
    products: v => text(v.name) && time(v.p)
  };
  return {
    db: { doc, collection },
    dump: () => ({ app: 'gym-log', version: 1, at: Date.now(), settings: read('settings') || {}, ...Object.fromEntries(KINDS.map(k => [k, Object.fromEntries(list(k))])) }),
    // Checks the whole backup before touching anything. Returns how many entries it holds, or null if it is not a backup.
    check: raw => {
      let b; try { b = JSON.parse(raw); } catch { return null; }
      if (!plain(b) || b.app !== 'gym-log' || !plain(b.settings)) return null;
      const out = { settings: b.settings }; let n = 0;
      b.products ??= {}; // older backups have none
      for (const k of KINDS) { if (!plain(b[k])) return null; for (const [id, v] of Object.entries(b[k])) { if (!/^[\w-]{1,64}$/.test(id) || !plain(v) || !fits[k](v)) return null; n++; } out[k] = b[k]; }
      return { n, workouts: Object.keys(out.workouts).length, exercises: Object.keys(out.exercises).length, data: out };
    },
    // Writes the backup first and removes leftovers last, so a failure part way leaves what was there before.
    replace: d => {
      const next = new Map([[PRE + 'settings', d.settings], ...KINDS.flatMap(k => Object.entries(d[k]).map(([id, v]) => [`${PRE}lists/${k}/${id}`, v]))]), undo = [];
      try { for (const [k, v] of next) { const was = localStorage.getItem(k); localStorage.setItem(k, JSON.stringify(v)); undo.push([k, was]); } }
      catch (e) { for (const [k, was] of undo.reverse()) if (was === null) localStorage.removeItem(k); else localStorage.setItem(k, was); throw e; }
      Object.keys(localStorage).filter(k => k.startsWith(PRE + 'lists/') && !next.has(k)).forEach(k => localStorage.removeItem(k));
    },
    note: (k, v) => v === undefined ? read('note/' + k) : localStorage.setItem(PRE + 'note/' + k, JSON.stringify(v))
  };
})();
