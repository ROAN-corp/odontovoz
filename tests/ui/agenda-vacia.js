/* Prueba 1.165: una cuenta nueva no trae agenda armada. (A) se crea sin horarios, con un aviso y un botón para cargarlos.
   (B) una cuenta que ya existía no cambia. (C) al unirse a un centro queda un solo consultorio. (D) las que ya tenían dos (el propio armado
   por la app y sin usar) quedan con uno; si lo usan o cargaron algo, no se toca.   Uso: node tests/ui/agenda-vacia.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const me = { center: null, link: { center: 'c1', name: 'Centro Demo', room: '5', status: 'activo' } };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  async function open() {
    const pg = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
    await pg.addInitScript(() => localStorage.setItem('odontovoz.mode', 'real'));
    await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
    await pg.exposeFunction('__srv', fn => (fn === 'ov_center_me' ? me : null));
    await pg.evaluate(() => document.querySelectorAll('#intro,.intro').forEach(x => x.remove()));
    return pg;
  }
  const nueva = async (pg, type) => {
    await pg.evaluate(() => { const A = window.App; if (!A.S.modal || A.S.modal.type !== 'setup') A.openSetup(); });
    await pg.click('[data-act="setupType"][data-t="' + type + '"]'); await pg.waitForTimeout(200);
    await pg.fill('#suName', 'Dra. Prueba Uno'); await pg.fill('#suClin', 'Consultorio Prueba');
    await pg.click('[data-act="setupGo"]'); await pg.waitForTimeout(1500);
    await pg.evaluate(() => { const A = window.App; A.S.modal = null; A.renderModal(); });
  };
  const unir = () => {
    const A = window.App;
    A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.ownerId = 'u1'; A.cloud.lic = { contact_phone: '2984000000' }; A.cloud.pulled = Date.now();
    A.cloud.api = p => window.__srv(p.indexOf('/rpc/') >= 0 ? p.split('/rpc/')[1] : 'rest');
    return A.centroLoad();
  };

  /* ---------- A: cuenta nueva ---------- */
  for (const type of ['solo', 'centro']) {
    const pg = await open(); await nueva(pg, type);
    const a = await pg.evaluate(async () => {
      const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)), aviso = v => !!document.querySelector('#view-' + v + ' > .ovhrs');
      A.S.tab = 'inicio'; A.refresh(); await w(300); const ini = aviso('inicio');
      A.S.tab = 'agenda'; A.refresh(); await w(300);
      return { sched: JSON.stringify(A.PROS[0].sched), ini, ag: aviso('agenda'), libres: A.freeSlots(A.PROS[0], A.today(), 30).length };
    });
    ok('cuenta nueva (' + type + '): sin horarios armados y con el aviso', a.sched === '{}' && a.ini && a.ag && a.libres === 0, JSON.stringify(a));
    const bt = await pg.evaluate(async () => {
      const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); document.querySelector('#view-agenda > .ovhrs [data-act="hrsGo"]').click(); await w(500);
      const m = document.querySelector('.modal'), abre = !!m && /Días y horarios de atención/.test(m.textContent);
      A.S.modal = null; A.renderModal(); A.PROS[0].sched = { 1: [[600, 720]] }; A.save(); A.refresh(); await w(400);
      return { abre, aviso: !!document.querySelector('.ovhrs') };
    });
    ok('el botón abre sus horarios y al cargarlos el aviso se va (' + type + ')', bt.abre && !bt.aviso, JSON.stringify(bt));
    if (type === 'solo') {
      /* C: se une a un centro sin haber cargado nada; y con horarios propios que cargó la persona (aunque sean los típicos) se conservan */
      const c = await pg.evaluate(async unirSrc => {
        const A = window.App, un = eval(unirSrc); A.PROS[0].sched = {}; A.CFG.locs = []; delete A.CFG.centroLoc; await un();
        return { locs: A.locs().map(l => l.kind), sinCons: !!A.CFG.sinCons };
      }, '(' + unir.toString() + ')');
      ok('cuenta nueva que se une a un centro: queda un solo consultorio, el del centro', c.locs.join() === 'institucion' && c.sinCons, JSON.stringify(c));
      const c2 = await pg.evaluate(async () => {
        const A = window.App; A.CFG.locs = []; delete A.CFG.centroLoc; delete A.CFG.sinCons; const r = [[540, 780], [900, 1140]]; A.PROS[0].sched = { 1: r, 2: r, 3: r, 4: r, 5: r }; await A.centroLoad();
        return { n: A.locs().length, dias: Object.keys(A.PROS[0].sched).length, sinCons: !!A.CFG.sinCons };
      });
      ok('si los horarios propios los cargó la persona, no se borran al unirse', c2.n === 2 && c2.dias === 5 && !c2.sinCons, JSON.stringify(c2));
    }
    await pg.context().close();
  }

  /* ---------- B: cuenta que ya existía ---------- */
  let pg = await open();
  const b1 = await pg.evaluate(async () => {
    const A = window.App, w = ms => new Promise(r => setTimeout(r, ms)); A.S.setup = { type: 'solo', proName: 'Dr/a.' }; A.openSetup(); await w(200);
    const h = [[540, 780], [900, 1140]]; A.PROS[0].sched = { 1: h, 2: h, 3: h, 4: h, 5: h };      /* una cuenta de antes: tiene guardados los horarios de fábrica */
    const antes = JSON.stringify(A.PROS[0].sched); A.acts.setupGo(); await w(1200); A.S.modal = null; A.renderModal(); A.S.tab = 'agenda'; A.refresh(); await w(300);
    return { igual: antes === JSON.stringify(A.PROS[0].sched), dias: Object.keys(A.PROS[0].sched).length, aviso: !!document.querySelector('.ovhrs') };
  });
  ok('una cuenta que ya existía conserva sus horarios y no ve el aviso', b1.igual && b1.dias === 5 && !b1.aviso, JSON.stringify(b1));
  await pg.context().close();

  /* ---------- D: las que ya estaban en un centro con dos consultorios ---------- */
  const armar = async (caso) => {
    const p = await open();
    const r = await p.evaluate(async ([caso, unirSrc]) => {
      const A = window.App, un = eval(unirSrc), t = A.today();
      A.S.setup = { type: 'solo', clinic: 'Consultorio Prueba' }; A.S.modal = null; A.renderModal();
      const tipico = [[540, 780, 'own'], [900, 1140, 'own']], pr = A.PROS[0]; pr.sched = {}; [1, 2, 3, 4, 5].forEach(d => { pr.sched[d] = tipico.map(x => x.slice()); }); pr.sched[2].push([1140, 1200, 'cen']);
      A.CFG.locs = [{ id: 'own', name: 'Consultorio Prueba', addr: '', color: '#0b6b6f', kind: 'propio', pct: 100, notes: '' }, { id: 'cen', name: 'Centro · Demo', addr: '', color: '#c2571a', kind: 'institucion', pct: 100, notes: 'Centro odontológico' }]; A.CFG.centroLoc = 'cen';
      if (caso === 'turno') A.day(t).push({ id: 'x1', pid: A.PATS[0] && A.PATS[0].id, pro: pr.id, date: t, start: 600, dur: 30, status: 'pendiente', what: 'Control', loc: 'own' });
      if (caso === 'cambiado') pr.sched[1] = [[600, 720, 'own']];
      await un();
      const out = { locs: A.locs().map(l => l.id).join(), own: Object.keys(pr.sched).some(d => pr.sched[d].some(x => x[2] === 'own')), cen: (pr.sched[2] || []).filter(x => x[2] === 'cen').length, sinCons: !!A.CFG.sinCons };
      if (caso === 'limpio') {      /* se mira una sola vez: si después arma su consultorio con esos horarios, queda */
        const cb = { checked: false }; A.chg.sinCons(cb); const id = A.locs().filter(l => l.id !== 'cen')[0].id; [1, 2, 3, 4, 5].forEach(d => { pr.sched[d] = (pr.sched[d] || []).concat([[540, 780, id], [900, 1140, id]]); }); await A.centroLoad(); out.despues = A.locs().length;
      }
      return out;
    }, [caso, '(' + unir.toString() + ')']);
    await p.context().close(); return r;
  };
  const d1 = await armar('limpio'), d2 = await armar('turno'), d3 = await armar('cambiado');
  ok('dos consultorios y el propio sin usar: queda solo el del centro, con sus horarios', d1.locs === 'cen' && !d1.own && d1.cen === 1 && d1.sinCons && d1.despues === 2, JSON.stringify(d1));
  ok('si tiene turnos en su consultorio propio, no se toca', d2.locs === 'own,cen' && d2.own && !d2.sinCons, JSON.stringify(d2));
  ok('si cambió los horarios propios, no se toca', d3.locs === 'own,cen' && d3.own && !d3.sinCons, JSON.stringify(d3));

  ok('sin errores en las pantallas', !errs.length, errs.slice(0, 3).join(' · '));
  await b.close();
  R.forEach(r => console.log((r[1] ? '  ok  ' : 'MAL   ') + r[0] + (r[1] || !r[2] ? '' : '  → ' + r[2])));
  const bad = R.filter(r => !r[1]).length; console.log(bad ? bad + ' controles MAL de ' + R.length : 'todo bien (' + R.length + ' controles)'); process.exit(bad ? 1 : 0);
})();
