/* Dashboard Familia ISO 9000 — lógica: carga de JSON, filtros cruzados, gráficos SVG, tooltips y eventos */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var nc = function (c) { var n = c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); return n.length === 1 ? n : c.toLowerCase(); };
  var norm = function (s) { return Array.from(String(s)).map(nc).join(""); };
  var tokenize = function (q) { return norm(q).split(/[\s,;]+/).filter(Boolean); };

  /* ---------- Carga de los 3 JSON ---------- */
  var ORDER = ["9001", "19011", "90003"];
  var SHORT = { "9001": "ISO 9001", "19011": "ISO 19011", "90003": "ISO/IEC 90003" };
  var COLOR = { "9001": "var(--c1)", "19011": "var(--c2)", "90003": "var(--c3)" };
  var RGB = { "9001": "77,163,255", "19011": "53,214,160", "90003": "255,180,84" };
  var GCLS = { "9001": "g1", "19011": "g2", "90003": "g3" };
  function init(DATASETS) {
  var NORMAS = {}, FICHAS = [], KW = [], KWG = {};
  ORDER.forEach(function (id, ix) {
    var d = DATASETS[ix];
    NORMAS[id] = d.norma;
    d.keywords.forEach(function (k) { KW.push({ k: k, g: id }); KWG[k] = id; });
    d.fichas.forEach(function (f) { FICHAS.push(f); });
  });

  /* ---------- Enriquecimiento analítico ---------- */
  var CAPN = {
    "9001": { 4: "Contexto", 5: "Liderazgo", 6: "Planificación", 7: "Apoyo", 8: "Operación", 9: "Evaluación del desempeño", 10: "Mejora" },
    "19011": { 4: "Principios", 5: "Programa de auditoría", 6: "Realización de la auditoría", 7: "Competencia de auditores", A: "Anexo A (guía)" },
    "90003": { 7: "Apoyo", 8: "Operación", 9: "Evaluación del desempeño" }
  };
  function chapOf(f) {
    var m;
    if (f.n === "19011") { if (/^Anexo/.test(f.num)) return "A"; m = f.num.match(/(\d+)/); return m ? m[1] : "A"; }
    if (f.n === "90003") { m = f.num.match(/(\d+)\./); return m ? m[1] : "8"; }
    m = f.num.match(/(\d+)/); return m[1];
  }
  var TEC = [
    { id: "Inspección documental", re: /inspeccion|inspeccionar|documental|revision de|revisar|revision del|comparar/, tip: "Revisión de documentos y registros para comprobar que existen, están vigentes y son coherentes." },
    { id: "Indagación / entrevista", re: /indagacion|entrevista|preguntar/, tip: "Preguntas dirigidas a los responsables para obtener explicaciones y contrastarlas con otra evidencia." },
    { id: "Observación", re: /observacion|recorrido|walkthrough|observar/, tip: "Presenciar en sitio la ejecución real de una actividad, instalación o proceso." },
    { id: "Re-ejecución", re: /re-ejecu|reejecu|recalcular/, tip: "El auditor repite un cálculo o procedimiento para comprobar el resultado reportado." },
    { id: "Muestreo", re: /muestre|muestra/, tip: "Selección representativa de casos de una población para concluir sobre el total." },
    { id: "Rastreo / trazabilidad", re: /rastre|trazabilidad/, tip: "Seguir un requisito, producto o transacción de punta a punta (hacia adelante o hacia atrás)." },
    { id: "Analítica / CAAT", re: /caat|analitic|extraer el log|\bsca\b|herramienta de analisis/, tip: "Procedimientos analíticos o herramientas asistidas por computador sobre los datos fuente." }
  ];
  var RIE = [
    { id: "Legal / regulatorio", re: /legal|sancion|reglament|licencia|contractual|penalidad|normativ/, tip: "Incumplimiento de leyes, contratos o licencias; sanciones y responsabilidad legal." },
    { id: "Cliente / reputación", re: /cliente|reclamo|contrato|credibilidad|reputacion|quejas/, tip: "Pérdida de clientes, reclamos o deterioro de la confianza en la organización." },
    { id: "Calidad del producto o servicio", re: /producto|servicio|defecto|no conform|insumo|entrega|salidas/, tip: "Salidas que no cumplen requisitos y llegan al cliente o generan reprocesos." },
    { id: "Seguridad e integridad de la información", re: /acceso|datos|informacion|confidencial|malicios|alteracion|manipulad|evidencia/, tip: "Pérdida, alteración o acceso no autorizado a información y registros." },
    { id: "Estratégico / gobierno", re: /direccion|estrateg|decision|objetivos|metas|desalineado|politica|responsabilidad|competitiv/, tip: "Decisiones sin sustento, sistema desalineado del negocio o sin respaldo directivo." },
    { id: "Operativo / continuidad", re: /falla|caida|interrump|retraso|desorganiz|caotic|estanc|obsolesc|recurrencia|reproceso|variabilidad|perdida/, tip: "Interrupciones, fallas recurrentes o degradación de la operación." }
  ];
  var TECMAP = {}; TEC.forEach(function (t) { TECMAP[t.id] = t; });
  var RIEMAP = {}; RIE.forEach(function (t) { RIEMAP[t.id] = t; });

  FICHAS.forEach(function (f) {
    f.ch = chapOf(f);
    f.capkey = f.n + "|" + f.ch;
    var p = norm(f.p), r = norm(f.r);
    f.tec = TEC.filter(function (t) { return t.re.test(p); }).map(function (t) { return t.id; });
    if (!f.tec.length) f.tec = ["Inspección documental"];
    f.rie = RIE.filter(function (t) { return t.re.test(r); }).map(function (t) { return t.id; });
    if (!f.rie.length) f.rie = ["Operativo / continuidad"];
    f.hay = norm([NORMAS[f.n].nombre, "iso " + f.n, f.num, f.t, f.o, f.e.join(" "), f.p, f.r, f.k.join(" "), f.s || ""].join(" | "));
    f.numn = norm(f.num); f.titn = norm(f.t); f.kwn = norm(f.k.join(" | "));
  });
  var KWCOUNT = {}; FICHAS.forEach(function (f) { f.k.forEach(function (k) { KWCOUNT[k] = (KWCOUNT[k] || 0) + 1; }); });

  /* ---------- Estado y filtros ---------- */
  var st = { q: "", norma: null, kw: null, tec: null, rie: null, cap: null, lim: 12 };
  var tokens = [];
  function pass(f, skip) {
    skip = skip || [];
    if (skip.indexOf("norma") < 0 && st.norma && f.n !== st.norma) return false;
    if (skip.indexOf("kw") < 0 && st.kw && f.k.indexOf(st.kw) < 0) return false;
    if (skip.indexOf("tec") < 0 && st.tec && f.tec.indexOf(st.tec) < 0) return false;
    if (skip.indexOf("rie") < 0 && st.rie && f.rie.indexOf(st.rie) < 0) return false;
    if (skip.indexOf("cap") < 0 && st.cap && f.capkey !== st.cap) return false;
    for (var i = 0; i < tokens.length; i++) if (f.hay.indexOf(tokens[i]) < 0) return false;
    return true;
  }
  function toggle(key, val) {
    st[key] = st[key] === val ? null : val;
    if (key === "cap" && st.cap) st.norma = null;
    if (key === "norma" && st.cap && st.cap.split("|")[0] !== st.norma) st.cap = null;
    st.lim = 12; render();
  }
  function clearAll() { st.q = ""; st.norma = st.kw = st.tec = st.rie = st.cap = null; st.lim = 12; $("#q").value = ""; render(); }

  /* ---------- Resaltado ---------- */
  function hl(text) {
    var src = String(text);
    if (!tokens.length) return esc(src);
    var n = norm(src), rg = [];
    tokens.forEach(function (t) {
      if (t.length < 2 && !/\d/.test(t)) return;
      var from = 0, i;
      while ((i = n.indexOf(t, from)) !== -1) { rg.push([i, i + t.length]); from = i + t.length; }
    });
    if (!rg.length) return esc(src);
    rg.sort(function (a, b) { return a[0] - b[0]; });
    var m = [rg[0]];
    for (var j = 1; j < rg.length; j++) { var l = m[m.length - 1]; if (rg[j][0] <= l[1]) l[1] = Math.max(l[1], rg[j][1]); else m.push(rg[j]); }
    var out = "", pos = 0;
    m.forEach(function (r) { out += esc(src.slice(pos, r[0])) + "<mark>" + esc(src.slice(r[0], r[1])) + "</mark>"; pos = r[1]; });
    return out + esc(src.slice(pos));
  }

  /* ---------- Render ---------- */
  function fmt(n) { return String(n); }
  function renderChips() {
    var c = [];
    function chip(label, val, key) { c.push('<span class="chip"><i>' + label + ':</i> ' + esc(val) + '<button type="button" data-clear="' + key + '" aria-label="Quitar filtro ' + esc(label) + '">×</button></span>'); }
    if (st.norma) chip("Norma", NORMAS[st.norma].nombre, "norma");
    if (st.cap) { var p = st.cap.split("|"); chip("Capítulo", SHORT[p[0]] + " · " + p[1] + ". " + CAPN[p[0]][p[1]], "cap"); }
    if (st.kw) chip("Palabra clave", st.kw, "kw");
    if (st.tec) chip("Técnica", st.tec, "tec");
    if (st.rie) chip("Riesgo", st.rie, "rie");
    if (st.q.trim()) chip("Búsqueda", st.q.trim(), "q");
    $("#chips").innerHTML = c.length ? c.join("") + '<button type="button" class="clear-all" data-clearall="1">Limpiar todo</button>' : '<span class="hint">Sin filtros activos · mostrando toda la base</span>';
  }

  function renderKpis(vis) {
    var ev = 0, tecs = {}, kws = {};
    vis.forEach(function (f) { ev += f.e.length; f.tec.forEach(function (t) { tecs[t] = 1; }); f.k.forEach(function (k) { kws[k] = 1; }); });
    var complete = FICHAS.filter(function (f) { return f.o && f.e.length && f.p && f.r && f.num; }).length;
    var K = [
      { l: "Fichas en vista", v: vis.length, s: "de " + FICHAS.length, d: "Tarjetas que cumplen los filtros actuales.", c: "var(--c1)", tip: "<b>Fichas en vista</b><br>Resultado del cruce de búsqueda y filtros activos." },
      { l: "Palabras clave activas", v: Object.keys(kws).length, s: "de " + KW.length, d: "Términos con al menos una ficha.", c: "var(--c2)", tip: "<b>Palabras clave</b><br>El rango permitido por la guía es de 15 a 50; el índice tiene " + KW.length + "." },
      { l: "Evidencias a solicitar", v: ev, s: "ítems", d: "Documentos, registros y logs listados.", c: "var(--c3)", tip: "<b>Evidencia esperada</b><br>Suma de viñetas de evidencia de las fichas visibles: la lista de pedido del auditor." },
      { l: "Técnicas aplicables", v: Object.keys(tecs).length, s: "de " + TEC.length, d: "Tipos de prueba distintos recomendados.", c: "var(--hot)", tip: "<b>Técnicas de auditoría</b><br>Inspección, indagación, observación, re-ejecución, muestreo, rastreo y analítica/CAAT." },
      { l: "Completitud de fichas", v: Math.round(complete / FICHAS.length * 100) + "%", s: "5 de 5 campos", d: complete + " de " + FICHAS.length + " fichas completas.", c: "var(--risk)", tip: "<b>Estructura obligatoria</b><br>Norma/numeral, objetivo, evidencia, prueba y riesgo. La guía exige mínimo 3 de 5." }
    ];
    $("#kpis").innerHTML = K.map(function (k) {
      return '<div class="kpi" style="--kc:' + k.c + '" data-tip="' + esc(k.tip) + '" tabindex="0"><div class="l">' + k.l + '</div><div class="v">' + k.v + '<small>' + k.s + '</small></div><div class="d">' + k.d + '</div></div>';
    }).join("");
  }

  function renderDonut() {
    var counts = ORDER.map(function (n) { return FICHAS.filter(function (f) { return f.n === n && pass(f, ["norma", "cap"]); }).length; });
    var total = counts.reduce(function (a, b) { return a + b; }, 0);
    var off = 0, segs = "";
    ORDER.forEach(function (n, i) {
      var pct = total ? counts[i] / total * 100 : 0;
      if (pct > 0) {
        var dim = st.norma && st.norma !== n ? ' style="opacity:.28"' : "";
        var tip = "<b>" + esc(NORMAS[n].nombre) + "</b><br>" + esc(NORMAS[n].desc) + "<br>" + counts[i] + " fichas (" + Math.round(pct) + "%)";
        segs += '<circle class="seg" cx="21" cy="21" r="15.9155" stroke="' + { "9001": "#4da3ff", "19011": "#35d6a0", "90003": "#ffb454" }[n] + '" stroke-dasharray="' + Math.max(pct - .6, 0.01) + " " + (100 - pct + .6) + '" stroke-dashoffset="' + (25 - off) + '" data-norma="' + n + '" data-tip="' + esc(tip) + '"' + dim + "/>";
      }
      off += pct;
    });
    var svg = '<svg class="donut" viewBox="0 0 42 42" role="img" aria-label="Fichas por norma"><circle cx="21" cy="21" r="15.9155" fill="none" stroke="#0e141d" stroke-width="6.2"/>' + segs +
      '<text x="21" y="21.6" font-size="8" font-weight="700">' + total + '</text><text x="21" y="26.6" font-size="2.9" style="fill:var(--ink-3)">FICHAS</text></svg>';
    var lg = ORDER.map(function (n, i) {
      var pct = total ? Math.round(counts[i] / total * 100) : 0;
      return '<button type="button" class="lg" data-norma="' + n + '" aria-pressed="' + (st.norma === n) + '" data-tip="' + esc("<b>" + NORMAS[n].nombre + "</b><br>" + NORMAS[n].desc) + '"><span class="dot" style="background:' + COLOR[n] + '"></span><span class="nm">' + SHORT[n] + "<small>" + esc(NORMAS[n].desc.split(" — ")[0]) + '</small></span><span class="ct">' + counts[i] + " · " + pct + "%</span></button>";
    }).join("");
    $("#donut").innerHTML = svg + '<div class="legend">' + lg + "</div>";
  }

  function renderCaps() {
    var rows = [], max = 1;
    ORDER.forEach(function (n) {
      Object.keys(CAPN[n]).forEach(function (ch) {
        var key = n + "|" + ch;
        var c = FICHAS.filter(function (f) { return f.capkey === key && pass(f, ["cap", "norma"]); }).length;
        var cn = st.norma && st.norma !== n ? 0 : c;
        max = Math.max(max, cn);
        rows.push({ n: n, ch: ch, key: key, c: cn });
      });
    });
    var html = "", last = "";
    rows.forEach(function (r) {
      if (r.n !== last) { html += '<div class="bgrp">' + esc(NORMAS[r.n].nombre) + "</div>"; last = r.n; }
      var label = (r.ch === "A" ? "" : r.ch + ". ") + CAPN[r.n][r.ch];
      var tip = "<b>" + esc(SHORT[r.n] + " · " + label) + "</b><br>" + r.c + " ficha" + (r.c === 1 ? "" : "s") + (r.c ? "<br><small>Clic para ver solo estas fichas</small>" : "<br><small>Sin fichas con los filtros actuales</small>");
      html += '<button type="button" class="bar' + (r.c ? "" : " zero") + '" data-cap="' + r.key + '" aria-pressed="' + (st.cap === r.key) + '" data-tip="' + esc(tip) + '"><span class="bl">' + esc(label) + '</span><span class="bt"><i style="width:' + (r.c / max * 100) + "%;background:" + COLOR[r.n] + '"></i></span><span class="bv">' + r.c + "</span></button>";
    });
    $("#caps").innerHTML = html;
  }

  function renderHeat() {
    var m = {}, max = 1, tot = {};
    TEC.forEach(function (t) { m[t.id] = {}; tot[t.id] = 0; ORDER.forEach(function (n) { m[t.id][n] = 0; }); });
    FICHAS.forEach(function (f) { if (!pass(f, ["tec", "norma", "cap"])) return; f.tec.forEach(function (t) { m[t][f.n]++; tot[t]++; }); });
    TEC.forEach(function (t) { ORDER.forEach(function (n) { max = Math.max(max, m[t.id][n]); }); });
    var h = '<span></span>' + ORDER.map(function (n) { return '<button type="button" class="hh" data-norma="' + n + '" aria-pressed="' + (st.norma === n) + '" data-tip="' + esc("<b>" + NORMAS[n].nombre + "</b><br>Clic para filtrar la norma") + '">' + SHORT[n] + "</button>"; }).join("") + '<span class="hh">Total</span>';
    TEC.forEach(function (t) {
      h += '<button type="button" class="hr" data-tec="' + esc(t.id) + '" aria-pressed="' + (st.tec === t.id) + '" data-tip="' + esc("<b>" + t.id + "</b><br>" + t.tip) + '">' + esc(t.id) + "</button>";
      ORDER.forEach(function (n) {
        var v = m[t.id][n];
        h += '<button type="button" class="hc' + (v ? "" : " zero") + '" data-tec="' + esc(t.id) + '" data-hn="' + n + '" aria-pressed="' + (st.tec === t.id && st.norma === n) + '" style="--hc:' + RGB[n] + ";--a:" + (v / max).toFixed(2) + '" data-tip="' + esc("<b>" + t.id + "</b> en " + SHORT[n] + "<br>" + v + " ficha" + (v === 1 ? "" : "s") + " la recomiendan") + '">' + v + "</button>";
      });
      h += '<span class="ht">' + tot[t.id] + "</span>";
    });
    $("#heat").innerHTML = h;
  }

  function renderRisks() {
    var c = {}, max = 1;
    RIE.forEach(function (r) { c[r.id] = 0; });
    FICHAS.forEach(function (f) { if (pass(f, ["rie"])) f.rie.forEach(function (r) { c[r]++; }); });
    RIE.forEach(function (r) { max = Math.max(max, c[r.id]); });
    $("#risks").innerHTML = RIE.map(function (r) {
      var v = c[r.id];
      return '<button type="button" class="bar' + (v ? "" : " zero") + '" data-rie="' + esc(r.id) + '" aria-pressed="' + (st.rie === r.id) + '" data-tip="' + esc("<b>" + r.id + "</b><br>" + r.tip + "<br>" + v + " fichas") + '"><span class="bl">' + esc(r.id) + '</span><span class="bt"><i style="width:' + (v / max * 100) + '%;background:var(--risk)"></i></span><span class="bv">' + v + "</span></button>";
    }).join("");
  }

  function renderCloud() {
    var cnt = {}, max = 1;
    KW.forEach(function (x) { cnt[x.k] = 0; });
    FICHAS.forEach(function (f) { if (pass(f, ["kw"])) f.k.forEach(function (k) { cnt[k]++; }); });
    KW.forEach(function (x) { max = Math.max(max, KWCOUNT[x.k]); });
    $("#cloud").innerHTML = KW.map(function (x) {
      var w = (KWCOUNT[x.k] / max).toFixed(2), v = cnt[x.k];
      var tip = "<b>" + esc(x.k) + "</b><br>" + v + " ficha" + (v === 1 ? "" : "s") + " con los filtros actuales<br><small>" + KWCOUNT[x.k] + " en total · " + esc(SHORT[x.g]) + "</small>";
      return '<button type="button" class="kw ' + GCLS[x.g] + (v ? "" : " zero") + '" style="--w:' + w + '" data-kw="' + esc(x.k) + '" aria-pressed="' + (st.kw === x.k) + '" data-tip="' + esc(tip) + '">' + esc(x.k) + '<span class="n">' + v + "</span></button>";
    }).join("");
  }

  var FDEF = [
    "Identificación exacta del apartado dentro del marco asignado.",
    "Qué busca garantizar, prevenir o proteger este punto de control.",
    "Documentos, registros, configuraciones o logs que el auditor debe solicitar.",
    "Procedimiento concreto de auditoría a ejecutar.",
    "Impacto o vulnerabilidad que surge si el control falla o no existe."
  ];
  var FNAME = ["Norma / Numeral / Apartado", "Objetivo de control", "Evidencia esperada en auditoría", "Prueba / Técnica recomendada", "Riesgo asociado"];
  function dt(i) { return '<dt data-tip="' + esc("<b>" + FNAME[i] + "</b><br>" + FDEF[i]) + '" tabindex="0">' + FNAME[i] + "</dt>"; }

  function card(f) {
    var N = NORMAS[f.n];
    var capLabel = (f.ch === "A" ? "" : f.ch + ". ") + CAPN[f.n][f.ch];
    return '<article class="card" style="--nc:' + COLOR[f.n] + '">' +
      '<div class="ch"><div class="cm"><span class="badge" data-tip="' + esc("<b>" + N.nombre + "</b><br>" + N.desc + "<br><small>Capítulo: " + capLabel + "</small>") + '">' + esc(N.nombre) + '</span><span class="num">' + hl(f.num) + "</span></div><h3>" + hl(f.t) + "</h3></div>" +
      '<dl class="fl">' +
      '<div class="f"><span class="ix">1</span>' + dt(0) + "<dd>" + esc(N.nombre) + " — " + hl(f.num) + "</dd></div>" +
      '<div class="f"><span class="ix">2</span>' + dt(1) + "<dd>" + hl(f.o) + "</dd></div>" +
      '<div class="f"><span class="ix">3</span>' + dt(2) + "<dd><ul>" + f.e.map(function (x) { return "<li>" + hl(x) + "</li>"; }).join("") + "</ul></dd></div>" +
      '<div class="f"><span class="ix">4</span>' + dt(3) + "<dd>" + hl(f.p) + "</dd></div>" +
      '<div class="f rk"><span class="ix">5</span>' + dt(4) + "<dd>" + hl(f.r) + "</dd></div></dl>" +
      '<div class="cf">' +
      f.k.map(function (k) { return '<button type="button" class="kw ' + GCLS[KWG[k]] + '" style="--w:0" data-kw="' + esc(k) + '" data-tip="' + esc("<b>" + k + "</b><br>" + KWCOUNT[k] + " fichas enlazan esta palabra clave") + '">' + esc(k) + "</button>"; }).join("") +
      f.tec.map(function (t) { return '<button type="button" class="tag t" data-tec="' + esc(t) + '" data-tip="' + esc("<b>" + t + "</b><br>" + TECMAP[t].tip) + '">⚙ ' + esc(t) + "</button>"; }).join("") +
      f.rie.map(function (t) { return '<button type="button" class="tag r" data-rie="' + esc(t) + '" data-tip="' + esc("<b>" + t + "</b><br>" + RIEMAP[t].tip) + '">⚠ ' + esc(t) + "</button>"; }).join("") +
      "</div></article>";
  }

  function renderResults(vis) {
    var list = vis.slice();
    if (tokens.length) {
      var phrase = norm(st.q.trim());
      list = list.map(function (f) {
        var s = 0;
        if (f.numn === phrase || f.numn.split(/\s*\/\s*/).indexOf(phrase) >= 0) s += 100;
        if (f.kwn.indexOf(phrase) >= 0) s += 40;
        if (f.titn.indexOf(phrase) >= 0) s += 30;
        tokens.forEach(function (t) { if (f.titn.indexOf(t) >= 0) s += 5; if (f.kwn.indexOf(t) >= 0) s += 4; if (f.numn.indexOf(t) >= 0) s += 6; });
        return { f: f, s: s };
      }).sort(function (a, b) { return b.s - a.s; }).map(function (x) { return x.f; });
    }
    $("#rcount").textContent = vis.length + " de " + FICHAS.length + " fichas";
    if (!list.length) {
      var sug = ["Auditoría interna", "Acción correctiva", "Muestreo", "Gestión de configuración", "Proveedores externos", "Hallazgos"];
      $("#results").innerHTML = '<div class="empty"><h3>Sin resultados con estos filtros</h3><p>Prueba otro término o un numeral (ej. <b>9.2</b>, <b>8.7</b>), o limpia los filtros.</p><p><button type="button" class="clear-all" data-clearall="1">Limpiar todo</button></p><div class="cloud" style="justify-content:center">' +
        sug.map(function (k) { return '<button type="button" class="kw ' + GCLS[KWG[k]] + '" style="--w:0" data-kw="' + esc(k) + '">' + esc(k) + "</button>"; }).join("") + "</div></div>";
      $("#more").hidden = true; return;
    }
    $("#results").innerHTML = list.slice(0, st.lim).map(card).join("");
    $("#more").hidden = list.length <= st.lim;
    $("#more").textContent = "Mostrar más fichas (" + (list.length - st.lim) + " restantes)";
  }

  function render() {
    tokens = tokenize(st.q);
    var vis = FICHAS.filter(function (f) { return pass(f); });
    renderChips(); renderKpis(vis); renderDonut(); renderCaps(); renderHeat(); renderRisks(); renderCloud(); renderResults(vis);
    hideTip();
  }

  /* ---------- Tooltip ---------- */
  var tip = $("#tip"), tipTimer = null;
  function showTip(el, x, y) {
    tip.innerHTML = el.getAttribute("data-tip"); tip.hidden = false;
    var w = tip.offsetWidth, h = tip.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
    var left = Math.min(Math.max(8, x + 14), vw - w - 8);
    var top = y + 18; if (top + h > vh - 8) top = Math.max(8, y - h - 14);
    tip.style.left = left + "px"; tip.style.top = top + "px";
  }
  function hideTip() { tip.hidden = true; clearTimeout(tipTimer); }
  document.addEventListener("pointermove", function (e) {
    if (e.pointerType !== "mouse") return;
    var t = e.target.closest && e.target.closest("[data-tip]");
    if (t) showTip(t, e.clientX, e.clientY); else hideTip();
  });
  document.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse") return;
    var t = e.target.closest && e.target.closest("[data-tip]");
    if (t) { var r = t.getBoundingClientRect(); showTip(t, r.left, r.bottom - 14); clearTimeout(tipTimer); tipTimer = setTimeout(hideTip, 2200); }
  });
  document.addEventListener("focusin", function (e) { var t = e.target.closest && e.target.closest("[data-tip]"); if (t) { var r = t.getBoundingClientRect(); showTip(t, r.left, r.bottom - 14); } });
  document.addEventListener("focusout", hideTip);
  document.addEventListener("scroll", hideTip, true);

  /* ---------- Eventos ---------- */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-clearall]"); if (t) { clearAll(); return; }
    t = e.target.closest("[data-clear]");
    if (t) { var k = t.getAttribute("data-clear"); if (k === "q") { st.q = ""; $("#q").value = ""; } else st[k] = null; st.lim = 12; render(); return; }
    var hn = e.target.closest("[data-hn]");
    if (hn) {
      var tec = hn.getAttribute("data-tec"), n = hn.getAttribute("data-hn");
      if (st.tec === tec && st.norma === n) { st.tec = null; st.norma = null; } else { st.tec = tec; st.norma = n; st.cap = null; }
      st.lim = 12; render(); return;
    }
    t = e.target.closest("[data-kw]"); if (t) { toggle("kw", t.getAttribute("data-kw")); return; }
    t = e.target.closest("[data-tec]"); if (t) { toggle("tec", t.getAttribute("data-tec")); return; }
    t = e.target.closest("[data-rie]"); if (t) { toggle("rie", t.getAttribute("data-rie")); return; }
    t = e.target.closest("[data-cap]"); if (t) { toggle("cap", t.getAttribute("data-cap")); return; }
    t = e.target.closest("[data-norma]"); if (t) { toggle("norma", t.getAttribute("data-norma")); return; }
  });
  $("#q").addEventListener("input", function (e) { st.q = e.target.value; st.lim = 12; render(); });
  $("#more").addEventListener("click", function () { st.lim += 12; render(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "/" && document.activeElement !== $("#q")) { e.preventDefault(); $("#q").focus(); $("#q").select(); }
    else if (e.key === "Escape") { clearAll(); }
  });

  render();
  }

  /* ---------- Carga de los 3 JSON (carpeta data/) ---------- */
  Promise.all(ORDER.map(function (id) {
    return fetch("data/iso" + id + ".json").then(function (r) {
      if (!r.ok) throw new Error("No se pudo leer data/iso" + id + ".json");
      return r.json();
    });
  })).then(init).catch(function (err) {
    console.error(err);
    $("#loaderr").hidden = false;
  });
})();
