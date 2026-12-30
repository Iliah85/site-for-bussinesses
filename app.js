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
  cal: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>',
  day: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l-3.5 2"/>', week: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  path: '<path d="M5 21V4M5 5h13l-3 4 3 4H5"/>', work: '<rect x="3" y="4" width="7" height="16" rx="1.5"/><rect x="14" y="4" width="7" height="10" rx="1.5"/>',
  chat: '<path d="M4 5h16v11H11l-5 4v-4H4z"/><path d="M8 9.500h8M8 12.500h5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', next: '<path d="m15 6-6 6 6 6"/>', prev: '<path d="m9 6 6 6-6 6"/>',
  idea: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900c.6.5 1 1.200 1 2.100h5c0-.9.4-1.600 1-2.100A6 6 0 0 0 12 3z"/>', more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>', down: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', time: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  undo: '<path d="M4 5v5h5M5 10a8 8 0 1 1-1 5"/>', play: '<path d="M8 5v14l11-7z"/>', stop: '<path d="M8 5v14M16 5v14"/>', ok: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', magic: '<path d="M4 20 15 9M14 4v3M20 10h-3M18.5 5.5l-2 2"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V4h12"/>', up: '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

/* ---------- state ---------- */
const fresh = () => ({ v: 1, days: PRESET[28].map(h => ({ h, s: '16:00' })), routes: structuredClone(ROUTES), projects: [], blocks: [], steps: {}, filled: {}, run: null, built: {}, brief: '', quiet: {}, ideas: [], results: [], cards: {}, chat: [] });
/* Anything read from disk or a backup file passes through here, so a broken file can't break the app. */
function clean(x) {
  const f = fresh(); if (!x || typeof x !== 'object') return f;
  const arr = a => Array.isArray(a) ? a.filter(i => i && typeof i === 'object') : [], str = (s, n = 300) => String(s ?? '').slice(0, n), sid = s => str(s, 40).replace(/[^\w-]/g, '') || uid();
  const num = (n, a, b, d) => Number.isFinite(+n) ? Math.min(b, Math.max(a, +n)) : d, isD = s => /^\d{4}-\d\d-\d\d$/.test(s), obj = o => o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  if (Array.isArray(x.days) && x.days.length === 7) f.days = x.days.map(d => ({ h: num(d?.h, 0, 16, 0), s: /^\d\d:\d\d$/.test(d?.s) ? d.s : '16:00' }));
  const rs = arr(x.routes).map((r, i) => ({ id: sid(r.id), name: str(r.name, 80) || 'مسیر', mode: MODE[r.mode] ? r.mode : 'later', share: num(r.share, 0, 100, 0), who: str(r.who, 60), c: num(r.c, 1, COLORS, i % COLORS + 1) }));
  if (rs.length) f.routes = rs;
  const has = id => f.routes.some(r => r.id === id), rid = id => has(id) ? id : f.routes[0].id;
  f.projects = arr(x.projects).map(p => ({ id: sid(p.id), route: rid(p.route), title: str(p.title) || 'هدف', status: ST[p.status] ? p.status : 'idea', due: isD(p.due) ? p.due : '', note: str(p.note, 2000), touched: isD(p.touched) ? p.touched : today(), tasks: arr(p.tasks).map(t => ({ id: sid(t.id), t: str(t.t), done: !!t.done, ...(t.done && isD(t.at) ? { at: t.at } : {}), ...(t.part ? { part: num(t.part, 0, 29, 0) } : {}), ...(t.slot && !t.done ? { slot: true } : {}) })),
    kind: p.kind === 'free' ? 'free' : 'road', size: num(p.size, 1, 3, p.status === 'doing' ? 2 : 1), link: p.link === undefined ? p.route === 'client' || p.route === 'teach' : !!p.link, forever: !!p.forever, parts: arr(p.parts).slice(0, 30).map(k => ({ t: str(k.t, 120), road: !!k.road })) }));
  f.ideas = arr(x.ideas).slice(-500).map(i => ({ id: sid(i.id), t: str(i.t, 1000), at: isD(i.at) ? i.at : today(), s: i.s === 'goal' || i.s === 'drop' ? i.s : 'wait', n: str(i.n, 4000), ...(i.p ? { p: sid(i.p) } : {}) }));
  f.results = arr(x.results).slice(-500).map(r => ({ id: sid(r.id), at: isD(r.at) ? r.at : today(), t: str(r.t), r: str(r.r, 2000), src: r.src ? sid(r.src) : '' }));
  f.blocks = arr(x.blocks).filter(b => isD(b.d)).map(b => ({ id: sid(b.id), d: b.d, s: num(b.s, 0, 1435, 960), m: num(b.m, 15, 720, 60), route: rid(b.route), title: str(b.title), auto: !!b.auto, done: !!b.done, log: num(b.log, 0, 1440, 0), full: !!b.full, ref: b.ref === undefined ? refOf(str(b.title), f.projects) : /^[st](:[\w-]+){1,2}$/.test(b.ref) ? b.ref : '' }));
  for (const [k, c] of Object.entries(obj(x.cards)).slice(0, 2000)) {
    if (!/^[st](:[\w-]+){1,2}$/.test(k)) continue; const o = obj(c), go = arr(o.go).slice(0, 20).map(g => ({ id: sid(g.id), t: str(g.t, 120), s: str(g.s, 160), u: goodUrl(g.u) || '' })), note = str(o.note, 4000), kk = (Array.isArray(o.k) ? o.k : []).slice(0, 60).map(i => str(i, 40));
    if (note || go.length || kk.length) f.cards[k] = { note, k: kk, go };
  }
  for (const [k, v] of Object.entries(obj(x.steps))) if (isD(v)) f.steps[k] = v;
  for (const k of Object.keys(obj(x.filled))) if (isD(k)) f.filled[k] = 1;
  for (const [k, v] of Object.entries(obj(x.built))) if (isD(k) && v) f.built[k] = str(v, 1000);
  for (const [k, v] of Object.entries(obj(x.quiet)).slice(-60)) if (isD(v)) f.quiet[str(k, 60)] = v;
  f.brief = str(x.brief, 12000);
  f.chat = arr(x.chat).filter(m => m.r === 'user' || m.r === 'assistant').slice(-40).map(m => ({ r: m.r, t: str(m.t, 8000) }));
  if (x.run && f.blocks.some(b => b.id === x.run.id) && Number.isFinite(x.run.since)) f.run = { id: x.run.id, since: x.run.since };
  return f;
}
/* Blocks saved before steps had a ref: find the step by the words the planner itself had put in the title. */
function refOf(t, ps) {
  const s = PATH.phases.flatMap(p => p.steps).find(s => s.t === t); if (s) return 's:' + s.id;
  for (const p of ps) { const k = p.tasks.find(k => t === `${p.title}: ${k.t}`) || (t === `نظارت و تأیید: ${p.title}` && p.tasks.find(k => !k.done)); if (k) return `t:${p.id}:${k.id}`; } return '';
}
const load = () => { try { return clean(JSON.parse(localStorage.getItem(KEY))); } catch { return fresh(); } };
let S = fresh(), view = 'work', week = wkOf(today()), installer = null, warned = false;
function save() {
  if (Cloud.on) return Cloud.push();
  try { localStorage.setItem(KEY, JSON.stringify(S)); warned = false; }
  catch { if (!warned) toast('ذخیره نشد. حافظه‌ی مرورگر پره یا بسته‌ست؛ از منوی بالا پشتیبان بگیر.'); warned = true; }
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
/* What a block of this route is about: the lit step of the path and of each goal in progress, in turn. */
function topics(route) {
  const t = [], c = route === 'learn' && curStep(); if (c) t.push({ t: c.s, ref: 's:' + c.id });
  for (const st of ['doing', 'next']) {
    for (const p of S.projects.filter(p => p.route === route && p.status === st)) { const k = isWatch(p) ? p.tasks[0] : curTask(p); t.push(k ? { t: k.t, ref: `t:${p.id}:${k.id}` } : { t: p.title, ref: '' }); }
    if (t.length) break;
  }
  return t.length ? t : [{ t: R(route).name, ref: '' }];
}
function retitle() {
  const n = {}, cache = {}, t0 = today();
  for (const b of S.blocks.filter(b => b.auto && !b.done && b.d >= t0 && S.run?.id !== b.id).sort((a, b) => a.d.localeCompare(b.d) || a.s - b.s)) {
    const list = cache[b.route] ||= topics(b.route), x = list[(n[b.route] = (n[b.route] ?? -1) + 1) % list.length]; b.title = x.t; b.ref = x.ref;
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
      S.blocks.push({ id: uid(), d: x.d, s: cur, m, route: r.id, title: '', ref: '', auto: true, done: false, log: 0, full: false });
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
  if (Date.now() - S.run.since > 5 * 36e5) { b.log = Math.max(b.log, b.m); S.run = null; save(); toast('تایمر باز مونده بود. فقط به اندازه‌ی برنامه حسابش کردم.'); }
}
function chime() {
  try { const a = new AudioContext(); [660, 880].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; o.connect(g).connect(a.destination); const t = a.currentTime + i * .25; g.gain.setValueAtTime(.18, t); g.gain.exponentialRampToValueAtTime(.001, t + .5); o.start(t); o.stop(t + .5); }); } catch { }
}
const clock = b => clockOf(spent(b));
const clockOf = min => { const s = Math.max(0, Math.floor(min * 60)); return fa(`${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`); };
let rang = null;
function tick() {
  const b = S.run && B(S.run.id); document.title = b ? `${clock(b)} | همو استودیو` : 'همو استودیو'; if (!b) return;
  for (const x of $$('[data-total]')) if (x.dataset.total === b.ref) x.textContent = clockOf(refMin(b.ref));
  for (const x of $$('[data-clock]')) if (x.dataset.clock === b.id) x.textContent = clock(b);
  for (const x of $$('[data-bar]')) if (x.dataset.bar === b.id) x.style.width = Math.min(100, spent(b) / b.m * 100) + '%';
  if (spent(b) >= b.m && rang !== b.id && spent(b) < b.m + 1) { rang = b.id; chime(); toast('وقت این کار تموم شد.'); }
  if (Date.now() - S.run.since > 5 * 36e5) { capRun(); render(); }
}

/* ---------- views ---------- */
const VIEWS = { work: 'هدف‌ها', week: 'هفته', ideas: 'ایده‌ها', chat: 'دستیار' };
const tag = id => `<span class="tag" style="${col(id)}">${esc(R(id).name)}</span>`;
const waiting = () => S.ideas.filter(x => x.s === 'wait').reverse();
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
  work: goalsPage, goal: goalPage, ideas: ideasPage, idea: ideaPage, chat: () => Chat.page(),
  week() {
    const ds7 = DAYS.map((_, i) => add(week, i)), bs = inWeek(week), t = today(), end = add(week, 6), past = end < t;
    const st = S.days.filter(x => x.h).map(x => toMin(x.s)), a = Math.floor(Math.min(...bs.map(b => b.s), ...st, 1200) / 60) * 60, z = Math.min(1440, Math.max(a + 300, Math.ceil(Math.max(...bs.map(b => b.s + b.m), 0) / 60) * 60));
    const k = Math.max(.62, (innerHeight / unit() - 262) / (z - a)) * unit(), hs = []; for (let m = a; m < z; m += 60) hs.push(m);
    const plan = bs.reduce((x, b) => x + b.m, 0), did = bs.reduce((x, b) => x + worked(b), 0);
    return `<div class="gh"><button type="button" class="btn" data-a="wk" data-n="-7">هفته‌ی قبل</button><h2 class="wkn" title="${hrs(plan)} ساعت برنامه، ${hrs(did)} ساعت انجام‌شده">${jd(week)} تا ${jd(end)}</h2><button type="button" class="btn" data-a="wk" data-n="7">هفته‌ی بعد</button>${week !== wkOf(t) ? '<button type="button" class="btn" data-a="wk" data-n="0">این هفته</button>' : ''}<span class="sp"></span>${past ? '' : `<button type="button" class="btn" data-a="arrange" data-w="${week}">از نو بچین</button>`}${faceBtn('week')}</div>
    <div class="wk" style="--H:${(z - a) * k}px;--hr:${60 * k}px"><div class="hd corner"></div>
      ${ds7.map((d, i) => `<div class="hd ${d === t ? 'now' : ''}" style="grid-column:${i + 2};grid-row:1"><b title="${jd(d)}">${DAYS[i]}</b><button type="button" class="ib addday" data-a="new" data-d="${d}" aria-label="کار جدید برای ${DAYS[i]}">${ic('plus')}</button></div>
        <div class="col" style="grid-column:${i + 2};grid-row:2" data-day="${d}" data-from="${a}" data-k="${k}">${onDay(d).map(b => `<button type="button" class="blk ${b.done ? 'ok' : ''} ${b.m * k < 62 * unit() ? 'tiny' : ''}" style="${col(b.route)};top:${(b.s - a) * k}px;height:${b.m * k - 2}px" data-b="${esc(b.id)}" title="${esc(b.title)}"><small>${fhm(b.s)}${b.m > 45 ? ` تا ${fhm(b.s + b.m)}` : ''}</small><b>${esc(b.title)}</b></button>`).join('') || (S.days[i].h ? '' : '<p class="off">استراحت</p>')}</div>`).join('')}
      <div class="hrs" style="grid-column:1;grid-row:2">${hs.map(m => `<span style="top:${(m - a) * k}px">${fhm(m)}</span>`).join('')}</div></div>`;
  }
};
const dueText = p => { if (!p.due) return 'بدون ددلاین'; const n = diff(today(), p.due); return p.status === 'done' ? `ددلاین ${jd(p.due)}` : n < 0 ? `${fa(-n)} روز از ددلاین گذشته` : n ? `${fa(n)} روز مونده، تا ${jd(p.due)}` : 'ددلاینش امروزه'; };
const toRun = () => { const b = S.run && B(S.run.id); return b ? `<button type="button" class="btn run" ${b.ref ? `data-a="toref" data-ref="${esc(b.ref)}"` : `data-a="edit" data-id="${esc(b.id)}"`} title="${esc(b.title)}"><i></i><span data-clock="${esc(b.id)}">${clock(b)}</span></button>` : ''; };
/* Goals from before some of them became never-ending: the goals page asks for the newer file. */
const stale = () => !Cloud.on && !S.projects.some(p => p.forever);
/* A redraw keeps the scroll place and the field that is being typed in. */
let drawn = '';
function render() {
  $('#nav').innerHTML = Object.entries(VIEWS).filter(([k]) => k !== 'chat' || Cloud.ask || !Cloud.on).map(([k, t]) => `<button type="button" data-a="go" data-v="${k}" ${k === ({ goal: 'work', idea: 'ideas' }[view] || view) ? 'aria-current="page"' : ''}>${t}</button>`).join('');
  $('#tools').innerHTML = `${toRun()}<button type="button" class="btn" data-a="newidea">+ ایده</button><button type="button" class="btn sq" data-a="more" aria-label="منو" title="منو">${ic('more')}</button>`;
  const m = $('#main'), at = view + goalId + ideaId, same = at === drawn, pos = [m.scrollTop, $('.land')?.scrollTop, $('.side')?.scrollTop], el = m.contains(document.activeElement) ? document.activeElement : null, typed = $('#say')?.value;
  const key = el && (el.id ? '#' + el.id : ['note', 'idea', 'plan'].filter(k => el.dataset[k] !== undefined).map(k => `[data-${k}="${CSS.escape(el.dataset[k])}"]`)[0] || (el.dataset.a ? `[data-a="${el.dataset.a}"]${['ref', 'id', 'v', 'n'].filter(k => el.dataset[k] !== undefined).map(k => `[data-${k}="${CSS.escape(el.dataset[k])}"]`).join('')}` : '')), sel0 = el && 'selectionStart' in el ? [el.selectionStart, el.selectionEnd] : null;
  m.className = `v-${view}`; m.innerHTML = (view === 'work' && stale() ? '<button type="button" class="drop" data-a="import"><b>هدف‌هات هنوز قدیمی‌ان</b><span>این‌جا کلیک کن و فایل hemo-studio-new رو انتخاب کن، یا فایل رو بکش این‌جا.</span></button>' : '') + PAGE[view](); drawn = view + goalId + ideaId; if (typed && $('#say')) $('#say').value = typed;
  if (same) { m.scrollTop = pos[0]; if ($('.land')) $('.land').scrollTop = pos[1] || 0; if ($('.side')) $('.side').scrollTop = pos[2] || 0; } else m.scrollTop = 0;
  const back = same && key && $(key, m); if (back) { back.focus({ preventScroll: true }); if (sel0) try { back.setSelectionRange(...sel0); } catch { } }
  if (jump) { jump = false; const n = $('.nd.sel') || $('.nd.cur'), l = $('.land'); if (n && l) { const a = n.getBoundingClientRect(), b = l.getBoundingClientRect(); if (a.top < b.top || a.bottom > b.bottom) l.scrollTop += a.top - b.top - (b.height - a.height) / 2; } }
  if (dlg.open && dlg.dataset.w) workerBox(dlg.dataset.w); tick();
}
const commit = () => { const made = journal(); retitle(); save(); render(); if (made && !dlg.open) resForm(made, true); };

/* ---------- dialogs ---------- */
const dlg = $('#dlg');
/* The message bar has to live inside an open dialog, everything outside of it can't be clicked. */
const bar = $('#toast'), seat = () => (dlg.open ? dlg : document.body).append(bar);
function open(html) { document.body.append(bar); dlg.innerHTML = html; delete dlg.dataset.w; if (!dlg.open) dlg.showModal(); seat(); dlg.scrollTop = 0; }
const close = () => dlg.close();
let undoS = null, tt;
function toast(msg, undo) { undoS = undo || null; const t = bar; seat(); t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button" data-a="undo">برگردون</button>' : ''}`; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), undo ? 7000 : 4000); }
const snap = () => JSON.stringify(S);
const times = (cur, st) => [...new Set([...Array.from({ length: 1440 / st }, (_, i) => i * st), toMin(cur)])].sort((a, b) => a - b).map(m => `<option value="${hm(m)}" ${hm(m) === cur ? 'selected' : ''}>${fhm(m)}</option>`).join('');
const opt = (v, t, cur) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(t)}</option>`;
function blockForm(b, d, pre) {
  const isNew = !b; b ||= { id: '', d, s: d === today() ? Math.min(1380, Math.ceil(nowMin() / 15) * 15) : toMin(S.days[dow(d)].s), m: 60, route: active()[0]?.id || S.routes[0].id, title: '', ref: '', ...pre };
  if (isNew) for (const k of onDay(d)) if (clash(d, b.s, b.m)) b.s = Math.min(1380, k.s + k.m);
  const base = wkOf(b.d), dates = Array.from({ length: 14 }, (_, i) => add(base, i)), it = item(b.ref);
  open(`<form data-f="block" data-id="${esc(b.id)}" data-ref="${esc(b.ref)}" data-was="${esc(b.title)}"><h2 id="dlgT">${pre ? 'زمان‌بندی' : isNew ? 'کار جدید' : 'ویرایش کار'}</h2>
    <label class="f"><span>چه کاری؟</span><input name="title" value="${esc(b.title)}" maxlength="300" required autocomplete="off"></label>
    <label class="f"><span>کدوم مسیر؟</span><select name="route">${S.routes.map(r => opt(r.id, r.name, b.route)).join('')}</select></label>
    <div class="three"><label class="f"><span>روز</span><select name="d">${dates.map(x => opt(x, `${DAYS[dow(x)]} ${jd(x)}`, b.d)).join('')}</select></label>
    <label class="f"><span>شروع</span><select name="s">${times(hm(b.s), 15)}</select></label>
    <label class="f"><span>مدت</span><select name="m">${[...new Set([15, 30, 45, 60, 75, 90, 105, 120, 150, 180, 240, b.m])].sort((x, y) => x - y).map(m => `<option value="${m}" ${m === b.m ? 'selected' : ''}>${dur(m)}</option>`).join('')}</select></label></div>
    ${isNew ? '' : `<label class="ck"><input type="checkbox" class="chk" name="done" ${b.done ? 'checked' : ''}><span>انجام شد</span></label>`}
    <p class="err" role="alert"></p><div class="foot">${it && !pre ? `<button type="button" class="btn alt" data-a="toref" data-ref="${esc(b.ref)}">برو سر این کار</button>` : ''}${isNew ? '' : `<button type="button" class="btn dan" data-a="del" data-id="${esc(b.id)}">حذف</button>`}<span class="sp"></span><button type="button" class="btn quiet" data-a="close">بی‌خیال</button><button class="btn pri">${isNew ? 'اضافه کن' : 'ذخیره کن'}</button></div></form>`);
}
/* Jalali deadline pickers: a month list and a day; a day past the month's end becomes its last day */
const JM = jf({ month: 'long', year: 'numeric' }), jk = d => JM.formatToParts(dt(d)).filter(p => p.type === 'month' || p.type === 'year').map(p => p.value).join(' ');
const jdn = d => +JDn.format(dt(d)).replace(/[۰-۹]/g, x => '۰۱۲۳۴۵۶۷۸۹'.indexOf(x));
function months(due) { const o = []; let d = due && due < today() ? due : today(); const end = add(today(), 540); while (d <= end) { const k = jk(d); if (o.at(-1)?.k !== k) o.push({ k, t: k }); d = add(d, 1); } return o; }
function dueFrom(k, day) { if (!k) return ''; let d = add(today(), -800), hit = ''; const end = add(today(), 580); while (d <= end) { if (jk(d) === k) { hit = d; if (jdn(d) === day) return d; } else if (hit) return hit; d = add(d, 1); } return hit; }
function projForm(id, r) {
  const p = P(id) || { id: '', route: r || active().find(x => x.id !== 'learn')?.id || S.routes[0].id, title: '', status: 'next', due: '', note: '', tasks: [], kind: 'road', size: 1, link: false, forever: false, parts: [] };
  open(`<form data-f="proj" data-id="${esc(p.id)}"><h2 id="dlgT">${p.id ? 'ویرایش هدف' : 'هدف جدید'}</h2>
    <label class="f"><span>به چی می‌خوای برسی؟</span><input name="title" value="${esc(p.title)}" maxlength="300" required autocomplete="off"></label>
    <div class="two"><label class="f"><span>مسیر</span><select name="route">${S.routes.map(x => opt(x.id, x.name, p.route)).join('')}</select></label><label class="f"><span>وضعیت</span><select name="status">${Object.entries(ST).map(([k, t]) => opt(k, t, p.status)).join('')}</select></label></div>
    <div class="two"><label class="f"><span>چقدر مهمه؟</span><select name="size">${[['1', 'معمولی'], ['2', 'مهم'], ['3', 'خیلی مهم']].map(([k, t]) => opt(k, t, String(p.size))).join('')}</select></label>${p.parts.length ? '' : `<label class="f"><span>قدم‌هاش ترتیب داره؟</span><select name="kind">${opt('road', 'آره، جاده', p.kind)}${opt('free', 'نه، آزاد', p.kind)}</select></label>`}</div>
    <label class="f"><span>یه روزی تموم می‌شه؟</span><select name="forever">${opt('', 'آره، خط پایان داره', p.forever ? '1' : '')}${opt('1', 'نه، همیشگیه', p.forever ? '1' : '')}</select></label>
    <label class="ck"><input type="checkbox" class="chk" name="link" ${p.link ? 'checked' : ''}><span>وصل به مسیر یک‌ساله</span></label>
    <label class="f"><span>توضیح کوتاه</span><input name="note" value="${esc(p.note)}" maxlength="2000" autocomplete="off"></label>
    <div class="two"><label class="f"><span>ددلاین، ماه</span><select name="dm">${opt('', 'بدون ددلاین', p.due ? '-' : '')}${months(p.due).map(m => opt(m.k, m.t, p.due && jk(p.due))).join('')}</select></label><label class="f"><span>روز</span><select name="dd">${Array.from({ length: 31 }, (_, i) => opt(String(i + 1), fa(i + 1), String(p.due ? jdn(p.due) : 30))).join('')}</select></label></div>
    <label class="f"><span>قدم‌ها، هر خط یکی</span><textarea name="tasks" rows="6">${esc(p.tasks.map(t => t.t).join('\n'))}</textarea></label>
    <p class="err" role="alert"></p><div class="foot">${p.id ? `<button type="button" class="btn dan" data-a="pdel" data-id="${esc(p.id)}">پاک کردن هدف</button>` : ''}<span class="sp"></span><button type="button" class="btn quiet" data-a="close">بی‌خیال</button><button class="btn pri">${p.id ? 'ذخیره کن' : 'اضافه کن'}</button></div></form>`);
}
let draft;
function timeForm(keep) {
  const at = keep ? dlg.scrollTop : 0;
  if (!keep) draft = { routes: structuredClone(S.routes), days: structuredClone(S.days) };
  open(`<form data-f="time"><h2 id="dlgT">تنظیم وقت</h2><h3>سهم هر مسیر</h3><div id="tpal"></div>
    ${draft.routes.map((r, i) => `<div class="rrow"><input class="nm" data-r="${i}" data-k="name" value="${esc(r.name)}" aria-label="اسم مسیر" maxlength="80" required><select data-r="${i}" data-k="mode" aria-label="حالت ${esc(r.name)}">${Object.entries(MODE).map(([k, t]) => opt(k, t, r.mode)).join('')}</select>
      <input type="number" inputmode="numeric" min="0" max="100" step="5" data-r="${i}" data-k="share" value="${r.mode === 'later' ? 0 : r.share}" aria-label="درصد ${esc(r.name)}" ${r.mode === 'later' ? 'disabled' : ''}><button type="button" class="ib" data-a="rdel" data-i="${i}" aria-label="حذف ${esc(r.name)}" title="حذف مسیر">${ic('x')}</button>
      ${r.mode === 'watch' ? `<input class="who" data-r="${i}" data-k="who" value="${esc(r.who)}" placeholder="کی انجامش می‌ده؟" aria-label="مجری ${esc(r.name)}" maxlength="60">` : ''}</div>`).join('')}
    <div class="seg3"><button type="button" class="btn" data-a="radd">${ic('plus')}مسیر جدید</button></div>
    <h3>ساعت کار هر روز</h3><p class="muted" id="tsum"></p><div class="seg3">${LEVELS.map(([v, t]) => `<button type="button" class="btn" data-a="preset" data-v="${v}">${fa(v)} ساعت، ${t}</button>`).join('')}</div>
    ${draft.days.map((d, i) => `<div class="drow"><b>${DAYS[i]}</b><select data-d="${i}" data-k="h" aria-label="چند ساعت ${DAYS[i]}">${Array.from({ length: 21 }, (_, n) => n / 2).concat(d.h > 10 ? d.h : []).map(h => `<option value="${h}" ${h === d.h ? 'selected' : ''}>${h ? `${fa(h)} ساعت` : 'استراحت'}</option>`).join('')}</select><select data-d="${i}" data-k="s" aria-label="شروع ${DAYS[i]}" ${d.h ? '' : 'disabled'}>${times(d.s, 30).replace(/>(?=[۰-۹])/g, '>از ')}</select></div>`).join('')}
    <p class="err" role="alert"></p><div class="foot"><span class="sp"></span><button type="button" class="btn quiet" data-a="close">بی‌خیال</button><button class="btn pri">ذخیره کن و هفته رو بچین</button></div></form>`);
  timeSum(); dlg.scrollTop = at;
}
/* Shares always add up to 100: the one that was changed keeps its number, the others give or take in proportion. */
function balance(r) {
  const o = draft.routes.filter(x => x !== r && x.mode !== 'later'); if (r.mode === 'later') r.share = 0; else r.share = o.length ? Math.min(100 - 5 * o.length, Math.max(5, r.share)) : 100;
  if (!o.length) return; const left = 100 - r.share, s = o.reduce((a, x) => a + x.share, 0); for (const x of o) x.share = Math.max(5, Math.round((s ? x.share / s : 1 / o.length) * left / 5) * 5);
  for (let d = left - o.reduce((a, x) => a + x.share, 0), g = 0; d && g < 50; g++) { const top = o.reduce((a, x) => x.share > a.share ? x : a), k = Math.max(-(top.share - 5), d); top.share += k; d -= k; if (!k) break; }
}
function timeSum() {
  const on = draft.routes.filter(r => r.mode !== 'later'), sum = on.reduce((a, r) => a + r.share, 0), h = draft.days.reduce((a, d) => a + d.h, 0), days = draft.days.filter(d => d.h).length, watch = on.filter(r => r.mode === 'watch').length * days * WATCH / 60, mine = on.filter(r => r.mode === 'me').reduce((a, r) => a + r.share, 0) || 1;
  $('#tpal').innerHTML = `<div class="pal">${on.filter(r => r.share > 0).map(r => `<div style="--c:var(--r${r.c});--t:var(--t${r.c});flex:${r.share}" title="${esc(r.name)}">${hrs(r.mode === 'watch' ? Math.min(h, days * WATCH / 60) * 60 : Math.max(0, h - watch) * 60 * r.share / mine)} ساعت</div>`).join('')}</div>`;
  $('#tsum').textContent = `جمعش می‌شه ${fa(h)} ساعت در هفته. کارها از ساعت شروع، با ۱۵ دقیقه استراحت بینشون چیده می‌شن.`;
  $('.err', dlg).textContent = sum !== 100 ? `جمع سهم‌ها الان ${fa(sum)}٪ شده.` : on.filter(r => r.mode === 'me' && r.share > 0).length > 3 ? 'بیشتر از سه مسیر برای خودت داری. یکیش رو بذار برای بعد.' : '';
  return sum;
}
function rebuild() { const w = wkOf(today()); for (const x of Object.keys(S.filled)) if (x >= w) arrange(x); ensure(); }
function moreMenu() {
  open(`<div class="in"><h2 id="dlgT">منو</h2><div class="menu">${installer || Cloud.install ? `<button type="button" class="btn" data-a="install">${ic('down')}نصب روی کامپیوتر</button>` : ''}<button type="button" class="btn" data-a="time">${ic('time')}ساعت کار و سهم هر مسیر</button>
    <button type="button" class="btn" data-a="copy">${ic('copy')}کپی وضعیت برای کلود یا چت‌جی‌پی‌تی</button><button type="button" class="btn" data-a="export">${ic('down')}گرفتن فایل پشتیبان</button><button type="button" class="btn" data-a="import">${ic('up')}باز کردن فایل پشتیبان یا فایل شروع</button><button type="button" class="btn" data-a="help">${ic('chat')}راهنما</button>${Cloud.ask ? `<button type="button" class="btn" data-a="brief">${ic('chat')}چیزهایی که دستیار از من می‌دونه</button>` : ''}</div>
    <p class="muted">${Cloud.on ? 'همه‌چیز توی حساب کلود خودت ذخیره می‌شه و روی گوشی و کامپیوتر یکیه. فقط خودت می‌بینیش.' : 'همه‌چیز فقط توی همین مرورگر ذخیره می‌شه و روی گوشی و کامپیوتر جداست. هر چند وقت یه بار پشتیبان بگیر. اگه داده‌ی مرورگر رو پاک کنی، این‌ها هم پاک می‌شن.'}</p>
    ${Cloud.on || matchMedia('(display-mode: standalone)').matches ? '' : '<p class="muted"><b>نصب:</b> توی کروم، از منوی سه‌نقطه‌ی کروم گزینه‌ی نصب برنامه یا افزودن به صفحه‌ی اصلی رو بزن.</p>'}
    <div class="foot"><span class="sp"></span><button type="button" class="btn" data-a="close">بستن</button></div></div>`);
}
function helpBox() {
  const l = [['هدف‌ها', 'هر دایره یه هدفه. بزرگ‌تر یعنی مهم‌تر، «امروز» یعنی امروز کارش چیده شده.'], ['همیشگی', 'هدفی که خط پایان نداره. درصد نداره و کارهاش بخش‌بخشه؛ هر وقت خواستی بخش تازه بهش بده.'], ['قدم', 'روی هدف بزن، بعد روی قدم. تایمر، لینک‌ها و یادداشتش همون‌جا باز می‌شن.'], ['هفته', 'خودش چیده می‌شه. کارها رو با ماوس بکش و جابه‌جا کن.'], ['ایده‌ها', 'فکر تازه رو با «+ ایده» بنویس. بعداً یا هدفش کن یا ولش کن.'], ['صورتک‌ها', 'یه پیشنهاد دارن. تا جواب ندی چیزی عوض نمی‌شه.']];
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
/* A finished goal gets a line in the results; reopening it removes the line unless a conclusion was written. */
function journal() {
  const src = {}; let made = '';
  for (const p of S.projects) if (p.status === 'done') src[p.id] = p.title;
  const step = id => !!S.steps[id];
  S.results = S.results.filter(x => !x.src || src[x.src] || x.r || step(x.src));
  for (const [k, t] of Object.entries(src)) if (!S.results.some(x => x.src === k)) S.results.push({ id: made = uid(), at: today(), t, r: '', src: k });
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
  return [`وضعیت همو استودیو، ${jy(today())}`, `ساعت این هفته: ${hrs(m)} (کف ۱۴، متوسط ۲۸، خوب ۳۵)`, `ایده‌های کنار گذاشته: ${S.ideas.filter(x => x.s === 'wait').map(x => x.t).join('؛ ') || 'هیچی'}`, `نتیجه‌ها: ${S.results.map(x => `${x.t}${x.r ? ` (${x.r})` : ''}`).join('؛ ') || 'هنوز هیچی'}`, `مسیر: ${fa(total())}٪، مرحله‌ی ${fa(PATH.phases.indexOf(curPhase()) + 1)}، قدم فعلی: ${curStep()?.t || 'تموم شده'}`, 'سهم‌ها:', ...S.routes.map(r => `- ${r.name}: ${r.mode === 'later' ? 'برای بعد' : `${fa(r.share)}٪${r.mode === 'watch' ? ' نظارت' : ''}، این هفته ${hrs(bs.filter(b => b.route === r.id).reduce((a, b) => a + worked(b), 0))} ساعت`}`), 'هدف‌ها:', ...S.projects.filter(p => p.status !== 'done').map(p => `- ${p.title} (${R(p.route).name}، ${ST[p.status]}، ${dueText(p)}${asleep(p) ? '، خوابیده' : ''}): ${p.tasks.filter(t => !t.done).map(t => t.t).join('؛ ') || 'بدون کار باز'}`)].join('\n');
}

/* ---------- actions ---------- */
const mark = (b, on) => { if (S.run?.id === b.id) stopRun(); b.done = on; b.full = on && b.log < 1; if (on) b.log = Math.round(b.log); };
const ACT = {
  stop(e) { stop = e.id; render(); }, note() { noteOn = !noteOn; render(); if (noteOn) $('.sbar .nt')?.focus(); },
  tick(e) { const c = card(e.ref), u = snap(), on = c.k.includes(e.id); c.k = c.k.filter(k => k !== e.id); if (!on) { c.k.push(e.id); stopRun(); } stop = ''; commit(); toast(on ? 'برگشت.' : 'آفرین، یه ایستگاه جلو رفتی.', u); },
  ...WACT, ...BACT,
  go(e) { sel = ''; plan = null; view = e.v; render(); }, close, more: moreMenu, help: helpBox, brief: briefForm, time: () => timeForm(), late: lateList,
  start(e) { stopRun(); S.run = { id: e.id, since: Date.now() }; rang = null; const b = B(e.id); b.auto = false; commit(); }, pause() { stopRun(); commit(); },
  zero(e) { const u = snap(), b = B(e.id); if (!b) return; if (S.run?.id === b.id) S.run = null; b.log = 0; rang = null; commit(); toast('تایمر صفر شد.', u); },
  edit(e) { blockForm(B(e.id)); }, new(e) { blockForm(null, e.d); },
  del(e) { const u = snap(); if (S.run?.id === e.id) S.run = null; S.blocks = S.blocks.filter(b => b.id !== e.id); close(); commit(); toast('کار حذف شد.', u); },
  wk(e) { week = +e.n ? add(week, +e.n) : wkOf(today()); render(); }, 
  arrange(e) { const u = snap(); arrange(e.w); commit(); toast('هفته از نو چیده شد. چیزهایی که خودت گذاشتی سر جاشونن.', u); },
  mix() { const u = snap(), m = curPhase().mix; for (const r of S.routes) { r.share = m[r.id] || 0; r.mode = m[r.id] ? (r.id === 'watch' ? 'watch' : 'me') : 'later'; } rebuild(); commit(); toast('سهم‌بندی این مرحله چیده شد.', u); },
  proj(e) { projForm(e.id, e.r); }, pdel(e) { const u = snap(); S.projects = S.projects.filter(p => p.id !== e.id); for (const b of S.blocks) if (b.ref.startsWith(`t:${e.id}:`) && !b.done && b.d >= today()) { b.ref = ''; b.auto = true; } view = 'work'; close(); commit(); toast('هدف پاک شد.', u); },
  undo() { if (undoS) { S = clean(JSON.parse(undoS)); undoS = null; close(); save(); render(); toast('برگشت سر جاش.'); } },
  lateclear() { const u = snap(), d = today(); S.blocks = S.blocks.filter(b => b.done || b.d >= d || spent(b) >= 1); close(); commit(); toast('جا مونده‌ها حذف شدن.', u); },
  preset(e) { draft.days.forEach((d, i) => d.h = PRESET[e.v][i]); timeForm(true); },
  radd() { const used = draft.routes.map(r => r.c); draft.routes.push({ id: uid(), name: 'مسیر جدید', mode: 'later', share: 0, who: '', c: [1, 2, 3, 4, 5, 6].find(c => !used.includes(c)) || draft.routes.length % COLORS + 1 }); timeForm(true); },
  rdel(e) { const r = draft.routes[e.i]; if (draft.routes.length < 2 || r.id === 'learn') return void ($('.err', dlg).textContent = 'این مسیر به قدم‌های یک‌ساله وصله. به جای حذف، بذارش برای بعد.'); if (S.projects.some(p => p.route === r.id) || S.blocks.some(b => b.route === r.id && b.done)) return void ($('.err', dlg).textContent = `«${r.name}» هدف یا ساعت ثبت‌شده داره. به جای حذف، بذارش برای بعد.`); draft.routes.splice(e.i, 1); const f1 = draft.routes.find(r => r.mode !== 'later'); if (f1) balance(f1); timeForm(true); },
  async copy() { try { await navigator.clipboard.writeText(status()); close(); toast('کپی شد. حالا توی چت بچسبونش.'); } catch { open(`<div class="in"><h2 id="dlgT">وضعیت</h2><textarea rows="12" readonly>${esc(status())}</textarea><div class="foot"><span class="sp"></span><button type="button" class="btn" data-a="close">بستن</button></div></div>`); } },
  async export() { const text = JSON.stringify({ app: KEY, ...S }, null, 1), name = `hemo-studio-${today()}.json`; if (Cloud.download) { close(); return Cloud.download(name, text).then(() => toast('فایل پشتیبان دانلود شد.'), () => toast('فایل ذخیره نشد.')); } const a = document.createElement('a'), u = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1e4); close(); toast('فایل پشتیبان دانلود شد.'); },
  import() { $('#file').click(); },
  async install() { if (Cloud.install) return Cloud.install(); const p = installer; installer = null; await p.prompt(); render(); }
};
document.addEventListener('click', e => { const t = e.target.closest('[data-a]'); if (t) ACT[t.dataset.a]?.(t.dataset); else if (e.target === dlg) close(); });
document.addEventListener('change', e => {
  const t = e.target, x = t.dataset;
  if (x.c === 'done') { const u = snap(), b = B(x.id); mark(b, t.checked); commit(); if (dlg.open) lateList(); if (t.checked) toast(`ثبت شد: ${dur(worked(b))}`, u); }
  if (x.c === 'place') { const c = card(x.ref); c.k = c.k.filter(k => k !== x.id); if (t.checked) c.k.push(x.id); save(); }
  if (x.r !== undefined && x.k) { const r = draft.routes[x.r]; r[x.k] = x.k === 'share' ? Math.min(100, Math.max(0, Math.round(+t.value) || 0)) : t.value; if (x.k === 'mode' && r.mode !== 'later' && !r.share) r.share = 10; if (x.k === 'mode' || x.k === 'share') { balance(r); timeForm(true); } else timeSum(); }
  if (x.d !== undefined && x.k) { const d = draft.days[x.d]; d[x.k] = x.k === 'h' ? +t.value : t.value; if (x.k === 'h') timeForm(true); }
});
document.addEventListener('input', e => {
  const x = e.target.dataset, v = e.target.value;
  if (x.note) { card(x.ref || x.note).note = v; save(); }
  if (x.idea) { S.ideas.find(i => i.id === x.idea).n = v; save(); }
  if (x.plan !== undefined && plan) plan.l[x.plan] = v;
 });
Object.assign(ACT, {
  res(e) { resForm(e.id); }, rdelete(e) { const u = snap(); S.results = S.results.filter(x => x.id !== e.id); close(); commit(); toast('حذف شد.', u); },
  idrop(e) { const u = snap(); S.ideas.find(x => x.id === e.id).s = 'drop'; view = 'ideas'; commit(); toast('ول شد.', u); }, iback(e) { S.ideas.find(x => x.id === e.id).s = 'wait'; shelf = 'wait'; commit(); },
  gdone(e) { P(e.id).status = 'done'; P(e.id).touched = today(); commit(); },
  ask(e) { Chat.send(Chat.quick[e.i]); }, chatstop() { Chat.ctl?.abort(); }, drop() { Chat.plan = null; render(); },
  link: () => Link.form(), unlink() { Link.keep(null); Chat.ctl?.abort(); close(); render(); toast('دستیار قطع شد. کلید از این مرورگر پاک شد.'); },
  chatclear() { const u = snap(); Chat.ctl?.abort(); S.chat = []; Chat.plan = null; Chat.err = ''; commit(); toast('گفتگو پاک شد.', u); },
  apply() {
    const bad = Chat.check(Chat.plan); if (bad) { Chat.plan = null; Chat.err = 'برنامه این وسط عوض شده و این تغییرها دیگه جا نمی‌شن. دوباره ازش بخواه.'; return render(); }
    const u = snap(), re = Chat.tried.reshare; S = clean(Chat.tried); Chat.plan = null; if (re) rebuild(); commit(); toast('تغییرها انجام شد.', u);
  }
});
document.addEventListener('keydown', e => {
  const g = (e.key === 'Enter' || e.key === ' ') && e.target.closest?.('g[data-a]'); if (g) { e.preventDefault(); return ACT[g.dataset.a](g.dataset); }
  if (e.key === 'Escape' && sel && !dlg.open) return ACT.step({ ref: '' });
  if (e.target.id === 'say' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(pointer:fine)').matches) { e.preventDefault(); e.target.form.requestSubmit(); } });
const FORM = {
  ...BFORM,
  block(f, x) {
    const s = toMin(f.get('s')), m = +f.get('m'), d = f.get('d'), title = f.get('title').trim(), err = $('.err', dlg); if (!title) return;
    if (s + m > 1440) return void (err.textContent = 'از نیمه‌شب رد می‌شه. زودتر شروعش کن یا کوتاهش کن.');
    const c = clash(d, s, m, x.id); if (c) return void (err.textContent = `با «${c.title}» (${fhm(c.s)} تا ${fhm(c.s + c.m)}) تداخل داره.`);
    let b = B(x.id); if (!b) S.blocks.push(b = { id: uid(), done: false, log: 0, full: false }); Object.assign(b, { d, s, m, title, route: f.get('route'), auto: false, ref: x.ref && (title === x.was) ? x.ref : '' }); if (x.id && !!f.get('done') !== b.done) mark(b, !!f.get('done')); close(); commit();
  },
  proj(f, x) {
    let p = P(x.id); const title = f.get('title').trim(); if (!title) return; const mine = R(f.get('route')).mode !== 'watch';
    if (f.get('status') === 'doing' && p?.status !== 'doing' && mine && doingMine(S, x.id) >= 3) return void ($('.err', dlg).textContent = 'الان سه تا هدف در حال کار داری. اول یکی رو تموم کن، یا این رو بذار «بعدی».');
    if (!p) S.projects.push(p = newGoal({}));
    const old = [...p.tasks]; let part = 0; p.tasks = f.get('tasks').split('\n').map(t => t.trim().slice(0, 300)).filter(Boolean).map(t => { const i = old.findIndex(o => o.t === t); const k = i < 0 ? { id: uid(), t, done: false, part } : old.splice(i, 1)[0]; part = k.part || 0; return k; });
    Object.assign(p, { title, route: f.get('route'), status: f.get('status'), due: dueFrom(f.get('dm'), +f.get('dd')), note: f.get('note').trim(), size: +f.get('size'), kind: f.get('kind') || p.kind, forever: !!f.get('forever'), link: !!f.get('link'), touched: today() }); close(); commit();
  },
  brief(f) { const u = snap(); S.brief = f.get('t').trim(); close(); commit(); toast('ذخیره شد.', u); },
  idea(f, x) { const t = f.get('t').trim(); if (!t) return; S.ideas.push({ id: uid(), t, at: today(), s: 'wait', n: '' }); close(); commit(); const b = S.run && B(S.run.id); toast(b ? `رفت کنار. برگرد سر «${b.title}».` : 'رفت کنار.'); },
  res(f, x) { const t = f.get('t').trim(), r = f.get('r').trim(); if (!t) return; const o = S.results.find(k => k.id === x.id); if (o) Object.assign(o, { t, r }); else S.results.push({ id: uid(), at: today(), t, r, src: '' }); close(); commit(); toast('نتیجه ثبت شد.'); },
  join(f) { Link.connect(!!f.get('brief')).catch(() => { Link.wait = 'این‌جا نمی‌شه وصل شد. پلنر رو از آدرس اینترنتیش باز کن.'; render(); }); },
  link(f) { const id = f.get('model'); Link.keep({ ...Link.me, model: id, zdr: !!$(`option[value="${CSS.escape(id)}"]`, dlg)?.dataset.z, brief: !!f.get('brief') }); close(); render(); toast('ذخیره شد.'); },
  chat(f) { Chat.send(f.get('t')); },
  time() { if (timeSum() !== 100) return; const u = snap(); S.routes = structuredClone(draft.routes).map(r => ({ ...r, name: r.name.trim() || 'مسیر' })); S.blocks = S.blocks.filter(b => S.routes.some(r => r.id === b.route)); S.days = structuredClone(draft.days); rebuild(); close(); commit(); toast('ذخیره شد و هفته از نو چیده شد.', u); }
};
document.addEventListener('submit', e => { e.preventDefault(); FORM[e.target.dataset.f]?.(new FormData(e.target), e.target.dataset); });
/* The time setup that belongs to those goals. Routes of the file replace the old split, "gone" ones hand their goals and blocks over, own extra routes wait. */
function shares(x) {
  if (!Array.isArray(x.routes) || !x.routes.some(r => r?.share)) return; const f = clean({ routes: x.routes, days: x.days }), gone = x.gone || {};
  for (const o of [...S.projects, ...S.blocks]) if (gone[o.route]) o.route = gone[o.route];
  S.routes = [...f.routes.map(r => ({ ...r, who: S.routes.find(o => o.id === r.id)?.who || r.who })), ...S.routes.filter(o => !gone[o.id] && !f.routes.some(r => r.id === o.id)).map(o => ({ ...o, mode: 'later', share: 0 }))];
  if (Array.isArray(x.days)) S.days = f.days;
}
/* Goals of a starter file. A goal that is still in the shape an older starter file gave it (its title is in "was") gets the new shape:
   done steps and steps the user added stay, "takes" folds other old goals into it, "drops" are old untouched steps that are no longer wanted. */
function starter(x) {
  const raw = (x.projects || []).filter(p => p && typeof p === 'object'), list = clean({ routes: x.routes?.some(r => r?.share) ? x.routes : S.routes, projects: raw }).projects, map = {}; let fresh1 = 0, better = 0;
  list.forEach((n, i) => {
    const { was = [], takes = [], drops = [], mark, rest = 0 } = raw[i], o = P(n.id) || S.projects.find(p => p.title.trim() === n.title.trim() || was.includes(p.title.trim()));
    if (!o) { S.projects.push(n); fresh1++; return; }
    if ((o.id !== n.id && !was.includes(o.title.trim())) || o.status === 'done' || o.tasks.some(t => t.id === mark)) return;
    const from = takes.map(P).filter(p => p && p !== o && p.status !== 'done'), old = [o, ...from].flatMap(p => p.tasks.map(t => ({ p: p.id, t }))).filter(({ t }) => t.done || !drops.includes(t.id));
    o.tasks = n.tasks.map(t => { const k = old.findIndex(q => q.t.id === t.id || q.t.t === t.t); if (k < 0) return t; const q = old.splice(k, 1)[0]; map[`t:${n.id}:${t.id}`] = `t:${o.id}:${q.t.id}`; map[`t:${q.p}:${q.t.id}`] = `t:${o.id}:${q.t.id}`; if (t.slot && !q.t.t.startsWith(t.t)) return { ...q.t, ...(t.part && { part: t.part }) }; return { ...t, id: q.t.id, done: q.t.done, ...(q.t.at && { at: q.t.at }) }; });
    for (const q of old) { o.tasks.push({ ...q.t, part: rest }); map[`t:${q.p}:${q.t.id}`] = `t:${o.id}:${q.t.id}`; }
    for (const k of ['title', 'note', 'route', 'status', 'kind', 'size', 'link', 'forever', 'parts']) o[k] = n[k]; o.touched = today();
    S.projects = S.projects.filter(p => !from.includes(p)); for (const d of S.ideas) if (from.some(p => p.id === d.p)) d.p = o.id;
    for (const b of S.blocks) if (map[b.ref]) b.ref = map[b.ref]; for (const [k, v] of Object.entries(map)) if (k !== v && S.cards[k]) { S.cards[v] ||= S.cards[k]; delete S.cards[k]; }
    better++;
  });
  return [fresh1, better, map];
}
$('#file').addEventListener('change', e => { const file = e.target.files[0]; e.target.value = ''; if (file) openFile(file); });
addEventListener('dragover', e => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); document.body.classList.add('dropping'); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
addEventListener('drop', e => { document.body.classList.remove('dropping'); const file = e.dataTransfer?.files[0]; if (file) { e.preventDefault(); openFile(file); } });
async function openFile(file) {
  let x; try { x = JSON.parse(await file.text()); } catch { return toast('این فایل خونده نشد. فایل پشتیبان همو استودیو رو انتخاب کن.'); }
  if (x?.app !== KEY) return toast('این فایل مال همو استودیو نیست.');
  const u = snap();
  if (x.start) { /* a starter file only adds what is missing, and brings goals from an older starter file into their new shape */
    for (const k of ['ideas', 'results']) S[k].push(...clean({ [k]: x[k] })[k].filter(i => !S[k].some(o => o.id === i.id || o.t.trim() === i.t.trim())));
    if (!S.brief) S.brief = clean({ brief: x.brief }).brief;
    const [fresh1, better, map] = starter(x); if (fresh1 || better) { shares(x); rebuild(); }
    for (const [k, c] of Object.entries(clean({ cards: x.cards }).cards)) { const ref = map[k] || k; if (item(ref) && !S.cards[ref]) S.cards[ref] = c; }
    goalId = 'path'; sel = ''; view = 'work'; close(); commit(); toast(stale() ? 'این فایل قدیمیه. فایلی رو باز کن که اسمش hemo-studio-new هست.' : better ? `تموم شد، ${fa(better)} هدف به‌روز شد.` : fresh1 ? `پر شد: ${fa(fresh1)} هدف و ${fa(waiting().length)} ایده داری.` : 'همه‌ی این‌ها رو از قبل داشتی.', u);
  } else { S = clean(x); ensure(); close(); commit(); toast('پشتیبان باز شد.', u); }
}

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
dlg.addEventListener('close', () => { delete dlg.dataset.w; seat(); if (Cloud.stale) { Cloud.stale = false; render(); } });
function boot() {
  journal();
  capRun(); ensure(); retitle(); save(); render();
  setInterval(tick, 1000);
  setInterval(wake, 60000);
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(render, 80); });
}
Cloud.start().then(on => {
  if (on) return boot();
  S = load(); Link.start(); boot();
  navigator.storage?.persist?.().catch(() => { });
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
});
