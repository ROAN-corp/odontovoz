/* Prueba del consultorio del centro dentro de la cuenta del odontólogo: se crea solo, tiene sus horarios, el turnero del centro ofrece
   solo esos horarios (el turnero propio no), y SalaVoz manda lo del centro a la sala del centro y lo demás a la propia.
   El servidor se simula.   Uso: node tests/ui/centro-loc.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const srv = { calls: [], me: { center: null, link: { center: 'c1', name: 'Archivio', room: '5', status: 'activo', sala: true } },
  rpc(fn, b) { this.calls.push({ fn, b }); if (fn === 'ov_center_me') return this.me; if (fn === 'ov_sala_sync') return { ok: true, arrived: [], acc: [] }; if (fn === 'ov_sala_call') return true; if (fn === 'ov_center_leave') { this.me = { center: null, link: null }; return null; } return null; } };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const pg = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.exposeFunction('__srv', (fn, body) => srv.rpc(fn, body));
  const r1 = await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App; A.DEMO = false; A.CFG.demo = false; A.S.setup = Object.assign(A.S.setup || {}, { type: 'solo' }); A.CFG.locs = [];
    A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.ownerId = 'u1'; A.cloud.lic = { contact_phone: '2984000000' }; A.cloud.pulled = Date.now();
    A.cloud.api = (p, op) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', op && op.body);
    const pr = A.PROS[0]; pr.sched = {}; for (let d = 0; d < 7; d++) pr.sched[d] = [[540, 720], [840, 1020]]; A.CFG.days = [0, 1, 2, 3, 4, 5, 6]; pr.extra = []; pr.freq = {};
    await A.centroLoad(); const L = A.locs(), o = { n: L.length, cen: A.CFG.centroLoc, kind: (L[1] || {}).kind, name: (L[1] || {}).name, propio: L[0] && L[0].kind };
    /* horarios: lo de siempre en el consultorio 1; la tarde, en el del centro */
    const c0 = L[0].id, c1 = L[1].id; for (let d = 0; d < 7; d++) pr.sched[d] = [[540, 720, c0], [840, 1020, c1]];
    const data = A.tnPubData(), flat = o2 => { const r = []; Object.keys(o2 || {}).forEach(d => (o2[d] || []).forEach(s => { if (s[0] === pr.id) r.push(s[1]); })); return r; };
    const sp = flat(data.slots.control), sc = flat(data.cslots && data.cslots.control);
    o.sp = sp.length > 0 && sp.every(t => t >= 540 && t < 720); o.sc = sc.length > 0 && sc.every(t => t >= 840 && t < 1020); o.hasC = !!data.cslots;
    return o;
  });
  ok('al aprobarlo, se crea solo el consultorio del centro en su agenda (y el de siempre pasa a ser el 1)', r1.n === 2 && r1.kind === 'institucion' && /Archivio/.test(r1.name) && r1.propio === 'propio' && !!r1.cen, JSON.stringify(r1));
  ok('el turnero propio ofrece solo los horarios de su consultorio de siempre', r1.sp, JSON.stringify(r1));
  ok('el turnero del centro recibe solo los horarios del consultorio del centro', r1.sc && r1.hasC, JSON.stringify(r1));
  /* SalaVoz */
  const r2 = await pg.evaluate(async () => {
    const A = window.App, t = A.today(), c0 = A.locs()[0].id, c1 = A.locs()[1].id, pat = A.PATS[2], pat2 = A.PATS[3]; pat.dni = '30111222'; pat2.dni = '28999888';
    A.mutate([t], () => { A.day(t).length = 0; A.day(t).push({ id: 'ac1', pid: pat.id, pro: A.PROS[0].id, date: t, start: 900, dur: 30, loc: c1, status: 'pendiente', what: 'Control' }, { id: 'ap1', pid: pat2.id, pro: A.PROS[0].id, date: t, start: 600, dur: 30, loc: c0, status: 'pendiente', what: 'Control' }); });
    A.cloud.lic = { contact_phone: '2984000000' }; await A.salaSync(true); return { ok: A.salaOn() };
  });
  const s1 = srv.calls.filter(c => c.fn === 'ov_sala_sync');
  ok('sin SalaVoz propia, a la sala del centro va solo lo del consultorio del centro', s1.length === 1 && s1[0].b.p_dest === 'centro' && s1[0].b.p_list.length === 1 && s1[0].b.p_list[0].k === 'ac1' && s1[0].b.p_list[0].room === 'Consultorio 5', JSON.stringify(s1.map(c => [c.b.p_dest, c.b.p_list.map(x => x.k + ':' + x.room)])));
  srv.calls.length = 0; await pg.evaluate(async () => { const A = window.App; A.cloud.lic = { sala: true }; await A.salaSync(true); });
  const s2 = srv.calls.filter(c => c.fn === 'ov_sala_sync');
  ok('con SalaVoz propia, lo otro va a su sala (y lo del centro, a la del centro)', s2.length === 2 && s2.some(c => c.b.p_dest === 'centro' && c.b.p_list.map(x => x.k).join() === 'ac1') && s2.some(c => c.b.p_dest === 'propio' && c.b.p_list.map(x => x.k).join() === 'ap1'), JSON.stringify(s2.map(c => [c.b.p_dest, c.b.p_list.map(x => x.k)])));
  srv.calls.length = 0; await pg.evaluate(async () => { const A = window.App; await A.salaCall('ac1'); await A.salaCall('ap1'); });
  const k = srv.calls.filter(c => c.fn === 'ov_sala_call');
  ok('al llamar: el paciente del centro por el televisor del centro y el otro por el propio', k.length === 2 && k[0].b.p_dest === 'centro' && k[0].b.p_room === 'Consultorio 5' && k[1].b.p_dest === 'propio', JSON.stringify(k.map(c => [c.b.p_k, c.b.p_dest, c.b.p_room])));
  /* se va del centro: sus horas vuelven a ser comunes */
  const r3 = await pg.evaluate(async () => { const A = window.App; await A.acts.ctrLeave(); const data = A.tnPubData(); return { cen: !!A.CFG.centroLoc, hasC: !!data.cslots, all: Object.keys(data.slots.control || {}).some(d => (data.slots.control[d] || []).some(s => s[1] >= 840)) }; });
  ok('al salir del centro, el consultorio queda como uno más y sus horarios vuelven al turnero propio', !r3.cen && !r3.hasC && r3.all, JSON.stringify(r3));
  /* 1.163.1: odontólogo cuya cuenta quedó como «Centro odontológico» (o sin configurar): también puede cargar sus horarios en el centro */
  for (const tipo of ['centro', null]) {
    srv.me = { center: null, link: { center: 'c1', name: 'Archivio', room: '5', status: 'activo' } };
    const r4 = await pg.evaluate(async t => {
      const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); A.S.setup = t ? { type: t } : null; A.CFG.locs = []; delete A.CFG.centroLoc; A.cloud.lic = { contact_phone: '2984000000' };
      const pr = A.PROS[0]; pr.sched = {}; A.CFG.ctrPro = pr.id; A.S.modal = null; A.renderModal();   /* con varios profesionales, se dice cuál es (ver centro-dueno.js) */
      await A.centroLoad(); const creado = !!A.centroLocId();
      A.CFG.locs = []; delete A.CFG.centroLoc;   /* si por algo no estaba, se crea al abrir los horarios */
      A.acts.cagHrs(); const cb = document.querySelector('.cgh-day[data-d="1"] .cgD'); cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true })); await w(200);
      A.acts.cagHrsSave(); await w(200);
      const data = A.tnPubData(), msg = (document.querySelector('#cgMsg') || {}).textContent || '';
      return { creado, msg, cen: !!A.centroLocId(), tramo: (pr.sched[1] || []).some(x => x[2] === A.CFG.centroLoc), cslots: !!data.cslots && Object.keys(data.cslots.control || {}).length > 0 };
    }, tipo);
    ok('cuenta ' + (tipo ? 'de tipo «centro»' : 'sin configurar') + ': se crea el consultorio del centro y guarda los horarios', r4.creado && r4.cen && r4.tramo && r4.cslots && !r4.msg, JSON.stringify(r4));
  }
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? '\nFALLÓ' : '\ntodo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
