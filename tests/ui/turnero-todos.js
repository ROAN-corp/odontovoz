/* 1.152: en un centro en red el tótem, el link y el QR llevan al turnero del centro (con todos los que atienden), y la administración ve quién aparece y por qué.
   Uso: node tests/ui/turnero-todos.js */
const fs = require('fs'), path = require('path'), http = require('http'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (c, t, x) => { if (!c) bad++; console.log((c ? '  ok  ' : ' MAL  ') + t + (c ? '' : ' ' + JSON.stringify(x === undefined ? '' : x))); };
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.css': 'text/css' };
const dt = new Date(Date.now() + 3 * 864e5), DIA = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
const calls = [];
let cc = 'C7K2M9QX', ofSlug = { code: 'C7K2M9QX' }, noFn = false, red = true;
const srv = (fn, b) => {
  calls.push(fn + ' ' + JSON.stringify(b));
  if (fn === 'ov_sala_dev_info') return Object.assign({ ok: true, kind: 'totem', cfg: { t: 'Centro de prueba', bk: 'abc23456' } }, cc ? { cc } : {});
  if (fn === 'ov_cbook_of_slug') return ofSlug;
  if (fn === 'ov_cbook_get') return { ok: true, name: 'Centro de prueba', motives: [{ k: 'control', label: 'Control' }], dentists: [{ h: 'h1', name: 'Dra. Uno', room: '5', motives: ['control'] }, { h: 'h2', name: 'Dr. Dos', room: '7', motives: ['control'] }] };
  if (fn === 'ov_cbook_slots') return { ok: true, days: { [DIA]: [{ t: 720, d: 30, h: 'h1', pro: 'p1' }, { t: 720, d: 30, h: 'h2', pro: 'p2' }] } };
  if (fn === 'ov_cbook_request') return { ok: true, code: 'OV-ABCD' };
  if (fn === 'ov_booking_get') return { red, clinic: 'Consultorio solo', types: [{ k: 'consulta', label: 'Consulta' }], pros: [{ id: 'p1', name: 'Dra. Uno' }], slots: {} };
  return null;
};
(async () => {
  const web = http.createServer((q, s) => { const f = path.join(ROOT, 'sitio', decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); s.end(); } else { s.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream' }); s.end(d); } }); });
  await new Promise(r => web.listen(0, '127.0.0.1', r));
  const base = 'http://127.0.0.1:' + web.address().port + '/';
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  async function page(w, h) {
    const pg = await (await b.newContext({ viewport: { width: w, height: h } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
    await pg.route('**/*', r => {
      const u = r.request().url(); if (u.startsWith(base)) return r.continue(); const m = /\/rest\/v1\/rpc\/([a-z_]+)/.exec(u); if (!m) return r.abort();
      if (m[1] === 'ov_cbook_of_slug' && noFn) return r.fulfill({ status: 404, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"message":"no existe"}' });
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { /* nada */ }
      return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(srv(m[1], body)) });
    });
    return pg;
  }
  const txt = p => p.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  const frame = pg => pg.frames().find(f => /centro\.html/.test(f.url()));
  const src = pg => pg.evaluate(() => (document.querySelector('.bk iframe') || {}).src || '');

  /* ---------- tótem ---------- */
  let pg = await page(1280, 800); await pg.goto(base + 'sala.html?t=Ttok1'); await pg.waitForTimeout(600);
  await pg.click('[data-go="new"]');
  const qr = await pg.evaluate(() => !!document.querySelector('#qrBox svg')); ok(qr, 'tótem del centro: ofrece el QR');
  await pg.click('[data-go="fresh"]'); await pg.waitForTimeout(900);
  ok(/centro\.html\?c=C7K2M9QX&kiosk=1&m=new$/.test(await src(pg)), 'tótem del centro: «paciente nuevo» abre el turnero del centro', await src(pg));
  let fr = frame(pg); let s = await txt(fr);
  ok(/¿Para qué querés el turno\?/.test(s), 'arranca preguntando el motivo', s);
  ok(await fr.evaluate(() => getComputedStyle(document.querySelector('header')).display === 'none' && parseFloat(getComputedStyle(document.querySelector('.back, .big, .chip, .btn')).fontSize) >= 24), 'en el tótem se ve grande y sin encabezado');
  await fr.click('[data-k="control"]'); ok(/¿Con quién querés atenderte\?/.test(await txt(fr)), 'pregunta con quién, con todos', await txt(fr)); await fr.click('[data-who=""]'); await pg.waitForTimeout(300); await fr.click('[data-day]'); await fr.click('[data-t="720"]'); s = await txt(fr);
  ok(/Dra\. Uno/.test(s) && /Dr\. Dos/.test(s), 'aparecen todos los odontólogos que atienden a esa hora', s);
  await fr.click('[data-s="1"]'); await fr.fill('#fF', 'Rosa'); await fr.fill('#fL', 'Prueba'); await fr.fill('#fD', '27333444'); await fr.fill('#fP', '299 555 1234'); await fr.check('#fA'); await fr.click('#fGo'); await pg.waitForTimeout(500); s = await txt(fr);
  ok(/OV-ABCD/.test(s) && /Terminar/.test(s) && !/Pedir otro turno/.test(s), 'confirma el turno y ofrece «Terminar»', s);
  await fr.click('[data-go="end"]'); await pg.waitForTimeout(500);
  ok(/Ya tengo un turno hoy/.test(await txt(pg)), '«Terminar» vuelve al inicio del tótem', await txt(pg));
  await pg.click('[data-go="new"]'); await pg.click('[data-go="old"]'); await pg.waitForTimeout(900);
  ok(/centro\.html\?c=C7K2M9QX&kiosk=1&m=old$/.test(await src(pg)), '«ya soy paciente» abre el turnero del centro', await src(pg));
  s = await txt(frame(pg)); ok(!!(await frame(pg).$('#oD')) && !!(await frame(pg).$('#oT')), 'y pide el documento y el celular', s);
  await pg.close();
  cc = null; pg = await page(1280, 800); await pg.goto(base + 'sala.html?t=Ttok1'); await pg.waitForTimeout(600);
  await pg.click('[data-go="new"]'); await pg.click('[data-go="fresh"]'); await pg.waitForTimeout(600);
  ok(/turnos\.html\?c=abc23456&kiosk=1&m=new$/.test(await src(pg)), 'un consultorio que no es centro sigue como siempre', await src(pg)); await pg.close(); cc = 'C7K2M9QX';

  /* el link del tótem abierto en un celular */
  { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, screen: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const m = await ctx.newPage(); m.on('pageerror', e => errs.push(e.message));
    await m.route('**/*', r => { const u = r.request().url(); if (u.startsWith(base)) return r.continue(); const x = /\/rest\/v1\/rpc\/([a-z_]+)/.exec(u); if (!x) return r.abort(); let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) { /* nada */ } return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(srv(x[1], body)) }); });
    await m.goto(base + 'sala.html?t=Ttok1'); await m.waitForTimeout(1200);
    ok(/centro\.html\?c=C7K2M9QX$/.test(m.url()) && !/Ya tengo un turno hoy/.test(await txt(m)), 'en un celular ese link lleva directo a sacar turno, sin «tengo turno hoy»', [m.url(), await txt(m)]);
    await m.goto(base + 'sala.html?t=Ttok1&totem=1'); await m.waitForTimeout(900); ok(/Ya tengo un turno hoy/.test(await txt(m)), 'con &totem=1 se puede usar el tótem en un celular', await txt(m)); await ctx.close(); }

  /* con el documento ya escrito */
  pg = await page(1000, 800); await pg.goto(base + 'centro.html?c=C7K2M9QX&kiosk=1&m=old&dni=27123456'); await pg.waitForTimeout(700);
  ok(await pg.inputValue('#oD') === '27123456', 'el turnero en el tótem recibe el documento ya escrito'); await pg.close();

  /* ---------- el link viejo de la cuenta del centro ---------- */
  pg = await page(420, 860); await pg.goto(base + 'turnos.html?c=abc23456'); await pg.waitForTimeout(900);
  ok(/centro\.html\?c=C7K2M9QX$/.test(pg.url()), 'el link de la cuenta del centro lleva al turnero del centro', pg.url());
  await pg.goto(base + 'turnos.html?c=abc23456&p=p1'); await pg.waitForTimeout(700); ok(/turnos\.html/.test(pg.url()), 'el link de un solo profesional no cambia', pg.url());
  ofSlug = null; await pg.goto(base + 'turnos.html?c=abc23456'); await pg.waitForTimeout(700); ok(/turnos\.html/.test(pg.url()) && /Consultorio solo/.test(await txt(pg)), 'un consultorio común sigue como siempre', pg.url());
  red = false; ofSlug = { code: 'C7K2M9QX' }; await pg.goto(base + 'turnos.html?c=abc23456'); await pg.waitForTimeout(700); ok(/turnos\.html/.test(pg.url()), 'cuenta que es centro sin pedirlo: su link muestra solo su consultorio', pg.url()); red = true; ofSlug = null;
  noFn = true; await pg.goto(base + 'turnos.html?c=abc23456'); await pg.waitForTimeout(700); ok(/Consultorio solo/.test(await txt(pg)), 'sin el SQL nuevo el turnero sigue andando', await txt(pg)); noFn = false;
  await pg.close();

  /* ---------- app de la cuenta del centro ---------- */
  pg = await (await b.newContext({ viewport: { width: 1200, height: 820 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  const sets = []; let oculto = false, nuevo = null;
  await pg.exposeFunction('__srv', (fn, body) => {
    if (nuevo && fn === 'ov_center_book_status') return { ok: true, code: 'C7K2M9QX', items: [
      { key: 'u-1', m: 'u-1', name: 'Dra. Uno', web: nuevo.web, n: 40, t0: 480, t1: 1200, dows: [1, 2, 3, 4, 5], hide: nuevo.hide.slice(), types: [{ k: 'control', label: 'Control' }, { k: 'endo', label: 'Endodoncia' }], st: 'ok' },
      { key: 'p:c1', m: null, name: 'Dr. Cargado', web: nuevo.casa, n: 8, t0: 540, t1: 720, dows: [1, 3, 5], hide: [], types: [{ k: 'control', label: 'Control' }], st: 'ok' }] };
    if (nuevo && fn === 'ov_center_book_cfg') { sets.push(body); if (body.p_hide) nuevo.hide = body.p_hide; if (body.p_key === 'p:c1' && body.p_show !== undefined) nuevo.casa = body.p_show; if (body.p_key === 'u-1' && body.p_show !== undefined) nuevo.web = body.p_show; return true; }
    if (fn === 'ov_center_book_status') return { ok: true, code: 'C7K2M9QX', items: [{ m: 'm1', name: 'Dra. Uno', web: true, n: 14, st: 'ok' }, { m: 'm2', name: 'Dr. Dos', web: !oculto, n: 0, st: 'sinhorarios' }, { m: 'm3', name: 'Dr. Tres', web: true, n: 0, st: 'apagado' }, { m: null, name: 'Dra. Casa', web: true, n: 1, st: 'ok' }] };
    if (fn === 'ov_center_book_set') { sets.push(body); oculto = body.p_on === false; return true; }
    return null;
  });
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.evaluate(async () => {
    document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App; A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.sync = async () => {};
    A.cloud.session = { user: { id: 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.lic = {};
    A.cloud.api = (p, o) => window.__srv(p.split('/rpc/')[1] || '', o && o.body);
    A.centroInfo = () => ({ center: { code: 'C7K2M9QX', name: 'Centro de prueba', links: [] } }); A.refresh(); await new Promise(r => setTimeout(r, 300)); A.acts.cagOpen(); await new Promise(r => setTimeout(r, 500));
  });
  await pg.waitForTimeout(500);
  await pg.click('[data-act="cagTab"][data-t="inicio"]'); await pg.click('[data-act="cagTab"][data-t="turnero"]'); await pg.waitForTimeout(700);
  s = await txt(pg);
  ok(await pg.$eval('#view-ctrpan .tl-u input', e => e.value) === 'https://odontovoz.com.ar/centro.html?c=C7K2M9QX', 'muestra el link del turnero del centro');
  ok(/Dra\. Uno ✓ Aparece · 14 horarios libres/.test(s), 'dice quién aparece y cuántos horarios tiene', s);
  ok(/Dr\. Dos ✗ Sin horarios: en su app/.test(s) && /Dr\. Tres ✗ No aparece: en su app tiene que entrar a «Turnero online»/.test(s), 'y por qué no aparece cada uno de los otros', s);
  ok(/Dra\. Casa ✓ Aparece · 1 horario libre/.test(s) && (await pg.$$('[data-chg="ctrWeb"]')).length === 3, 'los profesionales de la cuenta del centro aparecen en la lista, sin tilde');
  await pg.click('[data-chg="ctrWeb"][data-m="m2"]'); await pg.waitForTimeout(700);
  ok(sets.length === 1 && sets[0].p_member === 'm2' && sets[0].p_on === false && /Oculto: no aparece/.test(await txt(pg)), 'se puede ocultar a alguien del turnero', sets);
  /* con el SQL nuevo: prácticas por odontólogo y tilde también para los cargados en la cuenta del centro */
  nuevo = { web: true, casa: true, hide: [] }; sets.length = 0;
  await pg.click('[data-act="ctrTurLoad"]'); await pg.waitForTimeout(700); s = await txt(pg);
  ok(/Lunes a viernes · de 08:00 a 20:00/.test(s) && /Lunes, miércoles, viernes · de 09:00 a 12:00/.test(s) && /Cargado en la cuenta del centro/.test(s), 'muestra en qué días y horas aparece cada uno', s);
  ok((await pg.$$('[data-chg="ctrWeb"]')).length === 2 && (await pg.$$('[data-chg="ctrMot"]')).length === 3 && /Qué prácticas hace/.test(s), 'cada uno con su tilde y sus prácticas');
  await pg.click('[data-chg="ctrMot"][data-key="u-1"][data-k="endo"]'); await pg.waitForTimeout(700);
  ok(sets.length === 1 && sets[0].p_key === 'u-1' && JSON.stringify(sets[0].p_hide) === '["endo"]' && sets[0].p_show === undefined && !(await pg.isChecked('[data-key="u-1"][data-k="endo"]')), 'destildar una práctica la guarda', sets);
  await pg.click('[data-chg="ctrMot"][data-key="u-1"][data-k="control"]'); await pg.waitForTimeout(700);
  ok(/le destildaste todas las prácticas/.test(await txt(pg)), 'sin ninguna práctica avisa que no aparece');
  await pg.click('[data-chg="ctrMot"][data-key="u-1"][data-k="endo"]'); await pg.click('[data-chg="ctrMot"][data-key="u-1"][data-k="control"]'); await pg.waitForTimeout(1000);
  ok(JSON.stringify(nuevo.hide) === '[]' && (await pg.isChecked('[data-key="u-1"][data-k="endo"]')) && (await pg.isChecked('[data-key="u-1"][data-k="control"]')), 'dos toques seguidos se guardan los dos', JSON.stringify([nuevo.hide, sets]));
  await pg.click('[data-chg="ctrWeb"][data-key="p:c1"]'); await pg.waitForTimeout(700);
  ok(nuevo.casa === false && sets[sets.length - 1].p_key === 'p:c1' && sets[sets.length - 1].p_show === false && /Oculto: no aparece/.test(await txt(pg)), 'se puede ocultar a un cargado en la cuenta del centro', sets.slice(-1));
  await pg.screenshot({ path: process.env.SHOT || '/dev/null', type: 'png', fullPage: true }).catch(() => {});
  await pg.evaluate(() => window.App.acts.tnOpen({ getAttribute: () => null })); await pg.waitForTimeout(1200);
  const box = await pg.evaluate(() => (document.getElementById('tnCentro') || {}).innerText || '');
  ok(/Sos un centro/.test(box) && (await pg.$eval('#tnCentro input', e => e.value)) === 'https://odontovoz.com.ar/centro.html?c=C7K2M9QX', 'en «Turnero online» de la cuenta del centro está primero el link del centro', box);
  await pg.evaluate(() => { document.getElementById('tnHost').innerHTML = '<div>otra pantalla</div>'; }); await pg.waitForTimeout(400);
  ok(!!(await pg.$('#tnCentro')), 'si esa pantalla se redibuja, el link del centro vuelve a estar');
  await pg.click('#tnCentro [data-act="ctrTurVer"]'); await pg.waitForTimeout(800);
  ok(await pg.evaluate(() => window.App.S.tab === 'ctrpan' && !document.body.classList.contains('tn-on')) && /Turnero online del centro/.test(await txt(pg)), '«Ver quién aparece» lleva a la lista');
  ok(!errs.length, 'sin errores', errs.slice(0, 4));
  await b.close(); web.close(); process.exit(bad ? 1 : 0);
})();
