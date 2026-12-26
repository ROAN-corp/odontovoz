/* Centro en red: la tira de días muestra cuántos turnos hay en cada uno, no solo en el que se está mirando.   Uso: node tests/ui/centro-tira.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (name, cond, extra) => { console.log((cond ? '  ok  ' : ' MAL  ') + name + (cond ? '' : ' ' + JSON.stringify(extra))); if (!cond) bad++; };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.addInitScript(() => { window.WebSocket = class { constructor() { this.readyState = 3; } close() {} send() {} addEventListener() {} }; });
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  /* turnos de prueba a N días de hoy: hoy 2, +4 días 22, +12 días 1, +40 días 3; además todos los días vienen marcas de horario */
  const PLAN = { 0: 2, 4: 22, 12: 1, 40: 3 }, calls = [];
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  await pg.exposeFunction('__srv', (fn, body) => {
    if (fn === 'ov_cag_who') return 'c1';
    if (fn !== 'ov_cag_list') return null;
    calls.push(body);
    if ((new Date(body.p_to) - new Date(body.p_from)) / 864e5 > 31) return { error: 'Fechas inválidas' };
    const days = {};
    for (let i = -45; i <= 120; i++) {
      const k = day(i); if (k < body.p_from || k > body.p_to) continue;
      days[k] = [{ m: 'h1', i: '~h0', t: 540, d: 480, n: '', w: '', s: 'horario' }];
      for (let j = 0; j < (PLAN[i] || 0); j++) days[k].push({ m: 'h1', i: i + '-' + j, t: 540 + j * 15, d: 15, n: 'Paciente ' + j, w: '', s: 'confirmado' });
    }
    return { ok: true, code: 'CT', name: 'Centro T', dentists: [{ m: 'h1', name: 'Dra Ana', room: '1' }], days };
  });
  await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, w = ms => new Promise(r => setTimeout(r, ms));
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    A.cloud.api = async (p, opt) => { const r = await window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', opt && opt.body); if (r && r.error) throw new Error(r.error); return r; };
    A.CFG.ctrSoloAdm = true; A.refresh(); await w(300); A.centroInfo = () => ({ center: { code: 'CT', links: [] } });
    A.acts.cagOpen(); await w(800); document.querySelector('[data-act="cagTab"][data-t="agenda"]').click(); await w(300);
    A.acts.cagView({ getAttribute: () => 'grilla' }); await w(1200);
  });
  const txt = n => pg.evaluate(k => { const s = document.querySelector('#view-ctrpan .daystrip [data-d="' + k + '"] span'); return s ? s.textContent : null; }, day(n));
  const nums = async () => [await txt(0), await txt(4), await txt(12), await txt(2)];
  ok('cada día muestra sus turnos, sin contar las marcas de horario', (await nums()).join('|') === '2 t.|22 t.|1 t.|—', await nums());
  await pg.evaluate(k => document.querySelector('#view-ctrpan .daystrip [data-d="' + k + '"]').click(), day(4)); await pg.waitForTimeout(1200);
  ok('al tocar otro día los números siguen', (await nums()).join('|') === '2 t.|22 t.|1 t.|—', await nums());
  ok('nunca se piden más de 31 días juntos', calls.length > 1 && calls.every(c => (new Date(c.p_to) - new Date(c.p_from)) / 864e5 <= 31), calls.slice(-4));
  ok('sin errores de página', !errs.length, errs);
  await b.close(); process.exit(bad ? 1 : 0);
})();
