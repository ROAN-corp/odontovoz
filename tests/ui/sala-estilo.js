/* Prueba: SalaVoz · editar el aspecto del tótem y del televisor.   Uso: node tests/ui/sala-estilo.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 900, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove());
    const A = window.App, S = A.S, $ = q => document.querySelector(q), q = {}, g = n => new Promise(r => setTimeout(r, n));
    q.fn = typeof A.acts.salaStyleOpen === 'function' && !!A.modalFns.salaStyle;
    A.acts.salaStyleOpen({ getAttribute: () => 'totem' }); await g(200);
    q.abre = S.modal && S.modal.type === 'salaStyle' && /Aspecto del tótem/.test(document.body.innerText);
    A.acts.ssMode({ getAttribute: () => 'grad' }); await g(100);
    q.campos = !!$('#ssC1') && !!$('#ssC2') && !!$('#ssDir') && !!$('#ssAcc');
    $('#ssC1').value = '#ffffff'; $('#ssC2').value = '#cfe8ff'; A.ins.ssIn(); await g(50);
    q.vista = /linear-gradient/.test(($('#ssPrev') || {}).getAttribute('style') || '');
    let pushed = 0; A.salaSync = () => { pushed++; }; A.acts.salaOpen = () => {};
    A.acts.ssSave(); const st = (A.CFG.sala || {}).st;
    q.guarda = st && st.totem && st.totem.mode === 'grad' && st.totem.c1 === '#ffffff' && st.totem.c2 === '#cfe8ff'; q.manda = pushed > 0;
    A.acts.salaStyleOpen({ getAttribute: () => 'tv' }); await g(100);
    q.tv = S.modal.kind === 'tv' && S.modal.st.mode === 'def';
    A.acts.ssMode({ getAttribute: () => 'dark' }); A.acts.ssSave(); q.dos = (A.CFG.sala.st || {}).tv.mode === 'dark' && (A.CFG.sala.st || {}).totem.mode === 'grad';
    A.acts.salaStyleOpen({ getAttribute: () => 'tv' }); A.acts.ssReset(); q.reset = !(A.CFG.sala.st || {}).tv && !!(A.CFG.sala.st || {}).totem;
    return q;
  });
  Object.keys(r).forEach(k => ok(k, r[k]));
  /* la pantalla del tótem y del televisor aplican el aspecto */
  const mk = async (kind, st) => {
    const p = await (await b.newContext({ viewport: { width: 1024, height: 768 } })).newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.route('**/*', rt => { const u = rt.request().url(); if (u.startsWith('file:')) return rt.continue(); const m = /\/rpc\/([a-z_]+)/.exec(u); const fn = m && m[1]; rt.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(fn === 'ov_sala_dev_info' ? { ok: true, kind, cfg: { t: 'X', st } } : fn === 'ov_sala_tv' ? { ok: true, wait: [], calls: [], seq: 0, cfg: { t: 'X', st } } : { ok: true }) }); });
    await p.goto('file://' + path.join(ROOT, 'sitio', 'sala.html') + '?t=' + (kind === 'tv' ? 'V' : 'T') + 'x'); await p.waitForTimeout(700);
    return p;
  };
  const css = (p, v) => p.evaluate(n => document.documentElement.style.getPropertyValue(n).trim(), v);
  const t1 = await mk('totem', { totem: { mode: 'light' } }); ok('tótem blanco: fondo claro y letra oscura', (await css(t1, '--bg')) === '#f2f6f5' && (await css(t1, '--fg')) === '#0f2a2b');
  const t2 = await mk('totem', { totem: { mode: 'grad', c1: '#112233', c2: '#445566', dir: 'v' } }); ok('tótem degradé: usa los dos colores', /linear-gradient\(180deg, #112233, #445566\)/.test(await css(t2, '--bg')) && (await css(t2, '--fg')) === '#ffffff');
  const t3 = await mk('totem', { tv: { mode: 'dark' } }); ok('el aspecto del televisor no cambia el tótem', (await css(t3, '--bg')) === '');
  const t4 = await mk('tv', { tv: { mode: 'solid', c1: '#fafafa', acc: '#aa0000' } }); ok('televisor: color liso claro con acento propio', (await css(t4, '--bg')) === '#fafafa' && (await css(t4, '--sun')) === '#aa0000' && (await css(t4, '--accink')) === '#ffffff');
  ok('sin errores de JS', !errs.length, errs.join('|'));
  R.forEach(([n, c, d]) => console.log((c ? 'OK  ' : 'MAL ') + n + (c ? '' : ' → ' + d))); await b.close(); process.exit(R.some(x => !x[1]) ? 1 : 0);
})();
