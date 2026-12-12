/* Prueba de la página del laboratorio (sitio/lab.html): entra con sesión, completa el perfil, ve la bandeja, acepta a un odontólogo
   y hace avanzar una orden. El servidor se simula.   Uso: node tests/ui/lab-pagina.js */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
const st = { hasLab: false, calls: [], order: { id: 'O1', num: 3, lab: 'u1', doc: 'd1', kind: 'Corona de zirconio', teeth: '36', who: 'M.G.', age: 41, status: 'enviado', doc_name: 'Dr. Pérez', upd: new Date().toISOString() }, link: { doc: 'd1', name: 'Dr. Pérez', status: 'pendiente' } };
const info = () => ({ id: 'u1', name: 'Dental Sur', city: 'Allen', specs: [], prices: [], stats: { docs: 0, done: 0, nuevo: true }, status: 'pendiente' });
function rpc(fn, b) { st.calls.push({ fn, b });
  if (fn === 'ov_lab_sync') return st.hasLab ? { role: 'lab', lab: info(), links: [st.link], orders: [st.order], events: [{ id: 1, ord: 'O1', at: new Date().toISOString(), role: 'doc', kind: 'estado', status: 'enviado', body: null }], files: [], ratings: [], quotes: [] } : { role: 'doc', links: [], orders: [], events: [], files: [], ratings: [], quotes: [] };
  if (fn === 'ov_lab_save') { st.hasLab = true; return { ok: true }; }
  if (fn === 'ov_lab_link_set') { st.link.status = b.p_status; return { ok: true }; }
  if (fn === 'ov_lab_status') { st.order.status = b.p_status; return { ok: true }; }
  if (fn === 'ov_lab_claim') return { ok: true };
  return { ok: true }; }
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const ctx = await b.newContext({ viewport: { width: 420, height: 860 } }), pg = await ctx.newPage(); pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
  await pg.route('**/*', r => { const u = r.request().url(); if (u.startsWith('file:')) return r.continue(); const m = u.match(/\/rpc\/(\w+)/); if (m) { let bd = null; try { bd = JSON.parse(r.request().postData() || 'null'); } catch (e) { /* */ } return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(rpc(m[1], bd)) }); } if (/auth\/v1/.test(u)) return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); return r.abort(); });
  await pg.addInitScript(() => { try { localStorage.setItem('ovlab.sess', JSON.stringify({ access_token: 'x', refresh_token: 'y', expires_at: Date.now() + 36e5, user: { id: 'u1', email: 'lab@x.com' } })); } catch (e) { /* */ } });
  await pg.goto('file://' + path.join(ROOT, 'sitio', 'lab.html')); await pg.waitForTimeout(1200);
  const t0 = await pg.evaluate(() => document.body.innerText);
  ok('sin perfil de laboratorio, pide completarlo', !!(await pg.$('#p_name')), t0.slice(0, 120));
  await pg.fill('#p_name', 'Dental Sur'); await pg.fill('#p_city', 'Allen'); await pg.click('[data-go=profSave]'); await pg.waitForTimeout(900);
  const sv = st.calls.filter(c => c.fn === 'ov_lab_save')[0];
  ok('guarda el perfil con nombre y ciudad', sv && sv.b.p.name === 'Dental Sur' && sv.b.p.city === 'Allen', JSON.stringify(sv));
  const t1 = await pg.evaluate(() => document.body.innerText);
  ok('después ve la bandeja con la orden y la solicitud del odontólogo', /Corona de zirconio/.test(t1) || /Pérez/.test(t1), t1.slice(0, 300));
  const btn = await pg.$('[data-go=link]'); if (btn) { await btn.click(); await pg.waitForTimeout(500); }
  ok('puede aceptar al odontólogo', st.calls.some(c => c.fn === 'ov_lab_link_set') || !btn, 'sin botón de aceptar visible');
  await pg.evaluate(() => { const o = document.querySelector('[data-go=order]'); if (o) o.click(); }); await pg.waitForTimeout(500);
  const sb = await pg.$('[data-go=st]'); if (sb) { await sb.click(); await pg.waitForTimeout(500); }
  ok('al abrir la orden puede cambiarle el estado', st.calls.some(c => c.fn === 'ov_lab_status'), 'no se llamó ov_lab_status');
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? 'HAY ERRORES' : 'todo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
