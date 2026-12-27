/* Autres lacs (27 déc. 2026). Chargé après app.js, seulement quand un autre lac que le Léman est choisi :
   le code du Léman n'est pas touché. Ce fichier remplace ce qui dépend du lac et range ce qui n'existe pas encore ici. */
(function () {
  var B = LAC_BOITE, NOM = B.nom, S = B.SHORE, la0 = 90, la1 = -90, lo0 = 90, lo1 = -90;
  S.forEach(function (p) { la0 = Math.min(la0, p[0]); la1 = Math.max(la1, p[0]); lo0 = Math.min(lo0, p[1]); lo1 = Math.max(lo1, p[1]); });
  var C = Math.cos((la0 + la1) / 2 * Math.PI / 180);
  /* même dessin que le Léman, cadré sur ce lac : w x h = place disponible, dx et dy = bord gauche et haut */
  function cadre(w, h, dx, dy) { var k = Math.min(w / ((lo1 - lo0) * C), h / (la1 - la0)); return { k: k, x: dx + (w - (lo1 - lo0) * C * k) / 2, y: dy + (h - (la1 - la0) * k) / 2 }; }
  var G = cadre(560, 330, 60, 40), D = cadre(330, 195, 55, 45);
  X = function (o) { return G.x + (o - lo0) * C * G.k; }; Y = function (a) { return G.y + (la1 - a) * G.k; };
  X2 = function (o) { return D.x + (o - lo0) * C * D.k; }; Y2 = function (a) { return D.y + (la1 - a) * D.k; };
  svgPoint = function (s, e) { var r = s.getBoundingClientRect(); return { lon: lo0 + ((e.clientX - r.left) / r.width * 680 - G.x) / (C * G.k), lat: la1 - ((e.clientY - r.top) / r.height * 410 - G.y) / G.k }; };
  lkZoneOf = function (la, lo) { return la > 47.03 ? "petit" : la < 46.965 && lo > 7.03 ? "haut" : "grand"; };
  var lf0 = lkFromCalc; lkFromCalc = function (a) { var r = lf0(a); if (a.k !== "pression") r.z = null; return r; };
  nearLeman = function (p) { return p && p.lat >= la0 - .04 && p.lat <= la1 + .04 && p.lon >= lo0 - .06 && p.lon <= lo1 + .06; };
  FAR_MSG = "Vous êtes trop loin des trois lacs : le partage de position fonctionne seulement sur l'eau et sur les rives.";
  Object.keys(B.PTEL || {}).forEach(function (k) { PTEL[k] = B.PTEL[k]; });

  Object.keys(B.FUEL || {}).forEach(function (k) { FUEL[k] = "station signalée ici, à confirmer auprès du port"; });

  /* textes écrits pour le Léman */
  function tx(t) {
    return String(t).replace(/, surtout vers Genève/g, "").replace(/ sur le Grand-Lac/g, " sur le lac").replace(/Sur le Léman, /g, "Sur le lac, ").replace(/34 sections/g, "sections")
      .replace(/Météo Léman/g, "Météo " + NOM).replace(/, eau Alplakes \(Eawag\), niveau OFEV/g, "").replace(/Les trois parties du lac : Petit-Lac, Grand-Lac et Haut-Lac\.?/g, "").replace(/Webcams du Léman/g, "Webcams des Trois-Lacs").replace(/Épaves du Léman/g, "Épaves des Trois-Lacs").replace(/autour du Léman/g, "autour des trois lacs").replace(/plaisanciers du Léman/g, "plaisanciers des Trois-Lacs").replace(/Vent sur le Léman/g, "Vent sur les trois lacs").replace(/Le Léman/g, "Trois-Lacs").replace(/Tout le Léman|Ganzer Léman/g, "Tout le lac").replace(/(du|sur le|au|le|auf dem|Der) Léman/g, function (m, a) { return a + (/dem|Der/.test(a) ? " See" : " lac"); });
  }
  var ba0 = baroAlert; baroAlert = function () { var a = ba0(); if (a) a.d = tx(a.d); return a; };
  var wa0 = wxAlertsCalc; wxAlertsCalc = function () { return wa0().map(function (a) { a.t = tx(a.t); a.d = tx(a.d); return a; }); };
  renderCoord = function () {
    var e = $("heroCoord"); if (e) e.textContent = NOM + " · " + new Date().toLocaleDateString(DE_ ? "de-CH" : "fr-CH", { weekday: "long", day: "numeric", month: "long" });
  };
  var ZONES = "#v-meteo,#v-ports,#v-restos,#v-evenements,#v-epaves,#v-webcams,#condHome,#homeWind,#lkFs,#heroStat,#waSub,.hero-s,.hero-t", encours = false;
  function relire() {
    if (encours) return; encours = true;
    Array.prototype.forEach.call(document.querySelectorAll(ZONES), function (r) {
      var w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT), n;
      while ((n = w.nextNode())) { if (n.nodeValue.indexOf("Léman") >= 0 || n.nodeValue.indexOf("Grand-Lac") >= 0 || n.nodeValue.indexOf("Alplakes") >= 0) { var v = tx(n.nodeValue); if (/^(Pas d'alerte vent en ce moment\.)/.test(v)) v = "Pas d'alerte vent en ce moment."; if (v !== n.nodeValue) n.nodeValue = v; } }
    });
    encours = false;
  }
  var tm = 0; new MutationObserver(function () { if (!tm) tm = setTimeout(function () { tm = 0; relire(); }, 30); }).observe(document.body, { childList: true, subtree: true, characterData: true });

  /* rien n'est inventé : ce qui n'existe que pour le Léman reste vide ou caché ici */
  LAC = { temp: [], niveau: null }; loadLac = function () { LAC = { temp: [], niveau: null }; };
  WXAL = []; wxAlLoad = function () {}; var ws0 = wxAlShow; wxAlShow = function () { WXAL = []; ws0(); };
  bulShow = function () { var b = $("bulBtn"); if (b) b.hidden = true; };
  renderCamHome = function () { ["camHome", "camPause"].forEach(function (i) { if ($(i)) $(i).hidden = true; }); };
  ["webcams", "restos", "partenaires", "meteo_obs"].forEach(function (k) { Q[k] = function () { return null; }; });
  CAMS = []; RU = []; PA = []; MO = [];
  renderWebcams = function () { ["wcMap", "wcSel", "wcNote"].forEach(function (i) { if ($(i)) $(i).style.display = "none"; }); var L = $("wcList"); L.textContent = ""; L.appendChild(el("p", "mu vide", "Pas encore de webcam pour les Trois-Lacs : nous demandons d'abord l'accord de chaque propriétaire.")); };
  wcFromHash = function () {};
  renderMeteoFeed = function () { var F = $("mFeed"); if (F) F.textContent = ""; };
  renderVpMeteo = function () { var v = $("vpMeteo"); if (v) v.hidden = true; };
  function cache(sel) { Array.prototype.forEach.call(document.querySelectorAll(sel), function (e) { e.style.setProperty("display", "none", "important"); }); }
  cache('a.tile[href="#webcams"],a.tile[href="#location"],[data-wo="eau"],[data-wo="photos"],[data-wo="alertes"],#vdMeteo,.vdcard,#reChips,#vidList');
  /* formulaires liés au Léman : ajout de resto, région de l'événement */
  var rn = $("reN"); if (rn) { var f = rn.closest("details") || rn.closest(".card"); if (f) f.style.display = "none"; }
  $("evZo").style.display = "none"; var lz = document.querySelector('label[for="evZo"]'); if (lz) lz.style.display = "none";
  var wy = document.querySelector('#v-meteo a[href*="windy.com"]'); if (wy) wy.href = "https://www.windy.com/?" + B.ctr[0] + "," + B.ctr[1] + ",10";
  var mf = document.querySelector('#v-meteo a[href*="meteofrance"]'); if (mf) mf.style.display = "none";

  /* SOS : pas encore assez de membres sur ce lac. On n'envoie rien, on montre le 117. Les alertes du Léman restent visibles. */
  (function () {
    var V = $("v-panne"), s = V.querySelector(".sosbox"); cache("#v-panne .sosbox,#pnForm,#sgForm,#pnMsg,#v-panne .card.warn");
    var a = el("a", "lac117"); a.href = "tel:117"; a.appendChild(el("b", 0, "117")); a.appendChild(el("span", 0, "Police : elle alerte le sauvetage du lac")); s.parentNode.insertBefore(a, s);
    var p = el("div", "card"); p.appendChild(el("b", 0, NOM)); p.appendChild(el("div", 0, "Ici, l'appli n'envoie pas d'alerte : il n'y a pas encore assez de membres pour vous aider. Appelez le 117, ou le 144 pour un blessé. Vous pouvez aussi lancer un appel de détresse radio VHF canal 16.")); s.parentNode.insertBefore(p, s);
    var sc = $("scNear"); if (sc && sc.closest(".card")) sc.closest(".card").style.display = "none";
    var m = $("pnMap"); if (m) { var mc = m.closest(".card") || m; mc.style.display = "none"; } var rt = $("pnRoute"); if (rt && rt.closest(".card")) rt.closest(".card").style.display = "none";
    renderSc = function () {};
    ["pnSos", "sgBtn", "pnGo", "sgGo"].forEach(function (i) { if ($(i)) { $(i).disabled = true; $(i).onclick = null; } });
  })();
  function sosTx() { var b = document.querySelector(".sosbar2 small"); if (b && !activeAlerts().length) b.textContent = "Sur les Trois-Lacs : appelez le 117"; }
  var vh0 = veHome; veHome = function () { vh0(); sosTx(); };

  /* passages vers les autres lacs, en haut de la liste des ports */
  var dgO = true, sb2 = document.querySelector(".sosbar2");
  if (B.DANGER && sb2) { var dh = el("a", "card warn"); dh.id = "dgHome"; dh.href = "#ports"; dh.style.cssText = "display:block;margin-top:12px;text-decoration:none;color:inherit"; dh.appendChild(el("b", 0, B.DANGER.t)); dh.appendChild(el("div", "mu", B.DANGER.s + " ›")); sb2.parentNode.insertBefore(dh, sb2.nextSibling); }
  var po0 = renderPorts; renderPorts = function () {
    po0(); if (!B.PASS || poQ) return; var L = $("poList"), W = el("div");
    if (B.DANGER) { var dg = B.DANGER, cd = el("details", "card warn"), sd = el("summary"); cd.id = "dangers"; cd.open = dgO; cd.addEventListener("toggle", function () { dgO = cd.open; }); sd.appendChild(el("b", 0, dg.t)); sd.appendChild(el("div", 0, dg.s)); cd.appendChild(sd);
      dg.l.forEach(function (y) { var e = el("p"); e.style.margin = "8px 0"; e.appendChild(el("b", 0, y[0] + ". ")); e.appendChild(document.createTextNode(y[1])); cd.appendChild(e); }); cd.appendChild(el("div", "mu", dg.n));
      var gd = el("a", "btn g sm", "Carte des zones interdites"); gd.href = dg.u; gd.target = "_blank"; gd.rel = "noopener"; gd.style.marginTop = "10px"; cd.appendChild(gd); W.appendChild(cd); }
    if (B.COQUE) { var q = B.COQUE, cq = el("details", "card warn"), sq = el("summary"); cq.id = "coque"; sq.appendChild(el("b", 0, q.t)); sq.appendChild(el("div", 0, "Coque à nettoyer et déclaration à faire")); cq.appendChild(sq);
      q.p.forEach(function (y) { var e = el("p", 0, y); e.style.margin = "8px 0"; cq.appendChild(e); }); var ul = el("ul"); ul.style.paddingLeft = "18px"; q.r.forEach(function (y) { ul.appendChild(el("li", 0, y)); }); cq.appendChild(ul); cq.appendChild(el("div", "mu", q.n));
      var gq = el("a", "btn g sm", "Règles et déclaration en ligne"); gq.href = q.u; gq.target = "_blank"; gq.rel = "noopener"; gq.style.marginTop = "10px"; cq.appendChild(gq); W.appendChild(cq); }
    W.appendChild(el("h3", "sub", B.PASST)); if (B.PASSI) { var pi = el("div", "card"); pi.appendChild(el("div", 0, B.PASSI)); W.appendChild(pi); }
    B.PASS.forEach(function (x) {
      var c = el("details", "card"), s = el("summary"); s.appendChild(el("b", 0, x.n)); s.appendChild(el("span", "mu", " " + x.v)); c.appendChild(s);
      x.t.forEach(function (y) { c.appendChild(el("div", 0, y)); }); c.appendChild(el("div", "mu", B.PASSN));
      var g = el("a", "btn g sm", "Voir l'entrée sur la carte"); g.href = "https://www.google.com/maps/search/?api=1&query=" + x.la + "," + x.lo; g.target = "_blank"; g.rel = "noopener"; g.style.marginTop = "10px"; c.appendChild(g); W.appendChild(c);
    });
    L.insertBefore(W, L.firstChild);
    if (poOpen && B.VIS[poOpen]) { var pc = $("po-" + poOpen), h4 = pc && pc.querySelector("h4.pst"); if (h4) h4.parentNode.insertBefore(el("p", 0, B.VIS[poOpen]), h4.nextSibling); }
  };

  /* histoires et légendes, sous les épaves */
  var ep0 = renderEpaves; renderEpaves = function () {
    ep0(); if ($("epLeg") || !B.LEG) return; var L = el("div"); L.id = "epLeg"; L.appendChild(el("h2", 0, "Histoires et légendes"));
    B.LEG.forEach(function (x) { var c = el("div", "card"); c.appendChild(el("b", 0, x[0])); c.appendChild(el("div", 0, x[1])); c.appendChild(el("div", "mu", x[2])); L.appendChild(c); }); $("epList").parentNode.appendChild(L);
  };
  var et = document.querySelector('a.tile[href="#epaves"] .tt'); if (et) et.textContent = "Épaves et légendes";

  /* ce qui a été dessiné avant ce fichier est refait */
  try { wxAlShow(); } catch (e) {} relire(); renderAll(); wxRender();
})();
