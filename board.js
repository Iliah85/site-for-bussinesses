'use strict';
/* The drawn pages: goals as circles, the road inside a goal, the step panel, and the idea notebooks.
   A step is named by a ref: "s:<step>" on the one-year path, "t:<goal>:<task>" in any other goal, "f:<phase>" for a phase flag.
   Its note, extra links and ticked places live in S.cards[ref], so they survive any change of wording. */
const partOpen = {};
let stop = '', noteOn = false, goalId = 'path', sel = '', ideaId = '', plan = null, shelf = 'wait', jump = false;
const unit = () => Math.min(1.35, Math.max(.7, Math.min(innerHeight / 900, innerWidth / 1440)));
const isWatch = p => R(p.route).mode === 'watch';
const tDone = (p, t) => t.done && (!isWatch(p) || t.at === today());      /* a daily goal starts over every morning */
const curTask = p => p.tasks.find(t => !t.slot && !tDone(p, t));
const goalPct = p => { const l = p.tasks; return p.status === 'done' ? 100 : l.length ? Math.round(l.filter(t => t.done).length / l.length * 100) : 0; };
const refGoal = r => r?.startsWith('s:') || r?.startsWith('f:') ? 'path' : r?.split(':')[1] || '';
function item(ref) {
  const [k, a, b] = String(ref || '').split(':');
  if (k === 's') { const s = allSteps().find(s => s.id === a); return s && { ref, title: s.s, text: s.d, go: s.go, end: s.end, done: !!S.steps[a], route: 'learn' }; }
  if (k === 't') { const p = P(a), t = p?.tasks.find(t => t.id === b); return t && { ref, p, t, title: t.t, text: '', go: [], done: !!tDone(p, t), slot: t.slot, route: p.route }; }
  return null;
}
const card = ref => S.cards[ref] ||= { note: '', k: [], go: [] };
const places = it => [...it.go.map(([t, s, u, id], i) => ({ id: id || 'g' + i, t, s, u })), ...(S.cards[it.ref]?.go || []).map(g => ({ ...g, own: true }))];
/* the block the timer of this step works on: the running one, or today's first open one */
const blockOf = ref => S.run && B(S.run.id)?.ref === ref ? B(S.run.id) : onDay(today()).find(b => b.ref === ref && !b.done);
/* all the time given to a step, on every day; a daily goal counts today only */
const refBlocks = ref => { const p = item(ref)?.p; return S.blocks.filter(b => b.ref === ref && (!p || !isWatch(p) || b.d === today())); };
const refMin = ref => refBlocks(ref).reduce((a, b) => a + worked(b), 0);
const todayGoals = () => new Set([...onDay(today()).filter(b => !b.done && b.ref), ...(S.run ? [B(S.run.id)] : [])].map(b => refGoal(b?.ref)));

/* the step that waits in a goal, shown under its circle */
const nextOf = p => { if (!p) { const s = curStep(); return s && { ref: 's:' + s.id, t: s.s }; } const t = blockGoal(p) || curTask(p); return t && { ref: `t:${p.id}:${t.id}`, t: t.t }; };
/* ---------- drawing ---------- */
function wrap(t, n, max) {
  const out = ['']; for (const w of String(t).split(/\s+/)) { const l = out.at(-1); if (l && (l + ' ' + w).length > n) out.push(w); else out[out.length - 1] = l ? l + ' ' + w : w; }
  if (out.length > max) { out.length = max; out[max - 1] = out[max - 1].slice(0, n - 1) + '…'; } return out.map(l => l.length > n + 8 ? l.slice(0, n + 6) + '…' : l);
}
const G = {
  flag: '<path d="M-9 16V-17M-9-15h24l-7 8 7 8H-9" fill="none" stroke="#2c35ab" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>',
  ok: '<path d="M-12 1l8 8L13-8" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
  cur: '<path d="M-9-14L16 0-9 14z" fill="#2b0f02" stroke="#2b0f02" stroke-width="5" stroke-linejoin="round"/>',
  run: '<path d="M-8-13V13M8-13V13" stroke="#2b0f02" stroke-width="8" stroke-linecap="round"/>',
  add: '<path d="M-13 0H13M0-13V13" stroke="#5b5678" stroke-width="5" stroke-linecap="round"/>'
};
const pressable = (attrs, label) => `${attrs} tabindex="0" role="button" aria-label="${esc(label)}"`;
function node(n, x, y) {
  const big = n.k === 'cur', r = big ? 56 : 42, dash = n.k === 'add', c = { ok: ['#3a45d6', '#262f9e'], cur: ['#ff7a35', '#b84608'] }[n.k] || ['#fff', '#b9b3cf'];
  const g = n.k === 'n' ? (n.num ? `<text y="11" class="num">${fa(n.num)}</text>` : '') : `<g transform="scale(${big ? 1.3 : 1})">${G[big && S.run && B(S.run.id)?.ref === n.ref ? 'run' : n.k]}</g>`;
  return `<g class="nd ${n.k} ${n.ref && n.ref === sel ? 'sel' : ''}" transform="translate(${x} ${y})" ${n.a ? pressable(n.a, n.t) : ''}>${big || n.ref && n.ref === sel ? `<circle r="${r + 17}" fill="${big ? '#ff7a35' : '#3a45d6'}" opacity=".2"/>` : ''}
    ${dash ? `<circle class="face" r="42" fill="#e9e9fb" stroke="#8d88ab" stroke-width="4" stroke-dasharray="9 9"/>` : `<circle cy="9" r="${r}" fill="${c[1]}"/><circle class="face" r="${r}" fill="${c[0]}"/>`}${g}
    ${wrap(n.t, 20, 3).map((l, i) => `<text y="${r + 44 + i * 28}" class="cap">${esc(l)}</text>`).join('')}</g>`;
}
/* Lays nodes out in rows, right to left and back, and returns the finished drawing. */
function field(nodes, W, road, tight) {
  const cols = Math.max(2, Math.floor((W - 400) / (tight ? 200 : 325)) + 1), span = W - 420, wave = [0, 48, -8, 40], RH = tight ? 300 : 345, pts = nodes.map((n, i) => {
    const row = Math.floor(i / cols), c = i % cols, at = road && row % 2 ? cols - 1 - c : c;
    return { n, row, x: Math.round(W - 210 - span * at / (cols - 1)), y: Math.round(95 + row * RH + wave[(c + row) % 4]) };
  });
  let d = '', did = '', on = true;
  if (road && pts.length) {
    d = `M${W + 40} ${pts[0].y + 30}C${W - 60} ${pts[0].y + 30} ${W - 110} ${pts[0].y} ${pts[0].x} ${pts[0].y}`; did = d;
    pts.forEach((p, i) => {
      if (i) { const q = pts[i - 1], m = (p.x + q.x) / 2, out = q.x < W / 2 ? q.x - 225 : q.x + 225, seg = p.row === q.row ? `C${m} ${q.y} ${m} ${p.y} ${p.x} ${p.y}` : `C${out} ${q.y} ${out} ${p.y} ${p.x} ${p.y}`; d += seg; if (on) did += seg; }
      if (!['ok', 'flagok'].includes(p.n.k)) on = false;
    });
  }
  const H = (pts.length ? pts.at(-1).row : 0) * RH + (tight ? 285 : 300), u = unit();
  return `<svg class="field" viewBox="0 0 ${W} ${H}" style="height:${H * u}px" aria-label="قدم‌ها">${road ? `<path d="${d}" class="rd edge"/><path d="${d}" class="rd"/><path d="${did}" class="rd did"/><path d="${d}" class="dash"/>` : ''}${pts.map(p => node(p.n, p.x, p.y)).join('')}</svg>`;
}
const wide = () => (innerWidth - 0) / unit();

/* A goal that never ends has no percent. */
const mood = p => isWatch(p) ? 'روزی نیم ساعت' : p.forever ? 'همیشگی' : '';
/* ---------- goals: every goal is a circle, the important ones bigger ---------- */
function disc(x, y, r, title, pct, attrs, now, foot, nx) {
  const Rr = r - 9, C = 2 * Math.PI * Rr, fs = Math.round(r * (r > 200 ? .165 : r > 120 ? .175 : .19)), l = wrap(title, r > 200 ? 17 : 14, 3), h = l.length;
  return `<g class="disc" transform="translate(${x} ${y})" ${pressable(attrs, `${title}، ${foot || fa(pct) + ' درصد'}`)}><circle cy="10" r="${r}" fill="#c9c4e0"/><circle class="face" r="${r}" fill="#fff"/><circle r="${Rr}" fill="none" stroke="#e4e1f2" stroke-width="13"/>
    ${pct ? `<circle r="${Rr}" fill="none" stroke="#3a45d6" stroke-width="13" stroke-linecap="round" stroke-dasharray="${C * pct / 100} ${C}" transform="rotate(-90) scale(1 -1)"/>` : ''}
    ${l.map((t, i) => `<text y="${(i - (h - 1) / 2) * fs * 1.45 - fs * .35}" style="font-size:${fs}px;font-weight:820">${esc(t)}</text>`).join('')}${nx ? (() => { const cs = r > 200 ? 25 : r > 150 ? 20 : r > 105 ? 17 : 15, w = r > 200 ? 300 : r * 1.58, n = Math.floor(w / cs / .54), t = nx.t.length > n ? nx.t.slice(0, n - 1).trim() + '…' : nx.t, hh = cs * 2.1, y = h * fs * .72 + fs * .1; return `<g class="chip" ${pressable(`data-a="toref" data-ref="${esc(nx.ref)}"`, 'قدم بعدی: ' + nx.t)}><title>${esc(nx.t)}</title><rect x="${-w / 2}" y="${y}" width="${w}" height="${hh}" rx="${hh * .36}" fill="${now && r > 200 ? '#ff7a35' : '#dfe2ff'}"/><text y="${y + hh * .67}" style="font-size:${cs}px;font-weight:780;fill:${now && r > 200 ? '#2b0f02' : '#2c35ab'}">${esc(t)}</text></g>`; })() : ''}
    ${now ? `<g transform="translate(0 ${-r})"><rect x="-46" y="-15" width="92" height="38" rx="15" fill="#b84608"/><rect x="-46" y="-20" width="92" height="38" rx="15" fill="#ff7a35"/><text y="6" style="font-size:18px;font-weight:850;fill:#2b0f02">امروز</text></g>` : ''}</g>`;
}
function goalsPage() {
  const W = wide(), Hc = innerHeight / unit() - 96, on = todayGoals(), all = S.projects.filter(p => p.status !== 'done').map((p, i) => ({ p, i })).sort((a, b) => b.p.size - a.p.size || a.i - b.i).map(x => x.p);
  const near = all.filter(p => p.link), free = all.filter(p => !p.link), out = [], rows = [];
  const put = (p, x, y, r) => disc(x, y, r, p.title, isWatch(p) || p.forever ? 0 : goalPct(p), `data-a="goal" data-id="${esc(p.id)}"`, on.has(p.id), mood(p), nextOf(p));
  const L = { 3: 140, 2: 128, 1: 108 }, F = { 3: 168, 2: 130, 1: 98 }, room = W - 890;
  for (const p of free) { const r = F[p.size], w = 2 * r + 44, last = rows.at(-1); if (last && last.w + w <= room) { last.l.push(p); last.w += w; last.r = Math.max(last.r, r); } else rows.push({ l: [p], w, r }); }
  const freeH = rows.reduce((a, x) => a + 2 * x.r + 50, 0), nearH = near.reduce((a, p) => a + 2 * L[p.size] + 50, 0), H = Math.max(Hc, freeH + 30, nearH + 30), py = Math.min(H / 2, Hc / 2), mid = !near.length && !free.length, px = mid ? W / 2 : W - 310;
  let y = near.length === 2 ? H * .245 - L[near[0].size] : (H - nearH) / 2 + 25; const linked = near.map((p, i) => { const r = L[p.size], cy = near.length === 2 ? H * (i ? .755 : .27) : y + r; y += 2 * r + 50; return { p, r, x: W - 690, y: cy }; });
  let fy = (H - freeH) / 2 + 25; const roomL = 40;
  for (const row of rows) { let x = roomL + room / 2 + row.w / 2; for (const p of row.l) { const r = F[p.size]; x -= r + 22; out.push(put(p, x, fy + row.r, r)); x -= r + 22; } fy += 2 * row.r + 50; }
  const lk = linked.map(o => { const d = `M${px} ${py}C${px - 150} ${py + (o.y - py) * .45} ${o.x + 150} ${o.y} ${o.x} ${o.y}`; return `<path d="${d}" class="rd edge"/><path d="${d}" class="rd"/><path d="${d}" class="dash"/>`; }).join('');
  const done = S.projects.filter(p => p.status === 'done').length;
  return `<svg class="field" viewBox="0 0 ${W} ${H}" style="height:${H * unit()}px">${lk}${disc(px, py, 212, PATH.title, total(), 'data-a="goal" data-id="path"', on.has('path'), '', nextOf())}${linked.map(o => put(o.p, o.x, o.y, o.r)).join('')}${out.join('')}</svg>
    <div class="corner"><button type="button" class="btn" data-a="proj">+ هدف</button>${done ? `<button type="button" class="btn" data-a="donelist">تموم‌شده‌ها</button>` : ''}</div>${faceBtn('work')}`;
}
const faceBtn = v => { const n = Workers.count(v); return `<button type="button" class="wface" data-a="worker" data-v="${v}" style="--c:var(--${Workers.who[v][1]})" title="${Workers.who[v][0]}" aria-label="${Workers.who[v][0]}${n ? `، ${fa(n)} پیشنهاد` : ''}">${Workers.face()}${n ? `<em>${fa(n)}</em>` : ''}</button>`; };

/* ---------- inside a goal ---------- */
function goalPage() {
  const isPath = goalId === 'path', p = P(goalId); if (!isPath && !p) { goalId = 'path'; sel = ''; }
  const it = item(sel); if (it && !it.slot && places(it).length) return innerRoad(it);
  const bar = it && !it.slot ? stepBar(it) : '', side = it ? (it.slot ? stepPanel(it) : '') : sel.startsWith('f:') ? flagPanel() : '', W = side ? wide() - 540 : wide();
  const head = (t, n, x = '') => `<div class="gh"><button type="button" class="btn" data-a="go" data-v="work">برگشت</button><h2>${esc(t)}</h2><em>${n}</em><span class="sp"></span>${x}</div>`;
  let body, top;
  if (goalId === 'path') {
    const cur = curStep(), l = [{ k: 'ok', t: 'مسیر چیده شد' }]; let i = 0;
    for (const [n, ph] of PATH.phases.entries()) { for (const s of ph.steps) l.push({ ref: 's:' + s.id, num: ++i, t: s.s, k: S.steps[s.id] ? 'ok' : s === cur ? 'cur' : 'n', a: `data-a="step" data-ref="s:${s.id}"` }); l.push({ ref: 'f:' + ph.id, k: 'flag', pass: pct(ph) === 100, t: `پایان مرحله‌ی ${fa(n + 1)}`, a: `data-a="step" data-ref="f:${ph.id}"` }); }
    body = field(l.map(n => n.pass ? { ...n, k: 'flagok' } : n), W, true); top = head(PATH.title, '٪' + fa(total()));
  } else {
    const secs = p.parts.length ? p.parts : [{ t: '', road: p.kind === 'road' }], open = blockGoal(p) || curTask(p), all = p.tasks.length && p.tasks.every(t => t.done) && !isWatch(p) && !p.forever && p.status !== 'done';
    const lit = Math.min(open?.part || 0, secs.length - 1), many = secs.length > 2, shown = partOpen[p.id] ?? lit;
    body = secs.map((s, k) => {
      const mine = p.tasks.filter(t => Math.min(t.part || 0, secs.length - 1) === k), n = mine.filter(t => t.done).length, fold = many && shown !== k;
      const title = s.t ? `<h3 class="sec ${many ? 'fold' : ''}">${many ? `<button type="button" data-a="part" data-n="${k}" aria-expanded="${!fold}"><b>${esc(s.t)}</b><span>${mine.length && n === mine.length ? 'تموم شد' : `${fa(n)} از ${fa(mine.length)}`}</span></button>` : esc(s.t)}<button type="button" class="ib" data-a="partedit" data-id="${esc(p.id)}" data-n="${k}" aria-label="ویرایش ${esc(s.t)}" title="ویرایش">${ic('edit')}</button></h3>` : '';
      if (fold) return title;
      let i = 0; const l = mine.map(t => ({ ref: `t:${p.id}:${t.id}`, num: s.road ? ++i : 0, t: t.t, k: t.slot ? 'add' : tDone(p, t) ? 'ok' : t === open ? 'cur' : 'n', a: `data-a="step" data-ref="t:${esc(p.id)}:${esc(t.id)}"` }));
      l.push({ k: 'add', t: s.road ? 'قدم جدید' : 'کار جدید', a: `data-a="addstep" data-id="${esc(p.id)}" data-n="${k}"` });
      return title + field(l, W, s.road, p.parts.length > 1);
    }).join('') + (p.forever || p.parts.length ? `<button type="button" class="btn addp" data-a="partedit" data-id="${esc(p.id)}">+ بخش جدید</button>` : '');
    top = head(p.title, mood(p) || '٪' + fa(goalPct(p)), `${all ? `<button type="button" class="btn pri" data-a="gdone" data-id="${esc(p.id)}">این هدف تموم شد</button>` : ''}<button type="button" class="btn" data-a="proj" data-id="${esc(p.id)}">ویرایش</button>`);
  }
  return `${top}<div class="inside ${side ? 'open' : ''}">${side}<div class="land ${bar ? 'up' : ''}">${body}</div></div>${bar}`;
}
/* The road inside a step: its places are the stops, and the flag at the end is the step itself. */
function stopsOf(it) { const k = S.cards[it.ref]?.k || [], l = places(it), cur = it.done ? null : l.find(g => !k.includes(g.id)); return { k, l, cur }; }
function innerRoad(it) {
  const { k, l, cur } = stopsOf(it), pick = stop === 'end' ? 'end' : l.some(g => g.id === stop) ? stop : cur?.id || 'end', keep = sel;
  const nodes = l.map((g, i) => ({ ref: g.id, num: i + 1, t: g.t, k: it.done || k.includes(g.id) ? 'ok' : g === cur ? 'cur' : 'n', a: `data-a="stop" data-id="${esc(g.id)}"` }));
  nodes.push({ ref: 'end', k: it.done ? 'ok' : cur ? 'flag' : 'cur', t: it.end || 'تمام', a: 'data-a="stop" data-id="end"' });
  sel = pick; const body = field(nodes, wide(), true, nodes.length > 8); sel = keep;
  return `<div class="gh"><button type="button" class="btn" data-a="step" data-ref="">برگشت</button><h2>${esc(it.title)}</h2><em>${fa(it.done ? l.length : l.length - l.filter(g => !k.includes(g.id)).length)} از ${fa(l.length)}</em><span class="sp"></span><button type="button" class="btn" data-a="place" data-ref="${esc(it.ref)}">+ لینک</button></div><div class="inside"><div class="land up">${body}</div></div>${stepBar(it, l.find(g => g.id === pick), k)}`;
}
/* One bar for the chosen stop: its name and one orange button. */
function stepBar(it, g, k = []) {
  const ref = `data-ref="${esc(it.ref)}"`, b = blockOf(it.ref), on = b && S.run?.id === b.id, ok = g ? k.includes(g.id) : it.done, c = S.cards[it.ref] || { note: '' }, left = !g && places(it).some(x => !k.includes(x.id));
  const go = g?.u ? `href="${esc(g.u)}" target="_blank" rel="noopener"` : '';
  const main = it.done ? '' : on ? `<button type="button" class="btn" data-a="pause">توقف</button>${go ? `<a class="btn" ${go}>باز کن</a>` : ''}` : !g && places(it).length ? '' : ok ? (go ? `<a class="btn" ${go}>دوباره ببین</a>` : '') : go ? `<a class="btn pri" ${go} data-a="sstart" ${ref}>${ic('play')}شروع</a>` : `<button type="button" class="btn pri" data-a="sstart" ${ref}>${ic('play')}شروع</button>`;
  const fin = g ? (it.done ? '' : `<button type="button" class="btn ${on && !ok ? 'pri' : ''}" data-a="tick" ${ref} data-id="${esc(g.id)}">${ok ? 'هنوز تموم نشده' : 'تموم شد'}</button>`) : `<button type="button" class="btn ${on || !it.done && places(it).length && !left ? 'pri' : ''}" data-a="sdone" ${ref}>${it.done ? 'هنوز تموم نشده' : it.end ? 'مدرک رو گرفتم' : 'تموم شد'}</button>`;
  return `<section class="sbar" aria-label="${esc(g?.t || it.title)}">${noteOn ? `<textarea class="nt" data-note="${esc(it.ref)}" maxlength="4000" aria-label="یادداشت" placeholder="یادداشت">${esc(c.note)}</textarea>` : ''}<div class="rw"><div class="nm"><b>${esc(g?.t || (places(it).length ? it.end || 'تمام' : it.title))}</b><span>${esc(g ? g.s || '' : it.text || '')}</span></div><button type="button" class="clk" data-a="tset" ${ref} title="عوض کردن زمان"><strong data-total="${esc(it.ref)}">${clockOf(refMin(it.ref))}</strong></button>${g?.own ? `<button type="button" class="ib" data-a="placedel" ${ref} data-id="${esc(g.id)}" aria-label="حذف این ایستگاه" title="حذف">${ic('x')}</button>` : ''}${it.done ? '' : `<button type="button" class="ib" data-a="plan" ${ref} aria-label="زمان‌بندی" title="زمان‌بندی">${ic('cal')}</button>`}<button type="button" class="ib ${c.note ? 'has' : ''}" data-a="note" aria-label="یادداشت" title="یادداشت" aria-pressed="${noteOn}">${ic('edit')}</button>${main}${fin}</div></section>`;
}
/* in a goal without order, the task that is planned for today or running is the lit one */
const blockGoal = p => { const b = S.run && refGoal(B(S.run.id)?.ref) === p.id ? B(S.run.id) : onDay(today()).find(b => !b.done && refGoal(b.ref) === p.id), t = b && item(b.ref)?.t; return t && !tDone(p, t) ? t : null; };
/* an empty slot asks what goes in it */
function stepPanel(it) {
  const close = '<button type="button" class="xx" data-a="step" data-ref="">بستن</button>', ref = `data-ref="${esc(it.ref)}"`;
  return `<section class="side">${close}<h2>${esc(it.title)}</h2><p>هنوز انتخابش نکردی.</p><form data-f="slot" ${ref}><label class="f"><span>اسمش چیه؟</span><input name="t" maxlength="300" required autocomplete="off"></label><button class="btn pri">همین باشه</button></form></section>`;
}
function flagPanel() {
  const ph = PATH.phases.find(x => 'f:' + x.id === sel), n = PATH.phases.indexOf(ph); if (!ph) return '';
  return `<section class="side"><button type="button" class="xx" data-a="step" data-ref="">بستن</button><h2>مرحله‌ی ${fa(n + 1)}: ${esc(ph.title)}</h2><p>این مرحله وقتی تمومه که این رو داشته باشی:</p><p class="goalof">${esc(ph.proof)}</p><p>${fa(ph.steps.filter(s => S.steps[s.id]).length)} از ${fa(ph.steps.length)} قدم تموم شده. دیرترین وقتش ${jd(ph.to)}ه.</p>${ph === curPhase() ? mixHint() : ''}</section>`;
}

/* ---------- ideas: a shelf of notebooks ---------- */
const INK = [['#3a45d6', '#262f9e'], ['#ff9a63', '#c65a1c'], ['#8f97ff', '#5e67d8']];
function ideasPage() {
  const l = shelf === 'wait' ? waiting() : S.ideas.filter(x => x.s !== 'wait').reverse();
  return `<div class="ih"><div class="tb" role="group">${[['wait', 'منتظر'], ['done', 'تکلیفش روشن شد']].map(([k, t]) => `<button type="button" data-a="shelf" data-v="${k}" aria-pressed="${shelf === k}">${t}</button>`).join('')}</div>${shelf === 'wait' ? Workers.ideas() : ''}</div>
    <div class="shelf">${shelf === 'wait' ? '<button type="button" class="bk nw" data-a="newidea" aria-label="ایده‌ی جدید"><b>+</b></button>' : ''}${l.map((x, i) => { const c = INK[(i + Math.floor(i / 6)) % 3]; return `<button type="button" class="bk" style="--c:${c[0]};--d:${c[1]}" data-a="idea" data-id="${esc(x.id)}" title="${esc(x.t)}"><span><b>${esc(x.t.length > 44 ? x.t.slice(0, 42) + '…' : x.t)}</b></span>${x.s === 'wait' ? '' : `<small>${x.s === 'goal' ? 'شد هدف' : 'ول شد'}</small>`}</button>`; }).join('')}</div>${shelf === 'done' && !l.length ? '<p class="empty">هنوز تکلیف هیچ ایده‌ای روشن نشده.</p>' : ''}`;
}
function ideaPage() {
  const x = S.ideas.find(i => i.id === ideaId); if (!x) { view = 'ideas'; return ideasPage(); }
  const id = `data-id="${esc(x.id)}"`, step = plan?.id === x.id, rings = `<div class="spi" aria-hidden="true">${'<i></i>'.repeat(9)}</div>`, label = `<h2 class="lb ${x.t.length > 26 ? 'small' : ''}">${esc(x.t)}</h2>`;
  const right = step ? `<ol class="stp">${plan.l.map((t, i) => `<li><i>${fa(i + 1)}</i><input data-plan="${i}" value="${esc(t)}" maxlength="200" autocomplete="off" aria-label="قدم ${fa(i + 1)}" placeholder="قدم ${fa(i + 1)}"></li>`).join('')}${plan.l.length < 12 ? '<li><button type="button" class="ad" data-a="planadd"><i>+</i>قدم بعدی</button></li>' : ''}</ol>`
    : `<textarea class="body" data-idea="${esc(x.id)}" maxlength="4000" aria-label="توضیح ایده" placeholder="هر چی درباره‌ش به ذهنت می‌رسه بنویس">${esc(x.n)}</textarea>`;
  const left = step ? `<h3>قدم‌هاش ترتیب داره؟</h3><div class="ch"><button type="button" data-a="planroad" data-v="1" aria-pressed="${plan.road}"><svg viewBox="0 0 200 70" aria-hidden="true"><path d="M170 17C140 17 130 36 100 36S60 48 30 48" fill="none" stroke="#fff" stroke-width="16" stroke-linecap="round"/><circle cx="170" cy="17" r="13" fill="#ff7a35"/><circle cx="100" cy="36" r="11" fill="#3a45d6"/><circle cx="30" cy="48" r="11" fill="#3a45d6"/></svg>آره، جاده بشه</button><button type="button" data-a="planroad" data-v="" aria-pressed="${!plan.road}"><svg viewBox="0 0 200 70" aria-hidden="true"><circle cx="160" cy="24" r="13" fill="#8f97ff"/><circle cx="110" cy="48" r="13" fill="#8f97ff"/><circle cx="75" cy="18" r="13" fill="#8f97ff"/><circle cx="35" cy="46" r="13" fill="#8f97ff"/></svg>نه، آزاد باشه</button></div>
      <button type="button" class="btn" data-a="planask" ${plan.busy ? 'disabled' : ''}>${plan.busy ? 'دارم می‌نویسم…' : Cloud.ask ? 'دستیار قدم‌ها رو پیشنهاد بده' : 'قدم‌ها رو پیشنهاد بده'}</button><button type="button" class="btn pri" data-a="planmake">هدف رو بساز</button><p class="err" role="alert">${plan.err || ''}</p>`
    : x.s === 'wait' ? `<h3>با این ایده چیکار کنیم؟</h3><button type="button" class="btn pri" data-a="togoal" ${id}>بشه هدف</button><button type="button" class="btn" data-a="ikeep" ${id}>بمونه برای بعد</button><button type="button" class="btn" data-a="idrop" ${id}>ولش کن</button>${Workers.line('ideas', esc(Workers.verdict(x)))}`
    : `<h3>${x.s === 'goal' ? 'این ایده شد هدف.' : 'این یکی رو ول کردی.'}</h3>${x.s === 'goal' && P(x.p) ? `<button type="button" class="btn pri" data-a="goal" data-id="${esc(x.p)}">برو سر هدفش</button>` : ''}${x.s === 'drop' ? `<button type="button" class="btn" data-a="iback" ${id}>برگردون بین منتظرها</button>` : ''}`;
  return `<div class="gh"><button type="button" class="btn" data-a="${step ? 'planback' : 'go'}" data-v="ideas">برگشت</button><span class="sp"></span>${step ? '' : `<button type="button" class="btn" data-a="iname" ${id}>تغییر اسم</button>`}</div><div class="open"><div class="pg r">${label}${right}</div>${rings}<div class="pg l">${left}</div></div>`;
}
const newGoal = o => ({ id: uid(), route: Workers.home(), title: '', status: Workers.slots() ? 'doing' : 'next', due: '', note: '', touched: today(), tasks: [], kind: 'road', size: 2, link: false, forever: false, parts: [], ...o });
const small = (title, form, body, ok) => open(`<form ${form}><h2 id="dlgT">${title}</h2>${body}<p class="err" role="alert"></p><div class="foot"><span class="sp"></span><button type="button" class="btn" data-a="close">بی‌خیال</button><button class="btn pri">${ok}</button></div></form>`);
const goodUrl = u => { u = String(u || '').trim(); if (!u) return ''; try { const x = new URL(/^[a-z]+:\/\//i.test(u) ? u : 'https://' + u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? x.href : null; } catch { return null; } };
/* A finished step leaves the plan: today's worked block is closed, the rest move on to the next step. */
function settle(ref, daily) {
  if (S.run && B(S.run.id)?.ref === ref) stopRun();
  for (const b of S.blocks.filter(b => b.ref === ref && !b.done && b.d >= today())) { if (b.d === today() && (daily || spent(b) >= 1)) mark(b, true); else if (!b.auto) b.auto = true; }
}

const BACT = {
  goal(e) { close(); goalId = e.id; sel = ''; view = 'goal'; jump = true; render(); },
  step(e) { stop = ''; noteOn = false; sel = e.ref === sel ? '' : e.ref; jump = !!sel; render(); (sel ? $('.side h2') : $('.nd.cur'))?.scrollIntoView({ block: 'nearest' }); },
  toref(e) { stop = ''; noteOn = false; close(); goalId = refGoal(e.ref); sel = item(e.ref) ? e.ref : ''; view = 'goal'; jump = true; render(); },
  sstart(e) { const b = ACT.sblock(e.ref); if (b) ACT.start({ id: b.id }); },
  tset(e) { const m = Math.round(refMin(e.ref)); small('چقدر روش کار کردی؟', `data-f="tset" data-ref="${esc(e.ref)}"`, `<label class="f"><span>ساعت</span><input name="h" type="number" min="0" max="500" value="${Math.floor(m / 60)}"></label><label class="f"><span>دقیقه</span><input name="m" type="number" min="0" max="59" value="${m % 60}"></label>`, 'ذخیره کن'); },
  sblock(ref) {
    let b = blockOf(ref); const it = item(ref); if (!it) return;
    if (!b) { /* not what was planned: it takes the place of the untouched blocks it would run into */
      const s = Math.min(1425, nowMin()), m = Math.min(it.p && isWatch(it.p) ? WATCH : 60, 1440 - s), d = today();
      S.blocks = S.blocks.filter(x => !(x.auto && !x.done && !spent(x) && x.d === d && s < x.s + x.m && x.s < s + m));
      b = { id: uid(), d, s, m, route: it.route, title: it.title, ref, auto: false, done: false, log: 0, full: false }; S.blocks.push(b);
    }
    return b;
  },
  sdone(e) {
    const u = snap(), it = item(e.ref), [, a, b] = e.ref.split(':'), on = !it.done, was = curPhase(); if (on) settle(e.ref, it.p && isWatch(it.p));
    if (it.p) { const t = it.p.tasks.find(t => t.id === b); t.done = on; if (on) t.at = today(); else delete t.at; it.p.touched = today(); } else if (on) S.steps[a] = today(); else delete S.steps[a];
    if (on) sel = ''; jump = on; commit(); toast(!on ? 'دوباره باز شد.' : !it.p && pct(was) === 100 ? 'این مرحله تموم شد. مرحله‌ی بعد بازه.' : 'ثبت شد. قدم بعدی روشنه.', u);
  },
  plan(e) { const it = item(e.ref), b = S.blocks.filter(x => x.ref === e.ref && !x.done && x.d >= today()).sort((x, y) => x.d.localeCompare(y.d) || x.s - y.s)[0]; blockForm(b, today(), { title: it.title, route: it.route, ref: e.ref }); },
  place(e) { small('کجا باید بری؟', `data-f="place" data-ref="${esc(e.ref)}"`, '<label class="f"><span>اسمش</span><input name="t" maxlength="120" required autocomplete="off"></label><label class="f"><span>اون‌جا چیکار کنی؟</span><input name="s" maxlength="160" autocomplete="off"></label><label class="f"><span>لینک، اگه داره</span><input name="u" maxlength="500" dir="ltr" autocomplete="off"></label>', 'اضافه کن'); },
  placedel(e) { const u = snap(), c = card(e.ref); c.go = c.go.filter(g => g.id !== e.id); c.k = c.k.filter(k => k !== e.id); commit(); toast('حذف شد.', u); },
  addstep(e) { small('چی اضافه بشه؟', `data-f="addstep" data-id="${esc(e.id)}" data-n="${esc(e.n)}"`, '<label class="f"><span>اسمش</span><input name="t" maxlength="300" required autocomplete="off"></label>', 'اضافه کن'); },
  part(e) { const n = +e.n, cur = $('.sec [aria-expanded=true]')?.dataset.n; partOpen[goalId] = cur === e.n ? -1 : n; sel = ''; render(); },
  partedit(e) {
    const p = P(e.id), k = p.parts[e.n]; small(k ? 'ویرایش بخش' : 'بخش جدید', `data-f="part" data-id="${esc(e.id)}" data-n="${esc(e.n ?? '')}"`, `<label class="f"><span>اسمش</span><input name="t" value="${esc(k?.t || '')}" maxlength="120" required autocomplete="off"></label><label class="f"><span>کارهاش ترتیب داره؟</span><select name="road">${opt('1', 'آره، جاده', k?.road ?? true ? '1' : '')}${opt('', 'نه، آزاد', k?.road ?? true ? '1' : '')}</select></label>`, k ? 'ذخیره کن' : 'اضافه کن');
    if (k && p.parts.length > 1) $('.foot', dlg).insertAdjacentHTML('afterbegin', `<button type="button" class="btn dan" data-a="partdel" data-id="${esc(e.id)}" data-n="${esc(e.n)}">پاک کردن بخش</button>`);
  },
  partdel(e) { const u = snap(), p = P(e.id), n = +e.n; p.tasks = p.tasks.filter(t => (t.part || 0) !== n); for (const t of p.tasks) if (t.part > n) t.part--; p.parts.splice(n, 1); delete partOpen[p.id]; sel = ''; close(); commit(); toast('این بخش پاک شد.', u); },
  worker(e) { workerBox(e.v); }, donelist() { doneList(); },
  shelf(e) { shelf = e.v; render(); }, idea(e) { ideaId = e.id; plan = null; view = 'idea'; render(); },
  newidea() { small('ایده‌ی جدید', 'data-f="idea"', '<label class="f"><span>بنویسش و برگرد سر کارت</span><input name="t" id="idea" maxlength="1000" required autocomplete="off"></label>', 'ثبت ایده'); $('#idea').focus(); },
  iname(e) { const x = S.ideas.find(i => i.id === e.id); small('اسم ایده', `data-f="iname" data-id="${esc(e.id)}"`, `<label class="f"><span>اسمش</span><input name="t" value="${esc(x.t)}" maxlength="1000" required autocomplete="off"></label>`, 'ذخیره کن'); },
  ikeep() { view = 'ideas'; render(); toast('باشه، می‌مونه همون‌جا.'); },
  togoal(e) { plan = { id: e.id, l: ['', '', ''], road: true }; render(); $('[data-plan]')?.focus(); },
  planback() { plan = null; render(); }, planroad(e) { plan.road = !!e.v; render(); },
  planadd() { plan.l.push(''); render(); $$('[data-plan]').at(-1).focus(); },
  async planask() {
    const x = S.ideas.find(i => i.id === plan.id), p = plan; if (!Cloud.ask) { p.l = Workers.steps(x.t); return render(); }
    p.busy = true; p.err = ''; render();
    try {
      const r = await Cloud.ask([{ role: 'user', content: `این ایده رو به ۳ تا ۶ قدم کوتاه و عملی بشکن. هر قدم یه خط، حداکثر ۸ کلمه، فارسی خودمونی، بدون شماره و بدون هیچ توضیح دیگه.\nایده: ${x.t}\n${x.n}` }], { signal: new AbortController().signal, tools: [], cache: false, onText() { } });
      const l = r.text.split('\n').map(t => t.replace(/^[\s\d۰-۹.)*•-]+/, '').replace(/\*\*/g, '').trim()).filter(Boolean).slice(0, 8).map(t => t.slice(0, 200)); if (l.length < 2) throw 0; p.l = l;
    } catch (e) { p.l = Workers.steps(x.t); p.err = e?.say ? `${e.say} فعلاً قدم‌های آماده رو گذاشتم.` : 'دستیار جواب نداد. فعلاً قدم‌های آماده رو گذاشتم.'; }
    p.busy = false; if (plan === p && view === 'idea') render();
  },
  planmake() {
    const u = snap(), x = S.ideas.find(i => i.id === plan.id), l = plan.l.map(t => t.trim()).filter(Boolean); if (!l.length) { plan.err = 'اول حداقل یه قدم بنویس.'; return render(); }
    const p = newGoal({ title: x.t.slice(0, 300), note: x.n.slice(0, 2000), kind: plan.road ? 'road' : 'free', size: 1, tasks: l.map(t => ({ id: uid(), t, done: false, part: 0 })) });
    S.projects.push(p); x.s = 'goal'; x.p = p.id; plan = null; goalId = p.id; sel = ''; view = 'goal'; jump = true; commit(); toast(p.status === 'doing' ? 'هدف شد. اولین قدمش روشنه.' : 'هدف شد. چون سه هدف باز داری، رفت تو صف بعدی.', u);
  }
};
function workerBox(v) { open(`<div class="in">${Workers.show(v)}<div class="foot"><span class="sp"></span><button type="button" class="btn" data-a="close">بستن</button></div></div>`); dlg.dataset.w = v; }
function doneList() {
  const l = S.projects.filter(p => p.status === 'done');
  open(`<div class="in"><h2 id="dlgT">هدف‌های تموم‌شده</h2><ul class="list">${l.map(p => { const r = S.results.find(x => x.src === p.id); return `<li><div class="t"><b>${esc(p.title)}</b><span class="muted">${r?.r ? esc(r.r) : 'نتیجه‌ش رو ننوشتی'}</span></div>${r ? `<button type="button" class="btn" data-a="res" data-id="${esc(r.id)}">نتیجه</button>` : ''}<button type="button" class="btn" data-a="goal" data-id="${esc(p.id)}" data-close="1">دیدن</button></li>`; }).join('')}</ul><div class="foot"><span class="sp"></span><button type="button" class="btn" data-a="close">بستن</button></div></div>`);
}
const BFORM = {
  slot(f, x) { const t = f.get('t').trim(), it = item(x.ref); if (!t || !it) return; it.t.t = t; delete it.t.slot; it.p.touched = today(); commit(); },
  tset(f, x) {
    const u = snap(), want = Math.max(0, Math.round((+f.get('h') || 0) * 60 + (+f.get('m') || 0))); stopRun(); let left = want - refMin(x.ref);
    if (left > 0) { const b = ACT.sblock(x.ref); b.auto = false; b.log = Math.min(1440, b.log + left); }
    else for (const b of refBlocks(x.ref).reverse()) { const had = worked(b), cut = Math.min(had, -left); if (cut > 0) { b.log = had - cut; b.full = false; left += cut; } }
    close(); commit(); toast('زمان عوض شد.', u);
  },
  place(f, x) { const u = goodUrl(f.get('u')); if (u === null) return void ($('.err', dlg).textContent = 'این لینک درست نیست.'); const c = card(x.ref); if (c.go.length >= 20) return void ($('.err', dlg).textContent = 'بیست تا بسه.'); c.go.push({ id: uid(), t: f.get('t').trim() || 'لینک', s: f.get('s').trim(), u }); close(); commit(); },
  addstep(f, x) { const t = f.get('t').trim(), p = P(x.id); if (!t || !p) return; p.tasks.push({ id: uid(), t, done: false, part: +x.n || 0 }); p.touched = today(); close(); commit(); },
  part(f, x) {
    const p = P(x.id), t = f.get('t').trim(), road = !!f.get('road'); if (!t) return;
    if (x.n !== '') Object.assign(p.parts[x.n], { t, road });
    else { if (p.parts.length >= 30) return; if (!p.parts.length && p.tasks.length) p.parts.push({ t: 'کارها', road: p.kind === 'road' }); p.parts.push({ t, road }); partOpen[p.id] = p.parts.length - 1; }
    p.touched = today(); close(); commit();
  },
  iname(f, x) { const t = f.get('t').trim(); if (!t) return; S.ideas.find(i => i.id === x.id).t = t; close(); commit(); }
};
