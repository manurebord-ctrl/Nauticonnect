/* Nauticonnect – Mon bateau (28 déc. 2026)
   Fiche du bateau, papiers, factures d'entretien, matériel et échéances. Strictement privé : chaque membre ne lit que ses lignes et ses fichiers (coffre « bateau »).
   Fermé tant que le réglage « bateau » n'est pas à 1 : personne ne le voit, admin compris.
   Liens : #bateau (page), #bateau=choisir, #bateau=facture, #bateau=facture-ID, #bateau=materiel */
var BT = null, btUid = null, btBusy = null, btVu = "", btF = null, btCh = null, btBord = "4", BTI = "bateau/";
function btOn() { return real() && REG.bateau === "1"; } /* 29 déc. 2026 : mis de côté jusqu'à l'été, caché aussi pour l'admin. Pour le ressortir : réglage « bateau » à 1 et tâche nc-bateau-rappel à réactiver */
function btSub() { var h = location.hash.slice(1); return h.indexOf("bateau=") === 0 ? h.slice(7) : ""; }
function btCss() { if ($("btCss")) return; var l = el("link"); l.id = "btCss"; l.rel = "stylesheet"; l.href = "bateau.css?v=3"; document.head.appendChild(l); }
function btGarde() { if (uid && BT) ls("nc-bt-" + uid, JSON.stringify(BT)); }
function btLoad() {
  if (!sb || !btOn()) return Promise.resolve(); if (btBusy) return btBusy;
  var u = uid;
  btBusy = Promise.all([sb.from("bateau_fiche").select("*").eq("uid", u).maybeSingle(), sb.from("bateau_docs").select("*").eq("uid", u).order("jour", { ascending: false }).order("id", { ascending: false }), sb.from("bateau_dates").select("*").eq("uid", u).order("echeance")])
    .then(function (r) { btBusy = null; if (u !== uid) return; if (r[0].error || r[1].error || r[2].error) throw 0; BT = { f: r[0].data, d: r[1].data || [], e: r[2].data || [] }; btGarde(); btDraw(); })
    .catch(function () { btBusy = null; if (u !== uid) return; if (!BT) BT = { f: null, d: [], e: [], err: true }; btDraw(); });
  return btBusy;
}
function btSync() {
  if (btUid !== uid) { btUid = uid; BT = null; btVu = ""; btCh = null; btF = null; if (uid) try { BT = JSON.parse(ls("nc-bt-" + uid) || "null"); } catch (e) {} }
  if (!btOn()) { var b = $("btPf"); if (b) b.hidden = true; if (cur() === "bateau" && btVu !== "non") { btVu = "non"; btRender(); } return; }
  btCss(); var k = cur() + "|" + uid;
  if ((cur() === "profil" || cur() === "bateau") && k !== btVu) { btVu = k; btDraw(); btLoad(); }
}
function btDraw() { btPf(); if (cur() === "bateau" && !(btSub().indexOf("facture") === 0 && $("btFa")) && !(btSub() === "choisir" && $("btCh"))) btRender(); }

/* ---- petites aides ---- */
function btBack(B, h, t) { clBack(B, h, t); var d = B.lastChild, f = $("mnFloat"), b = btB("mnb", null, function () { mnShow(true); }); b.setAttribute("aria-label", "Menu"); if (f) b.innerHTML = f.innerHTML; d.insertBefore(b, d.firstChild); }
function btO(n, w) { var s = el("span", "bt-o"); s.style.setProperty("--o", "url(" + new URL(BTI + "o-" + n + ".png", location.href.split("#")[0]).href + ")"); if (w) { s.style.width = s.style.height = w + "px"; } return s; }
function btB(c, t, f) { var b = el("button", c, t); b.type = "button"; b.onclick = f; return b; }
function btAuj() { var d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function btD(s) { var a = String(s).split("-"); return new Date(+a[0], a[1] - 1, +a[2]); }
function btIso(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
function btPlus(d, ans) { var x = new Date(d.getFullYear() + ans, d.getMonth(), d.getDate()); return x; }
function btJ(s) { return Math.round((btD(s) - btAuj()) / 864e5); }
function btChf(n) { var p = (+n).toFixed(2).split("."); return p[0].replace(/\B(?=(\d{3})+$)/g, "'") + "." + p[1]; }
function btDans(j) { /* [nombre, unité] */
  if (j < 0) return ["!", "En retard"]; if (j === 0) return ["0", "Aujourd'hui"]; if (j < 14) return [j, j > 1 ? "jours" : "jour"];
  if (j < 63) return [Math.floor(j / 7), "semaines"]; if (j < 700) return [Math.floor(j / 30.4), "mois"]; return [Math.floor(j / 365.25), "ans"];
}
function btDansT(j) { if (j < 0) return "en retard"; if (j === 0) return "aujourd'hui"; var d = btDans(j); return "dans " + d[0] + " " + d[1]; }
function btImg(t) { t = norm(t); return /extincteur/.test(t) ? "extincteur" : /gilet/.test(t) ? "gilet" : /pharmacie|secours/.test(t) ? "pharmacie" : /bouee/.test(t) ? "bouee" : /pavillon|fusee/.test(t) ? "pav" : /moteur|vidange|service|helice|filtre|bougie/.test(t) ? "helice" : /assurance|expertise|permis|carte|impot|taxe|place/.test(t) ? "papier" : /corde|amarre/.test(t) ? "corde" : /pompe/.test(t) ? "pompe" : "ancre"; }
function btErr(e) { return /limite/.test((e && e.message) || "") ? "Vous avez atteint la limite de documents." : navigator.onLine === false ? "Pas de réseau. Réessayez une fois connecté." : "Enregistrement impossible. Réessayez."; }

/* ---- la gravure : décor, bateau qui tangue, nom peint sur la coque ---- */
var BTG = { moteur: [40, 172, 166, 221], voile: [31, 118, 175, 221], rames: [36, 144, 180, 229] };
function btHero(f) {
  var H = el("div", "bt-hero"), Q = el("div", "bt-sc"), E = el("div", "bt-ech"), T = el("div", "bt-tangue"), im = el("img"), g = BTG[f.genre] || BTG.moteur, nom = f.nom || "Votre bateau";
  im.src = BTI + (BTG[f.genre] ? f.genre : "moteur") + ".png"; im.alt = ""; T.appendChild(im);
  var n = el("div", "bt-nom", nom); n.style.top = (g[2] / 3.1) + "%"; n.style.fontSize = (Math.max(9, Math.min(g[0], g[1] / (nom.length * .56))) / 3.9).toFixed(2) + "cqw"; T.appendChild(n);
  if (f.immat) { var i = el("div", "bt-imm", f.immat); i.style.top = (g[3] / 3.1) + "%"; T.appendChild(i); }
  E.appendChild(T); Q.appendChild(E); H.appendChild(Q); return H;
}

/* ---- bouton du profil ---- */
function btCoque() { var p = me(); if (!p) return false; var t = [p.type].concat(p.autres || []).filter(Boolean); return !!p.bateau || !t.length || !t.every(function (x) { return NOHULL.indexOf(x) >= 0; }); }
function btPf() {
  var b = $("btPf"), c = document.querySelector("#v-profil .pfid"); if (!b) { b = el("a", "bt-pf"); b.id = "btPf"; } if (c.nextSibling !== b) c.parentNode.insertBefore(b, c.nextSibling); /* juste sous la photo */
  b.hidden = !btOn() || !me() || !(BT && BT.f || btCoque()); if (b.hidden) return;
  var f = BT && BT.f, p = me(); b.href = f ? "#bateau" : "#bateau=choisir"; b.textContent = "";
  /* une seule ligne claire, comme les autres cartes du profil (28 déc. 2026, allégé) */
  var g = el("span", "g"), v = el("span", "v"), n = f && BT.e[0], j = n ? btJ(n.echeance) : 99; g.appendChild(el("b", 0, "Mon bateau"));
  g.appendChild(n && j <= 30 ? el("span", "d", n.titre + " " + btDansT(j)) : el("span", 0, f ? "Papiers, entretien, rappels" : "Ajouter mon bateau")); b.appendChild(g);
  v.appendChild(btHero(f ? { genre: f.genre, nom: f.nom } : { genre: btGenre(p), nom: p.bateau })); b.appendChild(v);
}
function btGenre(p) { var t = [p && p.type].concat((p && p.autres) || []); return t.indexOf("Bateau à moteur") >= 0 ? "moteur" : t.some(function (x) { return /^Voil/.test(x || ""); }) ? "voile" : t.indexOf("Aviron") >= 0 ? "rames" : "moteur"; }

/* ---- pages ---- */
function btRender() {
  var B = $("btMain"); if (!B) return; B.textContent = ""; btCss(); var s = btSub();
  if (!btOn()) { btBack(B, "#", "Accueil"); B.appendChild(el("h1", "ph1", "Mon bateau")); B.appendChild(el("p", "lead", "Cette rubrique arrive bientôt.")); return; }
  if (!BT) { btBack(B, "#profil", "Mon profil"); B.appendChild(el("p", "lead", "Chargement…")); return; }
  if (BT.err && !BT.f) { btBack(B, "#profil", "Mon profil"); B.appendChild(el("p", "lead", "Impossible de charger votre bateau. Vérifiez le réseau.")); B.appendChild(btB("btn", "Réessayer", function () { BT = null; btRender(); btLoad(); })); return; }
  if (!BT.f || s === "choisir") return btChoix(B);
  if (s.indexOf("facture") === 0) return btFacture(B, +s.split("-")[1] || 0);
  if (s === "materiel") return btMat(B);
  btPage(B);
}
function btChoix(B) {
  var p = me() || {}, f = BT.f, c = btCh = btCh || (f ? { genre: f.genre, grand: f.grand, nom: f.nom, immat: f.immat } : { genre: btGenre(p), grand: true, nom: p.bateau || "", immat: p.immat || "" });
  btBack(B, f ? "#bateau" : "#profil", f ? (f.nom || "Mon bateau") : "Mon profil");
  var P1 = el("div", "bt-plein"); P1.id = "btCh"; B.appendChild(P1);
  B.appendChild(el("h1", "bt-h", "À quoi ressemble votre bateau ?")); B.lastChild.style.cssText = "font-size:22px;margin-top:16px";
  var G = el("div", "bt-3"), Q = el("div"), R = el("div", "bt-d"); B.appendChild(G); B.appendChild(Q); B.appendChild(R);
  function hero() { P1.textContent = ""; P1.appendChild(btHero(c)); P1.appendChild(el("div", "bt-corde")); }
  function choix() {
    G.textContent = ""; [["moteur", "Moteur"], ["voile", "Voile"], ["rames", "Rames"]].forEach(function (x) {
      var b = btB(c.genre === x[0] ? "on" : "", null, function () { c.genre = x[0]; hero(); choix(); }), s = el("span"), i = el("img"); i.src = BTI + x[0] + ".png"; i.alt = ""; b.setAttribute("aria-pressed", c.genre === x[0]); s.appendChild(i); b.appendChild(s); b.appendChild(document.createTextNode(x[1])); G.appendChild(b); });
    Q.textContent = ""; if (c.genre === "rames") return;
    var v = c.genre === "voile"; Q.appendChild(el("div", "bt-g", v ? "Surface de voile" : "Puissance du moteur")); Q.lastChild.style.marginTop = "20px";
    var D = el("div", "bt-2"); [[false, v ? "Jusqu'à 15 m²" : "Jusqu'à 30 kW"], [true, v ? "Plus de 15 m²" : "Plus de 30 kW"]].forEach(function (x) { var b = btB(c.grand === x[0] ? "on" : "", x[1], function () { c.grand = x[0]; choix(); }); b.setAttribute("aria-pressed", c.grand === x[0]); D.appendChild(b); }); Q.appendChild(D);
    if (!v) Q.appendChild(el("p", "bt-pt", "30 kW, c'est environ 40 chevaux."));
  }
  hero(); choix();
  var n = btChamp(R, "Nom du bateau", c.nom, 30), i = btChamp(R, "Immatriculation", c.immat, 16);
  n.oninput = function () { c.nom = n.value.trim(); hero(); }; i.oninput = function () { c.immat = i.value.trim().toUpperCase(); hero(); };
  var go = btB("bt-gros", f ? "Enregistrer" : "Mettre à l'eau", function () {
    go.disabled = true; sb.from("bateau_fiche").upsert({ uid: uid, nom: c.nom, immat: c.immat, genre: c.genre, grand: c.grand, maj: nowIso() }).select().single().then(function (r) {
      if (r.error) throw r.error; BT.f = r.data; btGarde(); btCh = null; location.hash = "bateau";
    }).catch(function (e) { go.disabled = false; toast(btErr(e)); });
  }); go.style.marginTop = "26px"; B.appendChild(go);
  B.appendChild(el("p", "bt-pt", "Cette page est privée. Votre profil public ne change pas."));
}
function btChamp(P0, t, v, m, ty) { var l = el("label", "bt-c", t), i = el("input"); i.type = ty || "text"; i.value = v == null ? "" : v; if (m) i.maxLength = m; i.autocomplete = "off"; l.appendChild(i); P0.appendChild(l); return i; }
function btTitre(B, t, r) { var s = el("div", "bt-sec"), d = el("div", "bt-t"); d.appendChild(el("h2", "bt-h", t)); if (r) d.appendChild(r); s.appendChild(d); B.appendChild(s); return s; }
var BTP = [["Carte grise", "Permis de navigation", "gris", "ancre"], ["Permis bateau", "Recto et verso", "ivo", "rame"], ["Assurance", "Attestation", "", "bouee"]];
function btPage(B) {
  var f = BT.f; btBack(B, "#profil", "Mon profil");
  var P1 = el("div", "bt-plein"); P1.appendChild(btHero(f)); P1.appendChild(el("div", "bt-corde")); B.appendChild(P1);
  var E = BT.e;
  if (E.length) {
    var n = E[0], j = btJ(n.echeance), d = btDans(j), b = btB("bt-next", null, function () { btDate(n); }), s = el("span"); b.appendChild(el("b", 0, d[0])); s.appendChild(el("i", 0, d[1])); s.appendChild(el("em", 0, n.titre)); b.appendChild(s); b.appendChild(btO(btImg(n.titre))); B.appendChild(b);
    if (E.length > 1) { var F = el("div", "bt-fil"); E.slice(1, 4).forEach(function (x) { F.appendChild(btLiD(x)); }); B.appendChild(F); }
  } else {
    var v = btB("bt-next", null, function () { btDate(null); }), vs = el("span"); vs.appendChild(el("i", 0, "Rien à surveiller")); vs.appendChild(el("em", 0, "Ajoutez une date : extincteur, service, expertise…")); v.appendChild(vs); v.insertBefore(el("span"), vs); v.firstChild.style.display = "none"; v.appendChild(btO("extincteur")); B.appendChild(v);
  }
  var m = btB("bt-lien", "Matériel et dates", function () { location.hash = "bateau=materiel"; }); m.style.cssText = "display:block;margin-top:8px"; B.appendChild(m);
  var g = btB("bt-gros", null, function () { btF = null; location.hash = "bateau=facture"; }); g.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/></svg>'; g.appendChild(document.createTextNode("Photographier une facture")); g.style.marginTop = "12px"; B.appendChild(g);
  /* papiers */
  var S = btTitre(B, "Papiers", btB("bt-lien", "Ajouter", function () { btPapier(""); })), G = el("div", "bt-pap"), T = {}, L = BTP.slice();
  BT.d.filter(function (x) { return x.sorte === "papier"; }).forEach(function (x) { (T[x.titre] = T[x.titre] || []).push(x); });
  Object.keys(T).forEach(function (t) { if (!L.some(function (x) { return x[0] === t; })) L.push([t, "", "", "ancre"]); });
  L.forEach(function (x) {
    var k = T[x[0]], q = btB("bt-f" + (k ? (x[2] ? " " + x[2] : "") : " bt-vd"), null, function () { btPapier(x[0]); }), tx = el("span"); tx.appendChild(el("b", 0, x[0])); tx.appendChild(el("small", 0, k ? k.length + (k.length > 1 ? " pages" : " page") : "À ajouter")); q.appendChild(tx); q.appendChild(btO(x[3])); G.appendChild(q);
  });
  S.appendChild(G); S.appendChild(el("p", "bt-pt", "Copies pratiques, visibles par vous seul. Gardez vos originaux à bord."));
  /* entretien, année par année */
  var A = {}, K = []; BT.d.filter(function (x) { return x.sorte === "facture"; }).forEach(function (x) { var a = String(x.jour || x.t).slice(0, 4); if (!A[a]) { A[a] = []; K.push(a); } A[a].push(x); });
  K.sort().reverse();
  if (!K.length) { S = btTitre(B, "Entretien"); S.appendChild(el("p", "bt-pt", "Photographiez votre première facture : elle se range ici, avec la date et le montant.")); }
  K.forEach(function (a, i) {
    var tot = A[a].reduce(function (s, x) { return s + (+x.montant || 0); }, 0), Z = btTitre(B, "Entretien " + a, el("span", "bt-an", "CHF " + btChf(tot).replace(/\.00$/, "")));
    var W = el("div"); A[a].forEach(function (x) { var l = btB("bt-l", null, function () { btVoir(x); }); l.appendChild(el("span", 0, x.jour ? btD(x.jour).toLocaleDateString("fr-CH", { day: "numeric", month: "short" }) : "")); l.appendChild(el("b", 0, x.titre)); l.appendChild(el("span", 0, x.montant == null ? "" : btChf(x.montant))); W.appendChild(l); });
    if (i > 0) { W.hidden = true; var o = btB("bt-lien", "Voir les " + A[a].length + " lignes", function () { W.hidden = !W.hidden; o.textContent = W.hidden ? "Voir les " + A[a].length + " lignes" : "Replier"; }); if (A[a].length === 1) o.textContent = "Voir la ligne"; Z.appendChild(o); }
    Z.appendChild(W);
  });
  if (K.length) { var pd = btB("bt-lien", "Dossier PDF pour la vente", function () { btPdf(pd); }); B.appendChild(pd); }
  var mo = btB("bt-lien", "Modifier le bateau", function () { btCh = null; location.hash = "bateau=choisir"; }); mo.style.cssText = "display:block;margin-top:14px"; B.appendChild(mo);
}
function btLiD(x) { var j = btJ(x.echeance), b = btB("", null, function () { btDate(x); }), s = el("span"), md = el("span", "bt-med"); md.appendChild(btO(btImg(x.titre))); b.appendChild(md); s.appendChild(el("b", 0, x.titre)); if (x.note) s.appendChild(el("small", 0, x.note)); b.appendChild(s); b.appendChild(el("i", j <= 30 ? "bt-tag" : 0, j <= 30 ? btDansT(j) : btD(x.echeance).toLocaleDateString("fr-CH", { month: "short", year: "numeric" }))); if (j <= 30) b.lastChild.style.font = "inherit"; return b; }

/* ---- matériel : canton de Vaud, fiche 1801 (équipement minimum), lue le 28 déc. 2026.
   0 moteur > 30 kW, 1 moteur ≤ 30 kW, 2 voile > 15 m², 3 voile ≤ 15 m², 4 rames au large, 5 rames à moins de 300 m */
var BTM = [["gilet", "Un gilet chacun", "ou bouée, 75 N min.", "01234"], ["enfant", "Gilets enfants", "à leur taille, avec col", "01234"], ["bouee", "Bouée à lancer", "avec 10 m de corde", "02"], ["corne", "Klaxon ou corne", "", "012"], ["sifflet", "Corne ou sifflet", "", "345"], ["pav", "Pavillon rouge", "60 x 60 cm min.", "0123"], ["ancre", "Ancre", "et 20 m de corde min.", "012"], ["corde", "Cordages", "solides", "012345"], ["gaffe", "Gaffe", "ou avec la pagaie", "0123"], ["rame", "Rame ou pagaie", "si le bateau avance ou se dirige ainsi", "02"], ["rame", "Rame ou pagaie", "", "13"], ["seau", "Seau", "sauf cockpit auto-videur sans cabine", "02"], ["ecope", "Écope ou seau", "sauf cockpit auto-videur sans cabine", "1345"], ["pompe", "Pompe", "d'épuisement", "0"]];
function btMat(B) {
  var f = BT.f; btBack(B, "#bateau", f.nom || "Mon bateau");
  var P1 = el("div", "bt-plein"), H = el("div", "bt-tete"), h = el("h1"), c = el("div"); H.appendChild(h); H.appendChild(c); P1.appendChild(H); P1.appendChild(el("div", "bt-corde")); B.appendChild(P1);
  if (f.genre === "rames") { var l = el("label", "bt-c", "Où allez-vous ?"), s = el("select"); [["4", "Au large, à plus de 300 m du bord"], ["5", "À moins de 300 m du bord"]].forEach(function (x) { var o = el("option", 0, x[1]); o.value = x[0]; s.appendChild(o); }); s.value = btBord; s.onchange = function () { btBord = s.value; draw(); }; l.appendChild(s); B.appendChild(l); }
  var G = el("div", "bt-hub"); B.appendChild(G); var tmr = null;
  function draw() {
    var k = f.genre === "rames" ? btBord : f.genre === "voile" ? (f.grand ? "2" : "3") : f.grand ? "0" : "1", L = BTM.filter(function (x) { return x[3].indexOf(k) >= 0; }), nb = 0; G.textContent = "";
    L.forEach(function (x) { var on = f.abord.indexOf(x[0]) >= 0; if (on) nb++;
      var b = btB(on ? "on" : "", null, function () { var i = f.abord.indexOf(x[0]); if (i >= 0) f.abord.splice(i, 1); else f.abord.push(x[0]); btGarde(); draw(); clearTimeout(tmr); tmr = setTimeout(function () { sb.from("bateau_fiche").update({ abord: f.abord, maj: nowIso() }).eq("uid", uid).then(function (r) { if (r.error) toast(btErr(r.error)); }, function (e) { toast(btErr(e)); }); }, 500); });
      b.setAttribute("aria-pressed", on); var o = el("span"), t = el("span", 0, x[1]); o.appendChild(btO(x[0])); b.appendChild(o); if (x[2]) t.appendChild(el("small", 0, x[2])); b.appendChild(t); G.appendChild(b); });
    h.textContent = nb === L.length ? "Paré à larguer\u00a0!" : "Paré à larguer\u00a0?"; c.textContent = ""; c.appendChild(el("b", 0, nb)); c.appendChild(el("i", 0, " / " + L.length)); c.appendChild(el("div", 0, "à bord"));
  }
  draw();
  var S = btTitre(B, "Dates à surveiller", btB("bt-lien", "Ajouter", function () { btDate(null); }));
  if (!BT.e.length) S.appendChild(el("p", "bt-pt", "Extincteur, gilets gonflables, pharmacie, service moteur : notez la date une fois, elle s'affiche ici et dans votre profil."));
  else { var F = el("div", "bt-fil"); BT.e.forEach(function (x) { F.appendChild(btLiD(x)); }); S.appendChild(F); }
  var RG = el("details", "bt-reg"); RG.appendChild(el("summary", 0, "Ce que dit le règlement"));
  RG.appendChild(el("p", "bt-pt", "Corde ou chaîne d'ancre : environ trois fois la longueur du bateau, 20 m au moins. Extincteur de 2 kg au moins avec un moteur in-bord, ou un hors-bord de plus de 25 kW, à faire réviser au minimum tous les trois ans. Un deuxième, ou une couverture antifeu, s'il y a du gaz, une cuisine ou un chauffage."));
  RG.appendChild(el("p", "bt-pt", "Source : canton de Vaud, fiche 1801. Bateau basé en France : autre liste. Le règlement officiel fait foi."));
  B.appendChild(RG);
}

/* ---- échéance ---- */
function btDate(x) {
  var md = modal(x ? "Modifier la date" : "Nouvelle date", null, true), M = md.bx; M.classList.add("bt-md");
  var t = btChamp(M, "Quoi ?", x ? x.titre : "", 60), S = null;
  if (!x) { S = el("div", "bt-sug"); ["Extincteur", "Service moteur", "Expertise", "Gilets gonflables", "Pharmacie de bord", "Assurance"].forEach(function (n) { S.appendChild(btB("", n, function () { t.value = n; })); }); M.appendChild(S); }
  var d = btChamp(M, "Échéance", x ? x.echeance : "", 0, "date"), n = btChamp(M, "Note (facultatif)", x ? x.note : "", 120);
  if (x) { var R = el("div", "bt-sug"); [["Fait : dans 1 an", 1], ["dans 2 ans", 2], ["dans 3 ans", 3]].forEach(function (a) { R.appendChild(btB("", a[0], function () { d.value = btIso(btPlus(btAuj(), a[1])); })); }); M.insertBefore(R, n.parentNode); }
  var go = btB("bt-gros", "Enregistrer", function () {
    if (!t.value.trim() || !d.value) { toast("Indiquez quoi et quand."); return; } go.disabled = true;
    var o = { titre: t.value.trim(), note: n.value.trim(), echeance: d.value };
    (x ? sb.from("bateau_dates").update(o).eq("id", x.id) : sb.from("bateau_dates").insert(o)).then(function (r) { if (r.error) throw r.error; md.close(); toast("Date enregistrée"); btVu = ""; setTimeout(btSync, 60); }).catch(function (e) { go.disabled = false; toast(btErr(e)); });
  }); M.appendChild(go);
  if (x) M.appendChild(btSuppr("Supprimer cette date", function () { return sb.from("bateau_dates").delete().eq("id", x.id).then(function (r) { if (r.error) throw r.error; md.close(); btVu = ""; setTimeout(btSync, 60); }); }));
}
function btSuppr(t, f) { var ok = false, b = btB("bt-lien bt-rouge", t, function () { if (!ok) { ok = true; b.textContent = "Confirmer la suppression"; return; } b.disabled = true; f().then(function () { toast("Supprimé"); }).catch(function (e) { b.disabled = false; toast(btErr(e)); }); }); return b; }

/* ---- fichiers : coffre privé, et une copie sur ce téléphone pour les lire sans réseau ---- */
function btCle(p) { return "./coffre/" + p; }
function btCopie(p, bl) { if (!("caches" in window)) return Promise.resolve(); return caches.open("nc-bateau").then(function (c) { return c.put(btCle(p), new Response(bl, { headers: { "Content-Type": bl.type || "application/octet-stream" } })); }).catch(function () {}); }
function btLire(p) {
  return ("caches" in window ? caches.open("nc-bateau").then(function (c) { return c.match(btCle(p)); }).then(function (r) { return r && r.blob(); }).catch(function () {}) : Promise.resolve()).then(function (b) {
    if (b) return b; return sb.storage.from("bateau").download(p).then(function (r) { if (r.error) throw r.error; btCopie(p, r.data); return r.data; });
  });
}
function btEnvoi(file) {
  var pdf = file.type === "application/pdf";
  return (pdf ? (file.size > 10485760 ? Promise.reject(new Error("gros")) : Promise.resolve(file)) : shrink(file, 2000)).then(function (bl) {
    if (!bl) throw new Error("image"); var a = new Uint8Array(8); crypto.getRandomValues(a); var p = uid + "/" + Date.now() + "-" + Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join("") + (pdf ? ".pdf" : ".jpg");
    return sb.storage.from("bateau").upload(p, bl, { contentType: pdf ? "application/pdf" : "image/jpeg" }).then(function (r) { if (r.error) throw r.error; return btCopie(p, bl).then(function () { return p; }); });
  });
}
function btJeter(p) { if (!p) return Promise.resolve(); if ("caches" in window) caches.open("nc-bateau").then(function (c) { c.delete(btCle(p)); }).catch(function () {}); return sb.storage.from("bateau").remove([p]); }
function btEffacer(x) { return sb.from("bateau_docs").delete().eq("id", x.id).then(function (r) { if (r.error) throw r.error; BT.d = BT.d.filter(function (y) { return y.id !== x.id; }); btGarde(); return btJeter(x.fichier); }); }
function btApercu(P0, x) {
  if (!x.fichier) return;
  if (/\.pdf$/.test(x.fichier)) { var a = el("a", "btn g", "Ouvrir le PDF"); a.target = "_blank"; a.rel = "noopener"; P0.appendChild(a); sb.storage.from("bateau").createSignedUrl(x.fichier, 600).then(function (r) { if (r.data) a.href = r.data.signedUrl; else btLire(x.fichier).then(function (b) { a.href = URL.createObjectURL(b); }); }).catch(function () { btLire(x.fichier).then(function (b) { a.href = URL.createObjectURL(b); }).catch(function () {}); }); return; }
  var i = el("img"); i.alt = x.titre; P0.appendChild(i); btLire(x.fichier).then(function (b) { i.src = URL.createObjectURL(b); i.onclick = function () { viewPhoto(i.src); }; }).catch(function () { i.replaceWith(el("p", "bt-pt", "Image indisponible sans réseau.")); });
}
function btChoisir(cam, cb) { var l = el("label", "bt-gros" + (cam ? "" : " g"), cam ? "Prendre en photo" : "Galerie ou PDF"), i = el("input"); i.type = "file"; i.accept = cam ? "image/*" : "image/jpeg,image/png,image/webp,application/pdf"; if (cam) i.capture = "environment"; i.hidden = true; i.onchange = function () { var f = i.files && i.files[0]; i.value = ""; if (f) cb(f); }; l.appendChild(i); return l; }

/* ---- papier : une ou plusieurs pages sous le même titre ---- */
function btPapier(t) {
  var md = modal(t || "Ajouter un papier", null, true), M = md.bx, ti = null; M.classList.add("bt-md");
  if (!t) ti = btChamp(M, "Nom du papier", "", 40);
  var W = el("div", "bt-pages"); M.appendChild(W);
  function draw() { W.textContent = ""; BT.d.filter(function (x) { return x.sorte === "papier" && x.titre === t; }).sort(function (a, b) { return a.id - b.id; }).forEach(function (x) { var d = el("div"); btApercu(d, x); d.appendChild(btSuppr("Supprimer cette page", function () { return btEffacer(x).then(function () { draw(); btRender(); }); })); W.appendChild(d); }); }
  if (t) draw();
  var C = el("div", "bt-cho"), st = el("div", "bt-g"); st.style.minHeight = "20px";
  function pris(f) {
    var n = t || ti.value.trim(); if (!n) { toast("Donnez d'abord un nom à ce papier."); ti.focus(); return; }
    st.textContent = "Envoi dans votre coffre…"; C.style.opacity = .5; C.style.pointerEvents = "none"; var p0 = null;
    btEnvoi(f).then(function (p) { p0 = p; return sb.from("bateau_docs").insert({ sorte: "papier", titre: n, fichier: p }).select().single(); }).then(function (r) { if (r.error) throw r.error; p0 = null; BT.d.push(r.data); btGarde(); t = n; if (ti) ti.parentNode.hidden = true; draw(); btRender(); st.textContent = "Rangé."; })
      .catch(function (e) { if (p0) btJeter(p0); st.textContent = (e && e.message) === "gros" ? "Ce PDF dépasse 10 Mo." : btErr(e); }).then(function () { C.style.opacity = ""; C.style.pointerEvents = ""; });
  }
  var c1 = btChoisir(true, pris), c2 = btChoisir(false, pris); c2.className = "bt-gros b"; C.appendChild(c1); C.appendChild(c2); M.appendChild(C); M.appendChild(st);
}

/* ---- facture ---- */
function btFacture(B, id) {
  var x = id ? BT.d.filter(function (y) { return y.id === id; })[0] : null, f = null; btBack(B, "#bateau", BT.f.nom || "Mon bateau");
  var P1 = el("div", "bt-plein"), V = el("div", "bt-vis"), C = el("div", "bt-cad"); P1.id = "btFa"; for (var k = 0; k < 4; k++) C.appendChild(el("i")); var Z = el("div"); Z.style.cssText = "width:100%;display:flex;flex-direction:column;align-items:center"; C.appendChild(Z); V.appendChild(C); P1.appendChild(V); P1.appendChild(el("div", "bt-corde")); B.appendChild(P1);
  function vide() { f = null; Z.textContent = ""; var c = el("div", "bt-cho"); c.appendChild(btChoisir(true, pris)); c.appendChild(btChoisir(false, pris)); Z.appendChild(c); re.hidden = true; }
  function pris(n) { f = n; Z.textContent = ""; if (n.type === "application/pdf") { var p = el("div", "bt-pdf"); p.appendChild(el("b", 0, "PDF")); p.appendChild(document.createTextNode(n.name || "")); Z.appendChild(p); } else { var i = el("img"); i.alt = "Votre facture"; i.src = URL.createObjectURL(n); Z.appendChild(i); } re.hidden = false; }
  var re = btB("bt-lien", "Changer la photo", vide); B.appendChild(re);
  if (x && x.fichier) { btApercu(Z, x); if (Z.firstChild && Z.firstChild.tagName === "A") Z.firstChild.className = "bt-gros"; } else vide();
  var h = el("h1", "bt-h", x ? "Modifier la facture" : "Notez l'essentiel"); h.style.cssText = "font-size:21px;margin-top:6px"; B.appendChild(h);
  var t = btChamp(B, "Travail effectué", x ? x.titre : "", 80), R = el("div", "bt-d"); B.appendChild(R);
  var d = btChamp(R, "Date", x ? x.jour : btIso(btAuj()), 0, "date"), m = btChamp(R, "Montant CHF", x && x.montant != null ? (+x.montant).toFixed(2) : "", 12), he = btChamp(B, "Heures moteur (facultatif)", x ? x.heures : "", 6);
  m.inputMode = "decimal"; he.inputMode = "numeric"; t.placeholder = "Vidange, antifouling…";
  var ck = null; if (!x) { var l = el("label", "bt-ck"); ck = el("input"); ck.type = "checkbox"; l.appendChild(ck); l.appendChild(document.createTextNode("Me le rappeler un an après")); B.appendChild(l); }
  var go = btB("bt-gros", x ? "Enregistrer" : "Ranger dans le carnet", function () {
    var mt = m.value.replace(/[\s'’]/g, "").replace(",", "."), hr = he.value.replace(/[\s'’]/g, "");
    if (!t.value.trim()) { toast("Indiquez le travail effectué."); t.focus(); return; } if (!d.value) { toast("Indiquez la date."); return; }
    if (mt && !/^\d{1,7}(\.\d{1,2})?$/.test(mt)) { toast("Le montant n'est pas lisible (ex. 480.00)."); m.focus(); return; } if (hr && !/^\d{1,5}$/.test(hr)) { toast("Heures moteur : un nombre entier."); he.focus(); return; }
    go.disabled = true; go.textContent = f ? "Envoi…" : "Enregistrement…"; var p0 = null, o = { titre: t.value.trim(), jour: d.value, montant: mt === "" ? null : +mt, heures: hr === "" ? null : +hr };
    (f ? btEnvoi(f) : Promise.resolve(null)).then(function (p) { p0 = p; if (p) o.fichier = p; if (!x) o.sorte = "facture"; return (x ? sb.from("bateau_docs").update(o).eq("id", x.id) : sb.from("bateau_docs").insert(o)).select().single(); })
      .then(function (r) { if (r.error) throw r.error; if (x && p0 && x.fichier) btJeter(x.fichier); p0 = null; if (!ck || !ck.checked) return null; return sb.from("bateau_dates").insert({ titre: o.titre.slice(0, 60), note: hr ? "Le dernier à " + hr + " heures" : "", echeance: btIso(btPlus(btD(o.jour), 1)) }).then(function (q) { if (q.error) toast("Facture rangée, mais le rappel n'a pas pu être noté."); }); })
      .then(function () { go.textContent = "Rangé"; if (Z.querySelector("img,.bt-pdf")) C.appendChild(el("div", "bt-tampon", "Rangé")); else toast("Rangé dans le carnet"); btLoad(); setTimeout(function () { if (btSub().indexOf("facture") === 0) location.hash = "bateau"; }, 1100); })
      .catch(function (e) { if (p0) btJeter(p0); go.disabled = false; go.textContent = x ? "Enregistrer" : "Ranger dans le carnet"; toast((e && e.message) === "gros" ? "Ce PDF dépasse 10 Mo." : btErr(e)); });
  }); go.style.marginTop = "22px"; B.appendChild(go); B.appendChild(el("p", "bt-pt", "Visible par vous seul. La photo est facultative."));
}
function btVoir(x) {
  var md = modal(x.titre, null, true), M = md.bx; M.classList.add("bt-md");
  M.appendChild(el("p", "bt-pt", [x.jour ? btD(x.jour).toLocaleDateString("fr-CH", { day: "numeric", month: "long", year: "numeric" }) : "", x.montant != null ? "CHF " + btChf(x.montant) : "", x.heures != null ? x.heures + " heures moteur" : ""].filter(Boolean).join(" · ")));
  var W = el("div", "bt-pages"); btApercu(W, x); M.appendChild(W);
  M.appendChild(btB("btn g", "Modifier", function () { md.close(); setTimeout(function () { location.hash = "bateau=facture-" + x.id; }, 80); }));
  M.appendChild(btSuppr("Supprimer cette facture", function () { return btEffacer(x).then(function () { md.close(); btRender(); }); }));
}

/* ---- dossier PDF pour la vente : entretien et factures, jamais le permis ni les autres papiers. Fabriqué sur le téléphone. ---- */
function btPdfFaire(f, L, imgs) {
  var W1 = { "’": "\x92", "‘": "\x91", "œ": "\x9c", "Œ": "\x8c", "–": "\x96", "—": "\x97", "€": "\x80", "…": "\x85", "“": "\x93", "”": "\x94", "\u202f": " ", "\u00a0": " " };
  function tx(s) { return String(s).replace(/[^\x00-\xff]|\u00a0/g, function (c) { return W1[c] || "?"; }).replace(/[\\()]/g, "\\$&"); }
  var out = [], len = 0, off = [], pages = [];
  function add(s) { var b = s; if (typeof s === "string") { b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; } out.push(b); len += b.length; }
  function obj(n, h, st) { off[n] = len; add(n + " 0 obj\n" + h + "\n"); if (st) { add("stream\n"); add(st); add("\nendstream\n"); } add("endobj\n"); }
  var nx = 5, C = "", y = 0;
  function t(x, yy, s, sz, b) { C += "BT /F" + (b ? 2 : 1) + " " + sz + " Tf " + x + " " + yy + " Td (" + tx(s) + ") Tj ET\n"; }
  function fin(im) { var c = nx++, p = nx++, i = im ? nx++ : 0; obj(c, "<< /Length " + C.length + " >>", C); if (im) obj(i, "<< /Type /XObject /Subtype /Image /Width " + im.w + " /Height " + im.h + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + im.b.length + " >>", im.b); obj(p, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >>" + (im ? " /XObject << /I " + i + " 0 R >>" : "") + " >> /Contents " + c + " 0 R >>"); pages.push(p); C = ""; }
  function tete() { t(50, 780, f.nom || "Mon bateau", 26, 1); t(50, 758, [f.immat, "Dossier d'entretien, établi le " + new Date().toLocaleDateString("fr-CH")].filter(Boolean).join(" · "), 11); C += "1.5 w 50 744 m 545 744 l S\n"; t(50, 726, "Date", 10, 1); t(120, 726, "Travail", 10, 1); t(395, 726, "Heures", 10, 1); t(470, 726, "CHF", 10, 1); y = 706; }
  add("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"); tete(); var tot = 0;
  L.forEach(function (x) { if (y < 70) { fin(); tete(); } t(50, y, x.jour ? btD(x.jour).toLocaleDateString("fr-CH") : "", 10); t(120, y, x.titre.length > 48 ? x.titre.slice(0, 46) + "…" : x.titre, 10); t(395, y, x.heures == null ? "" : x.heures, 10); t(470, y, x.montant == null ? "" : btChf(x.montant), 10); C += ".3 w 50 " + (y - 6) + " m 545 " + (y - 6) + " l S\n"; y -= 20; tot += +x.montant || 0; });
  t(395, y - 6, "Total", 12, 1); t(470, y - 6, btChf(tot), 12, 1); if (L.some(function (x) { return /\.pdf$/.test(x.fichier || ""); })) t(50, y - 30, "Certaines factures existent en PDF et sont à joindre séparément.", 9); fin();
  imgs.forEach(function (m) { var s = Math.min(495 / m.w, 700 / m.h), w = m.w * s, h = m.h * s; t(50, 795, m.t, 12, 1); C += "q " + w.toFixed(1) + " 0 0 " + h.toFixed(1) + " " + ((595 - w) / 2).toFixed(1) + " " + (775 - h).toFixed(1) + " cm /I Do Q\n"; fin(m); });
  obj(1, "<< /Type /Catalog /Pages 2 0 R >>"); obj(2, "<< /Type /Pages /Count " + pages.length + " /Kids [" + pages.map(function (p) { return p + " 0 R"; }).join(" ") + "] >>"); obj(3, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"); obj(4, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  var x0 = len; add("xref\n0 " + nx + "\n0000000000 65535 f \n"); for (var n = 1; n < nx; n++) add(("0000000000" + off[n]).slice(-10) + " 00000 n \n"); add("trailer\n<< /Size " + nx + " /Root 1 0 R >>\nstartxref\n" + x0 + "\n%%EOF");
  return new Blob(out, { type: "application/pdf" });
}
function btPdf(b) {
  var L = BT.d.filter(function (x) { return x.sorte === "facture"; }), t0 = b.textContent, rate = 0; b.disabled = true; b.textContent = "Préparation du dossier…";
  var I = L.filter(function (x) { return /\.jpg$/.test(x.fichier || ""); });
  I.reduce(function (p, x) { return p.then(function (A) { return btLire(x.fichier).then(function (bl) { return bl.arrayBuffer().then(function (ab) { return new Promise(function (ok, no) { var i = new Image(), u = URL.createObjectURL(bl); i.onload = function () { URL.revokeObjectURL(u); A.push({ b: new Uint8Array(ab), w: i.naturalWidth, h: i.naturalHeight, t: x.titre + (x.jour ? ", " + btD(x.jour).toLocaleDateString("fr-CH") : "") }); ok(A); }; i.onerror = no; i.src = u; }); }); }).catch(function () { rate++; return A; }); }); }, Promise.resolve([])).then(function (A) {
    var pdf = btPdfFaire(BT.f, L, A), nom = "Dossier " + (BT.f.nom || "bateau").replace(/[^\w\u00c0-\u017f -]/g, "") + ".pdf"; b.disabled = false; b.textContent = t0; if (rate) toast("Il manque " + rate + " photo" + (rate > 1 ? "s" : "") + " : réessayez avec du réseau.", 5000);
    var md = modal("Dossier prêt", null, true), M = md.bx, u = URL.createObjectURL(pdf), fi = null; M.classList.add("bt-md"); M.appendChild(el("p", "bt-pt", "Entretien et factures seulement. Vos papiers personnels n'y sont pas.")); try { fi = new File([pdf], nom, { type: "application/pdf" }); } catch (e) {}
    if (fi && navigator.canShare && navigator.canShare({ files: [fi] })) M.appendChild(btB("bt-gros", "Partager", function () { navigator.share({ files: [fi], title: nom }).catch(function () {}); }));
    var a = el("a", "bt-gros b", "Télécharger"); a.href = u; a.download = nom; M.appendChild(a);
  }).catch(function () { b.disabled = false; b.textContent = t0; toast("Dossier impossible à créer. Réessayez."); });
}

/* déconnexion : rien ne reste sur ce téléphone */
$("pLogout").addEventListener("click", function () { if (uid) ls("nc-bt-" + uid, ""); BT = null; if ("caches" in window) caches.delete("nc-bateau").catch(function () {}); }, true);
window.addEventListener("hashchange", function () { btVu = ""; if (cur() === "bateau") { if (btSub() !== "choisir") btCh = null; btRender(); window.scrollTo(0, 0); } btSync(); });
btSync();
