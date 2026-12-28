/* Centro en red: cuenta solo de administración y aviso si no figura como centro.   Uso: node tests/ui/centro-soloadm.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 390, height: 900 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.exposeFunction('__srv', (fn) => { if (fn === 'ov_cag_who') return 'c1'; if (fn === 'ov_cag_list') return { ok: true, code: 'CT', name: 'Centro T', dentists: [], days: {} }; if (fn === 'ov_center_profile_get') return { name: 'Centro T', profile: {} }; return null; });
  const r = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, o = {}, w = ms => new Promise(r => setTimeout(r, ms)), q = s => document.querySelector(s);
    A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.session = { user: { id: 'u1', email: 'centro@x.com' }, access_token: 'x', expires_at: 9e9 }; A.cloud.ownerId = 'u1'; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    let sinCentro = true;   /* la primera vez, una cuenta que no figura como centro */
    A.cloud.api = (p, opt) => (sinCentro && /ov_cag_who/.test(p) ? Promise.resolve(null) : window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', opt && opt.body));
    A.refresh(); await w(300);
    A.centroInfo = () => ({ center: null, link: null }); A.acts.cagOpen(); await w(500);
    o.diag = /No aparecen las opciones/.test(document.body.innerText) && /centro@x\./.test(document.body.innerText);
    sinCentro = false; A.centroInfo = () => ({ center: { code: 'CT', name: 'Centro T', links: [] } }); A.acts.cagOpen(); await w(500);
    /* 1.163: el profesional de relleno de la cuenta del centro no se publica ni se muestra como alguien */
    const real0 = A.PROS.slice(), sched = { 1: [[540, 780]], 2: [[540, 780]], 3: [[540, 780]], 4: [[540, 780]], 5: [[540, 780]] };
    A.PROS.length = 0; A.PROS.push({ id: 'pr1', name: 'Profesional', short: 'Profesional', spec: 'Odontología general', color: 'var(--pc1)', blank: true, slot: 30, types: [], sched });
    o.relleno = A.tnPubData().pros.length + ':' + JSON.stringify(A.tnPubData().slots).indexOf('pr1');
    o.cfgTxt = (() => { A.S.modal = null; A.acts.openSettings ? A.acts.openSettings() : A.acts.cfgOpen && A.acts.cfgOpen(); if (!A.S.modal) return ''; A.S.modal.tab = 'pros'; A.renderModal(); return document.body.innerText.replace(/\s+/g, ' '); })();
    A.PROS.push({ id: 'pr9', name: 'Dra. Socia', short: 'Socia', spec: 'Odontología', color: 'var(--pc2)', blank: true, custom: true, slot: 30, types: [], sched });
    o.conSocia = A.tnPubData().pros.map(p => p.name).join(',');
    A.CFG.ctrSoloAdm = true; o.conCasilla = A.tnPubData().pros.length; delete A.CFG.ctrSoloAdm;
    A.S.modal = null; A.renderModal(); A.PROS.length = 0; real0.forEach(p => A.PROS.push(p)); A.acts.cagOpen(); await w(300);
    q('[data-act="cagTab"][data-t="agenda"]').click(); await w(300);
    o.conPro = /De la cuenta del centro/.test(document.body.innerText) || !!document.querySelector('.cag-own');
    (q('[data-act="cagTab"][data-t="perfil"]') || (q('[data-act="cagTab"][data-t="inicio"]').click(), q('[data-act="cagTab"][data-t="perfil"]'))).click(); await w(500);
    const cb = q('input[data-chg="ctrSoloAdm"]'); o.hayCasilla = !!cb; cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true })); await w(300);
    o.flag = !!A.CFG.ctrSoloAdm; o.body = document.body.classList.contains('ctr-soloadm');
    q('[data-act="cagTab"][data-t="agenda"]').click(); await w(400);
    o.sinPro = !/De la cuenta del centro/.test(document.body.innerText);
    A.S.tab = 'inicio'; A.acts.tab({ getAttribute: () => 'agenda' }); await w(500); o.redir = A.S.tab === 'ctrpan';
    return o;
  });
  ok('el «Profesional» de relleno de un centro no se publica en el turnero', r.relleno === '0:-1', r.relleno);
  ok('en Configuración dice que la cuenta no tiene odontólogo propio', /no tiene ningún odontólogo propio/.test(r.cfgTxt || '') && /solo de administración/.test(r.cfgTxt || ''), (r.cfgTxt || '').slice(0, 300));
  ok('un odontólogo cargado de verdad en la cuenta del centro sí se publica', r.conSocia === 'Dra. Socia', r.conSocia);
  ok('con «solo de administración» no se publica ninguno', r.conCasilla === 0, r.conCasilla);
  ok('si la cuenta no figura como centro, avisa por qué', r.diag, JSON.stringify(r));
  ok('con la casilla: sin odontólogo propio, agenda escondida y redirige', r.hayCasilla && r.flag && r.body && r.sinPro && r.redir, JSON.stringify(r));
  ok('sin errores de página', !errs.length, errs.join('|'));
  await b.close(); R.forEach(x => console.log((x[1] ? 'OK  ' : 'FALLA ') + x[0] + (x[1] ? '' : '  → ' + x[2]))); process.exit(R.every(x => x[1]) ? 0 : 1);
})();
