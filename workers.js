'use strict';
/* Small workers. Plain rules, no AI and no tokens: each one looks at the planner, says one thing and offers two to four answers.
   Nothing changes until an answer is pressed, and every change can be undone from the toast. */
const Workers = {
  who: { ideas: ['مسئول ایده‌ها', 'r3'], week: ['برنامه‌ریز', 'r1'], work: ['پیگیر هدف‌ها', 'r2'], log: ['پیگیر هدف‌ها', 'r2'] },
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
  /* One sentence on the ideas shelf: the ripest idea, or patience. */
  ideas() {
    const [b] = this.best(), n = waiting().length;
    if (this.quiet('ideas') || !b) return this.line('ideas', n ? 'هیچ‌کدوم هنوز پخته نیست، صبر می‌کنم.' : 'ایده‌ای منتظر نیست.');
    return this.line('ideas', `«${esc(b.x.t.slice(0, 60))}» آماده‌ست که هدف بشه.`, `<button type="button" class="btn alt" data-a="idea" data-id="${esc(b.x.id)}">ببینش</button>`);
  },
  verdict(x) {
    const s = this.score(x);
    if (s.n >= 1) return `${s.why.join('، ')}. من می‌گم بشه هدف${this.slots() ? '' : '، ولی اول یکی از سه هدف بازت رو تموم کن'}.`;
    return s.why.includes('خط پایان نداره') ? 'خط پایان نداره. من می‌گم فعلاً بمونه.' : 'هنوز تازه‌ست. چند روز بمونه، اگه از سرت نرفت هدفش کن.';
  },
  line(v, text, btn = '') { const [name, c] = this.who[v]; return `<div class="agent" style="--c:var(--${c})">${this.face()}<div><b>${name}</b><span>${text}</span></div>${btn}</div>`; },
  face: () => '<i class="fc"><svg viewBox="0 0 11 9" aria-hidden="true"><path d="M2 2h2v2H2zM7 2h2v2H7zM2 6h1v1H2zM3 7h5v1H3zM8 6h1v1H8z"/></svg></i>',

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
      else if (p.forever && !watch && !curTask(p)) l.push(['n-' + p.id, `«${t}» کار باز نداره. بعدیش چیه؟`, [['addstep', 'pri', 'می‌نویسم', `${id} data-n="${Math.max(0, p.parts.length - 1)}"`], ['whush', 'quiet', 'بعداً', `data-k="n-${esc(p.id)}" data-n="7"`]]]);
      else if (!p.due && !watch && !p.forever) l.push(['d-' + p.id, `«${t}» ددلاین نداره. کی تمومش کنی؟`, [['wdue', 'pri', 'دو هفته', `${id} data-n="14"`], ['wdue', '', 'یه ماه', `${id} data-n="30"`], ['proj', '', 'خودم می‌ذارم', id], ['whush', 'quiet', 'بعداً', `data-k="d-${esc(p.id)}" data-n="7"`]]]);
    }
    return l.sort((a, b) => 'sand'.indexOf(a[0][0]) - 'sand'.indexOf(b[0][0]));
  },
  log() {
    return S.results.filter(x => !x.r && !allSteps().some(s => s.id === x.src)).map(x => ['r-' + x.id, `«${esc(x.t)}» تموم شد ولی ننوشتی به چی رسیدی. جواب داد؟`, [...[['جواب داد', 'pri'], ['نصفه جواب داد', ''], ['جواب نداد', '']].map(([t, c]) => ['wres', c, t, `data-id="${esc(x.id)}" data-t="${t}"`]), ['res', 'quiet', 'خودم می‌نویسم', `data-id="${esc(x.id)}"`]]]);
  },
  list(v) { return [...this[v](), ...(v === 'work' ? this.log() : [])].filter(x => !this.quiet(x[0])); },
  count(v) { return v === 'ideas' ? +(!this.quiet('ideas') && this.best().length > 0) : v === 'week' || v === 'work' ? this.list(v).length : 0; },
  show(v) { const l = this.list(v); return l.length ? this.box(v, l[0][1], l[0][2], '', l.length - 1) : this.box(v, this.idle(v), []); },
  /* Always there, also with nothing to ask, so an empty planner doesn't look as if the workers were gone. */
  idle(v) {
    if (v === 'week') return today() < PATH.start ? `هفته‌ت از ${jd(PATH.start)} چیده شده. از اون روز، کار جا مونده یا ساعت کم رو من می‌گم.` : 'هفته‌ت مرتبه. اگه کاری جا بمونه یا از کف ساعت عقب بیفتی، خبرت می‌کنم.';
    return S.projects.length ? 'همه‌ی هدف‌ها مرتبن. اگه یکی خوابش ببره خبرت می‌کنم.' : 'هنوز هدفی نداری. اولیش رو بساز تا حواسم بهش باشه.';
  },
  box(v, text, keys, more = '', left = 0) {
    const [name, c] = this.who[v];
    return `<section class="worker ${keys.length ? '' : 'idle'}" style="--c:var(--${c})" aria-label="${name}">${this.face()}<div class="talkto"><h3 id="dlgT">${name}${left ? `<span>${fa(left)} حرف دیگه هم داره</span>` : ''}</h3><p>${text}</p>${more}${keys.length ? `<div class="opts">${keys.map(([a, k, t, x = '']) => `<button type="button" class="btn ${k}" data-a="${a}" ${x}>${t}</button>`).join('')}</div>` : ''}</div></section>`;
  }
};
const did = (msg, f) => { const u = snap(); f(); commit(); toast(msg, u); };
const WACT = {
  wlate() { did('هفته از نو چیده شد.', () => { const d = today(); S.blocks = S.blocks.filter(b => b.done || b.d >= d || spent(b) >= 1); for (const b of S.blocks) if (!b.done && b.d < d && b.id !== S.run?.id) { b.done = true; b.full = false; } arrange(wkOf(d)); }); },
  wextra() {
    const w = wkOf(today()); for (let i = 0; i < 7; i++) { const d = add(w, i); if (d < today()) continue; for (let s = Math.max(toMin(S.days[i].s), d === today() ? Math.ceil(nowMin() / 15) * 15 : 0); s <= 1320; s += 15) if (!clash(d, s, 120)) { did(`گذاشتم برای ${DAYS[i]}، ${fhm(s)}.`, () => { S.blocks.push({ id: uid(), d, s, m: 120, route: active().find(r => r.mode === 'me')?.id || S.routes[0].id, title: curStep()?.s || 'کار عقب‌مونده', ref: curStep() ? 's:' + curStep().id : '', auto: false, done: false, log: 0, full: false }); Workers.hush('floor', 4); }); return; } }
    toast('جای خالی پیدا نکردم.');
  },
  whush(e) { did('باشه، بعداً می‌گم.', () => Workers.hush(e.k, +e.n)); },
  wsteps(e) { did('قدم‌هاش رو نوشتم. هر جاش غلطه عوض کن.', () => { const p = P(e.id); p.tasks = Workers.steps(p.title).map(t => ({ id: uid(), t, done: false })); p.touched = today(); }); },
  wlater(e) { did('رفت برای بعد.', () => { const p = P(e.id); p.status = 'next'; p.touched = today(); }); }, walive(e) { did('باشه، زنده‌ست. پس این هفته یه قدمش رو بردار.', () => { P(e.id).touched = today(); }); },
  wdue(e) { const d = add(today(), +e.n); did(`ددلاینش شد ${jd(d)}.`, () => { P(e.id).due = d; }); },
  wres(e) { did('ثبت شد.', () => { S.results.find(x => x.id === e.id).r = `${e.t}.`; }); }
};
