'use strict';
{
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const icon = d => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const PLUS = icon('M12 5V19M5 12H19'), CHECK = icon('M5 12.5L10 17.5L19 7'), PEN = icon('M5 19L6 15L16 5L19 8L9 18Z');
// A blank page, and the same page with lines once something is written on it.
const PAGE = 'M5 4H19V14.5L13.5 20H5ZM19 14.5H13.5V20', BLANK = icon(PAGE), MEMO = icon(PAGE + 'M8.5 8.5H15.5M8.5 12H12');
const CAM = icon('M4 8H8L9.5 5.5H14.5L16 8H20V19H4ZM12 10A3.2 3.2 0 1 0 12 16.4A3.2 3.2 0 1 0 12 10');
const RELEASE = 6; // same number as VERSION in sw.js
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const DAY = 864e5;

const COLORS = [['blue', 'כחול', '#2f6fed'], ['green', 'ירוק', '#168046'], ['yellow', 'צהוב', '#f5c518'], ['orange', 'כתום', '#f07f1b'], ['purple', 'סגול', '#8446d6'], ['red', 'אדום', '#d93636'], ['turquoise', 'טורקיז', '#1fc2b7'], ['pink', 'ורוד', '#f06ba8'], ['sky', 'תכלת', '#6cc3f2'], ['lime', 'ליים', '#a4d233'], ['navy', 'כחול כהה', '#1c3f94'], ['indigo', 'אינדיגו', '#4b3fc4'], ['lavender', 'לבנדר', '#b9a5f0'], ['plum', 'שזיף', '#5d2765'], ['fuchsia', 'פוקסיה', '#d6249f'], ['crimson', 'בורדו', '#8c1c3a'], ['coral', 'אלמוג', '#ff7a66'], ['salmon', 'סלמון', '#f7a58d'], ['peach', 'אפרסק', '#ffc49b'], ['gold', 'זהב', '#c99a1a'], ['mustard', 'חרדל', '#a67c00'], ['brown', 'חום', '#7a4a2b'], ['sand', 'חול', '#d8c3a0'], ['olive', 'זית', '#6f7d1f'], ['mint', 'מנטה', '#8fe0bd'], ['emerald', 'אמרלד', '#00755e'], ['petrol', 'פטרול', '#0f5c70'], ['gray', 'אפור', '#8a938e'], ['charcoal', 'פחם', '#3d4641']].map(([id, n, hex]) => ({ id, n, hex }));
const colorOf = id => COLORS.find(c => c.id === id) || COLORS.find(c => c.id === 'gray');
// Dark or white text, whichever reads better on the colour.
const inkOn = hex => {
  const [r, g, b] = [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
  const l = .2126 * r + .7152 * g + .0722 * b;
  return 1.05 / (l + .05) >= (l + .05) / .0595 ? '#ffffff' : '#141a17';
};
const paint = id => { const { hex } = colorOf(id); return `--c:${hex};--on-c:${inkOn(hex)}`; };
const DEFAULT_TYPES = [['push', 'Push', 'blue'], ['pull', 'Pull', 'green'], ['legs', 'Legs', 'yellow'], ['shoulders-arms', 'Shoulders + Arms', 'orange'], ['chest-back', 'Chest + Back', 'purple']].map(([id, name, color]) => ({ id, name, color }));
const MODES = {
  side: { n: 'משקל לכל צד', d: 'מוט, צלחות או משקולות יד. רושמים את המשקל בצד אחד.' },
  stack: { n: 'משקל בסטאק', d: 'כבל או מכונה עם פין. רושמים את המשקל שהפין נעוץ בו.' },
  body: { n: 'משקל גוף', d: 'מתח, מקבילים וכדומה. רושמים רק משקל שהוספת.' }
};

/* ---------- state ---------- */
const S = { types: {}, exercises: {}, workouts: {}, meals: {}, products: {}, settings: {} };
let ui = { tab: 'train', sheet: null, food: '', day: null, stat: null, plan: null, month: null, sel: null };
let ready = false, offline = false, foodErr = '', fresh = false, drag = null, held = 0;
let db = null, base = '';

/* ---------- saving: one write at a time per document, newest value wins ---------- */
const pend = {};
const pathOf = (kind, id) => kind === 'settings' ? `${base}/settings` : `${base}/lists/${kind}/${id}`;
const refOf = (kind, id) => kind === 'settings' ? db.doc(`${base}/settings`) : db.collection(`${base}/lists/${kind}`).doc(id);
async function pump(key) {
  const p = pend[key];
  if (p.run) return;
  p.run = true; p.fail = false;
  let tries = 0;
  while (p.dirty) {
    p.dirty = false;
    const v = p.val;
    try { v === null ? await refOf(p.kind, p.id).delete() : await refOf(p.kind, p.id).set(v); tries = 0; }
    catch (e) {
      p.dirty = true;
      if (e?.code === 'unavailable' && ++tries < 3) { await new Promise(r => setTimeout(r, 800 * tries + Math.random() * 400)); continue; }
      p.run = false; p.fail = true; render(); return;
    }
  }
  delete pend[key];
  if (!Object.values(pend).some(x => x.fail)) render();
}
function save(kind, id, val) {
  if (kind === 'settings') S.settings = val; else if (val === null) delete S[kind][id]; else S[kind][id] = val;
  const key = pathOf(kind, id), p = pend[key] ||= { kind, id };
  p.val = val && JSON.parse(JSON.stringify(val)); p.dirty = true;
  pump(key);
}
const retry = () => Object.keys(pend).forEach(k => pend[k].fail && pump(k));
function canWrite() {
  if (ready) return true;
  toast('עוד רגע, הנתונים נטענים');
  return false;
}

/* ---------- dates and numbers ---------- */
const fmt = o => { const f = new Intl.DateTimeFormat('he-IL', o); return t => f.format(new Date(t)); };
const fTime = fmt({ hour: '2-digit', minute: '2-digit', hour12: false }), fWeek = fmt({ weekday: 'long' }), fLong = fmt({ day: 'numeric', month: 'long', year: 'numeric' }), fShort = fmt({ day: 'numeric', month: 'long' }), fMonth = fmt({ month: 'long', year: 'numeric' });
const fNum = t => { const d = new Date(t); return `${d.getDate()}.${d.getMonth() + 1}`; };
const fDate = t => fNum(t) + (new Date(t).getFullYear() === new Date().getFullYear() ? '' : '.' + String(new Date(t).getFullYear()).slice(2));
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const keyDate = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const shift = (k, n) => { const d = keyDate(k); d.setDate(d.getDate() + n); return dayKey(d); };
const midnight = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d; };
const daysAgo = t => Math.round((midnight(Date.now()) - midnight(t)) / DAY);
const agoText = t => { const n = daysAgo(t); return n <= 0 ? 'היום' : n === 1 ? 'אתמול' : n === 2 ? 'לפני יומיים' : `לפני ${n} ימים`; };
const num = v => { const s = String(v ?? '').trim().replace(',', '.'); return /^\d*\.?\d+$|^\d+\.$/.test(s) ? Math.round(parseFloat(s) * 100) / 100 : NaN; };
const r1 = n => Math.round(n * 10) / 10;
const dur = ms => { const m = Math.max(1, Math.round(ms / 6e4)); return m < 60 ? `${m} דק׳` : `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} שע׳`; };
const clockDur = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), p = n => String(n).padStart(2, '0'); return (h ? h + ':' : '') + p(Math.floor(s / 60) % 60) + ':' + p(s % 60); };
const kg = (w, mode) => w == null ? 'הוספת משקל' : mode === 'body' ? (w ? `משקל גוף + ${w} ק״ג` : 'משקל גוף') : `${w} ק״ג ${mode === 'stack' ? 'בסטאק' : 'לכל צד'}`;

/* ---------- derived data ---------- */
const rows = kind => Object.entries(S[kind]).map(([id, v]) => ({ id, ...v }));
const types = () => [...DEFAULT_TYPES, ...rows('types').sort((a, b) => a.at - b.at)];
// The split being edited: the running workout's, or the one opened from the home screen.
const curType = () => active()?.type || (ui.plan !== 'all' && ui.plan) || null;
const typeName = id => types().find(t => t.id === id)?.name;
// The person's own order once they have dragged something; a later exercise joins the end of its muscle group.
// Before that: grouped by muscle, in the order each muscle was first added.
const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const muscle = e => muscleOf(e.name, e.fig, e.m);
// Exercises that stand in for one another share a slot, the id of the first of them. A workout shows one per slot: the last one chosen there.
const slotOf = e => e.g || e.id;
function exsOf(type) {
  const slots = new Map();
  for (const e of rows('exercises').filter(e => e.types.includes(type)).sort((a, b) => a.at - b.at)) slots.has(slotOf(e)) ? slots.get(slotOf(e)).push(e) : slots.set(slotOf(e), [e]);
  const list = [...slots].map(([slot, kin]) => {
    const head = kin.find(e => e.id === slot) || kin[0];
    return { ...(kin.find(e => e.id === S.settings.pick?.[type]?.[slot]) || head), slot, kin, mus: muscle(head), first: head.at };
  }).sort((a, b) => a.first - b.first), order = [...new Set(list.map(e => e.mus))], mine = S.settings.order?.[type];
  if (Array.isArray(mine)) {
    const out = mine.map(id => list.find(e => e.slot === id)).filter(Boolean);
    for (const e of list) if (!out.includes(e)) { const at = out.findLastIndex(x => x.mus === e.mus); out.splice(at < 0 ? out.length : at + 1, 0, e); }
    return out;
  }
  return list.sort((a, b) => order.indexOf(a.mus) - order.indexOf(b.mus) || a.first - b.first);
}
const setPick = (type, slot, id) => save('settings', null, { ...S.settings, pick: { ...S.settings.pick, [type]: { ...S.settings.pick?.[type], [slot]: id } } });
const workouts = () => rows('workouts').sort((a, b) => b.start - a.start);
const active = () => workouts().find(w => !w.end);
// A deleted type keeps the colour its workouts were saved with.
const colorOfW = w => types().find(t => t.id === w.type)?.color || w.color || 'gray';
const freeColor = () => { const used = types().map(t => t.color); return (COLORS.find(c => !used.includes(c.id)) || COLORS[5]).id; };
const done = () => workouts().filter(w => w.end);
const logOf = e => e.log || [];
const since = e => logOf(e).at(-1)?.at;
// How many of the latest workouts in a row used the current weight.
function streak(ex) {
  let n = 0;
  for (const w of workouts()) { const it = w.items?.[ex.id]; if (!it) continue; if (it.w !== ex.w) break; n++; }
  return n;
}
const timesText = n => n === 1 ? 'אימון אחד' : `${n} אימונים`;
const today = () => dayKey(Date.now());
const curDay = () => ui.day || today();
const mealsOf = k => S.meals[k]?.items || [];
const grams = k => r1(mealsOf(k).reduce((a, m) => a + m.g, 0));
// Past days are judged by the goal that was set back then.
const goalOf = k => (k === today() ? S.settings.goal : S.meals[k]?.goal ?? S.settings.goal) || 0;
const setDay = (day, items) => save('meals', day, { day, items, goal: goalOf(day) || null });
const thisMonth = () => today().slice(0, 7);
const curMonth = () => ui.month || thisMonth();
const shiftMonth = (m, n) => { const [y, mo] = m.split('-').map(Number); return dayKey(new Date(y, mo - 1 + n, 1, 12)).slice(0, 7); };
const lastRise = e => { const l = logOf(e); for (let i = l.length - 1; i > 0; i--) if (l[i].w > l[i - 1].w) return l[i].at; return l[0].at; };
const STUCK_DAYS = 21;
// The date by the weight turns yellow after a week without a raise and red after two.
const dateOf = e => { if (!logOf(e).length) return ''; const n = daysAgo(lastRise(e)), late = n > 14 ? 'late' : n > 7 ? 'soon' : ''; return `<span${late ? ` class="${late}"` : ''}>מ־${fDate(since(e))}${late ? `<i class="sr">, לא עלית במשקל ${n} ימים</i>` : ''}</span>`; };
// Food and its weight are separate. Entries saved before that had both in the name, so take the weight out of it.
const QTY = /(?:כ-|כ־)?\d+(?:[.,]\d+)?\s*(?:גרם|גר[׳']|ג[׳']|ק["״]ג|קילו|מ["״]ל|ליטר|kg|ml|g(?:r|rams?)?)(?![א-תa-z])/i;
function food(m) {
  if (m.q != null) return m;
  const q = m.n.match(QTY)?.[0]; if (!q) return { ...m, q: '' };
  const n = m.n.replace(q, ' ').replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').replace(/^[\s,–-]+|[\s,–-]+$/g, '').replace(/^של /, '');
  return n ? { ...m, n, q: q.trim() } : { ...m, q: '' };
}
const put = (kind, o) => { const { id, ...v } = o; save(kind, id, v); };

/* ---------- compass: the start button's rings hold still in the world while the phone turns ---------- */
const compass = { show: false, on: false, cur: 0, to: 0, raf: 0, abs: false, seen: false };
const TURN = [-1, -1, .5]; // outer and middle rings follow the world, the thin inner one drifts the other way
function drawDial() {
  const d = document.querySelectorAll('.dial'); if (!d.length) return;
  d[0].closest('.disc').classList.toggle('live-dial', compass.on);
  if (compass.on) d.forEach((g, i) => { g.style.transform = `rotate(${(compass.cur * TURN[i]).toFixed(2)}deg)`; });
}
function dialStep() {
  const c = compass, diff = c.to - c.cur;
  c.raf = 0; c.cur = Math.abs(diff) < .05 ? c.to : c.cur + diff * .18; drawDial();
  if (c.cur !== c.to && document.querySelector('.dial')) c.raf = requestAnimationFrame(dialStep);
}
// Where the phone points, in degrees clockwise from north, lying flat or held upright.
function headingOf(e) {
  const turn = screen.orientation?.angle ?? window.orientation ?? 0;
  if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) return e.webkitCompassHeading + turn;
  if (e.alpha == null) return null;
  const [a, b, g] = [e.alpha, e.beta || 0, e.gamma || 0].map(v => v * Math.PI / 180);
  const x = -Math.cos(b) * Math.sin(a) - Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
  const y = Math.cos(b) * Math.cos(a) - Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
  return Math.atan2(x, y) * 180 / Math.PI + turn;
}
function onTurn(e) {
  const c = compass;
  if (e.type === 'deviceorientation' && c.abs) return;
  const h = headingOf(e); if (h == null) return;
  if (e.type === 'deviceorientationabsolute') c.abs = true;
  c.to += ((h - c.to) % 360 + 540) % 360 - 180; // the short way round, never a full spin at north
  if (!c.seen) { c.seen = c.on = true; c.show = false; render(); }
  if (!c.raf) c.raf = requestAnimationFrame(dialStep);
}
function listenTurn(asked) {
  for (const t of ['deviceorientationabsolute', 'deviceorientation']) addEventListener(t, onTurn);
  setTimeout(() => { if (!compass.seen && asked) { compass.show = false; toast('המצפן לא זמין במכשיר או בדפדפן הזה'); render(); } }, 1800);
}
const askSensor = async () => { const f = window.DeviceOrientationEvent?.requestPermission; return f ? f.call(DeviceOrientationEvent) : 'granted'; };
const NOTURN = 'כדי שהמצפן יעבוד צריך לאשר גישה לתנועה. אם לא נשאלת, סגור את האפליקציה לגמרי ופתח שוב';
async function startCompass() {
  const c = compass;
  try {
    // The browser's own question must come straight from the tap, so nothing is awaited before it.
    const ok = askSensor(); listenTurn(false);
    if (await ok === 'granted') listenTurn(true); else toast(NOTURN);
  } catch { toast(NOTURN); }
}
async function initCompass() {
  const c = compass;
  if (!window.DeviceOrientationEvent || !matchMedia('(pointer:coarse)').matches) return;
  try {
    c.show = true; render();
    // Listen right away: where the browser needs no tap the rings start by themselves.
    listenTurn(false); await askSensor();
  } catch {}
}

/* ---------- screens ---------- */
const TABS = [['train', 'אימון', 'M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3M12 9.5A2.5 2.5 0 1 0 12 14.5A2.5 2.5 0 1 0 12 9.5'], ['cal', 'לוח שנה', 'M5 6H19V20H5ZM5 10.5H19M9 3.5V7M15 3.5V7'], ['stats', 'התקדמות', 'M4 20H20M6 15L11 10L14 13L20 6'], ['food', 'חלבון', 'M5 19H19M5 14.5H19M5 10H19M9 5.5H15'], ['log', 'היסטוריה', 'M4 6H20M4 12H20M4 18H14']];

// Every screen opens on the stage.
const stage = (html, cls = '') => `<header class="stage${cls ? ' ' + cls : ''}">${html}</header>`;
const empty = () => ready && !Object.keys(S.exercises).length && !Object.keys(S.workouts).length && !Object.keys(S.meals).length;
// Everything lives on one phone, so the page says when it was last copied out.
function vKeep() {
  const at = store.note('backup');
  return `<section class="keep"><h2>גיבוי</h2><p class="dim">הנתונים נשמרים רק בטלפון הזה. ${at ? `הגיבוי האחרון נעשה ${agoText(at)}.` : 'עוד לא עשית גיבוי.'}</p><div class="two"><button class="btn fit" data-a="backup">שמירת גיבוי</button><button class="btn fit" data-a="restore">שחזור מגיבוי</button></div><p class="dim sm">גרסה ${RELEASE}</p></section>`;
}
function vHome() {
  return `<div class="home"><div><p class="date">${esc(fWeek(Date.now()))}, ${esc(fLong(Date.now()))}</p><b class="num clock" id="clock"></b></div>
  <button class="disc" data-a="start"><svg viewBox="0 0 200 200" aria-hidden="true"><defs><radialGradient id="core" cx=".5" cy=".38" r=".62"><stop offset="0" stop-color="var(--hot)"/><stop offset="1" stop-color="var(--plate)"/></radialGradient></defs><circle class="wave" cx="100" cy="100" r="70"/><circle class="wave w2" cx="100" cy="100" r="70"/><g class="dial"><g class="ring a"><circle cx="100" cy="100" r="95" pathLength="360" stroke-width="5" stroke-dasharray="1 5"/></g><path class="north" d="M100 -3L106 9H94Z"/></g><g class="dial"><g class="ring b"><circle cx="100" cy="100" r="86" pathLength="360" stroke-width="7" stroke-dasharray="74 16 18 12"/></g></g><g class="dial"><g class="ring c"><circle cx="100" cy="100" r="77.5" pathLength="360" stroke-width="1.6" stroke-dasharray="150 30"/><path d="M100 18V26M100 174V182" stroke-width="3"/></g></g><circle class="core" cx="100" cy="100" r="70" fill="url(#core)"/><circle class="in" cx="100" cy="100" r="62" pathLength="360" stroke-dasharray="52 8"/></svg><b>תחילת<br>אימון</b></button><div class="foot"><button class="btn edit" data-a="plan" data-id="all">עריכת התרגילים</button>${compass.show ? `<button class="round" data-a="compass" aria-label="הפעלת המצפן">${icon('M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3M15.5 8.5L13.5 13.5L8.5 15.5L10.5 10.5Z')}</button>` : ''}${empty() && !installNote() ? '<button class="btn" data-a="restore">שחזור מגיבוי</button>' : ''}</div></div>`;
}
const orbs = (action, note) => `<ul class="orbs${fresh ? ' pop' : ''}">${types().map((t, i) => { const n = note(t); return `<li style="--i:${i}"><button data-a="${action}" data-id="${esc(t.id)}"><b dir="auto">${esc(t.name)}</b>${n ? `<span>${n}</span>` : ''}</button></li>`; }).join('')}</ul>`;
function vPick(w) {
  const last = {}; done().forEach(x => last[x.type] ??= x.start);
  return `${stage(`<div class="head"><div><h1>מה מתאמנים היום?</h1><p class="dim">התחלת ב־${fTime(w.start)}</p></div><button class="plus" data-a="sheet" data-k="type" aria-label="הוספת סוג אימון">${PLUS}</button></div>`)}
  ${orbs('pick', t => last[t.id] ? agoText(last[t.id]) : '')}`;
}
const vNote = e => `<div class="bubble"><textarea id="memo" rows="1" maxlength="500" placeholder="הערה לתרגיל" aria-label="הערה לתרגיל ${esc(e.name)}">${esc(ui.memo)}</textarea><button data-a="note" data-id="${esc(e.id)}" aria-label="שמירת ההערה">${CHECK}</button></div>`;
// What was written is kept however the bubble is left. An emptied note is removed.
function keepNote() {
  const id = ui.note, e = S.exercises[id], text = (ui.memo || '').trim(); if (!id || !e || !ready || text === (e.note || '')) return;
  const { note, ...rest } = e; save('exercises', id, text ? { ...rest, note: text } : rest);
}
const growNote = () => { const t = $('memo'); if (t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; } };
const DOWN = 'M6 9L12 15L18 9', UP = 'M6 15L12 9L18 15';
// The exercises that can take this one's place, and a plus that adds to them.
const vKin = e => `<div class="kin" role="group" aria-label="תרגילים במקום ${esc(e.name)}">${e.kin.map(k => `<button data-a="choose" data-id="${esc(k.id)}" data-slot="${esc(e.slot)}" aria-pressed="${k.id === e.id}"><span class="dot2">${CHECK}</span><bdi>${esc(k.name)}</bdi><small>${k.w == null ? '' : kg(k.w, k.mode)}</small></button>`).join('')}<button class="more" data-a="addKin" data-slot="${esc(e.slot)}"><span class="dot2">${PLUS}</span><span>הוספת תרגיל לרשימה</span></button></div>`;
function exList(type, items) {
  const list = exsOf(type);
  if (!list.length) return `<div class="empty">${drawFig('other')}<p>עוד אין תרגילים באימון הזה. הוסף את הראשון, והוא יחכה לך כאן בכל פעם.</p></div>`;
  return `<ul class="exs${items ? '' : ' plain'} sorts" data-type="${esc(type)}">${list.map((e, i) => { const open = ui.slot === e.slot; return `<li class="${[i && e.mus !== list[i - 1].mus ? 'cut' : '', items?.[e.id] ? 'done' : ''].join(' ').trim()}" data-ex="${esc(e.id)}"><div class="tools">${list.length > 1 ? `<button class="grip" data-a="grip" data-id="${esc(e.id)}" aria-label="שינוי המיקום של ${esc(e.name)}. במקלדת: חץ למעלה או למטה">${icon('M5 8H19M5 12H19M5 16H19')}</button>` : ''}<button class="memo" id="nt-${esc(e.id)}" data-a="note" data-id="${esc(e.id)}" aria-expanded="${ui.note === e.id}" aria-label="${e.note ? 'הערה' : 'הוספת הערה'} לתרגיל ${esc(e.name)}">${e.note ? MEMO : BLANK}</button></div><button data-a="editEx" data-id="${esc(e.id)}" aria-label="עריכת ${esc(e.name)}">${drawFig(e.fig)}</button><div><div class="nm"><button class="name" data-a="editEx" data-id="${esc(e.id)}"><bdi>${esc(e.name)}</bdi></button><button class="swap" id="sw-${esc(e.slot)}" data-a="slot" data-id="${esc(e.slot)}" aria-expanded="${open}" aria-label="החלפת ${esc(e.name)} בתרגיל אחר">${icon(open ? UP : DOWN)}</button></div><button class="wt" data-a="weight" data-id="${esc(e.id)}"><b>${kg(e.w, e.mode)}</b>${e.w != null ? dateOf(e) : ''}</button></div>${items ? `<button class="tick" data-a="tick" data-id="${esc(e.id)}" aria-pressed="${!!items[e.id]}" aria-label="ביצעתי: ${esc(e.name)}">${CHECK}</button>` : `<button class="pen" data-a="editEx" data-id="${esc(e.id)}" aria-label="עריכת ${esc(e.name)}">${PEN}</button>`}${ui.note === e.id ? vNote(e) : ''}${open ? vKin(e) : ''}</li>`; }).join('')}</ul>`;
}
const backBtn = (id, label) => `<button class="back" data-a="plan" data-id="${id}">${icon('M9 5L16 12L9 19')}${label}</button>`;
function vPlan() {
  const name = typeName(ui.plan);
  if (!name) return `${stage(`${backBtn('', 'חזרה')}<div class="head"><div><h1>עריכת התרגילים</h1><p class="dim">בחר אימון לעריכה</p></div><button class="plus" data-a="sheet" data-k="type" aria-label="הוספת סוג אימון">${PLUS}</button></div>`)}
  ${orbs('plan', t => { const n = exsOf(t.id).length; return n === 0 ? 'אין תרגילים' : n === 1 ? 'תרגיל אחד' : n + ' תרגילים'; })}`;
  return `${stage(`${backBtn('all', 'כל האימונים')}<div class="head"><div><h1 dir="auto" style="text-align:right">${esc(name)}</h1></div><button class="plus" data-a="sheet" data-k="ex" aria-label="הוספת תרגיל">${PLUS}</button></div>`)}
  ${exList(ui.plan)}<div class="acts"><button class="btn go" data-a="sheet" data-k="ex">הוספת תרגיל</button></div>`;
}
function vWorkout(w) {
  const list = exsOf(w.type), items = w.items || {};
  const count = list.filter(e => items[e.id]).length;
  return `<header class="stage live"><h1 dir="auto" style="text-align:right">${esc(w.name)}</h1><button class="plus" data-a="sheet" data-k="ex" aria-label="הוספת תרגיל">${PLUS}</button><b class="num timer" id="timer"></b><p class="dim"><span>התחלת ב־${fTime(w.start)}</span>${list.length ? `<span>ביצעת ${count} מתוך ${list.length}</span>` : ''}</p>${list.length ? `<div class="prog" aria-hidden="true">${list.map((_, i) => `<i${i < count ? ' class="y"' : ''}></i>`).join('')}</div>` : ''}</header>
  ${exList(w.type, items)}
  ${list.length ? '' : '<button class="btn go fit" data-a="sheet" data-k="ex">הוספת תרגיל</button>'}`;
}
const monthName = m => esc(fMonth(keyDate(m + '-01')));
function pager(title, note = '') {
  const m = curMonth(), keys = [...Object.values(S.workouts).map(w => dayKey(w.start)), ...(ui.tab === 'cal' ? Object.keys(S.meals) : [])].map(k => k.slice(0, 7)), first = keys.sort()[0] || thisMonth();
  return stage(`<div class="top"><h1>${title}</h1><span class="dim">${note}</span></div><div class="day"><button data-a="month" data-n="-1" aria-label="החודש הקודם"${m <= first ? ' disabled' : ''}>${icon('M9 5L16 12L9 19')}</button><h2>${monthName(m)}</h2><button data-a="month" data-n="1" aria-label="החודש הבא"${m >= thisMonth() ? ' disabled' : ''}>${icon('M15 5L8 12L15 19')}</button></div>`);
}
const wRow = w => {
  const n = Object.keys(w.items || {}).length;
  return `<button data-a="${w.end ? 'openW' : 'goTrain'}" data-id="${esc(w.id)}"><span class="num dot" style="${paint(colorOfW(w))}">${new Date(w.start).getDate()}</span><span><b><bdi>${esc(w.name || 'בחירת סוג אימון')}</bdi></b><small>${fWeek(w.start)}, ${fTime(w.start)}</small></span>${w.end ? `<span class="dim sm">${dur(w.end - w.start)}<br>${n === 1 ? 'תרגיל אחד' : n + ' תרגילים'}</span>` : '<span class="up">מתאמן עכשיו</span>'}</button>`;
};
// Small bar above the tabs while a workout is open.
const vSub = w => (w.type ? '<button class="fin" data-a="sheet" data-k="finish">סיום אימון</button>' : '') + (w.type && !Object.keys(w.items || {}).length ? '<button data-a="unpick">החלפת סוג</button>' : '') + '<button class="can" data-a="sheet" data-k="cancel">ביטול אימון</button>';
function vLog() {
  const m = curMonth(), ws = workouts().filter(w => dayKey(w.start).startsWith(m)), n = ws.length;
  return `${pager('היסטוריה', n ? n === 1 ? 'אימון אחד' : n + ' אימונים' : '')}${n ? `<div class="hist">${ws.map(wRow).join('')}</div>` : `<div class="empty"><p>${Object.keys(S.workouts).length ? 'לא היו אימונים בחודש הזה.' : 'כל אימון שתסיים יופיע כאן עם התאריך, השעה והתרגילים שסימנת.'}</p></div>`}${vKeep()}`;
}
function vCal() {
  const m = curMonth(), [y, mo] = m.split('-').map(Number), blank = new Date(y, mo - 1, 1).getDay(), len = new Date(y, mo, 0).getDate(), now = today();
  const by = {}, tally = {};
  done().filter(w => dayKey(w.start).startsWith(m)).reverse().forEach(w => { (by[dayKey(w.start)] ||= []).push(w); const t = tally[w.type] ||= { name: typeName(w.type) || w.name, color: colorOfW(w), n: 0 }; t.n++; });
  const sel = ui.sel || (m === thisMonth() ? now : null);
  const cells = [...Array(len)].map((_, i) => {
    const k = `${m}-${String(i + 1).padStart(2, '0')}`, ws = by[k] || [], cols = [...new Set(ws.map(colorOfW))], g = goalOf(k), hit = g && grams(k) >= g * .9;
    // Two kinds of workout in one day share the circle.
    const fill = cols.length > 1 ? `;background:linear-gradient(90deg,${cols.map((c, j) => `${colorOf(c).hex} ${j / cols.length * 100}% ${(j + 1) / cols.length * 100}%`).join(',')});color:#fff;text-shadow:0 0 4px #000,0 0 2px #000` : '';
    return `<button data-a="selDay" data-id="${k}" class="${ws.length ? 'on' : ''}${k === now ? ' now' : ''}${k === sel ? ' sel' : ''}"${k > now ? ' disabled' : ''} aria-label="${i + 1}${ws.length ? ', ' + ws.map(w => esc(w.name)).join(', ') : ''}${hit ? ', יעד חלבון' : ''}"><i style="${cols.length ? paint(cols[0]) + fill : ''}">${i + 1}</i>${hit ? `<em>${CHECK}</em>` : ''}</button>`;
  }).join('');
  const list = Object.values(tally).sort((a, b) => b.n - a.n), sw = sel ? by[sel] || [] : [], sg = sel ? grams(sel) : 0, goal = sel ? goalOf(sel) : 0;
  const total = list.reduce((a, t) => a + t.n, 0);
  return `${pager('לוח שנה', total ? total === 1 ? 'אימון אחד' : total + ' אימונים' : '')}<div class="cal"><div class="wk" aria-hidden="true">${['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'].map(d => `<span>${d}</span>`).join('')}</div><div class="grid">${'<span></span>'.repeat(blank)}${cells}</div></div>
  <ul class="key"${list.length ? '' : ' hidden'}>${list.map(t => `<li style="${paint(t.color)}"><i></i><bdi>${esc(t.name)}</bdi> <b>${t.n}</b></li>`).join('')}</ul>
  ${sel ? `<section class="sec"><h2>${fWeek(keyDate(sel))}, ${fShort(keyDate(sel))}</h2><div class="hist">${sw.map(wRow).join('') || '<p class="dim">לא נרשם אימון ביום הזה.</p>'}</div>${sg ? `<p style="margin-top:12px">חלבון: ${sg} גרם${goal ? ` מתוך ${goal}, ${Math.round(sg / goal * 100)}%` : ''}</p>` : ''}</section>` : ''}`;
}

function vStats() {
  const ws = done(), exs = rows('exercises').filter(e => logOf(e).length).sort((a, b) => a.at - b.at);
  const anyFood = Object.keys(S.meals).some(k => mealsOf(k).length);
  if (!ws.length && !exs.length && !anyFood) return `${stage('<h1>התקדמות</h1>')}<div class="empty">${drawFig('squat')}<p>אחרי האימון הראשון תראה כאן כמה עלית בכל תרגיל, איפה אתה תקוע וכמה אתה מתאמן בשבוע.</p></div>`;
  const now = Date.now(), cut = now - 30 * DAY;
  // An exercise that waits in a list while another is done in its place is not stuck.
  const shown = new Set(types().flatMap(t => exsOf(t.id).map(e => e.id))), idle = e => !shown.has(e.id) && rows('exercises').some(x => x.id !== e.id && slotOf(x) === slotOf(e));
  const stuck = exs.filter(e => !idle(e)).map(e => ({ e, d: daysAgo(lastRise(e)) })).filter(x => x.d >= STUCK_DAYS).sort((a, b) => b.d - a.d);
  // Weight at a moment: the last update before it, or the first one if the exercise is newer.
  const rose = exs.filter(e => { const l = logOf(e); const b = l.filter(x => x.at <= cut).at(-1) || l[0]; return e.w > b.w; }).length;
  const month = ws.filter(w => w.start >= cut), avg = month.length ? month.reduce((a, w) => a + w.end - w.start, 0) / month.length : 0;
  const wk = midnight(now); wk.setDate(wk.getDate() - wk.getDay());
  const weeks = [...Array(8)].map((_, i) => { const a = new Date(wk), b = new Date(wk); a.setDate(a.getDate() - 7 * (7 - i)); b.setDate(b.getDate() - 7 * (6 - i)); return { a, n: ws.filter(w => w.start >= a && w.start < b).length }; });
  const top = Math.max(...weeks.map(w => w.n), 1);
  const sel = exs.find(e => e.id === ui.stat) || exs[0];
  const goal = S.settings.goal || 0, pd = [...Array(7)].map((_, i) => shift(today(), i - 6)).map(k => ({ k, g: grams(k) })), ptop = Math.max(goal, ...pd.map(d => d.g), 1) * 1.05;
  const eaten = pd.filter(d => d.g);
  return `${stage(`<h1>${exs.length ? (rose === 0 ? 'עוד לא עלית במשקל ב־30 הימים האחרונים' : rose === 1 ? 'עלית במשקל בתרגיל אחד ב־30 הימים האחרונים' : `עלית במשקל ב־${rose} תרגילים ב־30 הימים האחרונים`) : 'התקדמות'}</h1>
  <div class="facts"><div><b class="num">${weeks[7].n}</b><small>אימונים השבוע</small></div><div><b class="num">${month.length}</b><small>אימונים ב־30 יום</small></div><div><b class="num">${avg ? Math.max(1, Math.round(avg / 6e4)) : '0'}</b><small>דקות לאימון בממוצע</small></div></div>`)}
  ${stuck.length ? `<section class="sec stuck"><h2>${icon('M12 8V13M12 16.5V16.6M12 3A9 9 0 1 0 12 21A9 9 0 1 0 12 3')}לא עלית במשקל הרבה זמן</h2><ul class="rows">${stuck.map(({ e, d }) => `<li><div><b><bdi>${esc(e.name)}</bdi></b><small>${kg(e.w, e.mode)}. המשקל עודכן לאחרונה ב־${fDate(since(e))}</small></div><span><b class="num">${d}</b> ימים</span></li>`).join('')}</ul></section>` : ''}
  ${sel ? `<section class="sec"><h2>משקל לאורך זמן</h2><div class="card"><select id="stat" aria-label="בחירת תרגיל">${exs.map(e => `<option value="${esc(e.id)}"${e === sel ? ' selected' : ''}>${esc(e.name)}</option>`).join('')}</select><div class="plot" id="plot" data-id="${esc(sel.id)}"></div></div></section>
  <section class="sec"><h2>כל התרגילים</h2><ul class="rows">${exs.map(e => { const f = logOf(e)[0].w, d = r1(e.w - f), n = streak(e); return `<li><div><b><bdi>${esc(e.name)}</bdi></b><small>${kg(e.w, e.mode)}${n ? ', ' + timesText(n) : ''}</small></div><span class="${d > 0 ? 'up' : 'dim'}">${d ? `${d > 0 ? 'עלייה' : 'ירידה'} של ${Math.abs(d)} ק״ג${f ? `<small>${Math.abs(Math.round(d / f * 100))}% מההתחלה</small>` : ''}` : 'ללא שינוי'}</span></li>`; }).join('')}</ul></section>` : ''}
  ${ws.length ? `<section class="sec"><h2>אימונים בשבוע</h2><div class="card"><div class="bars" role="img" aria-label="${weeks.map(w => `שבוע ${fNum(w.a)}: ${w.n}`).join(', ')}">${weeks.map(w => `<div>${w.n ? `<span>${w.n}</span>` : ''}<i style="height:${w.n / top * 82}%"></i></div>`).join('')}</div><div class="axis">${weeks.map(w => `<span>${fNum(w.a)}</span>`).join('')}</div></div></section>` : ''}
  ${eaten.length ? `<section class="sec"><h2>חלבון בשבוע האחרון</h2><p class="dim">ממוצע של ${Math.round(eaten.reduce((a, d) => a + d.g, 0) / eaten.length)} גרם ביום שתיעדת${goal ? `. הקו המקווקו הוא היעד, ${goal} גרם` : ''}</p><div class="card"><div class="bars" role="img" aria-label="${pd.map(d => `${fNum(keyDate(d.k))}: ${d.g} גרם`).join(', ')}">${pd.map(d => `<div>${d.g ? `<span>${Math.round(d.g)}</span>` : ''}<i style="height:${d.g / ptop * 82}%"></i></div>`).join('')}${goal ? `<hr style="bottom:${goal / ptop * 82}%">` : ''}</div><div class="axis">${pd.map(d => `<span>${fNum(keyDate(d.k))}</span>`).join('')}</div></div></section>` : ''}`;
}
function drawPlot() {
  const el = $('plot'); if (!el) return;
  const e = S.exercises[el.dataset.id]; if (!e) return;
  const W = el.clientWidth, H = el.clientHeight, L = 40, R = 14, T = 24, B = 26, now = Date.now(), log = logOf(e);
  const t0 = log[0].at, t1 = Math.max(now, t0 + DAY), ws = log.map(l => l.w);
  let lo = Math.min(...ws), hi = Math.max(...ws);
  const st = [1, 2, 2.5, 5, 10, 20, 25, 50, 100, 200].find(s => (hi - lo) / s <= 3) || 500;
  lo = Math.max(0, Math.floor(lo / st) * st - (lo === hi ? st : 0)); hi = Math.ceil(hi / st) * st; if (hi === lo) hi += st; if (hi === Math.max(...ws)) hi += st / 2;
  const x = t => L + (t - t0) / (t1 - t0) * (W - L - R), y = w => H - B - (w - lo) / (hi - lo) * (H - B - T);
  let d = `M${x(t0)} ${y(ws[0])}`; log.slice(1).forEach(l => { d += `H${x(l.at)}V${y(l.w)}`; }); d += `H${x(t1)}`;
  let grid = ''; for (let v = lo; v <= hi + 1e-9; v += st) grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${r1(v)}</text>`;
  const pts = log.length < 25 ? log.map(l => `<circle cx="${x(l.at)}" cy="${y(l.w)}" r="4" fill="var(--green)" stroke="var(--bg)" stroke-width="2"/>`).join('') : '';
  el.innerHTML = `<svg role="img" aria-label="${esc(e.name)}: ${log.map(l => `${fNum(l.at)}, ${l.w}`).join('; ')}">${grid}<path d="${d}" fill="none" stroke="var(--green)" stroke-width="2.5" stroke-linejoin="round"/>${pts}<text class="end" x="${W - R}" y="${y(e.w) - 10}" text-anchor="end" direction="rtl" style="text-anchor:start">${e.w} ק״ג</text><text x="${L}" y="${H - 6}">${fNum(t0)}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${daysAgo(t0) > 0 ? fNum(now) : ''}</text><line id="cross" y1="${T}" y2="${H - B}" stroke="var(--eq)" visibility="hidden"/></svg><div class="tip" hidden></div>`;
  const tip = el.querySelector('.tip'), cross = $('cross');
  const move = ev => {
    const px = Math.min(W - R, Math.max(L, ev.clientX - el.getBoundingClientRect().left)), t = t0 + (px - L) / (W - L - R) * (t1 - t0);
    const l = log.filter(q => q.at <= t).at(-1) || log[0];
    tip.textContent = `${fShort(t)}: ${kg(l.w, e.mode)}`; tip.hidden = false;
    tip.style.left = Math.min(W - tip.offsetWidth, Math.max(0, px - tip.offsetWidth / 2)) + 'px';
    cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('visibility', 'visible');
  };
  el.onpointermove = el.onpointerdown = move;
  el.onpointerleave = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
}

function vFood() {
  const k = curDay(), isToday = k === today(), g = grams(k), goal = goalOf(k), items = mealsOf(k);
  const seen = new Set(), recent = [];
  for (const d of Object.keys(S.meals).sort().reverse()) for (const m of mealsOf(d).map(food).reverse()) { const key = m.n + '|' + m.q; if (recent.length < 8 && !seen.has(key)) { seen.add(key); recent.push(m); } }
  const p = goal ? Math.min(100, g / goal * 100) : 0;
  const words = `<div class="day"><button data-a="day" data-n="-1" aria-label="היום הקודם">${icon('M9 5L16 12L9 19')}</button><h2>${isToday ? 'היום' : k === shift(today(), -1) ? 'אתמול' : esc(fWeek(keyDate(k)) + ', ' + fShort(keyDate(k)))}</h2><button data-a="day" data-n="1" aria-label="היום הבא"${isToday ? ' disabled' : ''}>${icon('M15 5L8 12L15 19')}</button></div>
  <div class="of${String(g).length > 4 ? ' long' : ''}"><b class="num">${g}</b>${goal ? `<span class="num">/ ${goal}</span>` : ''}</div>${goal ? `<p>גרם חלבון</p><p class="${g >= goal ? 'up' : 'dim'}">${g >= goal ? 'הגעת ליעד' : `נשארו ${r1(goal - g)} גרם`}</p><button class="goal" data-a="sheet" data-k="goal">שינוי היעד</button>` : `<p>גרם חלבון</p><button class="btn fit" style="margin-top:14px" data-a="sheet" data-k="goal">קביעת יעד יומי</button>`}`;
  return `<header class="stage gauge"><div class="lay">${words}</div>${goal ? `<div class="lay fill" aria-hidden="true" inert style="--p:${p.toFixed(1)}">${words}</div><span role="meter" aria-label="חלבון" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(g, goal)}"></span>` : ''}</header>
  <form data-f="eat"><label for="food">מה אכלת?</label><div class="eat"><span class="in"><input id="food" autocomplete="off" maxlength="300" placeholder="פחית טונה ושתי ביצים" value="${esc(ui.food)}"><button type="button" class="cam" data-a="scan" aria-label="צילום ברקוד של מוצר">${CAM}</button></span><button class="btn go">הוספה</button></div>${foodErr ? `<p class="err" role="alert">${esc(foodErr)}</p>` : ''}</form>
  ${recent.length ? `<div class="chips" aria-label="הוספה חוזרת">${recent.map(m => `<button data-a="again" data-n="${esc(m.n)}" data-q="${esc(m.q)}" data-g="${m.g}"><bdi>${esc(m.n)}</bdi><small>${m.q ? `<bdi>${esc(m.q)}</bdi>` : m.g + ' גרם חלבון'}</small></button>`).join('')}</div>` : ''}
  ${items.length ? `<ul class="rows" style="margin-top:14px">${items.map(food).map(m => `<li><div><b><bdi>${esc(m.n)}</bdi></b>${m.q ? `<small><bdi>${esc(m.q)}</bdi></small>` : ''}</div><button data-a="meal" data-id="${esc(m.id)}" aria-label="עריכת ${esc(m.n)}" style="min-height:44px"><b>${m.g} גרם</b><small>חלבון</small></button></li>`).join('')}</ul>` : `<p class="empty">כתוב מה אכלת וכמה, למשל 200 גרם חזה עוף, והחלבון יחושב מרשימת מאכלים מובנית. אפשר גם לכתוב רק מספר גרמים.</p>`}`;
}

/* ---------- correcting when a workout began and ended ---------- */
const hhmm = t => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
// The day stays the one it began on. An end that is earlier than the start is after midnight.
function hoursOf(w, s) {
  const ok = v => /^\d\d:\d\d/.test(v || ''), at = (t, v) => { const d = new Date(t), [h, m] = v.split(':').map(Number); d.setHours(h, m, 0, 0); return d; };
  if (!ok(s.from) || !ok(s.to) || s.from.slice(0, 5) === s.to.slice(0, 5)) return null;
  const start = s.from.slice(0, 5) === hhmm(w.start) ? w.start : +at(w.start, s.from), e = at(start, s.to); if (e <= start) e.setDate(e.getDate() + 1);
  return { start, end: Math.abs(w.end - e) < 6e4 && s.to.slice(0, 5) === hhmm(w.end) && w.end > start ? w.end : +e };
}
const hoursText = (w, s) => { const h = hoursOf(w, s); return h ? `משך האימון: ${dur(h.end - h.start)}${dayKey(h.end) !== dayKey(h.start) ? '. הסיום הוא אחרי חצות' : ''}` : ''; };
/* ---------- sheets ---------- */
const T = s => `<h2 id="dt" tabindex="-1" autofocus>${s}</h2>`;
const close = (s = 'חזרה') => `<button type="button" class="btn" data-a="close">${s}</button>`;
const SHEETS = {
  type: s => { const c = colorOf(s.color); return `<form data-f="type">${T(s.id ? 'עריכת סוג אימון' : 'סוג אימון חדש')}<div><label for="tn">שם האימון</label><input id="tn" data-s="name" maxlength="40" autocomplete="off" value="${esc(s.name)}"></div>
    <div><label id="cl">צבע בלוח השנה</label><button type="button" class="drop" data-a="colors" aria-expanded="${!!s.open}" aria-labelledby="cl cn"><i style="--c:${c.hex}"></i><span id="cn">${c.n}</span>${icon(s.open ? 'M6 15L12 9L18 15' : 'M6 9L12 15L18 9')}</button>
    ${s.open ? `<ul class="colors">${COLORS.map(x => { const u = types().find(t => t.color === x.id && t.id !== s.id); return `<li><button type="button" data-a="color" data-id="${x.id}" aria-pressed="${x.id === c.id}"><i style="--c:${x.hex}"></i><span>${x.n}</span><small class="dim">${u ? `<bdi>${esc(u.name)}</bdi>` : ''}</small></button></li>`; }).join('')}</ul>` : ''}</div>
    ${err(s)}<button class="btn go">${s.id ? 'שמירה' : 'הוספה'}</button>${s.id ? `<button type="button" class="btn red" data-a="delType">${s.del ? 'לחץ שוב למחיקה' : 'מחיקת סוג האימון'}</button>` : rows('types').length ? `<div><label>אימונים שהוספת</label><ul class="rows">${rows('types').map(t => `<li><b><bdi>${esc(t.name)}</bdi></b><button type="button" class="link" data-a="editType" data-id="${esc(t.id)}">עריכה</button></li>`).join('')}</ul></div>` : ''}${close()}</form>`; },
  ex: s => {
    const ty = curType(), head = s.slot && exsOf(ty).find(e => e.slot === s.slot), all = rows('exercises'), fig = s.fig || guessFig(s.name || '');
    // A list takes exercises already kept elsewhere for the same muscle; a workout takes those of other workouts, one for each list.
    const other = s.id ? [] : head ? all.filter(e => slotOf(e) !== s.slot && muscle(e) === head.mus) : all.filter((e, i) => !e.types.includes(ty) && all.findIndex(x => slotOf(x) === slotOf(e)) === i);
    const ideas = head ? [...new Set(head.kin.flatMap(k => ideasFor({ ...k, mus: head.mus })))].filter(n => !all.some(e => sameName(e.name, n))) : [];
    if (s.clash) return `<form data-f="ex">${T('זו לא אותה קבוצת שריר')}<p><bdi>${esc(s.name)}</bdi> הוא תרגיל ל<b>${MUSCLES[s.clash]}</b>, והרשימה של <bdi>${esc(head.name)}</bdi> היא ל<b>${MUSCLES[head.mus]}</b>. בטוח שלהוסיף אותו לרשימה?</p><button class="btn go">כן, להוסיף בכל זאת</button><button type="button" class="btn" data-a="unclash">לא, לחזור</button></form>`;
    return `<form data-f="ex">${T(s.id ? 'עריכת תרגיל' : head ? 'הוספה לרשימה' : 'תרגיל חדש')}
    ${head ? `<p class="dim">תרגיל שאפשר לעשות במקום <bdi>${esc(head.name)}</bdi> (${MUSCLES[head.mus]}).</p>${ideas.length && !s.name ? `<div><label>רעיונות</label><div class="chips" style="margin-top:0">${ideas.map(n => `<button type="button" data-a="idea" data-id="${esc(n)}">${esc(n)}</button>`).join('')}</div></div>` : ''}` : ''}
    ${other.length && !s.name ? `<div><label>${head ? 'תרגילים שכבר רשומים אצלך' : 'תרגילים מאימונים אחרים'}</label><div class="chips" style="margin-top:0">${other.map(e => `<button type="button" data-a="${head ? 'join' : 'share'}" data-id="${esc(e.id)}"><bdi>${esc(e.name)}</bdi></button>`).join('')}</div></div>` : ''}
    <div><label for="en">שם התרגיל</label><input id="en" data-s="name" maxlength="60" autocomplete="off" placeholder="Bench press" value="${esc(s.name)}"></div>
    <div class="who"><span id="figp">${drawFig(fig)}</span><button type="button" class="link" data-a="figs">${s.figs ? 'סגירת הציורים' : 'החלפת ציור'}</button></div>
    ${s.figs ? `<div class="pick">${Object.keys(FIGS).map(k => `<button type="button" data-a="fig" data-id="${k}" aria-pressed="${k === fig}" aria-label="${esc(FIGS[k].n)}">${drawFig(k)}</button>`).join('')}</div>` : ''}
    ${s.id ? `<div><label for="em">קבוצת שריר</label><select id="em" data-s="m"><option value="">לפי שם התרגיל (${MUSCLES[muscleOf(s.name || '', fig)]})</option>${Object.entries(MUSCLES).map(([k, n]) => `<option value="${k}"${s.m === k ? ' selected' : ''}>${n}</option>`).join('')}</select></div>` : ''}
    <fieldset><legend>איך נמדד המשקל</legend>${Object.entries(MODES).map(([k, m]) => `<label class="opt"><input type="radio" id="m-${k}" name="mode" data-s="mode" value="${k}"${s.mode === k ? ' checked' : ''}><span><b>${m.n}</b><span class="dim sm">${m.d}</span></span></label>`).join('')}</fieldset>
    ${s.id ? '' : `<div><label for="ew">משקל עבודה נוכחי, בק״ג (לא חובה)</label><input id="ew" data-s="w" inputmode="decimal" autocomplete="off" value="${esc(s.w)}"></div>`}
    ${err(s)}<button class="btn go">${s.id ? 'שמירה' : 'הוספת התרגיל'}</button>
    ${s.id && all.some(e => e.id !== s.id && slotOf(e) === slotOf({ id: s.id, ...S.exercises[s.id] })) ? '<button type="button" class="btn" data-a="split">הפיכה לתרגיל נפרד</button>' : ''}${s.id ? `<button type="button" class="btn red" data-a="delEx">${s.del ? (S.exercises[s.id]?.types.length > 1 ? 'לחץ שוב להסרה מהאימון הזה' : 'לחץ שוב למחיקת התרגיל וההתקדמות שלו') : 'הסרת התרגיל'}</button>` : ''}${close()}</form>`;
  },
  weight: s => {
    const e = S.exercises[s.id]; if (!e) return '';
    if (s.confirm) return `<form data-f="weight">${T('להוריד במשקל?')}<p>${kg(num(s.w), e.mode)} זה פחות מהמשקל הנוכחי שלך, ${kg(e.w, e.mode)}.</p><div class="acts"><button class="btn go">כן, לעדכן</button><button type="button" class="btn" data-a="unconfirm">חזרה</button></div></form>`;
    return `<form data-f="weight">${T(`<bdi>${esc(e.name)}</bdi>`)}<div><label for="ww">${e.mode === 'body' ? 'משקל שהוספת' : MODES[e.mode].n}, בק״ג</label><div class="step"><button type="button" data-a="step" data-n="2.5" aria-label="הוספת 2.5 קילו">+2.5</button><input id="ww" data-s="w" inputmode="decimal" autocomplete="off" value="${esc(s.w)}"><button type="button" data-a="step" data-n="-2.5" aria-label="הורדת 2.5 קילו">−2.5</button></div></div>${err(s)}<button class="btn go">עדכון משקל</button>
    ${logOf(e).length > 1 ? `<div><label>משקלים קודמים</label><ul class="rows">${logOf(e).slice(0, -1).reverse().slice(0, 6).map(l => `<li><b>${kg(l.w, e.mode)}</b><span class="dim">${fDate(l.at)}</span></li>`).join('')}</ul></div>` : ''}${close()}</form>`;
  },
  cancel: () => `<form data-f="cancel">${T('לבטל את האימון?')}<p>האימון לא יישמר בהיסטוריה. תרגילים שהוספת ומשקלים שעדכנת יישארו.</p><div class="acts"><button class="btn red">כן, לבטל</button>${close('להמשיך להתאמן')}</div></form>`,
  finish: s => {
    const w = active(); if (!w) return ''; const n = Object.keys(w.items || {}).length, all = exsOf(w.type).length, long = Date.now() - w.start > 4 * 36e5;
    return `<form data-f="finish">${T('לסיים את האימון?')}<p>${n ? `סימנת ${n} מתוך ${Math.max(n, all)} תרגילים.` : 'לא סימנת אף תרגיל, אז האימון יישמר בלי תרגילים.'}</p>${long ? `<div><label for="fm">האימון פתוח כבר הרבה זמן. כמה דקות התאמנת?</label><input id="fm" data-s="mins" inputmode="numeric" autocomplete="off" value="${esc(s.mins)}"></div>` : ''}${err(s)}<div class="acts"><button class="btn go">סיום ושמירה</button>${close('להמשיך להתאמן')}</div></form>`;
  },
  workout: s => {
    const w = S.workouts[s.id]; if (!w) return ''; const it = Object.values(w.items || {});
    return `<form data-f="hours">${T(`<bdi>${esc(w.name)}</bdi>`)}<p class="dim">${fWeek(w.start)}, ${fLong(w.start)}${s.edit ? '' : `<br>${fTime(w.start)} עד ${fTime(w.end)}, ${dur(w.end - w.start)}`}</p>
    ${s.edit ? `<div class="hours"><div><label for="hs">שעת התחלה</label><input id="hs" type="time" data-s="from" value="${esc(s.from)}"></div><div><label for="he">שעת סיום</label><input id="he" type="time" data-s="to" value="${esc(s.to)}"></div></div><p id="hsum" class="dim" aria-live="polite">${hoursText(w, s)}</p>${err(s)}<button class="btn go">שמירת השעות</button><button type="button" class="btn" data-a="hours">ביטול</button>`
      : `${it.length ? `<ul class="rows">${it.map(i => `<li><b><bdi>${esc(i.name)}</bdi></b><span class="dim">${i.w == null ? '' : kg(i.w, i.mode)}</span></li>`).join('')}</ul>` : '<p>לא סומנו תרגילים.</p>'}<button type="button" class="btn" data-a="hours">עריכת השעות</button><button type="button" class="btn red" data-a="delW">${s.del ? 'לחץ שוב למחיקה סופית' : 'מחיקת האימון'}</button>${close('סגירה')}`}</form>`;
  },
  goal: s => `<form data-f="goal">${T('יעד חלבון יומי')}<div><label for="gg">גרם ליום</label><input id="gg" data-s="g" inputmode="numeric" autocomplete="off" placeholder="140" value="${esc(s.g)}"></div>${err(s)}<button class="btn go">שמירת היעד</button>${close()}</form>`,
  meal: s => `<form data-f="meal">${T(s.id ? 'עריכה' : 'הוספה ידנית')}${s.ask ? '<p class="dim">המאכל הזה לא ברשימה. כתוב כמה חלבון היה בו לפי האריזה, ובפעם הבאה הוא יחושב לבד.</p>' : ''}<div><label for="mn">מה אכלת</label><input id="mn" data-s="n" maxlength="80" autocomplete="off" value="${esc(s.n)}"></div><div><label for="mq">משקל או כמות (לא חובה)</label><input id="mq" data-s="q" maxlength="40" autocomplete="off" placeholder="200 גרם" value="${esc(s.q)}"></div><div><label for="mg">חלבון, בגרמים</label><input id="mg" data-s="g" inputmode="decimal" autocomplete="off" value="${esc(s.g)}">${s.low || s.src ? `<p class="dim sm" style="margin-top:8px">${s.low ? 'הכמות או המתכון לא ודאיים, לכן נרשם הצד הנמוך. ' : ''}${s.src ? `<a href="${esc(s.src)}" target="_blank" rel="noopener noreferrer">מקור הערך</a>` : ''}</p>` : ''}</div>${err(s)}<button class="btn go">שמירה</button>${s.id ? '<button type="button" class="btn red" data-a="delMeal">מחיקה</button>' : ''}${close()}</form>`,
  scan: s => s.busy ? `<div>${T(s.busy)}<p class="dim" role="status">זה לוקח כמה שניות.</p></div>${close('ביטול')}` : `<form data-f="code">${T(s.miss ? 'לא מצאתי ברקוד בתמונה' : 'צילום מוצר')}<p>${s.miss ? 'צלם שוב רק את הברקוד, מקרוב, ישר ובאור טוב.' : 'צלם את <b>הברקוד</b> שעל האריזה. לפי המספר שלו אמצא את המוצר המדויק ואת הערכים התזונתיים של המותג.'}</p>
    <button type="button" class="btn go" data-a="shoot">${s.miss ? 'צילום נוסף' : 'פתיחת המצלמה'}</button>${s.miss ? `<div><label for="bc">או הקלד את הספרות שמתחת לברקוד</label><input id="bc" data-s="code" inputmode="numeric" autocomplete="off" maxlength="16" value="${esc(s.code)}"></div>${err(s)}<button class="btn">חיפוש המוצר</button>` : ''}${close()}</form>`,
  product: s => {
    const u = s.liquid ? 'מ״ל' : 'גרם', known = !s.fix;
    return `<form data-f="product"><div><h2 id="dt" tabindex="-1" style="margin:0"><bdi>${esc(s.known ? s.name : s.name || 'מוצר חדש')}</bdi></h2>${s.brand || s.size ? `<p class="dim">${[s.brand, s.size].filter(Boolean).map(x => `<bdi>${esc(x)}</bdi>`).join(', ')}</p>` : ''}</div>
    ${s.why ? `<p class="${s.warn ? 'err' : 'dim'}" style="margin:0">${s.why}</p>` : ''}
    ${known ? `<p>${s.p} גרם חלבון ב־100 ${u}. <button type="button" class="link" data-a="fixP">תיקון לפי האריזה</button></p>`
      : `${s.known ? '' : `<div><label for="pn">שם המוצר</label><input id="pn" data-s="name" maxlength="60" autocomplete="off" value="${esc(s.name)}"></div>`}<div><label for="pp">חלבון ב־100 ${u}, לפי האריזה</label><input id="pp" data-s="p" inputmode="decimal" autocomplete="off" value="${esc(s.p)}"></div>`}
    <div><label for="pa">כמה אכלת?</label><div class="amt"><input id="pa" data-s="amt" inputmode="decimal" autocomplete="off" value="${esc(s.amt)}"><div class="seg" role="group" aria-label="יחידת מידה"><button type="button" data-a="unit" data-id="g" aria-pressed="${s.by === 'g'}">${u}</button><button type="button" data-a="unit" data-id="u" aria-pressed="${s.by === 'u'}">יחידות</button></div></div></div>
    ${s.by === 'u' ? `<div><label for="pu">כמה ${u} ביחידה אחת?</label><input id="pu" data-s="one" inputmode="decimal" autocomplete="off" value="${esc(s.one)}">${s.oneFrom ? `<p class="dim sm" style="margin-top:8px">${s.oneFrom}</p>` : ''}</div>` : ''}
    <p class="sum" id="psum" aria-live="polite">${sumOf(s)}</p>${err(s)}<button class="btn go">הוספה</button>${close()}
    ${s.src ? `<p class="dim sm"><a href="${esc(s.src)}" target="_blank" rel="noopener noreferrer">מקור הערכים: Open Food Facts</a></p>` : ''}</form>`;
  },
  restore: s => `<form data-f="restore">${T('לשחזר מהגיבוי?')}<p>בגיבוי יש ${s.ex === 1 ? 'תרגיל אחד' : s.ex + ' תרגילים'} ו${s.wo === 1 ? 'אימון אחד' : '־' + s.wo + ' אימונים'}. הוא יחליף את כל מה שרשום עכשיו בטלפון.</p>${err(s)}<button class="btn go">שחזור</button>${close()}</form>`
};
const err = s => s.err ? `<p class="err" role="alert">${esc(s.err)}</p>` : '';

/* ---------- drawing ---------- */
let lastMain = '', lastSheet = '', lastTab = '';
function swap(el, html) {
  const a = document.activeElement, id = el.contains(a) && a.id, val = a?.value; let sel = null;
  try { sel = [a.selectionStart, a.selectionEnd]; } catch {}
  el.innerHTML = html;
  const b = id && $(id);
  if (b && b.id !== 'dt') { b.focus(); if (b.value === val && sel?.[0] != null) try { b.setSelectionRange(...sel); } catch {} }
}
const still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
// The protein level moves from where it last stood to where it is now.
let level = 0;
function pour() {
  const f = document.querySelector('.fill'); if (!f) { level = 0; return; }
  const to = parseFloat(f.style.getPropertyValue('--p')) || 0, at = v => `inset(${100 - v}% 0 0)`;
  if (to !== level && !still()) f.animate([{ clipPath: at(level) }, { clipPath: at(to) }], { duration: 700, easing: 'cubic-bezier(.2,.8,.2,1)' });
  level = to;
}
// After the start button fires, the full-screen stage draws up into the next screen's header.
function curtain() {
  const s = document.querySelector('main .stage'); if (!s || still()) return;
  const c = document.createElement('div'); c.className = 'curtain'; $('app').append(c);
  c.animate([{ clipPath: 'inset(0 0 0 0 round 0)' }, { clipPath: `inset(0 0 ${innerHeight - s.getBoundingClientRect().bottom}px 0 round 0 0 36px 36px)` }], { duration: 420, easing: 'cubic-bezier(.3,0,.1,1)' }).finished.finally(() => c.remove());
}
// Ticking an exercise lands with a small press, and the bar segment it filled answers.
function landed(id) {
  if (still()) return;
  const b = [...document.querySelectorAll('.tick[aria-pressed=true]')].find(x => x.dataset.id === id); if (!b) return;
  try { navigator.vibrate?.(10); } catch {}
  b.animate([{ transform: 'scale(.7)' }, { transform: 'scale(1.14)', offset: .6 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' });
  const on = [...document.querySelectorAll('.prog .y')], all = document.querySelectorAll('.prog i').length === on.length;
  (all ? on : on.slice(-1)).forEach((x, i) => x.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(2.2)' }, { transform: 'scaleY(1)' }], { duration: 360, delay: all ? i * 50 : 0, easing: 'ease-out' }));
}
function render() {
  if (drag?.on) return; // redrawing would pull the list from under the finger; the drop redraws
  const w = active();
  const html = ui.tab === 'log' ? vLog() : ui.tab === 'cal' ? vCal() : ui.tab === 'stats' ? vStats() : ui.tab === 'food' ? vFood() : !w ? (ui.plan ? vPlan() : vHome()) : w.type ? vWorkout(w) : vPick(w);
  const screen = ui.tab + (ui.tab === 'train' ? (w?.type || !!w) + ui.plan : '');
  $('app').classList.toggle('on-stage', !!$('app') && ui.tab === 'train' && !w && !ui.plan);
  if (html !== lastMain) { swap($('main'), html); lastMain = html; drawPlot(); drawDial(); pour(); }
  if (screen !== lastTab) { $('main').scrollTop = 0; lastTab = screen; }
  $('nav').innerHTML = TABS.map(([k, n, d]) => `<button data-a="tab" data-id="${k}"${ui.tab === k ? ' aria-current="page"' : ''}>${icon(d)}${n}</button>`).join('');
  const sub = ui.tab === 'train' && w ? vSub(w) : '';
  if ($('sub').innerHTML !== sub) $('sub').innerHTML = sub;
  $('sub').hidden = !sub;
  const fail = Object.values(pend).some(p => p.fail), note = $('note');
  note.innerHTML = fail ? '<span>שינוי אחרון עוד לא נשמר.</span><button class="link" data-a="retry">לנסות שוב</button>' : offline ? '<span>הדפדפן לא מאפשר לשמור נתונים. צא ממצב גלישה בסתר ופתח שוב.</span>' : ui.tab === 'train' && !w && !ui.plan ? installNote() : '';
  note.hidden = !note.innerHTML;
  const dlg = $('dlg'), sh = ui.sheet ? SHEETS[ui.sheet.k](ui.sheet) : '';
  if (sh !== lastSheet) { swap(dlg, sh); lastSheet = sh; }
  if (sh && !dlg.open) dlg.showModal(); else if (!sh && dlg.open) dlg.close();
  tick();
}
// In a browser tab the page asks to be installed first: on an iPhone the installed app keeps its own separate data.
let installer = null;
const installed = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; render(); });
addEventListener('appinstalled', () => { installer = null; render(); });
function installNote() {
  if (installed() || !matchMedia('(pointer:coarse)').matches) return '';
  if (installer) return '<span>כדי להתחיל, התקן את האפליקציה בטלפון.</span><button class="btn go" data-a="install">התקנה</button>';
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel'
    ? `<span>לפני שמתחילים: לחץ על שיתוף ${icon('M12 15V3M8 7L12 3L16 7M7 11H5V21H19V11H17')} ואז ״הוספה למסך הבית״, ופתח משם. מה שנרשם כאן בדפדפן לא עובר לאפליקציה.</span>`
    : '<span>לפני שמתחילים: פתח את תפריט הדפדפן ובחר ״התקנת האפליקציה״ או ״הוספה למסך הבית״.</span>';
}
// The new version opens by itself, but never while something is being written, dragged, photographed or saved.
let updated = false;
function refresh() {
  if (!updated || ui.sheet || ui.note || ui.food || drag || $('pickfile') || document.querySelector('.fire') || Object.keys(pend).length) return;
  updated = false; try { sessionStorage.setItem('gym:tab', ui.tab); } catch {}
  location.reload();
}
function tick() {
  const w = active();
  if ($('clock')) $('clock').textContent = fTime(Date.now());
  if ($('timer') && w) $('timer').textContent = clockDur(Date.now() - w.start);
}
let shownDay = today();
setInterval(() => { tick(); refresh(); if (shownDay !== today()) { shownDay = today(); render(); } }, 1000);
let tt; const toast = s => { $('toast').textContent = s; $('toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('toast').classList.remove('on'), 2600); };
const open = (k, o = {}) => { ui.sheet = { k, ...o }; };
const fail = m => { ui.sheet.err = m; ui.sheet.del = null; render(); };

/* ---------- actions ---------- */
const NOWRITE = new Set(['slot', 'unclash', 'idea', 'grip', 'compass', 'tab', 'tab', 'plan', 'colors', 'color', 'month', 'selDay', 'editType', 'install', 'day', 'openW', 'goTrain', 'retry', 'figs', 'fig', 'step', 'unconfirm']);
const A = {
  note: d => { ui.slot = null; if (ui.note === d.id) { ui.note = null; return; } ui.note = d.id; ui.memo = S.exercises[d.id].note || ''; },
  slot: d => { ui.note = null; ui.slot = ui.slot === d.id ? null : d.id; },
  tab: d => { ui.slot = ui.note = null; ui.tab = d.id; ui.day = null; ui.plan = null; ui.month = null; ui.sel = null; foodErr = ''; },
  goTrain: () => { ui.tab = 'train'; },
  plan: d => { ui.slot = ui.note = null; ui.plan = d.id || null; },
  compass: () => { startCompass(); },
  grip: () => { toast('לחץ לחיצה ארוכה על שלושת הקווים וגרור'); },
  close: () => { ui.sheet = null; },
  retry,
  install: () => { installer?.prompt(); },
  backup: () => { saveBackup(); },
  restore: () => { pickFile('.json,application/json', readBackup); },
  // The first time it says what to photograph; once a barcode was read, the icon opens the camera at once.
  scan: () => { if (store.note('scan')) A.shoot(); else open('scan'); },
  shoot: () => { pickFile('image/*', readPhoto, true); },
  unit: d => { ui.sheet.by = d.id; ui.sheet.err = ''; },
  fixP: () => { Object.assign(ui.sheet, { fix: true, why: '', warn: false }); },
  start: d => { ui.plan = null; fresh = true; if (!active()) save('workouts', newId(), { start: d.at, end: null, type: null, name: '', items: {} }); },
  pick: d => { const w = active(); put('workouts', { ...w, type: d.id, name: typeName(d.id), color: types().find(t => t.id === d.id).color || 'gray' }); },
  unpick: () => put('workouts', { ...active(), type: null, name: '' }),
  sheet: d => open(d.k, d.k === 'type' ? { name: '', color: freeColor() } : d.k === 'ex' ? { name: '', mode: 'side', w: '' } : d.k === 'goal' ? { g: S.settings.goal || '' } : {}),
  editEx: d => { const e = S.exercises[d.id]; open('ex', { id: d.id, name: e.name, mode: e.mode, fig: e.fig, m: e.m || '' }); },
  weight: d => open('weight', { id: d.id, w: S.exercises[d.id].w ?? '' }),
  tick: d => { const w = active(), e = S.exercises[d.id], items = { ...w.items }; if (items[d.id]) delete items[d.id]; else items[d.id] = { name: e.name, mode: e.mode, w: e.w ?? null }; put('workouts', { ...w, items }); },
  step: d => { const s = ui.sheet, v = num(s.w); s.w = Math.max(0, r2((isNaN(v) ? 0 : v) + +d.n)); s.err = ''; },
  unconfirm: () => { ui.sheet.confirm = false; },
  figs: () => { ui.sheet.figs = !ui.sheet.figs; },
  fig: d => { ui.sheet.fig = d.id; ui.sheet.figs = false; },
  // An exercise comes with everything in its list.
  share: d => { const ty = curType(), slot = slotOf({ id: d.id, ...S.exercises[d.id] }); for (const [id, e] of Object.entries(S.exercises)) if (slotOf({ id, ...e }) === slot && !e.types.includes(ty)) save('exercises', id, { ...e, types: [...e.types, ty] }); ui.sheet = null; },
  // Doing another exercise instead: a mark already given today moves with the choice.
  choose: d => {
    const ty = curType(), was = exsOf(ty).find(e => e.slot === d.slot), e = S.exercises[d.id], w = active(); ui.slot = null;
    if (!was || !e || was.id === d.id) return;
    setPick(ty, d.slot, d.id);
    if (w?.items?.[was.id]) put('workouts', { ...w, items: Object.fromEntries(Object.entries(w.items).filter(([id]) => id !== d.id).map(([id, it]) => id === was.id ? [d.id, { name: e.name, mode: e.mode, w: e.w ?? null }] : [id, it])) });
  },
  addKin: d => { const e = exsOf(curType()).find(x => x.slot === d.slot); if (e) open('ex', { slot: d.slot, name: '', mode: e.mode, w: '' }); },
  idea: d => { ui.sheet.name = d.id; ui.sheet.mode = modeOf(d.id); ui.sheet.err = ''; },
  unclash: () => { ui.sheet.clash = null; },
  join: d => { joinKin(d.id, ui.sheet.slot); },
  split: () => { const s = ui.sheet; save('exercises', s.id, { ...S.exercises[s.id], g: newId() }); ui.sheet = null; ui.slot = null; toast('עכשיו זה תרגיל נפרד'); },
  hours: () => { const s = ui.sheet, w = S.workouts[s.id]; s.edit = !s.edit; s.del = false; s.err = ''; s.from = hhmm(w.start); s.to = hhmm(w.end); },
  delType: () => { const s = ui.sheet; if (!s.del) { s.del = true; return; } save('types', s.id, null); ui.sheet = null; },
  editType: d => { const t = S.types[d.id]; open('type', { id: d.id, name: t.name, color: t.color || 'gray' }); },
  colors: () => { ui.sheet.open = !ui.sheet.open; },
  color: d => { ui.sheet.color = d.id; ui.sheet.open = false; },
  month: d => { const m = shiftMonth(curMonth(), +d.n); ui.month = m >= thisMonth() ? null : m; ui.sel = null; },
  selDay: d => { ui.sel = d.id; },
  delEx: () => {
    const s = ui.sheet; if (!s.del) { s.del = true; return; }
    const e = S.exercises[s.id], w = active(), left = e.types.filter(t => t !== curType());
    if (w?.items?.[s.id]) { const items = { ...w.items }; delete items[s.id]; put('workouts', { ...w, items }); }
    save('exercises', s.id, left.length ? { ...e, types: left } : null); ui.sheet = null;
  },
  openW: d => open('workout', { id: d.id }),
  delW: () => { const s = ui.sheet; if (!s.del) { s.del = true; return; } save('workouts', s.id, null); ui.sheet = null; },
  day: d => { const k = shift(curDay(), +d.n); ui.day = k >= today() ? null : k; foodErr = ''; },
  again: d => { addMeals(curDay(), [{ n: d.n, q: d.q, g: +d.g }]); },
  meal: d => { const m = food(mealsOf(curDay()).find(x => x.id === d.id)); open('meal', { id: m.id, day: curDay(), n: m.n, q: m.q, g: m.g, src: m.src, low: m.low }); },
  delMeal: () => { const s = ui.sheet; setDay(s.day, mealsOf(s.day).filter(m => m.id !== s.id)); ui.sheet = null; }
};
// Moves an exercise the person already has, with its weights, into a list.
function joinKin(id, slot) {
  const ty = curType(), e = S.exercises[id], head = exsOf(ty).find(x => x.slot === slot), w = active(); if (!e || !head) return;
  save('exercises', id, { ...e, g: slot, types: [...new Set([...e.types, ty])] });
  setPick(ty, slot, w?.items?.[id] && !w.items[head.id] ? id : head.id);
  ui.sheet = null; ui.slot = slot; toast('נוסף לרשימה');
}
const r2 = n => Math.round(n * 100) / 100;
function addMeals(day, list) {
  setDay(day, [...mealsOf(day), ...list.map(m => ({ id: newId(), n: m.n, q: m.q || '', g: r1(m.g), at: Date.now(), ...(m.src ? { src: m.src } : {}), ...(m.low ? { low: true } : {}), ...(m.own ? { own: true } : {}) }))]);
  toast(`נוספו ${r1(list.reduce((a, m) => a + m.g, 0))} גרם חלבון`);
}
/* ---------- protein: the built-in table, and what the person taught it ---------- */
const known = name => {
  let hit = null;
  for (const d of Object.keys(S.meals).sort().reverse()) for (const m of mealsOf(d).map(food).reverse()) if (foodParser.norm(m.n) === name) { if (m.own) return m; hit ||= m; }
  return hit;
};
/* ---------- a photographed product: its barcode, then the maker's own values ---------- */
const eaten = s => { const a = num(s.amt), one = s.by === 'u' ? num(s.one) : 1; return a > 0 && one > 0 ? a * one : NaN; };
const proteinOf = s => { const p = num(s.p), w = eaten(s); return p >= 0 && p <= 100 && w > 0 ? Math.floor(w * p / 10 + 1e-6) / 10 : NaN; };
const sumOf = s => { const g = proteinOf(s); return isNaN(g) ? '' : `<b class="num">${g}</b> גרם חלבון`; };
let reader = null;
const loadReader = () => reader ||= new Promise((ok, no) => {
  const s = document.createElement('script'); s.src = 'vendor/zxing.js'; s.onerror = no;
  s.onload = () => { ZXingWASM.prepareZXingModule({ overrides: { locateFile: f => new URL('vendor/' + f, document.baseURI).href } }); ok(ZXingWASM); };
  document.head.append(s);
}).catch(e => { reader = null; throw e; });
// The photo is read on the phone and never leaves it. Smaller copies are tried too: they are often easier to read.
async function readCode(file) {
  const [z, img] = await Promise.all([loadReader(), createImageBitmap(file)]), big = Math.max(img.width, img.height);
  try {
    for (const [size, crop] of [[1600, 1], [2600, .6], [900, 1], [2600, 1]]) {
      const w = img.width * crop, h = img.height * crop, k = Math.min(1, size / (big * crop)), c = document.createElement('canvas');
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, 0, 0, c.width, c.height);
      const hit = (await z.readBarcodes(x.getImageData(0, 0, c.width, c.height), { formats: ['EAN13', 'EAN8', 'UPCA', 'UPCE'], tryHarder: true, maxNumberOfSymbols: 1 })).find(r => r.isValid && goodCode(r.text));
      if (hit) return hit.text;
    }
  } finally { img.close(); }
  return null;
}
// The last digit of a barcode checks the others.
const goodCode = c => /^(\d{8}|\d{12,14})$/.test(c) && [...c].reverse().reduce((a, d, i) => a + d * (i % 2 ? 3 : 1), 0) % 10 === 0;
const val = v => v == null || v === '' ? NaN : Number(v);
async function lookUp(code) {
  const mine = S.products[code];
  if (mine) return { ...mine, known: true, why: mine.own ? 'הערך שהזנת לפי האריזה.' : '' };
  const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 15000);
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_he,brands,quantity,product_quantity,product_quantity_unit,serving_quantity,nutriments`, { signal: ac.signal, credentials: 'omit' });
    if (r.status === 404) return { fix: true, why: 'המוצר הזה עוד לא במאגר. כתוב את הערך מהאריזה פעם אחת, ובצילום הבא הוא יופיע לבד.' };
    if (!r.ok) throw new Error(r.status);
    const x = (await r.json()).product || {}, n = x.nutriments || {}, p = val(n.proteins_100g), kcal = val(n['energy-kcal_100g']), rest = (val(n.carbohydrates_100g) || 0) + (val(n.fat_100g) || 0);
    const str = (v, m) => String(v ?? '').trim().slice(0, m), brand = str(x.brands, 200).split(',')[0].trim().slice(0, 40), size = str(x.quantity, 30), liquid = /^(ml|l|cl)$/i.test(x.product_quantity_unit || '') || /\d\s*(ml|cl|l|מ״?ל|ליטר)(?![a-z])/i.test(size);
    const serve = val(x.serving_quantity), pack = val(x.product_quantity), out = { name: str(x.product_name_he || x.product_name, 60) || brand, brand, size, liquid, src: `https://world.openfoodfacts.org/product/${code}` };
    if (serve > 0 && serve <= 1000) Object.assign(out, { one: r1(serve), oneFrom: 'זה גודל המנה שרשום במאגר. אם היחידה שלך שונה, תקן לפי האריזה.' });
    else if (pack > 0 && pack <= 1000) Object.assign(out, { one: r1(pack), oneFrom: 'זה המשקל של האריזה כולה. אם אכלת יחידה אחת מתוכה, כתוב את משקל היחידה.' });
    if (!(p >= 0 && p <= 100)) return { ...out, fix: true, known: !!out.name, why: 'המוצר נמצא, אבל בלי נתוני חלבון. כתוב את הערך מהאריזה, ובצילום הבא הוא יופיע לבד.' };
    // Anyone can write in that database, so numbers that cannot be true together are pointed out.
    const odd = p + rest > 105 || kcal > 0 && p * 4 > kcal * 1.15 + 10;
    return { ...out, p: r2(p), known: !!out.name, fix: !out.name, warn: odd, why: odd ? 'הערכים במאגר לא מסתדרים זה עם זה. בדוק את החלבון על האריזה לפני שמוסיפים.' : '' };
  } catch { return { fix: true, why: navigator.onLine === false ? 'אין חיבור לאינטרנט, אז אי אפשר לחפש את המוצר. אפשר לכתוב את הערך מהאריזה.' : 'המאגר לא עונה כרגע. נסה שוב, או כתוב את הערך מהאריזה.' }; }
  finally { clearTimeout(timer); }
}
async function findProduct(code) {
  open('scan', { busy: 'מחפש את המוצר…' }); const s = ui.sheet; render();
  const x = await lookUp(code); if (ui.sheet !== s) return; // closed meanwhile
  open('product', { name: '', brand: '', size: '', p: '', one: '', amt: '', by: 'g', ...x, code }); render(); $(x.fix ? x.known ? 'pp' : 'pn' : 'pa')?.focus();
}
async function readPhoto(file) {
  open('scan', { busy: 'קורא את הברקוד…' }); const s = ui.sheet; render();
  const code = await readCode(file).catch(() => null); if (ui.sheet !== s) return;
  if (!code) { open('scan', { miss: true, code: '' }); return render(); }
  store.note('scan', true); return findProduct(code);
}
const pickFile = (accept, then, camera) => {
  $('pickfile')?.remove();
  const f = document.createElement('input'); f.type = 'file'; f.accept = accept; f.id = 'pickfile'; f.hidden = true;
  if (camera) f.setAttribute('capture', 'environment');
  f.onchange = () => { f.remove(); if (f.files[0]) then(f.files[0]); }; f.oncancel = () => f.remove(); document.body.append(f); f.click();
};
/* ---------- backup ---------- */
async function saveBackup() {
  const name = `gym-backup-${today()}.json`, file = new File([JSON.stringify(store.dump(), null, 1)], name, { type: 'application/json' });
  try {
    if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  } catch (e) { return e?.name === 'AbortError' ? undefined : toast('הגיבוי לא נשמר. נסה שוב'); }
  store.note('backup', Date.now()); toast('הגיבוי מוכן'); render();
}
async function readBackup(file) {
  const b = file.size < 2e7 ? store.check(await file.text().catch(() => '')) : null;
  if (!b) return toast('הקובץ הזה הוא לא גיבוי של האפליקציה');
  open('restore', { ex: b.exercises, wo: b.workouts, data: b.data });
  if (empty()) F.restore(ui.sheet); else render();
}
// A food the table does not know: the person fills in the number once.
const ask = (day, [n, ...rest]) => open('meal', { day, n: n.slice(0, 80), q: '', g: '', ask: true, rest });
const F = {
  noop: () => {},
  type: s => {
    const n = (s.name || '').trim(); if (!n) return fail('כתוב שם לאימון.');
    if (types().some(t => t.id !== s.id && t.name.toLowerCase() === n.toLowerCase())) return fail('כבר יש אימון בשם הזה.');
    save('types', s.id || newId(), { ...(S.types[s.id] || { at: Date.now() }), name: n, color: s.color }); ui.sheet = null; render();
  },
  ex: s => {
    const n = (s.name || '').trim(), ty = curType(); if (!ty) { ui.sheet = null; return render(); } if (!n) return fail('כתוב את שם התרגיל.');
    const head = s.slot && exsOf(ty).find(e => e.slot === s.slot), twin = head && rows('exercises').find(e => sameName(e.name, n));
    if (s.slot && !head) { ui.sheet = null; return render(); }
    if (head) {
      if (twin && slotOf(twin) === s.slot && twin.types.includes(ty)) return fail('התרגיל הזה כבר ברשימה.');
      // Only a muscle that is known for sure is worth a question.
      const mus = twin ? muscle(twin) : muscleOf(n, s.fig || guessFig(n));
      if (mus !== 'other' && head.mus !== 'other' && mus !== head.mus && !s.clash) { s.clash = mus; s.err = ''; return render(); }
      if (twin) { joinKin(twin.id, s.slot); return render(); }
    } else if (Object.entries(S.exercises).some(([id, e]) => id !== s.id && e.types.includes(ty) && e.name.toLowerCase() === n.toLowerCase())) return fail('התרגיל הזה כבר נמצא באימון.');
    const fig = s.fig || guessFig(n);
    if (s.id) save('exercises', s.id, { ...S.exercises[s.id], name: n, mode: s.mode, fig, m: s.m || null });
    else {
      const has = String(s.w ?? '').trim() !== '', w = has ? num(s.w) : s.mode === 'body' ? 0 : null;
      if (has && !(w >= 0 && w <= 1000)) { s.clash = null; return fail('המשקל צריך להיות מספר, למשל 42.5.'); }
      // A name that says nothing about the muscle takes the drawing and the muscle of the list it joins.
      const kin = head ? { g: s.slot, types: [...head.types], ...(muscleOf(n, fig) === 'other' ? { fig: head.fig, m: head.mus } : {}) } : {};
      if (head) { setPick(ty, s.slot, head.id); ui.slot = s.slot; toast('נוסף לרשימה'); }
      save('exercises', newId(), { name: n, mode: s.mode, fig, types: [ty], ...kin, at: Date.now(), w, log: w == null ? [] : [{ w, at: Date.now() }] });
    }
    ui.sheet = null; render();
  },
  weight: s => {
    const w = num(s.w), e = S.exercises[s.id]; if (!e) { ui.sheet = null; return render(); }
    if (!(w >= 0 && w <= 1000) || (w === 0 && e.mode !== 'body')) return fail('המשקל צריך להיות מספר גדול מאפס, למשל 42.5.');
    if (w === e.w) { ui.sheet = null; return render(); }
    if (e.w != null && w < e.w && !s.confirm) { s.confirm = true; s.err = ''; return render(); }
    save('exercises', s.id, { ...e, w, log: [...logOf(e), { w, at: Date.now() }].slice(-400) });
    const a = active(); if (a?.items?.[s.id]) put('workouts', { ...a, items: { ...a.items, [s.id]: { ...a.items[s.id], w } } });
    toast(e.w != null && w > e.w ? `עלית ב־${r2(w - e.w)} ק״ג` : 'המשקל עודכן'); ui.sheet = null; render();
  },
  hours: s => {
    const w = S.workouts[s.id]; if (!s.edit || !w) return; const h = hoursOf(w, s);
    if (!h) return fail('כתוב שעת התחלה ושעת סיום שונות.');
    if (h.end > Date.now() + 6e4) return fail('שעת הסיום עוד לא הגיעה. בדוק את השעות.');
    save('workouts', s.id, { ...w, ...h }); s.edit = false; s.err = ''; toast('השעות עודכנו'); render();
  },
  cancel: () => { const w = active(); if (w) save('workouts', w.id, null); ui.sheet = null; toast('האימון בוטל'); render(); },
  finish: s => {
    const w = active(); if (!w) { ui.sheet = null; return render(); }
    let end = Date.now();
    if (end - w.start > 4 * 36e5) { const m = num(s.mins); if (!(m >= 1 && m <= 1440)) return fail('כתוב כמה דקות התאמנת, למשל 70.'); end = Math.min(end, w.start + m * 6e4); }
    put('workouts', { ...w, end }); ui.sheet = null; ui.tab = 'log'; toast('האימון נשמר'); render();
  },
  code: s => { const c = String(s.code || '').replace(/\D/g, ''); if (!goodCode(c)) return fail('המספר לא נראה נכון. בדוק את כל הספרות שמתחת לברקוד.'); findProduct(c); },
  product: s => {
    const name = (s.name || '').trim(), p = num(s.p), g = proteinOf(s), u = s.liquid ? 'מ״ל' : 'גרם';
    if (!name) return fail('כתוב את שם המוצר.');
    if (!(p >= 0 && p <= 100)) return fail('חלבון ב־100 ' + u + ' צריך להיות מספר בין 0 ל־100.');
    if (!(num(s.amt) > 0)) return fail('כתוב כמה אכלת.');
    if (s.by === 'u' && !(num(s.one) > 0)) return fail(`כתוב כמה ${u} יש ביחידה אחת.`);
    if (!(g <= 500)) return fail('הכמות נראית גבוהה מדי. בדוק את המספר.');
    const full = (s.brand && !name.includes(s.brand) ? `${name} ${s.brand}` : name).slice(0, 80), n = num(s.amt), w = r1(eaten(s)), own = !!(s.own || s.fix);
    save('products', s.code, { name, brand: s.brand || '', size: s.size || '', liquid: !!s.liquid, p, ...(num(s.one) > 0 ? { one: num(s.one) } : {}), by: s.by, ...(own ? { own: true } : {}), ...(s.src ? { src: s.src } : {}) });
    addMeals(s.day || curDay(), [{ n: full, q: s.by === 'u' ? `${n === 1 ? 'יחידה אחת' : n + ' יחידות'}, ${w} ${u}` : `${w} ${u}`, g, own: true, ...(s.src && !own ? { src: s.src } : {}) }]);
    ui.sheet = null; render();
  },
  restore: s => {
    try { store.replace(s.data); } catch { return fail('השחזור לא הצליח, והנתונים הקודמים נשארו. נסה שוב.'); }
    ui.sheet = null; boot(); toast('הנתונים שוחזרו'); render();
  },
  goal: s => { const g = Math.round(num(s.g)); if (!(g >= 1 && g <= 1000)) return fail('היעד צריך להיות מספר גרמים, למשל 140.'); save('settings', null, { ...S.settings, goal: g }); if (S.meals[today()]) setDay(today(), mealsOf(today())); ui.sheet = null; render(); },
  meal: s => {
    const n = (s.n || '').trim() || 'ארוחה', q = String(s.q || '').trim(), g = num(s.g); if (!(g >= 0 && g <= 500)) return fail('כתוב כמה גרם חלבון, למשל 25.');
    if (s.id) setDay(s.day, mealsOf(s.day).map(m => m.id === s.id ? { ...(m.g === r1(g) ? m : { id: m.id, at: m.at, own: true }), n, q, g: r1(g) } : m));
    else { addMeals(s.day, [{ n, q, g, own: true }]); ui.food = (s.rest || []).join(', '); }
    ui.sheet = null; if (s.rest?.length) ask(s.day, s.rest); render();
  },
  eat: () => {
    const text = ui.food.trim(), day = curDay(); if (!text) return;
    foodErr = '';
    const m = text.match(/^(\d+(?:[.,]\d+)?)\s*(?:גרם|גר׳|ג׳|g)?\s*(?:חלבון)?$/i);
    if (m) { const g = num(m[1]); if (g > 500) foodErr = 'זה נראה גבוה מדי. בדוק את המספר.'; else { addMeals(day, [{ n: 'חלבון', g }]); ui.food = ''; } return render(); }
    const { items, unknown } = foodParser.parse(text, known);
    if (items.some(i => !(i.g <= 500))) { foodErr = 'הכמות נראית גבוהה מדי. בדוק את המספר.'; return render(); }
    if (items.length) addMeals(day, items.map(i => ({ ...i, n: i.n.slice(0, 80), q: i.q.slice(0, 40) })));
    ui.food = unknown.join(', '); if (unknown.length) ask(day, unknown);
    render();
  }
};

/* ---------- reordering: hold the three lines, then drag ---------- */
const HOLD = 320, GAP = 8;
function moveEx(ul, id, to) {
  const type = ul.dataset.type, before = new Map([...ul.children].map(li => [li.dataset.ex, li.getBoundingClientRect().top]));
  const list = exsOf(type), ids = list.map(e => e.slot), from = list.findIndex(e => e.id === id); to = Math.max(0, Math.min(ids.length - 1, to));
  if (from >= 0 && from !== to) { ids.splice(to, 0, ids.splice(from, 1)[0]); save('settings', null, { ...S.settings, order: { ...S.settings.order, [type]: ids } }); }
  for (const li of ul.children) li.style.transform = '';
  ul.classList.remove('sorting'); ul.querySelector('.lift')?.classList.remove('lift');
  render();
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  for (const li of document.querySelectorAll('.exs li')) { const d = (before.get(li.dataset.ex) ?? 0) - li.getBoundingClientRect().top; if (before.has(li.dataset.ex) && Math.abs(d) > 1) li.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' }); }
}
function lift() {
  const d = drag, main = $('main'); if (!canWrite()) { drag = null; return; }
  if (ui.slot || ui.note) { const id = d.li.dataset.ex; keepNote(); ui.slot = ui.note = null; render(); d.li = [...document.querySelectorAll('.exs li')].find(x => x.dataset.ex === id); try { d.li.querySelector('.grip').setPointerCapture(d.id); } catch {} }
  d.on = true; d.ul = d.li.parentElement; d.all = [...d.ul.children]; d.i = d.to = d.all.indexOf(d.li); d.scroll = main.scrollTop;
  d.box = d.all.map(li => { const b = li.getBoundingClientRect(); return { top: b.top, h: b.height, mid: b.top + b.height / 2 }; });
  d.ul.classList.add('sorting'); d.li.classList.add('lift'); try { navigator.vibrate?.(12); } catch {}
  follow(); d.raf = requestAnimationFrame(edge);
}
function follow() {
  const d = drag, me = d.box[d.i], last = d.box.at(-1);
  const dy = Math.max(d.box[0].top - me.top - 12, Math.min(last.top + last.h - me.top - me.h + 12, d.y - d.y0 + $('main').scrollTop - d.scroll)), step = me.h + GAP;
  d.li.style.transform = `translateY(${dy}px) scale(1.02)`; d.to = d.i;
  d.all.forEach((li, j) => {
    if (j === d.i) return;
    // A card gives way once the dragged card's leading edge passes its middle.
    const up = j > d.i && me.top + me.h + dy > d.box[j].mid, down = j < d.i && me.top + dy < d.box[j].mid;
    if (up) d.to++; if (down) d.to--;
    li.style.transform = up ? `translateY(${-step}px)` : down ? `translateY(${step}px)` : '';
  });
}
// Near the top or bottom of the screen the list scrolls along.
function edge() {
  const d = drag; if (!d?.on) return;
  const main = $('main'), b = main.getBoundingClientRect(), was = main.scrollTop;
  const by = d.y < b.top + 70 ? -(b.top + 70 - d.y) : d.y > b.bottom - 70 ? d.y - b.bottom + 70 : 0;
  if (by) { main.scrollTop += Math.max(-10, Math.min(10, by / 6)); if (main.scrollTop !== was) follow(); }
  d.raf = requestAnimationFrame(edge);
}
function drop(keep) {
  const d = drag; if (!d) return;
  clearTimeout(d.timer); cancelAnimationFrame(d.raf); drag = null;
  if (d.on) { held = Date.now(); moveEx(d.ul, d.li.dataset.ex, keep ? d.to : d.i); }
}
document.addEventListener('pointerdown', e => {
  const g = e.target.closest('.grip'); if (!g || drag || !e.isPrimary || e.button) return;
  drag = { id: e.pointerId, y0: e.clientY, y: e.clientY, x0: e.clientX, li: g.closest('li'), on: false, timer: setTimeout(lift, HOLD) };
  try { g.setPointerCapture(e.pointerId); } catch {}
});
document.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  drag.y = e.clientY;
  if (drag.on) follow(); else if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) > 10) drop(false); // moved before the hold: not a drag
});
document.addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) drop(true); });
document.addEventListener('pointercancel', e => { if (drag && e.pointerId === drag.id) drop(false); });
document.addEventListener('contextmenu', e => { if (drag || e.target.closest('.grip')) e.preventDefault(); });
document.addEventListener('keydown', e => {
  const g = e.target.closest?.('.grip'), by = { ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!g || !by || !canWrite()) return;
  e.preventDefault(); const id = g.dataset.id, ul = g.closest('ul'); moveEx(ul, id, [...ul.children].indexOf(g.closest('li')) + by);
  [...document.querySelectorAll('.grip')].find(x => x.dataset.id === id)?.focus();
});

// The focus ring is for keyboard users only: shown after Tab, gone at the next touch.
document.addEventListener('keydown', e => { if (e.key === 'Tab') document.documentElement.classList.add('kb'); }, true);
document.addEventListener('pointerdown', () => document.documentElement.classList.remove('kb'), true);
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  const a = b.dataset.a; if (a === 'grip' && Date.now() - held < 400) return; // the click that ends a drag
  if (!NOWRITE.has(a) && !canWrite()) return;
  keepNote();
  if (a === 'start') {
    // The start time is the moment of the press; the screen changes once the button has fired.
    if (b.classList.contains('fire')) return;
    const at = Date.now(); b.classList.add('fire');
    setTimeout(() => { A.start({ at }); render(); curtain(); }, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 640);
    return;
  }
  fresh = false; A[a](b.dataset); render(); if (a === 'tick') landed(b.dataset.id);
  if (a === 'note' && ui.note) { growNote(); if (!ui.memo) $('memo')?.focus(); }
  if (a === 'slot' || a === 'addKin' || a === 'note') document.querySelector('.kin,.bubble')?.closest('li').scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' });
});
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target.dataset.f; if (f && canWrite()) F[f](ui.sheet); });
document.addEventListener('input', e => {
  const t = e.target, s = ui.sheet;
  if (t.id === 'food') ui.food = t.value;
  if (t.id === 'memo') { ui.memo = t.value; growNote(); }
  if (t.dataset.s && s) { s[t.dataset.s] = t.value; if (t.id === 'en' && !s.fig) $('figp').innerHTML = drawFig(guessFig(t.value)); if (s.k === 'product') $('psum').innerHTML = sumOf(s); if (s.k === 'workout' && s.edit) $('hsum').textContent = hoursText(S.workouts[s.id], s); }
});
document.addEventListener('change', e => { if (e.target.id === 'stat') { ui.stat = e.target.value; render(); } });
$('dlg').addEventListener('cancel', e => { e.preventDefault(); ui.sheet = null; render(); });
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) { const r = $('dlg').getBoundingClientRect(); if (e.clientY < r.top) { ui.sheet = null; render(); } } });
const ro = new ResizeObserver(() => drawPlot()); ro.observe($('main'));

/* ---------- loading ---------- */
let stops = [];
function boot() {
  stops.forEach(f => f()); stops = [];
  try { localStorage.setItem('gym:probe', '1'); localStorage.removeItem('gym:probe'); } catch { offline = true; return render(); }
  db = store.db; base = 'data/users/me';
  const wait = new Set(['settings', 'types', 'exercises', 'workouts', 'meals', 'products']);
  const got = kind => { if (wait.delete(kind) && !wait.size) ready = true; render(); };
  stops.push(db.doc(`${base}/settings`).onSnapshot(s => { if (!pend[pathOf('settings')]) S.settings = s.data() || {}; got('settings'); }));
  const q = { types: c => c, exercises: c => c, products: c => c, workouts: c => c.orderBy('start', 'desc').limit(5000), meals: c => c.orderBy('day', 'desc').limit(5000) };
  for (const kind in q) stops.push(q[kind](db.collection(`${base}/lists/${kind}`)).onSnapshot(s => {
    const next = Object.fromEntries(s.docs.map(x => [x.id, x.data()]));
    // A change still being saved wins over what the server last sent.
    for (const p of Object.values(pend)) if (p.kind === kind) { if (p.val === null) delete next[p.id]; else next[p.id] = p.val; }
    S[kind] = next; got(kind);
  }));
}
try { const t = sessionStorage.getItem('gym:tab'); sessionStorage.removeItem('gym:tab'); if (TABS.some(x => x[0] === t)) ui.tab = t; } catch {}
// Leaving the app in the middle of a note keeps it.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') keepNote(); });
addEventListener('pagehide', keepNote);
render(); boot(); initCompass();
// A phone keeps an installed app open in the background for days, so a new version is looked for each time it comes back.
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const sw = navigator.serviceWorker, look = () => sw.getRegistration().then(r => r?.update()).catch(() => {});
  if (sw.controller) sw.addEventListener('controllerchange', () => { updated = true; refresh(); });
  sw.register('sw.js').then(look).catch(() => {});
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') look(); });
}
}
