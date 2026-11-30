/* Prueba de la elección entre WhatsApp y WhatsApp Business: en Android (intent con el paquete de cada uno) y en iPhone (esquema propio de cada uno).
   Uso: node tests/ui/whatsapp.js    Necesita: npm i --no-save playwright */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const UA = { android: 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36', ios: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) });
  for (const k of ['android', 'ios']) {
    const ctx = await b.newContext({ userAgent: UA[k], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), pg = await ctx.newPage();
    await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
    const res = await pg.evaluate(async () => {
      document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App; A.S.modal = null; const out = {}, url = 'https://wa.me/5492984000000?text=' + encodeURIComponent('Hola, confirmá tu turno');
      localStorage.removeItem('odontovoz.waApp'); A.waOpen(url); await new Promise(r => setTimeout(r, 300)); out.pregunta = !!document.getElementById('waPick') && /WhatsApp Business/.test(document.getElementById('waPick').innerText);
      const biz = document.querySelector('#waPick [data-wp="biz"]'); if (biz) biz.click(); await new Promise(r => setTimeout(r, 300)); out.bizUrl = A._waLast || '';
      localStorage.setItem('odontovoz.waApp', 'wa'); A._waLast = ''; A.waOpen(url); await new Promise(r => setTimeout(r, 300)); out.waUrl = A._waLast || '';
      A.S.modal = null; A.acts.waCfg(); out.cfg = /WhatsApp Business/.test(document.body.innerText) && !!document.querySelector('[data-act="waSet"][data-v="biz"]'); return out;
    });
    ok(k + ': pregunta con cuál WhatsApp (común o Business)', res.pregunta);
    if (k === 'android') { ok('Android: WhatsApp Business abre el paquete com.whatsapp.w4b', /com\.whatsapp\.w4b/.test(res.bizUrl), res.bizUrl); ok('Android: WhatsApp común abre com.whatsapp', /package=com\.whatsapp;/.test(res.waUrl), res.waUrl); }
    else { ok('iPhone: WhatsApp Business abre whatsapp-business://', /^whatsapp-business:\/\/send\?phone=5492984000000&text=/.test(res.bizUrl), res.bizUrl); ok('iPhone: WhatsApp común abre whatsapp://', /^whatsapp:\/\/send\?phone=5492984000000&text=/.test(res.waUrl), res.waUrl); }
    ok(k + ': Ajustes permite elegir WhatsApp Business', res.cfg); await ctx.close();
  }
  /* PC: «misma pestaña» (no abre pestañas y al volver deja todo como estaba) */
  { const pg = await b.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; pg.on('pageerror', e => errs.push(e.message)); const popups = []; pg.context().on('page', p => { if (p !== pg) popups.push(p); });
    await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
    await pg.evaluate(() => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); localStorage.setItem('odontovoz.waPc', 'same'); const A = window.App; A.S.tab = 'pacientes'; A.S.modal = { type: 'waCfg' }; A.renderModal(); });
    await pg.evaluate(() => { try { window.App.waOpen('https://wa.me/5492984000000?text=hola'); } catch (e) { /* la navegación se corta */ } }).catch(() => {}); await pg.waitForTimeout(700);
    ok('PC «misma pestaña»: no abre pestañas nuevas', popups.length === 0, popups.length);
    await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(3200);
    const st = await pg.evaluate(() => ({ tab: window.App.S.tab, modal: window.App.S.modal && window.App.S.modal.type }));
    ok('al volver deja la pantalla y la ventana como estaban', st.tab === 'pacientes' && st.modal === 'waCfg', JSON.stringify(st)); await pg.close(); }
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  console.log(mal ? '\nFALLÓ' : '\ntodo bien (' + R.length + ' controles)'); process.exit(mal ? 1 : 0);
})();
