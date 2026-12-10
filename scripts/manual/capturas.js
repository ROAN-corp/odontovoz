/* Saca las capturas del manual desde la app en modo prueba (datos de ejemplo) y les dibuja números rojos.
   Uso: NODE_PATH=$(npm root -g) node scripts/manual/capturas.js [id ...]   (sin ids = todas) → scripts/manual/img/*.jpg
   Marcas: ['text:Texto exacto', n] | ['css:selector', n]; opcional 'text:Texto@css-contenedor'. */
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const OUT = path.join(__dirname, 'img'); fs.mkdirSync(OUT, { recursive: true });
const FICHA = (t, i = 1) => `App.openFicha(App.PATS[${i}].id,'${t}')`;
const CAJA = s => `App.S.tab='caja';App.S.caja.sub='${s}';App.refresh()`;
const AG = "App.S.tab='agenda';App.refresh()";
const SHOTS = [
  ['inicio', "App.goHome()", [['css:[data-act=gear]', 1], ['text:Buscar paciente', 2], ['text:Paciente nuevo', 3], ['text:Agenda@main', 4], ['text:Para cobrar', 5], ['text:Primeros pasos', 6]]],
  ['menu', "App.acts.gear(document.createElement('button'))", [['text:Inicio@.drawer', 1], ['text:Agenda@.drawer', 2], ['text:Pacientes@.drawer', 3], ['text:Laboratorio@.drawer', 4], ['text:Caja@.drawer', 5], ['text:Stock de insumos@.drawer', 6], ['text:Liquidaciones@.drawer', 7], ['text:Mis ingresos@.drawer', 8], ['text:Presentaciones del mes@.drawer', 9]]],
  ['ajustes', "App.acts.ajOpen()", [['text:Centro, profesionales y horarios', 1], ['text:Prácticas y aranceles', 2], ['text:Obras sociales y aranceles', 3], ['text:Stock de insumos', 4], ['text:Turnero online', 5], ['text:Medios de pago y recargos', 6], ['text:Seguir con el paso 1', 7]]],
  ['agenda-dia', AG, [['text:Día', 1], ['text:Semana', 1], ['text:Mes', 1], ['text:+ Turno', 2], ['text:Más', 3], ['text:Todos', 4], ['text:jue@main', 5], ['text:18 turnos', 6]]],
  ['agenda-mas', AG + ";[...document.querySelectorAll('button')].find(e=>e.textContent.trim().startsWith('Más')).click()", [['text:+ Sobreturno', 1], ['text:Bloquear un horario', 2], ['text:Cancelar la agenda del día', 3], ['text:Agregar agenda un día', 4], ['text:Recordatorios del día', 5], ['text:Turnos libres', 6], ['text:Pendiente', 7]]],
  ['agenda-turno', AG + ";document.querySelector('[data-act=openAppt]').click()", [['text:Registrar seña', 1], ['text:Abrir ficha completa ›', 2], ['text:Cobrar / ver cuenta', 3], ['text:Datos principales', 4], ['text:Odontograma', 5]]],
  ['agenda-semana', AG + ";[...document.querySelectorAll('button')].find(e=>e.textContent.trim()==='Semana').click()", [['text:Semana', 1], ['text:+ Turno', 2]]],
  ['turno-nuevo', AG + ";App.acts.newAppt(document.createElement('button'))", [['text:Turno@.modal', 1], ['text:Sobreturno@.modal', 2], ['text:Bloquear@.modal', 3], ['text:Nota@.modal', 4], ['css:.modal input', 5], ['text:Profesional@.modal', 6], ['text:Motivo@.modal', 7], ['text:Duración@.modal', 8], ['text:Agendar@.modal', 9]]],
  ['pacientes', "App.S.tab='pacientes';App.refresh()", [['css:input', 1], ['text:+ Paciente nuevo', 2], ['text:Con turno hoy', 3], ['text:Todos, por apellido', 4]]],
  ['ficha', FICHA('datos'), [['text:Cuenta al día', 1], ['text:+ Turno', 2], ['text:Datos e historia', 3], ['text:Ver resumido', 4], ['text:Datos personales', 5], ['text:Anamnesis', 6]]],
  ['odontograma', FICHA('odon', 0), [['text:Odontograma', 1], ['text:Caries', 2], ['text:Ausente', 3], ['text:Ya lo tenía', 4], ['text:Lo hice yo hoy (se cobra)', 5]]],
  ['periodontograma', FICHA('perio'), [['text:Periodontograma', 1], ['text:+ Nuevo', 2], ['text:Empezar sondaje', 3]]],
  ['plan', FICHA('plan'), [['text:Plan de tratamiento en PDF', 1], ['text:Plan de tratamiento', 2], ['text:PDF', 3], ['text:Mostrar costos', 4], ['text:Ofrecer cuotas', 5]]],
  ['realizado', FICHA('hecho'), [['text:Realizado', 1], ['text:Falta hacer', 2], ['text:+ Registrar prestación realizada', 3]]],
  ['cuenta-paciente', FICHA('cuenta'), [['text:Saldo', 1], ['text:Prestado', 2], ['text:Cobrado', 3], ['text:Registrar cobro', 4], ['text:Cobrar antes de atender', 5], ['text:Agregar cargo', 6], ['text:Descuento / ajuste', 7], ['text:Estado de cuenta (PDF)', 8], ['text:Recibo', 9], ['text:Anular', 10]]],
  ['laboratorio-ficha', FICHA('lab'), []], ['recetas', FICHA('rx'), []], ['fotos', FICHA('img'), []], ['ortodoncia', FICHA('orto'), []], ['implantes', FICHA('implantes'), []], ['endodoncia', FICHA('endo'), []], ['escaneos', FICHA('scan'), []], ['documentos', FICHA('docs'), []],
  ['caja-hoy', CAJA('hoy'), [['text:Hoy', 1], ['text:Entró hoy', 2], ['text:Salió hoy', 3], ['text:Queda en el cajón', 4], ['text:Hay 5 cosas para revisar', 5], ['text:Abrir la caja', 6], ['text:Cerrar la caja', 7], ['text:− Anotar un gasto', 8], ['text:+ Anotar otro ingreso', 9], ['text:⇄ Mover plata', 10], ['text:📊 Ver en gráficos', 11]], 1250],
  ['caja-deben', CAJA('deben'), [['text:Te deben', 1], ['text:Te deben en total', 2], ['text:Pacientes', 3], ['text:Obras sociales', 4], ['text:Pacientes que deben', 5], ['text:Recordarle', 6]]],
  ['caja-pagar', CAJA('pagar'), [['text:Tenés que pagar', 1], ['text:Vencido', 2], ['text:Esta semana', 3], ['text:+ Anotar algo para pagar', 4], ['text:Cargar los gastos fijos del mes', 5], ['text:Ya lo pagué', 6], ['text:Editar', 7]]],
  ['caja-plata', CAJA('plata'), [['text:Tu plata', 1], ['text:Para empezar, decime con cuánto arrancás', 2], ['text:Guardar', 3], ['text:En el cajón', 4], ['text:En el banco', 5], ['text:En Mercado Pago', 6], ['text:El saldo no coincide', 7], ['text:Comisiones y plazos', 8]]],
  ['caja-mes', CAJA('mes'), [['text:El mes', 1], ['text:Entró', 2], ['text:Salió', 3], ['text:Te llevaste', 4], ['text:¿En qué se fue la plata?', 5]]],
  ['caja-historial', CAJA('hist'), [['text:Historial', 1]]],
  ['obras-sociales', "App.acts.osOpen()", [['text:Aranceles precargados de', 1], ['text:Buscar obra social', 2], ['text:OSDE', 3], ['text:Coseguros por %', 4], ['text:Federación RN', 5], ['text:+ Agregar', 6]]],
  ['presentaciones', "App.acts.presOpen()", [['text:OSDE', 2], ['text:Falta cargar@.modal', 3]]],
  ['medios-pago', "App.acts.payRatesOpen()", [['text:Usar valores preestablecidos', 1], ['text:Efectivo', 2], ['text:Crédito', 3], ['text:Guardar', 4]]],
  ['liquidaciones', "App.S.tab='liq';App.refresh()", []],
  ['stock', "App.acts.stkOpen()", [['text:Mi stock', 1], ['text:Comprar stock', 2], ['text:Movimientos', 3], ['text:Consumo por práctica', 4]]],
  ['laboratorio', "App.acts.labAllOpen()", [['text:Activos', 1], ['text:Mis laboratorios', 2], ['text:+ Trabajo', 3]]],
  ['whatsapp', "App.acts.waCfg()", []], ['avisos', "App.acts.notifOpen()", []], ['mis-ingresos', "App.acts.misOpen()", []], ['planes', "App.acts.planOpen()", []],
  
  ['turnero-paciente', "App.acts.tnOpen()", [['text:Sacar turno', 1], ['text:Ya tengo un turno', 2], ['text:¿Qué necesitás?', 3], ['text:¿Con quién?', 4], ['text:Elegir día y hora ›', 5]]],
  ['equipo', "App.acts.cfgOpen()", []],
  ['ficha-datos', FICHA('datos', 2), [['text:Motivo de la consulta', 1], ['text:Agregar fotos o radiografías', 2], ['text:Datos personales', 3], ['text:Anamnesis', 4], ['text:✎ Editar anamnesis', 5], ['text:Firmar anamnesis con el paciente', 6], ['text:Evolución clínica', 7], ['text:Dictar', 8], ['text:Agregar a la historia', 9], ['text:📜 Cargar historia anterior', 10], ['text:Borrar', 11]], 2000],
  ['cfg-profesionales', "App.acts.cfgOpen();[...document.querySelectorAll('button')].find(e=>e.textContent.trim()==='Profesionales'&&e.closest('.modal')).click()", []],
  ['cfg-agenda', "App.acts.cfgOpen();[...document.querySelectorAll('button')].find(e=>e.textContent.trim()==='Agenda'&&e.closest('.modal')).click()", []],
  ['cfg-turnero', "App.acts.cfgOpen();[...document.querySelectorAll('button')].find(e=>e.textContent.trim()==='Turnero online'&&e.closest('.modal')).click()", []],
  ['cfg-datos', "App.acts.cfgOpen();[...document.querySelectorAll('button')].find(e=>e.textContent.trim()==='Datos y copia'&&e.closest('.modal')).click()", []],
  ['ayuda-voz', "App.acts.voiceHelp()", []],
];
const want = process.argv.slice(2);
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1000, height: 900 } });
  pg.on('pageerror', e => console.log('ERR', e.message));
  await pg.route('**/*', r => (r.request().url().startsWith('file:') ? r.continue() : r.abort()));
  await pg.goto('file://' + path.resolve(__dirname, '../../index.html')); await pg.waitForTimeout(2500);
  await pg.evaluate(() => { document.querySelectorAll('#intro,.intro').forEach(x => x.remove()); App.S.modal = null; App.CFG.demo = false; App.renderModal();
    const st = document.createElement('style'); st.textContent = '[data-act=handsFree],[data-act=voiceToggle],[data-act=voiceStop],[data-act=vdMini]{display:none!important}'; document.head.appendChild(st); });
  for (const [id, js, marks, h] of SHOTS) {
    if (want.length && !want.includes(id)) continue;
    await pg.setViewportSize({ width: 1000, height: h || 900 }); await pg.waitForTimeout(500);
    await pg.evaluate("App.S.modal=null;App.renderModal();document.querySelectorAll('.mk').forEach(e=>e.remove())");
    try { await pg.evaluate("App.S.tab='inicio';App.refresh()"); await pg.evaluate(js); } catch (e) { console.log('NAV', id, e.message.slice(0, 80)); }
    await pg.waitForTimeout(1200);
    const miss = await pg.evaluate(marks => {
      const vis = e => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight && getComputedStyle(e).visibility !== 'hidden'; };
      const miss = [];
      marks.forEach(([spec, n]) => {
        let [q, scope] = spec.split('@'); let el = null;
        const root = scope ? [...document.querySelectorAll(scope)].find(vis) : document; if (scope && !root) { miss.push(spec); return; }
        if (q.startsWith('css:')) el = [...root.querySelectorAll(q.slice(4))].find(vis);
        else { const t = q.slice(5); let best = null, ba = 1e12;
          root.querySelectorAll('*').forEach(e => { if (!vis(e)) return; const x = (e.textContent || '').replace(/\s+/g, ' ').trim(); const ph = e.placeholder || '';
            if (x === t || (e.tagName === 'INPUT' && ph.includes(t)) || (x.startsWith(t) && x.length < t.length + 60)) { const r = e.getBoundingClientRect(), a = r.width * r.height; if (a < ba) { ba = a; best = e; } } });
          el = best; }
        if (!el) { miss.push(spec); return; }
        const r = el.getBoundingClientRect(), d = document.createElement('div'); d.className = 'mk';
        d.style.cssText = `position:fixed;left:${r.left - 3}px;top:${r.top - 3}px;width:${r.width + 6}px;height:${r.height + 6}px;border:2.5px solid #e11d48;border-radius:8px;pointer-events:none;z-index:2147483647;box-shadow:0 0 0 1px #fff`;
        const c = document.createElement('div'); c.textContent = n; c.style.cssText = 'position:absolute;left:-13px;top:-13px;min-width:24px;height:24px;border-radius:12px;background:#e11d48;color:#fff;font:700 14px/24px Arial,sans-serif;text-align:center;border:2px solid #fff;padding:0 3px';
        d.appendChild(c); document.body.appendChild(d); });
      return miss; }, marks);
    if (miss.length) console.log('SIN MARCA', id, miss.join(' | '));
    if ((h || 0) > 1300) { for (let k = 0, y = 0; y < h; k++, y += 1000) await pg.screenshot({ path: path.join(OUT, id + '-' + 'abc'[k] + '.jpg'), type: 'jpeg', quality: 80, clip: { x: 0, y, width: 1000, height: Math.min(1000, h - y) } }); }
    else await pg.screenshot({ path: path.join(OUT, id + '.jpg'), type: 'jpeg', quality: 80 });
  }
  await b.close(); console.log('capturas listas');
})();
