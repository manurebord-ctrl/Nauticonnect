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

  Object.keys(B.LAUNCH || {}).forEach(function (k) { LAUNCH[k] = B.LAUNCH[k]; });

  /* zones interdites à la navigation, servies par la réserve (WMS) : posées sous les repères des vraies cartes */
  var ZC = [], ziOn = function () { return ls("nc-zi") !== "0"; };
  function ziPose(m, LF) {
    if (!B.ZI || !LF.tileLayer.wms) return;
    if (!m._ncZi) { var ziC = function (l, o) { return LF.tileLayer.wms(B.ZI.u, Object.assign({ layers: l, format: "image/png", transparent: true, version: "1.3.0", maxZoom: 18, attribution: B.ZI.a }, o)); }; /* zones et limites renforcées en rouge, bouées et panneaux par-dessus */
      m._ncZi = ziC(B.ZI.l, { className: "nc-zi", zIndex: 2 }); m._ncZb = ziC(B.ZI.b, { zIndex: 3 }); m._ncZi.on("tileerror", function () { ziMsg("Zones interdites indisponibles pour le moment : fiez-vous aux bouées et aux panneaux."); }); m._ncZi.on("load", function () { ziMsg(""); }); ZC.push(m); }
    [m._ncZi, m._ncZb].forEach(function (c) { if (ziOn()) { if (!m.hasLayer(c)) c.addTo(m); } else if (m.hasLayer(c)) m.removeLayer(c); });
  }
  var rm0 = realMap; realMap = function (svg, draw, click) { return rm0(svg, function (m, LF) { m.setMinZoom(8); if (svg.id !== "wcMap") { try { ziPose(m, LF); } catch (e) {} } if (svg.id === "poMap") { try { prPose(m, LF); } catch (e) {} } return draw(m, LF); }, click); };
  /* profondeurs (27 déc. 2026) : tuiles grises codées, fabriquées d'avance avec swissBATHY3D, coloriées ici ; éteintes au départ */
  var PC = [[1, 11, "139,84,58", "< 1 m"], [12, 21, "226,140,60", "1–2 m"], [22, 51, "250,222,120", "2–5 m"], [52, 61, "58,128,190", "5–10 m"]], prOn = function () { return ls("nc-prof") === "1"; };
  function prA(z, x, y) { var a = B.PROF.i[z]; a = a && a[x]; return !!a && a.indexOf(y) >= 0; }
  function prLit(z, x, y, ok) { /* codes de la tuile, ou null */
    if (!prA(z, x, y)) { ok(null); return; } var im = new Image();
    im.onload = function () { try { var c = document.createElement("canvas"); c.width = c.height = 256; var t = c.getContext("2d", { willReadFrequently: true }); t.drawImage(im, 0, 0); ok(t.getImageData(0, 0, 256, 256), t, c); } catch (e) { ok(null); } };
    im.onerror = function () { ok(null); }; im.src = B.PROF.u + z + "/" + x + "/" + y + ".png";
  }
  function prCouche(LF) {
    var G = LF.GridLayer.extend({ createTile: function (q, fini) {
      var d = document.createElement("canvas"); d.width = d.height = 256;
      prLit(q.z, q.x, q.y, function (I, t, c) { if (I) { var D = I.data; for (var i = 0; i < D.length; i += 4) { var v = D[i], k = null; for (var j = 0; j < PC.length; j++) if (v >= PC[j][0] && v <= PC[j][1]) k = PC[j]; if (k) { var r = k[4] || (k[4] = k[2].split(",").map(Number)); D[i] = r[0]; D[i + 1] = r[1]; D[i + 2] = r[2]; D[i + 3] = 255; } else D[i + 3] = 0; } d.getContext("2d").putImageData(I, 0, 0); } fini(null, d); });
      return d; } });
    return new G({ minNativeZoom: B.PROF.z0, maxNativeZoom: B.PROF.z1, maxZoom: 19, opacity: .8, zIndex: 1, className: "nc-prof", attribution: B.PROF.a });
  }
  function prTexte(v) { return !v ? "" : v === 1 ? "À sec aux basses eaux" : "Environ " + String(v < 52 ? (v - 2) / 10 : v < 62 ? 5 + (v - 52) / 2 : v - 52).replace(".", ",") + " m d'eau"; }
  function prPose(m, LF) {
    if (!B.PROF || m._ncPr) return; m._ncPr = prCouche(LF);
    var bt = LF.control({ position: "topleft" }), lg = LF.control({ position: "bottomleft" }), b;
    bt.onAdd = function () { b = el("button", "pr-bt", "Profondeurs"); b.type = "button"; LF.DomEvent.disableClickPropagation(b); b.onclick = function () { ls("nc-prof", prOn() ? "0" : "1"); maj(); if (prOn()) toast("Touchez l'eau pour lire la profondeur."); }; return b; };
    lg.onAdd = function () { var d = el("div", "pr-lg"); PC.forEach(function (k) { var s = el("span"), i = el("i"); i.style.background = "rgb(" + k[2] + ")"; s.appendChild(i); s.appendChild(document.createTextNode(k[3])); d.appendChild(s); }); LF.DomEvent.disableClickPropagation(d); return d; };
    function maj() {
      var on = prOn(); b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) { m._ncPr.addTo(m); lg.addTo(m); var at = m.getContainer().querySelector(".leaflet-control-attribution"); lg.getContainer().style.marginBottom = ((at ? at.offsetHeight : 0) + 6) + "px"; } else { m.removeLayer(m._ncPr); lg.remove(); m.closePopup(); }
    }
    bt.addTo(m); maj();
    m.on("click", function (e) {
      if (!prOn()) return; var z = B.PROF.z1, p = m.project(e.latlng, z), x = Math.floor(p.x / 256), y = Math.floor(p.y / 256);
      prLit(z, x, y, function (I) {
        var t = I ? prTexte(I.data[(Math.floor(p.y - y * 256) * 256 + Math.floor(p.x - x * 256)) * 4]) : ""; if (!t) return;
        var d = el("div"); d.appendChild(el("b", 0, t)); if (!/sec/.test(t)) d.appendChild(el("div", 0, "au niveau le plus bas du lac")); d.appendChild(el("div", "mu", "Aide sans garantie : le sable bouge."));
        LF.popup({ maxWidth: 220 }).setLatLng(e.latlng).setContent(d).openOn(m);
      });
    });
  }
  function ziMsg(t) { var e = $("ziMsg"); if (e) { e.textContent = t; e.hidden = !t; } }
  (function () {
    var lg = document.querySelector("#v-ports .leg"); if (!B.ZI || !lg) return;
    var c = el("details", "card"), s = el("summary"); c.id = "ziCard"; s.appendChild(el("b", 0, B.ZI.t)); c.appendChild(s);
    var lb = el("label", "sw"), i = el("input"); i.type = "checkbox"; i.checked = ziOn(); lb.appendChild(i); lb.appendChild(el("span", 0, "Afficher les zones sur les cartes")); c.appendChild(lb);
    i.onchange = function () { ls("nc-zi", i.checked ? "1" : "0"); ZC.forEach(function (m) { try { ziPose(m, window.L); } catch (e) {} }); };
    var im = el("img"); im.alt = "Légende des zones"; im.loading = "lazy"; im.style.cssText = "display:block;max-width:100%;background:#fff;border-radius:8px;padding:6px;margin:10px 0"; im.onerror = function () { im.remove(); };
    im.src = B.ZI.u + "&SERVICE=WMS&VERSION=1.3.0&REQUEST=GetLegendGraphic&LAYER=zones_lacustres,balisage_lacustre&FORMAT=image/png"; c.appendChild(im);
    c.appendChild(el("div", "mu", B.ZI.n)); var er = el("div", "err"); er.id = "ziMsg"; er.hidden = true;
    lg.parentNode.insertBefore(er, lg.nextSibling); lg.parentNode.insertBefore(c, lg.nextSibling);
    if (B.PROF) { var pc = el("details", "card"), ps = el("summary"); pc.id = "prCard"; ps.appendChild(el("b", 0, "Profondeurs : à savoir")); pc.appendChild(ps); pc.appendChild(el("div", "mu", B.PROF.n)); lg.parentNode.insertBefore(pc, c); }
  })();

  /* textes écrits pour le Léman */
  function tx(t) {
    return String(t).replace(/, surtout vers Genève/g, "").replace(/ sur le Grand-Lac/g, " sur le lac").replace(/Sur le Léman, /g, "Sur le lac, ").replace(/34 sections/g, "sections")
      .replace(/Météo Léman/g, "Météo " + NOM).replace(/, eau Alplakes \(Eawag\), niveau OFEV/g, "").replace(/Les trois parties du lac : Petit-Lac, Grand-Lac et Haut-Lac\.?/g, "").replace(/loueurs du Léman/g, "loueurs des Trois-Lacs").replace(/Webcams du Léman/g, "Webcams des Trois-Lacs").replace(/Épaves du Léman/g, "Épaves des Trois-Lacs").replace(/autour du Léman/g, "autour des trois lacs").replace(/plaisanciers du Léman/g, "plaisanciers des Trois-Lacs").replace(/Vent sur le Léman/g, "Vent sur les trois lacs").replace(/Le Léman/g, "Trois-Lacs").replace(/Tout le Léman|Ganzer Léman/g, "Tout le lac").replace(/(du|sur le|au|le|auf dem|Der) Léman/g, function (m, a) { return a + (/dem|Der/.test(a) ? " See" : " lac"); });
  }
  var ba0 = baroAlert; baroAlert = function () { var a = ba0(); if (a) a.d = tx(a.d); return a; };
  var wa0 = wxAlertsCalc; wxAlertsCalc = function () { return wa0().map(function (a) { a.t = tx(a.t); a.d = tx(a.d); return a; }); };
  renderCoord = function () {
    var e = $("heroCoord"); if (e) e.textContent = NOM + " · " + new Date().toLocaleDateString(DE_ ? "de-CH" : "fr-CH", { weekday: "long", day: "numeric", month: "long" });
  };
  var ZONES = "#v-location,#v-meteo,#v-ports,#v-restos,#v-evenements,#v-epaves,#v-webcams,#condHome,#homeWind,#lkFs,#heroStat,#waSub,.hero-s,.hero-t", encours = false;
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
  /* alertes du serveur pour cette région (fonction « meteo_lacs ») + mes alertes par port situées ici */
  WXAL = []; wxAlLoad = function () {
    if (!sb) return; var d = new Date(Date.now() - 12 * 36e5).toISOString();
    Promise.all([sb.from("alertes_meteo_lacs").select("k,titre,corps,t").eq("lac", LAC_ID).gte("t", d).order("t", { ascending: false }).limit(30),
      sb.from("alertes_meteo").select("k,titre,corps,t").gte("t", d).order("t", { ascending: false }).limit(30)]).then(function (r) {
      var vu = {}, ici = (r[1].data || []).filter(function (a) { var g = /^vp-(-?[\d.]+),(-?[\d.]+)/.exec(a.k); return g && nearLeman({ lat: +g[1], lon: +g[2] }); });
      WXAL = (r[0].data || []).concat(ici).filter(function (a) { if (vu[a.k]) return false; vu[a.k] = 1; return true; }); wxAlShow();
    }).catch(function () {});
  };
  var ls0 = lkFromSrv; lkFromSrv = function (k, t, c) { var o = ls0(k, t, c); if (/^(joran|bise)$/.test(k) || /Alerte joran|Forte bise/.test(t || "")) o.lv = 2; return o; };
  /* notifications de la région : un réglage par téléphone, à part de celles du Léman */
  (function () {
    var c = $("vdMeteo"); if (!c) return;
    c.querySelector("b").textContent = "Alertes des " + NOM + " sur votre téléphone";
    c.querySelector(".vd-top div span").textContent = "Joran, forte bise, coup de vent et chute de pression : soyez prévenu avant, même appli fermée. S'ajoute à vos alertes habituelles.";
    var ok = c.querySelector(".vd-ok"), old = c.querySelector(".vdGo"), go = old.cloneNode(true); old.parentNode.replaceChild(go, old);
    go.classList.remove("vdGo"); go.classList.add("lacGo"); go.textContent = "Recevoir les alertes des " + NOM;
    ok.textContent = "Alertes des " + NOM + " activées sur ce téléphone. ";
    var non = el("button", "btn g sm", "Désactiver"); non.type = "button"; non.style.cssText = "display:inline-block;width:auto;margin-top:8px;background:none"; ok.appendChild(el("br")); ok.appendChild(non);
    function mes() { return (myAbo && myAbo.lacs) || []; }
    function poser(L, m) { return pushSave(mySub, { lacs: L }).then(function () { toast(m); renderVd(); }, function () { toast("Enregistrement impossible, réessayez."); }); }
    go.onclick = function () {
      if (!requireProfile(null, "Pour recevoir les alertes sur votre téléphone, créez votre compte gratuit.")) return;
      if (pushOk && Notification.permission === "denied") { toast("Notifications bloquées. " + notifHelp()); return; }
      if (mySub && myAbo) poser(mes().filter(function (x) { return x !== LAC_ID; }).concat(LAC_ID), "Alertes des " + NOM + " activées sur ce téléphone !");
      else pushEnable({ lacs: [LAC_ID] });
    };
    non.onclick = function () { if (mySub && myAbo) poser(mes().filter(function (x) { return x !== LAC_ID; }), "Alertes des " + NOM + " désactivées."); };
    renderVd = function () { c.classList.toggle("on", !!(mySub && myAbo && real() && mes().indexOf(LAC_ID) >= 0)); };
    renderVd();
  })();
  bulShow = function () { var b = $("bulBtn"); if (b) b.hidden = true; };
  renderCamHome = function () { ["camHome", "camPause"].forEach(function (i) { if ($(i)) $(i).hidden = true; }); };
  ["webcams", "restos", "partenaires", "meteo_obs"].forEach(function (k) { Q[k] = function () { return null; }; });
  CAMS = []; RU = []; PA = []; MO = [];
  renderWebcams = function () { ["wcMap", "wcSel", "wcNote"].forEach(function (i) { if ($(i)) $(i).style.display = "none"; }); var L = $("wcList"); L.textContent = ""; L.appendChild(el("p", "mu vide", "Pas encore de webcam pour les Trois-Lacs : nous demandons d'abord l'accord de chaque propriétaire.")); };
  wcFromHash = function () {};
  renderMeteoFeed = function () { var F = $("mFeed"); if (F) F.textContent = ""; };
  var st = el("style"); st.textContent = ".lo-prev{display:none!important}"; document.head.appendChild(st); /* la liste d'attente des loueurs est celle du Léman */
  function cache(sel) { Array.prototype.forEach.call(document.querySelectorAll(sel), function (e) { e.style.setProperty("display", "none", "important"); }); }
  cache('a.tile[href="#webcams"],[data-wo="eau"],[data-wo="photos"],#vdHome,#reChips,#vidList');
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

  /* message épinglé du salon : celui du Léman parle du Léman */
  var pb0 = pinBlock; pinBlock = function () {
    var w = welText; welText = function () { return L2("Bienvenue dans le salon des Trois-Lacs : Neuchâtel, Bienne et Morat.\n\nIci, on parle de ces trois lacs. Le Léman a son propre salon : la ligne juste en dessous des onglets vous y mène. Vos messages privés et vos amis sont les mêmes partout.\n\nC'est une version test : une erreur, un port manquant ? Écrivez-le ici.",
      "Willkommen im Salon der Drei Seen: Neuenburger-, Bieler- und Murtensee.\n\nHier geht es um diese drei Seen. Der Léman hat seinen eigenen Salon: Die Zeile direkt unter den Reitern führt dorthin. Private Nachrichten und Freunde sind überall dieselben.\n\nDies ist eine Testversion: Ein Fehler, ein fehlender Hafen? Schreiben Sie es hier."); };
    try { return pb0(); } finally { welText = w; }
  };

  /* mention « version test » sur l'accueil : ce qui manque est dit clairement */
  (function () {
    var a = document.querySelector(".sosbar2"); if (!a) return;
    var c = el("details", "card"), s = el("summary"); c.id = "vtest"; c.style.marginTop = "12px";
    s.appendChild(el("b", 0, L2(NOM + " : version test", NOM + ": Testversion"))); s.appendChild(el("div", "mu", L2("À vérifier sur place. Voir ce qui manque\u00a0›", "Angaben vor Ort prüfen. Was noch fehlt ›"))); c.appendChild(s);
    c.appendChild(el("p", 0, L2("Fiez-vous toujours aux bouées, aux panneaux et aux règles sur place. Il manque encore :", "Massgebend sind immer die Bojen, die Tafeln und die Regeln vor Ort. Es fehlen noch:")));
    var u = el("ul"); u.style.paddingLeft = "18px";
    [["les zones interdites bernoises, autour de l'île Saint-Pierre", "die Berner Sperrzonen rund um die St. Petersinsel"], ["la hauteur des ponts sur la Broye et la Thielle", "die Höhe der Brücken über Broye und Zihl"], ["la grue et la rampe de plusieurs ports", "Kran und Rampe mehrerer Häfen"],
      ["les webcams, la température de l'eau et le niveau des lacs", "die Webcams, die Wassertemperatur und der Seespiegel"], ["l'alerte SOS de l'appli : ici, appelez le 117", "der SOS-Alarm der App: hier die 117 anrufen"]].forEach(function (y) { u.appendChild(el("li", 0, L2(y[0], y[1]))); }); c.appendChild(u);
    c.appendChild(el("p", "mu", L2("Une erreur ? Écrivez-le dans le salon des Trois-Lacs.", "Ein Fehler? Schreiben Sie es im Salon der Drei Seen.")));
    a.parentNode.insertBefore(c, a.nextSibling);
  })();

  /* histoires et légendes, sous les épaves */
  var ep0 = renderEpaves; renderEpaves = function () {
    ep0(); if ($("epLeg") || !B.LEG) return; var L = el("div"); L.id = "epLeg"; L.appendChild(el("h2", 0, "Histoires et légendes"));
    B.LEG.forEach(function (x) { var c = el("div", "card"); c.appendChild(el("b", 0, x[0])); c.appendChild(el("div", 0, x[1])); c.appendChild(el("div", "mu", x[2])); L.appendChild(c); }); $("epList").parentNode.appendChild(L);
  };
  var et = document.querySelector('a.tile[href="#epaves"] .tt'); if (et) et.textContent = "Épaves et légendes";

  /* ce qui a été dessiné avant ce fichier est refait */
  try { wxAlShow(); wxAlLoad(); } catch (e) {} relire(); renderAll(); wxRender();
})();
