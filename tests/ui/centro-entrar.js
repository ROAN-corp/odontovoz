/* Entrar a la cuenta de un odontólogo de un centro en una compu sin datos no arma ninguna agenda, aunque la bajada tarde.
   Uso: node tests/ui/centro-entrar.js   (servidor simulado; tarda cerca de dos minutos porque la bajada lenta es a propósito) */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (name, cond, extra) => { console.log((cond ? '  ok  ' : ' MAL  ') + name + (cond ? '' : ' ' + JSON.stringify(extra))); if (!cond) bad++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const CENTRO = { id: 'cC', name: 'Centro · Centro Prueba', addr: '', color: '#c2571a', kind: 'institucion', pct: 100, notes: 'Centro odontológico' };
const suelto = (id, extra) => Object.assign({ id, name: 'Mi consultorio', addr: '', color: '#0b6b6f', kind: 'propio', pct: 100, notes: '' }, extra || {});
const HORAS = { 1: [[540, 780, 'cC']], 3: [[540, 780, 'cC']] };
const cuenta = (locs, cfg, sched) => {
  const DB = {}; let stamp = 0;
  const put = (k, v) => { DB[k] = { k, v: JSON.parse(JSON.stringify(v)), rev: (DB[k] ? DB[k].rev : 0) + 1, updated_at: new Date(Date.UTC(2026, 0, 1) + (++stamp) * 10000).toISOString(), device: 'x' }; return DB[k]; };
  put('setup', { type: 'solo', proName: 'Dra Prueba', clinic: 'Consultorio Odontológico' });
  put('pros', [{ id: 'pr1', name: 'Dra Prueba', short: 'Prueba', spec: 'Odontología general', color: 'var(--pc1)', mat: '1', slot: 30, blank: true, types: [], sched: sched || HORAS }]);
  put('cfg', Object.assign({ days: [1, 3], closed: [], phone: '', addr: '', online: { on: true, pros: {} }, locs: locs || [CENTRO], centroLoc: 'cC', sinCons: true, sinFab: 1 }, cfg || {}));
  return { DB, put };
};
const sinEm = c => JSON.stringify(c.DB.cfg.v.locs.map(l => l.id));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) });
  /* una compu sin datos, con la sesión de la cuenta ya iniciada */
  async function entrar(c, op) {
    op = op || {};
    const ctx = await b.newContext(), pg = await ctx.newPage(), errs = [], pub = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
    let primera = true;
    await ctx.route('**/*', async r => {
      const q = r.request(), u = new URL(q.url()); if (u.protocol === 'file:') return r.continue();
      if (!/supabase\.co$/.test(u.hostname)) return r.abort();
      const json = (body, status) => r.fulfill({ status: status || 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) }).catch(() => {});
      if (q.method() === 'OPTIONS') return json({});
      if (/rpc\/ov_whoami/.test(u.pathname)) return json({ account: { owner: 'u1', plan: 'basico', max_locs: op.max || 2, status: 'activa', paid_until: '2099-01-01' },      /* plan de un consultorio, más el del centro */ owner: 'u1', me: 'u1', places: [], member: null });
      if (/rpc\/ov_center_me/.test(u.pathname)) return op.sinCentro ? json({ message: 'falló' }, 500) : json({ center: null, link: { status: 'activo', name: 'Centro Prueba' } });
      if (/rpc\/ov_device_register/.test(u.pathname)) return json({ ok: true });
      if (/ov_booking$/.test(u.pathname) && q.method() === 'POST') { pub.push(q.postDataJSON()); return json([]); }
      if (!/\/ov_records$/.test(u.pathname)) return json([]);
      const k = (u.searchParams.get('k') || '').replace(/^eq\./, ''), rev = (u.searchParams.get('rev') || '').replace(/^eq\./, ''), m = q.method();
      if (m === 'GET') {
        if (k) return json(c.DB[k] ? [c.DB[k]] : []);
        if (primera) { primera = false; await sleep(op.tarda || 1000); }
        const since = (u.searchParams.get('updated_at') || '').replace(/^gte\./, '');
        return json(Object.values(c.DB).filter(x => x.updated_at >= since).sort((a, z) => a.updated_at.localeCompare(z.updated_at)));
      }
      const body = q.postDataJSON(), key = m === 'POST' ? body.k : k;
      if (m === 'POST') { if (c.DB[key]) return json({ message: 'duplicado' }, 409); return json([c.put(key, body.v)], 201); }
      if (!c.DB[key] || String(c.DB[key].rev) !== rev) return json([]);
      return json([c.put(key, body.v)]);
    });
    await pg.addInitScript(() => {
      window.WebSocket = class { constructor() { this.readyState = 3; } close() {} send() {} addEventListener() {} };
      if (!sessionStorage.getItem('sembrado')) { sessionStorage.setItem('sembrado', '1'); localStorage.setItem('odontovoz.mode', 'real'); localStorage.setItem('odontovoz.cloud.uid', 'u1'); localStorage.setItem('odontovoz.session', JSON.stringify({ user: { id: 'u1', email: 'prueba@example.com' }, access_token: 'x', refresh_token: 'y', expires_at: 9e15 })); }
    });
    await pg.goto('file://' + path.join(ROOT, 'index.html'));
    const ver = () => pg.evaluate(() => { const A = window.App; return { pulled: !!A.cloud.pulled, locs: (A.CFG.locs || []).map(l => l.id), sinCons: !!A.CFG.sinCons, centroLoc: A.CFG.centroLoc || null, horas: JSON.stringify(A.PROS[0].sched) }; });
    let antes = null;
    if (op.tarda) { await sleep(op.tarda - 1500); antes = await ver(); await sleep(1500); }
    await sleep(op.despues || 14000);      /* la subida a la nube sale en la vuelta siguiente */
    const fin = await ver(); await ctx.close(); return { antes, fin, errs, pub };
  }

  console.log('bajada lenta');
  const c = cuenta();
  for (const n of [1, 2]) {
    const r = await entrar(c, { tarda: 15000 });
    ok('entrada ' + n + ': mientras baja no hay horarios de relleno ni consultorios armados', r.antes && !r.antes.pulled && r.antes.horas === '{}' && !r.antes.locs.length, r.antes);
    ok('entrada ' + n + ': queda solo el consultorio del centro', sinEm(c) === '["cC"]' && JSON.stringify(r.fin.locs) === '["cC"]', { nube: c.DB.cfg.v.locs, equipo: r.fin });
    ok('entrada ' + n + ': los horarios siguen siendo los del centro', JSON.stringify(c.DB.pros.v[0].sched) === JSON.stringify(HORAS), c.DB.pros.v[0].sched);
    ok('entrada ' + n + ': nada se publica con la agenda de relleno', !r.pub.some(x => JSON.stringify(x).indexOf('540,780,900') >= 0), r.pub.length);
    ok('entrada ' + n + ': sin errores', !r.errs.length, r.errs);
  }

  console.log('cuenta que ya quedó con consultorios de más');
  const d = cuenta([CENTRO, suelto('g1'), suelto('g2')], { sinCons: false });
  await entrar(d, { max: 3 });
  ok('se sacan los vacíos que armó la app', sinEm(d) === '["cC"]' && d.DB.cfg.v.sinCons === true, d.DB.cfg.v);

  const g = cuenta([CENTRO, suelto('g1')], { sinCons: false });
  await entrar(g);
  ok('también si quedó uno solo', sinEm(g) === '["cC"]', g.DB.cfg.v.locs);

  console.log('lo que cargó la persona no se toca');
  const e = cuenta([CENTRO, suelto('g1'), suelto('m1', { mio: 1 }), suelto('n1', { name: 'Clínica Norte' }), suelto('h1'), suelto('t1'), suelto('f1')], { sinCons: false }, { 1: [[540, 780, 'cC']], 2: [[600, 720, 'h1']], 3: [[540, 780, 'f1'], [900, 1140, 'f1']] });
  e.put('day:2026-01-06', [{ id: 'a1', pid: 'p1', pro: 'pr1', date: '2026-01-06', start: 600, dur: 30, status: 'atendido', what: 'Control', loc: 't1' }]);
  await entrar(e, { max: 10 });
  ok('quedan el creado a mano, el que tiene otro nombre, los que tienen horarios y el que tiene turnos', sinEm(e) === '["cC","m1","n1","h1","t1","f1"]', e.DB.cfg.v.locs.map(l => l.id));
  ok('y sus horarios', JSON.stringify(e.DB.pros.v[0].sched[2]) === '[[600,720,"h1"]]' && e.DB.pros.v[0].sched[3].length === 2, e.DB.pros.v[0].sched);

  console.log('falla la consulta del centro');
  const f = cuenta();
  const r = await entrar(f, { sinCentro: true });
  ok('la cuenta no se olvida del consultorio del centro', f.DB.cfg.v.centroLoc === 'cC' && f.DB.cfg.v.sinCons === true && r.fin.centroLoc === 'cC', { nube: f.DB.cfg.v, equipo: r.fin });

  await b.close();
  console.log(bad ? '\n' + bad + ' MAL' : '\nTodo bien'); process.exit(bad ? 1 : 0);
})();
