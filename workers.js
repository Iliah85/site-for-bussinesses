'use strict';
/* Four small workers. Plain rules, no AI and no tokens: each one looks at the planner, says one thing and offers two to four answers.
   Nothing changes until an answer is pressed, and every change can be undone from the toast. */
const Workers = {
  st: null, /* the ideas talk in progress: { step, pick: [ids], now: [ids], for, out } */
  who: { ideas: ['مسئول ایده‌ها', 'r3'], week: ['برنامه‌ریز', 'r1'], work: ['پیگیر هدف‌ها', 'r2'], log: ['گزارشگر', 'r5'] },
  quiet(k) { return S.quiet[k] && S.quiet[k] > today(); },
  hush(k, days) { S.quiet[k] = add(today(), days); for (const x of Object.keys(S.quiet)) if (S.quiet[x] <= today()) delete S.quiet[x]; },
  mine: () => S.projects.filter(p => p.status === 'doing' && R(p.route).mode !== 'watch'),
  slots() { return Math.max(0, 3 - this.mine().length); },
  words(t) { const skip = 'سایت,هوش,مصنوعی,برای,خودم,همو,استودیو,کردن,یه,چند,های,این,اون,کار,اولین,ویدیو,کانال,بعد,هفته,دوره,تمرین'.split(','); return [...new Set(String(t).replace(/[^\u0600-\u06ffa-z0-9 ]/gi, ' ').split(/\s+/).map(w => w.length > 4 ? w.replace(/(های|ها)$/, '') : w).filter(w => w.length > 2 && !skip.includes(w)))]; },

  /* ---------- ideas ---------- */
  /* Reads an idea the way a strict friend would: did it survive a few days, does it feed the open goals or the path, does it have an end. */
  score(x) {
    const age = diff(x.at, today()), ws = this.words(x.t), why = []; let n = 0;
    const goal = S.projects.filter(p => p.status === 'doing' || p.status === 'next').find(p => this.words(p.title).some(w => ws.includes(w)));
    if (goal) { n += 2; why.push(`به «${goal.title}» کمک می‌کنه`); }
    if (PATH.phases.flatMap(p => p.steps).some(s => !S.steps[s.id] && this.words(s.t).some(w => ws.includes(w)))) { n += 1; why.push('با مسیر یک‌ساله‌ت یکیه'); }
    if (age >= 7) { n += 2; why.push(`${fa(age)} روزه از سرت نرفته`); } else if (age >= 3) { n += 1; why.push(`بعد ${fa(age)} روز هنوز هست`); } else if (age < 1) n -= 1;
    if (/کانال|استودیو|بازی|پیج|پادکست/.test(x.t)) { n -= 2; why.push('خط پایان نداره'); }
    return { x, n, why };
  },
  best() { return waiting().map(x => this.score(x)).filter(s => s.n >= 1).sort((a, b) => b.n - a.n || a.x.at.localeCompare(b.x.at)).slice(0, 2); },
  /* First steps for a new goal, by the kind of thing it is. They are only a start; the user edits them. */
  steps(t) {
    if (/ویدیو|تیزر|کلیپ|انیمیشن|ریل|شورت/.test(t)) return ['نوشتن داستانش تو دو سه جمله', 'مودبورد و فهرست صحنه‌ها', 'ساختن نسخه‌ی اول', 'نشون دادن به یه نفر و اصلاحش'];
    if (/ایجنت|اتوماسیون|خط تولید|ربات|بات/.test(t)) return ['نوشتن اینکه دقیقاً کدوم کار تکراری رو برمی‌داره', 'یه بار دستی انجامش بدم و مرحله‌ها رو بنویسم', 'ساختن کوچیک‌ترین نسخه‌ای که کار کنه', 'یه هفته استفاده و نوشتن نتیجه'];
    if (/سایت|پلنر|اپ|صفحه|فروشی/.test(t)) return ['یه جمله: برای کیه و چه مشکلی رو حل می‌کنه', 'طرح صفحه‌ی اولش', 'ساختن نسخه‌ی کوچیکی که باز بشه', 'نشون دادن به سه نفر و نوشتن حرفشون'];
    if (/کانال|پیج|پادکست/.test(t)) return ['یه جمله: برای کیه و چرا دنبالش کنن', 'ساختن سه نمونه', 'گذاشتن نمونه‌ها و نوشتن عددها', 'تصمیم: ادامه بدم یا ولش کنم'];
    return ['یه جمله: تهش قراره چی بشه', 'کوچیک‌ترین قدمی که این هفته می‌شه برداشت', 'نشون دادن به یه نفر و گرفتن نظر'];
  },
  home: () => (active().find(r => r.mode === 'me' && r.id === 'own') || active().find(r => r.mode === 'me' && r.id !== 'learn') || S.routes[0]).id,
  picking() { return view === 'ideas' && this.st?.step === 'pick'; },
  idea: id => S.ideas.find(x => x.id === id),
  sort(ids) { this.st = { step: 'sort', pick: ids, now: ids.slice(0, this.slots()) }; },
  ideas() {
    const s = this.st, all = waiting(), names = l => l.map(x => `<b>${esc(x)}</b>`).join('، ');
    if (s?.step === 'done') return this.box('ideas', s.out, [['wclose', 'pri', 'باشه']]);
    if (s) { s.pick = s.pick.filter(i => this.idea(i)?.s === 'wait'); s.now = s.now?.filter(i => s.pick.includes(i)); }
    if (!all.length) return this.box('ideas', 'الان ایده‌ای منتظر نیست. هر چی به ذهنت رسید اون بالا بنویس، من بعداً می‌گم کدوم ارزش هدف شدن داره.', []);
    if (s?.step === 'pick') return this.box('ideas', s.pick.length ? `${fa(s.pick.length)} تا انتخاب کردی: ${names(s.pick.map(i => this.idea(i).t))}` : 'خب، کدوم‌ها رو می‌خوای؟ از کارت‌های پایین انتخاب کن، حداکثر سه تا.', [...(s.pick.length ? [['wsort', 'pri', 'همین‌ها']] : []), ['wback', '', 'برگرد']]);
    if (s?.step === 'sort' && s.pick.length) {
      const rest = all.filter(x => !s.pick.includes(x.id)), later = s.pick.filter(i => !s.now.includes(i)), chip = (i, t) => `<button type="button" class="chip" data-a="wmove" data-id="${esc(i)}">${esc(this.idea(i).t)}<small>${t}</small></button>`;
      if (s.for) return this.box('ideas', `سه تا هدف باز داری و جا نیست. کدوم بره برای بعد تا «${esc(this.idea(s.for).t)}» بیاد؟`, [...this.mine().map(p => ['wswap', '', esc(p.title), `data-id="${esc(p.id)}"`]), ['wnoswap', 'quiet', 'هیچ‌کدوم']]);
      return this.box('ideas', 'این‌طوری می‌چینمشون. روی هر کدوم بزنی جاش عوض می‌شه.', [['wapply', 'pri', 'بچین'], ['wback', '', 'برگرد']], `<div class="bins"><div><h4>الان</h4>${s.now.map(i => chip(i, 'ببر برای بعدی')).join('') || '<p>جای خالی نداری</p>'}${s.out ? `<p>${esc(P(s.out)?.title)} می‌ره برای بعد</p>` : ''}</div><div><h4>بعدی</h4>${later.map(i => chip(i, 'بیار برای الان')).join('') || '<p>خالی</p>'}</div><div><h4>کنار می‌مونه</h4><p>${rest.length ? `${fa(rest.length)} ایده‌ی دیگه` : 'هیچی'}</p></div></div>`);
    }
    if (this.quiet('ideas')) return this.box('ideas', `باشه، تا ${DAYS[dow(S.quiet.ideas)]} چیزی نمی‌گم. ایده‌ها همین‌جا می‌مونن.`, [['wpickme', '', 'خودم انتخاب می‌کنم']]);
    const b = this.best(), full = this.slots() ? '' : ' الان سه هدف باز داری، پس می‌رن تو صف بعدی.';
    if (!b.length) return this.box('ideas', 'هیچ‌کدوم هنوز پخته نیست. من باشم صبر می‌کنم و می‌چسبم به هدف‌های باز.', [['wquiet', 'pri', 'باشه، صبر می‌کنم'], ['wpickme', '', 'نه، خودم انتخاب می‌کنم']]);
    return this.box('ideas', `از ${fa(all.length)} ایده، به نظرم ${b.length > 1 ? 'این دو تا هدف بشن' : 'فقط این یکی هدف بشه'}.${full}`, [['wyes', 'pri', b.length > 1 ? 'آره، همین‌ها' : 'آره، همین'], ['wpickme', '', 'نه، خودم انتخاب می‌کنم'], ['wquiet', '', 'فعلاً هیچ‌کدوم']], `<ul class="picks">${b.map(s => `<li><b>${esc(s.x.t)}</b><span>${esc(s.why.join('، '))}</span></li>`).join('')}</ul>`);
  },
  apply() {
    const s = this.st, left = waiting().length - s.pick.length, now = [], next = [];
    if (s.out) { const p = P(s.out); if (p) { p.status = 'next'; p.touched = today(); } }
    for (const i of s.pick) {
      const x = this.idea(i), on = s.now.includes(i) && this.slots() > 0, p = { id: uid(), route: this.home(), title: x.t.slice(0, 300), status: on ? 'doing' : 'next', due: '', note: '', touched: today(), tasks: this.steps(x.t).map(t => ({ id: uid(), t, done: false })) };
      S.projects.push(p); x.s = 'goal'; (on ? now : next).push(p);
    }
    retitle();
    const when = p => { const b = S.blocks.filter(b => !b.done && b.d >= today() && b.title.startsWith(p.title + ':')).sort((a, b) => a.d.localeCompare(b.d) || a.s - b.s)[0]; return b ? `، اولین وقتش ${DAYS[dow(b.d)]} ${fhm(b.s)}` : ''; };
    this.st = { step: 'done', pick: [], now: [], out: `${now.length ? `برای الان گذاشتم: ${now.map(p => `<b>${esc(p.title)}</b>${when(p)}`).join('؛ ')}. ` : ''}${next.length ? `رفت تو صف بعدی: ${next.map(p => `<b>${esc(p.title)}</b>`).join('، ')}. ` : ''}${left ? `${fa(left)} تا هم کنار موند. ` : ''}برای هر کدوم چند قدم اول رو نوشتم؛ تو صفحه‌ی هدف‌ها عوضشون کن.` };
  },

  /* ---------- the other three: a list of things to say, the first one is shown ---------- */
  week() {
    const l = [], d = today(), w = wkOf(d), late = S.blocks.filter(b => !b.done && b.d < d && b.d >= add(d, -7) && b.id !== S.run?.id), h = inWeek(w).reduce((a, b) => a + worked(b), 0) / 60;
    if (late.length) l.push(['late', `${fa(late.length)} کار جا مونده. لازم نیست جبران کنی؛ پاکشون کنم و بقیه‌ی هفته رو از نو بچینم؟`, [['wlate', 'pri', 'آره، بچین'], ['late', '', 'اول ببینمشون'], ['whush', '', 'فردا بگو', 'data-k="late" data-n="1"']]]);
    if (dow(d) >= 3 && dow(d) < 6 && w >= PATH.start && h < 14) l.push(['floor', `${fa(Math.ceil(14 - h))} ساعت تا کف هفته مونده و ${fa(6 - dow(d))} روز وقت داری. یه کار دو ساعته‌ی اضافه بذارم؟`, [['wextra', 'pri', 'بذار'], ['whush', '', 'نه، همین بسه', 'data-k="floor" data-n="4"']]]);
    return l;
  },
  work() {
    const l = [];
    for (const p of S.projects.filter(p => p.status === 'doing')) {
      const id = `data-id="${esc(p.id)}"`, t = esc(p.title), watch = R(p.route).mode === 'watch';
      if (!p.tasks.length) l.push(['s-' + p.id, `«${t}» در حال کاره ولی یه قدم هم نداره، برای همین تو برنامه گم می‌شه. قدم‌های اولش رو من بنویسم؟`, [['wsteps', 'pri', 'بنویس', id], ['proj', '', 'خودم می‌نویسم', id], ['wlater', '', 'بذارش برای بعد', id]]]);
      else if (asleep(p)) l.push(['a-' + p.id, `«${t}» ${fa(diff(p.touched, today()))} روزه دست نخورده. زنده‌ست یا بره برای بعد؟`, [['walive', 'pri', 'زنده‌ست', id], ['wlater', '', 'بره برای بعد', id]]]);
      else if (!p.due && !watch) l.push(['d-' + p.id, `«${t}» ددلاین نداره. کی تمومش کنی؟`, [['wdue', 'pri', 'دو هفته', `${id} data-n="14"`], ['wdue', '', 'یه ماه', `${id} data-n="30"`], ['proj', '', 'خودم می‌ذارم', id], ['whush', 'quiet', 'بعداً', `data-k="d-${esc(p.id)}" data-n="7"`]]]);
    }
    return l.sort((a, b) => 'sad'.indexOf(a[0][0]) - 'sad'.indexOf(b[0][0]));
  },
  log() {
    return S.results.filter(x => !x.r).map(x => ['r-' + x.id, `«${esc(x.t)}» تموم شد ولی ننوشتی به چی رسیدی. جواب داد؟`, [...[['جواب داد', 'pri'], ['نصفه جواب داد', ''], ['جواب نداد', '']].map(([t, c]) => ['wres', c, t, `data-id="${esc(x.id)}" data-t="${t}"`]), ['res', 'quiet', 'خودم می‌نویسم', `data-id="${esc(x.id)}"`]]]);
  },
  list(v) { return this[v]().filter(x => !this.quiet(x[0])); },
  count(v) { return v === 'ideas' ? +(!this.quiet('ideas') && this.st?.step !== 'done' && waiting().length > 0 && this.best().length > 0) : this.who[v] ? this.list(v).length : 0; },
  show(v) { if (v === 'ideas') return this.ideas(); const l = this.list(v); return l.length ? this.box(v, l[0][1], l[0][2], '', l.length - 1) : this.box(v, this.idle(v), []); },
  /* Always there, also with nothing to ask, so an empty planner doesn't look as if the workers were gone. */
  idle(v) {
    if (v === 'week') return today() < PATH.start ? `هفته‌ت از ${jd(PATH.start)} چیده شده. از اون روز، کار جا مونده یا ساعت کم رو من می‌گم.` : 'هفته‌ت مرتبه. اگه کاری جا بمونه یا از کف ساعت عقب بیفتی، خبرت می‌کنم.';
    if (v === 'work') return S.projects.length ? 'همه‌ی هدف‌های در حال کار قدم و ددلاین دارن. اگه یکی خوابش ببره خبرت می‌کنم.' : 'هنوز هدفی نداری. اولیش رو بساز تا حواسم به قدم‌ها و ددلاینش باشه.';
    return S.results.length ? 'همه‌ی نتیجه‌ها ثبت شده. کار بعدی که تموم شد، می‌پرسم جواب داد یا نه.' : 'هنوز کاری تموم نشده. اولین هدف که تموم شد، می‌پرسم جواب داد یا نه.';
  },
  box(v, text, keys, more = '', left = 0) {
    const [name, c] = this.who[v];
    return `<section class="worker ${keys.length ? '' : 'idle'}" style="--c:var(--${c})" aria-label="${name}"><div class="face"><svg viewBox="0 0 11 9" aria-hidden="true"><path d="M2 2h2v2H2zM7 2h2v2H7zM2 6h1v1H2zM3 7h5v1H3zM8 6h1v1H8z"/></svg></div><div class="talkto"><h3>${name}${left ? `<span>${fa(left)} حرف دیگه هم داره</span>` : ''}</h3><p>${text}</p>${more}${keys.length ? `<div class="opts">${keys.map(([a, k, t, x = '']) => `<button type="button" class="btn ${k}" data-a="${a}" ${x}>${t}</button>`).join('')}</div>` : ''}</div></section>`;
  }
};
const did = (msg, f) => { const u = snap(); f(); commit(); toast(msg, u); };
const WACT = {
  wyes() { Workers.sort(Workers.best().map(s => s.x.id)); render(); }, wpickme() { Workers.st = { step: 'pick', pick: [], now: [] }; render(); },
  wpick(e) { const s = Workers.st, i = s.pick.indexOf(e.id); if (i >= 0) s.pick.splice(i, 1); else if (s.pick.length < 3) s.pick.push(e.id); else return toast('سه تا بسه. اول یکی رو بردار.'); const y = $('#main').scrollTop; render(); $('#main').scrollTop = y; $(`[data-a=wpick][data-id="${e.id}"]`)?.focus({ preventScroll: true }); },
  wsort() { Workers.sort([...Workers.st.pick]); render(); $('#main').scrollTop = 0; }, wback() { Workers.st = null; render(); }, wclose() { Workers.st = null; render(); },
  wquiet() { did('باشه. یه هفته چیزی نمی‌گم.', () => { Workers.st = null; Workers.hush('ideas', 7); }); },
  wmove(e) { const s = Workers.st, free = Workers.slots() + (s.out ? 1 : 0); if (s.now.includes(e.id)) { s.now = s.now.filter(i => i !== e.id); if (s.out && s.now.length <= Workers.slots()) s.out = ''; } else if (s.now.length < free) s.now.push(e.id); else if (s.out) return toast('یکی رو جابه‌جا کردی، بسه. اول همون رو تموم کن.'); else if (Workers.mine().length) s.for = e.id; render(); },
  wswap(e) { const s = Workers.st; s.out = e.id; s.now.push(s.for); s.for = ''; render(); }, wnoswap() { Workers.st.for = ''; render(); },
  wapply() { did('چیده شد.', () => Workers.apply()); },
  wlate() { did('هفته از نو چیده شد.', () => { const d = today(); S.blocks = S.blocks.filter(b => b.done || b.d >= d || spent(b) >= 1); for (const b of S.blocks) if (!b.done && b.d < d && b.id !== S.run?.id) { b.done = true; b.full = false; } arrange(wkOf(d)); }); },
  wextra() {
    const w = wkOf(today()); for (let i = 0; i < 7; i++) { const d = add(w, i); if (d < today()) continue; for (let s = Math.max(toMin(S.days[i].s), d === today() ? Math.ceil(nowMin() / 15) * 15 : 0); s <= 1320; s += 15) if (!clash(d, s, 120)) { did(`گذاشتم برای ${DAYS[i]}، ${fhm(s)}.`, () => { S.blocks.push({ id: uid(), d, s, m: 120, route: active().find(r => r.mode === 'me')?.id || S.routes[0].id, title: curStep()?.t || 'کار عقب‌مونده', auto: false, done: false, log: 0, full: false }); Workers.hush('floor', 4); }); return; } }
    toast('جای خالی پیدا نکردم.');
  },
  whush(e) { did('باشه، بعداً می‌گم.', () => Workers.hush(e.k, +e.n)); },
  wsteps(e) { did('قدم‌هاش رو نوشتم. هر جاش غلطه عوض کن.', () => { const p = P(e.id); p.tasks = Workers.steps(p.title).map(t => ({ id: uid(), t, done: false })); p.touched = today(); }); },
  wlater(e) { did('رفت برای بعد.', () => { const p = P(e.id); p.status = 'next'; p.touched = today(); }); }, walive(e) { did('باشه، زنده‌ست. پس این هفته یه قدمش رو بردار.', () => { P(e.id).touched = today(); }); },
  wdue(e) { const d = add(today(), +e.n); did(`ددلاینش شد ${jd(d)}.`, () => { P(e.id).due = d; }); },
  wres(e) { did('ثبت شد.', () => { S.results.find(x => x.id === e.id).r = `${e.t}.`; }); }
};
