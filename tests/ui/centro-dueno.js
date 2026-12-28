/* Prueba 1.164: (A) una cuenta de «centro odontológico» (varios profesionales) unida a un Centro en red: al centro va SOLO el dueño
   (turnos, horarios del turnero, pacientes, historia y sala). (B) un odontólogo sin consultorio propio: no se le inventa uno, los menús
   van separados y puede marcar o desmarcar «No tengo consultorio propio». El servidor se simula.   Uso: node tests/ui/centro-dueno.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const srv = { calls: [], me: { center: null, link: { center: 'c1', name: 'Centro Demo', room: '5', status: 'activo', sala: true } },
  rpc(fn, b) { this.calls.push({ fn, b }); if (fn === 'ov_center_me') return this.me; if (fn === 'ov_sala_sync') return { ok: true, arrived: [], acc: [] }; return null; } };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  async function open(type) {
    const pg = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
    await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
    await pg.exposeFunction('__srv', (fn, body) => srv.rpc(fn, body));
    await pg.evaluate(t => {
      document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App; A.DEMO = false; A.CFG.demo = false; A.S.setup = { type: t }; A.CFG.locs = []; delete A.CFG.centroLoc; delete A.CFG.sinCons;
      A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.ownerId = 'u1'; A.cloud.lic = { contact_phone: '2984000000' }; A.cloud.pulled = Date.now();
      A.cloud.api = (p, op) => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest', op && op.body);
      A.CFG.days = [0, 1, 2, 3, 4, 5, 6]; Object.keys(A.S.days || {}).forEach(d => { A.S.days[d] = []; });
    }, type);
    return pg;
  }

  /* ---------- A: cuenta de centro odontológico ---------- */
  let pg = await open('centro');
  const a1 = await pg.evaluate(async () => {
    const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)), t = A.today(), [p1, p2] = A.PROS;
    A.PROS.forEach(p => { p.sched = {}; p.extra = []; p.freq = {}; for (let d = 0; d < 7; d++) p.sched[d] = [[1020, 1140]]; });
    await A.centroLoad();
    const pa = A.PATS[2], pb = A.PATS[3]; pa.dni = '30111222'; pa.pro = p1.id; pb.dni = '28999888'; pb.pro = p2.id; [pa, pb].forEach(p => { A.pd(p.id).ctr = 1; A.pd(p.id).notes = []; });
    A.pd(pa.id).notes.push({ id: 'n1', date: t, text: 'nota del dueño', pro: p1.id }); A.pd(pb.id).notes.push({ id: 'n2', date: t, text: 'nota de otro profesional', pro: p2.id });
    A.mutate([t], () => { A.day(t).push({ id: 'mio', pid: pa.id, pro: p1.id, date: t, start: 600, dur: 30, status: 'pendiente', what: 'Control' }, { id: 'otro', pid: pb.id, pro: p2.id, date: t, start: 600, dur: 30, status: 'pendiente', what: 'Control' }); });
    return { multi: A.ctrMulti(), rep: (A.ctrRep() || {}).id, loc: !!A.centroLocId(), n: A.locs().length, p1: p1.id, p2: p2.id };
  });
  ok('la cuenta de centro tiene el consultorio del centro (y no se le agrega otro)', a1.multi && a1.loc && a1.n === 1 && a1.rep === a1.p1, JSON.stringify(a1));
  srv.calls.length = 0;
  const a2 = await pg.evaluate(async () => { const A = window.App; await A.cagPublish(true); await A.ctrPublish(true); await A.salaSync(true); const d = A.tnPubData(); return { cs: Object.keys(d.cslots || {}).reduce((n, k) => n + Object.keys(d.cslots[k]).length, 0), has: !!d.cslots }; });
  const rows = c => Object.keys((c && c.b.p_days) || {}).reduce((l, d) => l.concat(c.b.p_days[d].filter(x => x.s !== 'horario')), []);
  const put = () => srv.calls.filter(c => c.fn === 'ov_cag_put').pop(), sala = () => [].concat(...srv.calls.filter(c => c.fn === 'ov_sala_sync' && c.b.p_dest !== 'propio').map(c => c.b.p_list.map(x => x.k)));
  ok('antes de cargar horarios del centro no se ofrece ni se muestra nada de nadie', put() && !rows(put()).length && a2.has && a2.cs === 0 && !sala().length, JSON.stringify([rows(put()), a2, sala()]));
  ok('nunca se publica lo de los otros profesionales de la cuenta', !/28999888|otro profesional/.test(JSON.stringify(srv.calls.map(c => c.b))), '');
  const antes = srv.calls.slice();
  const a3 = await pg.evaluate(async () => {
    const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); A.acts.cagOpen(); await w(500);
    let sel = document.querySelector('#view-ctrpan [data-chg="ctrWho"]'); if (!sel || sel.value !== A.PROS[0].id) return { sel: false };
    sel.value = A.PROS[1].id; sel.dispatchEvent(new Event('change', { bubbles: true })); await w(300);
    const cambio = A.ctrRep().id === A.PROS[1].id;
    sel = document.querySelector('#view-ctrpan [data-chg="ctrWho"]'); sel.value = A.PROS[0].id; sel.dispatchEvent(new Event('change', { bubbles: true })); await w(300);
    if (!cambio) return { sel: false };
    A.acts.cagHrs(); const cb = document.querySelector('.cgh-day[data-d="' + A.dow(A.today()) + '"] .cgD'); cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true })); await w(200);
    A.acts.cagHrsSave(); await w(200);
    return { sel: true, rep: (A.ctrRep() || {}).id, hrs: (A.PROS[0].sched[A.dow(A.today())] || []).filter(r => r[2] === A.centroLocId()).length, msg: (document.querySelector('#cgMsg') || {}).textContent || '' };
  });
  ok('en Centro en red aparece el dueño, se puede cambiar «cuál sos vos» y carga sus horarios', a3.sel && a3.rep === a1.p1 && a3.hrs === 1 && !a3.msg, JSON.stringify(a3));
  srv.calls.length = 0;
  const a4 = await pg.evaluate(async () => { const A = window.App; await A.cagPublish(true); await A.ctrPublish(true); await A.salaSync(true); const d = A.tnPubData(), ids = {}; Object.keys(d.cslots || {}).forEach(k => Object.keys(d.cslots[k]).forEach(day => d.cslots[k][day].forEach(s => { ids[s[0]] = 1; }))); return { ids: Object.keys(ids), first: d.pros[0].id }; });
  const pats = JSON.stringify(antes.concat(srv.calls).filter(c => /ov_cpat|ov_chc_add/.test(c.fn)).map(c => c.b));
  ok('a la agenda del centro va solo el turno del dueño (dentro de sus horarios del centro)', rows(put()).map(x => x.i).join() === 'mio', JSON.stringify(rows(put())));
  ok('el turnero del centro ofrece solo los horarios del dueño', a4.ids.join() === a1.p1 && a4.first === a1.p1, JSON.stringify(a4));
  ok('pacientes e historia compartida: solo lo del dueño', /30111222/.test(pats) && /nota del dueño/.test(pats) && !/28999888/.test(pats) && !/otro profesional/.test(pats), pats.slice(0, 400));
  ok('a la sala del centro va solo lo del dueño', sala().join() === 'mio', JSON.stringify(sala()));
  await pg.close();

  /* ---------- B: odontólogo que nunca tuvo consultorio propio ---------- */
  pg = await open('solo');
  const b1 = await pg.evaluate(async () => {
    const A = window.App, pr = A.PROS[0]; A.PROS.length = 1; A.CLINIC = 'Consultorio Odontológico'; A.CFG.addr = '';   /* lo que deja la bienvenida con el nombre vacío */
    pr.blank = true; pr.sched = {}; [1, 2, 3, 4, 5].forEach(d => { pr.sched[d] = [[540, 780], [900, 1140]]; }); pr.extra = []; pr.freq = {};
    await A.centroLoad(); A.refresh(); await new Promise(r => setTimeout(r, 300));
    A.acts.ajOpen(); const rows = [].slice.call(document.querySelectorAll('.aj-cons .aj-row')).map(x => x.querySelector('b').textContent);
    return { n: A.locs().length, sin: !!A.CFG.sinCons, hrs: Object.keys(pr.sched).length, rows: rows.slice(0, 3) };
  });
  ok('no se le inventa un consultorio ni se le dejan los horarios de fábrica', b1.n === 1 && b1.sin && b1.hrs === 0, JSON.stringify(b1));
  ok('en Ajustes van separados: sus datos, sus horarios y el consultorio (opcional)', b1.rows.join('|') === 'Mis datos profesionales|Mis horarios|Consultorio propio', JSON.stringify(b1.rows));
  const b2 = await pg.evaluate(async () => {
    const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); A.acts.misHrs(); const direct = !!(A.S.modal && A.S.modal.type === 'cagHrs');
    const cb = document.querySelector('.cgh-day[data-d="1"] .cgD'); cb.checked = true; cb.dispatchEvent(new Event('change', { bubbles: true })); await w(200); A.acts.cagHrsSave(); await w(200);
    A.acts.cfgOpen({ getAttribute: () => 'centro' }); const chk = document.querySelector('[data-chg="sinCons"]'), marcado = !!(chk && chk.checked);
    chk.checked = false; chk.dispatchEvent(new Event('change', { bubbles: true })); await w(200);
    const vuelta = { n: A.locs().length, sin: !!A.CFG.sinCons, first: A.locs()[0].kind };
    /* con consultorio propio y un turno cargado ahí, no deja sacarlo */
    const c0 = A.locs()[0].id, pr = A.PROS[0], t = A.add(A.today(), 1); pr.sched[A.dow(t)] = (pr.sched[A.dow(t)] || []).concat([[420, 480, c0]]);
    A.mutate([t], () => { A.day(t).push({ id: 'x1', pid: A.PATS[2].id, pro: pr.id, date: t, start: 420, dur: 30, loc: c0, status: 'pendiente', what: 'Control' }); });
    let c2 = document.querySelector('[data-chg="sinCons"]'); c2.checked = true; c2.dispatchEvent(new Event('change', { bubbles: true })); await w(200);
    const frenado = !A.CFG.sinCons && A.locs().length === 2;
    A.mutate([t], () => { A.day(t).length = 0; });
    c2 = document.querySelector('[data-chg="sinCons"]'); c2.checked = true; c2.dispatchEvent(new Event('change', { bubbles: true })); await w(200);
    const fin = { n: A.locs().length, sin: !!A.CFG.sinCons, propias: Object.keys(pr.sched).some(d => pr.sched[d].some(r => r[2] !== A.centroLocId())), centro: (pr.sched[1] || []).some(r => r[2] === A.centroLocId()) };
    return { direct, marcado, vuelta, frenado, fin };
  });
  ok('«Mis horarios» va directo a los horarios del centro y los guarda', b2.direct && b2.fin.centro, JSON.stringify(b2));
  ok('se puede desmarcar «No tengo consultorio propio» (aparece el suyo)', b2.marcado && b2.vuelta.n === 2 && !b2.vuelta.sin && b2.vuelta.first === 'propio', JSON.stringify(b2.vuelta));
  ok('con turnos en su consultorio no deja sacarlo; sin turnos lo saca y quedan los horarios del centro', b2.frenado && b2.fin.n === 1 && b2.fin.sin && !b2.fin.propias && b2.fin.centro, JSON.stringify(b2));

  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? '\nFALLÓ' : '\ntodo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
