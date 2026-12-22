/* Prueba de SalaVoz: tótem de llegada, televisor de sala de espera, «pasar paciente», aviso por voz y ficha para imprimir.
   El servidor se simula en memoria (la lógica real del servidor se prueba en tests/sql/probar.sh).
   Uso: node tests/ui/sala.js    Necesita: npm i --no-save playwright jspdf@2.5.1 */
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..', '..'), CHROME = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => fs.existsSync(p));
const R = [], ok = (n, c, d) => R.push([n, !!c, d === undefined ? '' : String(d)]);
/* servidor simulado */
const srv = {
  items: { t1: { dni: '30111222', first: 'María', ini: 'P.', start: 930, pro: 'Dra. Pérez', st: 'pendiente' }, t2: { dni: '28999888', first: '<b>Juan</b>', ini: 'G.', start: 960, pro: 'Dr. Ruiz', st: 'confirmado' } },
  pending: [], calls: [], devs: [], seq: 0, lastList: null, lastCfg: null,
  rpc(fn, b) {
    b = b || {};
    if (fn === 'ov_sala_dev_info') return { ok: true, kind: /^T/.test(b.p_token) ? 'totem' : 'tv', cfg: { t: 'Consultorio Aurora', v: true, ads: ['Cepillate después de comer'] } };
    if (fn === 'ov_sala_find') { const d = String(b.p_dni || '').replace(/\D/g, ''); return { ok: true, acc: this.acc && this.acc[d], items: Object.keys(this.items).filter(k => this.items[k].dni === d).map(k => Object.assign({ k }, this.items[k])) }; }
    if (fn === 'ov_sala_accept') { this.acc = this.acc || {}; this.acc[String(b.p_dni)] = b.p_ver; this.accNew = (this.accNew || []).concat([{ dni: String(b.p_dni), v: b.p_ver, at: new Date().toISOString() }]); return { ok: true }; }
    if (fn === 'ov_sala_arrive') { const i = this.items[b.p_k]; if (!i || i.dni !== String(b.p_dni)) return { ok: false, msg: 'No encontramos ese turno.' }; i.st = 'llego'; i.arr = '10:05'; this.seqArr = (this.seqArr || 0) + 1; i.order = this.seqArr; this.pending.push({ k: b.p_k, arr: '10:05' }); return { ok: true, arr: '10:05' }; }
    if (fn === 'ov_sala_tv') {
      const wait = Object.keys(this.items).map(k => this.items[k]).filter(i => i.st === 'llego').sort((a, c) => a.order - c.order).map(i => ({ first: i.first, ini: i.ini, pro: i.pro, room: i.room || 'Consultorio 5', start: i.start, arr: i.arr }));
      const calls = Object.keys(this.items).map(k => this.items[k]).filter(i => i.st === 'en-atencion' && i.called).sort((a, c) => c.called - a.called).map(i => ({ first: i.first, ini: i.ini, room: i.room, pro: i.pro, at: i.called }));
      return { ok: true, wait, calls, seq: calls.length ? calls[0].at : 0, cfg: { t: 'Consultorio Aurora', v: true, ads: ['Cepillate después de comer'] } };
    }
    if (fn === 'ov_sala_sync') { this.lastList = b.p_list; this.lastCfg = b.p_cfg; const a = this.pending; this.pending = []; const n = this.accNew || []; this.accNew = []; return { ok: true, arrived: a, acc: n }; }
    if (fn === 'ov_sala_done') { (this.done = this.done || []).push(b.p_k); if (this.items[b.p_k]) this.items[b.p_k].called = null; return true; }
    if (fn === 'ov_sala_call') { this.calls.push([b.p_k, b.p_room]); return true; }
    if (fn === 'ov_sala_dev_list') return this.devs;
    if (fn === 'ov_sala_dev_new') { const t = (b.p_kind === 'totem' ? 'T' : 'V') + 'tok' + (this.devs.length + 1); this.devs.push({ token: t, kind: b.p_kind, name: b.p_name, seen: null }); return t; }
    if (fn === 'ov_sala_dev_del') { this.devs = this.devs.filter(d => d.token !== b.p_token); return null; }
    return null;
  }
};
(async () => {
  const b = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'], ...(CHROME ? { executablePath: CHROME } : {}) }), errs = [];
  const mkpage = async (w, h) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h } }), pg = await ctx.newPage();
    pg.on('pageerror', e => errs.push(e.message)); pg.on('dialog', d => d.accept().catch(() => {}));
    await pg.route('**/*', r => { const u = r.request().url(); if (u.startsWith('file:')) return r.continue(); const m = /\/rest\/v1\/rpc\/([a-z_]+)/.exec(u); if (!m) return r.abort(); const body = r.request().postData(); return r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(srv.rpc(m[1], body ? JSON.parse(body) : {})) }); });
    return pg;
  };
  const txt = pg => pg.evaluate(() => document.body.innerText.replace(/\s+/g, ' '));
  /* ---------- tótem ---------- */
  const tt = await mkpage(1024, 768); await tt.goto('file://' + path.join(ROOT, 'sitio', 'sala.html') + '?t=Ttok1'); await tt.waitForTimeout(500);
  const SH = process.env.SHOTS, shot = async (pg, n) => { if (SH) await pg.screenshot({ path: path.join(SH, n + '.png') }); };
  await shot(tt, 'totem-1');
  let t = await txt(tt); ok('tótem: pide el documento con teclado grande', /Bienvenido\/a a Consultorio Aurora/.test(t) && /Escribí tu número de documento/.test(t) && (await tt.$$('.pad button')).length === 12);
  const tipear = async d => { for (const c of d) await tt.click('.pad [data-d="' + c + '"]'); };
  await tipear('99999999'); await tt.click('.pad .go'); await tt.waitForTimeout(400); t = await txt(tt);
  ok('tótem: con un documento sin turno avisa y no muestra datos de nadie', /No encontramos un turno para hoy/.test(t) && !/María|Juan/.test(t));
  await tt.click('[data-x="home"]'); await tipear('30111222'); await tt.click('.pad .go'); await tt.waitForTimeout(400); t = await txt(tt);
  await shot(tt, 'totem-2');
  ok('tótem: la primera vez muestra los términos (pantalla de sala, datos, derechos) y deja no aceptar', /Pantalla de la sala de espera/.test(t) && /Tus derechos/.test(t) && /Leí y acepto/.test(t) && /No acepto/.test(t) && !/Historia clínica compartida/.test(t), t.slice(0, 200));
  await tt.click('[data-no]'); await tt.waitForTimeout(300); t = await txt(tt);
  ok('tótem: si no acepta, igual lo atienden (avisa a su odontólogo) y no se anota la aceptación', /te atendemos igual/.test(t) && !(srv.acc && srv.acc['30111222']));
  await tt.click('body'); await tt.waitForTimeout(9500); await tipear('30111222'); await tt.click('.pad .go'); await tt.waitForTimeout(400);
  await tt.click('[data-ok]'); await tt.waitForTimeout(400); t = await txt(tt);
  ok('tótem: al aceptar queda registrada la versión y recién ahí muestra su turno', srv.acc && srv.acc['30111222'] === '1');
  ok('tótem: reconoce al paciente y muestra su turno', /Hola, María/.test(t) && /15:30 hs/.test(t) && /Dra\. Pérez/.test(t) && /Confirmar que llegué/.test(t));
  ok('tótem: no muestra DNI, teléfono ni apellido completo', !/30\.?111\.?222/.test(t.replace(/Tu DNI/g, '')) && !/Pérez González/.test(t));
  await tt.click('[data-arr]'); await tt.waitForTimeout(400); t = await txt(tt);
  ok('tótem: confirma la llegada y pide esperar la llamada', /Ya estás en sala de espera/.test(t) && /te llamamos por la pantalla/.test(t) && srv.items.t1.st === 'llego');
  await tt.keyboard.press('Escape'); await tt.close();
  /* ---------- televisor ---------- */
  const tvp = await mkpage(1280, 720);
  await tvp.addInitScript(() => { window.__said = []; const real = window.speechSynthesis; window.SpeechSynthesisUtterance = function (t) { this.text = t; }; Object.defineProperty(window, 'speechSynthesis', { value: { speak: u => { window.__said.push(u.text); if (u.text.trim()) setTimeout(() => { if (u.onstart) u.onstart(); if (u.onend) u.onend(); }, 30); }, cancel() {}, getVoices: () => [{ lang: 'es-AR', name: 'x' }] }, configurable: true }); void real; });
  await tvp.goto('file://' + path.join(ROOT, 'sitio', 'sala.html') + '?t=Vtok1'); await tvp.waitForTimeout(900); await tvp.click('#snd');
  t = await txt(tvp); ok('televisor: muestra la sala de espera con nombre e inicial y el consultorio al que va', /María P\./.test(t) && /10:05 hs/.test(t) && /Consultorio 5/.test(t));
  ok('televisor: no muestra DNI ni profesional del paciente', !/30111222/.test(t));
  srv.items.t2.st = 'llego'; srv.items.t2.arr = '10:09'; srv.items.t2.order = 99; await tvp.waitForTimeout(3300);
  ok('televisor: los nombres con código raro no se ejecutan (se escribe como texto)', (await tvp.$$('#wl b')).length === 0 && /<b>Juan<\/b>/.test(await tvp.evaluate(() => document.querySelector('#wl').textContent)));
  srv.items.t1.st = 'en-atencion'; srv.items.t1.called = Date.now(); srv.items.t1.room = 'Consultorio 6'; await tvp.waitForTimeout(3600);
  await shot(tvp, 'tv');
  t = await txt(tvp); ok('televisor: «Pasar paciente» lo llama al consultorio en pantalla grande', /María P\./.test(t) && /→ Consultorio 6/.test(t));
  const said = await tvp.evaluate(() => window.__said); ok('televisor: dice en voz alta a quién llama y a dónde', said.some(s => /María P\., pasá al Consultorio 6/.test(s)), JSON.stringify(said));
  const v0 = (await tvp.evaluate(() => window.__said)).length;
  await tvp.click('#vz'); await tvp.waitForTimeout(200); ok('televisor: se puede apagar la voz con un botón', /Voz: no/.test(await txt(tvp)));
  srv.items.t2.st = 'en-atencion'; srv.items.t2.called = Date.now() + 5; srv.items.t2.room = 'Consultorio 3'; await tvp.waitForFunction(() => /Consultorio 3/.test(document.body.innerText), null, { timeout: 30000 });
  ok('televisor: con la voz apagada llama en pantalla pero no habla', /Consultorio 3/.test(await txt(tvp)) && !(await tvp.evaluate(() => window.__said)).some(x => /Consultorio 3/.test(x)), JSON.stringify(await tvp.evaluate(() => window.__said)) + ' ' + v0);
  await tvp.click('#vz'); await tvp.click('#vt'); await tvp.waitForTimeout(1500);
  ok('televisor: «Probar» dice una frase de prueba aunque la voz esté apagada', (await tvp.evaluate(() => window.__said)).some(x => /Prueba de voz/.test(x)));
  ok('televisor: ya no la muestra como esperando', !/María P\. 10:05/.test(await tvp.evaluate(() => document.querySelector('#wl').innerText.replace(/\s+/g, ' '))));
  ok('televisor: muestra los mensajes del consultorio', /Cepillate después de comer/.test(await txt(tvp)));
  await tvp.waitForFunction(() => /Esperá a que te llamemos/.test(document.body.innerText), null, { timeout: 40000 }); await tvp.waitForTimeout(3400);
  const pv = await tvp.evaluate(() => document.getElementById('prev').innerText); ok('televisor: los que ya se llamaron quedan en una lista chica «Ya llamados», sin ocupar la pantalla grande', /Ya llamados/i.test(pv) && /María P\. → Consultorio 6/.test(pv), pv);
  srv.items.t1.called = null; await tvp.waitForTimeout(3400);
  ok('televisor: cuando el profesional marca «Ya pasó», sale de la lista', !/María P\. → Consultorio 6/.test(await tvp.evaluate(() => document.getElementById('prev').innerText)));
  await tvp.close();
  /* ---------- app ---------- */
  const pg = await mkpage(1280, 860);
  await pg.addInitScript(() => { window.__said = []; window.SpeechSynthesisUtterance = function (t) { this.text = t; }; Object.defineProperty(window, 'speechSynthesis', { value: { speak: u => window.__said.push(u.text), cancel() {}, getVoices: () => [] }, configurable: true }); });
  await pg.goto('file://' + path.join(ROOT, 'index.html')); await pg.waitForTimeout(1800);
  await pg.addScriptTag({ path: path.join(ROOT, 'node_modules', 'jspdf', 'dist', 'jspdf.umd.min.js') });
  await pg.exposeFunction('__srv', (fn, body) => srv.rpc(fn, body));
  const r0 = await pg.evaluate(() => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); const A = window.App; return { on: A.salaOn(), btn: !!document.getElementById('drSala') }; });
  ok('app: sin habilitar, SalaVoz no aparece ni anda', r0.on === false && r0.btn === false);
  const out = await pg.evaluate(async () => {
    const A = window.App, S = A.S, o = {}; A.CFG.demo = false; A.CLINIC = 'Consultorio Aurora';
    A.salaOn = () => true; A.salaIsOwner = () => true; A.cloud.api = (p, op) => window.__srv(p.split('/rpc/')[1], op && op.body);
    const p = A.PATS[1]; p.dni = '30111222'; p.first = 'María'; p.last = 'Pérez'; A.derive(p); const t = A.today(), pro = A.PROS[0].id;
    A.mutate([t], () => { A.day(t).push({ id: 't1', pid: p.id, pro, date: t, start: 930, dur: 30, status: 'confirmado', what: 'Control', type: 'control' }); });
    A.salaWatch(); o.list = A.salaList().filter(x => x.k === 't1')[0];
    return o;
  });
  ok('app: manda al servidor solo DNI, nombre de pila e inicial, hora y estado (sin teléfono ni correo)', out.list && out.list.dni === '30111222' && out.list.first === 'María' && out.list.ini === 'P.' && !('phone' in out.list) && !('email' in out.list) && !('name' in out.list), JSON.stringify(out.list));
  srv.pending.push({ k: 't1', arr: '10:05' });
  const r1 = await pg.evaluate(async () => { const A = window.App; await A.salaSync(true); A.salaWatch(); await new Promise(r => setTimeout(r, 900)); const a = A.apptById('t1'); return { st: a.status, arr: a.arr, said: window.__said.slice(), pill: (document.getElementById('salaPill') || {}).textContent || '', last: A.salaLastSay }; });
  ok('app: la aceptación de los términos queda en la ficha del paciente con su versión', await pg.evaluate(() => { const A = window.App, p = A.PATS[1]; const pd = A.pd(p.id); return !!(pd.salaOk && pd.salaOk.v === '1' && pd.salaOk.at); }));
  ok('app: la llegada del tótem pasa el turno a «Llegó» con su hora', r1.st === 'llego' && r1.arr === '10:05', JSON.stringify(r1));
  ok('app: avisa por voz, corto: quién está en la sala de espera y cuántos esperan', r1.said.some(s => /^El paciente María Pérez está en la sala de espera\. Hay 1 paciente esperando\.$/.test(s)), JSON.stringify(r1.said));
  ok('app: aparece el aviso flotante «en la sala de espera»', /1 en la sala de espera/.test(r1.pill), r1.pill);
  /* la burbuja se arrastra y se achica */
  const bx = await pg.locator('#salaPill').boundingBox(); await pg.mouse.move(bx.x + 12, bx.y + bx.height / 2); await pg.mouse.down(); await pg.mouse.move(bx.x + 12 + 200, bx.y - 150, { steps: 6 }); await pg.mouse.up();
  const bx2 = await pg.locator('#salaPill').boundingBox();
  ok('app: la burbuja de la sala se puede arrastrar a otro lado', Math.abs(bx2.x - bx.x - 200) < 30 && bx2.y < bx.y - 100 && !(await pg.evaluate(() => (window.App.S.modal || {}).type === 'sala')), JSON.stringify([bx, bx2]));
  await pg.click('#salaPill .sp-x'); const mn = await pg.evaluate(() => { const e = document.getElementById('salaPill'); return e.classList.contains('sp-min') && e.textContent.trim() === '1'; });
  ok('app: se achica a un circulito con el número', mn); await pg.click('#salaPill .sp-open'); ok('app: se vuelve a agrandar', await pg.evaluate(() => /en la sala de espera/.test(document.getElementById('salaPill').textContent)));
  await pg.click('#salaPill .sp-x[data-act="salaHide"]'); await pg.waitForTimeout(200);
  ok('app: se puede ocultar la burbuja y queda un botón arriba con el número', await pg.evaluate(() => !document.getElementById('salaPill') && !!document.getElementById('salaBtn') && /1/.test(document.getElementById('salaBtn').textContent)));
  await pg.evaluate(() => { const A = window.App; A.S.modal = null; A.renderModal(); }); await pg.click('#salaBtn'); await pg.waitForTimeout(200);
  ok('app: el botón de arriba abre la lista para hacer pasar', await pg.evaluate(() => !!document.querySelector('#salaPop [data-act="salaPasar"]')));
  await pg.evaluate(() => { window.App.acts.salaShowPill(); }); await pg.waitForTimeout(200);
  ok('app: se puede volver a mostrar la burbuja', await pg.evaluate(() => !!document.getElementById('salaPill') && !document.getElementById('salaBtn')));
  ok('app: en el menú ⋮ de la agenda hay «Sala de espera»', await pg.evaluate(async () => { const A = window.App; A.S.modal = null; A.renderModal(); A.S.tab = 'agenda'; A.S.agMore = true; A.refresh(); await new Promise(r => setTimeout(r, 300)); const ok = !!document.querySelector('#view-agenda .more-menu [data-act="salaOpen"]'); A.S.agMore = false; A.refresh(); return ok; }));
  const r2 = await pg.evaluate(async () => { const A = window.App; A.CFG.sala = { rooms: {} }; A.CFG.sala.rooms[A.PROS[0].id] = 'Consultorio 6'; const r = await A.salaNext(); return { r, st: A.apptById('t1').status }; });
  ok('app: «Pasar al siguiente» llama al televisor con el consultorio del profesional', srv.calls.length === 1 && srv.calls[0][0] === 't1' && srv.calls[0][1] === 'Consultorio 6' && r2.st === 'en-atencion' && r2.r.ok, JSON.stringify([srv.calls, r2]));
  const r3 = await pg.evaluate(async () => { const A = window.App; A.apptById('t1').status = 'llego'; const r = await A.cmd.exec('Pasá al siguiente'); await new Promise(x => setTimeout(x, 400)); return r; });
  ok('app: por voz «pasá al siguiente» llama al paciente', r3 && r3.ok && /Consultorio 6/.test(r3.msg) && srv.calls.length === 2, JSON.stringify([r3, srv.calls]));
  const r4 = await pg.evaluate(async () => { const A = window.App; A.apptById('t1').status = 'confirmado'; const r = await A.cmd.exec('pasá al siguiente'); return r; });
  ok('app: sin nadie esperando, el comando por voz lo dice', r4 && r4.ok === false && /nadie en la sala/.test(r4.msg), JSON.stringify(r4));
  const r5 = await pg.evaluate(async () => { const A = window.App; A.apptById('t1').status = 'llego'; A.apptById('t1').arr = '10:05'; let got = null; const sv = A.saveFile; A.saveFile = (n, bl) => { got = { n, size: bl.size }; return Promise.resolve(true); }; const name = A.salaFicha('t1'); A.saveFile = sv; return { name, got }; });
  ok('app: arma la ficha de atención en PDF con el membrete del consultorio', r5.got && /^ficha-atencion-perez/.test(r5.got.n) && r5.got.size > 4000, JSON.stringify(r5));
  await pg.evaluate(() => { const A = window.App; A.afterRefresh(); });
  ok('app: aparece en el menú principal', await pg.evaluate(() => !!document.getElementById('drSala')));
  await pg.evaluate(() => { const A = window.App; A.acts.salaOpen(); }); await pg.waitForTimeout(500);
  t = await txt(pg);
  ok('app: la ventana lista a quien espera con «Pasar» y «Ficha»', /SalaVoz · Sala de espera/.test(t) && /Pasar al Consultorio 6/.test(t) && !!(await pg.$('[data-act="salaFicha"]')));
  await pg.click('[data-act="salaDevNew"][data-kind="totem"]'); await pg.waitForTimeout(400); await pg.click('[data-act="salaDevNew"][data-kind="tv"]'); await pg.waitForTimeout(400);
  t = await txt(pg); ok('app: el dueño crea el tótem y el televisor y ve sus links', srv.devs.length === 2 && /Tótem de llegada 1/.test(t) && /Televisor 1/.test(t) && (await pg.$$('[data-act="salaDevCopy"]')).length === 2, JSON.stringify(srv.devs));
  await shot(pg, 'app');
  await pg.click('[data-act="salaDevDel"][data-t="Vtok2"]'); await pg.waitForTimeout(400); ok('app: se puede quitar un equipo', srv.devs.length === 1);
  await pg.evaluate(() => { const A = window.App; A.CFG.sala.priv = 'first'; const l = A.salaList().filter(x => x.k === 't1')[0]; window.__l = l; });
  ok('app: con privacidad «solo el nombre» no se manda ni la inicial', (await pg.evaluate(() => window.__l)).ini === '');
  /* interruptor del aviso por voz: menú y burbuja, un solo valor para todo */
  const iv = await pg.evaluate(async () => { const A = window.App, o = {}; const mk = () => document.querySelector('#drSalaVoz'); A.salaVoiceSet(true); A.afterRefresh(); o.menuOn = !!mk() && mk().getAttribute('aria-pressed') === 'true' && /Activado/.test(mk().textContent);
    const n0 = window.__said.length; A.acts.salaVozTog(); A.afterRefresh(); o.menuOff = !!mk() && mk().getAttribute('aria-pressed') === 'false' && /Apagado/.test(mk().textContent); o.mudo = window.__said.length === n0;
    const b = document.createElement('button'); b.setAttribute('data-act', 'salaVozTog'); document.body.appendChild(b); b.click(); b.remove(); await new Promise(r => setTimeout(r, 700)); o.vuelve = /Activado/.test(mk().textContent) && window.__said.length === n0 + 1; return o; });
  ok('app: el menú tiene el interruptor del aviso por voz y refleja el estado', iv.menuOn && iv.menuOff, JSON.stringify(iv)); ok('app: apagado no habla y prendido confirma por voz', iv.mudo && iv.vuelve, JSON.stringify(iv));
  const q1 = await pg.evaluate(async () => { const A = window.App; A.S.modal = null; A.apptById('t1').status = 'llego'; A.apptById('t1').arr = '10:05'; delete A.apptById('t1').sc; A.acts.salaMin && 0; try { localStorage.setItem('odontovoz.salaPillMin', '0'); } catch (e) {} await A.salaCall('t1'); await new Promise(r => setTimeout(r, 300)); return { sc: A.apptById('t1').sc, pill: (document.getElementById('salaPill') || {}).textContent || '' }; });
  ok('app: después de llamar, la burbuja sigue flotando como «llamado»', q1.sc === 1 && /llamado/.test(q1.pill) && /María/.test(q1.pill), JSON.stringify(q1));
  await pg.click('#salaPill .sp-open'); await pg.waitForTimeout(200);
  ok('app: al tocar la burbuja se abre ahí mismo (sin ir a la configuración) con «Llamar de nuevo» y «Ya pasó»', await pg.evaluate(() => { const p = document.getElementById('salaPop'); return !!p && /Llamar de nuevo/.test(p.textContent) && /Ya pasó/.test(p.textContent) && !(window.App.S.modal && window.App.S.modal.type === 'sala'); }));
  const nc = srv.calls.length; await pg.click('#salaPop [data-act="salaPasar"]'); await pg.waitForTimeout(400);
  ok('app: «Llamar de nuevo» vuelve a llamar y la burbuja sigue abierta', srv.calls.length === nc + 1 && !!(await pg.$('#salaPop')));
  await pg.click('#salaPop [data-act="salaDone"]'); await pg.waitForTimeout(500);
  ok('app: «Ya pasó» avisa al televisor y saca al paciente de la burbuja', (srv.done || []).indexOf('t1') >= 0 && await pg.evaluate(() => !window.App.apptById('t1').sc && !document.getElementById('salaPop') && !document.getElementById('salaPill')), JSON.stringify(srv.done));
  await b.close();
  let mal = 0; R.forEach(([n, c, d]) => { if (!c) mal++; console.log((c ? '  ok  ' : ' MAL  ') + n + (c ? '' : '  → ' + d)); });
  if (errs.length) console.log('errores de JavaScript:', errs.slice(0, 5));
  console.log(mal || errs.length ? '\nFALLÓ' : '\ntodo bien (' + R.length + ' controles)'); process.exit(mal || errs.length ? 1 : 0);
})();
