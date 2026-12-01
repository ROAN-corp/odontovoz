/* ===== 1.66: Evolución clínica › «Cargar historia anterior»: pasar prestaciones viejas (de una historia de papel) con su fecha real, sin cobros y sin que cuenten en este mes ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S, MF = A.modalFns, esc = A.esc, $ = q => document.querySelector(q);
  if (!A.pracParse || !A.applyAction) return;
  const pad = n => String(n).padStart(2, '0');
  /* una línea puede empezar con su propia fecha: 15/03/2024 obturación 16 oclusal */
  const dateOf = line => {
    const m = /^\s*(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})\s*[:\-–·]?\s*(.*)$/.exec(line); if (!m) return { d: null, t: line.trim() };
    let y = +m[3]; if (y < 100) y += y > 50 ? 1900 : 2000; const d = y + '-' + pad(+m[2]) + '-' + pad(+m[1]); return { d: /^\d{4}-\d{2}-\d{2}$/.test(d) && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31 ? d : null, t: m[4].trim(), bad: !(+m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) };
  };
  A.hxPlan = (txt, pid, defDate) => {
    const out = [];
    String(txt || '').split(/\n+/).forEach(raw => {
      const line = raw.trim(); if (!line) return; const dd = dateOf(line), date = dd.d || defDate;
      let items = []; try { items = dd.t ? (A.pracParse(dd.t, pid) || []) : []; } catch (e) { items = []; }
      out.push({ raw: line, text: dd.t || line, date, bad: !!dd.bad || !date, items });
    });
    return out;
  };
  /* guarda todo: cada prestación con su fecha, marcada «hist» (sin cargo, sin «Para cobrar») */
  A.hxApply = (pid, plan, pro) => {
    const pd = A.pd(pid); let n = 0, notes = 0;
    plan.forEach(L => {
      const d = L.date; if (!d) return;
      (L.items || []).forEach(it => {
        if (it.kind === 'odon' && it.a) A.applyAction(pd, it.a, { date: d, pro, onDone: t => { t.hist = 1; t.price = 0; n++; } });
        else { pd.tx.push({ id: A.uid(), cond: null, tooth: null, faces: '', label: it.label || L.text, price: 0, status: 'hecho', planDate: null, doneDate: d, pro, bid: null, hist: 1 }); n++; }
      });
      pd.notes.push({ id: A.uid(), date: d, pro, text: L.text, hist: true }); notes++;
    });
    pd.notes.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    A.touchPd(pid); return { n, notes };
  };

  A.acts.hxOpen = () => { const pid = S.fichaPid; if (!pid) return; S.modal = { type: 'hx', pid, date: '', pro: (A.PAT(pid) || {}).pro, txt: '' }; A.renderModal(); };
  MF.hx = m => {
    const pros = (A.PROS || []).filter(x => x && x.active !== false);
    const body = '<p class="m-lead">Pasá prestaciones viejas de una historia de papel con su <b>fecha real</b>. Quedan en la evolución y en el odontograma como realizadas, <b>sin generar cobros</b> ni contar en este mes.</p>' +
      '<div class="row2"><div class="field"><label for="hxDate">Fecha (para las líneas que no traen la suya)</label><input type="date" id="hxDate" data-in="hxField" data-k="date" max="' + A.today() + '" value="' + esc(m.date) + '"></div>' +
      (pros.length > 1 ? '<div class="field"><label for="hxPro">Profesional que las hizo</label><select id="hxPro" data-chg="hxField" data-k="pro">' + pros.map(x => '<option value="' + esc(x.id) + '"' + (x.id === m.pro ? ' selected' : '') + '>' + esc(x.name) + '</option>').join('') + '</select></div>' : '') + '</div>' +
      '<div class="field"><label for="hxTxt">Prestaciones (una por línea; podés escribirlas o dictarlas)</label><textarea id="hxTxt" rows="7" data-in="hxField" data-k="txt" placeholder="Ej.:&#10;15/03/2024 obturación composite 16 oclusal&#10;02/06/2024 extracción 38&#10;limpieza y control">' + esc(m.txt) + '</textarea></div>' +
      '<div class="row-btns" style="margin:0 0 8px"><button class="btn small" data-act="dictate" data-target="#hxTxt">' + (A.MIC || '') + ' Dictar</button></div>' +
      '<div id="hxPrev" class="small-note">' + prevHTML(m) + '</div><div id="hxMsg" class="m-msg"></div>';
    return A.modalShell('Cargar historia anterior', body, '<button class="btn" data-act="closeModal">Cancelar</button><button class="btn primary" data-act="hxGo">Cargar a la historia</button>');
  };
  function prevHTML(m) {
    const plan = A.hxPlan(m.txt, m.pid, m.date); if (!plan.length) return 'Escribí las prestaciones y acá ves cómo se van a cargar.';
    return '<ul class="hx-l">' + plan.map(L => '<li' + (L.bad ? ' class="hx-bad"' : '') + '><b>' + (L.date ? esc(A.fmtDMY(L.date)) : 'falta la fecha') + '</b> · ' + esc(L.text) + ' <span class="muted">' + (L.items.length ? '→ ' + esc(L.items.map(x => x.label).join(', ')) : '→ queda como nota en la evolución') + '</span></li>').join('') + '</ul>';
  }
  const upd = () => { const m = S.modal; if (!m || m.type !== 'hx') return; const e = $('#hxPrev'); if (e) e.innerHTML = prevHTML(m); };
  A.ins.hxField = el => { const m = S.modal; if (!m || m.type !== 'hx') return; m[el.getAttribute('data-k')] = el.value; upd(); };
  A.chg.hxField = el => { const m = S.modal; if (!m || m.type !== 'hx') return; m[el.getAttribute('data-k')] = el.value; upd(); };
  A.acts.hxGo = () => {
    const m = S.modal; if (!m || m.type !== 'hx') return; const msg = $('#hxMsg'), t = A.today();
    const plan = A.hxPlan(m.txt, m.pid, m.date); if (!plan.length) { msg.textContent = 'Escribí al menos una prestación.'; return; }
    const sinFecha = plan.filter(L => !L.date); if (sinFecha.length) { msg.textContent = 'Falta la fecha de: «' + sinFecha[0].text + '». Elegí una fecha arriba o escribila al principio de la línea (15/03/2024).'; return; }
    const fut = plan.filter(L => L.date > t); if (fut.length) { msg.textContent = 'Hay una fecha futura (' + A.fmtDMY(fut[0].date) + '). Acá se cargan prestaciones ya realizadas.'; return; }
    const r = A.hxApply(m.pid, plan, m.pro || (A.PAT(m.pid) || {}).pro); S.modal = null; A.renderModal(); A.refresh();
    A.toast('Se cargaron ' + r.notes + ' línea' + (r.notes === 1 ? '' : 's') + ' (' + r.n + ' prestación' + (r.n === 1 ? '' : 'es') + ') con su fecha real. No generan cobros ni cuentan en este mes.');
  };
  const css = document.createElement('style'); css.id = 'ovApp151';
  css.textContent = '.hx-l{margin:4px 0 0;padding-left:18px;font-size:.88rem}.hx-l li{margin:2px 0}.hx-l .hx-bad{color:var(--red)}';
  document.head.appendChild(css);
})();
