/* ===== 1.98: Mudanza más amplia: varios archivos juntos, ZIP, agenda en .ics, contactos en .vcf y JSON de otros sistemas ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, $ = q => document.querySelector(q);
  if (!A.mudRead || !A.mudFromTabs) return;
  const ext = n => ((String(n).match(/\.([a-z0-9]+)$/i) || [])[1] || '').toLowerCase();
  const p2 = n => String(n).padStart(2, '0');
  const OK = ['csv', 'txt', 'tsv', 'xlsx', 'xls', 'json', 'ics', 'vcf', 'zip'];

  /* ---------- calendario (.ics): cada VEVENT es un turno ---------- */
  const unesc = s => String(s || '').replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
  function icsDate(v, tzid) {
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(String(v).trim()); if (!m) return null;
    if (m[4] == null) return { d: m[1] + '-' + m[2] + '-' + m[3], h: '', t: null };
    let d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    if (m[7]) d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
    return { d: d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()), h: p2(d.getHours()) + ':' + p2(d.getMinutes()), t: d.getTime() };
  }
  A.mudIcs = text => {
    const lines = String(text).replace(/\r?\n[ \t]/g, '').split(/\r?\n/), rows = [['Fecha', 'Hora', 'Paciente', 'Motivo', 'Duración', 'Estado']]; let ev = null;
    lines.forEach(l => {
      if (/^BEGIN:VEVENT/i.test(l)) { ev = {}; return; }
      if (/^END:VEVENT/i.test(l)) {
        if (ev && ev.s) {
          const sm = String(ev.sum || ''), cut = sm.search(/\s[-–—:|]\s/), who = cut > 0 ? sm.slice(0, cut) : sm, why = (cut > 0 ? sm.slice(cut + 3) : '') + (ev.desc ? (cut > 0 ? ' · ' : '') + ev.desc : '');
          rows.push([ev.s.d, ev.s.h, who.trim(), why.trim(), ev.s.t && ev.e && ev.e.t ? String(Math.max(0, Math.round((ev.e.t - ev.s.t) / 60000))) : '', /cancel/i.test(ev.st || '') ? 'Cancelado' : '']);
        } ev = null; return;
      }
      if (!ev) return; const k = l.split(':', 1)[0], v = l.slice(k.length + 1), key = k.split(';')[0].toUpperCase();
      if (key === 'DTSTART') ev.s = icsDate(v); else if (key === 'DTEND') ev.e = icsDate(v); else if (key === 'SUMMARY') ev.sum = unesc(v); else if (key === 'DESCRIPTION') ev.desc = unesc(v); else if (key === 'STATUS') ev.st = v;
    });
    return rows;
  };

  /* ---------- contactos (.vcf): cada VCARD es un paciente ---------- */
  A.mudVcf = text => {
    const lines = String(text).replace(/\r?\n[ \t]/g, '').split(/\r?\n/), rows = [['Apellido', 'Nombre', 'Teléfono', 'Email', 'Fecha de nacimiento', 'Dirección']]; let c = null;
    lines.forEach(l => {
      if (/^BEGIN:VCARD/i.test(l)) { c = { tel: [] }; return; }
      if (/^END:VCARD/i.test(l)) { if (c && (c.ln || c.fn)) rows.push([c.ln || (c.fn || '').split(' ').slice(-1)[0] || '', c.gn || (c.ln ? '' : (c.fn || '').split(' ').slice(0, -1).join(' ')), c.tel.join(' / '), c.em || '', c.bd || '', c.adr || '']); c = null; return; }
      if (!c) return; const k = l.split(':', 1)[0], v = l.slice(k.length + 1), key = k.split(';')[0].toUpperCase();
      if (key === 'N') { const q = v.split(';'); c.ln = unesc(q[0]); c.gn = unesc(q[1]); } else if (key === 'FN') c.fn = unesc(v); else if (key === 'TEL') c.tel.push(v.trim()); else if (key === 'EMAIL') c.em = c.em || v.trim();
      else if (key === 'BDAY') { const m = /^(\d{4})-?(\d{2})-?(\d{2})/.exec(v); c.bd = m ? m[3] + '/' + m[2] + '/' + m[1] : v; } else if (key === 'ADR') c.adr = v.split(';').filter(Boolean).join(' ');
    });
    return rows;
  };

  /* ---------- JSON de otro sistema: listas de objetos (pacientes, turnos, evoluciones) ---------- */
  const flat = (o, pre, out) => { Object.keys(o).forEach(k => { const v = o[k], key = pre ? pre + ' ' + k : k; if (v && typeof v === 'object' && !Array.isArray(v) && !pre) flat(v, key, out); else if (!Array.isArray(v) && (v == null || typeof v !== 'object')) out[key] = v; }); return out; };
  function jsonTables(j) {
    const found = []; const walk = (v, name, depth) => {
      if (Array.isArray(v) && v.length && v.every(x => x && typeof x === 'object' && !Array.isArray(x))) found.push([name, v]);
      else if (v && typeof v === 'object' && !Array.isArray(v) && depth < 3) Object.keys(v).forEach(k => walk(v[k], k, depth + 1));
    }; walk(j, 'datos', 0);
    return found.map(([name, arr]) => { const L = arr.map(o => flat(o, '', {})), keys = []; L.forEach(o => Object.keys(o).forEach(k => { if (keys.indexOf(k) < 0) keys.push(k); }));
      return A.mudTables([keys.map(k => k.replace(/_+/g, ' '))].concat(L.map(o => keys.map(k => o[k] == null ? '' : o[k]))), name); }).filter(Boolean);
  }

  /* ---------- ZIP ---------- */
  function loadZip() {
    if (window.JSZip) return Promise.resolve(window.JSZip);
    return new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'; s.onload = () => res(window.JSZip); s.onerror = () => rej(new Error('Para abrir un ZIP hace falta internet. Probá descomprimirlo y elegir los archivos de adentro.')); document.head.appendChild(s); });
  }
  async function tabsOf(f, out, depth, info) {
    const e = ext(f.name);
    if (e === 'zip') {
      if (depth > 1) return; const Z = await loadZip(), z = await Z.loadAsync(await f.arrayBuffer());
      for (const n of Object.keys(z.files)) { const en = z.files[n]; if (en.dir || /__MACOSX|(^|\/)\./.test(n) || OK.indexOf(ext(n)) < 0) continue; await tabsOf(new File([await en.async('blob')], n.split('/').pop()), out, depth + 1, info); }
    } else if (e === 'ics') { const t = A.mudTables(A.mudIcs(await f.text()), f.name); if (t) out.push(t); else info.skip.push(f.name); }
    else if (e === 'vcf') { const t = A.mudTables(A.mudVcf(await f.text()), f.name); if (t) out.push(t); else info.skip.push(f.name); }
    else if (e === 'json') {
      let j; try { j = JSON.parse(await f.text()); } catch (x) { info.skip.push(f.name); return; }
      if (j && j.app === 'odontovoz-mudanza') { info.asist = f; return; }
      const ts = jsonTables(j); if (ts.length) ts.forEach(t => out.push(t)); else info.skip.push(f.name);
    } else { const ts = await A.mudRead(f); if (ts.length) ts.forEach(t => out.push(t)); else info.skip.push(f.name); }
  }

  const prev = A.chg.impFile;
  A.chg.impFile = async el => {
    const files = [].slice.call((el.files || []));
    if (!files.length) return;
    if (files.length === 1 && ['ics', 'vcf', 'zip', 'json'].indexOf(ext(files[0].name)) < 0) return prev(el);
    const msg = $('#impMsg'), info = { skip: [] }, tabs = [];
    try {
      if (msg) msg.textContent = 'Leyendo ' + (files.length > 1 ? files.length + ' archivos' : 'el archivo') + '…';
      for (const f of files) await tabsOf(f, tabs, 0, info);
      if (info.asist && !tabs.length) return prev({ files: [info.asist] });
      if (!A.mudFromTabs(tabs, files.map(f => f.name).join(' + '), true)) throw new Error('No encontré pacientes, turnos ni evoluciones que pueda reconocer' + (info.skip.length ? ' (no pude leer: ' + info.skip.join(', ') + ')' : '') + '. Probá con la «Planilla modelo» o escribinos y te ayudamos.');
      S.modal.skipped = info.skip;
      if (info.skip.length) A.toast('No pude leer: ' + info.skip.join(', '));
    } catch (e) { if (msg) msg.textContent = e.message || 'No se pudo leer el archivo.'; }
  };

  const mfPrev = MF.importPats;
  MF.importPats = function (m) {
    let h = mfPrev.apply(this, arguments);
    if (m && m.step === 1) {
      h = h.replace('id="impFile" accept="', 'id="impFile" multiple accept=".zip,.ics,.vcf,.tsv,');
      h = h.replace('<li>Elegí acá el archivo.', '<li><b>También sirven</b> un ZIP, un calendario <b>.ics</b> (agenda) o contactos <b>.vcf</b>. Podés elegir <b>varios archivos juntos</b> (pacientes, turnos y evoluciones).</li><li>Elegí acá el archivo.');
    }
    return h;
  };
})();
