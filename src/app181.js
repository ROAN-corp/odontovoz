/* ===== 1.99: Glosario ampliado de la evolución clínica: jergas y abreviaturas de cada odontólogo, nombres de piezas, clases de Black, caras en forma larga, y qué es «lo que hice» y qué es «lo que voy a hacer» o «no hice» ===== */
(function () {
  'use strict';
  const A = window.App;
  if (!A || typeof A.abbrevExpand !== 'function') return;
  const prevExpand = A.abbrevExpand;
  const fold = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ /g, ' ');

  /* ---- 1) piezas dichas con palabras: «primer molar inferior derecho» = 46 ---- */
  const TOK = '(superior(?:es)?|sup\\.?|inferior(?:es)?|inf\\.?|derech[oa]|der\\.?|izquierd[oa]|izq\\.?)';
  const RE_TEETH = new RegExp('\\b(?:(primer[oa]?|segund[oa]|tercer[oa]?|1(?:er|ro|ero)?|2(?:do|ndo)?|3(?:er|ro)?)\\s+)?(incisivo\\s+central|incisivo\\s+lateral|central|lateral|canino|colmillo|premolar|bicuspide|molar|cordal|muela\\s+del?\\s+juicio|tercer\\s+molar)\\s+' + TOK + '\\s+' + TOK + '(?![a-z])', 'gi');
  const teethNames = t => t.replace(RE_TEETH, (all, ord, tipo, a, b) => {
    const x = [a, b].map(s => s.toLowerCase()), arc = x.filter(s => /^(sup|inf)/.test(s))[0], side = x.filter(s => /^(der|izq)/.test(s))[0]; if (!arc || !side) return all;
    const q = /^sup/.test(arc) ? (/^der/.test(side) ? 1 : 2) : (/^izq/.test(side) ? 3 : 4), o = ord ? (/^(1|primer)/i.test(ord) ? 1 : /^(2|segund)/i.test(ord) ? 2 : 3) : 0, ty = tipo.toLowerCase().replace(/\s+/g, ' ');
    let pos = 0; if (/central/.test(ty)) pos = 1; else if (/lateral/.test(ty)) pos = 2; else if (/canino|colmillo/.test(ty)) pos = 3; else if (/premolar|bicuspide/.test(ty)) pos = o === 1 ? 4 : o === 2 ? 5 : 0; else if (/cordal|juicio|tercer molar/.test(ty)) pos = 8; else if (/molar/.test(ty)) pos = o === 1 ? 6 : o === 2 ? 7 : o === 3 ? 8 : 0;
    return pos ? 'pieza ' + q + pos : all;
  });
  /* «3.6», «pieza 3-6», «#36», «Nº 36»: la notación de siempre */
  const fdi = t => t.replace(/\b(?:pieza|pza|pz|pd|ed|diente|dte)s?\s*[#n°º.]*\s*([1-8])\s*[.,\-\/]\s*([1-8])(?!\d)/gi, 'pieza $1$2').replace(/#\s*([1-8][1-8])(?!\d)/g, 'pieza $1').replace(/\bn[°º]\s*(?=[1-8][1-8]\b)/gi, 'pieza ');

  /* ---- 2) clases de Black: «cl I» = oclusal, «cl V» = vestibular (si no dice otra cara) ---- */
  const classes = t => t.replace(/\bcl(?:ase)?\.?\s*(iv|iii|ii|i|v|[1-5])(?![a-z0-9])/gi, (all, c, off, str) => {
    const k = String(c).toLowerCase(), rest = str.slice(off + all.length).split(/[,;.]/)[0];
    if (/\b(oclusal|mesial|distal|vestibular|lingual|palatina|incisal)\b/i.test(rest) || /\b[1-8][1-8]\s+[mdovlpbi]{1,5}\b/i.test(rest)) return '';
    return k === 'i' || k === '1' ? 'oclusal' : k === 'v' || k === '5' ? 'vestibular' : '';
  });

  /* ---- 0) letras de las caras pegadas o sueltas, y números que no son piezas (horas, fechas, plazos) ---- */
  const LET = /^[mdovlpbi]{1,5}$/i;
  const letras = t => {
    t = t.replace(/\bp\.?\s?d\.\s*(?=[1-8][1-8])/gi, 'pieza ');
    /* «24 (M O B)», «24 (m,o,b)», «24 (M o B corta)» → «24(MOB)» */
    t = t.replace(/\b([1-8][1-8])\s*[\(\[]([^\)\]]{1,30})[\)\]]/g, (all, n, c) => {
      const tk = c.split(/[\s,.\-\/+&]+/).filter(x => x && !/^(y|e|corta|chica|minuscula|larga)$/i.test(x));
      return tk.length && tk.every(x => LET.test(x)) ? n + '(' + tk.join('') + ')' : all;
    });
    /* «12M», «12m», «11M, 12D y 13B» → «12(M)» */
    t = t.replace(/\b([1-8][1-8])([mdovlpbi]{1,5})(?![a-z0-9])/gi, (all, n, l) => n + '(' + l + ')');
    /* letras sueltas con espacios: «pd 12 m», «24 m o v», «36 d, o» (una sola «o» sola es la palabra «o»: «12 o 13») */
    t = t.replace(/\b([1-8][1-8])((?:[\s,]+[mdovlpb]\b\.?)+)(?![a-z0-9ñ])/gi, (all, n, c) => {
      const tk = c.match(/[mdovlpb]/gi);
      if (!tk || (tk.length === 1 && /^o$/i.test(tk[0]))) return all;
      if (/^\s*[1-8][1-8]/.test(all.slice(n.length + c.length))) return all;
      return n + '(' + tk.join('') + ')';
    });
    /* horas, fechas, plazos y dosis no son piezas */
    t = t.replace(/\ba\s+las?\s+\d{1,2}(?::\d{2})?\s*(?:hs?|horas?)?\b/gi, ' ')
      .replace(/\b\d{1,2}(?::\d{2})?\s*(?:hs|h|horas?|am|pm)\b/gi, ' ')
      .replace(/\b\d{1,2}\s*\/\s*\d{1,2}(?:\s*\/\s*\d{2,4})?\b(?!\s*[\(\[])/g, ' ').replace(/\b\d{1,2}-\d{1,2}-\d{2,4}\b/g, ' ')
      .replace(/\b\d+\s*(?:dias?|semanas?|meses|mes|a[nñ]os?|minutos?|min|mg|ml|gr|g|%|veces|cuotas?|sesiones)\b/gi, ' ');
    return t;
  };

  /* ---- 3) caras en forma larga o abreviada ---- */
  const faceWords = t => t
    .replace(/\bmesio[\s-]?clusal\b/gi, 'mesial oclusal').replace(/\bdisto[\s-]?clusal\b/gi, 'distal oclusal')
    .replace(/\bmesio[\s-]?/gi, 'mesial ').replace(/\bdisto[\s-]?/gi, 'distal ').replace(/\bocluso[\s-]?/gi, 'oclusal ').replace(/\bvestibulo[\s-]?/gi, 'vestibular ').replace(/\blinguo[\s-]?/gi, 'lingual ').replace(/\bpalato[\s-]?/gi, 'palatina ').replace(/\bincisio[\s-]?/gi, 'incisal ')
    .replace(/\b(?:ocl|oclu|ocluz|oc)\b\.?/gi, 'oclusal').replace(/\bmes\b\.?/gi, 'mesial').replace(/\bdist\b\.?/gi, 'distal').replace(/\b(?:vest|vestib|buc)\b\.?/gi, 'vestibular').replace(/\bbucal\b/gi, 'vestibular')
    .replace(/\b(?:ling|lingu)\b\.?/gi, 'lingual').replace(/\b(?:pal|palat)\b\.?/gi, 'palatina').replace(/\bpalatino\b/gi, 'palatina').replace(/\binc\b\.?/gi, 'incisal');

  /* ---- 4) jergas y abreviaturas → la palabra que entiende el intérprete ---- */
  const NOCOND = '(?!\\s+(?:de\\s+)?(?:los\\s+|el\\s+)?conductos?)';
  const GLOSS = [
    [/\b(?:res\.?\s*comp(?:uesta)?|resinas?\s+compuestas?|rc)\b\.?/gi, 'composite'],
    [/\bres\b\.?(?=\s+[1-8a-z])/gi, 'composite'],
    [/\b(?:vidrio\s+ionomero|ionomero\s+de\s+vidrio|vitremer|gic)\b/gi, 'ionomero'],
    [new RegExp('\\b(?:tapaduras?|tape|tapamos|empastes?|empastad[oa]|empaste|rellenos?|rellene|rellenamos|rellenad[oa]|arreglos?|arregle|arreglamos|arreglad[oa]|obture|obturamos|restaure|restauramos|reconstruccion\\s+directa)\\b' + NOCOND, 'gi'), 'restauración'],
    [/\b(?:cirugia\s+de\s+(?:cordales?|terceros?\s+molares?|muelas?\s+del?\s+juicio)|exos?|exodoncias?|avulsiones?|avulsion|extrac|extraje|extrajo|extrajimos|extrajeron)\b/gi, 'extracción'],
    [/\b(?:tc|t\.c\.?)\b(?!\s*(?:cone|beam|cbct|de\s+macizo|maxilar|facial))/gi, 'endodoncia'],
    [/\b(?:tcr|tto\.?\s*(?:de\s+)?conductos?|tratamientos?\s+endodonticos?|biopulpectomias?|necropulpectomias?|pulpectomias?|conductoterapias?|retratamientos?\s+(?:endodonticos?|de\s+conductos?)|endos?)\b/gi, 'endodoncia'],
    [/\b(?:tc|tomografia)\s*(?:cone\s*beam|cbct|de\s+macizo\s+facial)\b|\bcone\s*beam\b|\bcbct\b/gi, 'tomografía'],
    [/\b(?:cor|funda|fundas|capuchon(?:es)?)\b\.?(?=\s*(?:pieza|[1-8][1-8]|\s|$))/gi, 'corona'],
    [/\b(?:profi|detartraje|destartraje|tartrectomias?|higiene\s+dental|higienizacion)\b/gi, 'limpieza'],
    [/\bpano\b\.?/gi, 'radiografía panorámica'], [/\b(?:rxs?|rx\s*peri|bite\s*wing|bitewing|aleta\s+de\s+mordida)\b\.?/gi, 'radiografía periapical'],
    [/\b(?:fluorizacion|barniz\s+fluorado|topicacion\s+(?:con\s+)?fluor)\b/gi, 'flúor'],
    [/\b(?:blanqueo|aclaramiento\s+dental)\b/gi, 'blanqueamiento'], [/\b(?:guarda\s+(?:oclusal|nocturna)|placa\s+de\s+bruxismo|placa\s+miorrelajante)\b/gi, 'férula'],
    [/\b(?:sff|sellador\s+de\s+fosas\s+y\s+fisuras|sellantes?)\b/gi, 'sellador'],
    [/\b(?:lesion(?:es)?\s+cariosas?|carie)\b/gi, 'caries'], [/\b(?:rar|curetaje|cureteado)\b/gi, 'raspaje'],
    [/\b(?:urg|guardia)\b\.?(?=\s|$|,|;)/gi, 'urgencia'],
    [/\b(?:elementos?\s+dentarios?|e\.\s?d\.?|ed|dtes?|dientes?)\b\.?(?=\s*[1-8][1-8]\b)/gi, 'pieza']
  ];

  /* ---- 5) lo que no se hizo hoy: futuro, deseo, condicional, negación, derivación, indicaciones ---- */
  const NUM = '(?:un|una|dos|tres|cuatro|cinco|seis|siete|ocho|diez|doce|\\d+)';
  const FUTURO = new RegExp('\\b(?:voy\\s+a|vamos\\s+a|vas\\s+a|vaya\\s+a|iria\\s+a|iremos\\s+a|pienso|pensamos|planeo|planeamos|proyecto|pensando\\s+en|la\\s+semana\\s+(?:que\\s+viene|proxima)|el\\s+(?:mes|ano)\\s+(?:que\\s+viene|proximo)|el\\s+proximo\\s+(?:mes|ano)|la\\s+proxima\\s+(?:semana|cita|consulta|visita|vez|sesion)|en\\s+la\\s+proxima|para\\s+la\\s+proxima|queda\\s+para|queda\\s+pendiente|queda\\s+por\\s+hacer|en\\s+' + NUM + '\\s+(?:dias?|semanas?|mes(?:es)?|anos?)|dentro\\s+de\\s+' + NUM + '\\s+(?:dias?|semanas?|mes(?:es)?)|mas\\s+adelante|a\\s+posteriori|habria\\s+que|habra\\s+que|hay\\s+que|deberia(?:mos)?|convendria|conviene|se\\s+podria|a\\s+evaluar|evaluar|evaluaremos|a\\s+considerar|considerar|programar|programo|programamos|programad[oa]|agendar|agendo|agendamos|a\\s+coordinar|coordinar|tentativ[oa]|si\\s+no\\s+mejora|si\\s+persiste|si\\s+continua|si\\s+molesta|si\\s+vuelve|de\\s+persistir|de\\s+ser\\s+necesario|segun\\s+evolucion|esperar|esperamos|aguardar|turno\\s+para|cita\\s+para)(?![a-z])', 'gi');
  const NEGADO = /\b(?:no\s+(?:se\s+)?(?:pudo|logro|logramos|realiz\w+|hizo|hicimos|hice|hace|concluy\w+|termin\w+|completo|completamos|efectu\w+|ejecut\w+)|no\s+quiso|no\s+quizo|no\s+acepto|no\s+acepta|se\s+nego|se\s+rehuso|rechazo|rechaza|decidio\s+no|prefirio\s+no|no\s+autoriz\w+|suspend\w+|cancel\w+|pospuso|posterg\w+|reprogram\w+|no\s+vino|no\s+asistio|no\s+concurrio|sin\s+realizar|sin\s+hacer)(?![a-z])/gi;
  const INSTR = /\b(?:se\s+indica|indicamos|indico|indicado|recomendamos|recomiendo|recomendado|sugerimos|sugiero|solicitamos|solicito|pido|pedimos|receto|recetamos|prescribo|se\s+medica)(?![a-z])/gi;
  const PLAN = /\b(?:obturac|restaur|composite|resina|amalgama|ionomero|extrac|exodon|endodon|conducto|corona|implante|limpieza|profilaxis|raspaje|blanqueamiento|sellador|ferula|retenedor|ortodon|protesis|puente|radiograf|panoramic|tomograf|cirug|injerto|tratamiento|pieza|[1-8][1-8]\b)/i;
  const intent = t => {
    t = t.replace(INSTR, (m, off, str) => { const rest = str.slice(off + m.length).split(/[,;.]/)[0]; return PLAN.test(rest) ? 'pendiente' : ', indicaciones'; });
    return t.replace(FUTURO, 'pendiente').replace(NEGADO, 'pendiente');
  };

  A.abbrevExpand = text => {
    let t = fold(text);
    t = letras(t); t = teethNames(t); t = fdi(t); t = classes(t); t = faceWords(t);
    GLOSS.forEach(g => { t = t.replace(g[0], g[1]); });
    t = intent(t);
    return prevExpand(t);
  };
  A.glosario = { dientes: teethNames, intencion: intent };
})();
