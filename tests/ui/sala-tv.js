/* 1.152: el llamado del televisor dura lo que elige el consultorio y, si el equipo no puede decir nombres, anuncia con voz grabada. Uso: node tests/ui/sala-tv.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..');
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (c, t, x) => { if (!c) bad++; console.log((c ? '  ok  ' : ' MAL  ') + t + (c ? '' : ' ' + JSON.stringify(x === undefined ? '' : x))); };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  async function tv(page, cfg, voice) {
    const srv = { calls: [] }, pg = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
    await pg.addInitScript(voice => {
      window.__said = []; window.__clips = [];
      HTMLMediaElement.prototype.play = function () { if (!this.muted) window.__clips.push(this.getAttribute('src')); setTimeout(() => { if (this.onended) this.onended(); }, 40); return Promise.resolve(); };
      if (voice === 'none') { Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true }); return; }
      window.SpeechSynthesisUtterance = function (t) { this.text = t; };
      const voices = voice === 'en' ? [{ lang: 'en-US' }] : voice === 'muda' ? [] : [{ lang: 'es-AR' }];
      Object.defineProperty(window, 'speechSynthesis', { value: { speak: u => { if (u.text.trim()) window.__said.push(u.text); if (voice !== 'muda') setTimeout(() => { if (u.onstart) u.onstart(); if (u.onend) u.onend(); }, 30); }, cancel() {}, getVoices: () => voices }, configurable: true });
    }, voice);
    await pg.route('**/*', r => {
      const u = r.request().url(); if (u.startsWith('file:')) return r.continue(); const m = /\/rest\/v1\/rpc\/([a-z_]+)/.exec(u); if (!m) return r.abort();
      const res = m[1] === 'ov_sala_dev_info' ? { ok: true, kind: 'tv', cfg } : m[1] === 'ov_sala_tv' ? { ok: true, cfg, calls: srv.calls, wait: [] } : {};
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(res) });
    });
    await pg.goto('file://' + path.join(ROOT, 'sitio', ...page) + '?t=Vtok1'); await pg.waitForTimeout(900); await pg.click('body');
    const call = (room, first) => { srv.calls.push({ at: Date.now(), first: first || 'María', ini: 'P.', room }); };
    const big = () => pg.evaluate(() => (document.getElementById('call') || {}).textContent || '');
    return { pg, srv, call, big };
  }
  const wait = (p, ms) => p.waitForTimeout(ms);

  const dur = async (page, who) => {
    const t = await tv(page, { cs: 14, rp: 3, rg: 1 }, 'es'); t.call('Consultorio 3'); const t0 = Date.now();
    await wait(t.pg, 11000); ok(/María P\./.test(await t.big()), who + ': a los 11 segundos el llamado sigue en grande', await t.big());
    const said = await t.pg.evaluate(() => window.__said.filter(x => /pasá al Consultorio 3/.test(x)).length);
    ok(said === 3, who + ': dice el nombre las veces elegidas (3)', said);
    await t.pg.waitForFunction(() => /Esperá a que te llamemos/.test(document.getElementById('call').textContent), null, { timeout: 15000 });
    const s = (Date.now() - t0) / 1000; ok(s >= 13.5 && s <= 21, who + ': se saca a los 14 segundos elegidos', s);
    ok(!(await t.pg.evaluate(() => window.__clips.filter(x => !/timbre/.test(x)).length)), who + ': con voz en español no usa la grabada'); await t.pg.close();
  };
  await dur(['sala.html'], 'televisor'); await dur(['tv', 'sala.html'], 'televisor viejo');

  for (const page of [['sala.html'], ['tv', 'sala.html']]) {
    const who = page.length > 1 ? 'televisor viejo' : 'televisor';
    for (const voice of ['none', 'en', 'muda']) {
      const what = voice === 'none' ? 'sin voz propia' : voice === 'en' ? 'solo con voz en inglés' : 'con voz que no suena';
      const t = await tv(page, { cs: 8, rp: 2 }, voice); t.call('Consultorio 3'); await wait(t.pg, voice === 'muda' ? 9500 : 6500);
      const c = await t.pg.evaluate(() => window.__clips.filter(x => !/timbre/.test(x)).map(x => x.replace(/^\.\.\//, '')).join(' '));
      ok(c === 'voz/n/maria.mp3 voz/n/_p.mp3 voz/n/pasa-3.mp3 voz/n/maria.mp3 voz/n/_p.mp3 voz/n/pasa-3.mp3', who + ' ' + what + ': con la voz grabada dice el nombre, la inicial y el consultorio (2 veces)', c);
      await t.pg.close();
    }
    /* 1.166.2: un nombre que no está grabado: queda el aviso de siempre, sin nombre; con tildes y mayúsculas se encuentra igual */
    for (const [first, esperado] of [['Zzyzx', 'voz/consultorio-3.mp3'], ['MARTÍN', 'voz/n/martin.mp3 voz/n/_p.mp3 voz/n/pasa-3.mp3']]) {
      const t = await tv(page, { cs: 8, rp: 1 }, 'none'); t.call('Consultorio 3', first); await wait(t.pg, 4500);
      const c = await t.pg.evaluate(() => window.__clips.filter(x => !/timbre/.test(x)).map(x => x.replace(/^\.\.\//, '')).join(' '));
      ok(c === esperado, who + ': «' + first + '» suena así', c); await t.pg.close();
    }
  }
  const t = await tv(['sala.html'], { cs: 120, rp: 1 }, 'es'); t.call('Consultorio 1'); await wait(t.pg, 4000); t.call('Consultorio 2', 'Juan');
  await t.pg.waitForFunction(() => /Juan/.test(document.getElementById('call').textContent), null, { timeout: 14000 }); ok(true, 'televisor: si hay otro esperando, no hace falta que pasen los 2 minutos');
  t.srv.calls.length = 0; await t.pg.waitForFunction(() => /Esperá a que te llamemos/.test(document.getElementById('call').textContent), null, { timeout: 16000 }); ok(true, 'televisor: si ya pasó, se saca antes de tiempo');
  await t.pg.close();
  const falta = []; for (let n = 1; n <= 20; n++) if (!fs.existsSync(path.join(ROOT, 'sitio', 'voz', 'consultorio-' + n + '.mp3'))) falta.push(n);
  const nombres = fs.readFileSync(path.join(ROOT, 'sitio', 'voz', 'nombres.js'), 'utf8').match(/' (.*) '/)[1].split(' ');
  const sin = nombres.concat([...'abcdefghijklmnopqrstuvwxyz'].map(l => '_' + l), ['pasa', 'pasa-recepcion'], Array.from({ length: 20 }, (_, i) => 'pasa-' + (i + 1))).filter(n => !fs.existsSync(path.join(ROOT, 'sitio', 'voz', 'n', n + '.mp3')));
  ok(nombres.length > 1500 && !sin.length, 'están grabados todos los nombres del índice, las iniciales y los «pasá al consultorio»', sin.slice(0, 8));
  ok(!falta.length && fs.existsSync(path.join(ROOT, 'sitio', 'voz', 'recepcion.mp3')) && fs.existsSync(path.join(ROOT, 'sitio', 'voz', 'llamado.mp3')), 'están grabados los consultorios 1 a 20, recepción y el aviso general', falta);

  /* los tiempos se eligen en la app y le llegan al televisor */
  const pg = await (await b.newContext({ viewport: { width: 1200, height: 820 } })).newPage(), sent = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.exposeFunction('__srv', (fn, body) => { if (fn === 'ov_sala_sync') { sent.push(body.p_cfg); return { ok: true, arrived: [], acc: [], called: [] }; } return null; });
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.evaluate(() => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App; A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.sync = async () => {}; A.cloud.conf = () => ({ url: 'x', key: 'y' });
    A.cloud.api = (p, o) => window.__srv(p.split('/rpc/')[1] || '', o && o.body); A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.ownerId = 'u1'; A.cloud.lic = { sala: true }; A.acts.salaOpen(); });
  await pg.waitForTimeout(500); await pg.click('.sl-det summary:has-text("Ajustes de SalaVoz")');
  ok(await pg.$eval('input[data-k="tvSec"]', e => e.value) === '20', 'en los ajustes: de entrada el llamado dura 20 segundos');
  await pg.fill('input[data-k="tvSec"]', '45'); await pg.press('input[data-k="tvSec"]', 'Tab'); await pg.waitForTimeout(400);
  await pg.fill('input[data-k="tvRep"]', '4'); await pg.press('input[data-k="tvRep"]', 'Tab'); await pg.waitForTimeout(400);
  await pg.fill('input[data-k="tvGap"]', '5'); await pg.press('input[data-k="tvGap"]', 'Tab'); await pg.waitForTimeout(700);
  const c = sent[sent.length - 1] || {};
  ok(c.cs === 45 && c.rp === 4 && c.rg === 5, 'los tiempos elegidos se mandan al televisor', c);
  ok(!errs.length, 'sin errores', errs.slice(0, 4));
  await b.close(); process.exit(bad ? 1 : 0);
})();
