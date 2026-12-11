/* ===== 1.75: Mudanza desde cualquier programa: Excel o CSV con pacientes, agenda y evoluciones (varias hojas), con las columnas reconocidas por su nombre ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, $ = q => document.querySelector(q);
  const N = s => String(s == null ? '' : s).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  /* nombre que usa OdontoVoz para cada columna → todas las formas en que los otros programas la llaman */
  const CANON = [
    ['Fecha', /^(fecha|date|dia|fecha (de |del )?(turno|cita|inicio|desde|atencion|evolucion|consulta|visita|registro)|fecha y hora|fecha hora( inicio| turno| cita)?|fechahora|datetime|date time|start( date| time| at)?|inicio|desde|starts at|scheduled( at| for)?|appointment( date| time)?|fecha hora de inicio|comienzo)$/],
    ['Hora', /^(hora|time|hora (de |del )?(inicio|turno|cita|desde|comienzo)|inicio hora|start time|desde hora|horario)$/],
    ['Paciente', /^(paciente|patient|nombre y apellido|apellido y nombres?|apellidos? y nombres?|apellido nombre|apellido coma nombre|nombre completo|paciente nombre completo|nombre del paciente|full name|ayn|cliente|nombre apellido)$/],
    ['Apellido', /^(apellidos?|last name|surname|paciente apellidos?)$/],
    ['Nombre', /^(nombres?|first name|paciente nombres?|given name)$/],
    ['DNI', /^(dni|documento|nro (de )?doc(umento)?|numero (de )?documento|n doc(umento)?|doc|paciente dni|dni paciente|cuil|nro documento paciente)$/],
    ['ID paciente', /^(id paciente|paciente id|nro paciente|numero de paciente|codigo paciente|codigo de paciente|nro hc|n hc|historia clinica|id cliente|patient id)$/],
    ['Profesional', /^(profesional|odontologo|doctor|dentista|prestador|medico|agenda|usuario|dr|dra|professional|provider|profesional asignado|atendido por)$/],
    ['Motivo', /^(motivo|tratamiento|prestacion|practica|tipo|tipo (de )?turno|concepto|asunto|title|titulo|servicio|motivo (de )?(la )?(consulta|cita|turno))$/],
    ['Estado', /^(estado|status|situacion|asistio|estado (del )?turno)$/],
    ['Duración', /^(duracion|dur|duration|minutos|tiempo|duracion minutos)$/],
    ['Evolución', /^(evolucion|evoluciones|observacion|observaciones|descripcion|detalle|texto|nota|notas|comentarios?|anotacion|anotaciones|diagnostico|tratamiento realizado|procedimiento|indicaciones|historia|detalle (de la )?atencion|practica realizada|trabajo realizado)$/]
  ];
  const canon = h => { const n = N(h); const c = CANON.filter(x => x[1].test(n))[0]; return c ? c[0] : ''; };

  /* una celda de Excel → texto que entiende el importador (fechas con hora: AAAA-MM-DDTHH:MM; solo hora: HH:MM) */
  const p2 = n => String(n).padStart(2, '0');
  function cell(v) {
    if (v == null) return '';
    if (v instanceof Date) {
      if (isNaN(v)) return '';
      const d = new Date(Math.round(v.getTime() / 60000) * 60000), y = d.getFullYear(), hm = p2(d.getHours()) + ':' + p2(d.getMinutes());
      if (y < 1901) return hm;
      return y + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + (d.getHours() || d.getMinutes() ? 'T' + hm : '');
    }
    return String(v).trim();
  }
  const frac = v => { const m = Math.round(v * 1440); return p2(Math.floor(m / 60) % 24) + ':' + p2(m % 60); };

  function parseCSV(text) {
    const first = text.split(/\r?\n/, 1)[0] || '', cnt = c => first.split(c).length, delim = cnt(';') >= cnt(',') && cnt(';') >= cnt('\t') ? ';' : (cnt('\t') > cnt(',') ? '\t' : ',');
    const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true;
      else if (c === delim) { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
      else if (c !== '\r') f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }

  /* clasifica una tabla: 'agenda', 'evol' o 'pac' (o '' si no se entiende) y la deja con los nombres de columna de OdontoVoz */
  function table(rows, label) {
    rows = rows.filter(r => r.some(c => String(c == null ? '' : c).trim()));
    if (rows.length < 2) return null;
    let hi = 0; for (let i = 0; i < Math.min(8, rows.length); i++) if (rows[i].filter(c => canon(c) || A.impGuess(c)).length >= 2) { hi = i; break; }
    rows = rows.slice(hi);
    const head = rows[0].map(h => String(h == null ? '' : h).trim()), cn = head.map(canon);
    const has = k => cn.indexOf(k) >= 0, body = rows.slice(1);
    const who = has('Paciente') || has('Apellido') || has('Nombre') || has('DNI') || has('ID paciente');
    const di = cn.indexOf('Fecha'), sample = di >= 0 ? body.slice(0, 25).map(r => cell(r[di])) : [];
    const dateTime = sample.some(s => /\d[:.h]\d{2}/.test(s) || /T\d\d:\d\d/.test(s));
    let kind = '';
    if (di >= 0 && who && (has('Hora') || dateTime)) kind = 'agenda';
    else if (di >= 0 && who && has('Evolución')) kind = 'evol';
    else if (head.filter(h => A.impGuess(h)).length >= 2) kind = 'pac';
    if (!kind) return null;
    if (kind === 'agenda' && !has('Motivo') && has('Evolución')) cn[cn.indexOf('Evolución')] = 'Motivo';
    const used = {};
    const keys = head.map((h, i) => { let k = cn[i] || h || ('Columna ' + (i + 1)); if (used[k]) k = h || (k + ' ' + (i + 1)); used[k] = 1; return k; });
    return { kind, label, head, keys, body, ci: cn };
  }
  const objects = t => t.body.map(r => { const o = {}; t.keys.forEach((k, i) => { let v = r[i]; if (typeof v === 'number' && t.ci[i] === 'Hora' && v > 0 && v < 1) v = frac(v); else v = cell(v); if (v !== '') o[k] = v; }); return o; }).filter(o => Object.keys(o).length > 1);

  function loadXLSX() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = () => res(window.XLSX); s.onerror = () => rej(new Error('Para leer archivos de Excel hace falta internet. También podés guardarlo como CSV desde Excel y subir ese.')); document.head.appendChild(s); });
  }
  async function readAll(f) {
    const out = [];
    if (/\.(xlsx|xls)$/i.test(f.name)) {
      const X = await loadXLSX(), wb = X.read(await f.arrayBuffer(), { type: 'array', cellDates: true });
      wb.SheetNames.forEach(n => { const t = table(X.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: '' }), n); if (t) out.push(t); });
    } else {
      const buf = await f.arrayBuffer(); let t = new TextDecoder('utf-8').decode(buf); if (/\uFFFD/.test(t)) t = new TextDecoder('windows-1252').decode(buf);
      const tb = table(parseCSV(t.replace(/^﻿/, '')), f.name); if (tb) out.push(tb);
    }
    return out;
  }
  A.mudTables = (rows, label) => table(rows, label);   // para las pruebas

  const prevMF = A.modalFns.importPats;
  A.modalFns.importPats = function (m) {
    let h = prevMF.apply(this, arguments);
    if (m && m.step === 1) h = h.replace('<li><b>O con un Excel</b> que te dé el sistema anterior (listado de pacientes).</li>', '<li><b>O con un Excel o CSV</b> de cualquier programa: pacientes, <b>agenda (turnos)</b> y evoluciones. Si tiene varias hojas, se leen todas y se reconocen solas por sus columnas (paciente, fecha, hora, profesional…).</li>');
    return h;
  };

  /* de las tablas ya leídas arma la ventana de importación; devuelve false si no hay agenda ni evoluciones (y no se fuerza) */
  A.mudFromTabs = (tabs, name, force) => {
    const ag = tabs.filter(t => t.kind === 'agenda'), ev = tabs.filter(t => t.kind === 'evol'), pt = tabs.filter(t => t.kind === 'pac').sort((a, b) => b.body.length - a.body.length)[0];
    if (!ag.length && !ev.length && !(force && pt)) return false;
    const rows = pt ? [pt.head].concat(pt.body.map(r => pt.head.map((h, i) => { const v = r[i]; return v instanceof Date ? cell(v) : String(v == null ? '' : v).trim(); }))) : [['Apellido y nombre']];
    const map = rows[0].map(h => A.impGuess(h)); map.forEach((k, i) => { if (k && map.indexOf(k) !== i) map[i] = ''; });
    const ic = pt ? pt.ci.indexOf('ID paciente') : -1, ids = pt ? pt.body.map(r => (ic >= 0 ? String(r[ic] == null ? '' : r[ic]).trim() : '')) : [];
    const appts = [].concat.apply([], ag.map(objects)), notes = [].concat.apply([], ev.map(objects));
    S.modal = { type: 'importPats', step: 2, rows, map, name, extra: { appts, notes, source: 'excel', ids }, past: false, onlyActive: rows.length - 1 > 5000 };
    A.renderModal(); return true;
  };
  A.mudRead = readAll; A.mudObjects = objects; A.mudCell = cell;

  const prev = A.chg.impFile;
  A.chg.impFile = async el => {
    const f = el.files && el.files[0]; if (!f || /\.json$/i.test(f.name)) return prev(el);
    const msg = $('#impMsg');
    try {
      if (msg) msg.textContent = 'Leyendo el archivo…';
      const tabs = await readAll(f);
      if (!A.mudFromTabs(tabs, f.name)) { if (msg) msg.textContent = ''; return prev(el); }
    } catch (e) { if (msg) msg.textContent = e.message || 'No se pudo leer el archivo.'; }
  };
})();
