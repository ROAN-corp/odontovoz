/* Ayudas para armar guiones cortos: cada segmento = lo que se dice + a dónde ir + qué textos señalar con el cursor. */
const FICHA = (t, i) => `App.openFicha(App.PATS[${i == null ? 1 : i}].id,'${t}')`;
const CAJA = s => `App.S.tab='caja';App.S.caja.sub='${s}';App.refresh()`;
const AG = "App.S.tab='agenda';App.refresh()";
/* ir: código que se ejecuta en la app; ver: textos (o selectores css: con 'css:') que el cursor recorre; antes/después: pasos extra */
const seg = (dice, ir, ver, o) => { o = o || {}; return { dice, muestra: o.muestra,
  hace: async h => {
    if (ir) { await h.ev(js => { const A = window.App; A.CFG.demo = false; if (A.S.modal) { A.S.modal = null; A.renderModal(); } return (0, eval)(js); }, ir).catch(e => console.error('ir:', e.message.split('\n')[0])); await h.sleep(1600); }
    if (o.antes) await o.antes(h);
    for (const t of (ver || [])) {
      try { const l = t.startsWith('css:') ? h.page.locator(t.slice(4)).first() : h.page.getByText(t, { exact: false }).first(); await h.move(l); await h.sleep(o.pausa || 1300); } catch (e) { /* no estaba: sigue */ }
    }
    if (o.despues) await o.despues(h);
  } }; };
module.exports = { seg, FICHA, CAJA, AG };
