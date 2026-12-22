/* 1.151: la sala del centro la manejan la administración y la secretaría. Datos inventados. Uso: node tests/ui/sala-recepcion.js  (SHOT=carpeta) */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), SHOT = process.env.SHOT || '';
const CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
let bad = 0; const ok = (c, t, x) => { if (!c) bad++; console.log((c ? '  ok  ' : ' MAL  ') + t + (c ? '' : ' ' + JSON.stringify(x === undefined ? '' : x))); };
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  async function app(kind) {
    const calls = [], srv = { room: [], called: [] };
    const pg = await (await b.newContext({ viewport: { width: 1200, height: 820 } })).newPage(); pg.on('pageerror', e => errs.push(e.message));
    await pg.addInitScript(() => { window.__said = []; window.SpeechSynthesisUtterance = function (t) { this.text = t; }; Object.defineProperty(window, 'speechSynthesis', { value: { speak: u => window.__said.push(u.text), cancel() {}, getVoices: () => [] }, configurable: true }); });
    await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
    await pg.exposeFunction('__srv', (fn, body) => {
      calls.push([fn, body]);
      if (fn === 'ov_sala_room') return { ok: true, items: srv.room };
      if (fn === 'ov_sala_room_call') { const x = srv.room.find(i => i.k === body.p_k); if (x) { x.st = 'en-atencion'; x.sc = true; } return true; }
      if (fn === 'ov_sala_room_del') { srv.room = srv.room.filter(i => i.k !== body.p_k); return true; }
      if (fn === 'ov_sala_done') { srv.room = srv.room.filter(i => i.k !== body.p_k); return true; }
      if (fn === 'ov_sala_sync') { const c = srv.called; srv.called = []; return { ok: true, arrived: [], acc: [], called: c }; }
      return null;
    });
    await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
    await pg.evaluate(kind => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App;
      A.DEMO = false; A.CFG.demo = false; A.cloud.readonly = false; A.cloud.sync = async () => {}; A.cloud.conf = () => ({ url: 'x', key: 'y' }); A.cloud.api = (p, o) => window.__srv(p.split('/rpc/')[1] || '', o && o.body);
      A.cloud.session = { user: { id: kind === 'secre' ? 'u2' : 'u1' }, access_token: 'x', expires_at: 9e9 }; A.cloud.ownerId = 'u1'; A.cloud.member = null;
      if (kind === 'odo') { A.cloud.lic = {}; A.centroLink = () => ({ status: 'activo', sala: true, room: '3' }); }
      else A.cloud.lic = { sala: true, centro: true };
      if (kind === 'secre') { A.memberRaw = () => ({ role: 'recepcion', perms: {} }); A.perm = () => true; A.isCarga = () => true; } }, kind);
    return { pg, calls, srv };
  }
  const sync = pg => pg.evaluate(async () => { await window.App.salaRoomSync(true); await new Promise(r => setTimeout(r, 800)); });
  const juan = { k: 'aaaa1111~z9', st: 'llego', start: 660, pro: 'Dra. Prueba', room: '2', arr: '10:55', sc: false, aviso: false, name: 'Juan Inventado' };

  for (const kind of ['centro', 'secre']) {
    const who = kind === 'centro' ? 'administración' : 'secretaría';
    const t = await app(kind); await sync(t.pg);
    t.srv.room = [Object.assign({}, juan)]; await sync(t.pg);
    const s = await t.pg.evaluate(() => ({ said: window.__said.slice(), pill: (document.getElementById('salaPill') || {}).textContent || '' }));
    ok(s.said.some(x => /El paciente Juan Inventado está en la sala de espera\. Turno con Dra\. Prueba\./.test(x)), who + ': se anuncia por voz al llegar', s.said);
    ok(/Juan Inventado/.test(s.pill), who + ': aparece en la burbuja de la sala', s.pill);
    await sync(t.pg); ok((await t.pg.evaluate(() => window.__said.length)) === 1, who + ': no lo repite');
    await t.pg.evaluate(() => window.App.acts.salaOpen()); await t.pg.waitForTimeout(400);
    const txt = await t.pg.$eval('#salaList', e => e.textContent);
    ok(/Juan Inventado/.test(txt) && /Pasar al Consultorio 2/.test(txt), who + ': en la ventana de SalaVoz con «Pasar al Consultorio 2»', txt);
    if (SHOT && kind === 'secre') await t.pg.screenshot({ path: path.join(SHOT, 'recepcion-ventana.png') });
    await t.pg.click('#salaList button[data-act="salaPasar"]'); await t.pg.waitForTimeout(500);
    const c = t.calls.find(x => x[0] === 'ov_sala_room_call');
    ok(c && c[1].p_k === juan.k && c[1].p_room === 'Consultorio 2', who + ': lo llama al consultorio de ese odontólogo', c);
    ok(/Ya pasó/.test(await t.pg.$eval('#salaList', e => e.textContent)), who + ': queda como llamado, con «Ya pasó»');
    await t.pg.click('#salaList button[data-act="salaDone"]'); await t.pg.waitForTimeout(500);
    ok(!/Juan Inventado/.test(await t.pg.$eval('#salaList', e => e.textContent)), who + ': «Ya pasó» lo saca');
    t.srv.room = [{ k: 'aviso-55666777', st: 'llego', start: null, pro: null, room: null, arr: '11:20', sc: false, aviso: true, dni: '55666777', name: 'Paciente' }]; await sync(t.pg);
    const av = await t.pg.$eval('#salaList', e => e.textContent);
    ok(/DNI 55666777/.test(av) && /sin turno encontrado/.test(av) && /Llamar a recepción/.test(av), who + ': el aviso sin turno se ve con el documento', av);
    await t.pg.click('#salaList button[data-act="salaAvisoOk"]'); await t.pg.waitForTimeout(500);
    ok(!t.srv.room.length, who + ': y se puede quitar');
    await t.pg.close();
  }

  /* el odontólogo vinculado: no pide la sala de los demás y se entera de que recepción llamó a su paciente */
  const o = await app('odo');
  await o.pg.evaluate(() => { const A = window.App, t = A.today(), p = A.addPatient({ first: 'Uno', last: 'Inventado', phone: '1155550001', dni: '30111222' });
    A.mutate([t], () => { A.day(t).push({ id: 'o1', pid: p.id, pro: A.PROS[0].id, date: t, start: 600, dur: 30, status: 'llego', arr: '09:55', what: 'Control' }); }); });
  o.srv.called = [{ k: 'o1', sc: true }];
  const r = await o.pg.evaluate(async () => { const A = window.App; await A.salaRoomSync(true); await A.salaSync(true); await new Promise(r => setTimeout(r, 300)); const a = A.apptById('o1'); return { st: a.status, sc: a.sc }; });
  ok(r.st === 'en-atencion' && r.sc === 1, 'odontólogo: el llamado de recepción le cambia el turno a «en atención»', r);
  ok(!o.calls.some(x => x[0] === 'ov_sala_room'), 'odontólogo: no consulta la sala de los demás');
  ok(!errs.length, 'sin errores', errs.slice(0, 4));
  await b.close(); process.exit(bad ? 1 : 0);
})();
