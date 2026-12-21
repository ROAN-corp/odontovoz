/* Agenda del centro: columnas sin pisarse, guía de hora y arrastrar un turno desde el asa.   Uso: node tests/ui/centro-mover.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1760, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  const acts = []; await pg.exposeFunction('__srv', (fn, body) => {
    if (fn === 'ov_cag_act') { acts.push(body); return { ok: true }; }
    if (fn === 'ov_cag_who') return 'c1';
    if (fn === 'ov_cag_list') { const d = body.p_from, L = ['A', 'B', 'C', 'D', 'E', 'F', 'G']; return { ok: true, code: 'CT', name: 'C', dentists: L.map(x => ({ m: 'h' + x, name: 'Dr ' + x, room: x })), days: { [d]: L.map(x => ({ m: 'h' + x, i: '~h0', t: 540, d: 480, s: 'horario', n: '', w: '' })).concat([{ m: 'hA', i: 'a1', t: 600, d: 30, n: 'Paco Pérez', w: 'Control', s: 'confirmado' }]) } }; }
    if (fn === 'ov_cag_acts_list') return [];
    return null; });
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.evaluate(async () => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, w = ms => new Promise(r => setTimeout(r, ms));
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    A.cloud.api = (p, o) => window.__srv(p.split('/rpc/')[1], o && o.body); A.refresh(); await w(300); A.centroInfo = () => ({ center: { code: 'CT', name: 'C', links: [] } }); A.isSolo = () => true; A.acts.cagOpen(); await w(900); });
  const lay = await pg.evaluate(() => { const c = [...document.querySelectorAll('.cag-gw .gcol')].map(g => g.getBoundingClientRect()); let over = 0; for (let i = 1; i < c.length; i++) if (c[i].left < c[i - 1].right - 1) over++; return { n: c.length, over }; });
  const gb = await pg.evaluate(() => { const g = document.querySelector('.cag-gw .gb'), r = g.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + 40 }; });
  await pg.mouse.move(gb.x, gb.y); await pg.waitForTimeout(100);
  const hov = await pg.evaluate(p => { const h = document.querySelector('.cag-hov'); const e = document.elementFromPoint(p.x, p.y); return h ? h.textContent : 'none:' + (e ? e.tagName + '.' + e.className : 'null') + '@' + Math.round(p.y); }, gb);
  const gr = await pg.evaluate(() => { const g = document.querySelector('.cag-grip'), r = g.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await pg.mouse.move(gr.x, gr.y); await pg.mouse.down(); await pg.mouse.move(gr.x, gr.y + 30, { steps: 3 }); await pg.mouse.move(gr.x, gr.y + 28 * 2, { steps: 4 }); await pg.mouse.up(); await pg.waitForTimeout(400);
  const a = acts[0] || {};
  const good = lay.n === 7 && lay.over === 0 && /^\d\d:\d\d$/.test(hov) && a.p_act === 'mover' && a.p_data && a.p_data.start === '630' && a.p_appt === 'a1' && !errs.length;
  console.log((good ? '  ok  ' : ' MAL  ') + 'agenda del centro: columnas, guía de hora y arrastrar turno', JSON.stringify({ lay, hov, a }), errs.slice(0, 3).join(' | ')); await b.close(); process.exit(good ? 0 : 1);
})();
