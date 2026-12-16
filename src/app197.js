/* ===== 1.128: Cierre de la obra social · se sube lo que liquidó la obra social (Excel o CSV) y se compara con lo presentado: qué pagó de menos, qué no apareció, qué faltó; y antes de cerrar avisa qué prácticas no tienen código ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, esc = A.esc, MF = A.modalFns, $ = q => document.querySelector(q);
  if (!A.osMonth || !MF || !MF.presDet) return;
  const N = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  const dig = s => String(s == null ? '' : s).replace(/\D/g, '');
  const codeKey = s => String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]/g, '');
  const monLabel = m => A.cap(new Date(+m.slice(0, 4), +m.slice(5) - 1, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' }));
  const KEYS = [['dni', 'DNI'], ['afil', 'N° de afiliado'], ['name', 'Paciente (nombre completo)'], ['last', 'Apellido'], ['first', 'Nombre'], ['date', 'Fecha de la práctica'], ['code', 'Código'], ['amt', 'Importe liquidado'], ['obs', 'Observaciones / débito']];

  /* ---------- leer el archivo ---------- */
  function parseCSV(text) {
    const l0 = text.split('\n')[0] || '', sep = (l0.match(/;/g) || []).length > (l0.match(/,/g) || []).length ? ';' : (l0.indexOf('\t') >= 0 ? '\t' : ',');
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) { if (ch === '"' && text[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
      else if (ch === '"') q = true; else if (ch === sep) { row.push(cur); cur = ''; } else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); rows.push(row); row = []; cur = ''; } else cur += ch;
    }
    if (cur || row.length) { row.push(cur); rows.push(row); }
    return rows.filter(r => r.some(c => String(c).trim()));
  }
  function loadX() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = () => res(window.XLSX); s.onerror = () => rej(new Error('Para leer un Excel hace falta internet. Si no, guardalo como CSV desde Excel y subí ese.')); document.head.appendChild(s); });
  }
  async function readFile(f) {
    if (/\.(xlsx|xls)$/i.test(f.name)) {
      const X = await loadX(), wb = X.read(await f.arrayBuffer(), { type: 'array', cellDates: true }), ws = wb.Sheets[wb.SheetNames[0]];
      return X.utils.sheet_to_json(ws, { header: 1, raw: true, defval: '' });
    }
    const buf = await f.arrayBuffer(); let txt;
    try { txt = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { txt = new TextDecoder('windows-1252').decode(buf); }
    return parseCSV(txt);
  }

  /* ---------- columnas ---------- */
  const GUESS = [
    ['dni', /\b(dni|documento|doc|nro doc|n doc|n° doc)\b/], ['afil', /afiliad|credencial|beneficio|n[°o]? ?benef/], ['last', /^apellido/], ['first', /^nombres?$/],
    ['name', /paciente|apellido y nombre|nombre y apellido|beneficiari|apellido, nombre/], ['date', /fecha|fec\b|realiz|atencion|prestacion fecha/],
    ['code', /codigo|cod\b|cod\.|prestac|practica|nomenclador/], ['amt', /liquidad|pagad|neto|a pagar|abonad|reconocid/], ['amt', /importe|monto|valor|total/], ['obs', /observ|motivo|debito|rechazo|glosa|estado/],
  ];
  function headerRow(rows) {
    for (let i = 0; i < Math.min(rows.length, 20); i++) { const r = rows[i].map(N); if (r.filter(Boolean).length >= 3 && r.some(c => /dni|documento|afiliad|paciente|apellido|codigo|importe|fecha/.test(c))) return i; }
    return 0;
  }
  function guessMap(h) {
    const map = {}; h.forEach((c, i) => { const n = N(c); GUESS.forEach(g => { if (map[g[0]] == null && g[1].test(n) && !Object.keys(map).some(k => map[k] === i)) map[g[0]] = i; }); });
    return map;
  }
  const toDate = v => {
    if (v instanceof Date && !isNaN(v)) return v.getFullYear() + '-' + String(v.getMonth() + 1).padStart(2, '0') + '-' + String(v.getDate()).padStart(2, '0');
    if (typeof v === 'number' && v > 25000 && v < 80000) { const d = new Date(Math.round((v - 25569) * 86400000)); return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0') + '-' + String(d.getUTCDate()).padStart(2, '0'); }
    const s = String(v == null ? '' : v).trim(); let m;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
    if ((m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/.exec(s))) { const y = m[3].length === 2 ? '20' + m[3] : m[3]; return y + '-' + m[2].padStart(2, '0') + '-' + m[1].padStart(2, '0'); }
    return '';
  };
  const toNum = v => (v === '' || v == null ? null : typeof v === 'number' ? v : (/\d/.test(String(v)) ? A.parseMoney(v) : null));

  /* ---------- pacientes: cómo se reconocen ---------- */
  const tokens = s => N(s).replace(/[^a-z0-9 ]/g, ' ').split(' ').filter(x => x.length > 1).sort();
  const sameName = (a, b) => { if (!a.length || !b.length) return false; if (a.join(' ') === b.join(' ')) return true; const [s, l] = a.length <= b.length ? [a, b] : [b, a]; return s.length >= 2 && s.every(t => l.indexOf(t) >= 0); };
  const patKey = p => ({ dni: dig(p.dni), afil: dig(p.afil), name: tokens((p.last || '') + ' ' + (p.first || '') + (p.last || p.first ? '' : ' ' + (p.name || ''))) });
  const rowKey = (r, map) => {
    const g = k => (map[k] == null ? '' : r[map[k]]);
    return { dni: dig(g('dni')), afil: dig(g('afil')), name: tokens(map.name != null ? g('name') : (g('last') + ' ' + g('first'))) };
  };
  const samePat = (a, b) => (a.dni.length >= 6 && a.dni === b.dni) || (a.afil.length >= 4 && a.afil === b.afil) || sameName(a.name, b.name);

  /* ---------- el cruce ---------- */
  function compare(m) {
    const ours = A.osMonth(m.m, m.id).map(r => ({ r, key: patKey(r.pat), used: false })), res = { ok: [], dif: [], falta: [], extra: [], rows: 0, got: 0, exp: 0 };
    const map = m.map, body = m.rows.slice(m.hdr + 1).filter(r => r.some(c => String(c == null ? '' : c).trim()));
    body.forEach(r => {
      const k = rowKey(r, map); if (!k.dni && !k.afil && !k.name.length) return;
      const amt = map.amt == null ? null : toNum(r[map.amt]), date = map.date == null ? '' : toDate(r[map.date]), code = map.code == null ? '' : codeKey(r[map.code]), obs = map.obs == null ? '' : String(r[map.obs] == null ? '' : r[map.obs]).trim();
      const line = { who: ((map.name != null ? r[map.name] : ((map.last != null ? r[map.last] : '') + ' ' + (map.first != null ? r[map.first] : ''))) || '').toString().trim() || ('DNI ' + (k.dni || k.afil)), dni: k.dni, date, code: map.code == null ? '' : String(r[map.code] == null ? '' : r[map.code]).trim(), amt, obs };
      res.rows++; if (amt) res.got += amt;
      let best = null, bs = -1;
      ours.forEach(o => {
        if (o.used || !samePat(k, o.key)) return;
        const oc = codeKey(o.r.code), ce = code && oc && code === oc, de = date && date === o.r.t.doneDate;
        if (!(ce || de || (!code && !date) || !oc)) return;
        const sc = (ce ? 2 : 0) + (de ? 2 : 0) + ((!code && !date) ? 1 : 0);
        if (sc > bs) { bs = sc; best = o; }
      });
      if (!best) { res.extra.push(line); return; }
      best.used = true; const exp = best.r.cov; line.exp = exp; line.ours = best.r; if (exp != null) res.exp += exp;
      if (exp != null && amt != null && Math.abs(amt - exp) > 1) { line.diff = Math.round((amt - exp) * 100) / 100; res.dif.push(line); } else if (amt === 0 && exp) { line.diff = -exp; res.dif.push(line); } else res.ok.push(line);
    });
    ours.filter(o => !o.used).forEach(o => { res.falta.push({ who: ((o.r.pat.last || '') + ' ' + (o.r.pat.first || '')).trim() || o.r.pat.name, dni: dig(o.r.pat.dni), date: o.r.t.doneDate, code: o.r.code || '', exp: o.r.cov, ours: o.r }); if (o.r.cov) res.exp += o.r.cov; });
    return res;
  }

  /* ---------- pantallas ---------- */
  const monthRows = m => A.osMonth(m.m, m.id);
  const sinCodigo = m => monthRows(m).filter(r => !r.code);
  A.acts.ocOpen = () => { const m = S.modal; if (!m || m.type !== 'presDet') return; S.modal = { type: 'osCierre', id: m.id, m: m.m, step: 'pick', msg: '' }; A.renderModal(); };
  A.acts.ocBack = () => { const m = S.modal; S.modal = { type: 'presDet', id: m.id, m: m.m }; A.renderModal(); };
  A.acts.ocAgain = () => { const m = S.modal; S.modal = { type: 'osCierre', id: m.id, m: m.m, step: 'pick', msg: '' }; A.renderModal(); };
  A.chg.ocFile = async el => {
    const m = S.modal, f = el.files && el.files[0]; if (!m || m.type !== 'osCierre' || !f) return;
    m.msg = 'Leyendo ' + f.name + '…'; A.renderModal();
    try {
      const rows = await readFile(f); if (!rows || rows.length < 2) { m.msg = 'El archivo está vacío o no se pudo leer.'; A.renderModal(); return; }
      const hdr = headerRow(rows); m.rows = rows; m.hdr = hdr; m.map = guessMap(rows[hdr].map(x => x == null ? '' : x)); m.fname = f.name; m.step = 'map'; m.msg = '';
    } catch (e) { m.msg = (e && e.message) || 'No se pudo leer el archivo.'; }
    A.renderModal();
  };
  A.chg.ocMap = el => { const m = S.modal; if (!m || m.type !== 'osCierre') return; const k = el.getAttribute('data-k'), v = el.value; if (v === '') delete m.map[k]; else m.map[k] = +v; };
  A.chg.ocHdr = el => { const m = S.modal; if (!m || m.type !== 'osCierre') return; m.hdr = Math.max(0, Math.min(m.rows.length - 2, (parseInt(el.value, 10) || 1) - 1)); m.map = guessMap(m.rows[m.hdr].map(x => x == null ? '' : x)); A.renderModal(); };
  A.acts.ocRun = () => {
    const m = S.modal; if (!m || m.type !== 'osCierre') return;
    const mp = m.map; if (mp.dni == null && mp.afil == null && mp.name == null && mp.last == null) { m.msg = 'Marcá al menos la columna del DNI, del afiliado o del nombre del paciente.'; A.renderModal(); return; }
    if (mp.amt == null) { m.msg = 'Marcá la columna del importe que liquidó la obra social.'; A.renderModal(); return; }
    m.res = compare(m); m.step = 'res'; m.msg = ''; A.renderModal();
  };
  const copy = (txt, msg) => { try { navigator.clipboard.writeText(txt).then(() => A.toast(msg), () => A.toast('No se pudo copiar.')); } catch (e) { A.toast('No se pudo copiar.'); } };
  const fd = k => (k ? A.fmtDMY(k) : '');
  const lineTxt = l => [l.who, l.dni ? 'DNI ' + l.dni : '', fd(l.date), l.code ? 'cód. ' + l.code : ''].filter(Boolean).join(' · ');
  A.acts.ocCopy = () => {
    const m = S.modal, r = m.res, o = A.osById(m.id), L = ['Reclamo ' + (o ? o.sigla : '') + ' · ' + monLabel(m.m), ''];
    if (r.falta.length) { L.push('No figuran en la liquidación (presentados y sin pagar):'); r.falta.forEach(l => L.push('- ' + lineTxt(l) + (l.exp ? ' · $' + A.money(l.exp) : ''))); L.push(''); }
    if (r.dif.length) { L.push('Pagados con diferencia:'); r.dif.forEach(l => L.push('- ' + lineTxt(l) + ' · correspondía $' + A.money(l.exp) + ', pagaron $' + A.money(l.amt) + ' (' + (l.diff < 0 ? '−' : '+') + '$' + A.money(Math.abs(l.diff)) + ')' + (l.obs ? ' · ' + l.obs : ''))); }
    copy(L.join('\n'), 'Reclamo copiado: pegalo en el mail o el portal.');
  };
  A.acts.ocCsv = () => {
    const m = S.modal, r = m.res, o = A.osById(m.id), q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    const R = [['Estado', 'Paciente', 'DNI', 'Fecha', 'Código', 'Presentado', 'Liquidado', 'Diferencia', 'Observaciones']];
    r.falta.forEach(l => R.push(['No figura en la liquidación', l.who, l.dni, fd(l.date), l.code, l.exp == null ? '' : l.exp, '', l.exp == null ? '' : -l.exp, '']));
    r.dif.forEach(l => R.push(['Pagado con diferencia', l.who, l.dni, fd(l.date), l.code, l.exp, l.amt, l.diff, l.obs]));
    r.extra.forEach(l => R.push(['Figura pero no lo presentamos', l.who, l.dni, fd(l.date), l.code, '', l.amt == null ? '' : l.amt, '', l.obs]));
    r.ok.forEach(l => R.push(['Pagado', l.who, l.dni, fd(l.date), l.code, l.exp == null ? '' : l.exp, l.amt == null ? '' : l.amt, 0, l.obs]));
    const csv = '﻿' + R.map(x => x.map(q).join(';')).join('\n'), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'cierre-' + (o ? o.sigla : 'os').replace(/[^\w-]+/g, '_') + '-' + m.m + '.csv'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  };

  const list = (title, cls, rows, fmt, hint) => rows.length ? '<div class="block oc-' + cls + '"><h3>' + esc(title) + ' <small>(' + rows.length + ')</small></h3>' + (hint ? '<div class="hint" style="margin:0 0 6px">' + esc(hint) + '</div>' : '') + '<ul class="oc-ul">' + rows.slice(0, 200).map(l => '<li>' + fmt(l) + '</li>').join('') + '</ul>' + (rows.length > 200 ? '<p class="small-note">Se muestran las primeras 200; el resto está en la planilla (CSV).</p>' : '') + '</div>' : '';
  MF.osCierre = m => {
    const o = A.osById(m.id); if (!o) return '';
    const head = '<div class="os-head"><button class="btn small" data-act="ocBack">‹ Presentación</button><b>Cierre · ' + esc(o.sigla) + ' · ' + esc(monLabel(m.m)) + '</b></div>';
    const foot = '<button class="btn primary" data-act="ocBack">Volver</button>';
    if (m.step === 'pick') {
      const sc = sinCodigo(m), rows = monthRows(m), tot = rows.reduce((t, r) => t + (r.cov || 0), 0);
      return A.modalShell('Cierre de la obra social', head +
        '<div class="stats"><div class="stat"><b>' + rows.length + '</b>prácticas presentadas</div><div class="stat"><b>' + A.money(tot) + '</b>deberían pagar</div></div>' +
        (sc.length ? '<div class="block oc-warn"><h3>⚠ ' + sc.length + ' práctica' + (sc.length === 1 ? '' : 's') + ' sin código</h3><div class="hint" style="margin:0 0 6px">Sin código la obra social no las paga. Cargalo en el tratamiento antes de presentar.</div><ul class="oc-ul">' + sc.slice(0, 30).map(r => '<li><b>' + esc(((r.pat.last || '') + ' ' + (r.pat.first || '')).trim() || r.pat.name) + '</b> · ' + esc(fd(r.t.doneDate)) + ' · ' + esc(r.t.label || '') + '</li>').join('') + '</ul></div>' : '<p class="do-ok">✔ Todas las prácticas del mes tienen código.</p>') +
        '<div class="block"><h3>Comparar con lo que pagó la obra social</h3><p>Subí el Excel o CSV del cierre (liquidación) que te mandó ' + esc(o.sigla) + '. OdontoVoz lo cruza con lo que presentaste y te dice qué pagaron de menos, qué no apareció y qué figura sin que lo hayas presentado.</p>' +
        '<label class="btn primary imp-file">Elegir el archivo<input type="file" id="ocFile" data-chg="ocFile" accept=".csv,.txt,.xlsx,.xls,text/csv,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"></label>' +
        '<p class="small-note">El archivo se lee en tu equipo y no se guarda: solo se usa para comparar.</p>' + (m.msg ? '<p class="m-msg">' + esc(m.msg) + '</p>' : '') + '</div>', foot, true);
    }
    if (m.step === 'map') {
      const h = m.rows[m.hdr].map(x => x == null ? '' : String(x)), opt = k => '<option value="">— no está —</option>' + h.map((c, i) => '<option value="' + i + '"' + (m.map[k] === i ? ' selected' : '') + '>' + esc((c || 'Columna ' + (i + 1)).slice(0, 40)) + '</option>').join('');
      const ej = m.rows.slice(m.hdr + 1, m.hdr + 4).map(r => '<tr>' + h.map((c, i) => '<td>' + esc(String(r[i] == null ? '' : (r[i] instanceof Date ? fd(toDate(r[i])) : r[i])).slice(0, 24)) + '</td>').join('') + '</tr>').join('');
      return A.modalShell('Cierre de la obra social', head +
        '<p>Archivo: <b>' + esc(m.fname) + '</b> · ' + (m.rows.length - m.hdr - 1) + ' filas. Revisá que cada dato esté en la columna correcta (las marqué solas).</p>' +
        '<div class="field"><label for="ocH">Los títulos están en la fila</label><input id="ocH" type="number" min="1" value="' + (m.hdr + 1) + '" data-chg="ocHdr" style="max-width:90px"></div>' +
        '<div class="oc-map">' + KEYS.map(k => '<div class="field"><label>' + esc(k[1]) + '</label><select data-chg="ocMap" data-k="' + k[0] + '">' + opt(k[0]) + '</select></div>').join('') + '</div>' +
        '<div class="oc-prev"><table class="tbl"><thead><tr>' + h.map(c => '<th>' + esc(c.slice(0, 24)) + '</th>').join('') + '</tr></thead><tbody>' + ej + '</tbody></table></div>' +
        (m.msg ? '<p class="m-msg">' + esc(m.msg) + '</p>' : ''), '<button class="btn" data-act="ocAgain">Elegir otro archivo</button><button class="btn primary" data-act="ocRun">Comparar</button>', true);
    }
    const r = m.res, fmtL = l => '<b>' + esc(l.who) + '</b><small>' + esc([l.dni ? 'DNI ' + l.dni : '', fd(l.date), l.code ? 'cód. ' + l.code : ''].filter(Boolean).join(' · ')) + '</small>';
    const dif = r.got - r.exp;
    return A.modalShell('Cierre de la obra social', head +
      '<div class="stats"><div class="stat"><b>' + A.money(r.exp) + '</b>presentado</div><div class="stat"><b>' + A.money(r.got) + '</b>liquidado</div><div class="stat"><b>' + (dif < 0 ? '−' : '') + A.money(Math.abs(dif)) + '</b>' + (dif < 0 ? 'de menos' : 'de diferencia') + '</div></div>' +
      '<p class="small-note">' + r.ok.length + ' pagadas bien · ' + r.dif.length + ' con diferencia · ' + r.falta.length + ' sin pagar · ' + r.extra.length + ' que no presentaste.</p>' +
      list('No figuran en la liquidación', 'falta', r.falta, l => fmtL(l) + '<span class="oc-m">' + (l.exp ? '$' + esc(A.money(l.exp)) : '') + '</span>', 'Las presentaste y la obra social no las pagó: para reclamar.') +
      list('Pagadas con diferencia', 'dif', r.dif, l => fmtL(l) + '<span class="oc-m">debía $' + esc(A.money(l.exp)) + ' · pagó $' + esc(A.money(l.amt)) + ' (' + (l.diff < 0 ? '−' : '+') + '$' + esc(A.money(Math.abs(l.diff))) + ')</span>' + (l.obs ? '<small>' + esc(l.obs) + '</small>' : ''), 'Pagaron un importe distinto del que esperábamos.') +
      list('Figuran en la liquidación pero no las presentaste', 'extra', r.extra, l => fmtL(l) + '<span class="oc-m">' + (l.amt != null ? '$' + esc(A.money(l.amt)) : '') + '</span>', 'Puede ser un paciente que cargaste con otro nombre o DNI, o una práctica que faltó cargar acá.') +
      (r.ok.length ? '<details class="sl-det"><summary>' + r.ok.length + ' pagadas bien</summary><ul class="oc-ul">' + r.ok.slice(0, 200).map(l => '<li>' + fmtL(l) + '<span class="oc-m">' + (l.amt != null ? '$' + esc(A.money(l.amt)) : '') + '</span></li>').join('') + '</ul></details>' : '') +
      '<div class="pres-act"><button class="btn" data-act="ocCopy">Copiar reclamo</button><button class="btn" data-act="ocCsv">Bajar planilla (CSV)</button></div>', '<button class="btn" data-act="ocAgain">Otro archivo</button><button class="btn primary" data-act="ocBack">Volver</button>', true);
  };

  /* botón en el detalle de cada obra social */
  const dPrev = MF.presDet;
  MF.presDet = function (m) {
    const h = dPrev.apply(this, arguments), mark = '<div class="block"><h3>Estado del mes</h3>';
    return h.indexOf(mark) >= 0 ? h.replace(mark, '<div class="block"><h3>Cierre del mes</h3><p class="small-note">Comparalo con lo que te liquidó la obra social y mirá si pagaron de menos o si faltó algo.</p><button class="btn primary" data-act="ocOpen">Comparar con la liquidación</button></div>' + mark) : h;
  };

  const css = document.createElement('style'); css.id = 'ovApp197';
  css.textContent = '.oc-ul{list-style:none;margin:0;padding:0;display:grid;gap:6px}.oc-ul li{display:flex;flex-wrap:wrap;gap:2px 10px;align-items:baseline;border-bottom:1px solid var(--line);padding:6px 0}.oc-ul li small{color:var(--ink-2);flex-basis:100%}.oc-m{margin-left:auto;font-weight:600}.oc-warn{border-color:var(--warn)}.oc-falta h3{color:var(--red)}.oc-dif h3{color:var(--warn)}.oc-map{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:4px 12px}.oc-prev{overflow-x:auto;margin:8px 0}.oc-prev table{font-size:12px;min-width:100%}';
  document.body.appendChild(css);
})();
