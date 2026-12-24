/* Un turno online que anotó el servidor (supabase/turnero-servidor.sql) llega al equipo: se ve, avisa, se completa el consultorio y no se duplica ni se pierde lo anotado a mano.
   Uso: node tests/ui/turnero-servidor.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (name, cond, extra) => { console.log((cond ? '  ok  ' : ' MAL  ') + name + (cond ? '' : ' ' + JSON.stringify(extra))); if (!cond) bad++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) });
  const pg = await (await b.newContext()).newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const DB = {}; let stamp = 0;
  const now = () => new Date(Date.UTC(2026, 0, 1) + (++stamp) * 10000).toISOString();
  const put = (k, v) => { DB[k] = { k, v: JSON.parse(JSON.stringify(v)), rev: (DB[k] ? DB[k].rev : 0) + 1, updated_at: now(), device: 'servidor' }; return DB[k]; };
  await pg.route('**/*', async r => {
    const q = r.request(), u = new URL(q.url()); if (u.protocol === 'file:') return r.continue();
    if (!/supabase\.co$/.test(u.hostname)) return r.abort();
    const json = (body, status) => r.fulfill({ status: status || 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) });
    if (q.method() === 'OPTIONS') return json({});
    if (/\/rpc\/ov_device_register/.test(u.pathname)) return json({ ok: true });
    if (!/\/ov_records$/.test(u.pathname)) return json([]);
    const k = (u.searchParams.get('k') || '').replace(/^eq\./, ''), rev = (u.searchParams.get('rev') || '').replace(/^eq\./, ''), m = q.method();
    if (m === 'GET') {
      if (k) return json(DB[k] ? [DB[k]] : []);
      const since = (u.searchParams.get('updated_at') || '').replace(/^gte\./, '');
      return json(Object.values(DB).filter(x => x.updated_at >= since).sort((a, b2) => a.updated_at.localeCompare(b2.updated_at)));
    }
    const body = q.postDataJSON(), key = m === 'POST' ? body.k : k;
    if (m === 'POST') { if (DB[key]) return json({ message: 'duplicado' }, 409); return json([put(key, body.v)], 201); }
    if (!DB[key] || String(DB[key].rev) !== rev) return json([]);
    return json([put(key, body.v)]);
  });
  await pg.addInitScript(() => { window.WebSocket = class { constructor() { this.readyState = 3; } close() {} send() {} addEventListener() {} }; });
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.evaluate(() => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, CL = A.cloud;
    A.DEMO = false; A.CFG.demo = false; CL.readonly = false; CL.checkLicense = null; CL.ownerId = 'u1'; localStorage.setItem('odontovoz.dataOwner', 'u1');
    CL.session = { user: { id: 'u1', email: 'prueba@example.com' }, access_token: 'x', refresh_token: 'y', expires_at: 9e15 };
    A.S.days = {}; A.S.pd = {}; A.S.newPats = [];
  });
  const sync = async () => { await pg.evaluate(() => window.App.cloud.sync()); await sleep(1500); };
  const today = await pg.evaluate(() => window.App.today()), date = await pg.evaluate(() => window.App.add(window.App.today(), 2)), day = 'day:' + date;
  const pro = await pg.evaluate(() => window.App.PROS[0].id);
  await sync(); await pg.evaluate(() => window.App.refresh()); await sleep(1500);   /* un equipo en uso ya sabe qué turnos había */
  /* un turno anotado a mano en este equipo, todavía sin subir */
  await pg.evaluate(([d, pro]) => { const A = window.App; A.mutate([d], () => { A.day(d).push({ id: 'mano', pid: 'p1', pro, date: d, start: 540, dur: 30, status: 'pendiente', what: 'Control' }); }); }, [date, pro]);
  /* lo que hace el servidor cuando un paciente saca turno */
  put('pats', ((DB.pats && DB.pats.v) || []).concat([{ id: 'onlpabc', first: 'Prueba', last: 'Servidor', name: 'Prueba Servidor', age: 0, cov: 'Particular', dni: '30111222', phone: '2990000000', email: '', seed: [], debt: 0, conds: [], pro, custom: true, srv: 1 }]));
  put(day, ((DB[day] && DB[day].v) || []).concat([{ id: 'onlabc', regId: 'onlabc', reg: [{ at: new Date().toISOString(), who: 'El paciente (turnero online)', act: 'dado' }], pid: 'onlpabc', pro, date, start: 900, dur: 30, what: 'Control y consulta', status: 'pendiente', rem: 'porenviar', online: true, code: 'OV-TEST', onlineAt: new Date().toISOString(), note: '', srv: 1 }]));
  await sync(); await sleep(7000); await sync(); await sleep(2000);
  const L = await pg.evaluate(d => { const A = window.App, l = A.day(d); return { ids: l.map(a => a.id).sort().join(','), loc: (l.find(a => a.id === 'onlabc') || {}).loc || '', locs: A.locs().map(x => x.id), pat: (A.PAT('onlpabc') || {}).name, marca: !!(A.PAT('onlpabc') || {}).srv,
    banner: [...document.querySelectorAll('.arr-online')].map(x => x.textContent).join(' | '), cartel: /Prueba Servidor/.test(document.body.textContent) }; }, date);
  ok('el turno del servidor aparece en la agenda junto al anotado a mano', L.ids === 'mano,onlabc', L);
  ok('la ficha del paciente llega', L.pat === 'Prueba Servidor', L);
  ok('avisa en este equipo', /Prueba Servidor/.test(L.banner), L.banner);
  ok('se completa el consultorio', !L.locs.length || L.locs.indexOf(L.loc) >= 0, L);
  ok('lo completado se sube, sin duplicar', DB[day].v.map(a => a.id).sort().join(',') === 'mano,onlabc' && (!L.locs.length || !!DB[day].v.find(a => a.id === 'onlabc').loc) && DB.pats.v.filter(p => p.dni === '30111222').length === 1 && !L.marca, { nube: DB[day].v, pats: DB.pats.v });
  const rev = DB[day].rev; await sleep(11000);
  ok('después no sigue reescribiendo', DB[day].rev === rev, { antes: rev, despues: DB[day].rev });
  ok('sin errores de página', !errs.length, errs);
  await b.close(); process.exit(bad ? 1 : 0);
})();
