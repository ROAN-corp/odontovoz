/* Nada de lo que se anota mientras la app está subiendo puede quedar como «subido» sin estarlo.   Uso: node tests/ui/nube-guardado.js
   Servidor simulado y lento: se anota un segundo turno (y una nota) con la subida del primero en camino, y después otro equipo cambia lo mismo. */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (name, cond, extra) => { console.log((cond ? '  ok  ' : ' MAL  ') + name + (cond ? '' : ' ' + JSON.stringify(extra))); if (!cond) bad++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) });
  const pg = await (await b.newContext()).newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  /* ---------- servidor simulado: la tabla de registros con su número de revisión ---------- */
  const DB = {}, HIST = []; let stamp = 0, delay = 0; const writing = [];
  const now = () => new Date(Date.UTC(2026, 0, 1) + (++stamp) * 10000).toISOString();
  const put = (k, v) => { if (DB[k]) HIST.push(DB[k]); DB[k] = { k, v: JSON.parse(JSON.stringify(v)), rev: (DB[k] ? DB[k].rev : 0) + 1, updated_at: now(), device: 'x' }; return DB[k]; };
  await pg.route('**/*', async r => {
    const q = r.request(), u = new URL(q.url()); if (u.protocol === 'file:') return r.continue();
    if (!/supabase\.co$/.test(u.hostname)) return r.abort();
    const json = (body, status) => r.fulfill({ status: status || 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, body: JSON.stringify(body) });
    if (q.method() === 'OPTIONS') return json({});
    if (/\/rpc\/ov_device_register/.test(u.pathname)) return json({ ok: true });
    if (/\/ov_history$/.test(u.pathname)) { const hk = (u.searchParams.get('k') || '').replace(/^eq\./, ''), hr = u.searchParams.get('rev') || '', n = Number(hr.replace(/^\w+\./, '')); return json(HIST.filter(x => x.k === hk && (/^lt\./.test(hr) ? x.rev < n : x.rev === n)).sort((a, b2) => b2.rev - a.rev).slice(0, 1)); }
    if (!/\/ov_records$/.test(u.pathname)) return json([]);
    const k = (u.searchParams.get('k') || '').replace(/^eq\./, ''), rev = (u.searchParams.get('rev') || '').replace(/^eq\./, ''), m = q.method();
    if (m === 'GET') {
      if (k) return json(DB[k] ? [DB[k]] : []);
      const since = (u.searchParams.get('updated_at') || '').replace(/^gte\./, '');
      return json(Object.values(DB).filter(x => x.updated_at >= since).sort((a, b2) => a.updated_at.localeCompare(b2.updated_at)));
    }
    const body = q.postDataJSON(), key = m === 'POST' ? body.k : k;
    writing.push(key); if (delay) await sleep(delay);
    if (m === 'POST') { if (DB[key]) return json({ message: 'duplicado' }, 409); return json([put(key, body.v)], 201); }
    if (!DB[key] || String(DB[key].rev) !== rev) return json([]);
    return json([put(key, body.v)]);
  });
  await pg.addInitScript(() => { window.WebSocket = class { constructor() { this.readyState = 3; } close() {} send() {} addEventListener() {} }; });   /* sin tiempo real: nada sale de la máquina */
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.evaluate(() => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App, CL = A.cloud;
    A.DEMO = false; A.CFG.demo = false; CL.readonly = false; CL.checkLicense = null; CL.ownerId = 'u1'; localStorage.setItem('odontovoz.dataOwner', 'u1');
    CL.session = { user: { id: 'u1', email: 'prueba@example.com' }, access_token: 'x', refresh_token: 'y', expires_at: 9e15 };
    A.S.days = {}; A.S.pd = {}; A.S.newPats = [];
    window.__hoy = A.today();   /* un solo «hoy» para toda la prueba: si pasa la medianoche no cambia a mitad de camino */
    window.__ap = (id, start) => { const A = window.App, d = window.__hoy; A.mutate([d], () => { A.day(d).push({ id, pid: 'p1', pro: A.PROS[0].id, date: d, start, dur: 30, status: 'pendiente', what: 'Control' }); }); A.saveNow(); };
  });
  const day = 'day:' + await pg.evaluate(() => window.__hoy);
  const idle = async () => { for (let i = 0; i < 80; i++) { await sleep(250); const n = writing.length, t = await pg.evaluate(() => window.App.cloud.state); if (t !== 'busy') { await sleep(1300); if (writing.length === n && await pg.evaluate(() => window.App.cloud.state) !== 'busy') return; } } };
  const inflight = async (key, from) => { for (let i = 0; i < 200; i++) { if (writing.slice(from).indexOf(key) >= 0) return true; await sleep(50); } return false; };
  const ids = k => ((DB[k] && DB[k].v) || []).map(x => x.id).sort().join(',');
  const local = () => pg.evaluate(() => window.App.day(window.__hoy).map(x => x.id).sort().join(','));

  await pg.evaluate(() => window.App.cloud.sync()); await idle();
  await pg.evaluate(() => window.__ap('a0', 540)); await idle();
  ok('lo común se sube', ids(day) === 'a0', ids(day));

  /* 1) se anota otro turno mientras el anterior está subiendo */
  delay = 2500; let from = writing.length;
  await pg.evaluate(() => window.__ap('a1', 600));
  ok('la subida quedó en camino', await inflight(day, from), writing);
  await pg.evaluate(() => window.__ap('a2', 660));
  await idle(); delay = 0;
  ok('el turno anotado durante la subida también llega a la nube', ids(day) === 'a0,a1,a2', { nube: ids(day) });

  /* 2) otro equipo cambia ese día: lo de acá no se puede borrar */
  put(day, DB[day].v.concat([{ id: 'otro', pid: 'p2', pro: 'pr1', date: day.slice(4), start: 720, dur: 30, status: 'pendiente' }]));
  await pg.evaluate(() => window.App.cloud.sync()); await idle();
  ok('cuando otro equipo anota algo, no se borra ningún turno', (await local()) === 'a0,a1,a2,otro' && ids(day) === 'a0,a1,a2,otro', { equipo: await local(), nube: ids(day) });

  /* 3) lo mismo con una ficha (evoluciones) */
  const note = id => pg.evaluate(id => { const A = window.App; const pd = A.S.pd.p1 || (A.S.pd.p1 = { notes: [] }); pd.notes.push({ id, t: 'nota ' + id }); A.saveNow(); }, id);
  await note('n0'); await idle();
  delay = 2500; from = writing.length; await note('n1'); await inflight('pd:p1', from); await note('n2'); await idle(); delay = 0;
  const notes = () => ((DB['pd:p1'] && DB['pd:p1'].v.notes) || []).map(x => x.id).filter(x => /^n\d$/.test(x)).sort().join(',');
  ok('la nota escrita durante la subida también llega', notes() === 'n0,n1,n2', { nube: notes() });

  /* 4) el otro equipo sube antes que este (choque) y justo se anota algo más */
  put(day, DB[day].v.concat([{ id: 'otro2', pid: 'p2', pro: 'pr1', date: day.slice(4), start: 750, dur: 30, status: 'pendiente' }]));
  delay = 2000; from = writing.length;
  await pg.evaluate(() => { const A = window.App; A.noCloudPush = true; window.__ap('a3', 780); A.noCloudPush = false; });
  await pg.evaluate(() => { window.__ap('a4', 810); }); await inflight(day, from); await pg.evaluate(() => window.__ap('a5', 840)); await idle(); delay = 0;
  await pg.evaluate(() => window.App.cloud.sync()); await idle();
  const todo = 'a0,a1,a2,a3,a4,a5,otro,otro2';
  ok('con choque entre equipos queda todo, en la nube y en el equipo', ids(day) === todo && (await local()) === todo, { equipo: await local(), nube: ids(day) });

  /* 5) lo que se borra a propósito sigue borrado */
  await pg.evaluate(() => { const A = window.App, d = window.__hoy; A.mutate([d], () => { A.S.days[d] = A.day(d).filter(x => x.id !== 'a1'); }); A.saveNow(); }); await idle();
  put(day, DB[day].v.concat([{ id: 'otro3', pid: 'p2', pro: 'pr1', date: day.slice(4), start: 870, dur: 30, status: 'pendiente' }]));
  await pg.evaluate(() => window.App.cloud.sync()); await idle();
  const sin = 'a0,a2,a3,a4,a5,otro,otro2,otro3';
  ok('un turno borrado no vuelve', ids(day) === sin && (await local()) === sin, { equipo: await local(), nube: ids(day) });

  /* 6) un equipo que ya quedó mal por el error anterior: tiene un turno anotado como «subido» que nunca llegó */
  const stuck = id => pg.evaluate(([id, rev]) => { const A = window.App, d = window.__hoy; A.day(d).push({ id, pid: 'p1', pro: 'pr1', date: d, start: 930, dur: 30, status: 'pendiente' });
    A.noCloudPush = true; A.saveNow(); A.noCloudPush = false; A.cloud._base['day:' + d] = { v: JSON.parse(JSON.stringify(A.day(d))), rev }; localStorage.removeItem('odontovoz.cloud.fix1'); }, [id, DB[day].rev]);
  await stuck('trabado1'); await pg.evaluate(() => window.App.cloud.sync()); await idle();
  ok('al actualizar, lo que nunca había llegado se sube', ids(day).indexOf('trabado1') >= 0, { nube: ids(day) });
  await stuck('trabado2');
  put(day, DB[day].v.filter(x => x.id !== 'otro').concat([{ id: 'otro4', pid: 'p2', pro: 'pr1', date: day.slice(4), start: 960, dur: 30, status: 'pendiente' }]));
  await pg.evaluate(() => window.App.cloud.sync()); await idle();
  const fin = 'a0,a2,a3,a4,a5,otro2,otro3,otro4,trabado1,trabado2';
  ok('aunque otro equipo ya haya cambiado el día: se salva, y lo que ese equipo borró sigue borrado', ids(day) === fin && (await local()) === fin, { equipo: await local(), nube: ids(day) });

  /* 7) un paciente nuevo que quedó trabado, y el servidor no guardó justo esa versión de la lista */
  const add = first => pg.evaluate(first => { const A = window.App; A.addPatient({ first, last: 'Prueba', dni: String(30000000 + first.length), phone: '2990000000' }); A.saveNow(); }, first);
  await add('Uno'); await idle(); await add('Dos'); await idle();
  const names = () => ((DB.pats && DB.pats.v) || []).map(x => x.first).sort().join(',');
  ok('los pacientes nuevos se suben', names() === 'Dos,Uno', names());
  const rev = DB.pats.rev;
  put('pats', DB.pats.v.concat([Object.assign({}, DB.pats.v[0], { id: 'otroPac', first: 'Tres' })]));
  HIST.splice(HIST.findIndex(x => x.k === 'pats' && x.rev === rev), 1);          /* esa versión no quedó guardada */
  await pg.evaluate(rev => { const A = window.App; A.noCloudPush = true; A.addPatient({ first: 'Trabado', last: 'Prueba', dni: '31999999', phone: '2990000000' }); A.saveNow(); A.noCloudPush = false;
    A.cloud._base.pats = { v: JSON.parse(JSON.stringify(A.S.newPats)), rev }; localStorage.removeItem('odontovoz.cloud.fix1'); }, rev);
  await pg.evaluate(() => window.App.cloud.sync()); await idle();
  ok('el paciente trabado se salva', names() === 'Dos,Trabado,Tres,Uno', names());
  ok('sin errores de página', !errs.length, errs);
  await b.close(); process.exit(bad ? 1 : 0);
})();
