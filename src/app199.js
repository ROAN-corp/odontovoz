/* ===== 1.134 (ejemplo de diseño): agenda y ventanita del turno con estética limpia, tarjetas blancas, bordes finos y sin recortes ===== */
(function () {
  'use strict';
  /* Solo presentación: no toca datos, acciones ni cálculos. Va al final del <body> para pisar a los estilos anteriores. */
  const css = document.createElement('style'); css.id = 'ds2';
  css.textContent = [
    /* ---- ventanita del turno ---- */
    '#tpop{width:min(380px,calc(100vw - 20px));padding:16px 16px 12px!important;gap:12px!important;border-radius:16px!important;border:1px solid var(--line)!important;border-top:3px solid var(--tpc,var(--accent))!important;background:var(--surface)!important;box-shadow:0 1px 2px rgba(8,20,24,.06),0 18px 44px rgba(8,20,24,.16)!important;font-size:14px}',
    '#tpop .tp-head{gap:10px}#tpop .tp-head b{font-size:12.5px;font-weight:600;letter-spacing:.01em;color:var(--ink-2)}#tpop .tp-head b::first-letter{text-transform:uppercase}',
    '#tpop .tp-head .x{width:32px;height:32px;border-radius:50%;border:1px solid var(--line);background:var(--surface);color:var(--ink-2);display:grid;place-items:center;font-size:18px;padding:0}#tpop .tp-head .x:hover{background:var(--accent-soft);color:var(--accent);border-color:var(--accent)}',
    '#tpop .tp-name{padding:6px 8px;margin:0 -8px;border-radius:12px;gap:12px}#tpop .tp-name b{font-size:17px;line-height:1.25;font-weight:700}#tpop .tp-name small{margin-top:2px;font-size:12.5px;line-height:1.35;white-space:normal}',
    '#tpop .tp-av{width:38px;height:38px;font-size:15px;background:var(--accent-soft);color:var(--accent)}',
    /* las filas dejan de ser «tarjetas grises» (la clase .tp-row se repetía en otra pantalla) */
    '#tpop .tp-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:0!important;margin:0;border:0!important;border-radius:0!important;background:none!important;cursor:default;min-width:0}',
    '#tpop .tp-l{min-width:0;font-size:12px;font-weight:600;letter-spacing:.02em;color:var(--ink-2)}',
    '#tpop .tp-row select{min-height:40px;height:40px;border:1px solid var(--line);border-radius:10px;padding:0 30px 0 12px;background-color:var(--surface);color:var(--ink);font:inherit;font-size:14px;max-width:100%;min-width:0;text-overflow:ellipsis}',
    '#tpop .tp-row select:focus,#tpop .tp-obs input:focus{outline:0;border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 18%,transparent)}',
    '#tpop select.tp-cov{flex:1 1 150px}',
    '#tpop .tp-tel{flex:1 1 150px;min-height:40px;display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:0 12px;border-radius:10px;border:1px solid color-mix(in srgb,var(--ok) 45%,var(--line));background:color-mix(in srgb,var(--ok) 9%,var(--surface));color:var(--ok);font-weight:700;font-size:14px;white-space:nowrap}#tpop .tp-tel:hover{background:color-mix(in srgb,var(--ok) 16%,var(--surface))}#tpop .tp-tel.none{border-style:dashed;background:none;color:var(--ink-2);font-weight:600}',
    '#tpop .tp-row:has(.tp-st){justify-content:space-between;padding:2px 0!important}#tpop .tp-st{flex:0 1 190px;font-weight:700}',
    '#tpop .tp-row.tp-obs{flex-direction:column!important;align-items:stretch!important;gap:6px}',
    '#tpop .tp-row.tp-obs input{min-height:40px;height:40px;width:100%!important;min-width:0;box-sizing:border-box;padding:0 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);color:var(--ink);font:inherit;font-size:14px}',
    '#tpop .tp-row.tp-obs input::placeholder{color:var(--ink-2);opacity:.7}',
    '#tpop .tp-by{font-size:12px;line-height:1.4;color:var(--ink-2);padding-top:2px}',
    /* acciones: grilla pareja, sin cortar el texto */
    '#tpop .tp-acts{gap:8px;padding-top:12px;border-top:1px solid var(--line)}',
    '#tpop .tp-acts button{min-height:40px;height:auto;padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--surface);font-size:13.5px;line-height:1.25;white-space:normal;justify-content:flex-start;gap:8px}#tpop .tp-acts button:hover{border-color:var(--accent);background:var(--accent-soft)}',
    '#tpop .tp-acts button[data-act=preOpen]{grid-column:1/-1;border-color:color-mix(in srgb,var(--ok) 40%,var(--line));background:color-mix(in srgb,var(--ok) 8%,var(--surface))}',
    '#tpop .tp-acts .danger{grid-column:1/-1;color:var(--red);border-color:color-mix(in srgb,var(--red) 35%,var(--line));background:var(--surface)}#tpop .tp-acts .danger:hover{background:color-mix(in srgb,var(--red) 8%,var(--surface));border-color:var(--red)}',
    '#tpop .tp-foot{padding:12px 2px 2px;border-top:1px solid var(--line);font-size:14px}',
    '#tpop .tp-tint{padding:10px 2px 2px;margin-top:0}',
    /* ---- agenda: turnos más limpios ---- */
    '#gridWrap .blk{border-radius:10px;border-width:1px;border-left-width:4px;box-shadow:0 1px 2px rgba(8,20,24,.06)}',
    '#gridWrap .blk:hover{box-shadow:0 2px 8px rgba(8,20,24,.12)}',
    '#gridWrap .blk .nm{border-radius:8px;border-color:color-mix(in srgb,var(--ink) 14%,transparent);box-shadow:none;font-weight:700}',
    '#gridWrap .blk .bcov{border-radius:6px;font-weight:700}',
    /* semana / varios profesionales: la columna nunca es más ancha que su lugar en la grilla (antes el turno se salía del recuadro) */
    '#view-agenda .gcol{min-width:0}',
    /* en turnos angostos el nombre del paciente tiene prioridad: en columnas angostas se oculta la etiqueta de obra social (sigue en la ventanita del turno) para que no se coma el nombre */
    '#gridWrap .blk{container-type:inline-size}#gridWrap .blk .n .nm{min-width:0;max-width:100%}',
    '#gridWrap .blk:not(.sz-s):not(.sz-xs) .nm{white-space:normal;overflow:visible;text-overflow:clip;line-height:1.25;padding-top:1px;padding-bottom:1px}',
    '@container (max-width:215px){#gridWrap .blk .bcov{display:none}}',
    /* ---- pantalla de la agenda: tarjetas blancas, bordes finos, más aire ---- */
    '#view-agenda{--ds-line:color-mix(in srgb,var(--line) 62%,var(--surface))}',
    '#view-agenda .ag-split{gap:20px}',
    '#view-agenda .ag-left.card,#view-agenda .ag-side.card{background:var(--surface);border:1px solid var(--ds-line);border-radius:20px;box-shadow:0 1px 3px rgba(8,20,24,.05);padding:16px}',
    '#view-agenda .ap-ttl{font-size:11px;font-weight:700;letter-spacing:.12em;color:var(--ink-2);margin:0 4px 10px}',
    '#view-agenda .ap-pro{border:1px solid transparent;border-radius:14px;padding:10px 12px;background:transparent;transition:background .15s,border-color .15s}#view-agenda .ap-pro:hover{background:color-mix(in srgb,var(--accent) 6%,var(--surface))}',
    '#view-agenda .ap-pro.on{background:var(--accent-soft);border-color:color-mix(in srgb,var(--accent) 35%,transparent);box-shadow:none}',
    /* encabezado */
    '#view-agenda .ag-head{gap:12px;align-items:center;margin-bottom:4px}',
    '#view-agenda .ag-title{font-size:28px;font-weight:800;letter-spacing:-.015em;line-height:1.15}',
    '#view-agenda .ag-head>.btn{width:40px;height:40px;padding:0;border-radius:50%;border:1px solid var(--ds-line);background:var(--surface);display:grid;place-items:center;box-shadow:0 1px 2px rgba(8,20,24,.05)}#view-agenda .ag-head>.btn:hover{border-color:var(--accent);color:var(--accent)}',
    '#view-agenda .ag-tools{gap:10px;align-items:center;margin:12px 0}',
    '#view-agenda .ag-tools .seg{background:color-mix(in srgb,var(--accent) 8%,var(--surface-2));border-radius:999px;padding:4px}#view-agenda .ag-tools .seg button{border-radius:999px;padding:7px 16px;font-size:13.5px;font-weight:600}#view-agenda .ag-tools .seg button[aria-pressed=true]{color:var(--accent);box-shadow:0 1px 3px rgba(8,20,24,.14)}',
    '#view-agenda .ag-tools input[type=date]{height:40px;border:1px solid var(--ds-line);border-radius:12px;padding:0 12px;background:var(--surface);color:var(--ink);font:inherit;font-size:14px}',
    '#view-agenda .ag-tools .btn{height:40px;border-radius:12px;padding:0 16px;font-weight:700;border:1px solid var(--ds-line);background:var(--surface)}#view-agenda .ag-tools .btn:hover{border-color:var(--accent);color:var(--accent)}',
    '#view-agenda .ag-tools .btn.primary{background:var(--accent);color:var(--accent-ink);border-color:var(--accent);box-shadow:0 4px 12px color-mix(in srgb,var(--accent) 30%,transparent)}#view-agenda .ag-tools .btn.primary:hover{color:var(--accent-ink);filter:brightness(1.08)}',
    '#view-agenda .pro-filter>summary{height:40px;display:inline-flex;align-items:center;border:1px solid var(--ds-line);border-radius:12px;padding:0 14px;background:var(--surface)}',
    /* tira de días */
    '#view-agenda .daystrip{gap:6px}',
    '#view-agenda .wk{border:1px solid var(--ds-line);border-radius:14px;padding:8px 2px;box-shadow:0 1px 2px rgba(8,20,24,.04);transition:border-color .15s,box-shadow .15s}#view-agenda .wk:hover{border-color:var(--accent)}',
    '#view-agenda .wk b{font-family:inherit;font-size:18px;font-weight:800;margin:1px 0}#view-agenda .wk small{font-weight:700}',
    '#view-agenda .wk[aria-pressed=true]{background:var(--accent);border-color:var(--accent);box-shadow:0 4px 12px color-mix(in srgb,var(--accent) 28%,transparent)}#view-agenda .wk[aria-pressed=true] small,#view-agenda .wk[aria-pressed=true] b,#view-agenda .wk[aria-pressed=true] span{color:var(--accent-ink)}',
    '#view-agenda .ds-arr{border:1px solid var(--ds-line);border-radius:50%;background:var(--surface);width:32px;height:32px;min-width:32px;padding:0;flex:none}',
    /* contadores */
    '#view-agenda .stats{gap:8px;margin:12px 0}#view-agenda .stat{border:1px solid var(--ds-line);border-radius:999px;padding:6px 14px;background:var(--surface);font-size:13px}#view-agenda .stat b{font-family:inherit;font-weight:800}',
    /* grilla */
    '#view-agenda #gridWrap{background:var(--surface);border:1px solid var(--ds-line);border-radius:20px;box-shadow:0 1px 3px rgba(8,20,24,.05);overflow:hidden}',
    '#view-agenda .gh{height:56px;padding:8px 14px;background:var(--surface);border-bottom:1px solid var(--ds-line)}#view-agenda .gh b{font-size:15px;font-weight:800}#view-agenda .gh span{font-size:12px}',
    '#view-agenda .gcol,#view-agenda .gutter{border-color:var(--ds-line)}',
    '#view-agenda .gutter{color:var(--ink-2);font-size:12px;font-weight:600}',
    /* calendario lateral */
    '#view-agenda .am-side .mc-jump{border-radius:999px;border:1px solid var(--ds-line);background:var(--surface);font-weight:700}',
    '#view-agenda .am-side .btn.small{width:34px;height:34px;padding:0;border-radius:50%;border:1px solid var(--ds-line);background:var(--surface)}',
    '#view-agenda .am-m{border:1px solid var(--ds-line);border-radius:16px;background:var(--surface);box-shadow:none}'
  ].join('\n');
  /* ---- sistema visual para TODA la aplicación: mismas piezas (barra, pestañas, tarjetas, ventanas, campos, botones, menús) en todas las pantallas ---- */
  const G = [
    ':root{--ds-line:color-mix(in srgb,var(--line) 62%,var(--surface));--ds-sh1:0 1px 3px rgba(8,20,24,.05);--ds-sh2:0 1px 2px rgba(8,20,24,.06),0 18px 44px rgba(8,20,24,.16);--ds-ring:0 0 0 3px color-mix(in srgb,var(--accent) 18%,transparent)}',
    /* barra superior blanca */
    '.top,.top.appbar{background:var(--surface);border-bottom:1px solid var(--ds-line);box-shadow:0 1px 0 rgba(8,20,24,.02)}',
    /* pestañas y selectores en píldora */
    '.tabs,.seg{background:color-mix(in srgb,var(--accent) 8%,var(--surface-2));border-radius:999px;padding:4px;gap:2px}',
    '.tab,.seg button{border-radius:999px;font-weight:600}.tab[aria-selected=true],.seg button[aria-pressed=true]{background:var(--surface);color:var(--accent);box-shadow:0 1px 3px rgba(8,20,24,.14)}',
    /* botones */
    '.btn{min-height:40px;padding:0 16px;border-radius:12px;border:1px solid var(--ds-line);background:var(--surface);color:var(--ink);font-weight:600;line-height:1.2;display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:border-color .15s,background .15s,box-shadow .15s}',
    '.btn:hover{border-color:var(--accent);color:var(--accent)}.btn.small{min-height:32px;padding:0 12px;border-radius:10px;font-size:13px}.btn.ghost{background:transparent}',
    '.btn.primary{background:var(--accent);color:var(--accent-ink);border-color:var(--accent);box-shadow:0 4px 12px color-mix(in srgb,var(--accent) 26%,transparent)}.btn.primary:hover{color:var(--accent-ink);filter:brightness(1.08)}',
    '.btn.danger{color:var(--red);border-color:color-mix(in srgb,var(--red) 40%,var(--ds-line))}.btn.danger:hover{background:color-mix(in srgb,var(--red) 8%,var(--surface));border-color:var(--red);color:var(--red)}',
    '.btn[disabled]{box-shadow:none}',
    /* tarjetas */
    '.card{background:var(--surface);border:1px solid var(--ds-line);border-radius:18px;padding:18px 20px;box-shadow:var(--ds-sh1)}.card h2{font-size:17px;font-weight:800;letter-spacing:-.005em;margin-bottom:10px}',
    '.hd-card{border:1px solid var(--ds-line);border-radius:18px;box-shadow:var(--ds-sh1)}',
    /* ventanas emergentes */
    '.modal-scrim{background:rgba(8,20,24,.45)}',
    '.modal{border-radius:20px;border:1px solid var(--ds-line);box-shadow:var(--ds-sh2);background:var(--surface)}',
    '.m-head{padding:18px 22px;border-bottom:1px solid var(--ds-line);gap:12px}.m-head h2{font-size:19px;font-weight:800;letter-spacing:-.01em;line-height:1.25;min-width:0}',
    '.m-head .x,.m-head>button[data-act=closeModal]{width:34px;height:34px;min-width:34px;padding:0;border-radius:50%;border:1px solid var(--ds-line);background:var(--surface);color:var(--ink-2);display:inline-grid;place-items:center;font-size:18px;line-height:1}.m-head .x:hover,.m-head>button[data-act=closeModal]:hover{background:var(--accent-soft);color:var(--accent);border-color:var(--accent)}',
    '.m-head,.m-foot{background:var(--surface)}',
    '.m-body{padding:18px 22px;gap:14px}.m-foot{padding:14px 22px;border-top:1px solid var(--ds-line);gap:10px}',
    /* campos */
    '.field{gap:6px}.field>label,.lbl{font-size:12.5px;font-weight:600;letter-spacing:.01em;text-transform:none;color:var(--ink-2)}',
    '.field input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]),.field select,.modal .field select,.inp{min-height:40px;padding:0 12px;border:1px solid var(--ds-line);border-radius:12px;background:var(--surface);color:var(--ink);font-size:14px;box-sizing:border-box;min-width:0}',
    '.field textarea,.modal .field textarea{padding:10px 12px;border:1px solid var(--ds-line);border-radius:12px;background:var(--surface);color:var(--ink);font-size:14px;line-height:1.4;box-sizing:border-box}',
    '.field select,select.inp{padding-right:30px;text-overflow:ellipsis}',
    '.field input:focus,.field select:focus,.field textarea:focus,.modal .field input:focus,.modal .field select:focus,.modal .field textarea:focus,.inp:focus{outline:0;border-color:var(--accent);box-shadow:var(--ds-ring)}',
    '.field input::placeholder,.field textarea::placeholder,.inp::placeholder{color:var(--ink-2);opacity:.65}',
    /* menús y ventanitas flotantes */
    '.menu,.more-menu{border:1px solid var(--ds-line);border-radius:16px;box-shadow:var(--ds-sh2);padding:10px}.more-menu button{border-radius:10px;padding:10px 12px}',
    '.pp-pop,#waPick,#updPop .up-card{border:1px solid var(--ds-line)!important;border-radius:18px!important;box-shadow:var(--ds-sh2)!important}',
    '.toast{border-radius:14px}',
    /* píldoras y chips */
    '.pill{border:1px solid var(--ds-line);padding:5px 14px}.chip-ex{border:1px solid var(--ds-line);padding:5px 12px}',
    '.chip{padding:3px 10px;font-weight:600}',
    /* celular: las ventanas con menos margen */
    '@media (max-width:760px){.m-head{padding:14px 16px}.m-body{padding:14px 16px}.m-foot{padding:12px 16px}.card{padding:14px 16px}.modal{border-radius:18px}}'
  ].join('\n');
  css.textContent += '\n' + G;
  document.body.appendChild(css);
})();
