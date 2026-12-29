'use strict';
/* Hemo Studio planner. Inside Claude (a private artifact) data lives in the artifact's own database and the
   assistant is on, see cloud.js. Opened anywhere else it falls back to this browser's localStorage. */
const KEY = 'hemo-studio', DAY = 864e5, SLEEP_DAYS = 14, WATCH = 30;
const LEVELS = [[14, 'کف'], [28, 'متوسط'], [35, 'خوب']];
const DAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
const COLORS = 6;
const ROUTES = [
  { id: 'learn', name: 'یادگیری و ساخت', mode: 'me', share: 60, who: '', c: 1 },
  { id: 'own', name: 'کارهای خود همو استودیو', mode: 'me', share: 30, who: '', c: 2 },
  { id: 'watch', name: 'کارهای سپرده‌شده', mode: 'watch', share: 10, who: '', c: 3 },
  { id: 'client', name: 'ایجنت و مارکتینگ برای کسب‌وکارها', mode: 'later', share: 0, who: '', c: 4 },
  { id: 'teach', name: 'تدریس', mode: 'later', share: 0, who: '', c: 5 }
];
const PRESET = { 14: [2, 2, 2, 2, 2, 4, 0], 28: [4.5, 4.5, 4.5, 4.5, 4.5, 5.5, 0], 35: [5.5, 5.5, 5.5, 5.5, 5.5, 7.5, 0] };
const ST = { doing: 'در حال کار', next: 'بعدی', idea: 'ایده', done: 'تموم‌شده' };
const MODE = { me: 'خودم', watch: 'فقط نظارت', later: 'برای بعد' };

/* ---------- small helpers ---------- */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fa = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d]).replace('.', '٫');
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const pad = n => String(n).padStart(2, '0');
const dt = s => new Date(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10), 12);
const ds = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const add = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return ds(d); };
const today = () => ds(new Date());
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const dow = s => (dt(s).getDay() + 1) % 7;             /* Saturday = 0 */
const wkOf = s => add(s, -dow(s));
const diff = (a, b) => Math.round((dt(b) - dt(a)) / DAY);
const jf = o => new Intl.DateTimeFormat('fa-IR-u-ca-persian', o);
const JD = jf({ day: 'numeric', month: 'long' }), JDn = jf({ day: 'numeric' }), JY = jf({ day: 'numeric', month: 'long', year: 'numeric' });
const jd = s => JD.format(dt(s)), jy = s => JY.formatToParts(dt(s)).filter(p => p.type !== 'era').map(p => p.value).join('').trim();
const hm = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`, fhm = m => fa(hm(m));
const toMin = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const hrs = m => fa(Math.round(m / 6) / 10);
const dur = m => { m = Math.round(m); const h = Math.floor(m / 60), r = m % 60; return [h && `${fa(h)} ساعت`, (r || !h) && `${fa(r)} دقیقه`].filter(Boolean).join(' و '); };
const ICON = {
  day: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l-3.5 2"/>', week: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  path: '<path d="M5 21V4M5 5h13l-3 4 3 4H5"/>', work: '<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="10" rx="1.5"/>',
  chat: '<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 9.500h8M8 12.500h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', next: '<path d="m15 6-6 6 6 6"/>', prev: '<path d="m9 6 6 6-6 6"/>',
  idea: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.5 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3z"/>', more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', time: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  undo: '<path d="M4 5v5h5M5 10a8 8 0 1 1-1 5"/>', play: '<path d="M8 5v14l11-7z"/>', stop: '<path d="M8 5v14M16 5v14"/>', ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', magic: '<path d="M4 20 15 9M14 4v3M20 10h-3M18.5 5.5l-2 2"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V4h12"/>', up: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

/* ---------- state ---------- */
const fresh = () => ({ v: 1, days: PRESET[28].map(h => ({ h, s: '16:00' })), routes: structuredClone(ROUTES), projects: [], blocks: [], steps: {}, filled: {}, run: null, built: {}, brief: '', quiet: {}, ideas: [], results: [], chat: [] });
/* Anything read from disk or a backup file passes through here, so a broken file can't break the app. */
function clean(x) {
  const f = fresh(); if (!x || typeof x !== 'object') return f;
  const arr = a => Array.isArray(a) ? a.filter(i => i && typeof i === 'object') : [], str = (s, n = 300) => String(s ?? '').slice(0, n), sid = s => str(s, 40).replace(/[^\w-]/g, '') || uid();
  const num = (n, a, b, d) => Number.isFinite(+n) ? Math.min(b, Math.max(a, +n)) : d, isD = s => /^\d{4}-\d\d-\d\d$/.test(s), obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  if (Array.isArray(x.days) && x.days.length === 7) f.days = x.days.map(d => ({ h: num(d?.h, 0, 16, 0), s: /^\d\d:\d\d$/.test(d?.s) ? d.s : '16:00' }));
  const rs = arr(x.routes).map((r, i) => ({ id: sid(r.id), name: str(r.name, 80) || 'مسیر', mode: MODE[r.mode] ? r.mode : 'later', share: num(r.share, 0, 100, 0), who: str(r.who, 60), c: num(r.c, 1, COLORS, i % COLORS + 1) }));
  if (rs.length) f.routes = rs;
  const has = id => f.routes.some(r => r.id === id), rid = id => has(id) ? id : f.routes[0].id;
  f.projects = arr(x.projects).map(p => ({ id: sid(p.id), route: rid(p.route), title: str(p.title) || 'هدف', status: ST[p.status] ? p.status : 'idea', due: isD(p.due) ? p.due : '', note: str(p.note, 2000), touched: isD(p.touched) ? p.touched : today(), tasks: arr(p.tasks).map(t => ({ id: sid(t.id), t: str(t.t), done: !!t.done, ...(t.done && isD(t.at) ? { at: t.at } : {}) })) }));
  f.ideas = arr(x.ideas).slice(-500).map(i => ({ id: sid(i.id), t: str(i.t, 1000), at: isD(i.at) ? i.at : today(), s: i.s === 'goal' || i.s === 'drop' ? i.s : 'wait' }));
  f.results = arr(x.results).slice(-500).map(r => ({ id: sid(r.id), at: isD(r.at) ? r.at : today(), t: str(r.t), r: str(r.r, 2000), src: r.src ? sid(r.src) : '' }));
  f.blocks = arr(x.blocks).filter(b => isD(b.d)).map(b => ({ id: sid(b.id), d: b.d, s: num(b.s, 0, 1435, 960), m: num(b.m, 15, 720, 60), route: rid(b.route), title: str(b.title), auto: !!b.auto, done: !!b.done, log: num(b.log, 0, 1440, 0), full: !!b.full }));
  for (const [k, v] of Object.entries(obj(x.steps))) if (isD(v)) f.steps[k] = v;
  for (const k of Object.keys(obj(x.filled))) if (isD(k)) f.filled[k] = 1;
  for (const [k, v] of Object.entries(obj(x.built))) if (isD(k) && v) f.built[k] = str(v, 1000);
  for (const [k, v] of Object.entries(obj(x.quiet)).slice(-60)) if (isD(v)) f.quiet[str(k, 60)] = v;
  f.brief = str(x.brief, 12000);
  f.chat = arr(x.chat).filter(m => m.r === 'user' || m.r === 'assistant').slice(-40).map(m => ({ r: m.r, t: str(m.t, 8000) }));
  if (x.run && f.blocks.some(b => b.id === x.run.id) && Number.isFinite(x.run.since)) f.run = { id: x.run.id, since: x.run.since };
  return f;
}
const load = () => { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return fresh(); } };
let S = fresh(), view = 'day', week = wkOf(today()), openPhase = null, installer = null, warned = false;
function save() {
  if (Cloud.on) return Cloud.push();
  try { localStorage.setItem(KEY, JSON.stringify(S)); warned = false; }
  catch { if (!warned) toast('ذخیره نشد. حافظه‌ی مرورگر پره یا بسته‌ست؛ از منوی «بیشتر» پشتیبان بگیر.'); warned = true; }
}
const R = id => S.routes.find(r => r.id === id) || S.routes[0], B = id => S.blocks.find(b => b.id === id), P = id => S.projects.find(p => p.id === id);
const active = () => S.routes.filter(r => r.mode !== 'later' && r.share > 0);
const col = id => `--c:var(--r${R(id).c});--t:var(--t${R(id).c})`;
const onDay = d => S.blocks.filter(b => b.d === d).sort((a, b) => a.s - b.s);
const spent = b => b.log + (S.run?.id === b.id ? (Date.now() - S.run.since) / 6e4 : 0);
const worked = b => b.done ? (b.full ? b.m : b.log) : spent(b);
const inWeek = w => S.blocks.filter(b => b.d >= w && b.d <= add(w, 6));
const allSteps = () => PATH.phases.flatMap(p => p.steps);
const pct = p => Math.round(p.steps.filter(s => S.steps[s.id]).length / p.steps.length * 100);
const total = () => Math.round(allSteps().filter(s => S.steps[s.id]).length / allSteps().length * 100);
const curPhase = () => PATH.phases.find(p => pct(p) < 100) || PATH.phases.at(-1);
const curStep = () => curPhase().steps.find(s => !S.steps[s.id]);
const asleep = p => p.status === 'doing' && diff(p.touched, today()) >= SLEEP_DAYS;

/* ---------- scheduling ---------- */
/* What a block of this route is about: the open step of the path, or the open tasks of its projects in turn. */
function topics(route) {
  const r = R(route), t = [];
  if (route === 'learn' && curStep()) return [curStep().t];
  for (const st of ['doing', 'next']) {
    for (const p of S.projects.filter(p => p.route === route && p.status === st)) {
      const open = p.tasks.filter(x => !x.done);
      t.push(...(open.length ? open.map(x => `${p.title}: ${x.t}`) : [p.title]));
    }
    if (t.length) break;
  }
  if (r.mode === 'watch') return [t.length ? `نظارت و تأیید: ${t[0].split(':')[0]}` : `نظارت: ${r.name}`];
  return t.length ? t : [r.name];
}
function retitle() {
  const n = {}, cache = {}, t0 = today();
  for (const b of S.blocks.filter(b => b.auto && !b.done && b.d >= t0 && S.run?.id !== b.id).sort((a, b) => a.d.localeCompare(b.d) || a.s - b.s)) {
    const list = cache[b.route] ||= topics(b.route); n[b.route] = (n[b.route] ?? -1) + 1; b.title = list[n[b.route] % list.length];
  }
}
const clash = (d, s, m, id) => S.blocks.find(b => b.id !== id && b.d === d && s < b.s + b.m && b.s < s + m);
/* Fills a week from the shares. Done, running, hand-made and hand-moved blocks are never touched. */
function arrange(w) {
  const now = today(), t0 = now > PATH.start ? now : PATH.start, last = add(w, 6); if (last < t0) return;
  S.blocks = S.blocks.filter(b => !(b.auto && !b.done && !spent(b) && b.d >= w && b.d <= last && b.d >= now));
  const acts = active(), sum = acts.reduce((a, r) => a + r.share, 0); S.filled[w] = 1;
  if (!sum) return;
  const days = S.days.map((c, i) => ({ d: add(w, i), h: c.h * 60, s: toMin(c.s) }));
  const open = days.map(x => {
    if (x.d < t0 || !x.h) return { ...x, left: 0 };
    const kept = onDay(x.d), from = x.d === now ? Math.max(x.s, Math.ceil(nowMin() / 15) * 15) : x.s;
    const late = x.d === now ? Math.max(0, from - x.s) : 0;
    return { ...x, from, kept, left: Math.max(0, x.h - late - kept.reduce((a, b) => a + b.m, 0)) };
  });
  const keptMin = id => inWeek(w).filter(b => b.route === id).reduce((a, b) => a + (b.d < t0 ? worked(b) : b.m), 0);
  const pastMin = inWeek(w).filter(b => b.d < t0).reduce((a, b) => a + worked(b), 0);
  const cap = pastMin + open.reduce((a, x) => a + x.left + (x.kept || []).reduce((q, b) => q + b.m, 0), 0);
  /* supervision is a fixed half hour per working day; the other shares split what is left */
  const watches = acts.filter(r => r.mode === 'watch'), mine = acts.filter(r => r.mode === 'me'), mySum = mine.reduce((a, r) => a + r.share, 0) || 1;
  const capMine = Math.max(0, cap - watches.length * WATCH * open.filter(x => x.left >= WATCH).length);
  const need = {}; for (const r of mine) need[r.id] = Math.max(0, capMine * r.share / mySum - keptMin(r.id));
  const goal = { ...need };
  for (const x of open) {
    let cur = x.from, left = Math.floor(x.left / 15) * 15; const used = new Set();
    const put = (r, m) => {
      for (const k of x.kept) if (cur < k.s + k.m && k.s < cur + m) cur = k.s + k.m;
      if (cur + m > 1440) return false;
      S.blocks.push({ id: uid(), d: x.d, s: cur, m, route: r.id, title: '', auto: true, done: false, log: 0, full: false });
      need[r.id] -= m; left -= m; cur += m + (m >= 60 ? 15 : 0); return true;
    };
    const watch = watches.filter(r => !(x.kept || []).some(b => b.route === r.id)), hold = watch.length * WATCH;
    /* deep work first while fresh, supervision closes the day */
    while (left - hold >= 30) {
      const c = mine.filter(r => need[r.id] >= 15).sort((a, b) => used.has(a.id) - used.has(b.id) || need[b.id] / goal[b.id] - need[a.id] / goal[a.id])[0];
      if (!c) break;
      const room = left - hold; let m = Math.min(120, room, Math.max(30, Math.round(need[c.id] / 15) * 15));
      if (room - m < 30) m = Math.min(room, 150);
      if (!put(c, m)) break; used.add(c.id);
    }
    for (const r of watch) if (left >= 15) put(r, Math.min(left, WATCH));
  }
  retitle();
}
/* The current week and the next one are always laid out, once the path has started. */
function ensure() {
  const w = wkOf(today()), first = wkOf(PATH.start);
  for (const x of [w, add(w, 7)]) if (x >= first && !S.filled[x]) arrange(x);
  if (w < first && !S.filled[first]) arrange(first);
}

/* ---------- timer ---------- */
function stopRun() { if (!S.run) return; const b = B(S.run.id); if (b) b.log = Math.min(1440, spent(b)); S.run = null; }
/* A timer left on overnight must not count as work. */
function capRun() {
  const b = S.run && B(S.run.id); if (!b) { S.run = null; return; }
  if (spent(b) > b.m + 60) { b.log = Math.max(b.log, b.m); S.run = null; save(); toast('تایمر باز مونده بود. فقط به اندازه‌ی برنامه حسابش کردم.'); }
}
function chime() {
  try { const a = new AudioContext(); [660, 880].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; o.connect(g).connect(a.destination); const t = a.currentTime + i * .25; g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .5); o.start(t); o.stop(t + .5); }); } catch { }
}
const clock = b => { const s = Math.max(0, Math.floor(spent(b) * 60)); return fa(`${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`); };
let rang = null, pick = null;
function tick() {
  const b = S.run && B(S.run.id), el = $('#clock'); document.title = b ? `${clock(b)} | همو استودیو` : 'همو استودیو';
  if (!b) return; if (el) el.textContent = clock(b);
  const on = Math.round(Math.min(1, spent(b) / b.m) * 48); if (view === 'day') document.querySelectorAll('.dial rect').forEach((x, i) => x.classList.toggle('on', i < on));
  if (spent(b) >= b.m && rang !== b.id && spent(b) < b.m + 1) { rang = b.id; chime(); toast('وقت این کار تموم شد.'); }
  if (spent(b) > b.m + 60) { capRun(); render(); }
}

/* ---------- views ---------- */
const VIEWS = { day: ['امروز', 'day'], week: ['هفته', 'week'], work: ['هدف‌ها', 'path'], ideas: ['ایده‌ها', 'idea'], log: ['نتیجه‌ها', 'ok'], chat: ['دستیار', 'chat'] };
const sheet = (title, body, kind = '') => `<section class="sheet ${kind}"><h2>${title}</h2>${body}</section>`;
const tag = id => `<span class="tag" style="${col(id)}">${esc(R(id).name)}</span>`;
const pal = (list, cls = '') => { const s = list.reduce((a, x) => a + x[1], 0); return s ? `<div class="pal ${cls}">${list.filter(x => x[1] > 0).map(([id, v]) => `<div style="${col(id)};flex:${v}">${cls ? '' : fa(Math.round(v / s * 100)) + '٪'}</div>`).join('')}</div>` : ''; };
/* The dial is the timer: big digits for the time worked, and a ring that fills up to the planned length. */
function dial(b) {
  const N = 48, C = 190, f = b ? Math.min(1, spent(b) / b.m) : 0, on = b && S.run?.id === b.id, pt = (g, r) => { const t = (g - 90) * Math.PI / 180; return [C + r * Math.cos(t), C + r * Math.sin(t)].map(x => +x.toFixed(1)); };
  const led = i => { const g = 360 * i / N, [x, y] = pt(g, 174); return `<rect class="${i < Math.round(f * N) ? 'on' : ''}" x="${x - 4}" y="${y - 9}" width="8" height="18" rx="4" transform="rotate(${g} ${x} ${y})"/>`; };
  return `<div class="dial ${on ? 'run' : ''}" ${b ? `style="${col(b.route)}"` : ''}><svg viewBox="0 0 380 380" role="img" aria-label="تایمر"><defs><linearGradient id="kf" x1="0" y1="0" x2=".4" y2="1"><stop offset="0" stop-color="#23276a"/><stop offset="1" stop-color="#343a86"/></linearGradient></defs>
    ${Array.from({ length: N }, (_, i) => led(i)).join('')}<circle class="face" cx="190" cy="190" r="146" fill="url(#kf)"/>
    <text class="st" x="190" y="130">${on ? 'تایمر روشنه' : b && spent(b) > 0 ? 'تایمر متوقفه' : 'تایمر خاموشه'}</text><text class="hm" id="clock" x="190" y="210">${b ? clock(b) : fa('00:00:00')}</text><text class="dt" x="190" y="254">${b ? `از ${dur(b.m)}` : 'یه ساعت کار'}</text></svg></div>`;
}
/* One bar per route: hours done out of the hours planned for this week. */
function shares(w) {
  const bs = inWeek(w), plan = S.days.reduce((a, x) => a + x.h, 0) * 60;
  return `<ul class="shares">${active().map(r => { const l = bs.filter(b => b.route === r.id), did = l.reduce((a, b) => a + worked(b), 0), all = l.reduce((a, b) => a + (b.done ? worked(b) : b.m), 0) || plan * r.share / 100; return `<li style="${col(r.id)}"><b title="${esc(r.name)}">${esc(r.name.replace(/\s*\(.*\)/, ''))}، ${fa(r.share)}٪</b><small>${hrs(did)} از ${hrs(all)} ساعت</small><span class="bar2"><i style="width:${Math.min(100, did / all * 100)}%"></i></span></li>`; }).join('')}</ul><button type="button" class="btn" data-a="time">تغییر سهم‌ها و ساعت‌ها</button>`;
}
const waiting = () => S.ideas.filter(x => x.s === 'wait').reverse(), results = () => [...S.results].sort((a, b) => b.at.localeCompare(a.at));
const ago = d => { const n = diff(d, today()); return n < 1 ? 'امروز' : n < 2 ? 'دیروز' : n < 60 ? `${fa(n)} روز پیش` : jd(d); };
function mixHint() {
  const p = curPhase(), now = Object.fromEntries(active().map(r => [r.id, r.share])), ids = Object.keys(p.mix);
  if (ids.some(i => !S.routes.some(r => r.id === i))) return '';
  if (ids.length === Object.keys(now).length && ids.every(i => now[i] === p.mix[i])) return '';
  return `<div class="proof"><p><b>سهم‌بندی پیشنهادی این مرحله</b></p><p class="muted">${ids.map(i => `${fa(p.mix[i])}٪ ${esc(R(i).name)}`).join('، ')}</p><button type="button" class="btn" data-a="mix">همین رو بچین</button></div>`;
}
const rowB = (b, late) => `<li><input type="checkbox" class="chk" data-c="done" data-id="${esc(b.id)}" ${b.done ? 'checked' : ''} aria-label="تموم شد: ${esc(b.title)}">
  <div class="t ${b.done ? 'ok' : ''}"><b>${esc(b.title)}</b><span class="muted">${late ? `${DAYS[dow(b.d)]} ${jd(b.d)}، ` : ''}${fhm(b.s)} تا ${fhm(b.s + b.m)}</span> ${tag(b.route)}</div>
  <button type="button" class="ib" data-a="edit" data-id="${esc(b.id)}" aria-label="ویرایش" title="ویرایش">${ic('edit')}</button></li>`;
const PAGE = {
  day() {
    const d = today(), w = wkOf(d), bs = onDay(d), run = S.run && B(S.run.id), open = bs.filter(b => !b.done), nx = run || open.find(b => b.id === pick) || open.find(b => b.s + b.m > nowMin()) || open[0];
    const late = S.blocks.filter(b => !b.done && b.d < d && b.d >= add(d, -7) && b.id !== S.run?.id), before = d < PATH.start && !bs.length;
    const btn = (a, c, i, t, x = '') => `<button type="button" class="btn ${c}" data-a="${a}" ${x}>${i ? ic(i) : ''}${t}</button>`, id = nx && `data-id="${esc(nx.id)}"`;
    const after = nx && open.length > 1 ? open[(open.indexOf(nx) + 1) % open.length] : null, other = after && after !== nx, soonP = diff(d, PATH.start) === 1 ? 'فردا' : DAYS[dow(PATH.start)];
    const title = nx ? nx.title : before ? `شروع مسیر، ${soonP}` : bs.length ? 'کار امروز تموم شد' : 'امروز کاری نداری';
    const soon = nx ? '' : S.blocks.filter(b => b.d > d && !b.done).map(b => b.d).sort()[0], first = soon && onDay(soon).find(b => !b.done), rs = results()[0];
    const then = other ? `${esc(after.title)}، ساعت ${fhm(after.s)}` : first ? `${esc(first.title)}، ${diff(d, soon) === 1 ? 'فردا' : DAYS[dow(soon)]}` : 'چیزی نمونده';
    const ask = dow(d) >= 5 && !S.built[w] && inWeek(w).some(b => b.done), ideas = waiting(), size = title.length > 34 ? 'l3' : title.length > 22 ? 'l2' : '';
    const side = ask ? '<button type="button" class="late-b" data-a="go" data-v="week">این هفته چی ساختی؟</button>' : late.length ? `<button type="button" class="late-b" data-a="late">${fa(late.length)} کار جا مونده</button>` : `<span>${DAYS[dow(d)]} ${jd(d)}</span>`;
    const timer = run ? btn('pause', 'pri', 'stop', 'توقف') : nx ? btn('start', 'pri', 'play', spent(nx) > 0 ? 'ادامه بده' : 'شروع', id) : btn('free', 'pri', 'play', 'شروع');
    return `<div class="cockpit">
      <div class="c-now"><section class="lcd" aria-label="کار الان"><header><span>${nx ? 'کار الان' : 'برنامه‌ی امروز'}</span>${side}</header>
        <h2 class="${size}">${nx ? `<button type="button" data-a="edit" ${id} title="ویرایش">${esc(title)}</button>` : esc(title)}</h2>
        <p class="when">${nx ? `وقتش: ${fhm(nx.s)} تا ${fhm(nx.s + nx.m)}` : before ? 'اگه زودتر می‌خوای شروع کنی، تایمر رو بزن' : 'برای کار اضافه هم می‌تونی تایمر رو بزنی'}</p>
        <dl><dt>امروز</dt><dd>${bs.length ? `${fa(bs.filter(b => b.done).length)} از ${fa(bs.length)} کار تموم شده` : 'کاری چیده نشده'}</dd><dt>بعدش</dt><dd>${then}</dd><dt>آخرین نتیجه</dt><dd>${rs ? esc(rs.t) : 'هنوز هیچی'}</dd></dl></section>
        <div class="keys">${nx ? btn('finish', '', 'ok', 'این کار تموم شد', id) + (other ? btn('next', '', '', 'برو کار بعدی', `data-id="${esc(after.id)}"`) : btn('new', '', 'plus', 'کار جدید', `data-d="${d}"`)) : btn('new', '', 'plus', 'کار جدید', `data-d="${d}"`) + btn('goweek', '', '', before ? 'دیدن هفته‌ی اول' : 'دیدن هفته', `data-w="${before ? wkOf(PATH.start) : w}"`)}</div></div>
      <section class="c-dial" aria-label="تایمر">${dial(nx)}<div class="keys">${timer}<button type="button" class="btn" data-a="zero" ${nx ? id : ''} ${nx && spent(nx) > 0 ? '' : 'disabled'}>${ic('undo')}صفر کن</button></div></section>
      <section class="well c-week"><h2>وقت این هفته</h2><p class="hint">هر چی کار کنی، نوار مسیرش پر می‌شه.</p>${shares(w)}${mixHint()}</section>
      <section class="well c-focus"><h2>هدف‌های در حال کار<button type="button" class="lnk" data-a="go" data-v="work">دیدن همه</button></h2><p class="hint">هر خونه یه قدمه. قدمی که تیک بخوره، خونه‌ش رنگی می‌شه.</p>${goalsNow()}</section>
      <section class="well c-ideas"><h2>ایده‌های کنار گذاشته<button type="button" class="lnk" data-a="go" data-v="ideas">${ideas.length > 8 ? `دیدن هر ${fa(ideas.length)} ایده` : 'دیدن همه'}</button></h2><p class="hint">این‌ها منتظرن تا سر کارت بمونی. روی هر کدوم بزنی، می‌تونی هدفش کنی.</p><ul class="pads">${Array.from({ length: 8 }, (_, i) => ideas[i] ? `<li><button type="button" data-a="togoal" data-id="${esc(ideas[i].id)}" title="${esc(ideas[i].t)}"><span>${esc(ideas[i].t)}</span></button></li>` : '<li class="off"></li>').join('')}</ul></section>
    </div>`;
  },
  ideas() {
    const row = (x, acts) => `<li><div class="t"><b>${esc(x.t)}</b><span class="muted">${ago(x.at)}</span></div>${acts}</li>`, was = S.ideas.filter(x => x.s !== 'wait').reverse();
    return `<div class="day"><div><h2>ایده‌ها</h2><p>ایده رو همون بالا بنویس و برگرد سر کارت. جمعه‌ها مرورشون کن؛ اگه بعد چند روز هنوز خوب بود، بشه هدف.</p></div></div>
    ${Workers.show('ideas')}${sheet(`${fa(waiting().length)} ایده منتظره`, waiting().length ? `<ul class="cards">${waiting().map(x => `<li><b>${esc(x.t)}</b><span>${ago(x.at)}</span><div>${Workers.picking() ? `<button type="button" class="btn" data-a="wpick" data-id="${esc(x.id)}" aria-pressed="${Workers.st.pick.includes(x.id)}">${Workers.st.pick.includes(x.id) ? 'انتخاب شد' : 'انتخاب'}</button>` : `<button type="button" class="btn" data-a="togoal" data-id="${esc(x.id)}">بشه هدف</button><button type="button" class="btn quiet" data-a="idrop" data-id="${esc(x.id)}">ولش کن</button>`}</div></li>`).join('')}</ul>` : '<p class="empty">چیزی منتظر نیست. ذهنت خالیه.</p>')}
    ${was.length ? sheet('تکلیفشون روشن شده', `<ul class="list">${was.map(x => row(x, `<span class="st">${x.s === 'goal' ? 'شد هدف' : 'ول شد'}</span>${x.s === 'drop' ? `<button type="button" class="btn quiet" data-a="iback" data-id="${esc(x.id)}">برگردون</button>` : ''}`)).join('')}</ul>`) : ''}`;
  },
  log() {
    const done = S.projects.flatMap(p => p.tasks.filter(t => t.done && t.at).map(t => ({ at: t.at, t: t.t, p: p.title }))).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 60), rs = results(), bw = Object.entries(S.built).sort((a, b) => b[0].localeCompare(a[0]));
    return `<div class="day"><div><h2>نتیجه‌ها</h2><p>چی تموم شده و ازش به چی رسیدی.</p></div><button type="button" class="btn pri" data-a="res">${ic('plus')}نتیجه‌ی جدید</button></div>
    ${Workers.show('log')}<div class="cols"><div>${sheet('به چی رسیدم', rs.length ? `<ul class="list">${rs.map(x => `<li><button type="button" class="t" data-a="res" data-id="${esc(x.id)}"><b>${esc(x.t)}</b><span class="concl">${x.r ? esc(x.r) : 'نتیجه‌ش رو بنویس'}</span><span class="muted">${jy(x.at)}</span></button></li>`).join('')}</ul>` : '<p class="empty">هنوز چیزی تموم نشده. اولین هدف یا قدم مسیر که تموم بشه، ازت می‌پرسم به چی رسیدی.</p>')}</div>
    <div>${sheet('ساخته‌ی هر هفته', bw.length ? `<ul class="plain">${bw.map(([k, v]) => `<li>${esc(v)}<span class="muted">هفته‌ی ${jd(k)}</span></li>`).join('')}</ul>` : '<p class="empty">آخر هر هفته توی صفحه‌ی امروز ازت می‌پرسم چی ساختی.</p>')}${sheet('قدم‌های تموم‌شده', done.length ? `<ul class="plain">${done.map(x => `<li>${esc(x.t)}<span class="muted">${esc(x.p)}، ${jd(x.at)}</span></li>`).join('')}</ul>` : '<p class="empty">هنوز قدمی تیک نخورده.</p>')}</div></div>`;
  },
  week() {
    const ds7 = DAYS.map((_, i) => add(week, i)), bs = inWeek(week), t = today(), end = add(week, 6), past = end < t;
    const st = S.days.filter(x => x.h).map(x => toMin(x.s)), a = Math.floor(Math.min(...bs.map(b => b.s), ...st, 1200) / 60) * 60, z = Math.min(1440, Math.max(a + 300, Math.ceil(Math.max(...bs.map(b => b.s + b.m), 0) / 60) * 60));
    const k = Math.max(.85, Math.min(1.35, 560 / (z - a))), hs = []; for (let m = a; m < z; m += 60) hs.push(m);
    const plan = bs.reduce((x, b) => x + b.m, 0), did = bs.reduce((x, b) => x + worked(b), 0);
    return `<div class="bar"><div class="wknav"><button type="button" class="ib" data-a="wk" data-n="-7" aria-label="هفته‌ی قبل" title="هفته‌ی قبل">${ic('prev')}</button><h2>${jd(week)} تا ${jd(end)}</h2><button type="button" class="ib" data-a="wk" data-n="7" aria-label="هفته‌ی بعد" title="هفته‌ی بعد">${ic('next')}</button></div>
      ${week !== wkOf(t) ? '<button type="button" class="btn" data-a="wk" data-n="0">این هفته</button>' : ''}<span class="sp"></span><span class="wide">${hrs(plan)} ساعت برنامه، ${hrs(did)} ساعت انجام‌شده</span>
      <button type="button" class="btn" data-a="time">${ic('time')}تنظیم وقت</button>${past ? '' : `<button type="button" class="btn" data-a="arrange" data-w="${week}">${ic('magic')}از نو بچین</button>`}</div>
    <p class="hint">هر کادر رنگی یه کاره و رنگش مسیرشه. بکشش تا جاش عوض بشه، روش بزن تا ویرایشش کنی.</p>${week === wkOf(t) ? Workers.show('week') : ''}<div class="wk" style="--H:${(z - a) * k}px;--hr:${60 * k}px"><div class="hd corner"></div>
      ${ds7.map((d, i) => `<div class="hd ${d === t ? 'now' : ''}" style="grid-column:${i + 2};grid-row:1"><div><b>${DAYS[i]}</b><small>${jd(d)}</small></div><button type="button" class="ib addday" data-a="new" data-d="${d}" aria-label="کار جدید برای ${DAYS[i]}">${ic('plus')}</button></div>
        <div class="col" style="grid-column:${i + 2};grid-row:2" data-day="${d}" data-from="${a}" data-k="${k}">${onDay(d).map(b => `<button type="button" class="blk ${b.done ? 'ok' : ''} ${b.m < 60 ? 'tiny' : ''}" style="${col(b.route)};top:${(b.s - a) * k}px;height:${b.m * k - 2}px" data-b="${esc(b.id)}" title="${esc(b.title)}"><small>${fhm(b.s)}${b.m > 45 ? ` تا ${fhm(b.s + b.m)}` : ''}</small><b>${esc(b.title)}</b></button>`).join('') || (S.days[i].h ? '' : '<p class="off">استراحت</p>')}</div>`).join('')}
      <div class="hrs" style="grid-column:1;grid-row:2">${hs.map(m => `<span style="top:${(m - a) * k}px">${fhm(m)}</span>`).join('')}</div></div>${week <= wkOf(t) ? builtCard(week) : ''}`;
  },
  chat: () => Chat.page(),
  path() {
    const cur = curPhase(), p = PATH.phases.find(x => x.id === openPhase) || cur, i = PATH.phases.indexOf(p), over = p === cur && pct(p) < 100 && p.to < today();
    return `<div class="day"><div><button type="button" class="lnk" data-a="go" data-v="work">برگشت به هدف‌ها</button><h2>${fa(total())}٪ از مسیر یک‌ساله</h2><p>${fa(allSteps().filter(s => S.steps[s.id]).length)} از ${fa(allSteps().length)} قدم. تاریخ‌ها دیرترین زمانن؛ چهار تیک که خورد، مرحله‌ی بعد بازه.</p></div></div>
    <div class="rail" style="--n:${PATH.phases.length}">${PATH.phases.map((x, n) => `<button type="button" data-a="phase" data-id="${x.id}" aria-pressed="${x === p}"><b>${fa(n + 1)}. ${esc(x.title)}</b><small>تا ${jd(x.to)}، ${fa(pct(x))}٪</small><div class="meter"><i style="width:${pct(x)}%"></i></div></button>`).join('')}</div>
    <div class="cols"><div>${sheet(`مرحله‌ی ${fa(i + 1)}: ${esc(p.title)}`, `<ul class="list">${p.steps.map(s => `<li><input type="checkbox" class="chk" data-c="step" data-id="${s.id}" id="st-${s.id}" ${S.steps[s.id] ? 'checked' : ''}><label class="t ${S.steps[s.id] ? 'ok' : ''}" for="st-${s.id}"><b>${esc(s.t)}</b>${S.steps[s.id] ? `<span class="muted">${jy(S.steps[s.id])}</span>` : ''}</label></li>`).join('')}</ul><p class="muted">تماشای ویدیو تیک نداره. فقط چیزی که ساختی یا تمرینی که تموم کردی.</p>`)}</div>
    <div>${sheet('مشخصات', `<p><b>${jy(p.from)} تا ${jy(p.to)}</b></p>${over ? `<p class="err">${fa(diff(p.to, today()))} روز از آخرین مهلت گذشته.</p>` : p === cur && p.from <= today() ? `<p class="muted">${fa(diff(today(), p.to))} روز تا آخرین مهلت مونده.</p>` : ''}
      <div class="proof"><p><b>مدرک تموم شدنش</b></p><p>${esc(p.proof)}</p></div><div class="proof"><p><b>منبع اصلی</b></p>${p.links.map(([t, u]) => `<p><a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a></p>`).join('')}</div>${p === cur ? mixHint() : ''}`)}</div></div>`;
  },
  work() {
    const order = { doing: 0, next: 1, idea: 2, done: 3 };
    return `<div class="day"><div><h2>هدف‌ها</h2><p>هر هدف یه خط پایان داره. قدم‌های بازش خودشون می‌رن توی برنامه‌ی هفته.</p></div><button type="button" class="btn pri" data-a="proj">${ic('plus')}هدف جدید</button></div>${Workers.show('work')}
    ${S.routes.map(r => {
      const ps = S.projects.filter(p => p.route === r.id).sort((a, b) => order[a.status] - order[b.status]);
      return `<section class="grp" style="${col(r.id)}"><header><h3>${esc(r.name)}</h3><span class="muted">${tagMode(r)}</span><button type="button" class="ib" data-a="proj" data-r="${esc(r.id)}" aria-label="هدف جدید برای ${esc(r.name)}" title="هدف جدید">${ic('plus')}</button></header>
      ${ps.length || r.id === 'learn' ? `<div class="goals">${r.id === 'learn' ? pathGoal() : ''}${ps.map(goalCard).join('')}</div>` : '<p class="empty">هنوز هدفی نداره.</p>'}</section>`;
    }).join('')}`;
  }
};
const ring = (v, c = '') => `<span class="ring ${c}" style="--v:${v}" role="img" aria-label="${fa(v)} درصد"><b>${fa(v)}</b></span>`;
const goalPct = p => p.status === 'done' ? 100 : p.tasks.length ? Math.round(p.tasks.filter(t => t.done).length / p.tasks.length * 100) : 0;
const dueText = p => { if (!p.due) return 'بدون ددلاین'; const n = diff(today(), p.due); return p.status === 'done' ? `ددلاین ${jd(p.due)}` : n < 0 ? `${fa(-n)} روز از ددلاین گذشته` : n ? `${fa(n)} روز مونده، تا ${jd(p.due)}` : 'ددلاینش امروزه'; };
const dueCls = p => p.status !== 'done' && p.due && diff(today(), p.due) < 0 ? 'late-t' : '';
const segs = (on, n) => `<span class="segs" role="img" aria-label="${fa(on)} از ${fa(n)} قدم">${Array.from({ length: Math.min(n, 20) || 6 }, (_, i) => `<i class="${on && i < Math.max(1, Math.round(on * Math.min(n, 20) / n)) ? 'on' : ''}"></i>`).join('')}</span>`;
/* A goal is a small module: a dark title plate, what it is for, then its steps in a separate tray. */
const pathGoal = () => {
  const n = allSteps().length, k = allSteps().filter(s => S.steps[s.id]).length, c = curStep(), ph = curPhase(), last = PATH.phases.at(-1).to;
  return `<article class="goal full"><div><header class="h"><div><button type="button" class="ttl" data-a="go" data-v="path">مسیر یک‌ساله</button><span class="pc">${fa(total())}٪</span></div>${segs(k, n)}</header>
    <p class="note">مرحله‌ی ${fa(PATH.phases.indexOf(ph) + 1)}: ${esc(ph.title)}</p><p class="due">${fa(Math.max(0, diff(today(), last)))} روز مونده، تا ${jd(last)}</p><button type="button" class="btn" data-a="go" data-v="path">کل مسیر</button></div>
    <div class="tray"><h4>قدم‌های این مرحله<span>${fa(ph.steps.filter(s => S.steps[s.id]).length)} از ${fa(ph.steps.length)}</span></h4><ul>${ph.steps.map(s => `<li class="${S.steps[s.id] ? 'ok' : s === c ? 'cur' : ''}"><input type="checkbox" class="chk" data-c="step" data-id="${s.id}" id="pg-${s.id}" ${S.steps[s.id] ? 'checked' : ''}><label for="pg-${s.id}">${esc(s.t)}</label></li>`).join('')}</ul></div></article>`;
};
function goalCard(p) {
  const n = p.tasks.length, k = p.tasks.filter(t => t.done).length, live = p.status === 'doing' || p.status === 'next', cur = p.tasks.find(t => !t.done);
  return `<article class="goal ${live ? '' : 'calm'}"><header class="h"><div><button type="button" class="ttl" data-a="proj" data-id="${esc(p.id)}" title="ویرایش هدف">${esc(p.title)}</button><span class="st ${p.status}">${ST[p.status]}</span></div>${live ? segs(k, n) : ''}</header>
    ${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}${live ? `<p class="due"><span class="${dueCls(p)}">${dueText(p)}</span>${asleep(p) ? `، ${fa(diff(p.touched, today()))} روزه دست نخورده` : ''}</p>
    <div class="tray"><h4>قدم‌ها<span>${n ? `${fa(k)} از ${fa(n)}` : 'هنوز هیچی'}</span></h4><ul>${p.tasks.map(t => `<li class="${t.done ? 'ok' : t === cur ? 'cur' : ''}"><input type="checkbox" class="chk" data-c="task" data-p="${esc(p.id)}" data-id="${esc(t.id)}" id="tk-${esc(t.id)}" ${t.done ? 'checked' : ''}><label for="tk-${esc(t.id)}">${esc(t.t)}</label></li>`).join('')}</ul>
    ${n && k === n ? `<button type="button" class="btn pri full" data-a="gdone" data-id="${esc(p.id)}">${ic('ok')}این هدف تموم شد</button>` : ''}<form class="quick" data-f="task" data-p="${esc(p.id)}"><input name="t" aria-label="قدم جدید برای ${esc(p.title)}" placeholder="قدم بعدی چیه؟" maxlength="300" autocomplete="off"><button class="ib" aria-label="اضافه کن" title="اضافه کن">${ic('plus')}</button></form></div>` : ''}</article>`;
}
/* three channels on the first page: the path and the first two goals in progress, one light per step */
function goalsNow() {
  const l = S.projects.filter(p => p.status === 'doing').sort((a, b) => (R(b.route).mode === 'me') - (R(a.route).mode === 'me') || (b.tasks.length > 0) - (a.tasks.length > 0) || (a.due || '9').localeCompare(b.due || '9')).slice(0, 2);
  const row = (c, attr, t, on, n, next, cls = '') => `<li style="--c:${c}"><button type="button" ${attr} title="${esc(t)}"><b>${esc(t)}</b><span class="segs" role="img" aria-label="${fa(on)} از ${fa(n)} قدم">${Array.from({ length: Math.min(n, 12) || 6 }, (_, i) => `<i class="${on && i < Math.max(1, Math.round(on * Math.min(n, 12) / n)) ? 'on' : ''}"></i>`).join('')}</span><span class="nx ${cls}">${next}</span></button></li>`;
  return `<ul class="chans">${row('var(--r1)', 'data-a="go" data-v="path"', 'مسیر یک‌ساله', allSteps().filter(s => S.steps[s.id]).length, allSteps().length, `قدم بعدی: ${esc(curStep()?.t || 'تموم شد')}`)}${l.map((p, i) => { const o = p.tasks.find(t => !t.done); return row(`var(--r${i + 2})`, `data-a="proj" data-id="${esc(p.id)}"`, p.title, p.tasks.filter(t => t.done).length, p.tasks.length, o ? `قدم بعدی: ${esc(o.t)}` : p.tasks.length ? 'قدم‌هاش تموم شد' : 'هنوز قدمی نداره', dueCls(p)); }).join('')}</ul>`;
}
const builtCard = w => sheet('این هفته چی ساختی؟', `<form class="quick" data-f="built" data-w="${w}"><input name="t" value="${esc(S.built[w] || '')}" maxlength="1000" aria-label="چیزی که این هفته ساختی" placeholder="یه چیز که بشه نشونش داد، نه ساعت" autocomplete="off"><button class="btn pri">ثبت کن</button></form>${S.built[w] ? '' : '<p class="muted">ساعت به‌تنهایی مدرک نیست. آخر هر هفته یه چیز ساخته‌شده این‌جا بنویس.</p>'}`, S.built[w] ? '' : 'ask');
const tagMode = r => r.mode === 'later' ? 'فعلاً پارک شده' : r.mode === 'watch' ? `نظارت، روزی نیم ساعت${r.who ? `، با اجرای ${esc(r.who)}` : ''}` : `${fa(r.share)}٪ وقت هفته`;
function render() {
  $('#nav').innerHTML = Object.entries(VIEWS).filter(([k]) => k !== 'chat' || Cloud.ask || !Cloud.on).map(([k, [t, i]]) => `<button type="button" data-a="go" data-v="${k}" ${k === (view === 'path' ? 'work' : view) ? 'aria-current="page"' : ''}>${ic(i)}${t}${Workers.count(k) ? `<em aria-label="${fa(Workers.count(k))} پیشنهاد">${fa(Workers.count(k))}</em>` : ''}</button>`).join('');
  $('#tools').innerHTML = `${installer || Cloud.install ? `<button type="button" class="btn" data-a="install">${ic('down')}نصب</button>` : ''}<button type="button" class="btn" data-a="help">راهنما</button><button type="button" class="btn" data-a="more">بیشتر</button>`;
  const typed = $('#say')?.value; $('#main').className = `v-${view}`; $('#main').innerHTML = PAGE[view](); if (typed && $('#say')) $('#say').value = typed; tick();
}
const commit = () => { const made = journal(); retitle(); save(); render(); if (made && !dlg.open) resForm(made, true); };

/* ---------- dialogs ---------- */
const dlg = $('#dlg');
function open(html) { dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; }
const close = () => dlg.close();
let undoS = null, tt;
function toast(msg, undo) { undoS = undo || null; const t = $('#toast'); t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button" data-a="undo">برگردون</button>' : ''}`; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), undo ? 7000 : 4000); }
const snap = () => JSON.stringify(S);
const times = (cur, st) => [...new Set([...Array.from({ length: 1440 / st }, (_, i) => i * st), toMin(cur)])].sort((a, b) => a - b).map(m => `<option value="${hm(m)}" ${hm(m) === cur ? 'selected' : ''}>${fhm(m)}</option>`).join('');
const opt = (v, t, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(t)}</option>`;
function blockForm(b, d) {
  const isNew = !b; b ||= { id: '', d, s: d === today() ? Math.min(1380, Math.ceil(nowMin() / 15) * 15) : toMin(S.days[dow(d)].s), m: 60, route: active()[0]?.id || S.routes[0].id, title: '' };
  if (isNew) for (const k of onDay(d)) if (clash(d, b.s, b.m)) b.s = Math.min(1380, k.s + k.m);
  const base = wkOf(b.d), dates = Array.from({ length: 14 }, (_, i) => add(base, i));
  open(`<form data-f="block" data-id="${esc(b.id)}"><h2 id="dlgT">${isNew ? 'کار جدید' : 'ویرایش کار'}</h2>
    <label class="f"><span>چه کاری؟</span><input name="title" value="${esc(b.title)}" maxlength="300" required autocomplete="off"></label>
    <label class="f"><span>کدوم مسیر؟</span><select name="route">${S.routes.map(r => opt(r.id, r.name, b.route)).join('')}</select></label>
    <div class="three"><label class="f"><span>روز</span><select name="d">${dates.map(x => opt(x, `${DAYS[dow(x)]} ${jd(x)}`, b.d)).join('')}</select></label>
    <label class="f"><span>شروع</span><select name="s">${times(hm(b.s), 15)}</select></label>
    <label class="f"><span>مدت</span><select name="m">${[...new Set([15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240, b.m])].sort((x, y) => x - y).map(m => `<option value="${m}" ${m === b.m ? 'selected' : ''}>${dur(m)}</option>`).join('')}</select></label></div>
    <p class="err" role="alert"></p><div class="foot">${isNew ? '' : `<button type="button" class="btn dan" data-a="del" data-id="${esc(b.id)}">حذف</button>`}<span class="sp"></span><button type="button" class="btn quiet" data-a="close">بی‌خیال</button><button class="btn pri">${isNew ? 'اضافه کن' : 'ذخیره کن'}</button></div></form>`);
}
/* Jalali deadline pickers: a month list and a day; a day past the month's end becomes its last day */
const JM = jf({ month: 'long', year: 'numeric' }), jk = d => JM.formatToParts(dt(d)).filter(p => p.type === 'month' || p.type === 'year').map(p => p.value).join(' ');
const jdn = d => +JDn.format(dt(d)).replace(/[۰-۹]/g, x => '۰۱۲۳۴۵۶۷۸۹'.indexOf(x));
function months(due) { const o = []; let d = due && due < today() ? due : today(); const end = add(today(), 540); while (d <= end) { const k = jk(d); if (o.at(-1)?.k !== k) o.push({ k, t: k }); d = add(d, 1); } return o; }
function dueFrom(k, day) { if (!k) return ''; let d = add(today(), -800), hit = ''; const end = add(today(), 580); while (d <= end) { if (jk(d) === k) { hit = d; if (jdn(d) === day) return d; } else if (hit) return hit; d = add(d, 1); } return hit; }
function projForm(id, r, idea) {
  const p = P(id) || { id: '', route: r || active().find(x => x.id !== 'learn')?.id || S.routes[0].id, title: idea?.t.slice(0, 300) || '', status: 'next', due: '', note: '', tasks: [] };
  open(`<form data-f="proj" data-id="${esc(p.id)}" data-idea="${esc(idea?.id || '')}"><h2 id="dlgT">${p.id ? 'ویرایش هدف' : 'هدف جدید'}</h2>
    <label class="f"><span>به چی می‌خوای برسی؟</span><input name="title" value="${esc(p.title)}" maxlength="300" required autocomplete="off"></label>
    <div class="two"><label class="f"><span>مسیر</span><select name="route">${S.routes.map(x => opt(x.id, x.name, p.route)).join('')}</select></label><label class="f"><span>وضعیت</span><select name="status">${Object.entries(ST).map(([k, t]) => opt(k, t, p.status)).join('')}</select></label></div>
    <label class="f"><span>توضیح کوتاه</span><input name="note" value="${esc(p.note)}" maxlength="2000" autocomplete="off"></label>
    <div class="two"><label class="f"><span>ددلاین، ماه</span><select name="dm">${opt('', 'بدون ددلاین', p.due ? '-' : '')}${months(p.due).map(m => opt(m.k, m.t, p.due && jk(p.due))).join('')}</select></label><label class="f"><span>روز</span><select name="dd">${Array.from({ length: 31 }, (_, i) => opt(String(i + 1), fa(i + 1), String(p.due ? jdn(p.due) : 30))).join('')}</select></label></div>
    <label class="f"><span>قدم‌ها، هر خط یکی</span><textarea name="tasks" rows="6">${esc(p.tasks.map(t => t.t).join('\n'))}</textarea></label>
    <p class="err" role="alert"></p><div class="foot">${p.id ? `<button type="button" class="btn dan" data-a="pdel" data-id="${esc(p.id)}">حذف</button>` : ''}<span class="sp"></span><button type="button" class="btn quiet" data-a="close">بی‌خیال</button><button class="btn pri">${p.id ? 'ذخیره کن' : 'اضافه کن'}</button></div></form>`);
}
let draft;
function timeForm(keep) {
  if (!keep) draft = { routes: structuredClone(S.routes), days: structuredClone(S.days) };
  open(`<form data-f="time"><h2 id="dlgT">تنظیم وقت</h2><h3>سهم هر مسیر</h3><p class="muted">مثل پالت رنگ: یکی ۶۰، یکی ۳۰، یکی ۱۰. جمع مسیرهای فعال باید ۱۰۰ بشه. نظارت همیشه روزی نیم ساعته و بقیه‌ی وقت بین مسیرهای خودت تقسیم می‌شه.</p><div id="tpal"></div>
    ${draft.routes.map((r, i) => `<div class="rrow"><input class="nm" data-r="${i}" data-k="name" value="${esc(r.name)}" aria-label="اسم مسیر" maxlength="80" required><select data-r="${i}" data-k="mode" aria-label="حالت ${esc(r.name)}">${Object.entries(MODE).map(([k, t]) => opt(k, t, r.mode)).join('')}</select>
      <input type="number" inputmode="numeric" min="0" max="100" step="5" data-r="${i}" data-k="share" value="${r.mode === 'later' ? 0 : r.share}" aria-label="درصد ${esc(r.name)}" ${r.mode === 'later' ? 'disabled' : ''}><button type="button" class="ib" data-a="rdel" data-i="${i}" aria-label="حذف ${esc(r.name)}" title="حذف مسیر">${ic('x')}</button>
      ${r.mode === 'watch' ? `<input class="who" data-r="${i}" data-k="who" value="${esc(r.who)}" placeholder="کی انجامش می‌ده؟" aria-label="مجری ${esc(r.name)}" maxlength="60">` : ''}</div>`).join('')}
    <div class="seg3"><button type="button" class="btn" data-a="radd">${ic('plus')}مسیر جدید</button><button type="button" class="btn" data-a="norm">جمع رو ۱۰۰ کن</button></div>
    <h3>ساعت کار هر روز</h3><p class="muted" id="tsum"></p><div class="seg3">${LEVELS.map(([v, t]) => `<button type="button" class="btn" data-a="preset" data-v="${v}">${fa(v)} ساعت، ${t}</button>`).join('')}</div>
    ${draft.days.map((d, i) => `<div class="drow"><b>${DAYS[i]}</b><select data-d="${i}" data-k="h" aria-label="چند ساعت ${DAYS[i]}">${Array.from({ length: 21 }, (_, n) => n / 2).concat(d.h > 10 ? d.h : []).map(h => `<option value="${h}" ${h === d.h ? 'selected' : ''}>${h ? `${fa(h)} ساعت` : 'استراحت'}</option>`).join('')}</select><select data-d="${i}" data-k="s" aria-label="شروع ${DAYS[i]}" ${d.h ? '' : 'disabled'}>${times(d.s, 30).replace(/>(?=[۰-۹])/g, '>از ')}</select></div>`).join('')}
    <p class="err" role="alert"></p><div class="foot"><span class="sp"></span><button type="button" class="btn quiet" data-a="close">بی‌خیال</button><button class="btn pri">ذخیره کن و هفته رو بچین</button></div></form>`);
  timeSum();
}
function timeSum() {
  const on = draft.routes.filter(r => r.mode !== 'later'), sum = on.reduce((a, r) => a + r.share, 0), h = draft.days.reduce((a, d) => a + d.h, 0);
  $('#tpal').innerHTML = `<div class="pal">${on.filter(r => r.share > 0).map(r => `<div style="--c:var(--r${r.c});--t:var(--t${r.c});flex:${r.share}">${fa(r.share)}٪</div>`).join('')}</div>`;
  $('#tsum').textContent = `جمعش می‌شه ${fa(h)} ساعت در هفته. کارها از ساعت شروع، با ۱۵ دقیقه استراحت بینشون چیده می‌شن.`;
  $('.err', dlg).textContent = sum !== 100 ? `جمع سهم‌ها الان ${fa(sum)}٪ شده.` : on.filter(r => r.share > 0).length > 3 ? 'بیشتر از سه مسیر فعال داری. یکیش رو بذار برای بعد.' : '';
  return sum;
}
function rebuild() { const w = wkOf(today()); for (const x of Object.keys(S.filled)) if (x >= w) arrange(x); ensure(); }
function moreMenu() {
  open(`<div class="in"><h2 id="dlgT">بیشتر</h2><div class="menu">
    <button type="button" class="btn" data-a="copy">${ic('copy')}کپی وضعیت برای کلود یا چت‌جی‌پی‌تی</button><button type="button" class="btn" data-a="export">${ic('down')}گرفتن فایل پشتیبان</button><button type="button" class="btn" data-a="import">${ic('up')}باز کردن فایل پشتیبان یا فایل شروع</button>${Cloud.ask ? `<button type="button" class="btn" data-a="brief">${ic('chat')}چیزهایی که دستیار از من می‌دونه</button>` : ''}</div>
    <p class="muted">${Cloud.on ? 'همه‌چیز توی حساب کلود خودت ذخیره می‌شه و روی گوشی و کامپیوتر یکیه. فقط خودت می‌بینیش.' : 'همه‌چیز فقط توی همین مرورگر ذخیره می‌شه و روی گوشی و کامپیوتر جداست. هر چند وقت یه بار پشتیبان بگیر. اگه داده‌ی مرورگر رو پاک کنی، این‌ها هم پاک می‌شن.'}</p>
    ${Cloud.on || matchMedia('(display-mode: standalone)').matches ? '' : '<p class="muted"><b>نصب:</b> توی کروم، دکمه‌ی «نصب» بالای صفحه رو بزن. اگه نبود، از منوی سه‌نقطه‌ی کروم گزینه‌ی نصب برنامه یا افزودن به صفحه‌ی اصلی رو بزن.</p>'}
    <div class="foot"><span class="sp"></span><button type="button" class="btn" data-a="close">بستن</button></div></div>`);
}
function helpBox() {
  const l = [['امروز', 'کاری که الان باید انجام بدی، تایمرش و خلاصه‌ی هفته.'], ['تایمر', '«شروع» وقت همین کار رو می‌شمره. «توقف» نگهش می‌داره و بعداً ادامه می‌دی. «صفر کن» وقت این کار رو پاک می‌کنه. «این کار تموم شد» وقتش رو ثبت می‌کنه و می‌ره سراغ بعدی.'], ['هفته', 'برنامه‌ی هفت روز. خودش چیده می‌شه و می‌تونی کارها رو جابه‌جا کنی.'], ['هدف‌ها', 'چیزهایی که باید تموم بشن، با قدم‌هاشون. مسیر یک‌ساله هم این‌جاست.'], ['ایده‌ها', 'هر فکر تازه‌ای می‌ره این‌جا تا وسط کارت نپره.'], ['نتیجه‌ها', 'کارهای تموم‌شده و اینکه جواب دادن یا نه.'], ['دستیار', 'چت با هوش مصنوعی که برنامه‌ت رو می‌بینه.'], ['صورتک‌ها', 'کارگرهای ساده‌ان. بالای هر صفحه یه پیشنهاد می‌دن و بدون جواب تو چیزی عوض نمی‌کنن. عدد نارنجی پایین یعنی کارگر اون صفحه حرفی داره.']];
  open(`<div class="in"><h2 id="dlgT">هر بخش چیکار می‌کنه؟</h2><dl class="help">${l.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><div class="foot"><span class="sp"></span><button type="button" class="btn pri" data-a="close">بستن</button></div></div>`);
}
function briefForm() {
  open(`<form data-f="brief"><h2 id="dlgT">چیزهایی که دستیار از من می‌دونه</h2><p class="muted">قبل از هر جواب این رو می‌خونه. هر چی غلطه یا عوض شده همین‌جا درستش کن.</p><textarea name="t" rows="14" maxlength="12000" aria-label="چیزهایی که دستیار از من می‌دونه">${esc(S.brief)}</textarea><div class="foot"><button class="btn pri">ذخیره کن</button><span class="sp"></span><button type="button" class="btn" data-a="close">بستن</button></div></form>`);
}
function resForm(id, isNew) {
  const x = S.results.find(k => k.id === id) || { id: '', t: '', r: '' };
  open(`<form data-f="res" data-id="${esc(x.id)}"><h2 id="dlgT">${isNew ? 'تموم شد. به چی رسیدی؟' : x.id ? 'ویرایش نتیجه' : 'نتیجه‌ی جدید'}</h2>
    <label class="f"><span>چی تموم شد؟</span><input name="t" value="${esc(x.t)}" maxlength="300" required autocomplete="off"></label>
    <label class="f"><span>نتیجه‌ش چی بود؟ چی جواب داد، چی نداد؟</span><textarea name="r" rows="4" maxlength="2000">${esc(x.r)}</textarea></label>
    <div class="foot">${x.id && !x.src ? `<button type="button" class="btn dan" data-a="rdelete" data-id="${esc(x.id)}">حذف</button>` : ''}<span class="sp"></span><button type="button" class="btn quiet" data-a="close">${isNew ? 'بعداً می‌نویسم' : 'بی‌خیال'}</button><button class="btn pri">ثبت کن</button></div></form>`);
}
/* A finished goal or path step gets a line in the results; reopening it removes the line unless a conclusion was written. */
function journal() {
  const src = {}; let made = '';
  for (const p of S.projects) if (p.status === 'done') src[p.id] = p.title;
  for (const s of allSteps()) if (S.steps[s.id]) src[s.id] = s.t;
  S.results = S.results.filter(x => !x.src || src[x.src] || x.r);
  for (const [k, t] of Object.entries(src)) if (!S.results.some(x => x.src === k)) S.results.push({ id: made = uid(), at: S.steps[k] || today(), t, r: '', src: k });
  return made;
}
const doingMine = (s, not) => s.projects.filter(p => p.status === 'doing' && p.id !== not && s.routes.find(r => r.id === p.route)?.mode !== 'watch').length;
function lateList() {
  const d = today(), l = S.blocks.filter(b => !b.done && b.d < d && b.d >= add(d, -7) && b.id !== S.run?.id).sort((a, b) => a.d.localeCompare(b.d) || a.s - b.s);
  if (!l.length) return close();
  open(`<div class="in"><h2 id="dlgT">جا مونده‌ها</h2><ul class="list">${l.map(b => rowB(b, true)).join('')}</ul><p class="muted">لازم نیست جبرانشون کنی. هفته از نو با همون سهم‌ها چیده می‌شه.</p><div class="foot"><button type="button" class="btn dan" data-a="lateclear">بقیه رو حذف کن</button><span class="sp"></span><button type="button" class="btn" data-a="close">بستن</button></div></div>`);
}
function status() {
  const w = wkOf(today()), bs = inWeek(w), m = bs.reduce((a, b) => a + worked(b), 0);
  return [`وضعیت همو استودیو، ${jy(today())}`, `ساعت این هفته: ${hrs(m)} (کف ۱۴، متوسط ۲۸، خوب ۳۵)`, `ایده‌های کنار گذاشته: ${S.ideas.filter(x => x.s === 'wait').map(x => x.t).join('؛ ') || 'هیچی'}`, `نتیجه‌ها: ${S.results.map(x => `${x.t}${x.r ? ` (${x.r})` : ''}`).join('؛ ') || 'هنوز هیچی'}`, `مسیر: ${fa(total())}٪، مرحله‌ی ${fa(PATH.phases.indexOf(curPhase()) + 1)}، قدم فعلی: ${curStep()?.t || 'تموم شده'}`, `ساخته‌ی این هفته: ${S.built[w] || 'هنوز ثبت نشده'}`, 'سهم‌ها:', ...S.routes.map(r => `- ${r.name}: ${r.mode === 'later' ? 'برای بعد' : `${fa(r.share)}٪${r.mode === 'watch' ? ' نظارت' : ''}، این هفته ${hrs(bs.filter(b => b.route === r.id).reduce((a, b) => a + worked(b), 0))} ساعت`}`), 'هدف‌ها:', ...S.projects.filter(p => p.status !== 'done').map(p => `- ${p.title} (${R(p.route).name}، ${ST[p.status]}، ${dueText(p)}${asleep(p) ? '، خوابیده' : ''}): ${p.tasks.filter(t => !t.done).map(t => t.t).join('؛ ') || 'بدون کار باز'}`)].join('\n');
}

/* ---------- actions ---------- */
const mark = (b, on) => { if (S.run?.id === b.id) stopRun(); b.done = on; b.full = on && b.log < 1; if (on) b.log = Math.round(b.log); };
const ACT = {
  ...WACT,
  go(e) { if (e.v !== view) Workers.st = null; view = e.v; render(); scrollTo(0, 0); $('#main').scrollTop = 0; }, close, more: moreMenu, help: helpBox, brief: briefForm, time: () => timeForm(), late: lateList,
  start(e) { stopRun(); S.run = { id: e.id, since: Date.now() }; rang = null; const b = B(e.id); b.auto = false; commit(); }, pause() { pick = S.run?.id; stopRun(); commit(); }, next(e) { stopRun(); pick = e.id; commit(); },
  zero(e) { const u = snap(), b = B(e.id); if (!b) return; if (S.run?.id === b.id) S.run = null; b.log = 0; pick = b.id; rang = null; commit(); toast('تایمر صفر شد.', u); },
  /* Start with nothing planned: a one-hour block from now, on the current step of the path. */
  free() { const s = Math.min(1425, nowMin()), b = { id: uid(), d: today(), s, m: Math.min(60, 1440 - s), route: 'learn', title: curStep()?.t || 'کار اضافه', auto: false, done: false, log: 0, full: false }; if (!S.routes.some(r => r.id === 'learn')) b.route = S.routes[0].id; S.blocks.push(b); ACT.start({ id: b.id }); },
  finish(e) { const u = snap(), b = B(e.id); mark(b, true); commit(); toast(`ثبت شد: ${dur(worked(b))}`, u); },
  edit(e) { blockForm(B(e.id)); }, new(e) { blockForm(null, e.d); },
  del(e) { const u = snap(); if (S.run?.id === e.id) S.run = null; S.blocks = S.blocks.filter(b => b.id !== e.id); close(); commit(); toast('کار حذف شد.', u); },
  wk(e) { week = +e.n ? add(week, +e.n) : wkOf(today()); render(); }, goweek(e) { week = e.w; view = 'week'; render(); },
  arrange(e) { const u = snap(); arrange(e.w); commit(); toast('هفته از نو چیده شد. چیزهایی که خودت گذاشتی سر جاشونن.', u); },
  phase(e) { openPhase = e.id; render(); $(`[data-id="${e.id}"][data-a=phase]`)?.focus(); },
  mix() { const u = snap(), m = curPhase().mix; for (const r of S.routes) { r.share = m[r.id] || 0; r.mode = m[r.id] ? (r.id === 'watch' ? 'watch' : 'me') : 'later'; } rebuild(); commit(); toast('سهم‌بندی این مرحله چیده شد.', u); },
  proj(e) { projForm(e.id, e.r); }, pdel(e) { const u = snap(); S.projects = S.projects.filter(p => p.id !== e.id); close(); commit(); toast('هدف حذف شد.', u); },
  undo() { if (undoS) { S = clean(JSON.parse(undoS)); undoS = null; save(); render(); toast('برگشت سر جاش.'); } },
  lateclear() { const u = snap(), d = today(); S.blocks = S.blocks.filter(b => b.done || b.d >= d || spent(b) >= 1); close(); commit(); toast('جا مونده‌ها حذف شدن.', u); },
  preset(e) { draft.days.forEach((d, i) => d.h = PRESET[e.v][i]); timeForm(true); },
  radd() { const used = draft.routes.map(r => r.c); draft.routes.push({ id: uid(), name: 'مسیر جدید', mode: 'later', share: 0, who: '', c: [1, 2, 3, 4, 5, 6].find(c => !used.includes(c)) || draft.routes.length % COLORS + 1 }); timeForm(true); },
  rdel(e) { const r = draft.routes[e.i]; if (draft.routes.length < 2 || r.id === 'learn') return void ($('.err', dlg).textContent = 'این مسیر به قدم‌های یک‌ساله وصله. به جای حذف، بذارش برای بعد.'); if (S.projects.some(p => p.route === r.id) || S.blocks.some(b => b.route === r.id && b.done)) return void ($('.err', dlg).textContent = `«${r.name}» هدف یا ساعت ثبت‌شده داره. به جای حذف، بذارش برای بعد.`); draft.routes.splice(e.i, 1); timeForm(true); },
  norm() {
    const on = draft.routes.filter(r => r.mode !== 'later'), s = on.reduce((a, r) => a + r.share, 0); if (!on.length) return;
    on.forEach(r => r.share = s ? Math.round(r.share / s * 20) * 5 : Math.floor(20 / on.length) * 5); const top = on.reduce((a, r) => r.share > a.share ? r : a); top.share += 100 - on.reduce((a, r) => a + r.share, 0); timeForm(true);
  },
  async copy() { try { await navigator.clipboard.writeText(status()); close(); toast('کپی شد. حالا توی چت بچسبونش.'); } catch { open(`<div class="in"><h2 id="dlgT">وضعیت</h2><textarea rows="12" readonly>${esc(status())}</textarea><div class="foot"><span class="sp"></span><button type="button" class="btn" data-a="close">بستن</button></div></div>`); } },
  async export() { const text = JSON.stringify({ app: KEY, ...S }, null, 1), name = `hemo-studio-${today()}.json`; if (Cloud.download) { close(); return Cloud.download(name, text).then(() => toast('فایل پشتیبان دانلود شد.'), () => toast('فایل ذخیره نشد.')); } const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1e4); close(); toast('فایل پشتیبان دانلود شد.'); },
  import() { $('#file').click(); },
  async install() { if (Cloud.install) return Cloud.install(); const p = installer; installer = null; await p.prompt(); render(); }
};
document.addEventListener('click', e => { const t = e.target.closest('[data-a]'); if (t) ACT[t.dataset.a]?.(t.dataset); else if (e.target === dlg) close(); });
document.addEventListener('change', e => {
  const t = e.target, x = t.dataset;
  if (x.c === 'done') { const u = snap(), b = B(x.id); mark(b, t.checked); commit(); if (dlg.open) lateList(); if (t.checked) toast(`ثبت شد: ${dur(worked(b))}`, u); }
  if (x.c === 'step') { const was = curPhase(), u = snap(); if (t.checked) S.steps[x.id] = today(); else delete S.steps[x.id]; openPhase ||= was.id; commit(); $(`#st-${x.id}`)?.focus(); if (t.checked) toast(pct(was) === 100 ? 'این مرحله تموم شد. دمت گرم، مرحله‌ی بعد بازه.' : `یه قدم جلو رفتی: ${fa(total())}٪`, u); }
  if (x.c === 'task') { const p = P(x.p); const k = p.tasks.find(k => k.id === x.id); k.done = t.checked; if (t.checked) k.at = today(); else delete k.at; p.touched = today(); commit(); document.getElementById(`tk-${x.id}`)?.focus(); }
  if (x.r !== undefined && x.k) { const r = draft.routes[x.r]; r[x.k] = x.k === 'share' ? Math.min(100, Math.max(0, Math.round(+t.value) || 0)) : t.value; if (x.k === 'mode') { if (r.mode === 'later') r.share = 0; timeForm(true); } else timeSum(); }
  if (x.d !== undefined && x.k) { const d = draft.days[x.d]; d[x.k] = x.k === 'h' ? +t.value : t.value; if (x.k === 'h') timeForm(true); }
});
document.addEventListener('input', e => { const x = e.target.dataset; if (x.k === 'share') { draft.routes[x.r].share = Math.min(100, Math.max(0, Math.round(+e.target.value) || 0)); timeSum(); } });
Object.assign(ACT, {
  res(e) { resForm(e.id); }, rdelete(e) { const u = snap(); S.results = S.results.filter(x => x.id !== e.id); close(); commit(); toast('حذف شد.', u); },
  togoal(e) { projForm('', '', S.ideas.find(x => x.id === e.id)); }, idrop(e) { const u = snap(); S.ideas.find(x => x.id === e.id).s = 'drop'; commit(); toast('ول شد. اگه پشیمون شدی، پایین همین صفحه‌ست.', u); }, iback(e) { S.ideas.find(x => x.id === e.id).s = 'wait'; commit(); },
  gdone(e) { P(e.id).status = 'done'; P(e.id).touched = today(); commit(); },
  ask(e) { Chat.send(Chat.quick[e.i]); }, chatstop() { Chat.ctl?.abort(); }, drop() { Chat.plan = null; render(); },
  link: () => Link.form(), unlink() { Link.keep(null); Chat.ctl?.abort(); close(); render(); toast('دستیار قطع شد. کلید از این مرورگر پاک شد.'); },
  chatclear() { const u = snap(); Chat.ctl?.abort(); S.chat = []; Chat.plan = null; Chat.err = ''; commit(); toast('گفتگو پاک شد.', u); },
  apply() {
    const bad = Chat.check(Chat.plan); if (bad) { Chat.plan = null; Chat.err = 'برنامه این وسط عوض شده و این تغییرها دیگه جا نمی‌شن. دوباره ازش بخواه.'; return render(); }
    const u = snap(), re = Chat.tried.reshare; S = clean(Chat.tried); Chat.plan = null; if (re) rebuild(); commit(); toast('تغییرها انجام شد.', u);
  }
});
document.addEventListener('keydown', e => { if (e.target.id === 'say' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); e.target.form.requestSubmit(); } });
const FORM = {
  block(f, x) {
    const s = toMin(f.get('s')), m = +f.get('m'), d = f.get('d'), title = f.get('title').trim(), err = $('.err', dlg); if (!title) return;
    if (s + m > 1440) return void (err.textContent = 'از نیمه‌شب رد می‌شه. زودتر شروعش کن یا کوتاهش کن.');
    const c = clash(d, s, m, x.id); if (c) return void (err.textContent = `با «${c.title}» (${fhm(c.s)} تا ${fhm(c.s + c.m)}) تداخل داره.`);
    let b = B(x.id); if (!b) S.blocks.push(b = { id: uid(), done: false, log: 0, full: false }); Object.assign(b, { d, s, m, title, route: f.get('route'), auto: false }); close(); commit();
  },
  proj(f, x) {
    let p = P(x.id); const title = f.get('title').trim(); if (!title) return; const mine = R(f.get('route')).mode !== 'watch';
    if (f.get('status') === 'doing' && p?.status !== 'doing' && mine && doingMine(S, x.id) >= 3) return void ($('.err', dlg).textContent = 'الان سه تا هدف در حال کار داری. اول یکی رو تموم کن، یا این رو بذار «بعدی».');
    const idea = S.ideas.find(i => i.id === x.idea); if (idea) idea.s = 'goal'; if (!p) S.projects.push(p = { id: uid(), tasks: [] });
    const old = [...p.tasks]; p.tasks = f.get('tasks').split('\n').map(t => t.trim().slice(0, 300)).filter(Boolean).map(t => { const i = old.findIndex(o => o.t === t); return i < 0 ? { id: uid(), t, done: false } : old.splice(i, 1)[0]; });
    Object.assign(p, { title, route: f.get('route'), status: f.get('status'), due: dueFrom(f.get('dm'), +f.get('dd')), note: f.get('note').trim(), touched: today() }); close(); commit();
  },
  built(f, x) { const t = f.get('t').trim(); if (t) S.built[x.w] = t; else delete S.built[x.w]; commit(); toast(t ? 'ثبت شد.' : 'پاک شد.'); },
  brief(f) { const u = snap(); S.brief = f.get('t').trim(); close(); commit(); toast('ذخیره شد.', u); },
  idea(f, x) { const t = f.get('t').trim(); if (!t) return; S.ideas.push({ id: uid(), t, at: today(), s: 'wait' }); $('#idea').value = ''; $('#idea').blur(); commit(); const b = S.run && B(S.run.id); toast(b ? `رفت کنار. برگرد سر «${b.title}».` : 'رفت کنار. جمعه مرورش کن.'); },
  res(f, x) { const t = f.get('t').trim(), r = f.get('r').trim(); if (!t) return; const o = S.results.find(k => k.id === x.id); if (o) Object.assign(o, { t, r }); else S.results.push({ id: uid(), at: today(), t, r, src: '' }); close(); commit(); toast('نتیجه ثبت شد.'); },
  join(f) { Link.connect(!!f.get('brief')).catch(() => { Link.wait = 'این‌جا نمی‌شه وصل شد. پلنر رو از آدرس اینترنتیش باز کن.'; render(); }); },
  link(f) { const id = f.get('model'); Link.keep({ ...Link.me, model: id, zdr: !!$(`option[value="${CSS.escape(id)}"]`, dlg)?.dataset.z, brief: !!f.get('brief') }); close(); render(); toast('ذخیره شد.'); },
  chat(f) { Chat.send(f.get('t')); },
  task(f, x) { const t = f.get('t').trim(), p = P(x.p); if (!t) return; p.tasks.push({ id: uid(), t, done: false }); p.touched = today(); commit(); $(`form[data-p="${CSS.escape(x.p)}"] input`)?.focus(); },
  time() { if (timeSum() !== 100) return; const u = snap(); S.routes = structuredClone(draft.routes).map(r => ({ ...r, name: r.name.trim() || 'مسیر' })); S.blocks = S.blocks.filter(b => S.routes.some(r => r.id === b.route)); S.days = structuredClone(draft.days); rebuild(); close(); commit(); toast('ذخیره شد و هفته از نو چیده شد.', u); }
};
document.addEventListener('submit', e => { e.preventDefault(); FORM[e.target.dataset.f]?.(new FormData(e.target), e.target.dataset); });
$('#file').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  let x; try { x = JSON.parse(await file.text()); } catch { return toast('این فایل خونده نشد. فایل پشتیبان همو استودیو رو انتخاب کن.'); }
  if (x?.app !== KEY) return toast('این فایل مال همو استودیو نیست.');
  const u = snap();
  if (x.start) { /* a starter file only adds what is missing; nothing already there is changed or removed */
    for (const r of x.routes || []) { const o = S.routes.find(k => k.id === r.id); if (o) { if (r.name) o.name = String(r.name).slice(0, 80); if (r.who && !o.who) o.who = String(r.who).slice(0, 60); } }
    for (const k of ['ideas', 'results']) S[k].push(...clean({ [k]: x[k] })[k].filter(i => !S[k].some(o => o.id === i.id || o.t.trim() === i.t.trim())));
    if (!S.brief) S.brief = clean({ brief: x.brief }).brief;
    const add1 = clean({ routes: S.routes, projects: x.projects }).projects.filter(p => !P(p.id) && !S.projects.some(o => o.title.trim() === p.title.trim())); S.projects.push(...add1); if (add1.length) rebuild(); close(); commit(); toast(add1.length ? `پر شد: ${fa(add1.length)} هدف و ${fa(S.ideas.filter(i => i.s === 'wait').length)} ایده داری.` : 'همه‌ی این‌ها رو از قبل داشتی.', u);
  } else { S = clean(x); ensure(); close(); commit(); toast('پشتیبان باز شد.', u); }
});

/* ---------- drag in the week grid (mouse); tap or click opens the block ---------- */
let drag = null;
document.addEventListener('pointerdown', e => { const el = e.target.closest('.blk'); if (!el || e.button || e.pointerType !== 'mouse' || innerWidth <= 820) return; drag = { el, x: e.clientX, y: e.clientY, off: e.clientY - el.getBoundingClientRect().top, on: false }; });
document.addEventListener('pointermove', e => {
  if (!drag) return; if (!drag.on && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 6) return;
  drag.on = true; const c = $$('.wk .col').find(c => { const r = c.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right; }); if (!c) return;
  $$('.col.over').forEach(x => x.classList.remove('over')); c.classList.add('over'); drag.el.classList.add('drag'); if (drag.el.parentNode !== c) c.append(drag.el);
  const b = B(drag.el.dataset.b), k = +c.dataset.k, from = +c.dataset.from; drag.s = Math.min(1440 - b.m, Math.max(from, from + Math.round((e.clientY - drag.off - c.getBoundingClientRect().top) / k / 15) * 15)); drag.d = c.dataset.day; drag.el.style.top = (drag.s - from) * k + 'px'; $('small', drag.el).textContent = fhm(drag.s);
});
document.addEventListener('pointerup', () => {
  if (!drag) return; const { on, el, s, d } = drag; drag = null; if (!on) return;
  const b = B(el.dataset.b), c = s !== undefined && clash(d, s, b.m, b.id); addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true }); setTimeout(() => dispatchEvent(new Event('click')), 0);
  if (s === undefined) return render();
  if (c) { render(); return toast(`اون‌جا «${c.title}» هست. یه جای خالی بذارش.`); }
  const u = snap(); Object.assign(b, { d, s, auto: false }); commit(); toast('جابه‌جا شد.', u);
});
document.addEventListener('click', e => { const el = e.target.closest('.blk'); if (el) blockForm(B(el.dataset.b)); });

/* ---------- start ---------- */
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; if (!Cloud.waiting) render(); });
addEventListener('appinstalled', () => { installer = null; render(); toast('نصب شد.'); });
addEventListener('storage', e => { if (e.key === KEY && !Cloud.on) { S = load(); if (!dlg.open) render(); } });
let lastDay = today();
const wake = () => { if (document.hidden || Cloud.waiting) return; capRun(); if (today() !== lastDay) { lastDay = today(); ensure(); save(); if (!dlg.open) render(); } };
document.addEventListener('visibilitychange', wake);
dlg.addEventListener('close', () => { if (Cloud.stale) { Cloud.stale = false; render(); } });
function boot() {
  $('#capture').hidden = false; journal();
  capRun(); ensure(); retitle(); save(); render();
  setInterval(tick, 1000);
  setInterval(() => { wake(); if (!document.hidden && view === 'day' && !dlg.open && !document.activeElement?.closest('#main')) render(); }, 60000);
}
Cloud.start().then(on => {
  if (on) return boot();
  S = load(); Link.start(); boot();
  navigator.storage?.persist?.().catch(() => { });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
});
