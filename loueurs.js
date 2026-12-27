/* Nauticonnect – vitrine des loueurs (27 déc. 2026)
   Le loueur remplit sa fiche lui-même (#ma-vitrine), Nauti Gestion l'active jusqu'à une date, le client appelle ou écrit.
   Au comptoir, le membre scanne le QR du loueur (#rabais=CODE) et montre l'écran. Aucune réservation ni paiement dans l'appli.
   Fermé au public tant que le réglage « vitrines » n'est pas à 1 : seul l'admin voit la nouvelle page Location. L'ancien Espace loueur reste, caché. */
var VT = null, vtSec = "", vtBusy = false, vtTick = null, vtVu = null;
var VTC = "id,uid,lac,nom,ports,tel,mail,site,descr,geste,photo,bateaux,statut,jusqu,maj";
function vtOn() { return isAdmin || REG.vitrines === "1"; }
function vtMoi() { return (VT || []).filter(function (x) { return x.uid === uid; })[0] || null; }
function vtLive(x) { return x.statut === "active" && x.jusqu >= clJour(); }
function vtLoad() {
  if (!sb || !real()) return Promise.resolve(); if (vtBusy) return vtBusy;
  vtBusy = sb.from("vitrines").select(VTC).eq("lac", LAC_ID).order("nom").limit(300).then(function (r) {
    vtBusy = false; if (r.error) { VT = VT || []; toast("Chargement impossible. Réessayez."); } else VT = r.data || [];
    if (cur() === "location") renderLoc(); else if (cur() === "ports" && poOpen) renderPorts();
  }, function () { vtBusy = false; VT = VT || []; if (cur() === "location") renderLoc(); });
  return vtBusy;
}
function vtStat(x, k) { if (sb && x.uid !== uid) sb.rpc("vitrine_stat", { p: x.id, k: k }).then(function () {}, function () {}); }
function vtPh(p, c) { var d = el("span", c); if (p && /^[0-9a-f-]{36}\/[\w.-]+$/.test(p)) d.style.backgroundImage = "url(\"" + photoUrl(p) + "\")"; else d.appendChild(loBoatIc()); return d; }
function vtPorts(x) { return (Array.isArray(x.ports) ? x.ports : []).map(function (p) { return String((p && p.n) || ""); }).filter(Boolean).join(" · "); }
function vtSecs(x) { return (Array.isArray(x.ports) ? x.ports : []).map(function (p) { return p && p.s; }).filter(function (s, i, A) { return s && A.indexOf(s) === i; }); }
function vtBats(x) { return Array.isArray(x.bateaux) ? x.bateaux.filter(function (b) { return b && b.n; }) : []; }
function vtTag(x) { return vtLive(x) ? "" : x.statut === "attente" ? "En attente de validation" : x.statut === "pause" ? "En pause" : "Période terminée"; }

/* appelée au début de renderLoc : vrai si la vitrine a pris la page */
function vtRender() {
  var M = $("vtMain"), O = $("loOld"); if (!M || !O) return false; clearInterval(vtTick);
  var h = location.hash.slice(1), s = /^(ma-vitrine|vitrine=|rabais=)/.test(h);
  if (real() && h === "location") { /* retour après la création du compte : on reprend le lien scanné ou reçu */
    var q = String(ls("nc-vt-ret") || "").split("|"); if (q[1]) { ls("nc-vt-ret", ""); if (Date.now() - +q[0] < 36e5) { location.replace("#" + q[1]); return true; } }
  }
  var on = s || vtOn(); M.hidden = !on; O.hidden = on; if (!on) return false;
  if (h.indexOf("rabais=") === 0) { vtRabais(M, h.slice(7)); return true; }
  M.dataset.r = "";
  var mv = h === "ma-vitrine" || h.indexOf("ma-vitrine=") === 0, v = mv && VT ? (h === "ma-vitrine" || !isAdmin ? vtMoi() : VT.filter(function (x) { return String(x.id) === h.slice(11); })[0]) || null : null, f = mv && VT && real() ? h + "|" + uid + "|" + (v ? v.id : "") : "";
  if (f && M.dataset.f === f) return true; /* fiche en cours de saisie : ne pas la redessiner sous les doigts */
  M.dataset.f = f; M.textContent = "";
  if (!real()) { M.appendChild(el("p", "lead", "Créez votre compte gratuit pour voir les loueurs.")); return true; }
  if (!VT) { M.appendChild(el("p", "lead", "Chargement…")); vtLoad(); return true; }
  if (mv) { vtForm(M, v); return true; }
  vtVu = null;
  if (h.indexOf("vitrine=") === 0) { var x = VT.filter(function (y) { return String(y.id) === h.slice(8); })[0]; if (x) vtFiche(M, x); else { clBack(M, "#location", "Location"); M.appendChild(el("p", "lead", "Ce loueur n'est plus dans la liste.")); } return true; }
  vtListe(M); return true;
}
function vtListe(M) {
  clBack(M, "#", "Accueil"); M.appendChild(el("h1", "ph1", "Louer un bateau")); M.appendChild(el("p", "lead", "Des loueurs du lac, à contacter directement."));
  if (isAdmin && REG.vitrines !== "1") M.appendChild(el("div", "card mu", "En préparation : vous seul voyez cette page. Lien à envoyer à un loueur pour qu'il prépare sa fiche : nauticonnect.ch/#ma-vitrine"));
  var A = VT.filter(function (x) { return vtLive(x) || isAdmin || x.uid === uid; }), S = PZZ.filter(function (z) { return A.some(function (x) { return vtSecs(x).indexOf(z) >= 0; }); });
  if (vtSec && S.indexOf(vtSec) < 0) vtSec = "";
  if (S.length > 1) { var Z = el("div", "chips"); [""].concat(S).forEach(function (z) { var b = el("button", vtSec === z ? "on" : "", z || "Tout le lac"); b.type = "button"; b.onclick = function () { vtSec = z; renderLoc(); }; Z.appendChild(b); }); M.appendChild(Z); }
  A = A.filter(function (x) { return !vtSec || vtSecs(x).indexOf(vtSec) >= 0; });
  A.forEach(function (x) {
    var a = el("a", "card vt-c"), t = el("span", "vt-t"), n = vtBats(x).length; a.href = "#vitrine=" + x.id; a.appendChild(vtPh(x.photo, "vt-im"));
    t.appendChild(el("b", 0, x.nom)); t.appendChild(el("span", "mu", vtPorts(x))); if (n) t.appendChild(el("span", 0, n + (n > 1 ? " bateaux" : " bateau")));
    if (x.geste) t.appendChild(el("span", "vt-g", x.geste)); if (vtTag(x)) t.appendChild(el("span", "cl-st", vtTag(x)));
    a.appendChild(t); M.appendChild(a);
  });
  if (!A.length) M.appendChild(el("p", "mu", "Les premiers loueurs arrivent bientôt."));
  var m = vtMoi(), K = el("div", "card cl-new"); K.appendChild(el("b", 0, m ? "Ma vitrine : " + m.nom : "Vous louez des bateaux ?")); K.appendChild(el("div", "mu", m ? vtTag(m) || "Visible jusqu'au " + vtDate(m.jusqu) : "Montrez vos bateaux aux membres. Vous remplissez votre fiche vous-même, les clients vous appellent."));
  var b = el("a", "btn" + (m ? " g" : ""), m ? "Gérer ma vitrine" : "Créer ma vitrine"); b.href = "#ma-vitrine"; K.appendChild(b); M.appendChild(K);
}
function vtDate(d) { return new Date(d + "T12:00").toLocaleDateString(DE_ ? "de-CH" : "fr-CH", { day: "numeric", month: "long", year: "numeric" }); }
function vtFiche(M, x) {
  clBack(M, "#location", "Location"); M.appendChild(vtPh(x.photo, "vt-gd")); M.appendChild(el("h1", "ph1 vt-h", x.nom)); M.appendChild(el("p", "lead", vtPorts(x)));
  if (vtTag(x)) M.appendChild(el("div", "card mu", vtTag(x) + ". Les autres membres ne voient pas cette fiche."));
  if (x.uid === uid || isAdmin) { var g = el("a", "btn g", "Modifier la fiche"); g.href = x.uid === uid ? "#ma-vitrine" : "#ma-vitrine=" + x.id; g.style.marginBottom = "12px"; M.appendChild(g); }
  if (x.geste) { var G = el("div", "vt-ge"); G.appendChild(el("b", 0, "Pour les membres : " + x.geste)); G.appendChild(el("span", 0, "Scannez le QR au comptoir pour l'obtenir.")); M.appendChild(G); }
  var B = vtBats(x); if (B.length) { var K = el("div", "card vt-bs"); B.forEach(function (b) { K.appendChild(vtLigne(b)); }); M.appendChild(K); }
  if (x.descr) M.appendChild(el("div", "card cl-a", x.descr));
  var A = el("div", "vt-ac"), l = function (t, u, k, c, ext) { var a = el("a", "btn" + (c ? " g" : ""), t); a.href = u; if (ext) { a.target = "_blank"; a.rel = "noopener"; } a.onclick = function () { vtStat(x, k); }; A.appendChild(a); };
  if (x.tel) l("Appeler", "tel:" + x.tel.replace(/[^0-9+]/g, ""), "appel"); if (x.mail) l("Écrire", "mailto:" + encodeURIComponent(x.mail).replace(/%40/g, "@") + "?subject=" + encodeURIComponent("Location de bateau (Nauticonnect)"), "ecrit", !!x.tel);
  if (/^https?:\/\//i.test(x.site)) l("Site", x.site, "site", true, true); M.appendChild(A); M.appendChild(el("p", "mu", "Vous réservez et payez directement chez le loueur."));
  if (vtVu !== "v" + x.id) { vtVu = "v" + x.id; vtStat(x, "vu"); }
}
function vtLigne(b) {
  var r = el("div", "vt-b"), t = el("span", "vt-t"); r.appendChild(vtPh(b.ph, "vt-bi")); t.appendChild(el("b", 0, b.n));
  t.appendChild(el("span", "mu", [b.pl ? b.pl + " places" : "", b.pe ? "permis nécessaire" : "sans permis"].filter(Boolean).join(" · "))); r.appendChild(t); if (b.px) r.appendChild(el("b", "vt-px", b.px)); return r;
}

/* ----- la fiche, remplie par le loueur ----- */
var vtD = null; /* brouillon en cours : gardé si la page se redessine */
function vtRe() { var y = window.scrollY; $("vtMain").dataset.f = ""; renderLoc(); window.scrollTo(0, y); }
function vtForm(M, v) {
  var cle = (v ? v.id : "n") + "|" + uid;
  if (!vtD || vtD.cle !== cle) vtD = { cle: cle, nom: v ? v.nom : "", ports: v ? v.ports.slice() : [], tel: v ? v.tel : "", mail: v ? v.mail : "", site: v ? v.site : "", descr: v ? v.descr : "", geste: v ? v.geste : "", photo: v ? v.photo : "", bateaux: v ? vtBats(v).slice() : [], ok: !!v };
  var D = vtD; clBack(M, "#location", "Location"); M.appendChild(el("h1", "ph1", v ? "Ma vitrine" : "Créer ma vitrine"));
  if (!v) M.appendChild(el("p", "lead", "Comptez cinq minutes. Nauticonnect vérifie la fiche, puis vous contacte pour la mettre en ligne."));
  else vtEtat(M, v);
  var K = el("div", "card"); M.appendChild(K); K.appendChild(el("h3", "cl-h", "Votre entreprise"));
  function ch(lb, k, tag, o) { var i = clChamp(K, lb, tag, Object.assign({ value: D[k] }, o)); i.oninput = function () { D[k] = i.value; }; return i; }
  ch("Nom *", "nom", "input", { maxLength: 60, placeholder: "Le nom de votre location" });
  K.appendChild(el("label", "l", "Vos ports * (6 au plus)")); var P = el("div", "vt-ps"), se = el("select", "f"); se.setAttribute("aria-label", "Ajouter un port"); K.appendChild(P); K.appendChild(se);
  var o0 = el("option", 0, "+ Ajouter un port"); o0.value = ""; se.appendChild(o0);
  PZZ.forEach(function (z) { var g = document.createElement("optgroup"); g.label = z; PORTS.filter(function (p) { return p.z === z; }).sort(function (a, b) { return alpha(a.n, b.n); }).forEach(function (p) { var o = el("option", 0, p.n); o.value = p.id; g.appendChild(o); }); if (g.children.length) se.appendChild(g); });
  function dp() { P.textContent = ""; D.ports.forEach(function (p, i) { var b = el("button", "vt-p", p.n + " ✕"); b.type = "button"; b.setAttribute("aria-label", "Retirer " + p.n); b.onclick = function () { D.ports.splice(i, 1); dp(); }; P.appendChild(b); }); se.hidden = D.ports.length >= 6; } dp();
  se.onchange = function () { var p = PORTS.filter(function (y) { return y.id === se.value; })[0]; se.value = ""; if (p && !D.ports.some(function (y) { return y.id === p.id; })) { D.ports.push({ id: p.id, n: p.n, s: p.z }); dp(); } };
  ch("Téléphone", "tel", "input", { type: "tel", maxLength: 25 }); ch("E-mail", "mail", "input", { type: "email", maxLength: 100 }); K.appendChild(el("div", "mu", "Au moins l'un des deux. Ils sont visibles par les membres."));
  ch("Site web (facultatif)", "site", "input", { type: "url", maxLength: 200, placeholder: "https://…" });
  ch("Présentation (facultatif)", "descr", "textarea", { maxLength: 600, rows: 4, placeholder: "Horaires, saison, ce qui est compris…" });
  K.appendChild(el("label", "l", "Photo principale")); var ap = vtPh(D.photo, "vt-gd"); K.appendChild(ap); K.appendChild(vtChoix(D.photo ? "Changer la photo" : "Ajouter une photo", 1400, function (p) { D.photo = p; vtRe(); }));
  var G = el("div", "card"); M.appendChild(G); G.appendChild(el("h3", "cl-h", "Votre geste pour les membres")); G.appendChild(el("div", "mu", "Un rabais ou une attention, que le membre obtient en scannant votre QR au comptoir."));
  var ge = clChamp(G, "Le geste", "input", { value: D.geste, maxLength: 60, placeholder: "ex. 10 % ou 1 heure offerte" }); ge.oninput = function () { D.geste = ge.value; };
  var F = el("div", "card"); M.appendChild(F); F.appendChild(el("h3", "cl-h", "Vos bateaux (" + D.bateaux.length + ")"));
  D.bateaux.forEach(function (b, i) { var r = vtLigne(b); r.classList.add("clic"); r.setAttribute("role", "button"); r.tabIndex = 0; r.onclick = function () { vtBateau(D, i); }; F.appendChild(r); });
  if (D.bateaux.length < 20) { var ab = el("button", "btn g", "+ Ajouter un bateau"); ab.type = "button"; ab.onclick = function () { vtBateau(D, -1); }; F.appendChild(ab); }
  var E = el("div", "card"); M.appendChild(E); var cl = el("label", "chk"), cb = el("input"); cb.type = "checkbox"; cb.checked = D.ok; cb.onchange = function () { D.ok = cb.checked; }; cl.appendChild(cb); cl.appendChild(document.createTextNode(" Je loue à titre professionnel, avec des bateaux assurés pour la location.")); E.appendChild(cl);
  var er = el("div", "err"), ok = el("button", "btn", v ? "Enregistrer" : "Envoyer ma fiche"); ok.type = "button"; E.appendChild(er); E.appendChild(ok);
  ok.onclick = function () {
    var s = D.site.trim(); if (s && !/^https?:\/\//i.test(s)) s = "https://" + s;
    var d = { nom: D.nom.trim(), ports: D.ports, tel: D.tel.trim(), mail: D.mail.trim(), site: s, descr: D.descr.trim(), geste: D.geste.trim(), photo: D.photo, bateaux: D.bateaux };
    var e = d.nom.length < 2 ? "Indiquez le nom." : !d.ports.length ? "Choisissez au moins un port." : !d.tel && !d.mail ? "Indiquez un téléphone ou un e-mail." : d.tel && !/^[+0-9 ().\/-]{7,25}$/.test(d.tel) ? "Le numéro de téléphone ne semble pas juste." : d.mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.mail) ? "L'adresse e-mail ne semble pas juste." : !d.bateaux.length ? "Ajoutez au moins un bateau." : !D.ok ? "Cochez la dernière case pour continuer." : "";
    if (e) { er.textContent = e; return; } if (!me() && !requireProfile(null)) return; er.textContent = ""; ok.disabled = true;
    (v ? sb.from("vitrines").update(d).eq("id", v.id).select("id") : sb.from("vitrines").insert(Object.assign({ lac: LAC_ID }, d)).select("id")).then(function (r) {
      if (r.error || !(r.data || []).length) throw r.error || 1; vtD = null; VT = null; vtQui = null; toast(v ? "Fiche enregistrée" : "Fiche envoyée. Merci !"); location.hash = "vitrine=" + r.data[0].id; vtLoad();
    }).catch(function () { ok.disabled = false; er.textContent = "Envoi impossible. Vérifiez votre connexion et réessayez."; });
  };
  if (v) { var su = el("button", "linkb lo-del", "Supprimer ma vitrine"); su.type = "button"; su.onclick = function () { if (!confirm("Supprimer cette vitrine et ses chiffres ?")) return; sb.from("vitrines").delete().eq("id", v.id).then(function (r) { if (r.error) { toast("Suppression impossible."); return; } vtD = null; VT = null; toast("Vitrine supprimée"); location.hash = "location"; vtLoad(); }); }; M.appendChild(su); }
}
function vtChoix(t, max, fini) {
  var lb = el("label", "btn g sm", t), fi = el("input"); fi.type = "file"; fi.accept = "image/*"; fi.hidden = true; lb.appendChild(fi);
  fi.onchange = function () {
    var f = fi.files && fi.files[0]; if (!f) return; toast("Envoi de la photo…");
    shrink(f, max).then(function (b) { var p = uid + "/vitrine-" + Date.now() + ".jpg"; return sb.storage.from("photos").upload(p, b, { contentType: "image/jpeg" }).then(function (u) { if (u.error) throw u.error; fini(p); }); }).catch(function () { toast("Photo refusée. Essayez-en une autre."); });
  }; return lb;
}
function vtBateau(D, i) {
  var b = i < 0 ? { n: "", pl: "", pe: true, px: "", ph: "" } : Object.assign({}, D.bateaux[i]), m = modal(i < 0 ? "Ajouter un bateau" : "Modifier le bateau"), X = m.bx;
  var n = clChamp(X, "Nom ou type *", "input", { value: b.n, maxLength: 50, placeholder: "ex. Bateau à moteur 6 m" }), pl = clChamp(X, "Places", "input", { type: "number", min: 1, max: 60, value: b.pl || "" }), px = clChamp(X, "Prix", "input", { value: b.px || "", maxLength: 30, placeholder: "ex. 90 CHF/h" });
  var l = el("label", "chk"), c = el("input"); c.type = "checkbox"; c.checked = !!b.pe; l.appendChild(c); l.appendChild(document.createTextNode(" Permis nécessaire")); X.appendChild(l);
  var W = el("div"); X.appendChild(W); function dph() { W.textContent = ""; if (b.ph) W.appendChild(vtPh(b.ph, "vt-gd")); W.appendChild(vtChoix(b.ph ? "Changer la photo" : "Ajouter une photo", 900, function (p) { b.ph = p; dph(); })); } dph();
  var er = el("div", "err"), ok = el("button", "btn", "Valider"); ok.type = "button"; ok.style.marginTop = "12px"; X.appendChild(er); X.appendChild(ok);
  ok.onclick = function () { b.n = n.value.trim(); if (b.n.length < 2) { er.textContent = "Indiquez le nom ou le type."; return; } var q = parseInt(pl.value, 10); b.pl = q > 0 && q <= 60 ? q : ""; b.px = px.value.trim(); b.pe = c.checked; if (i < 0) D.bateaux.push(b); else D.bateaux[i] = b; m.close(); vtRe(); };
  if (i >= 0) { var s = el("button", "btn g", "Retirer ce bateau"); s.type = "button"; s.style.marginTop = "8px"; s.onclick = function () { D.bateaux.splice(i, 1); m.close(); vtRe(); }; X.appendChild(s); }
}
function vtEtat(M, v) {
  var K = el("div", "card"); K.appendChild(el("b", 0, vtTag(v) || "En ligne jusqu'au " + vtDate(v.jusqu)));
  if (v.statut === "attente") K.appendChild(el("div", "mu", "Votre fiche est enregistrée. Nauticonnect vous contacte pour la mettre en ligne."));
  var c = el("div", "vt-n"); K.appendChild(c); M.appendChild(K);
  Promise.all([sb.from("vitrine_stats").select("k,n").eq("v", v.id).limit(3000), sb.from("vitrine_codes").select("code").eq("id", v.id).maybeSingle()]).then(function (r) {
    var T = {}; (r[0].data || []).forEach(function (x) { T[x.k] = (T[x.k] || 0) + x.n; });
    if (v.statut !== "attente") [["vu", "vues"], ["appel", "appels"], ["ecrit", "e-mails"], ["scan", "QR scannés"]].forEach(function (k) { var d = el("div"); d.appendChild(el("b", 0, String(T[k[0]] || 0))); d.appendChild(el("span", 0, k[1])); c.appendChild(d); });
    if (r[1].data && vtLive(v)) { var b = el("button", "btn g", "Mon QR pour le comptoir"); b.type = "button"; b.onclick = function () { vtQr(v.nom, r[1].data.code); }; K.appendChild(b); }
  }, function () {});
}
function vtQr(nom, code) {
  var m = modal("QR du comptoir"), i = el("img", "qrimg"), u = "https://nauticonnect.ch/#rabais=" + code; i.alt = "QR code de " + nom; i.src = "https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=8&data=" + encodeURIComponent(u); i.style.cssText = "display:block;width:260px;max-width:100%;margin:10px auto";
  m.bx.appendChild(i); m.bx.appendChild(el("p", "mu", "Imprimez-le ou affichez-le au comptoir. Le client le scanne avec l'appareil photo de son téléphone et vous montre l'écran vert."));
}

/* ----- au comptoir : le membre a scanné le QR ----- */
function vtRabais(M, code) {
  code = decodeURIComponent(code).replace(/[^A-Za-z0-9]/g, "").toUpperCase(); if (M.dataset.r === code + uid) { if (M.querySelector(".vt-ok")) vtHeure(M); return; }
  M.dataset.f = ""; M.dataset.r = code + uid; M.textContent = ""; clBack(M, "#location", "Location");
  if (!real()) { M.dataset.r = ""; return; } /* visiteur : route() mène à la création du compte, le code est gardé */
  var a = el("p", "lead", "Vérification…"); M.appendChild(a);
  sb.rpc("vitrine_scan", { c: code }).then(function (r) {
    if (M.dataset.r !== code + uid || location.hash.indexOf("#rabais=") !== 0) return; var x = r.data; a.remove();
    if (x && x.why === "compte") { ls("nc-vt-ret", Date.now() + "|rabais=" + code); M.dataset.r = ""; try { sessionStorage.setItem("nc-ret", "location"); } catch (e) {} location.hash = "profil"; toast("Choisissez d'abord votre prénom"); return; }
    if (r.error || !x || !x.ok) { M.dataset.r = ""; M.appendChild(el("h1", "ph1", r.error ? "Pas de connexion" : "Ce QR n'est plus actif")); M.appendChild(el("p", "lead", r.error ? "Vérifiez votre réseau, puis scannez à nouveau." : "Demandez au loueur, ou regardez les autres loueurs du lac.")); return; }
    var o = el("div", "vt-ok"); o.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'; M.appendChild(o);
    M.appendChild(el("h1", "ph1 vt-m", x.geste || "Membre Nauticonnect")); M.appendChild(el("p", "vt-chez", "chez " + x.nom));
    var K = el("div", "card vt-ca"); K.appendChild(el("span", "mu", "Membre Nauticonnect")); K.appendChild(el("b", "vt-nm", "")); K.appendChild(el("span", "mu", "Valable maintenant")); K.appendChild(el("b", "vt-hr", "")); M.appendChild(K); M.appendChild(el("p", "mu vt-chez", "Montrez cet écran au loueur.")); vtHeure(M);
  }, function () { a.textContent = "Pas de connexion. Scannez à nouveau."; M.dataset.r = ""; });
}
function vtHeure(M) { /* l'heure tourne : une vieille capture se voit tout de suite */
  function t() { var e = M.querySelector(".vt-hr"); if (!e || location.hash.indexOf("#rabais=") !== 0) { clearInterval(vtTick); return; } M.querySelector(".vt-nm").textContent = (me() || {}).pseudo || ""; var d = new Date(); e.textContent = d.toLocaleDateString(DE_ ? "de-CH" : "fr-CH", { weekday: "long", day: "numeric", month: "long" }) + ", " + d.toLocaleTimeString("fr-CH"); }
  clearInterval(vtTick); vtTick = setInterval(t, 1000); t();
}

/* ----- fiche du port : les loueurs présents ----- */
var vtPo0 = renderPorts; renderPorts = function () {
  vtPo0(); if (!poOpen || !vtOn() || !real()) return; if (!VT) { vtLoad(); return; }
  var c = $("po-" + poOpen), L = VT.filter(function (x) { return vtLive(x) && (x.ports || []).some(function (p) { return p && p.id === poOpen; }); }); if (!c || !L.length) return;
  var g = c.querySelector(".pgo"), W = el("div", "vt-po"); W.appendChild(el("h4", "pst", "Louer un bateau ici"));
  L.forEach(function (x) { var a = el("a", "vt-b"), t = el("span", "vt-t"); a.href = "#vitrine=" + x.id; a.appendChild(vtPh(x.photo, "vt-bi")); t.appendChild(el("b", 0, x.nom)); if (x.geste) t.appendChild(el("span", "mu", "Membres : " + x.geste)); a.appendChild(t); W.appendChild(a); });
  c.insertBefore(W, g ? g.nextSibling : null);
};
/* l'ancien Espace loueur (suivi des locations) est caché dès que la vitrine est visible ; rien n'est effacé */
/* bouton du profil : comptes marqués « loueur » dans Nauti Gestion, ou qui ont déjà une vitrine */
var vtQui = null;
function vtProfil() {
  var b = $("vtLink"), u = real() ? uid : ""; if (!b || vtQui === u) return; vtQui = u; b.hidden = true; if (!u || !sb) return;
  Promise.all([sb.from("vitrine_loueurs").select("uid").eq("uid", u), sb.from("vitrines").select("id").eq("uid", u).limit(1)]).then(function (r) {
    if (vtQui !== u) return; if (r[0].error && r[1].error) { vtQui = null; return; } b.hidden = !((r[0].data || []).length || (r[1].data || []).length); document.documentElement.classList.toggle("vt-lo", !b.hidden); /* un seul bouton loueur dans le profil */
  }, function () { vtQui = null; });
}
var vtAl0 = renderAll; renderAll = function () { vtAl0(); vtProfil(); document.documentElement.classList.toggle("vt-on", vtOn()); };
window.addEventListener("hashchange", function () { if (cur() !== "location") { clearInterval(vtTick); vtVu = null; } else renderLoc(); });
document.documentElement.classList.toggle("vt-on", vtOn()); if (cur() === "location") renderLoc();
