/* Prueba del laboratorio con servidor simulado (sitio/lab/): perfil nuevo, plan sin activar, plan activo con una orden, datos privados y cambio de estado.
   Uso: node tests/ui/lab-pagina.js */
const fs = require('fs'), path = require('path'), http = require('http'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..', 'sitio'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webmanifest': 'application/json' };
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(s); });
const st = { hasLab: false, works: false, calls: [], store: {}, order: { id: 'O1', num: 3, lab: 'u1', doc: 'd1', kind: 'Corona de zirconio', teeth: '36', who: 'M.G.', age: 41, status: 'enviado', doc_name: 'Dr. Pérez', price: 0, created_at: new Date().toISOString(), upd: new Date().toISOString() } };
const lab = () => ({ id: 'u1', name: 'Dental Sur', city: 'Allen', specs: [], prices: [], stats: { docs: 0, done: 0, nuevo: true }, status: st.works ? 'activo' : 'pendiente', works: st.works, free: false });
function rpc(fn, b) { st.calls.push({ fn, b });
  if (fn === 'ov_lab_sync') return st.hasLab ? { role: 'lab', lab: lab(), links: [{ doc: 'd1', name: 'Dr. Pérez', status: 'activo' }], orders: [st.order], events: [{ id: 1, ord: 'O1', at: new Date().toISOString(), role: 'doc', kind: 'estado', status: 'enviado', body: null }], files: [], ratings: [], quotes: [] } : { role: 'doc', links: [], orders: [], events: [], files: [], ratings: [], quotes: [] };
  if (fn === 'ov_lab_save') { st.hasLab = true; return { ok: true }; }
  if (fn === 'ov_lab_status') { st.order.status = b.p_status; return { ok: true }; }
  if (fn === 'ov_lab_data_get') { const o = {}; Object.keys(st.store).forEach(k => { o[k] = { d: st.store[k], upd: new Date().toISOString() }; }); return o; }
  if (fn === 'ov_lab_data_set') { st.store[b.p_key] = b.p_data; return { ok: true }; }
  return { ok: true }; }
(async () => {
  await new Promise(r => srv.listen(0, r)); const base = 'http://localhost:' + srv.address().port;
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const ctx = await b.newContext({ viewport: { width: 1100, height: 860 } }), pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => { const u = r.request().url(); if (u.startsWith(base)) return r.continue(); const m = u.match(/\/rpc\/(\w+)/); if (m) { let bd = null; try { bd = JSON.parse(r.request().postData() || 'null'); } catch (e) { /* */ } return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rpc(m[1], bd)) }); } if (/ov_admins/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }); return r.abort(); });
  await pg.addInitScript(() => { try { localStorage.setItem('ovlab.sess', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Date.now() + 36e5, user: { id: 'u1', email: 'lab@x.com' } })); } catch (e) { /* */ } });
  const txt = () => pg.evaluate(() => document.body.innerText);
  await pg.goto(base + '/lab.html'); await pg.waitForTimeout(1500);
  ok('lab.html lleva a la aplicación (/lab/)', /\/lab\//.test(pg.url()), pg.url());
  ok('sin laboratorio, pide completar el perfil', !!(await pg.$('#p_name')), (await txt()).slice(0, 100));
  await pg.fill('#p_name', 'Dental Sur'); await pg.fill('#p_city', 'Allen'); await pg.click('[data-go=profSave]'); await pg.waitForTimeout(1200);
  const sv = st.calls.filter(c => c.fn === 'ov_lab_save')[0];
  ok('guarda el perfil con nombre y ciudad', sv && sv.b.p.name === 'Dental Sur' && sv.b.p.city === 'Allen', JSON.stringify(sv));
  ok('sin plan pago solo ve «Mi laboratorio» y el aviso de activar el plan', /Falta activar tu plan/.test(await txt()) && !(await pg.$('#side [data-sec=stock]')), (await txt()).slice(0, 200));
  st.works = true; await pg.reload(); await pg.waitForTimeout(1500);
  ok('con el plan activo aparece el menú completo y la orden nueva', !!(await pg.$('#side [data-sec=stock]')) && /Órdenes nuevas/.test(await txt()), (await txt()).slice(0, 200));
  await pg.evaluate(() => { location.hash = '#/trabajos/O1'; }); await pg.waitForTimeout(300);
  await pg.click('[data-go=st][data-st=recibido]'); await pg.waitForTimeout(600);
  ok('cambia el estado de la orden en el servidor', st.calls.some(c => c.fn === 'ov_lab_status' && c.b.p_status === 'recibido') && /Recibida/.test(await txt()));
  await pg.evaluate(() => { location.hash = '#/stock'; }); await pg.waitForTimeout(200); await pg.click('[data-go=nitem]'); await pg.fill('#it_n', 'Disco A2'); await pg.fill('#it_q', '3'); await pg.click('[data-go=nitemGo]'); await pg.waitForTimeout(1500);
  ok('el stock se guarda en los datos privados del laboratorio', st.store.stock && st.store.stock[0] && st.store.stock[0].name === 'Disco A2', JSON.stringify(st.store));
  await b.close(); srv.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
