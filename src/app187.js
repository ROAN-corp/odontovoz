/* ===== 1.101.1: restauración filtrada, apertura / pulpectomía y protección pulpar como prácticas aparte en la evolución + «Cobrar una práctica» a mano ===== */
(function () {
  'use strict';
  const A = window.App, S = A.S;
  if (!A || !A.pracParse) return;
  const norm = s => String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const TOOTH = /\b(?:[1-4][1-8]|[5-8][1-5])\b/g;
  const L_AP = 'Apertura / pulpectomía (urgencia)', L_PP = 'Protección pulpar (hidróxido de calcio)';
  const EXTRA = [[L_AP, 'Endodoncia', 60000], [L_PP, 'Restauraciones', 15000]];
  /* se suman una sola vez a la lista de aranceles de cada consultorio (después cada uno les pone su precio o las borra) */
  const ensureCat = () => {
    if (!A.CAT || !A.CFG || A.CFG.cat187) return;
    EXTRA.forEach(x => { if (!A.CAT.some(c => c.label === x[0])) A.CAT.push({ k: A.uid(), label: x[0], price: x[2], cat: x[1] }); });
    A.CFG.cat187 = 1; if (A.save) A.save();
  };
  const segsOf = t => String(t || '').split(/[.;\n,]/).map(x => x.trim()).filter(Boolean);
  const FIL = /\b(filtrad[oa]s?|filtracion(?:es)?|infiltrad[oa]s?|desfiltrad[oa]s?)\b/;
  const AP = /\b(apertura(?: cameral| de conductos?| endodontica)?|pulpectom\w*|biopulpectom\w*|necropulpectom\w*|pulpotom\w*|trepanacion)\b/;
  const ENDO = /endodoncia|tratamiento de conducto|conductometr|obturacion de conducto|retratamiento|instrumentacion|tcr\b/;
  const PP = /protecci\w*\s+pulpar\w*|recubrimiento\s+pulpar|hidroxido\s+de\s+calcio|capping/;
  const teethOf = t => (t.match(TOOTH) || []).map(Number);
  /* arma el ítem completo (obra social, coseguro…) con el mismo camino que «+ Agregar otra práctica» */
  const build = (label, pid) => {
    const c = (A.CAT || []).filter(x => x.label === label)[0]; if (!c) return null;
    const sm = S.modal, sr = A.renderModal; let it = null;
    try { S.modal = { type: 'pracOk', pid, items: [] }; A.renderModal = () => {}; A.chg.poAdd({ value: c.k }); it = S.modal.items[0] || null; }
    catch (e) { it = null; } finally { S.modal = sm; A.renderModal = sr; }
    return it;
  };
  const prev = A.pracParse;
  A.pracParse = function (text, pid) {
    ensureCat();
    const raw = String(text || ''), n = norm(raw);
    const a1 = [].slice.call(arguments); a1[0] = raw.replace(/\b(filtrad[oa]s?|filtraci[oó]n(?:es)?|infiltrad[oa]s?|desfiltrad[oa]s?)\b/gi, ' ');
    const out = prev.apply(this, a1) || [];
    try {
      const segs = segsOf(n);
      /* restauración filtrada: se cobra como restauración y se aclara que reemplaza la que tenía filtración */
      const fil = {}; segs.forEach(sg => { if (FIL.test(sg)) teethOf(sg).forEach(t => { fil[t] = 1; }); });
      out.forEach(it => { const t = it.a && it.a.teeth && it.a.teeth[0]; if (it.kind === 'odon' && t && fil[t] && /obturacion|composite|amalgama|ionomero/.test(it.a.cond) && !it.fil) { it.fil = true; it.label = it.label + ' (reemplaza una filtrada)'; } });
      let last = [];
      segs.forEach(sg => {
        const ts = teethOf(sg), here = ts.length ? ts : last;
        if (ts.length) last = ts;
        if (AP.test(sg) && !ENDO.test(sg)) {
          const tt = ts.length ? ts : (here.length ? here : [0]);
          tt.forEach(t => {
            for (let i = out.length - 1; i >= 0; i--) if (out[i].a && out[i].a.cond === 'endodoncia' && t && out[i].a.teeth[0] === t) out.splice(i, 1);
            const it = build(L_AP, pid); if (!it) return;
            it.key = 'ap' + t; if (t) it.label = L_AP + ' · pieza ' + t;
            if (!out.some(x => x.key === it.key)) out.push(it);
          });
        }
        if (PP.test(sg)) {
          (here.length ? here : [0]).forEach(t => {
            const it = build(L_PP, pid); if (!it) return;
            it.key = 'pp' + t; if (t) it.label = L_PP + ' · pieza ' + t;
            if (!out.some(x => x.key === it.key)) out.push(it);
          });
        }
      });
    } catch (e) { /* nada */ }
    return out;
  };
  /* la nota escrita en la evolución se borra del cuadro recién cuando se guardó (antes se borraba al abrir la ventana de prácticas y, si la cerraban, se perdía) */
  ['poGo', 'pwGo'].forEach(k => {
    const goPrev = A.acts[k]; if (!goPrev) return;
    A.acts[k] = function (el) {
      const m = S.modal, txt = m && m.type === 'pracOk' ? String(m.txt || '').trim() : '';
      const r = goPrev.apply(this, arguments);
      if (txt) setTimeout(() => { const ta = document.querySelector('#noteTxt'); if (ta && ta.value.trim() === txt && !(S.modal && S.modal.type === 'pracOk')) ta.value = ''; }, 500);
      return r;
    };
  });
})();
