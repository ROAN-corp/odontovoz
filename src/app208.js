/* ===== 1.153: Centro en red · tocar el nombre de un paciente en la agenda del centro abre su historia clínica (solo lectura), también para la secretaría ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, esc = A.esc, $ = q => document.querySelector(q);
  const CL = A.cloud;
  const api = (fn, body) => CL.api('/rest/v1/rpc/' + fn, { method: 'POST', body: body || {} });
  const digits = x => String(x || '').replace(/\D/g, '');

  /* quién puede: el dueño y los socios; el equipo clínico; Administración y Secretaría mientras no se les destilde */
  A.canHC = () => !(A.memberNow && A.memberNow()) || S.role === 'profesional' || !A.perm || A.perm('hc');
  const attrs = t => (t.pid ? ' data-pid="' + esc(t.pid) + '"' : t.id ? ' data-id="' + esc(t.id) + '"' : ' data-h="' + esc(t.h) + '" data-i="' + esc(t.i) + '" data-d="' + esc(t.day || '') + '"');
  /* el nombre dentro de la agenda del centro (app188): tocarlo abre la historia; tocar el resto del turno sigue igual */
  A.cagName = (t, cls) => {
    const on = A.canHC() && (t.id || (t.h && t.i));
    return '<span class="' + cls + (on ? ' cag-hcl" data-act="cagHC"' + attrs(t) + ' title="Ver la historia clínica de ' + esc(t.n) : '') + '">' + esc(t.n) + '</span>';
  };
  A.cagHCBtn = (t, label) => (A.canHC() ? '<button class="btn" data-act="cagHC"' + attrs(t) + '>📋 ' + (label || 'Historia clínica') + '</button>' : '');

  /* ---------- juntar lo de la ficha propia con lo del centro ---------- */
  const author = n => {
    const pr = (A.PRO && A.PRO(n.pro)) || {};
    if (n.autor) return n.autor;
    if (n.ext && n.ext.name) return n.ext.name;
    if (n.imp && (!pr.name || /^profesional$/i.test(pr.name))) return '';
    return pr.name || n.who || '';
  };
  const localNotes = pid => (((pid && S.pd && S.pd[pid]) || {}).notes || []).filter(n => n && n.text).map(n => ({ id: String(n.id), date: String(n.date || '').slice(0, 10), at: '', text: n.text, who: author(n), auto: !!n.auto, void: n.void ? (n.void.why || 'sin motivo') : '' }));
  const merge = (pid, entries) => {
    const mine = localNotes(pid), have = {}, voids = {};
    mine.forEach(n => { have[n.id] = 1; if (n.id.indexOf('ctr-') === 0) have[n.id.slice(4)] = 1; });
    (entries || []).filter(e => e.kind === 'anulacion' && e.ref).forEach(e => { voids[e.ref] = String(e.text || '').replace(/^Anulada: /, '') || 'sin motivo'; });
    const other = (entries || []).filter(e => e.kind !== 'anulacion' && !have[String(e.id)]).map(e => ({ id: String(e.id), date: String(e.date || '').slice(0, 10), at: String(e.at || ''), text: e.text || '', who: e.name || '', auto: e.kind === 'practica', void: voids[e.id] || '' }));
    return mine.concat(other).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  };
  /* el paciente del centro con ese documento (nunca por nombre: puede haber homónimos) */
  const byDni = dni => {
    if (dni.length < 6) return '';
    const all = (A.PATS || []).filter(p => digits(p.dni) === dni);
    const size = p => ((((S.pd && S.pd[p.id]) || {}).notes) || []).length;
    all.sort((a, b) => size(b) - size(a));
    return all[0] ? all[0].id : '';
  };

  /* ---------- la ventana ---------- */
  const STEP = 40;
  const list = m => {
    const q = (m.q || '').trim().toLowerCase(), all = m.notes || [];
    const f = q ? all.filter(n => (n.text + ' ' + n.who + ' ' + A.fmtDMY(n.date)).toLowerCase().indexOf(q) >= 0) : all;
    if (!f.length) return '<p class="small-note">' + (q ? 'Nada con «' + esc(m.q) + '».' : m.loading ? 'Buscando…' : 'No hay evoluciones cargadas.') + '</p>';
    return '<ol class="chc-l">' + f.slice(0, m.n).map(n => '<li' + (n.void ? ' class="chc-void"' : '') + '><p class="chc-m"><b>' + (n.date ? A.fmtDMY(n.date) : 'Sin fecha') + '</b>' + (n.who ? ' · ' + esc(n.who) : '') + (n.void ? ' · <em>Anulada: ' + esc(n.void) + '</em>' : '') + '</p><p class="chc-t">' + esc(n.text) + '</p></li>').join('') + '</ol>' +
      (f.length > m.n ? '<button class="btn small" data-act="cagHCMore">Ver más (' + (f.length - m.n) + ')</button>' : '');
  };
  const block = (title, body) => (body ? '<h3 class="sl-h">' + title + '</h3>' + body : '');
  const txt = (l, v) => (v ? '<p class="chc-kv"><small>' + l + '</small> ' + esc(v) + '</p>' : '');
  MF.cagHC = m => {
    const p = (m.pid && A.PAT(m.pid)) || {}, pd = (m.pid && S.pd && S.pd[m.pid]) || {}, hc = pd.hc || {}, info = m.info || {};
    const dni = digits(p.dni || info.dni), name = p.name || info.name || m.name || 'Paciente';
    const head = [dni ? 'DNI ' + dni : 'Sin DNI', p.age && p.birth ? p.age + ' años' : '', p.cov || info.cov || '', p.afil ? 'afiliado ' + p.afil : '', p.phone || info.phone || ''].filter(Boolean);
    const al = m.pid && S.pd && S.pd[m.pid] && A.alertsOf ? A.alertsOf(m.pid) : [];
    const yes = (A.ANAM || []).filter(a => (hc.conds || {})[a[0]]).map(a => A.anamName ? A.anamName(hc, a) : a[1]);
    const more = A.anamNotes ? A.anamNotes(hc).map(n => txt(n[0], n[1])).join('') + txt('Contestó que no', A.anamNos(hc).join(', ')) : '';
    const ant = (yes.length ? '<p class="chc-kv">' + esc(yes.join(' · ')) + '</p>' : hc.none ? '<p class="chc-kv">Sin particularidades (S/P).</p>' : '') + more + txt('Medicación', hc.meds) + txt('Antecedentes y hábitos', hc.ant) + txt('Alerta', hc.alertExtra);
    const plan = (pd.tx || []).filter(t => t && t.status === 'plan');
    const pend = plan.length ? '<ul class="chc-p">' + plan.slice(0, 30).map(t => '<li>' + esc(t.label || '') + '</li>').join('') + '</ul>' : '';
    const count = (m.notes || []).length;
    const note = m.loading ? '' : (m.cons === false ? '<p class="small-note">Sin el consentimiento del paciente no se muestra lo que cargaron los odontólogos independientes.</p>' : '') + (m.msg ? '<p class="m-msg">' + esc(m.msg) + '</p>' : '');
    const turno = m.from && (m.from.id ? '<button class="btn" data-act="openAppt" data-id="' + esc(m.from.id) + '" data-close="1">Ver el turno</button>' : '<button class="btn" data-act="cagApptOpen" data-h="' + esc(m.from.h) + '" data-i="' + esc(m.from.i) + '" data-d="' + esc(m.from.d) + '">Ver el turno</button>');
    return A.modalShell('Historia clínica',
      '<div class="chc"><p class="m-lead"><b>' + esc(name) + '</b><br>' + esc(head.join(' · ')) + '</p>' +
      (al.length ? '<div class="alert-strip"><span class="label">Alertas</span>' + al.map(x => '<span>' + esc(x) + '</span>').join('<span>·</span>') + '</div>' : '') +
      block('Antecedentes', ant) + block('Falta hacer', pend) +
      '<h3 class="sl-h">Evolución clínica <span id="chcN">' + (count ? '(' + count + ')' : '') + '</span></h3>' +
      (count > 6 ? '<div class="field"><input type="search" data-in="cagHCQ" value="' + esc(m.q || '') + '" placeholder="Buscar en la historia" aria-label="Buscar en la historia"></div>' : '') +
      '<div id="chcList">' + list(m) + '</div>' + note + '<p class="small-note">Solo lectura.</p></div>',
      (turno || '') + '<button class="btn primary" data-act="closeModal">Cerrar</button>', true);
  };

  A.acts.cagHC = async el => {
    if (!A.canHC()) return;
    const prev = S.modal, id = el.getAttribute('data-id'), h = el.getAttribute('data-h'), i = el.getAttribute('data-i'), d = el.getAttribute('data-d');
    let pid = el.getAttribute('data-pid') || '', from = null, name = '', info = null;
    const doc = digits(el.getAttribute('data-dni'));                /* desde «Pacientes»: se busca por documento, nunca por nombre */
    if (doc) { name = el.getAttribute('data-name') || ''; info = { dni: doc, name, phone: el.getAttribute('data-phone') || '', cov: el.getAttribute('data-cov') || '' }; pid = byDni(doc); }
    else if (id) { const a = A.apptById(id); if (!a) return; pid = a.pid; from = { id }; }
    else if (h && i) {
      from = d ? { h, i, d } : (prev && prev.type === 'cagAppt' ? { h: prev.h, i: prev.i, d: prev.d } : null);
      name = (prev && prev.type === 'cagAppt' && prev.r && prev.r.n) || (el.classList.contains('cag-hcl') ? el.textContent : '');
    }
    /* 1.154: el equipo del centro ve la ficha completa, como el odontólogo (app209); la ventana simple queda para los demás */
    if (A.hcViewer && A.centroOn && A.centroOn() && await A.hcViewer({ pid, h, i, dni: doc, from: prev && prev.type === 'cagAppt' ? null : from, name: name || (A.PAT(pid) || {}).name })) return;
    const m = S.modal = { type: 'cagHC', pid, from, name, info, notes: localNotes(pid), n: STEP, q: '', loading: true, msg: '' };
    A.renderModal();
    const still = () => S.modal === m;
    const remote = !!(CL && CL.conf && CL.conf() && CL.session && !A.DEMO && !(A.CFG && A.CFG.demo));
    try {
      if (!m.pid && h && i) {
        if (!remote) throw new Error('off');
        const r = await api('ov_cag_patient', { p_h: h, p_i: String(i) });
        if (!r || !r.ok) m.msg = 'No se pudo identificar al paciente de ese turno. Buscalo por nombre o DNI en Pacientes.';
        else { m.info = r; m.pid = byDni(digits(r.dni)); if (digits(r.dni).length < 6) m.msg = 'El odontólogo no le cargó el DNI: sin eso no se puede buscar su historia en el centro.'; }
        if (!still()) return;
        m.notes = localNotes(m.pid);
      }
      const dni = digits((m.pid && (A.PAT(m.pid) || {}).dni) || (m.info && m.info.dni));
      if (remote && dni.length >= 6) {
        const sh = await api('ov_chc_list', { p_dni: dni });
        if (sh && sh.ok) { m.cons = !!sh.cons || !!sh.full; m.notes = merge(m.pid, sh.entries); }
      }
    } catch (e) {
      const miss = /ov_cag_patient|could not find|PGRST202/i.test(String((e && e.message) || ''));
      m.msg = miss ? 'Falta correr el SQL nuevo (centro-hc) en Supabase.' : 'No se pudo traer la historia del centro. Revisá la conexión.';
    }
    m.loading = false;
    if (still()) A.renderModal();
  };
  A.acts.cagHCMore = () => { const m = S.modal; if (!m || m.type !== 'cagHC') return; m.n += STEP; const box = $('#chcList'); if (box) box.innerHTML = list(m); };
  A.ins.cagHCQ = el => { const m = S.modal; if (!m || m.type !== 'cagHC') return; m.q = el.value; m.n = STEP; const box = $('#chcList'); if (box) box.innerHTML = list(m); };

  /* «Ver el turno» de la cuenta del centro abre el panel de siempre: antes se cierra esta ventana */
  const openPrev = A.acts.openAppt;
  A.acts.openAppt = function (el) { if (S.modal && S.modal.type === 'cagHC') { S.modal = null; A.renderModal(); } return openPrev.apply(this, arguments); };

  /* ---------- el mismo acceso desde el turno y la ficha de la cuenta del centro, para quien no ve la evolución ahí ---------- */
  const needs = () => !!(A.centroOn && A.centroOn()) && S.role !== 'profesional' && !!(A.memberRaw && A.memberRaw()) && A.canHC();
  const place = () => {
    const host = $('#panelHost');
    if (host) {
      const pn = S.panel, a = pn && pn.type === 'appt' && A.apptById(pn.id), pid = pn && pn.type === 'pat' ? pn.pid : a && a.type !== 'block' ? a.pid : '';
      const old = host.querySelector('.chc-open'), body = host.querySelector('.panel-b') || host.firstElementChild;
      if (pid && needs() && body) {
        if (!old || old.getAttribute('data-pid') !== pid) {
          if (old) old.remove();
          const b = document.createElement('button'); b.className = 'btn chc-open'; b.setAttribute('data-act', 'cagHC'); b.setAttribute('data-pid', pid); b.textContent = '📋 Historia clínica';
          body.appendChild(b);
        }
      } else if (old) old.remove();
    }
    const view = $('#view-ficha');
    if (view) {
      const pid = S.fichaPid, old = view.querySelector(':scope > .chc-open');
      if (pid && needs()) {
        if (!old || old.getAttribute('data-pid') !== pid) {
          if (old) old.remove();
          const b = document.createElement('button'); b.className = 'btn primary chc-open'; b.setAttribute('data-act', 'cagHC'); b.setAttribute('data-pid', pid); b.textContent = '📋 Historia clínica';
          view.insertBefore(b, view.firstChild);
        }
      } else if (old) old.remove();
    }
  };
  let queued = false;
  const soon = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; try { place(); } catch (e) { /* nada */ } }); };
  ['panelHost', 'view-ficha'].forEach(id => { const n = document.getElementById(id); if (n) new MutationObserver(soon).observe(n, { childList: true, subtree: true }); });

  const css = document.createElement('style');
  css.textContent = '.cag-hcl{cursor:pointer;text-decoration:underline;text-decoration-style:dotted;text-decoration-thickness:1px;text-underline-offset:3px}' +
    '.cag-hcl:hover{color:var(--accent-ink)}' +
    '.chc .sl-h{margin-top:14px}.chc-kv{margin:3px 0}.chc-kv small{color:var(--ink-2);margin-right:4px}.chc-p{margin:4px 0 0;padding-left:18px}' +
    '.chc-l{list-style:none;margin:6px 0;padding:0;display:flex;flex-direction:column;gap:8px}.chc-l li{border-left:3px solid var(--accent);padding:2px 0 2px 10px}' +
    '.chc-l .chc-m{margin:0;color:var(--ink-2);font-size:.86em}.chc-l .chc-m b{color:var(--ink)}.chc-l .chc-t{margin:2px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}' +
    '.chc-l li.chc-void{border-left-color:var(--line)}.chc-l li.chc-void .chc-t{text-decoration:line-through;color:var(--ink-2)}' +
    '.chc-open{margin:10px 0;display:block}';
  document.body.appendChild(css);
})();
