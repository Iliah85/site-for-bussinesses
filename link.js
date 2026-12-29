'use strict';
/* The assistant outside Claude: signs in to OpenRouter and talks to a free model.
   The key comes from the sign-in and stays in this browser only. It is never part of S, so it is not in backups either. */
const LK = 'hemo-studio-ai', API = 'https://openrouter.ai/api/v1';
const Link = {
  me: null, models: null, wait: '',
  read() { try { return JSON.parse(localStorage.getItem(LK)); } catch { return null; } },
  keep(v) { this.me = v; try { v ? localStorage.setItem(LK, JSON.stringify(v)) : localStorage.removeItem(LK); } catch { } Cloud.ask = v ? (m, o) => this.ask(m, o) : null; Cloud.brief = v ? !!v.brief : true; },
  async start() {
    const q = new URLSearchParams(location.search), code = q.get('code'), state = q.get('state'), old = this.read();
    if (old?.key) this.keep(old);
    if (!code && !q.has('error')) return;
    history.replaceState(null, '', location.pathname); view = 'chat';
    let p; try { p = JSON.parse(sessionStorage.getItem(LK)); sessionStorage.removeItem(LK); } catch { }
    if (!code || !p || p.state !== state) { this.wait = 'وصل نشد. یه بار دیگه دکمه رو بزن.'; return; }
    this.wait = 'دارم وصلت می‌کنم…';
    this.join(code, p).catch(() => { this.wait = 'وصل نشد. اینترنتت رو چک کن و یه بار دیگه بزن.'; }).then(() => { if (!dlg.open) render(); });
  },
  async join(code, p) {
    const r = await fetch(API + '/auth/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, code_verifier: p.v, code_challenge_method: 'S256' }) });
    const key = r.ok && (await r.json()).key; if (!key) throw 0;
    this.keep({ key, model: 'z-ai/glm-5.3:free', zdr: true, brief: p.brief }); this.wait = ''; toast('دستیار وصل شد.');
  },
  async connect(brief) {
    const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), rnd = () => b64(crypto.getRandomValues(new Uint8Array(32)));
    const v = rnd(), state = rnd(); sessionStorage.setItem(LK, JSON.stringify({ v, state, brief }));
    const c = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
    location.href = 'https://openrouter.ai/auth?' + new URLSearchParams({ callback_url: location.origin + location.pathname, code_challenge: c, code_challenge_method: 'S256', state });
  },
  page() {
    return `<div class="day"><div><h2>دستیار</h2><p>برنامه و هدف‌هات رو می‌بینه و باهات حرف می‌زنه. هنوز وصل نیست.</p></div></div>
    <section class="sheet join"><h3>وصل کردن دستیار رایگان</h3>
      <ol><li>دکمه‌ی پایین رو بزن. صفحه‌ی اپن‌روتر باز می‌شه.</li><li>اون‌جا حساب بساز یا وارد شو و اجازه بده.</li><li>خودش برمی‌گرده همین‌جا و دستیار روشن می‌شه.</li></ol>
      <p>پولی در کار نیست و لازم نیست کارت یا اعتبار اضافه کنی. سقفش روزی حدود ۵۰ درخواسته.</p>
      <p>هر بار که سؤال می‌پرسی، برنامه، هدف‌ها، ایده‌ها و نتیجه‌هات همراه سؤال فرستاده می‌شه. کلید ورودت فقط توی همین مرورگر می‌مونه.</p>
      <form data-f="join"><label class="ck"><input type="checkbox" name="brief"><span>یادداشت «چیزهایی که دستیار از من می‌دونه» رو هم بفرست</span></label>
      ${this.wait ? `<p class="err" role="status">${this.wait}</p>` : ''}<button class="btn pri">وصل شو</button></form></section>`;
  },
  async list() {
    const get = u => fetch(API + u).then(r => r.json()).then(x => x.data), [all, zdr] = await Promise.all([get('/models'), get('/endpoints/zdr').catch(() => [])]), safe = new Set(zdr.map(e => e.model_id));
    this.models = all.filter(m => m.id.endsWith(':free') && !m.id.startsWith('~') && m.supported_parameters?.includes('tools') && m.context_length >= 6e4).map(m => ({ id: m.id, name: m.name.replace(/\s*\(free\)/i, ''), zdr: safe.has(m.id) })).sort((a, b) => b.zdr - a.zdr);
  },
  async form() {
    const m = this.me; if (!this.models) { try { await this.list(); } catch { this.models = null; } }
    const l = this.models || []; if (!l.some(x => x.id === m.model)) l.unshift({ id: m.model, name: m.model + (this.models ? ' (دیگه رایگان نیست)' : ''), zdr: m.zdr });
    open(`<form data-f="link"><h2 id="dlgT">تنظیم دستیار</h2>
      <label class="f"><span>مدل</span><select name="model">${l.map(x => `<option value="${esc(x.id)}" data-z="${x.zdr ? 1 : ''}" ${x.id === m.model ? 'selected' : ''}>${esc(x.name)}${x.zdr ? '، متن‌هات رو نگه نمی‌داره' : ''}</option>`).join('')}</select></label>
      <p class="muted">همه‌ی این‌ها رایگانن. اونی که جلوش ننوشته «نگه نمی‌داره» ممکنه حرف‌هات رو ذخیره کنه یا باهاش مدل آموزش بده.</p>
      <label class="ck"><input type="checkbox" name="brief" ${m.brief ? 'checked' : ''}><span>یادداشت «چیزهایی که دستیار از من می‌دونه» رو هم بفرست</span></label>
      <div class="foot"><button class="btn pri">ذخیره کن</button><button type="button" class="btn dan" data-a="unlink">قطع کن</button><span class="sp"></span><button type="button" class="btn" data-a="close">بستن</button></div></form>`);
  },
  fail(s, msg) {
    const say = s === 401 ? 'ورودت به اپن‌روتر دیگه معتبر نیست. از «تنظیم دستیار» قطعش کن و دوباره وصل شو.'
      : s === 429 && /per-day/.test(msg) ? 'سقف رایگان امروز پر شد. فردا دوباره بپرس.'
      : s === 429 || s >= 500 ? 'مدل رایگان الان شلوغه. یکی دو دقیقه دیگه بفرست یا از «تنظیم دستیار» مدل رو عوض کن.'
      : s === 404 || s === 402 ? 'این مدل الان رایگان در دسترس نیست. از «تنظیم دستیار» یکی دیگه انتخاب کن.'
      : s === 403 ? 'اپن‌روتر این درخواست رو رد کرد. شاید این مدل از کشوری که توشی در دسترس نباشه.'
      : !s ? 'به اپن‌روتر وصل نشدم. اینترنتت رو چک کن.' : 'جواب نیومد. یه بار دیگه بفرست.';
    return Object.assign(new Error(msg || say), { say });
  },
  async ask(messages, { onText, signal, tools = [] }) {
    const msgs = [...messages], tl = tools.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.inputSchema } }));
    let all = '';
    for (let round = 0; round < 3; round++) {
      const { key, model, zdr } = this.me; let r;
      try { r = await fetch(API + '/chat/completions', { method: 'POST', signal, headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ model, messages: msgs, tools: tl, stream: true, max_tokens: 4000, reasoning: { effort: 'low' }, ...(zdr && { provider: { zdr: true } }) }) }); }
      catch (e) { throw signal?.aborted ? e : this.fail(0); }
      if (!r.ok) { let m = ''; try { m = JSON.stringify(await r.json()); } catch { } throw this.fail(r.status, m); }
      let text = '', buf = '', calls = [];
      try {
        const rd = r.body.pipeThrough(new TextDecoderStream()).getReader();
        for (; ;) {
          const { done, value } = await rd.read(); buf += done ? '\n' : value;
          const lines = buf.split('\n'); buf = lines.pop();
          for (const l of lines) {
            const d = l.startsWith('data:') ? l.slice(5).trim() : ''; if (!d || d === '[DONE]') continue;
            let x; try { x = JSON.parse(d); } catch { continue; }
            if (x.error) throw this.fail(+x.error.code || 500, x.error.message);
            const g = x.choices?.[0]?.delta; if (!g) continue;
            if (g.content) { text += g.content; onText?.({ text: all + text }); }
            for (const c of g.tool_calls || []) { const k = calls[c.index || 0] ||= { id: '', type: 'function', function: { name: '', arguments: '' } }; if (c.id) k.id = c.id; if (c.function?.name) k.function.name = c.function.name; k.function.arguments += c.function?.arguments || ''; }
          }
          if (done) break;
        }
      } catch (e) { const f = e.say || signal?.aborted ? e : this.fail(0); try { f.text = all + text; } catch { } throw f; }
      all += text; calls = calls.filter(Boolean); if (!calls.length) return { text: all };
      msgs.push({ role: 'assistant', content: text || null, tool_calls: calls }); let bad = false;
      for (const c of calls) {
        let res; try { const t = tools.find(t => t.name === c.function.name); if (!t) throw new Error('Unknown tool.'); res = await t.execute(JSON.parse(c.function.arguments || '{}')); } catch (e) { bad = true; res = 'Error: ' + e.message; }
        msgs.push({ role: 'tool', tool_call_id: c.id, content: String(res) });
      }
      /* The proposal is on screen; a second request only to say so would waste the daily limit. */
      if (!bad) return { text: all };
      if (all) all += '\n\n';
    }
    return { text: all.trim() };
  }
};
