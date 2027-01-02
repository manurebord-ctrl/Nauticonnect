/* =====================================================================
   NAUTICONNECT · application (Supabase + GitHub Pages)
   ===================================================================== */
"use strict";
var $ = function (i) { return document.getElementById(i); };
/* notification d'un autre compte : on retient la destination avant que l'appli ne l'ouvre sur le mauvais compte (27 déc. 2026) */
var CPTGO = (function () { var m = /[?&]cpt=([0-9a-f-]{36})/.exec(location.search), h = location.hash; if (!m) return null; try { history.replaceState(null, "", location.pathname); } catch (e) {} return { id: m[1], h: h }; })();
function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
/* une erreur inattendue s'affiche en bas de l'écran (pour pouvoir la signaler) au lieu de bloquer l'appli en silence */
/* hors connexion : petite bande discrète en haut, qui disparaît d'elle-même au retour du réseau */
function netBand(on) {
  var b = document.getElementById("ncNet");
  if (!on) { if (b) { b.classList.add("bye"); setTimeout(function () { if (b.parentNode && navigator.onLine !== false) b.remove(); }, 400); } return; }
  if (!b) { b = document.createElement("div"); b.id = "ncNet"; b.setAttribute("role", "status"); document.body.appendChild(b); }
  b.className = ""; b.textContent = (window.NC_LANG === "de" ? "Offline · zuletzt geladene Infos werden angezeigt" : "Hors connexion · dernières infos affichées");
}
var netT = null;
function netFail() { clearTimeout(netT); netBand(true); netT = setTimeout(function () { if (navigator.onLine !== false) fetch(location.pathname + "?ping=" + Date.now(), { cache: "no-store", method: "HEAD" }).then(function () { netBand(false); }).catch(function () {}); }, 8000); }
window.addEventListener("offline", function () { netBand(true); });
window.addEventListener("online", function () { netBand(false); });
if (navigator.onLine === false) document.addEventListener("DOMContentLoaded", function () { netBand(true); });
function isNetErr(m) { return /Failed to fetch|NetworkError|Load failed|network|ERR_INTERNET|ERR_NETWORK|fetch failed|timed? ?out|aborted/i.test(m || ""); }
function showErr(e) { try { console.error(e); var m = (e && (e.message || e.reason && e.reason.message)) || String(e); if (isNetErr(m) || navigator.onLine === false) { netFail(); return; } var w = document.getElementById("ncErr"); if (!w) { w = document.createElement("div"); w.id = "ncErr"; w.style.cssText = "position:fixed;left:8px;right:8px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:200;background:#7a1010;color:#fff;font:12px/1.35 monospace;padding:8px 10px;border-radius:8px;white-space:pre-wrap"; w.onclick = function () { w.remove(); }; document.body.appendChild(w); } var st = (e && e.stack ? String(e.stack).split("\n").slice(0, 3).join("\n") : ""); w.textContent = "Erreur (touchez pour fermer) : " + m + (st ? "\n" + st : ""); } catch (x) {} }
window.addEventListener("error", function (ev) { showErr(ev.error || ev.message); });
window.addEventListener("unhandledrejection", function (ev) { showErr(ev.reason); });
function ls(k, v) { try { if (v == null) return localStorage.getItem(k) || ""; localStorage.setItem(k, v); } catch (e) { return ""; } }
function km(a, b, c, d) { var r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2), h = x * x + Math.cos(a * r) * Math.cos(c * r) * y * y; return 12742 * Math.asin(Math.sqrt(h)); }
function ts(v) { return typeof v === "number" ? v : Date.parse(v) || 0; }
function ago(v) { var m = Math.max(0, Math.round((Date.now() - ts(v)) / 60000)); return m < 1 ? "à l’instant" : m < 60 ? "il y a " + m + " min" : m < 1440 ? "il y a " + Math.round(m / 60) + " h" : "il y a " + Math.round(m / 1440) + " j"; }
function iso(msAgo) { return new Date(Date.now() - msAgo).toISOString(); }
function nowIso() { return new Date().toISOString(); }
function norm(s) { return (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); }
var toastT = null;
/* message avec bouton « Annuler » (6 s) */
function undoToast(t, fn) { var d = $("toastEl"); toast(t, 6000); d = $("toastEl"); var b = el("button", "toast-undo", "Annuler"); b.type = "button"; b.onclick = function () { d.hidden = true; fn(); }; d.appendChild(b); }
function toast(t, ms) { var d = $("toastEl"); if (!d) { d = el("div", "toast"); d.id = "toastEl"; document.body.appendChild(d); } d.textContent = t; d.hidden = false; clearTimeout(toastT); toastT = setTimeout(function () { d.hidden = true; }, ms || 2800); }

/* ---------------- connexion à Supabase ---------------- */
var CFG = window.NC_CONFIG || {};
var configured = /^https:\/\/.+/.test(CFG.url || "") && (CFG.key || "").length > 30;
var sb = null;
/* lien « mot de passe oublié » : on le repère AVANT que Supabase lise puis efface l'adresse (sinon l'écran « nouveau mot de passe » ne s'ouvrait pas) */
var NC_RECOV = /type=recovery/.test(location.hash + location.search);
if (configured && window.supabase) sb = window.supabase.createClient(CFG.url, CFG.key);
var session = null, uid = null, isAdmin = false, guest = false;
/* guest = visiteur sans compte (connexion anonyme Supabase, invisible pour lui) */
/* aperçu admin : voir l'appli comme un membre ou un invité */
var realAdmin = false, viewAs = "admin";
try { viewAs = sessionStorage.getItem("nc-view") || "admin"; } catch (e) {}
function preview() { return realAdmin && viewAs !== "admin"; }
function real() { return !!uid && !guest && !(realAdmin && viewAs === "invite"); }

/* ---------------- données ---------------- */
/* sorties : mises en pause (true pour les réactiver) */
var PRIX_ON = false; /* Prix du lac : caché (22 déc. 2026, trop peu de prix partagés). Pour le ressortir : true ici, plus la tuile et le lien de menu en commentaire dans index.html et les 2 entrées de gestion.html (voir git) */
var SORTIES_ON = false; /* Places à bord : mis en pause (nov. 2026), remettre à true pour réactiver */
/* Abonnement « Nauticonnect+ » : préparé mais désactivé. Passer à true le jour du lancement (il faudra aussi le paiement Google Play). */
var PREMIUM_ON = false;
function isPremium() { return !PREMIUM_ON || !!(typeof P !== "undefined" && uid && P[uid] && P[uid].premium); } /* réactivé en « Place à bord » (nov. 2026) */
var vueLast = {}, NWCUR = null, LOUEUR = null, LRL = [], LRP = {}, lrTimer = null, SVCODE = "", svWatch = null, svTick = null, svWake = null, svInfo = "", LRS = {}, LRMAP = null, SVMAP = null, SVA = null, SVPOS = null, SVZONE = false, SO = [], SI = [], CK = [], SLK = [], MW = [], LK = [], SL = [], LO = [], EV = [], FS = [], PA = [], P = {}, A = [], O = [], M = [], AV = [], VO = [], PL = [], RU = [], EP = [], AN = [], PH = [], SC = [], REG = {};
/* port d'attache ; sur un autre lac, le port principal de ce lac */
function portMoi() { return LAC_BOITE.def || (me() && me().port) || "Le Bouveret"; }
function me() { return real() && P[uid] ? P[uid] : null; }
/* sous-titre d'un membre : son bateau, sinon « Sans bateau » / « Je loue des bateaux », sinon son port */
var SPORTS = ["Voile légère (dériveur, catamaran)", "Planche / paddle", "Kayak / canoë", "Kite / wing / planche à voile", "Aviron"];
/* plusieurs activités (déc. 2026) : la principale dans type, les autres dans autres[] */
function actsOf(p) { p = p || {}; return [p.type].concat(Array.isArray(p.autres) ? p.autres : []).filter(Boolean); }
function actTxt(p) { return actsOf(p).map(function (t) { return t.split(" (")[0]; }).join(", "); }
function NOBOAT(t) { return t === "Sans bateau (équipier, passager)" || t === "Je loue des bateaux"; }
function subOf(p) { p = p || {}; return p.bateau || (NOBOAT(p.type) ? (p.type === "Je loue des bateaux" ? "Loue des bateaux" : "Sans bateau") : "") || (SPORTS.indexOf(p.type) >= 0 ? p.type.split(" (")[0] : "") || p.port || ""; }
function nameOf(id, fb) { var p = P[id]; return p ? p.pseudo + (p.bateau ? " · " + p.bateau : "") : (fb || "Plaisancier"); }
function initial(id) { var p = P[id]; return ((p && p.pseudo) || "?").charAt(0).toUpperCase(); }
/* compte Nauticonnect : l'ancien logo est remplacé par le nouveau marin (26 déc. 2026) ; une nouvelle photo choisie dans le profil reprend la main */
var NC_VIEUX = "161b3ddc-71b7-441a-a0e1-0eee349468aa/profil-1797109525562.jpg";
function photoOf(id) { var p = P[id]; return p && p.photo ? (p.photo === NC_VIEUX ? "icon-512.png?v=3" : photoUrl(p.photo)) : ""; }
function putPhoto(a, id) { if (id) a.dataset.u = id; var u = photoOf(id); if (u) { a.textContent = ""; a.style.backgroundImage = "url(\"" + u + "\")"; a.classList.add("ph"); } return a; }
/* toucher une photo de profil l'agrandit (chat, amis, listes) */
function zoomable(a, id) { var u = photoOf(id); if (u) { a.style.cursor = "zoom-in"; a.setAttribute("role", "button"); a.setAttribute("aria-label", "Agrandir la photo"); a.onclick = function (e) { e.preventDefault(); e.stopPropagation(); viewPhoto(u); }; } return a; }
function badge(id, fb) { var b = el("span", "badge"); b.appendChild(zoomable(putPhoto(el("span", "av", initial(id)), id), id)); b.appendChild(document.createTextNode(nameOf(id, fb))); return b; }

var Q = {
  /* visiteurs sans compte : pseudo et photo seulement ; immatriculation, port et bateau réservés aux membres (26 déc. 2026) */
  profils: function () { return !uid || guest ? sb.rpc("profils_publics") : sb.from("profils").select("id,pseudo,bateau,type,autres,port,immat,photo,photo_ok,cree,raccourcis").limit(5000); },
  alertes: function () { return sb.from("alertes").select("*").gte("maj", iso(12 * 36e5)).then(function (r) {
    /* le téléphone d'un SOS est rangé à part (sos_tel), lisible seulement par les membres inscrits */
    var ids = (r && !r.error && r.data || []).filter(function (a) { return a.etat === "ouverte"; }).map(function (a) { return a.id; });
    if (!ids.length) return r;
    return sb.from("sos_tel").select("alerte,tel").in("alerte", ids).then(function (t) {
      var T = {}; ((t && t.data) || []).forEach(function (x) { T[x.alerte] = x.tel; });
      r.data.forEach(function (a) { if (T[a.id]) a.tel = T[a.id]; });
      return r;
    }, function () { return r; });
  }); },
  ouverts: function () { return sb.from("ouverts").select("*").eq("lac", LAC_ID).gte("maj", iso(2 * 36e5)); },
  likes: function () { return sb.from("salon_likes").select("salon_id,uid,emoji").limit(5000); },
  salon: function () { return sb.from("salon").select("*").eq("lac", LAC_ID).order("t", { ascending: false }).limit(200); },
  messages: function () { return uid ? sb.from("messages").select("*").order("t", { ascending: false }).limit(3000) : null; }, /* tout l'historique (avant : 7 jours seulement, les vieilles discussions disparaissaient) */
  avis: function () { return sb.from("avis").select("*").order("t", { ascending: false }).limit(300); },
  votes: function () { return sb.from("votes").select("*").limit(5000); },
  places: function () { return sb.from("places").select("*").gte("t", iso(12 * 36e5)); },
  avis_ports: function () { return sb.from("avis_ports").select("*").order("t", { ascending: false }).limit(3000); },
  /* sorties des autres : carnet_lac() les envoie déjà coupées (500 premiers et derniers mètres retirés par le serveur, 31 déc. 2026) */
  carnet: function () { return real() ? Promise.all([sb.from("carnet").select("*").eq("auteur", uid).order("debut", { ascending: false }).limit(120), sb.rpc("carnet_lac", { l: LAC_ID })]).then(function (r) {
    if (r[0].error) return r[0]; if (r[1].error && r[1].status === 401) return r[1]; /* jeton expiré : load() réessaie ; autre panne : au moins ses propres sorties */
    return { data: r[0].data.concat((r[1].data || []).map(function (x) { x.coupe = 1; return x; })).sort(function (a, b) { return ts(b.debut) - ts(a.debut); }), error: null };
  }) : null; },
  sortie_likes: function () { return real() ? sb.from("sortie_likes").select("sortie_id,uid").limit(5000) : null; },
  misealeau: function () { return sb.from("misealeau").select("*").order("t", { ascending: false }).limit(1000); },
  carbu: function () { return sb.from("carbu").select("*").gte("t", iso(90 * 864e5)).order("t", { ascending: false }).limit(1000); },
  restos: function () { return sb.from("restos").select("*").order("t", { ascending: false }).limit(300); },
  escales: function () { return sb.from("escales").select("*").eq("lac", LAC_ID).order("nom"); },
  webcams: function () { return sb.from("webcams").select("*").order("ordre"); }, /* déc. 2026 : escales officielles gérées dans Nauti Gestion */
  epaves: function () { return sb.from("epaves").select("*").eq("lac", LAC_ID).limit(500); },
  meteo_obs: function () { return sb.from("meteo_obs").select("*").gte("t", iso(3 * 36e5)).order("t", { ascending: false }).limit(150); },
  locations: function () { sb.rpc("loueur_notes").then(function (r) { LONOTE = {}; (r.data || []).forEach(function (x) { LONOTE[x.uid] = x; }); if (cur() === "location") renderLoc(); }); sb.rpc("lo_pros_info").then(function (r) { LOPRO = {}; (r.data || []).forEach(function (x) { LOPRO[x.uid] = x; }); if (cur() === "location") renderLoc(); }); resaMine(); return sb.from("locations").select("*").eq("lac", LAC_ID).order("maj", { ascending: false }).limit(300); },
  annonces: function () { return sb.from("annonces").select("*").gte("maj", iso(90 * 864e5)).order("maj", { ascending: false }).limit(300); },
  photos: function () { return sb.from("photos").select("*").eq("lac", LAC_ID).order("t", { ascending: false }).limit(400); },
  reglages: function () { return sb.from("reglages").select("*"); },
  sauvetages: function () { return sb.from("sauvetages").select("*"); },
  evenements: function () { return sb.from("evenements").select("*").eq("lac", LAC_ID).order("debut").limit(300); },
  amities: function () { return real() ? sb.from("amities").select("*") : null; },
  partenaires: function () { return sb.from("partenaires").select("*").order("t"); },
  sorties: function () { return SORTIES_ON ? sb.from("sorties").select("*").order("jour").limit(300) : null; },
  sortie_inscrits: function () { return SORTIES_ON ? sb.from("sortie_inscrits").select("*").limit(5000) : null; },
  blocages: function () { return real() ? sb.from("blocages").select("bloque") : null; }
};
var ESK = LAC_ID === "leman" ? "nc-escales" : "nc-escales-" + LAC_ID;
/* membres bloqués : on ne voit plus leurs messages, ils ne peuvent plus nous écrire */
var BL = [];
function isBl(id) { return BL.indexOf(id) >= 0; }
function toggleBlock(id) {
  if (!real() || !id || id === uid) return;
  var nm = (P[id] && P[id].pseudo) || "ce membre";
  if (isBl(id)) {
    sb.from("blocages").delete().eq("auteur", uid).eq("bloque", id).then(function (r) { if (r.error) { toast("Action impossible. Réessayez."); return; } load("blocages"); toast(nm + " est débloqué."); });
    return;
  }
  if (!confirm("Bloquer " + nm + " ? Vous ne verrez plus ses messages et il ne pourra plus vous écrire en privé.")) return;
  sb.from("blocages").insert({ bloque: id }).then(function (r) { if (r.error) { toast("Blocage impossible. Réessayez."); return; } load("blocages"); toast(nm + " est bloqué."); });
}
var VAT = 0; /* heure de la dernière lecture réussie des alertes */
function store(t, rows) {
  rows = rows || [];
  /* signalements des ports : ceux de l'autre région ne sont pas mélangés (codes n-, b- et m- = Trois-Lacs) */
  if (t === "places" || t === "avis_ports" || t === "carbu" || t === "misealeau") rows = rows.filter(function (x) { return /^[nbm]-/.test(x.port || "") === (LAC_ID !== "leman"); });
  if (t === "salon" || t === "messages") rows.forEach(function (m) { if (m.audio) m.txt = DE_ ? "Sprachnachricht" : "Message vocal"; });
  if (t === "blocages") { BL = rows.map(function (r) { return r.bloque; }); return; }
  if (t === "profils") { var o = {}; rows.forEach(function (r) { o[r.id] = r; }); P = o; }
  else if (t === "alertes") { sosCheck(rows); A = rows; VAT = Date.now(); } else if (t === "ouverts") O = rows; else if (t === "messages") M = rows.slice().reverse(); else if (t === "salon") SL = rows.slice().reverse(); else if (t === "likes") LK = rows;
  else if (t === "avis") AV = rows; else if (t === "votes") VO = rows; else if (t === "places") PL = rows; else if (t === "avis_ports") APO = rows; else if (t === "carbu") CB = rows; else if (t === "misealeau") MW = rows; else if (t === "carnet") CK = rows; else if (t === "sortie_likes") SLK = rows;
  else if (t === "meteo_obs") { MO = rows; if (cur() === "loueur" && typeof lrWxDraw === "function") lrWxDraw(); }
  else if (t === "webcams") { camsSet(rows); try { localStorage.setItem("nc-webcams", JSON.stringify(rows)); } catch (e) {} }
  else if (t === "escales") { ES = rows; try { localStorage.setItem(ESK, JSON.stringify(rows)); } catch (e) {} }
  else if (t === "restos") RU = rows; else if (t === "epaves") EP = rows; else if (t === "annonces") AN = rows; else if (t === "locations") { LO = rows; if (LOUEUR && typeof lrFleetDraw === "function") lrFleetDraw(); }
  else if (t === "partenaires") PA = rows;
  else if (t === "sorties") SO = rows; else if (t === "sortie_inscrits") SI = rows;
  if (t === "sorties" || t === "sortie_inscrits" || t === "alertes") badgesSoon();
  else if (t === "amities") FS = rows;
  else if (t === "evenements") EV = rows;
  else if (t === "photos") PH = rows; else if (t === "sauvetages") SC = rows;
  else if (t === "reglages") { var g = {}; rows.forEach(function (r) { g[r.k] = r.v; }); REG = g; try { bulShow(); } catch (e) {} applyBanner(); renderNw(); renderSondage(); try { renderCamHome(); } catch (e) {} if ($("modWel") && document.activeElement !== $("modWel")) $("modWel").value = welText(); }
}
var pending = {}, reloadT = {};
/* réseau coupé (29 déc. 2026) : ce qui n'a pas pu se charger (ECH) est redemandé au retour du réseau, profil compris.
   PFU = compte dont la fiche a vraiment été lue. Tant qu'elle ne l'est pas, le membre n'est jamais pris pour un nouveau.
   Sa propre fiche est gardée sur son téléphone (nc-moi), effacée à la déconnexion. */
var ECH = {}, PFU = null, PFOK = false;
function pfAtt() { return real() && !P[uid] && PFU !== uid; }
function nbMb() { return PFOK ? Object.keys(P).length : 0; }
function moiGarde() { if (real() && P[uid]) ls("nc-moi", JSON.stringify(P[uid])); }
function moiPose() { if (!real() || P[uid]) return; try { var o = JSON.parse(ls("nc-moi") || "null"); if (o && o.id === uid) P[uid] = o; } catch (e) {} }
function rattrape() {
  if (!sb || document.hidden || navigator.onLine === false) return;
  if (uid && ADMU !== uid) admCheck();
  Object.keys(ECH).forEach(function (t) { load(t); });
}
setInterval(rattrape, 10000);
function pasReseau() { toast(L2("Pas de réseau pour l'instant. Réessayez dans un moment.", "Zurzeit kein Netz. Versuchen Sie es gleich nochmals.")); }
function load(t, again) {
  if (!sb) return Promise.resolve();
  var qui = uid, q = Q[t](); if (!q) { store(t, []); return Promise.resolve(); }
  return q.then(function (r) {
    if (qui !== uid && t === "profils") return; /* réponse d'avant un changement de compte */
    /* liste vide pour un membre : la connexion n'est pas encore rétablie, ce n'est pas un nouveau membre */
    if (t === "profils" && !r.error && real() && !(r.data || []).length) r = { error: { message: "profils vides" }, status: 0 };
    /* jeton de connexion expiré (téléphone resté en veille) : on le renouvelle et on réessaie une fois */
    if (r.error && !again && (r.status === 401 || /jwt|expired/i.test(r.error.message || ""))) return sb.auth.refreshSession().catch(function () {}).then(function () { return load(t, true); });
    if (r.error) ECH[t] = 1;
    else {
      delete ECH[t]; store(t, r.data);
      if (t === "profils") { PFOK = true; moiGarde(); if (PFU !== uid) { PFU = uid; if (cur() === "profil") fillProfile(); } }
    }
    renderAll();
    if (GOBOT && Date.now() - GOBOT < 10000 && cur() === "ponton" && !SEL) setTimeout(function () { window.scrollTo(0, document.body.scrollHeight); }, 60);
  });
}
function reload(t) { clearTimeout(reloadT[t]); reloadT[t] = setTimeout(function () { load(t); }, 250); }
var channel = null;
/* ----- présence : qui a l'appli ouverte en ce moment (aucune position, seulement le compte) ----- */
var PRES = null, ONLINE = {}, ACTIFS = 0, ACTIFT = 0;
function presJoin() {
  if (!sb || !real() || PRES) return;
  PRES = sb.channel("nc-presence", { config: { presence: { key: uid } } });
  PRES.on("presence", { event: "sync" }, function () { var st = PRES.presenceState(); ONLINE = {}; Object.keys(st).forEach(function (k) { ONLINE[k] = 1; }); presSub(); presDots(); });
  PRES.subscribe(function (st) { if (st === "SUBSCRIBED" && !document.hidden) PRES.track({ t: Date.now() }); if (st === "CHANNEL_ERROR" || st === "TIMED_OUT") { var c = PRES; PRES = null; try { sb.removeChannel(c); } catch (e) {} setTimeout(presJoin, 5000); } });
}
function presLeave() { if (PRES) { try { sb.removeChannel(PRES); } catch (e) {} PRES = null; ONLINE = {}; presDots(); } }
document.addEventListener("visibilitychange", function () { if (!PRES) return; if (document.hidden) PRES.untrack(); else PRES.track({ t: Date.now() }); });
/* appli reprise après une pause (Play Store) : on compte aussi la visite du jour, pour ne pas relancer à tort un membre actif */
document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible" && Date.now() - ACTIFT > 2 * 36e5) actifsLoad(); });
function actifsLoad() { if (!sb || !real()) return; ACTIFT = Date.now(); sb.rpc("nc_actif").then(function (r) { if (typeof r.data === "number") { ACTIFS = r.data; presSub(); } }); }
/* sous-titre du chat : « en ligne » seulement à partir de 3 personnes, sinon les actifs du jour */
function presSub() {
  var S = $("waSub"); if (!S) return;
  var on = Object.keys(ONLINE).length, nm = nbMb(), eau = typeof openNow === "function" ? openNow().length : 0, parts = [];
  S.textContent = "";
  if (on >= 3) { S.appendChild(el("i", "wa-live")); parts.push(on + " en ligne"); }
  else if (ACTIFS >= 2) parts.push(ACTIFS + " actifs aujourd'hui");
  if (nm) parts.push(nm + " membre" + (nm > 1 ? "s" : ""));
  if (eau) parts.push(eau + " sur l'eau");
  if (cptNC()) { S.textContent = ""; S.appendChild(el("b", "cpt-nc", "Vous écrivez en tant que Nauticonnect")); return; }
  if (parts.length && LAC_ID !== "leman") S.appendChild(document.createTextNode("Nauticonnect : ")); /* membres de toute l'appli, pas de ce lac seulement */
  S.appendChild(document.createTextNode(parts.length ? parts.join(" · ") : "Le chat des plaisanciers du Léman"));
}
/* point vert sur la photo des membres en ligne (messages privés, amis) */
function presDots() {
  var st = $("presCss"); if (!st) { st = document.createElement("style"); st.id = "presCss"; document.head.appendChild(st); }
  var ids = Object.keys(ONLINE).filter(function (k) { return k !== uid && /^[0-9a-f-]{36}$/.test(k); });
  st.textContent = ids.length ? ids.map(function (k) { return '#v-ponton .wa-pane:not(#paneSalon) [data-u="' + k + '"]'; }).join(",") + "{position:relative;overflow:visible}" + ids.map(function (k) { return '#v-ponton .wa-pane:not(#paneSalon) [data-u="' + k + '"]::after'; }).join(",") + '{content:"";position:absolute;right:-1px;bottom:-1px;width:28%;height:28%;min-width:10px;min-height:10px;border-radius:50%;background:#2ecc71;box-shadow:0 0 0 3px var(--bg)}' : "";
}
function subscribeAll() {
  if (!sb) return;
  if (channel) sb.removeChannel(channel);
  channel = sb.channel("nauticonnect-" + Date.now());
  Object.keys(Q).forEach(function (t) { channel.on("postgres_changes", { event: "*", schema: "public", table: t === "likes" ? "salon_likes" : t }, function () { reload(t); }); });
  var me_ = channel;
  channel.subscribe(function (st) {
    if (me_ !== channel) return;
    if (st === "CHANNEL_ERROR" || st === "TIMED_OUT" || st === "CLOSED") { clearTimeout(resubT); resubT = setTimeout(function () { if (me_ === channel) subscribeAll(); }, 4000); }
  });
}
/* le téléphone coupe la connexion en veille : à chaque retour dans l'appli, on rattrape et on se reconnecte */
var resubT = null;
function catchUp() {
  if (!sb || document.hidden) return;
  ["salon", "likes", "messages", "amities", "alertes"].forEach(function (t) { delete ECH[t]; load(t); }); rattrape();
  if (!channel || channel.state !== "joined") subscribeAll();
}
document.addEventListener("visibilitychange", catchUp); window.addEventListener("focus", catchUp); window.addEventListener("online", catchUp); window.addEventListener("pageshow", catchUp);
/* filet de sécurité : sur le chat, on vérifie toutes les 15 s */
setInterval(function () { if (sb && !document.hidden && cur() === "ponton") { load("salon"); load("messages"); load("likes"); } }, 15000);
function loadAll() { loadBadges(); return Promise.all(Object.keys(Q).map(load)); }
setInterval(function () { if (sb && !document.hidden) { load("ouverts"); load("places"); load("alertes"); } }, 120000);

/* chargement élégant : formes grises animées en attendant les données */
function skel(n, label) { var w = el("div", "sk-box"); w.setAttribute("aria-label", label || "Chargement"); for (var i = 0; i < (n || 3); i++) w.appendChild(el("span", "sk sk-l" + (i % 3))); return w; }
/* tirer vers le bas pour actualiser (comme toutes les applis) */
(function () {
  var y0 = 0, x0 = 0, d = 0, on = false, busy = false, ind = null, MAX = 90, TRIG = 64;
  function bar() { if (!ind) { ind = document.createElement("div"); ind.id = "ncPtr"; ind.innerHTML = '<span class="ptr-c"></span>'; document.body.appendChild(ind); } return ind; }
  function scrolledInner(t) { while (t && t !== document.body) { if (t.scrollTop > 0 && t.scrollHeight > t.clientHeight + 2) return true; t = t.parentElement; } return false; }
  document.addEventListener("touchstart", function (e) {
    if (busy || e.touches.length > 1 || window.scrollY > 0 || document.querySelector(".ph-ov") || scrolledInner(e.target) || e.target.closest("input,textarea,select,.wa-sw,.rmap,svg,.mapbox")) { on = false; return; }
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; d = 0; on = true;
  }, { passive: true });
  document.addEventListener("touchmove", function (e) {
    if (!on) return; var dy = e.touches[0].clientY - y0, dx = Math.abs(e.touches[0].clientX - x0);
    if (dy <= 0 || dx > dy || window.scrollY > 0) { if (d) { d = 0; bar().style.transform = ""; } return; }
    d = Math.min(MAX, dy * .5); var b = bar(); b.className = d >= TRIG ? "go" : ""; b.style.transform = "translate(-50%," + (d - 50) + "px) rotate(" + d * 4 + "deg)";
  }, { passive: true });
  document.addEventListener("touchend", function () {
    if (!on) return; on = false; var b = bar();
    if (d < TRIG) { b.style.transform = ""; b.className = ""; d = 0; return; }
    busy = true; b.className = "spin"; b.style.transform = "translate(-50%,24px)";
    try { navigator.vibrate && navigator.vibrate(10); } catch (e) {}
    var v = cur(), jobs = [];
    try { if (sb) jobs.push(loadAll()); } catch (e) {}
    try { if (v === "" || v === "accueil" || v === "meteo") { lacAt = 0; loadWind(true); loadLac(); } } catch (e) {}
    try { if (v === "loueur" && typeof lrRefresh === "function") lrRefresh(); if (v === "location" && typeof resaMine === "function") resaMine(); } catch (e) {}
    Promise.race([Promise.all(jobs), new Promise(function (r) { setTimeout(r, 6000); })]).catch(function () {}).then(function () {
      setTimeout(function () { b.className = "done"; b.style.transform = ""; busy = false; d = 0; try { renderAll(); } catch (e) {} }, 350);
    });
  });
})();

/* ---------------- navigation ---------------- */
var VIEWS = ["accueil", "compte", "profil", "panne", "ponton", "avis", "ports", "meteo", "webcams", "restos", "epaves", "vitesse", "noeuds", "boussole", "carnet", "aide", "annonces", "location", "evenements", "admin", "loueur", "suivi", "quiz", "regles", "clubs", "bateau"].concat(PRIX_ON ? ["prix"] : [], SORTIES_ON ? ["sorties"] : []);
var NEEDS_AUTH = { bateau: 1, loueur: 1, profil: 1, admin: 1, location: 1, annonces: 1, vitesse: 1, epaves: 1, noeuds: 1, prix: 1, webcams: 1 }; /* webcams réservées aux membres depuis le 17 déc. 2026 (webcam du Bouveret) */
var WHYV = {
  location: "La location de bateaux chez les loueurs du lac est réservée aux membres. Créez votre compte gratuit pour voir les bateaux et contacter les loueurs.",
  annonces: "Les petites annonces (vente, troc, dons) sont réservées aux membres. Créez votre compte gratuit pour les voir.",
  vitesse: "Le compteur de vitesse est réservé aux membres. Créez votre compte gratuit pour l'utiliser.",
  epaves: "La carte des épaves du Léman est réservée aux membres. Créez votre compte gratuit pour la découvrir.",
  webcams: "Les webcams du Léman sont réservées aux membres. Créez votre compte gratuit pour voir l'état du lac en direct.",
  noeuds: "Le guide des nœuds marins est réservé aux membres. Créez votre compte gratuit pour y accéder.",
  prix: "Les prix du lac (hivernage, chantiers, places) sont partagés entre membres. Créez votre compte gratuit pour les voir et comparer."
};
function cur() { var h = location.hash.slice(1); if (h.indexOf("suivi=") === 0) { SVCODE = decodeURIComponent(h.slice(6)).toUpperCase(); return "suivi"; } if (h.indexOf("club=") === 0) return "clubs"; if (h.indexOf("bateau=") === 0) return "bateau"; if (/^(ma-vitrine|vitrine=|rabais=)/.test(h)) { if (!real()) ls("nc-vt-ret", Date.now() + "|" + h.slice(0, 40)); return "location"; } return VIEWS.indexOf(h) < 0 ? "accueil" : h; }
var authReady = false;
function authDone() { if (authReady) return; authReady = true; try { route(); } catch (e) { showErr(e); } try { sosReprise(); } catch (e) { showErr(e); } }
function goAuth(ret, why) { try { sessionStorage.setItem("nc-ret", ret || cur()); sessionStorage.setItem("nc-why", why || ""); } catch (e) {} location.hash = "compte"; }
/* Consulter = libre. Participer (publier, voter, aider, notifications) = compte gratuit */
function memberOk(msgEl, why) {
  if (!sb) { if (msgEl) msgEl.textContent = "L'appli n'est pas encore configurée."; return false; }
  if (real()) return true;
  goAuth(cur(), why); return false;
}
function requireProfile(msgEl, why) {
  if (!sb) { if (msgEl) msgEl.textContent = "L'appli n'est pas encore configurée."; return false; }
  if (!real()) { goAuth(cur(), why); return false; }
  if (pfAtt()) { pasReseau(); rattrape(); return false; }
  if (!me()) { try { sessionStorage.setItem("nc-ret", cur()); } catch (e) {} location.hash = "profil"; toast("Choisissez d'abord votre prénom"); return false; }
  return true;
}
/* Fonctions ouvertes à tous : sans compte, on crée en silence une session invité */
var guestBusy = false;
function guestOk(retry, msgEl) {
  if (!sb) { if (msgEl) msgEl.textContent = "L'appli n'est pas encore configurée."; return false; }
  if (preview() && viewAs === "invite") { toast("Mode aperçu invité : action désactivée."); return false; }
  if (uid) return true;
  if (guestBusy) return false; guestBusy = true;
  sb.auth.signInAnonymously().then(function (r) {
    guestBusy = false;
    if (r.error || !r.data || !r.data.session) { var t = "Action impossible pour le moment. Réessayez dans un instant."; if (msgEl) { msgEl.className = "err"; msgEl.textContent = t; } else toast(t); return; }
    onSession(r.data.session, "SIGNED_IN"); retry();
  }).catch(function () { guestBusy = false; toast("Pas de connexion internet ?"); });
  return false;
}
var prevView = "accueil", lastView = "accueil";
var GOBOT = 0, ALGO = null; /* aller tout en bas de la discussion dès que les messages sont chargés (ouverture depuis une notification) */
function route() {
  /* liens des notifications : #salon (salon, en bas) et #pv=ID (conversation privée) */
  var rh = location.hash.slice(1);
  if (rh === "salon" || rh.indexOf("pv=") === 0) {
    var pid = rh === "salon" ? "" : rh.slice(3).replace(/[^0-9a-f-]/gi, "");
    if (pid && pid !== uid) { openWith = pid; ls("nc-open", pid); waTab = "prive"; ls("nc-watab", "prive"); }
    else { openWith = null; ls("nc-open", ""); waTab = "salon"; ls("nc-watab", "salon"); }
    GOBOT = Date.now();
    try { history.replaceState(pid ? { nc: "thr", t: "prive" } : null, "", "#ponton"); } catch (e) { location.hash = "ponton"; return; }
  }
  /* « X est sur l'eau » → onglet Sur l'eau ; demande d'ami → onglet Amis */
  if (rh === "eau" || rh === "amis") { openWith = null; ls("nc-open", ""); waTab = rh; ls("nc-watab", rh); try { history.replaceState(null, "", "#ponton"); } catch (e) { location.hash = "ponton"; return; } }
  /* rappel « Toujours sur l'eau ? » → onglet Sur l'eau, et on vérifie s'il est rentré */
  if (rh === "retour") { openWith = null; ls("nc-open", ""); waTab = "eau"; ls("nc-watab", "eau"); setTimeout(rnRetour, 300); try { history.replaceState(null, "", "#ponton"); } catch (e) { location.hash = "ponton"; return; } }
  /* alerte SOS ou signalement → écran SOS, sur la carte de cette alerte */
  if (rh.indexOf("alerte=") === 0) { ALGO = { id: rh.slice(7).replace(/[^0-9]/g, ""), t: Date.now() }; try { history.replaceState(null, "", "#panne"); } catch (e) { location.hash = "panne"; return; } }
  var h = cur(); if (h !== lastView) { prevView = lastView; lastView = h; if (SEL) selEnd(true); if (typeof RM === "object") for (var rk in RM) if (RM[rk]) RM[rk]._ncFit = 0; } /* cartes : retour sur le Léman entier à chaque ouverture de rubrique */
  if (h !== "compte" && prevView === "compte") { try { sessionStorage.removeItem("nc-why"); } catch (e) {} }
  /* au démarrage, la connexion enregistrée n'est pas encore relue : on attend avant de décider (sinon l'écran de connexion clignote, 18 déc. 2026) */
  if (NEEDS_AUTH[h] && !real() && sb && !authReady) { VIEWS.forEach(function (v) { var e = $("v-" + v); if (e) e.hidden = true; }); return; }
  if (NEEDS_AUTH[h] && !real() && sb) { goAuth(h, rh.indexOf("rabais=") === 0 ? "Créez votre compte gratuit pour obtenir le geste du loueur." : rh === "ma-vitrine" ? "Créez votre compte gratuit pour préparer votre vitrine de loueur." : WHYV[h]); return; }
  if (h === "admin" && !realAdmin && sb) { if (uid) { location.hash = "profil"; return; } }
  if (h === "ponton" && !chSt() && typeof waTab !== "undefined" && waTab !== "salon" && !openWith) chPushTab(waTab);
  VIEWS.forEach(function (v) { var e = $("v-" + v); if (e) e.hidden = v !== h; });
  Array.prototype.forEach.call($("nav").querySelectorAll("a[data-v]"), function (a) { a.classList.toggle("on", a.dataset.v === h); });
  if (h === "profil") fillProfile();
  if (h === "compte" && authMode !== "reset") setAuthMode(real() ? "in" : preview() ? "up" : uid && !guest ? "in" : authMode);
  if (h === "ponton") markRead();
  if (h === "webcams") wcFromHash();
  renderAll(); window.scrollTo(0, 0); heroStart();
  if (h === "ponton" && GOBOT && waTab !== "salon" && !SEL) setTimeout(function () { window.scrollTo(0, document.body.scrollHeight); }, 300);
  if (h === "ponton" && waTab === "salon" && !SEL) { slBottom(true); setTimeout(function () { if (cur() === "ponton" && waTab === "salon") window.scrollTo(0, document.body.scrollHeight); }, 600); } /* le salon s'ouvre sur les derniers messages */
  if (h === "boussole") bsEnter(); else bsLeave();
  if (h === "loueur") lrEnter(); else clearInterval(lrTimer);
  if (h === "suivi") svEnter();
  vue(h === "ponton" ? "ponton:" + waTab : h);
}
/* écran d'ouverture : l'en-tête avec le chat en démo, puis bouton « Entrer » */
function enterApp() {
  var h = $("hero"); if (!h || !h.classList.contains("splash")) return;
  try { sessionStorage.setItem("nc-in", "1"); } catch (e) {}
  h.classList.remove("splash"); h.classList.add("compact"); document.documentElement.classList.remove("splashing"); window.scrollTo(0, 0);
}
$("enterBtn").onclick = enterApp;
/* Chat › Amis : listes « Mes amis » et « Tous les membres » repliées, on touche pour les ouvrir */
var FOLD = { am: false, mb: false, se: false };
function foldUI() {
  var a = $("amAllH"), m = $("mbHead"); if (!a || !m) return;
  var srch = !!(($("mbSearch") || {}).value || "").trim(), mo = FOLD.mb || srch;
  var se = $("amSentH"); se.classList.toggle("open", FOLD.se); se.setAttribute("aria-expanded", FOLD.se ? "true" : "false"); $("amSent").style.display = FOLD.se ? "" : "none";
  a.classList.toggle("open", FOLD.am); a.setAttribute("aria-expanded", FOLD.am ? "true" : "false"); $("amList").style.display = FOLD.am ? "" : "none";
  m.classList.toggle("open", mo); m.setAttribute("aria-expanded", mo ? "true" : "false"); ["mbChips", "mbHint", "mbList"].forEach(function (id) { $(id).style.display = mo ? "" : "none"; });
}
function foldKey(k) { return function (e) { if (e.type === "keydown" && e.key !== "Enter" && e.key !== " ") return; if (e.type === "keydown") e.preventDefault(); FOLD[k] = !FOLD[k]; foldUI(); }; }
$("amSentH").onclick = foldKey("se"); $("amSentH").onkeydown = foldKey("se"); $("amAllH").onclick = foldKey("am"); $("amAllH").onkeydown = foldKey("am"); $("mbHead").onclick = foldKey("mb"); $("mbHead").onkeydown = foldKey("mb");
/* écran d'entrée (photo + se connecter / créer un compte / découvrir) */
setTimeout(function () { try { nceLive(); if ($("ncEntry") && !$("ncEntry").hidden) vue("entree"); } catch (e) {} }, 400);
function nceClose() { var n = $("ncEntry"); if (n && !n.hidden) { n.classList.add("out"); setTimeout(function () { n.hidden = true; n.classList.remove("out"); }, 300); } if ($("ncIntro").hidden) document.documentElement.classList.remove("splashing"); }
var NCESK = false; /* « Regarder d'abord » : l'accueil ne redemande pas tout de suite un compte (26 déc. 2026) */
$("nceSkip").onclick = function () { vue("entree:sans-compte"); NCESK = true; if ($("joinBar")) $("joinBar").hidden = true; nceClose(); };
$("ncEntry").onclick = function (e) { if (e.target === this) $("nceSkip").onclick(); }; /* toucher l'appli derrière = regarder d'abord */
/* retour dans l'appli (sans la fermer) : pas d'écran d'intro, on reprend directement là où on était.
   Exception (déc. 2026) : 1re ouverture du jour d'un membre connecté, après plus d'une heure d'absence
   (ex. appli laissée en arrière-plan la nuit) → le phare revient 2,5 s avec « Bonjour <prénom> ».
   Jamais si une alerte ou un message privé vient d'être ouvert depuis une notification. */
function ncMorning(away) {
  try {
    var i = $("ncIntro"), dj = new Date().toDateString(), h = location.hash.slice(1);
    if (!i || !real() || away < 36e5 || ls("nc-intro-j") === dj) return;
    if (/^(alerte|pv=|sos)/.test(h)) return;
    ls("nc-intro-j", dj); $("nciHi").hidden = true; if (window.ncHi) ncHi();
    i.classList.remove("out"); i.hidden = false; document.documentElement.classList.add("splashing");
    setTimeout(function () { i.classList.add("out"); setTimeout(function () { i.hidden = true; i.classList.remove("out"); if ($("ncEntry").hidden) document.documentElement.classList.remove("splashing"); }, 400); }, 2500);
  } catch (e) {}
}
/* retour dans l'appli (sans la fermer) : pas d'écran d'intro, on reprend directement là où on était */
var bgAt = 0;
document.addEventListener("visibilitychange", function () {
  if (document.hidden) { bgAt = Date.now(); return; }
  ncMorning(bgAt ? Date.now() - bgAt : 0);
  if (sb && bgAt && Date.now() - bgAt > 60000) { try { loadAll(); } catch (e) {} } /* retour après plus d'une minute : on recharge les données (nouveaux membres, messages…) */
});
Array.prototype.forEach.call(document.querySelectorAll("#ncEntry [data-am]"), function (a) { a.onclick = function () { authMode = a.dataset.am; try { sessionStorage.setItem("nc-ret", "accueil"); } catch (e) {} nceClose(); }; });
window.addEventListener("hashchange", enterApp);
window.addEventListener("hashchange", route);

/* ---------------- géographie commune ---------------- */
var Z = LAC_BOITE.Z;
function alpha(a, b) { return String(a || "").localeCompare(String(b || ""), "fr", { sensitivity: "base" }); }
Z.sort(function (a, b) { return a[2] - b[2]; });
function ZA() { return Z.slice().sort(function (a, b) { return alpha(a[0], b[0]); }); } /* ports par ordre alphabétique pour les listes */
var OUT = LAC_BOITE.OUT;
var TOWNS = LAC_BOITE.TOWNS;
function X(o) { return (o - 6.14) * 808.5; } function Y(a) { return (46.54 - a) * 1165.5; }
var NS = "http://www.w3.org/2000/svg";
function baseMap(s, labels) {
  s.textContent = "";
  function mk(t, a, st) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (st) e.setAttribute("style", st); s.appendChild(e); return e; }
  mk("polygon", { points: OUT.map(function (q) { return X(q[0]).toFixed(0) + "," + Y(q[1]).toFixed(0); }).join(" ") }, "fill:var(--ac);fill-opacity:.18;stroke:var(--ac);stroke-width:2");
  if (labels) TOWNS.forEach(function (r) { var t = mk("text", { x: X(r[1]), y: Y(r[2]) + r[3], "text-anchor": r[4], "font-size": 15 }, "fill:var(--mu)"); t.textContent = r[0]; });
  return mk;
}
function svgPoint(s, e) { var r = s.getBoundingClientRect(); return { lon: 6.14 + ((e.clientX - r.left) / r.width * 680) / 808.5, lat: 46.54 - ((e.clientY - r.top) / r.height * 410) / 1165.5 }; }
/* carte détaillée (webcams, restos) */
var SHORE = LAC_BOITE.SHORE;
function X2(lo) { return 30 + (lo - 6.13) * 0.689 * 680; } function Y2(la) { return 20 + (46.54 - la) * 680; }
function svgEl(t, a, p) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; }
function detailedLake(svg) {
  svg.textContent = "";
  svgEl("path", { class: "lakefill", d: "M" + SHORE.map(function (p) { return X2(p[1]).toFixed(1) + "," + Y2(p[0]).toFixed(1); }).join(" L") + "Z" }, svg);
  svg.setAttribute("viewBox", "16 16 408 254");
  return svgEl("g", {}, svg);
}
function mapsSearch(q) { return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(q); }

/* ================= COMPTE ================= */
var authMode = "up";
/* connexion avec Google (déc. 2026) : un geste, pas de mot de passe ; un compte existant avec la même adresse Gmail est retrouvé */
function ncGoogle(b) {
  if (!sb) { toast("Connexion Google impossible pour le moment."); return; } b.disabled = true;
  sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: "select_account" } } }).then(function (r) {
    if (r && r.error) { b.disabled = false; toast("Connexion Google impossible pour le moment. Réessayez ou utilisez votre e-mail."); }
  }, function () { b.disabled = false; toast("Connexion Google impossible pour le moment."); });
}
if ($("auGoogle")) $("auGoogle").onclick = function () { ncGoogle(this); };
/* page d'entrée : Google directement ; un compte existant arrive sur l'accueil, un nouveau sur son profil */
if ($("nceGoogle")) $("nceGoogle").onclick = function () { try { sessionStorage.setItem("nc-ret", "accueil"); } catch (e) {} ncGoogle(this); };
function setAuthMode(m) {
  authMode = m;
  Array.prototype.forEach.call($("auTabs").children, function (b) { b.classList.toggle("on", b.dataset.m === m); });
  var reset = m === "reset";
  $("auTabs").hidden = reset;
  if ($("auGoogleW")) $("auGoogleW").hidden = reset;
  $("auTitle").textContent = reset ? "Nouveau mot de passe" : m === "up" ? "Rejoindre l'équipage" : "Bon retour à bord";
  $("auLead").textContent = reset ? "Choisissez votre nouveau mot de passe." : m === "up" ? "Gratuit. Il vous permet d'écrire sur le Ponton, de recevoir l'alerte vaudaire, d'aider en cas de panne, de profiter des offres membres chez les restos partenaires et de partager vos bons plans. La météo, les cartes et les infos restent libres d'accès." : "Connectez-vous avec votre e-mail.";
  var why = ""; try { why = sessionStorage.getItem("nc-why") || ""; } catch (e) {}
  var W = $("auWhy"); W.hidden = reset || !why || real(); W.textContent = why;
  $("auGo").textContent = reset ? "Enregistrer le mot de passe" : m === "up" ? "Créer mon compte" : "Me connecter";
  $("auPassL").textContent = m === "in" ? "Mot de passe" : "Mot de passe (8 caractères min.)";
  $("auPass").autocomplete = m === "in" ? "current-password" : "new-password";
  $("auEmail").parentNode.querySelector('label[for="auEmail"]').hidden = reset; $("auEmail").hidden = reset;
  $("auForgot").hidden = m !== "in"; if (m !== "in") $("auOtp").hidden = true; if ($("auSup") && m === "reset") $("auSup").hidden = true;
  $("auMsg").textContent = ""; $("auMsg").className = "err";
  if (real() && !reset) { $("auMsg").className = "okm"; $("auMsg").textContent = "Vous êtes connecté."; }
}
Array.prototype.forEach.call($("auTabs").children, function (b) { b.onclick = function () { setAuthMode(b.dataset.m); }; });
function authErr(e) {
  var m = (e && e.message) || "";
  if (/Invalid login/i.test(m)) return "E-mail ou mot de passe incorrect.";
  if (/Email not confirmed/i.test(m)) return "Votre compte n'est pas encore activé : entrez le code reçu par e-mail.";
  if (/Database error/i.test(m)) return "Cette adresse a déjà un compte : utilisez « J'ai déjà un compte ».";
  if (/already registered/i.test(m)) return "Cette adresse a déjà un compte : utilisez « J'ai déjà un compte ».";
  if (/Password should/i.test(m)) return "Mot de passe trop court (8 caractères minimum).";
  if (/rate limit/i.test(m)) return "Trop de tentatives : réessayez dans quelques minutes.";
  return "Erreur : " + (m || "réessayez.");
}
$("auGo").onclick = function () {
  if (preview()) { toast("Mode aperçu : revenez en mode admin pour vous connecter."); return; }
  var m = $("auMsg"); m.className = "err"; m.textContent = "";
  if (!sb) { m.textContent = "L'appli n'est pas encore configurée (fichier config.js)."; return; }
  var em = $("auEmail").value.trim(), pw = $("auPass").value;
  if (authMode !== "reset" && !/^\S+@\S+\.\S+$/.test(em)) { m.textContent = "Adresse e-mail invalide."; return; }
  if (pw.length < 8) { m.textContent = "Mot de passe : 8 caractères minimum."; return; }
  $("auGo").disabled = true;
  /* inscription : un code à 6 chiffres est envoyé par e-mail, le compte n'est activé qu'avec ce code (déc. 2026) */
  var p = authMode === "up" ? sb.auth.signUp({ email: em, password: pw, options: { emailRedirectTo: location.origin + location.pathname } }).then(function (r) {
      if (!r.error && r.data && r.data.user && !r.data.session && Array.isArray(r.data.user.identities) && !r.data.user.identities.length) return { error: { message: "User already registered" } };
      return r;
    })
    : authMode === "in" ? sb.auth.signInWithPassword({ email: em, password: pw })
    : sb.auth.updateUser({ password: pw });
  p.then(function (r) {
    if (r.error && authMode === "reset" && (r.error.code === "same_password" || /different from the old/i.test(r.error.message || ""))) { toast("C'est déjà votre mot de passe actuel · rien à changer"); authMode = "in"; location.hash = "profil"; return; }
    if (r.error && authMode === "in" && /not confirmed/i.test(r.error.message || "")) { supShow(em, true); return; }
    if (r.error) { m.textContent = authErr(r.error); return; }
    if (authMode === "up" && !r.data.session) { supShow(em, false); return; }
    if (authMode === "reset") { toast("Mot de passe modifié"); authMode = "in"; location.hash = "profil"; }
    $("auPass").value = "";
  }).catch(function () { m.textContent = "Pas de connexion internet ?"; }).then(function () { $("auGo").disabled = false; });
};
/* activation du compte par code (inscription) */
var supT = null, SUPEM = "";
function supLock(sec) {
  var b = $("auSupRe"), t0 = Date.now(); clearInterval(supT); b.disabled = true;
  function tick() { var r = sec - Math.floor((Date.now() - t0) / 1000); if (r <= 0) { clearInterval(supT); b.disabled = false; b.textContent = "Renvoyer le code"; } else b.textContent = "Renvoyer le code dans " + r + " s"; }
  tick(); supT = setInterval(tick, 1000);
}
function supShow(em, resend) {
  SUPEM = em; $("auSup").hidden = false; $("auSupCode").value = ""; $("auSupMsg").textContent = ""; $("auMsg").textContent = "";
  $("auSupTx").textContent = (resend ? "Votre compte n'est pas encore activé. " : "") + "Code à 6 chiffres envoyé à " + em + ". Pas reçu ? Regardez dans les indésirables (spams).";
  if (resend) supResend(true); else supLock(60);
  setTimeout(function () { try { $("auSup").scrollIntoView({ block: "center" }); $("auSupCode").focus(); } catch (e) {} }, 80);
}
function supResend(quiet) {
  var em = SUPEM || $("auEmail").value.trim(), m = $("auSupMsg");
  if (!em) return; $("auSupRe").disabled = true;
  sb.auth.resend({ type: "signup", email: em }).then(function (r) {
    var lim = r.error && (r.error.status === 429 || /rate|after \d+ seconds/i.test(r.error.message || "")), sec = lim ? (+((r.error.message || "").match(/after (\d+) seconds/) || [])[1] || 60) : 60;
    if (r.error && !lim) { $("auSupRe").disabled = false; m.className = "err"; m.textContent = "Envoi impossible pour l'instant, réessayez dans un moment."; return; }
    supLock(sec); if (!quiet) { m.className = "okm"; m.textContent = lim ? "Un code vient déjà d'être envoyé : patientez un instant." : "Nouveau code envoyé."; }
  }).catch(function () { $("auSupRe").disabled = false; m.className = "err"; m.textContent = "Pas de connexion internet ?"; });
}
$("auSupRe").onclick = function () { supResend(false); };
$("auSupGo").onclick = function () {
  var em = SUPEM || $("auEmail").value.trim(), code = $("auSupCode").value.replace(/\D/g, ""), m = $("auSupMsg"), b = $("auSupGo");
  m.className = "err";
  if (code.length < 6) { m.textContent = "Tapez le code à 6 chiffres reçu par e-mail."; return; }
  b.disabled = true; m.className = "mu"; m.textContent = "Vérification…";
  sb.auth.verifyOtp({ email: em, token: code, type: "signup" }).then(function (r) {
    if (r.error) throw r.error;
    clearInterval(supT); $("auSup").hidden = true; $("auSupCode").value = ""; $("auPass").value = ""; m.textContent = ""; toast("Compte activé · bienvenue à bord !");
  }).catch(function (e) {
    var t = (e && e.message) || "";
    m.className = "err"; m.textContent = /expired|invalid|token/i.test(t) ? "Code incorrect ou expiré. Vérifiez-le, ou demandez un nouveau code." : "Ça n'a pas marché. Réessayez dans un instant.";
  }).then(function () { b.disabled = false; });
};
/* mot de passe oublié : un seul envoi par minute, bouton bloqué avec compte à rebours */
var fgT = null;
function fgLock(sec) {
  var b = $("auForgot"), t0 = Date.now(); clearInterval(fgT); b.disabled = true;
  (function tick() { var r = sec - Math.floor((Date.now() - t0) / 1000); if (r <= 0) { clearInterval(fgT); b.disabled = false; b.textContent = "Renvoyer l'e-mail"; return; } b.textContent = "Renvoyer l'e-mail dans " + r + " s"; })();
  fgT = setInterval(function () { var r = sec - Math.floor((Date.now() - t0) / 1000); if (r <= 0) { clearInterval(fgT); $("auForgot").disabled = false; $("auForgot").textContent = "Renvoyer l'e-mail"; } else $("auForgot").textContent = "Renvoyer l'e-mail dans " + r + " s"; }, 1000);
}
/* changer son mot de passe une fois connecté (sans e-mail) */
$("pPass").onclick = function () { if (!real()) return; location.hash = "compte"; setTimeout(function () { setAuthMode("reset"); $("auPass").value = ""; try { $("auPass").focus(); } catch (e) {} }, 60); };
$("auForgot").onclick = function () {
  var em = $("auEmail").value.trim(), m = $("auMsg"), b = $("auForgot");
  if (!/^\S+@\S+\.\S+$/.test(em)) { m.className = "err"; m.textContent = "Indiquez d'abord votre e-mail ci-dessus."; return; }
  if (b.disabled) return; b.disabled = true;
  sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname }).then(function (r) {
    var lim = r.error && (r.error.status === 429 || /rate|after \d+ seconds/i.test(r.error.message || "")), sec = lim ? (+((r.error.message || "").match(/after (\d+) seconds/) || [])[1] || 60) : 60;
    if (r.error && !lim) { b.disabled = false; m.className = "err"; m.textContent = authErr(r.error); return; }
    m.className = "okm"; m.textContent = lim ? "Un e-mail vient déjà d'être envoyé à " + em + ". Ouvrez-le (pensez aux spams) ou patientez avant d'en redemander un." : "E-mail envoyé à " + em + ". Ouvrez-le et touchez le lien une seule fois, puis choisissez votre nouveau mot de passe. Pas reçu ? Regardez dans les spams ou l'onglet « Promotions ».";
    fgLock(sec); $("auOtp").hidden = false; $("auCode").value = ""; $("auOtpMsg").textContent = "";
  }).catch(function () { b.disabled = false; m.className = "err"; m.textContent = "Pas de connexion internet ?"; });
};
/* réinitialisation par code : marche même si le lien de l'e-mail s'ouvre ailleurs que dans l'appli */
$("auOtpGo").onclick = function () {
  var em = $("auEmail").value.trim(), code = $("auCode").value.replace(/\D/g, ""), pw = $("auNew").value, m = $("auOtpMsg"), b = $("auOtpGo");
  m.className = "err";
  if (!/^\S+@\S+\.\S+$/.test(em)) { m.textContent = "Indiquez votre e-mail tout en haut."; return; }
  if (code.length < 6) { m.textContent = "Tapez le code à 6 chiffres reçu par e-mail."; return; }
  if (pw.length < 8) { m.textContent = "Le nouveau mot de passe doit faire au moins 8 caractères."; return; }
  b.disabled = true; m.className = "mu"; m.textContent = "Vérification…";
  sb.auth.verifyOtp({ email: em, token: code, type: "recovery" }).then(function (r) {
    if (r.error) throw r.error;
    return sb.auth.updateUser({ password: pw });
  }).then(function (r) {
    var same = r && r.error && (r.error.code === "same_password" || /different from the old/i.test(r.error.message || ""));
    if (r && r.error && !same) throw r.error;
    $("auOtp").hidden = true; $("auNew").value = ""; $("auCode").value = ""; toast(same ? "C'est déjà votre mot de passe actuel · vous êtes connecté" : "Mot de passe modifié · vous êtes connecté"); authMode = "in"; location.hash = "";
  }).catch(function (e) {
    var t = (e && e.message) || "";
    m.className = "err"; m.textContent = /expired|invalid|token/i.test(t) ? "Code incorrect ou expiré. Vérifiez-le, ou redemandez un e-mail." : /password/i.test(t) ? "Mot de passe refusé : choisissez-en un autre (8 caractères min.)." : "Ça n'a pas marché. Réessayez dans un instant.";
  }).then(function () { b.disabled = false; });
};
/* lien de l'e-mail déjà utilisé ou expiré : message clair au lieu d'une page muette */
(function () {
  var h = location.hash + "&" + location.search; if (!/error_code=|error=access_denied/.test(h)) return;
  var exp = /otp_expired|expired|invalid/i.test(decodeURIComponent(h));
  try { history.replaceState(null, "", location.pathname + "#compte"); } catch (e) { location.hash = "compte"; }
  setTimeout(function () {
    if (location.hash !== "#compte") location.hash = "compte";
    setAuthMode("in"); var m = $("auMsg"); m.className = "err";
    m.textContent = exp ? "Ce lien a déjà servi ou a expiré (il ne marche qu'une fois et pendant 1 heure). Tapez votre e-mail puis « Mot de passe oublié ? » pour en recevoir un nouveau." : "Le lien n'a pas fonctionné. Tapez votre e-mail puis « Mot de passe oublié ? » pour en recevoir un nouveau.";
    $("auForgot").hidden = false;
  }, 600);
})();
var ADMU = null; /* compte dont les droits ont vraiment été lus */
function admCheck() {
  var q = uid; sb.from("admins").select("uid").eq("uid", q).then(function (r) { if (q !== uid) return; if (!r.error) ADMU = q; realAdmin = !!(r.data && r.data.length); if (realAdmin) ls("nc-adm", "1"); else if (!r.error) lacTestLoad(); applyView(); if (realAdmin) load("photos"); renderAll(); });
}
function onSession(s, ev) {
  try { wxAlLoad(); } catch (e) {}
  var was = uid; session = s; uid = s ? s.user.id : null; guest = !!(s && s.user && s.user.is_anonymous);
  if (ev === "PASSWORD_RECOVERY") { NC_RECOV = false; location.hash = "compte"; setAuthMode("reset"); }
  if (uid !== was) {
    PFU = null; moiPose();
    LACT = []; isAdmin = false; realAdmin = false; presLeave(); typLeave(); ACTIFS = 0; ACTIFT = 0; if (s) setTimeout(function () { if (real()) { presJoin(); typJoin(); actifsLoad(); } }, 1500);
    LOUEUR = null; if (uid) lrLoad(); ADMU = null; if (uid) admCheck();
    subscribeAll(); loadAll().then(function () { pushRefresh();
      if (real() && cur() === "compte" && authMode !== "reset") {
        var ret = ""; try { ret = sessionStorage.getItem("nc-ret") || ""; sessionStorage.removeItem("nc-ret"); sessionStorage.removeItem("nc-why"); } catch (e) {}
        location.hash = me() ? (ret && ret !== "compte" ? ret : "") : (ret === "ponton" ? "ponton" : "profil");
      }
      /* retour de Google : nouveau membre sans profil → on l'amène sur son profil (choisir un pseudo) ; sinon là où il voulait aller */
      else if (real() && ev === "SIGNED_IN" && s && s.user && s.user.app_metadata && s.user.app_metadata.provider === "google") {
        var rt = ""; try { rt = sessionStorage.getItem("nc-ret") || ""; sessionStorage.removeItem("nc-ret"); sessionStorage.removeItem("nc-why"); } catch (e) {}
        if (pfAtt()) return; if (!me()) location.hash = "profil"; else if (rt && rt !== "compte" && rt !== "accueil") location.hash = rt;
      }
    });
  }
  renderAll();
}

/* ================= PROFIL ================= */
var o0 = el("option", 0, "— choisir —"); o0.value = ""; $("pPort").appendChild(o0);
ZA().forEach(function (z) { var o = el("option", 0, z[0]); o.value = z[0]; $("pPort").appendChild(o); });
/* port déjà enregistré mais absent de la liste (autre région) : il y est ajouté, sinon la case serait vide et l'enregistrement l'effacerait (31 déc. 2026) */
function pfPort(v) {
  var S = $("pPort"), x = S.querySelector("option[data-plus]"); if (x) S.removeChild(x);
  S.value = v || ""; if (!v || S.value === v) return;
  var o = el("option", 0, v); o.value = v; o.dataset.plus = "1"; S.insertBefore(o, S.children[1] || null); S.value = v;
}
function pfClose() { if (prevView && prevView !== "profil" && prevView !== "compte") location.hash = prevView === "accueil" ? "" : prevView; else location.hash = ""; }
$("pfClose").onclick = pfClose;
function fillProfile() {
  drawPfPhoto(); var vb = $("vpBox"); if (vb) { vb.hidden = !me(); if (vpGo && me()) { vpGo = false; $("notifCard").open = true; vpOpen(); setTimeout(function () { try { vb.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {} }, 250); } }
  var pp = me(), at = pfAtt(); $("accFiche").open = !pp && !at; $("pfLead").hidden = !!pp || at; pfIdDraw();
  var p = me(); $("pfTitle").textContent = p || at ? "Mon profil" : "Créez votre profil";
  $("pSave").textContent = p || at ? "Mettre à jour" : "Rejoindre l'équipage";
  if (p) { $("pPseudo").value = p.pseudo || ""; $("pBoat").value = p.bateau || ""; $("pType").value = p.type || ""; PACT = actsOf(p); pfPort(p.port); $("pImm").value = p.immat || ""; } actDraw();
  var svl = $("svLink"); if (svl) svl.hidden = !ls("nc-sv-id");
  $("pEmail").textContent = session ? "Connecté avec " + session.user.email : "";
  $("pMsg").textContent = "";
}
/* carte d'identité en haut du profil */
function pfIdDraw() {
  var p = me(); $("pfName").textContent = p ? p.pseudo || "Membre" : pfAtt() ? L2("Votre compte", "Ihr Konto") : "Nouveau membre";
  var sm = $("accFicheSum"); sm.textContent = "";
  if (!p) sm.textContent = pfAtt() ? L2("Votre profil s'affiche dès que le réseau répond.", "Ihr Profil erscheint, sobald das Netz antwortet.") : "À remplir pour rejoindre le chat";
  else { var l1 = [p.bateau, actTxt(p)].filter(Boolean).join(" · "), l2 = p.port ? "Port d'attache : " + p.port : ""; if (!l1 && !l2) sm.textContent = "Profil à compléter"; [l1, l2].forEach(function (x) { if (x) sm.appendChild(el("span", "pfl", x)); }); }
  /* chiffres du membre : amis, avis sur les ports, sorties du carnet (déc. 2026) */
  var st = $("pfStats"); if (!st) { st = el("div", "pfstats"); st.id = "pfStats"; $("pfName").parentNode.appendChild(st); }
  if (p && uid) { var n1 = friendIds().length, n2 = APO.filter(function (a) { return a.auteur === uid; }).length, n3 = (typeof CK === "object" && CK ? CK : []).filter(function (x) { return x.auteur === uid; }).length;
    st.textContent = n1 + " ami" + (n1 > 1 ? "s" : "") + " · " + n2 + " avis · " + n3 + " sortie" + (n3 > 1 ? "s" : ""); st.hidden = false; } else st.hidden = true;
  $("pfEdit").hidden = !p; $("pfEdit").textContent = $("accFiche").open ? "Fermer" : "Modifier";
}
$("pfEdit").onclick = function () { var d = $("accFiche"); d.open = !d.open; pfIdDraw(); if (d.open) setTimeout(function () { try { d.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {} }, 100); };
/* choix de l'activité en gros boutons (remplit le champ Type) */
var ACTS = [["Bateau à moteur", "Bateau à moteur"], ["Voilier", "Voilier"], ["Jet / semi-rigide", "Jet / semi-rigide"], ["Voile légère", "Voile légère (dériveur, catamaran)"], ["Paddle / planche", "Planche / paddle"], ["Kayak / canoë", "Kayak / canoë"], ["Kite / wing", "Kite / wing / planche à voile"], ["Aviron", "Aviron"], ["Sans bateau", "Sans bateau (équipier, passager)"], ["Je loue des bateaux", "Je loue des bateaux"], ["Autre", "Autre"]];
var NOHULL = ["Planche / paddle", "Kayak / canoë", "Kite / wing / planche à voile", "Aviron", "Sans bateau (équipier, passager)", "Je loue des bateaux"];
var PACT = [];
function actDraw() {
  var G = $("pAct"); if (!G) return;
  if (!G.firstChild) ACTS.forEach(function (a) { var b = el("button", 0, a[0]); b.type = "button"; b.dataset.v = a[1]; b.onclick = function () { var i = PACT.indexOf(a[1]); if (i >= 0) PACT.splice(i, 1); else PACT.push(a[1]); $("pType").value = PACT[0] || ""; actDraw(); }; G.appendChild(b); });
  /* plusieurs choix possibles : la première activité choisie est la principale (affichée sous le pseudo) */
  Array.prototype.forEach.call(G.children, function (b) { var i = PACT.indexOf(b.dataset.v); b.classList.toggle("on", i >= 0); b.classList.toggle("main", i === 0 && PACT.length > 1); });
  var nh = PACT.length > 0 && PACT.every(function (t) { return NOHULL.indexOf(t) >= 0; }); $("pBoatW").hidden = nh && !$("pBoat").value; $("pImmW").hidden = nh && !$("pImm").value;
}
/* provenance du nouveau membre (invitation, qr, partage, play-store, direct) : visible seulement par l'admin */
function noteOrigine() { try { sb.rpc("noter_origine", { s: ls("nc-src") || (ls("nc-twa") ? "play-store" : "direct") }).then(function () {}); } catch (e) {} }
$("pSave").onclick = function () {
  var m = $("pMsg"); m.className = "err"; m.textContent = "";
  if (!real()) { goAuth("profil"); return; }
  if (pfAtt()) { m.textContent = L2("Votre profil n'est pas encore chargé. Réessayez dès que le réseau revient.", "Ihr Profil ist noch nicht geladen. Versuchen Sie es, sobald das Netz zurück ist."); rattrape(); return; } /* ne jamais écraser une fiche existante */
  var ps = $("pPseudo").value.trim(), bt = $("pBoat").value.trim();
  if (ps.length < 2) { m.textContent = "Indiquez un prénom ou un pseudo (2 caractères min.)."; return; }
  var taken = Object.keys(P).some(function (k) { return k !== uid && norm(P[k].pseudo) === norm(ps) && norm(P[k].bateau) === norm(bt); });
  if (taken) { m.textContent = bt ? "Ce pseudo est déjà pris avec ce nom de bateau. Changez de pseudo." : "Ce pseudo est déjà pris. Ajoutez une initiale (ex. Julien B.) ou le nom de votre bateau."; return; }
  var first = !me();
  var d = { id: uid, pseudo: ps, bateau: bt, type: PACT[0] || "", autres: PACT.slice(1), port: $("pPort").value, immat: $("pImm").value.trim().toUpperCase(), maj: nowIso() };
  $("pSave").disabled = true;
  sb.from("profils").upsert(d).then(function (r) {
    if (r.error) { m.textContent = /réservé à l'appli/.test(r.error.message) ? "Ce nom est réservé à l'appli. Choisissez un autre prénom ou pseudo." : "Enregistrement impossible : " + r.error.message; return; }
    if (first) noteOrigine();
    P[uid] = Object.assign({}, P[uid], d); moiGarde(); m.className = "okm"; m.textContent = first ? "Bienvenue à bord, " + ps + " !" : "Fiche mise à jour.";
    renderAll();
    var ret = ""; try { ret = sessionStorage.getItem("nc-ret") || ""; sessionStorage.removeItem("nc-ret"); sessionStorage.removeItem("nc-why"); } catch (e) {}
    if (first) setTimeout(function () { nfEtape(function () { welcome(ret); }); }, 600);
    else if (ret) setTimeout(function () { location.hash = ret !== "profil" ? ret : "ponton"; }, 900);
    else { toast("Fiche mise à jour"); $("accFiche").open = false; setTimeout(pfIdDraw, 0); }
  }).then(function () { $("pSave").disabled = false; });
};
$("pLogout").onclick = function () {
  /* sans réseau, le serveur ne peut pas fermer la session : on le dit, au lieu d'afficher « Déconnecté » à tort (29 déc. 2026) */
  var non = function () { toast(L2("Pas de réseau : vous restez connecté. Réessayez plus tard.", "Kein Netz: Sie bleiben angemeldet. Versuchen Sie es später."), 5000); }, b = $("pLogout"), id = uid;
  if (navigator.onLine === false) { non(); return; }
  b.disabled = true;
  sb.auth.getSession().then(function (r) { if (r.error) throw r.error; return mySub ? sb.from("push_abos").delete().eq("endpoint", mySub.endpoint) : null; })
    .then(function (r) { if (r && r.error && isNetErr(r.error.message)) throw r.error; if (r) { mySub = null; myAbo = null; } return sb.auth.signOut({ scope: "local" }); /* cet appareil seulement */ })
    /* session déjà fermée depuis un autre appareil ou navigateur : supabase-js rend une erreur et garde le membre connecté ; on la retire du téléphone (30 déc. 2026) */
    .then(function (r) { return r && r.error && r.error.name === "AuthSessionMissingError" ? sb.auth._removeSession() : r; })
    .then(function (r) { if (r && r.error) throw r.error; cptOubli(id); cloVider(); ls("nc-moi", ""); brOubli(id); spOubli(id); location.hash = ""; nceShow(); toast("Déconnecté. À bientôt sur l'eau !"); })
    .catch(non).then(function () { b.disabled = false; });
};
/* après la déconnexion : retour sur l'écran d'entrée (Google, e-mail, créer un compte, découvrir) (déc. 2026) */
function nceShow() { var n = $("ncEntry"); if (!n) return; n.classList.remove("out"); n.hidden = false; document.documentElement.classList.add("splashing"); window.scrollTo(0, 0); try { nceLive(); } catch (e) {} }
var delStep = 0;
/* efface tous les fichiers d'un dossier privé (états des lieux), page par page */
function prvPurge(dir, bac) {
  bac = bac || "prives";
  return sb.storage.from(bac).list(dir, { limit: 1000 }).then(function (r) {
    var f = (r.data || []).filter(function (x) { return x.id; }).map(function (x) { return dir + "/" + x.name; });
    return f.length ? sb.storage.from(bac).remove(f).then(function () { return f.length === 1000 ? prvPurge(dir, bac) : null; }) : null;
  }).catch(function () {});
}
/* efface les photos et la signature des états des lieux d'une location */
function edlPurge(locId) {
  return sb.from("suivi_edl").select("photos,signature").eq("loc", locId).then(function (r) {
    var f = []; (r.data || []).forEach(function (e) { (e.photos || []).forEach(function (p) { f.push(p.p); }); if (e.signature) f.push(e.signature); });
    return f.length ? sb.storage.from("prives").remove(f) : null;
  }).catch(function () {});
}
$("pDelete").onclick = function () {
  var m = $("pDelMsg");
  if (!delStep) { delStep = 1; $("pDelete").textContent = "Confirmer : tout supprimer définitivement"; m.textContent = "Votre fiche, vos messages, alertes, avis, annonces, photos et, si vous êtes loueur, vos locations et états des lieux seront effacés. Touchez encore pour confirmer."; return; }
  $("pDelete").disabled = true; m.textContent = "Suppression…";
  sb.storage.from("photos").list(uid, { limit: 1000 }).then(function (r) {
    var files = (r.data || []).map(function (f) { return uid + "/" + f.name; });
    return files.length ? sb.storage.from("photos").remove(files) : null;
  }).then(function () { return LOUEUR && LRUID === uid ? prvPurge("edl/" + uid) : null; })
    .then(function () { return prvPurge(uid + "/edl"); })
    .then(function () { return prvPurge(uid + "/spots"); })
    .then(function () { return prvPurge(uid, "vocaux"); })
    .then(function () { return prvPurge(uid, "bateau"); })
    .then(function () { return sb.rpc("supprimer_mon_compte"); }).then(function (r) {
    if (r && r.error) throw r.error;
    ls("nc-moi", ""); brOubli(uid); spOubli(uid, true); return sb.auth.signOut();
  }).then(function () { location.hash = ""; toast("Compte supprimé."); })
    .catch(function (e) { m.textContent = "Suppression impossible : " + ((e && e.message) || "réessayez."); $("pDelete").disabled = false; });
};

/* ================= ACCUEIL ================= */
/* coordonnées façon carnet de bord sous le titre : port d'attache du membre, sinon le Léman */
function dms(v, pos, neg) { var a = Math.abs(v), d = Math.floor(a), m = Math.round((a - d) * 60); if (m === 60) { d++; m = 0; } return d + "°" + ("0" + m).slice(-2) + "′" + (v >= 0 ? pos : neg); }
function renderCoord() {
  var e = $("heroCoord"); if (!e) return;
  var p = me(), z = p && p.port ? Z.filter(function (x) { return x[0] === p.port; })[0] : null;
  var lat = z ? z[1] : 46.45, lon = z ? z[2] : 6.55, nom = z ? z[0].replace(/\s*\((F|CH)\)\s*$/, "") : "Le Léman";
  var de = window.NC_LANG === "de", dt = new Date().toLocaleDateString(de ? "de-CH" : "fr-CH", { weekday: "long", day: "numeric", month: "long" });
  e.textContent = (de && nom === "Le Léman" ? "Léman" : nom) + " · " + dt; /* texte simple, sans coordonnées ni majuscules (déc. 2026) */
}
function renderChip() {
  renderCoord();
  var c = $("meChip"), p = me(); c.textContent = "";
  if (p) { c.className = "me"; c.href = "#profil"; c.appendChild(putPhoto(el("span", "av", initial(uid)), uid)); c.appendChild(el("span", 0, p.pseudo)); }
  else if (real()) { c.className = "me new"; c.href = "#profil"; c.textContent = "Mon profil"; }
  else { c.className = "me new"; c.href = "#compte"; c.textContent = "Se connecter"; }
}
var AVC = ["#f29a5b", "#9fe3c4", "#a9c8f5", "#f5d07a", "#e9a8d0", "#c7b8f5"];
function openNow() { var l = Date.now() - 2 * 36e5; return O.filter(function (x) { return ts(x.maj) > l; }); }
/* visites sans compte : bandeau d'invitation dès la 1re visite (déc. 2026 ; avant : à partir de la 3e journée) */
(function () { var d = new Date().toISOString().slice(0, 10); if (ls("nc-vday") !== d) { ls("nc-vday", d); ls("nc-visits", String((+ls("nc-visits") || 0) + 1)); } })();
function renderJoinBar(nm) {
  var J = $("joinBar"); if (!J) return;
  var later = +ls("nc-join-later") || 0;
  J.hidden = !sb || real() || NCESK || Date.now() - later < 3 * 864e5;
  if (J.hidden) return;
  $("joinTxt").textContent = nm >= 10 ? "Rejoignez les " + nm + " plaisanciers du Léman" : "Rejoignez les plaisanciers du Léman";
}
/* ===== fenêtres automatiques (23 déc. 2026) : une seule par visite (nouvelle visite = appli rouverte ou 6 h plus tard), les autres attendent la prochaine fois.
   Un visiteur sans compte n'en voit aucune, sauf l'invitation à s'inscrire, après une minute et deux rubriques ouvertes. Les SOS ne passent pas par ici. */
var POPT = 0;
function popFree() {
  var t = POPT; try { t = Math.max(t, +sessionStorage.getItem("nc-pop") || 0); } catch (e) {}
  if (real() && !me()) return false; /* inscription pas terminée : on ne dérange pas */
  if (cur() === "panne" || ls("nc-sos-att")) return false; /* jamais par-dessus le bouton SOS, ni pendant une alerte en attente */
  return Date.now() - t > 216e5 && !document.hidden && !document.querySelector(".ph-ov,.ann-ov") && !($("ncEntry") && !$("ncEntry").hidden);
}
function popMark() { POPT = Date.now(); try { sessionStorage.setItem("nc-pop", String(POPT)); } catch (e) {} }
var JSV = {}, JST = 0;
var JSI = setInterval(function () {
  if (!sb || real() || preview()) { JST = 0; return; }
  if (document.hidden || ($("ncEntry") && !$("ncEntry").hidden)) return;
  var v = cur(); if (v !== "accueil" && v !== "compte") JSV[v] = 1;
  if (++JST < 60 || Object.keys(JSV).length < 2 || v === "compte" || v === "panne" || !popFree()) return;
  clearInterval(JSI); joinSheet();
}, 1000);
function joinSheet() {
  if (Date.now() - (+ls("nc-join-sheet") || 0) < 3 * 864e5) return;
  popMark();
  ls("nc-join-sheet", String(Date.now()));
  var md = modal("Bienvenue sur Nauticonnect"), bx = md.bx;
  bx.appendChild(el("p", "mu", "Avec un compte gratuit, vous profitez de tout :"));
  var u = el("ul", "js-list");
  [["Le Ponton", "Discutez avec les plaisanciers du Léman"], ["Entraide en cas de panne", "Les membres proches sont prévenus"], ["Alerte vaudaire et vent", "Directement sur votre téléphone"], ["Offres membres", "Chez les restos partenaires au bord du lac"]].forEach(function (t) { var li = el("li"); li.appendChild(el("b", 0, t[0])); li.appendChild(el("span", 0, t[1])); u.appendChild(li); });
  bx.appendChild(u);
  var go = el("a", "btn", "Créer mon compte gratuit"); go.href = "#compte"; go.onclick = function () { md.close(); }; bx.appendChild(go);
  var lt = el("button", "linkb js-later", "Plus tard"); lt.onclick = md.close; bx.appendChild(lt);
}
/* annonce unique : les vidéos explicatives (déc. 2026) — une seule fois par appareil */
setTimeout(function vidAnn() {
  if (ls("nc-vid-ann") || preview()) return;
  if (!real() || !popFree() || location.hash === "#compte" || cur() === "panne") { setTimeout(vidAnn, 20000); return; }
  popMark();
  ls("nc-vid-ann", "1");
  var md = modal(DE_ ? "Neu: die Erklärvideos" : "Nouveau : les vidéos explicatives"), bx = md.bx;
  var im = el("img", "va-img"); im.src = "videos/marin-tatoue.png"; im.alt = ""; bx.appendChild(im);
  bx.appendChild(el("p", "va-t", DE_ ? "5 Videos von 30 Sekunden, um den Léman besser zu kennen:" : "5 vidéos de 30 secondes pour mieux connaître le Léman :"));
  var u = el("ul", "js-list");
  (DE_ ? ["Die Sturmwarnleuchten", "Die Vaudaire", "Wer hat Vortritt?", "Die 300-m-Uferzone", "Der Klampenschlag"] : ["Les feux d'avis de tempête", "La vaudaire", "Qui a la priorité ?", "La bande des 300 m", "Le nœud de taquet"]).forEach(function (t) { u.appendChild(el("li", 0, t)); });
  bx.appendChild(u);
  bx.appendChild(el("p", "mu", DE_ ? "Wo? Im Wetter, direkt unter « Windwarnungen ». (Videos auf Französisch)" : "Où ? Dans Météo, juste sous « Alertes vent »."));
  var go = el("a", "btn", DE_ ? "Videos ansehen" : "Voir les vidéos"); go.href = "#meteo"; go.onclick = function () { md.close(); setTimeout(function () { var b = $("vidList"); if (b) { b.scrollIntoView({ block: "center" }); vidList(); } }, 500); }; bx.appendChild(go);
  var lt = el("button", "linkb js-later", DE_ ? "Später" : "Plus tard"); lt.onclick = md.close; bx.appendChild(lt);
}, 6000);
/* demande d'avis Play Store (30 déc. 2026) : membres dans l'appli Play seulement, dès le 5e jour d'utilisation, au retour sur l'accueil après avoir consulté une rubrique.
   Deux fois au plus dans la vie de l'appareil (« Plus tard » = une seule relance, 30 jours après). Jamais pendant un SOS ou une alerte météo. nc-avis : "" | date du 1er affichage | "fin" */
try { if (document.referrer.indexOf("android-app://ch.nauticonnect.app") === 0) sessionStorage.setItem("nc-play", "1"); } catch (e) {}
var AVPV = cur();
function avisOk() {
  var play = false, v = ls("nc-avis"); try { play = sessionStorage.getItem("nc-play") === "1"; } catch (e) {}
  if (!play || v === "fin" || (v && Date.now() - +v < 30 * 864e5) || (+ls("nc-visits") || 0) < 5) return false;
  if (!real() || preview() || !popFree() || cur() !== "accueil" || navigator.onLine === false) return false;
  if (!WX || !WX.st) return false; /* météo pas chargée : on ne sait pas s'il y a une alerte, on attend */
  return !activeAlerts().length && !(wxAlertsCalc() || []).length;
}
window.addEventListener("hashchange", function () {
  var de = AVPV; AVPV = cur();
  if (AVPV !== "accueil" || /^(accueil|panne|compte|profil)$/.test(de)) return;
  setTimeout(function () { try { if (avisOk()) avisAsk(); } catch (e) {} }, 1200);
});
function avisAsk() {
  popMark(); ls("nc-avis", ls("nc-avis") ? "fin" : String(Date.now()));
  var md = modal(L2("Nauticonnect vous est utile ?", "Ist Nauticonnect nützlich für Sie?"), null, true), bx = md.bx;
  bx.appendChild(el("p", "av-p", L2("Un avis sur le Play Store aide les autres à nous trouver.", "Eine Bewertung im Play Store hilft anderen, uns zu finden.")));
  var r = el("div", "av-r"), go = el("a", "btn", L2("Donner mon avis", "Bewerten")), lt = el("button", "btn g", L2("Plus tard", "Später"));
  go.href = "https://play.google.com/store/apps/details?id=ch.nauticonnect.app"; go.target = "_blank"; go.rel = "noopener";
  go.onclick = function () { ls("nc-avis", "fin"); setTimeout(md.close, 300); };
  lt.type = "button"; lt.onclick = md.close;
  r.appendChild(go); r.appendChild(lt); bx.appendChild(r);
}
/* bandeau « conditions du moment » sur l'accueil : port du membre (ou Le Bouveret), vent de la balise la plus proche, eau du lac */
var CONDNOW = null;
/* ===== écran d'entrée vivant (déc. 2026) : le lac en ce moment + le marin qui parle ===== */
var DE_ = window.NC_LANG === "de";
function nceLive() {
  var E = $("ncEntry"); if (!E || E.hidden) return;
  var L = $("nceLive"), c = typeof CONDNOW === "object" && CONDNOW ? CONDNOW : null;
  /* 22 déc. 2026 : l'écran d'entrée montre trois raisons de s'inscrire ; le lac en direct ne les remplace que si une alerte est en cours */
  var W3 = $("nceWhy"); W3.hidden = !!(c && c.al); L.hidden = true;
  if (c && c.al) {
    L.textContent = "";
    L.appendChild(el("small", 0, DE_ ? "Der See jetzt" : "Le lac en ce moment"));
    var r = el("div", "nce-lr");
    var v = el("span", "nce-v"); v.appendChild(el("b", 0, String(c.s))); v.appendChild(el("i", 0, (DE_ ? "Knoten" : "nœuds") + (c.d != null ? " " + dirTxt(c.d) : ""))); r.appendChild(v);
    if (c.w != null) { var w = el("span", "nce-v"); w.appendChild(el("b", 0, String(Math.round(c.w * 10) / 10).replace(".", ",") + "°")); w.appendChild(el("i", 0, DE_ ? "Wasser" : "eau")); r.appendChild(w); }
    var pl = el("span", "nce-p"); pl.appendChild(el("b", 0, c.pn)); pl.appendChild(el("i", 0, c.q)); r.appendChild(pl);
    L.appendChild(r); L.classList.toggle("warn", c.al || c.s >= 16); L.hidden = false;
  }
}
function condRender() {
  var A = $("condHome"); if (!A) return;
  if (!WX && navigator.onLine !== false) { A.hidden = false; A.classList.add("cond-sk"); $("condW").textContent = ""; $("condW").style.background = ""; $("condT").textContent = ""; $("condS").textContent = ""; return; }
  A.classList.remove("cond-sk");
  if (!WX || WX.err || !WX.st || typeof BAL === "undefined" || !BAL || !BAL.forEach) { A.hidden = !!(WX && (WX.err || !WX.st)); return; }
  var pn = portMoi(), z = Z.filter(function (q) { return q[0] === pn; })[0] || Z.filter(function (q) { return q[0] === "Le Bouveret"; })[0]; if (!z) { A.hidden = true; return; }
  var best = -1, bd = 1e9; BAL.forEach(function (b, i) { var d = Math.pow(b.la - z[1], 2) + Math.pow((b.lo - z[2]) * .69, 2); if (d < bd && WX.st[i] && WX.st[i].now) { bd = d; best = i; } });
  if (best < 0) { A.hidden = true; return; }
  var v = WX.st[best].now, s = Math.round(v.s || 0), g = Math.round(Math.max(v.g || 0, v.s || 0));
  var q = s < 5 ? "lac calme" : s < 10 ? "petite brise" : s < 16 ? "bonne brise" : s < 22 ? "vent fort, prudence" : "tempête, restez au port";
  var al = typeof wxAlertsCalc === "function" ? (wxAlertsCalc() || []) : []; if (al.length && al[0] && al[0].t) q = al[0].t;
  var w = LAC_ID !== "leman" ? eauLac(z) : null; if (LAC_ID === "leman" && LAC && LAC.temp && LAC.temp.length) { var zone = z[2] > 6.75 ? "Haut-Lac" : z[2] < 6.36 ? "Petit-Lac" : "Grand-Lac"; w = LAC.temp.filter(function (t) { return t.n && t.n.indexOf(pn.split(" ")[0]) >= 0; })[0] || LAC.temp.filter(function (t) { return t.n && t.n.indexOf(zone) >= 0; })[0] || LAC.temp[0]; }
  CONDNOW = { pn: pn.replace(/ \(F\)$/, ""), s: s, al: al.length > 0, d: v.d, g: g, q: q, w: w ? w.t : null }; $("condW").textContent = s; $("condW").style.background = knCol(s);
  $("condT").textContent = pn.replace(/ \(F\)$/, "") + " · " + s + (s > 1 ? " nœuds" : " nœud") + (v.d != null ? " " + dirTxt(v.d) : "") + (g >= s + 4 ? " · rafales " + g : "");
  /* température de l'eau en grosse pastille à droite (8 déc. 2026) ; sans donnée, la pastille est cachée */
  $("condS").textContent = q; var WT = $("condWt");
  if (WT) { WT.hidden = !w; if (w) $("condWtV").textContent = String(Math.round(w.t * 10) / 10).replace(".", ",") + "°"; }
  A.classList.toggle("warn", s >= 16 || al.length > 0); A.hidden = false;
  condMap(best);
  try { nceLive(); } catch (e) {}
}
/* mini-carte du lac dans le bandeau : une pastille de couleur par balise, ton port entouré */
function condMap(best) {
  var M = $("condMap"); if (!M || typeof SHORE === "undefined") return;
  M.textContent = ""; $("condHome").classList.add("hasmap");
  svgEl("path", { d: "M" + SHORE.map(function (p) { return X2(p[1]).toFixed(0) + "," + Y2(p[0]).toFixed(0); }).join(" L") + "Z", fill: "#9CCBEA", stroke: "#6FAED8", "stroke-width": 2 }, M);
  var top = -1, tv = -1;
  BAL.forEach(function (b, i) { if (b.hide || !WX.st[i] || !WX.st[i].now) return; var k = Math.round(WX.st[i].now.s || 0); if (k > tv) { tv = k; top = i; }
    var c = svgEl("circle", { cx: X2(b.lo).toFixed(0), cy: Y2(b.la).toFixed(0), r: i === best ? 13 : 11, stroke: i === best ? "#0E2A3B" : "#fff", "stroke-width": i === best ? 5 : 4 }, M); c.style.fill = knCol(k); });
  var mn = Math.max(1, Math.round((Date.now() - WX.at) / 6e4)), x = $("condX");
  if (x) x.textContent = (top >= 0 && tv >= 8 && top !== best ? "Plus fort : " + BAL[top].n + " " + tv + " nœuds · " : "") + "Mis à jour il y a " + (mn < 60 ? mn + " min" : Math.round(mn / 60) + " h");
}
function renderHome() {
  renderChip(); loadWind(); loadLac(); condRender();
  Array.prototype.forEach.call(document.querySelectorAll("a.tile"), function (a) { a.classList.toggle("locked", !!NEEDS_AUTH[a.getAttribute("href").slice(1)] && !real()); }); var ph = document.querySelector(".p-how"); if (ph) ph.hidden = !!me();
  var op = openNow();
  var nm = nbMb(); $("stMembers").textContent = !sb ? "–" : nm; $("stMembers").classList.toggle("sk-in", !!sb && !nm); $("stMembers").nextElementSibling.textContent = nm === 1 ? "membre" : "membres"; $("stOpen").textContent = sb ? op.length : "–"; if ($("stOpenW")) $("stOpenW").hidden = !!sb && !op.length; if ($("stCnt")) $("stCnt").hidden = !sb || nm < 50; if ($("phcFoot")) $("phcFoot").hidden = !sb || nm < 50; /* déc. 2026 : nombre de membres affiché à partir de 50 */ /* « 0 sur l'eau » masqué : plus accueillant en hiver */
  renderFav(); renderSbWarn(); renderJoinBar(nm); renderSondage(); if ($("phcInv")) $("phcInv").hidden = !real(); renderNudge(); renderQuiz(); homeUne();
  var HS = $("heroStat"); HS.hidden = !sb || !nm; HS.textContent = ""; HS.appendChild(el("b", 0, String(nm))); HS.appendChild(document.createTextNode(" plaisancier" + (nm > 1 ? "s" : "") + " inscrit" + (nm > 1 ? "s" : "")));
  if (op.length) { HS.appendChild(el("i")); HS.appendChild(el("b", 0, String(op.length))); HS.appendChild(document.createTextNode(" sur l\u2019eau")); }
  var N = $("pNow"); N.textContent = "";
  var fo = real() ? friendIds().filter(function (id) { return P[id] && onWater(id); }) : [];
  fo.slice(0, 3).forEach(function (id, i) { var a = el("span", 0, initial(id)); a.style.background = AVC[i % AVC.length]; N.appendChild(putPhoto(a, id)); });
  if (!fo.length) N.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H9l-5 4z"/></svg>';
  renderPontonHome();
  $("pmT").textContent = fo.length === 1 ? ((P[fo[0]] && P[fo[0]].pseudo) || "Un ami") + " est sur le lac" : fo.length ? fo.length + " amis sur le lac" : "Le Ponton";
  var c = $("ctaMain"), p = me();
  var fUp = $("rnOpen").checked || $("rnFr").checked;
  $("flagChip").hidden = !p; $("flagChip").classList.toggle("up", fUp);
  $("flagChipT").textContent = "Rencontrer des amis";
  $("flagChipS").textContent = fUp ? "Vous êtes sur la carte, " + rnLeft() : rnMode() === "ami" && ls("nc-rn-mode") ? "Visible par vos amis sur la carte" : "Visible 2 h sur la carte";
  c.textContent = !p ? "Rejoindre l'équipage" : "Rencontrer des amis"; c.href = p ? "#ponton" : real() ? "#profil" : "#compte";
  var n = activeAlerts().length; $("alertPill").hidden = !n; $("alertPill").textContent = n + " alerte" + (n > 1 ? "s" : "") + " active" + (n > 1 ? "s" : "");
  veHome();
  var u = unread() + pendingIn().length; $("msgChip").hidden = !u; $("unreadHome").textContent = u; $("unreadNav").hidden = !u; $("unreadNav").textContent = u;
  if ($("avCount")) $("avCount").textContent = AV.length ? AV.length + " avis · donner le vôtre ›" : "Donner mon avis ›";
  if (real() && !$("ncEntry").hidden) nceClose();
  if (real() && P[uid] && P[uid].pseudo) ls("nc-pseudo", String(P[uid].pseudo).split(" ")[0]);
  Array.prototype.forEach.call(document.querySelectorAll('a[href="#sorties"],#nwInGo option[value="sorties"]'), function (a) { a.hidden = !SORTIES_ON; });
  $("phBtn").hidden = !isAdmin; $("nwAdm").hidden = !isAdmin; renderNw();
  var pq = isAdmin ? PH.filter(function (p) { return !pub(p); }).length : 0, hm = $("homeMod");
  hm.hidden = !pq; hm.textContent = pq + " photo" + (pq > 1 ? "s" : "") + " à vérifier ›";
}
/* ===== accueil : le Ponton en vedette (déc. 2026) ===== */
function renderPontonHome() {
  /* déc. 2026 : carte compacte sur 2 lignes ; on montre qui a écrit, sans le contenu, et sans compter le membre lui-même */
  var L = $("phcLast"), G = $("phcGo"), N = $("phcNew"); if (!L) return;
  L.textContent = "";
  if (!real()) { L.textContent = "Les plaisanciers discutent en ce moment"; G.textContent = "Rejoindre"; G.href = "#compte"; N.hidden = true; return; }
  G.href = "#ponton";
  var ms = SL.filter(function (m) { return !isBl(m.de) && m.de !== uid; });
  var u = slUnread(); N.hidden = !u; N.textContent = u > 9 ? "9+" : String(u); G.textContent = u ? "Lire" : "Ouvrir";
  if (!ms.length) { L.textContent = "Lancez la discussion !"; return; }
  var who = []; for (var i = ms.length - 1; i >= 0 && i >= ms.length - 30; i--) { if (who.indexOf(ms[i].de) < 0) who.push(ms[i].de); }
  var nm = function (id) { return (P[id] && P[id].pseudo) || "Un plaisancier"; }, n = who.length;
  L.textContent = (n === 1 ? nm(who[0]) + " a écrit" : n === 2 ? nm(who[0]) + " et " + nm(who[1]) + " ont écrit" : nm(who[0]) + ", " + nm(who[1]) + " +" + (n - 2)) + (Date.now() - ts(ms[ms.length - 1].t) < 864e5 ? " · " + ago(ms[ms.length - 1].t) : "");
  /* déc. 2026 : pas de « il y a X j » quand le dernier message a plus d'un jour (le salon aurait l'air endormi) */
  /* photos des derniers à avoir écrit, sauf si des amis sont sur le lac */
  var fo = friendIds().filter(function (id) { return P[id] && onWater(id); });
  if (!fo.length) { var A = $("pNow"); A.textContent = ""; who.slice(0, 3).forEach(function (id, j) { var s = el("span", 0, initial(id)); s.style.background = AVC[j % AVC.length]; A.appendChild(putPhoto(s, id)); }); }
}
/* « Rencontrer des amis » ouvre le Chat › Sur l'eau ; la première fois, l'explication s'affiche */
var eauReq = 0; /* le navigateur remet le Salon en arrivant sur #ponton : on retient qu'on veut l'onglet Sur l'eau */
$("ctaMain").addEventListener("click", function () { if (me()) { eauReq = Date.now(); waTab = "eau"; ls("nc-watab", "eau"); } });
Array.prototype.forEach.call(document.querySelectorAll("#ctaMain,#flagChip"), function (a) { a.addEventListener("click", function () {
  if (!me() || ls("nc-eau-how")) return; ls("nc-eau-how", "1"); setTimeout(function () { if (cur() === "ponton" && $("rnHow")) $("rnHow").onclick(); }, 400); }); });
/* « Qui est sur l'eau ? » ouvre directement l'onglet Sur l'eau */
Array.prototype.forEach.call(document.querySelectorAll("[data-eau]"), function (a) { a.addEventListener("click", function () { if (me()) { eauReq = Date.now(); waTab = "eau"; ls("nc-watab", "eau"); } }); });
Array.prototype.forEach.call(document.querySelectorAll("[data-sal]"), function (a) { a.addEventListener("click", function () { if (a.getAttribute("href") === "#ponton") { waTab = "salon"; ls("nc-watab", "salon"); } }); });

/* ===== accueil : messages « coup de pouce » qui changent selon le moment (déc. 2026) ===== */
var NGI = null, NGCUR = null;
try { NGI = (+sessionStorage.getItem("nc-ngi") || 0); if (!sessionStorage.getItem("nc-ngi-set")) { NGI = (+ls("nc-ngi") || 0) + 1; ls("nc-ngi", String(NGI)); sessionStorage.setItem("nc-ngi", String(NGI)); sessionStorage.setItem("nc-ngi-set", "1"); } } catch (e) { NGI = 0; }
function ngPort() { var pn = portMoi(); return Z.filter(function (q) { return q[0] === pn; })[0] || Z.filter(function (q) { return q[0] === "Le Bouveret"; })[0]; }
function ngList() {
  var L = [], d = new Date(), h = d.getHours(), wd = d.getDay(), td = today();
  /* une petite faim : resto partenaire à moins de 20 km de mon port en priorité (26 déc. 2026), sinon le resto avec accès bateau le plus proche du port */
  if ((h >= 11 && h < 14) || (h >= 18 && h < 21)) {
    var z = ngPort(), r = null, pa = PA.filter(function (x) { return paActive(x) && z && x.la != null && x.lo != null && km(z[1], z[2], x.la, x.lo) <= 20; });
    if (pa.length) { var x = pa[(NGI || 0) % pa.length]; r = { n: x.nom, l: x.lieu, o: x.offre }; }
    else if (z) { var best = null, bd = 1e9; escList().forEach(function (x) { if (!x.a || x.saison) return; var dd = Math.pow(x.la - z[1], 2) + Math.pow((x.lo - z[2]) * .69, 2); if (dd < bd) { bd = dd; best = x; } }); if (best) r = { n: best.n, l: best.l, o: best.d }; }
    if (r) L.push({ id: "faim", k: "Une petite faim ?", t: r.n, s: r.l + (r.o ? " · " + r.o : ""), b: "Voir les escales", go: "restos" });
  }
  /* sortir : événement en cours ou à venir (ce week-end du jeudi au dimanche) */
  var pub = EV.filter(function (e) { return e.statut === "publie" && e.fin >= td; });
  if (pub.length) {
    var we = wd >= 4 || wd === 0, sun = new Date(d.getTime() + ((7 - wd) % 7) * 864e5).toISOString().slice(0, 10), lim = we ? sun : new Date(d.getTime() + 7 * 864e5).toISOString().slice(0, 10);
    var ev = pub.filter(function (e) { return e.debut <= lim; }); ev.sort(function (a, b) { return (b.debut > td ? 1 : 0) - (a.debut > td ? 1 : 0) || (a.debut < b.debut ? 1 : -1); });
    if (ev.length) { var e = ev[(NGI || 0) % ev.length]; var enc = e.debut <= td; /* déjà commencé : « En ce moment », et seulement la date de fin (déc. 2026) */
      L.push({ id: "sortir", k: we ? "Envie de sortir ce week-end ?" : enc ? "En ce moment au bord du lac" : "Bientôt au bord du lac", t: e.titre, s: e.lieu + (typeof MOIS !== "undefined" ? " · " + (enc && e.fin !== e.debut ? (DE_ ? "bis " : "jusqu'au ") + dFr(e.fin) : evDates(e)) : ""), b: "Voir les événements", go: "evenements" }); }
  }
  /* beau temps pour sortir */
  if (CONDNOW && !CONDNOW.al && CONDNOW.s >= 3 && CONDNOW.s <= 14 && h >= 8 && h < 17) L.push({ id: "meteo", k: "Bonne journée pour sortir", t: "Vent " + CONDNOW.s + " nœuds à " + CONDNOW.pn, s: CONDNOW.s < 6 ? "Lac calme, idéal pour une balade ou le paddle." : "Une jolie brise pour naviguer.", b: "Voir la météo", go: "meteo" });
  /* nouveau membre des 3 derniers jours : lui souhaiter la bienvenue */
  if (real()) { var nw = Object.keys(P).map(function (k) { return P[k]; }).filter(function (p) { return p.cree && p.id !== uid && !isBl(p.id) && Date.now() - ts(p.cree) < 3 * 864e5; }).sort(function (x, y) { return ts(y.cree) - ts(x.cree); })[0];
    if (nw) L.push({ id: "bienvenue-" + nw.id, k: "Nouveau sur Nauticonnect", t: "Bienvenue à " + nw.pseudo, s: (subOf(nw) ? subOf(nw) + " · " : "") + "Dites-lui bonjour sur le Ponton.", b: "Souhaiter la bienvenue", go: "ponton", tab: "salon" }); }
  /* annonce des raccourcis, tant que le membre n'en a pas choisi et n'a pas fermé le message */
  if (real() && !favGet().length && !ls("nc-fav-tip")) L.push({ id: "fav", k: "Nouveau", t: "Choisissez vos raccourcis", s: "Mettez vos rubriques préférées en haut de l'accueil. Facultatif.", b: "Personnaliser", go: "profil" });
  /* un ami sur l'eau */
  if (real()) { var fo = friendIds().filter(function (id) { return P[id] && onWater(id); }); if (fo.length) L.push({ id: "ami", k: "Sur le lac en ce moment", t: fo.length === 1 ? P[fo[0]].pseudo + " est sur le lac" : fo.length + " amis sont sur le lac", s: "Allez voir où ils sont et dites-leur bonjour.", b: "Voir qui est sur l'eau", go: "ponton", tab: "eau" }); }
  /* saison d'hiver : baignade, liste d'attente au port, prix de l'hivernage */
  var mo = d.getMonth();
  if ((mo >= 10 || mo <= 3) && h >= 6 && h < 12) {
    var lt = LAC && LAC.temp && LAC.temp.length ? (function () { var z = ngPort(), pn = z ? z[0] : ""; if (LAC_ID !== "leman") return eauLac(z); return LAC.temp.filter(function (t) { return t.n && pn && t.n.indexOf(pn.split(" ")[0]) >= 0; })[0] || LAC.temp[0]; })() : null;
    L.push({ id: "baignade", k: "Nageurs d'hiver", t: lt ? "Eau à " + String(lt.t).replace(".", ",") + " °C · " + lt.n : "La saison de la baignade d'hiver", s: "Qui se baigne demain matin ? Donnez-vous rendez-vous sur le Ponton. Jamais seul dans l'eau froide.", b: "Proposer sur le Ponton", go: "ponton", tab: "salon" });
  }
  if (mo === 11) L.push({ id: "amarrage-vs", k: "Liste d'attente au port", t: "Valais : confirmez votre inscription", s: "En fin d'année, le port vous demande si vous restez sur la liste d'attente. Répondez à temps pour garder votre rang.", b: "Port du Bouveret", go: "https://www.port-valais.ch" });
  if (mo <= 1) L.push({ id: "amarrage", k: "Liste d'attente au port", t: "Genève : renouvelez avant le 1er mars", s: "Les demandes de place non renouvelées entre le 1er janvier et fin février sont rayées. Faites-le chaque année.", b: "Renouveler en ligne", go: "https://www.ge.ch/c/edem/terrenouvplaceamarrage" });
  if (PRIX_ON && (mo >= 9 || mo <= 2)) L.push({ id: "prix", k: "Hivernage", t: "Combien payez-vous votre hivernage ?", s: "Partagez votre prix (sans nom) et comparez les chantiers du lac.", b: "Voir les prix du lac", go: "prix" });
  L = L.filter(function (x) { return ls("nc-ngx-" + x.id) !== td; });
  /* astuce de la semaine ou carte publiée par l'admin : la carte admin passe en premier */
  var w = typeof nwShow === "function" ? nwShow() : null;
  if (w) { var it = { id: "nw", nw: true, ann: !!w.jaune && String(w.id).indexOf("tip-") !== 0, k: w.k || "Nouveau", t: w.t, s: (w.s || "") + (w.b ? (w.s ? " · " : "") + w.b : ""), b: w.bt || "Découvrir", go: w.go || "aide", tab: w.tab }; if (String(w.id).indexOf("tip-") === 0) L.push(it); else return [it]; }
  return L;
}
/* une seule carte à la fois sur l'accueil : nouveauté, alerte vaudaire (un jour sur deux tant qu'elle n'est pas activée), question du jour ou astuce (déc. 2026) */
function homeUne() {
  var L = ["vdHome", "qzHome", "nudge"].map($).filter(function (e) { if (e) e.classList.remove("une-non"); return e && !e.hidden; }); if (L.length < 2) return;
  var d = Math.floor(Date.now() / 864e5), O = L.filter(function (e) { return e.id !== "vdHome"; }), k = NGCUR && NGCUR.nw && !$("nudge").hidden ? $("nudge") : O.length < L.length && d % 2 === 0 ? $("vdHome") : O[Math.floor(d / 2) % O.length];
  L.forEach(function (e) { if (e !== k) e.classList.add("une-non"); });
}
function renderNudge() {
  var C = $("nudge"); if (!C) return;
  var L = ngList(); NGCUR = L.length ? L[(NGI || 0) % L.length] : null; C.hidden = !NGCUR; if (!NGCUR) return;
  C.dataset.k = NGCUR.id; C.classList.toggle("ann", !!NGCUR.ann); /* annonce de l'admin en jaune (déc. 2026) */ $("ngK").textContent = NGCUR.k; $("ngT").textContent = NGCUR.t; $("ngS").textContent = NGCUR.s; $("ngB").textContent = NGCUR.b; var ext = /^https?:/.test(NGCUR.go); $("ngB").href = ext ? NGCUR.go : "#" + NGCUR.go; if (ext) { $("ngB").target = "_blank"; $("ngB").rel = "noopener"; } else $("ngB").removeAttribute("target");
}
if ($("ngB")) $("ngB").onclick = function (e) { if (NGCUR && NGCUR.go === "notif") { e.preventDefault(); if (NGCUR.nw) nwClose(); notifGo(); return; } if (NGCUR && NGCUR.tab) { waTab = NGCUR.tab; ls("nc-watab", NGCUR.tab); } if (NGCUR && NGCUR.nw) nwClose(); if (NGCUR && NGCUR.id === "fav") { ls("nc-fav-tip", "1"); favOpen(); } };
if ($("ngX")) $("ngX").onclick = function () { if (!NGCUR) return; if (NGCUR.nw) nwClose(); else if (NGCUR.id === "fav") ls("nc-fav-tip", "1"); else ls("nc-ngx-" + NGCUR.id, today()); renderNudge(); };
/* ===== mes raccourcis : chaque membre choisit jusqu'à 4 rubriques en haut de l'accueil (déc. 2026, facultatif) ===== */
var FAVMAX = 4;
function favGet() {
  var p = me(); if (p && Array.isArray(p.raccourcis)) return p.raccourcis.slice(0, FAVMAX);
  try { var v = JSON.parse(ls("nc-fav") || "[]"); return Array.isArray(v) ? v.slice(0, FAVMAX) : []; } catch (e) { return []; }
}
function favSet(v) {
  v = v.slice(0, FAVMAX); ls("nc-fav", JSON.stringify(v));
  var p = me(); if (p) { p.raccourcis = v; sb.from("profils").update({ raccourcis: v.length ? v : null }).eq("id", uid).then(function (r) { if (r.error) toast("Enregistrement impossible, réessayez."); }); }
  renderFav(); favListDraw();
}
function favTiles() { return Array.prototype.filter.call(document.querySelectorAll("#v-accueil a.tile"), function (a) { return !a.closest("#favGrid"); }); }
function renderFav() {
  var G = $("favGrid"), H = $("favHome"); if (!G) return;
  var f = favGet(), T = favTiles(); G.textContent = "";
  T.forEach(function (a) { a.hidden = f.indexOf(a.getAttribute("href")) >= 0; });
  f.forEach(function (k) { var t = T.filter(function (a) { return a.getAttribute("href") === k; })[0]; if (t) { var c = t.cloneNode(true); c.hidden = false; G.appendChild(c); } });
  H.hidden = !G.children.length;
  /* une section dont toutes les tuiles sont en raccourcis disparaît */
  Array.prototype.forEach.call(document.querySelectorAll("#v-accueil .grid"), function (g) {
    if (g.id === "favGrid") return; var all = g.querySelectorAll("a.tile"), vis = Array.prototype.filter.call(all, function (a) { return !a.hidden; }).length, emp = all.length > 0 && !vis;
    var d = g.closest("details.more-rub"); if (d) { d.hidden = emp; return; }
    g.hidden = emp; var h2 = g.previousElementSibling; if (h2 && /^H[23]$/.test(h2.tagName)) h2.hidden = emp;
  });
}
function favListDraw() {
  var L = $("favList"); if (!L) return; var f = favGet(); L.textContent = "";
  favTiles().forEach(function (a) {
    var k = a.getAttribute("href"), nm = (a.querySelector(".tt") || a).textContent.trim(), on = f.indexOf(k) >= 0;
    var b = el("button", "fav-b" + (on ? " on" : "")); b.type = "button"; b.appendChild(el("span", "fav-st", on ? "★" : "☆")); b.appendChild(el("span", 0, nm));
    b.onclick = function () { var v = favGet(), i = v.indexOf(k); if (i >= 0) v.splice(i, 1); else { if (v.length >= FAVMAX) { toast(FAVMAX + " raccourcis au maximum : retirez-en un d'abord."); return; } v.push(k); } favSet(v); };
    L.appendChild(b);
  });
  $("favSum").textContent = f.length ? f.length + " sur " + FAVMAX + " choisis" : "Vos rubriques préférées en haut de l'accueil";
  $("favReset").hidden = !f.length;
}
if ($("favReset")) $("favReset").onclick = function () { favSet([]); toast("Accueil remis par défaut"); };
if ($("favCard")) $("favCard").addEventListener("toggle", favListDraw);
function favOpen() { setTimeout(function () { var c = $("favCard"); if (!c) return; c.open = true; favListDraw(); c.scrollIntoView({ behavior: "smooth", block: "start" }); }, 350); }
if ($("favLink")) $("favLink").addEventListener("click", favOpen);
/* ===== saison d'hiver (déc. 2026) : prix du lac (hivernage, chantiers) et question du jour ===== */
var PXC = [["hiv_terre", "Hivernage à terre (sortie, stockage, remise à l'eau)"], ["hiv_eau", "Hivernage ou gardiennage à flot"], ["grutage", "Grutage, sortie ou mise à l'eau"], ["antifouling", "Carénage et antifouling"], ["moteur", "Service moteur annuel"], ["reparation", "Réparation (coque, gelcoat, électricité…)"], ["expertise", "Expertise ou contrôle"], ["place", "Place au port (par année)"], ["autre", "Autre prestation"]];
var PX = [], pxAt = 0, pxBusy = false;
function pxCat(k) { var c = PXC.filter(function (x) { return x[0] === k; })[0]; return c ? c[1] : k; }
function pxChf(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "’") + " CHF"; }
function pxMed(a) { if (!a.length) return 0; a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
function pxLoad(force) {
  if (!sb || !real() || pxBusy || (!force && Date.now() - pxAt < 60000)) return;
  pxBusy = true; sb.rpc("prix_liste").then(function (r) { pxBusy = false; if (r.error) return; PX = r.data || []; pxAt = Date.now(); if (cur() === "prix") renderPrix(); });
}
function pxInit() {
  var F = $("pxFc"), C = $("pxCt"), A = $("pxAn"), D = $("pxLiL"); if (!F || F.options.length) return;
  F.appendChild(new Option("Toutes les prestations", "")); PXC.forEach(function (c) { F.appendChild(new Option(c[1], c[0])); C.appendChild(new Option(c[1], c[0])); });
  var y = new Date().getFullYear(); for (var i = y; i >= y - 4; i--) A.appendChild(new Option(String(i), String(i)));
  Z.forEach(function (z) { D.appendChild(new Option(z[0])); });
}
function renderPrix() {
  pxInit(); pxLoad();
  var fc = $("pxFc").value, q = norm($("pxQ").value), S = $("pxStat"), L = $("pxList"); S.textContent = ""; L.textContent = "";
  $("pxQ").parentNode.hidden = !PX.length; /* pas de filtres tant qu'aucun prix n'est partagé */
  var R = PX.filter(function (p) { return (!fc || p.cat === fc) && norm(p.lieu + " " + p.com).indexOf(q) > -1; });
  /* repères : médiane par prestation, et au mètre quand la longueur est connue */
  PXC.forEach(function (c) {
    var r = R.filter(function (p) { return p.cat === c[0]; }); if (!r.length) return;
    var m = r.map(function (p) { return +p.montant; }), pm = r.filter(function (p) { return +p.longueur > 0; }).map(function (p) { return p.montant / p.longueur; });
    var d = el("div", "card pxs"); d.appendChild(el("b", 0, c[1]));
    d.appendChild(el("div", "price", (r.length > 1 ? "Médiane " : "") + pxChf(pxMed(m)) + (pm.length > 1 ? " · env. " + pxChf(pxMed(pm)) + " le mètre" : "")));
    d.appendChild(el("div", "mu", r.length + " prix partagé" + (r.length > 1 ? "s" : "") + (r.length > 1 ? " · de " + pxChf(Math.min.apply(null, m)) + " à " + pxChf(Math.max.apply(null, m)) : "")));
    d.onclick = function () { $("pxFc").value = c[0]; renderPrix(); }; S.appendChild(d);
  });
  if (!PX.length) S.appendChild(el("p", pxAt ? "mu vide" : "mu", pxAt ? "Aucun prix pour l'instant. Partage le premier : combien as-tu payé ton hivernage cette année ?" : "Chargement…"));
  else if (!R.length) S.appendChild(el("p", "mu", "Aucun prix ne correspond à votre recherche."));
  if (fc || q) R.forEach(function (p) {
    var c = el("div", "card"); c.appendChild(el("div", "price", pxChf(p.montant)));
    c.appendChild(el("b", 0, pxCat(p.cat)));
    c.appendChild(el("div", "mu", [p.lieu, +p.longueur ? "bateau de " + String(+p.longueur).replace(".", ",") + " m" : "", String(p.annee)].filter(Boolean).join(" · ")));
    if (p.note) c.appendChild(el("div", "pxst", "★★★★★".slice(0, p.note) + "☆☆☆☆☆".slice(0, 5 - p.note)));
    if (p.com) c.appendChild(el("div", 0, p.com));
    if (p.mien || isAdmin) { var d = el("button", "btn g sm", p.mien ? "Retirer mon prix" : "Retirer (modération)"); d.onclick = function () { if (!confirm("Retirer ce prix ?")) return; sb.from("prix").delete().eq("id", p.id).then(function (r) { if (r.error) toast("Suppression impossible."); else { toast("Prix retiré"); pxLoad(true); } }); }; c.appendChild(d); }
    else { var k = el("button", "btn g sm", "Signaler"); k.onclick = function () { if (!confirm("Signaler ce prix à l'admin (faux, insultant…) ?")) return; sb.from("signalements").insert({ quoi: "prix", ref: String(p.id) }).then(function () { k.textContent = "Signalé"; k.disabled = true; }); }; c.appendChild(k); }
    L.appendChild(c);
  });
  else if (R.length) { var h = el("p", "mu", "Touchez une prestation pour voir le détail de chaque prix."); L.appendChild(h); }
}
function pxMsg(t) { var m = $("pxMsg"); if (m) m.textContent = t || ""; }
if ($("pxFc")) {
  $("pxFc").onchange = renderPrix; $("pxQ").oninput = renderPrix;
  $("pxAdd").onclick = function () { pxMsg(); if (!memberOk($("pxMsg"), "Pour partager un prix, créez votre compte gratuit.")) return; pxInit(); if ($("pxFc").value) $("pxCt").value = $("pxFc").value; $("pxForm").hidden = false; $("pxForm").scrollIntoView({ behavior: "smooth" }); };
  $("pxCx").onclick = function () { $("pxForm").hidden = true; pxMsg(); };
  $("pxSv").onclick = function () {
    pxMsg(); var li = $("pxLi").value.trim(), mt = Math.round(+$("pxMt").value), lg = +String($("pxLg").value).replace(",", ".");
    if (li.length < 2) { pxMsg("Indiquez le chantier ou le port."); return; }
    if (!(mt >= 1 && mt <= 300000)) { pxMsg("Indiquez le prix payé en francs."); return; }
    if ($("pxLg").value && !(lg >= 1 && lg <= 40)) { pxMsg("Longueur du bateau : entre 1 et 40 m."); return; }
    var o = { cat: $("pxCt").value, lieu: li, montant: mt, longueur: lg || null, annee: +$("pxAn").value, note: +$("pxNt").value || null, com: $("pxCo").value.trim() };
    $("pxSv").disabled = true;
    sb.from("prix").insert(o).then(function (r) {
      $("pxSv").disabled = false;
      if (r.error) { pxMsg(/Trop/.test(r.error.message) ? "Vous avez déjà partagé beaucoup de prix aujourd'hui. Réessayez demain." : "Publication impossible. Réessayez."); return; }
      $("pxForm").hidden = true; ["pxLi", "pxMt", "pxLg", "pxCo"].forEach(function (id) { $(id).value = ""; }); $("pxNt").value = "";
      $("pxFc").value = o.cat; toast("Merci ! Votre prix aide tous les plaisanciers."); pxLoad(true);
    });
  };
}
/* question du jour : règles de navigation en Suisse et culture du Léman. Une par jour, pour réviser le permis pendant l'hiver */
var QZ = [
  ["Un feu orange clignote environ 40 fois par minute sur la rive. Qu'est-ce que cela signifie ?", ["Avis de fort vent", "Avis de tempête", "Port fermé"], 0, "Environ 40 éclats par minute : avis de fort vent. Environ 90 éclats par minute : avis de tempête, il faut rentrer au port."],
  ["Un feu orange clignote environ 90 fois par minute. Que faites-vous ?", ["Je continue, c'est un avis de fort vent", "Je gagne l'abri le plus proche : avis de tempête", "Je réduis seulement ma vitesse"], 1, "Environ 90 éclats par minute, c'est l'avis de tempête : on rejoint l'abri le plus proche."],
  ["Jusqu'à quelle distance de la rive s'étend la zone riveraine intérieure ?", ["50 m", "150 m", "500 m"], 1, "Zone riveraine intérieure : jusqu'à 150 m de la rive. Zone riveraine extérieure : de 150 à 300 m."],
  ["Quelle est la vitesse maximale dans les zones riveraines (jusqu'à 300 m de la rive) ?", ["10 km/h", "20 km/h", "30 km/h"], 0, "10 km/h dans les deux zones riveraines, intérieure et extérieure."],
  ["En bateau à moteur, dans la zone riveraine intérieure (0 à 150 m), vous pouvez…", ["Longer la rive à 10 km/h", "Seulement accoster ou partir, par le chemin le plus court", "Naviguer librement"], 1, "Dans les 150 premiers mètres, on ne fait qu'accoster, partir ou stationner, par la voie la plus courte. Longer la rive se fait dans la zone extérieure."],
  ["À partir de quel taux d'alcool le conducteur d'un bateau de plaisance est-il en infraction ?", ["0,2 ‰", "0,5 ‰", "0,8 ‰"], 1, "0,5 ‰, comme sur la route."],
  ["Un bateau arbore le pavillon de plongée (blanc et bleu). Quelle distance gardez-vous ?", ["10 m", "50 m", "150 m"], 1, "Au moins 50 m : des plongeurs sont peut-être sous l'eau."],
  ["Le permis de catégorie A (bateau à moteur) est obligatoire dès quelle puissance ?", ["Plus de 6 kW (8 CV)", "Plus de 15 kW", "Dès 1 CV"], 0, "Dès 6 kW, soit environ 8 CV, il faut le permis A."],
  ["Le permis de catégorie D (voile) est obligatoire quand la surface de voile dépasse…", ["8 m²", "15 m²", "25 m²"], 1, "Au-delà de 15 m² de voilure, il faut le permis D."],
  ["Deux bateaux à moteur se croisent. Qui doit céder le passage ?", ["Celui qui voit l'autre sur sa droite (tribord)", "Celui qui voit l'autre sur sa gauche (bâbord)", "Le plus petit"], 0, "Celui qui a l'autre bateau à tribord, sur sa droite, s'écarte."],
  ["Deux bateaux à moteur arrivent face à face. Que font-ils ?", ["Ils s'écartent tous les deux sur leur droite", "Ils s'écartent tous les deux sur leur gauche", "Le plus rapide s'arrête"], 0, "Chacun vient sur sa droite (tribord) pour se croiser bâbord contre bâbord."],
  ["Vous dépassez un autre bateau. Qui doit faire attention à l'autre ?", ["Le bateau dépassé", "Le bateau qui dépasse", "Aucun des deux"], 1, "C'est toujours au bateau qui dépasse de rester à l'écart."],
  ["Un bateau à moteur croise un voilier qui navigue à la voile. Qui s'écarte ?", ["Le voilier", "Le bateau à moteur", "Le plus grand"], 1, "Le bateau à moteur cède le passage au voilier."],
  ["Un voilier avance au moteur, voiles hautes ou non. Pour les règles de priorité, c'est…", ["Un voilier", "Un bateau à moteur", "Un bateau prioritaire"], 1, "Dès qu'il utilise son moteur, un voilier est considéré comme un bateau à moteur."],
  ["La nuit, de quelle couleur est le feu de côté à tribord (droite) ?", ["Rouge", "Vert", "Blanc"], 1, "Tribord (à droite) : feu vert. Bâbord (à gauche) : feu rouge."],
  ["Quel âge faut-il au minimum pour passer le permis de bateau à moteur (catégorie A) ?", ["14 ans", "16 ans", "18 ans"], 2, "18 ans pour la catégorie A. Le permis de voile (catégorie D) est possible dès 14 ans."],
  ["Un petit engin gonflable ou un bateau de moins de 2,50 m peut naviguer…", ["Partout sur le lac", "Seulement dans la zone riveraine intérieure (150 m)", "Seulement au port"], 1, "Les engins de plage, gonflables et bateaux de moins de 2,50 m restent dans les 150 premiers mètres."],
  ["La bise souffle de quelle direction sur le Léman ?", ["Du nord-est", "Du sud-ouest", "Du sud-est"], 0, "La bise vient du nord-est, froide et sèche, souvent plusieurs jours."],
  ["Le joran est un vent…", ["Chaud qui vient du Valais", "Qui descend du Jura, du nord-ouest, souvent soudain", "Qui ne souffle qu'en hiver"], 1, "Le joran tombe du Jura (nord-ouest), souvent en fin de journée et sans prévenir."],
  ["La vaudaire est un vent du sud-est qui souffle surtout…", ["Sur le Petit-Lac, vers Genève", "Sur le Haut-Lac, depuis la vallée du Rhône", "Au milieu du Grand-Lac seulement"], 1, "La vaudaire est le foehn du Haut-Lac : elle descend de la vallée du Rhône et peut être violente."],
  ["Quelle est la profondeur maximale du Léman ?", ["Environ 110 m", "Environ 310 m", "Environ 750 m"], 1, "Environ 310 m, entre Évian et Lausanne."],
  ["Avec quel nœud fait-on une boucle fixe qui ne coulisse pas, par exemple pour passer sur un taquet ?", ["Le nœud de chaise", "Le nœud plat", "Le demi-nœud"], 0, "Le nœud de chaise : une boucle solide qui ne se resserre pas. Il est dans la rubrique Nœuds."],
  ["Quel canal VHF est le canal de détresse et d'appel ?", ["Canal 9", "Canal 16", "Canal 72"], 1, "Le canal 16. En cas de danger pour des personnes, appelez aussi le 117, 144 ou 112."],
  ["Côté bâbord, c'est…", ["La gauche du bateau en regardant vers l'avant", "La droite du bateau en regardant vers l'avant", "L'arrière du bateau"], 0, "Bâbord à gauche, tribord à droite, quand on regarde vers l'avant (la proue)."],
  ["L'avis de fort vent (feu orange, environ 40 éclats par minute) annonce des rafales de…", ["25 à 33 nœuds", "Plus de 45 nœuds", "15 à 20 nœuds"], 0, "Avis de fort vent : rafales de 25 à 33 nœuds (46 à 61 km/h). Au-delà, c'est l'avis de tempête."],
  ["L'avis de tempête (environ 90 éclats par minute) annonce des rafales de…", ["Plus de 33 nœuds (environ 61 km/h)", "10 nœuds", "20 nœuds"], 0, "Plus de 33 nœuds, soit environ 61 km/h : petites embarcations, au port !"],
  ["Quelle distance minimale garder avec les roseaux, joncs et nénuphars ?", ["100 m", "5 m", "25 m"], 2, "Au moins 25 m, et il est interdit de naviguer dans ces champs de végétation : ce sont des zones de nidification."],
  ["Le ski nautique et le wakeboard sont autorisés…", ["De 8 h à 21 h au plus tard, de jour et par bonne visibilité", "Seulement le week-end", "À toute heure"], 0, "De 8 h à 21 h au plus tard, de jour et par bonne visibilité."],
  ["Combien de personnes peut-on tracter en même temps derrière un bateau (ski, wakeboard, bouée) ?", ["Quatre", "Une seule", "Deux au maximum"], 2, "Deux personnes au maximum en même temps."],
  ["Pour tracter un skieur, qui doit être à bord en plus du conducteur ?", ["Un moniteur diplômé", "Personne", "Une personne compétente qui surveille le skieur"], 2, "Une deuxième personne compétente surveille le skieur pendant que le conducteur regarde devant."],
  ["Quelle distance un skieur nautique et son bateau doivent-ils garder avec les autres bateaux et les personnes ?", ["10 m", "50 m", "300 m"], 1, "Au moins 50 m des autres bateaux et des personnes."],
  ["Un bateau porte un ballon jaune (de nuit, un feu jaune). C'est…", ["Un pêcheur professionnel", "Un bateau à vendre", "Un bateau de police"], 0, "Ballon ou feu jaune : pêcheur professionnel. Gardez au moins 50 m, et 200 m si vous passez derrière lui (ses filets traînent)."],
  ["Vous passez derrière un pêcheur professionnel (ballon jaune). Quelle distance gardez-vous ?", ["200 m", "50 m", "20 m"], 0, "200 m quand on croise par l'arrière, car ses filets s'étendent loin derrière lui."],
  ["Un ballon blanc sur un bateau de plaisance signale…", ["Un bateau en panne", "Un bateau qui pêche à la traîne", "Un bateau-école"], 1, "Ballon blanc : pêche à la traîne. Gardez 50 m si possible, 200 m en passant derrière."],
  ["Un ballon vert (de nuit, un feu vert en haut) signale…", ["Un bateau prioritaire, comme un bateau CGN en service régulier", "Un bateau qui peut être dépassé", "Un bateau de location"], 0, "Le ballon vert signale un bateau prioritaire : les bateaux à passagers en service régulier passent avant tout le monde."],
  ["Un bateau à moteur et un stand-up paddle se croisent. Qui cède le passage ?", ["Celui qui va le plus vite", "Le bateau à moteur", "Le paddle"], 1, "Rames et paddle passent avant les bateaux à moteur. Le bateau à moteur s'écarte."],
  ["Une planche à voile ou un kitesurf doit céder le passage…", ["À personne", "À tous les autres bateaux", "Seulement aux voiliers"], 1, "Planche à voile et kitesurf sont tout en bas de l'ordre de priorité : ils s'écartent de tous les autres."],
  ["Un voilier croise un bateau de pêche professionnelle (ballon jaune). Qui s'écarte ?", ["Le voilier", "Le plus petit", "Le pêcheur"], 0, "Le pêcheur professionnel est prioritaire sur le voilier."],
  ["Un bateau montre un pavillon rouge ou un feu rouge. Cela veut dire…", ["Il est incapable de manœuvrer ou en détresse", "Il fait une régate", "Il transporte de l'essence"], 0, "Pavillon ou feu rouge : bateau en détresse ou incapable de manœuvrer. Allez voir si vous pouvez aider."],
  ["De nuit, quel feu doit montrer au minimum une petite embarcation (barque, paddle) ?", ["Un feu blanc visible de tous les côtés", "Un feu rouge à l'arrière", "Aucun"], 0, "Un feu blanc visible tout autour, de nuit et par mauvaise visibilité."],
  ["En stand-up paddle, au-delà de 300 m de la rive, il faut…", ["Un sifflet seulement", "Un permis", "Une aide à la flottaison d'au moins 50 newtons"], 2, "Au-delà de 300 m (et sur les rivières) : aide à la flottaison d'au moins 50 N à bord."],
  ["Des bouées jaunes délimitent une zone. Qu'est-ce que c'est ?", ["Une zone de mouillage libre", "Une piste de ski nautique", "Une zone de baignade ou une zone naturelle protégée : on n'y entre pas"], 2, "Bouées jaunes : zone de nageurs ou réserve naturelle. Entrée interdite aux bateaux."],
  ["Ancré hors d'un lieu autorisé, un bateau peut rester plus de 24 heures…", ["Jamais", "Sans condition", "Seulement si une personne est à bord"], 2, "Plus de 24 heures, seulement si quelqu'un reste à bord."],
  ["Quelle est la vitesse maximale sur les rivières ?", ["30 km/h", "15 km/h", "10 km/h"], 1, "15 km/h sur les rivières (des règles locales peuvent être plus strictes)."],
  ["En dehors des zones riveraines (au-delà de 300 m), la vitesse est en général…", ["Libre, mais adaptée aux conditions", "Limitée à 50 km/h", "Limitée à 20 km/h"], 0, "En règle générale libre, mais toujours adaptée au trafic, à la visibilité et au vent. Des limites locales existent, par exemple dans la rade de Genève."],
  ["Contrôle de l'alcool dans l'air expiré : à partir de quelle valeur le conducteur est-il en infraction ?", ["0,25 mg/l", "0,50 mg/l", "0,10 mg/l"], 0, "0,25 mg/l dans l'air expiré, l'équivalent de 0,5 ‰ dans le sang."],
  ["Un engin de moins de 2,50 m (gonflable, engin de plage) peut s'éloigner jusqu'à…", ["150 m de la rive ou du bateau qui l'accompagne", "1 km", "300 m"], 0, "150 m de la rive, ou 150 m du bateau qui l'accompagne."],
  ["Un bateau émet un son bref. Que signifie-t-il ?", ["Je viens sur tribord (à droite)", "Je viens sur bâbord (à gauche)", "Je recule"], 0, "Un son bref : je viens sur tribord."],
  ["Deux sons brefs signifient…", ["Attention", "Je suis en détresse", "Je viens sur bâbord (à gauche)"], 2, "Deux sons brefs : je viens sur bâbord."],
  ["Trois sons brefs signifient…", ["Bonjour", "Je bats en arrière (je recule)", "J'arrive au port"], 1, "Trois sons brefs : je bats en arrière."],
  ["Quatre sons brefs signifient…", ["Je suis incapable de manœuvrer", "Je viens sur tribord", "Fin de la manœuvre"], 0, "Quatre sons brefs : je suis incapable de manœuvrer."],
  ["Un son prolongé signifie…", ["Attention", "Je m'arrête", "Je recule"], 0, "Un son prolongé : attention. C'est aussi le signal de brume et de sortie de port."],
  ["Une série de sons prolongés répétés, c'est…", ["Un signal de détresse", "Un salut amical", "Un départ de régate"], 0, "Des sons prolongés répétés : détresse. Quelqu'un a besoin d'aide."],
  ["De nuit, vous voyez droit devant un feu rouge et un feu vert côte à côte. Le bateau…", ["Vient droit sur vous", "Est au mouillage", "S'éloigne de vous"], 0, "Vous voyez ses deux feux de côté : il vient vers vous. Chacun vient sur sa droite."],
  ["De nuit, un bateau à moteur qui croise votre route vous montre son feu vert. Qui doit s'écarter ?", ["Lui", "Vous", "Personne"], 0, "Il vous montre son côté tribord : vous êtes sur sa droite, c'est donc lui qui cède. Restez prudent quand même."],
  ["Quelle est la profondeur moyenne du Léman ?", ["Environ 300 m", "Environ 150 m", "Environ 50 m"], 1, "Environ 150 m. Le Petit-Lac, côté Genève, ne fait en moyenne qu'une quarantaine de mètres."],
  ["Le « permis de navigation » d'un bateau, c'est…", ["L'assurance", "L'équivalent du permis de circulation (carte grise) du bateau", "Le permis de conduire"], 1, "Le permis de navigation concerne le bateau, comme une carte grise. Le permis de conduire concerne le pilote."],
  ["L'immatriculation d'un bateau suisse commence par…", ["Le nom du port", "Les lettres du canton (VS, VD, GE…)", "CH"], 1, "Les lettres du canton, suivies d'un numéro, sur chaque côté du bateau."],
  ["Dans le canton de Vaud, l'examen théorique du permis bateau comprend…", ["100 questions en 2 heures", "20 questions en 15 minutes", "60 questions en 50 minutes"], 2, "60 questions en 50 minutes, sur ordinateur."],
  ["Quelle est la superficie du Léman ?", ["Environ 1500 km²", "Environ 580 km²", "Environ 180 km²"], 1, "Environ 580 km². C'est le plus grand lac d'Europe occidentale par son volume d'eau."],
  ["Quelle est la longueur du Léman, de Genève à Villeneuve ?", ["Environ 42 km", "Environ 120 km", "Environ 72 km"], 2, "Environ 72 km, en forme de croissant."],
  ["Comment le Léman est-il partagé entre la Suisse et la France ?", ["Environ 80 % suisse", "Moitié-moitié", "Environ 60 % suisse, 40 % français"], 2, "Environ 60 % en Suisse et 40 % en France."],
  ["Combien d'eau contient le Léman ?", ["Environ 9 milliards de m³", "Environ 89 milliards de m³", "Environ 890 milliards de m³"], 1, "Environ 89 milliards de m³ : la plus grande réserve d'eau douce d'Europe continentale."],
  ["À quelle altitude se trouve la surface du Léman ?", ["Environ 572 m", "Environ 272 m", "Environ 372 m"], 2, "Environ 372 m. Le fond du lac n'est donc qu'à une soixantaine de mètres au-dessus du niveau de la mer."],
  ["Où se trouve le point le plus profond du Léman ?", ["Entre Évian et Lausanne", "Devant Villeneuve", "Devant Genève"], 0, "Au milieu du Grand-Lac, entre Évian et Lausanne : environ 310 m."],
  ["Le Petit-Lac, c'est la partie du Léman…", ["Autour de Lausanne", "Côté Valais", "Côté Genève"], 2, "Le Petit-Lac est à l'ouest, côté Genève. Il est bien moins profond que le Grand-Lac."],
  ["Combien de temps faut-il, en moyenne, pour que l'eau du Léman se renouvelle ?", ["Environ 100 ans", "Environ 11 ans", "Environ 1 an"], 1, "Environ 11 à 12 ans."],
  ["Où le Rhône entre-t-il dans le Léman ?", ["À Lausanne", "Près du Bouveret, dans le Haut-Lac", "À Genève"], 1, "Il entre près du Bouveret et ressort à Genève."],
  ["Où le Léman est-il le plus large (environ 14 km) ?", ["Entre Morges et Amphion", "Entre Montreux et Saint-Gingolph", "Entre Nyon et Yvoire"], 0, "Environ 13,8 km entre la baie de Morges et Amphion."],
  ["D'où vient le Léman ?", ["D'un barrage construit au Moyen Âge", "D'un volcan", "Du retrait du glacier du Rhône, il y a environ 15'000 ans"], 2, "Il s'est formé au retrait du glacier du Rhône, après la dernière glaciation."],
  ["Combien de cantons suisses bordent le Léman ?", ["Trois", "Quatre", "Deux"], 0, "Trois : Genève, Vaud et Valais. Côté français, la Haute-Savoie."],
  ["Le Haut-Lac, c'est la partie du Léman…", ["Côté Genève", "Côté Montreux, Villeneuve et Le Bouveret", "Au milieu, devant Lausanne"], 1, "Le Haut-Lac est à l'est, vers l'embouchure du Rhône."],
  ["Quelle hauteur atteint le Jet d'eau de Genève ?", ["Environ 140 m", "Environ 40 m", "Environ 300 m"], 0, "Environ 140 m."],
  ["Depuis quand nage-t-on la Coupe de Noël à Genève ?", ["2001", "1978", "1934"], 2, "Depuis 1934 : 100 m dans l'eau glacée de la rade, souvent déguisé."],
  ["Le Bol d'Or Mirabaud, grande régate du Léman, se court…", ["De Lausanne à Évian", "Autour de l'île de Peilz", "De Genève au Bouveret et retour"], 2, "Genève – Le Bouveret – Genève, en juin. C'est l'une des plus grandes régates en lac fermé du monde."],
  ["Les bateaux Belle Époque de la CGN avancent grâce à…", ["Des voiles", "Des hélices de hors-bord", "Des roues à aubes"], 2, "Des roues à aubes, sur les côtés, longtemps actionnées par la vapeur."],
  ["La SISL, c'est…", ["La Société internationale de sauvetage du Léman", "Une école de voile", "Le service des ports"], 0, "La Société internationale de sauvetage du Léman, des sauveteurs bénévoles suisses et français, fondée en 1885."],
  ["En hiver, à quelle température l'eau du Léman en surface descend-elle en général ?", ["Vers 0 °C, le lac gèle", "Vers 12 °C", "Vers 5 à 7 °C"], 2, "Vers 5 à 7 °C. Le Léman ne gèle pas : il est bien trop grand et trop profond."],
  ["À quelle température l'eau douce est-elle la plus lourde ?", ["10 °C", "0 °C", "4 °C"], 2, "À 4 °C. C'est pourquoi le fond du lac reste froid et que le brassage complet des eaux n'arrive que lors des hivers très froids."],
  ["La « féra » du Léman, c'est…", ["Un corégone", "Une perche", "Un brochet"], 0, "La féra est un corégone. Avec la perche, c'est le poisson le plus pêché du lac."],
  ["Quel poisson les pêcheurs ont-ils sorti en plus grande quantité du Léman en 2022 ?", ["La perche", "L'omble-chevalier", "Le brochet"], 0, "La perche : 438 tonnes en 2022, devant la féra (170 tonnes)."],
  ["Côté suisse, peut-on pêcher depuis la rive sans permis ?", ["Oui, avec une ligne flottante, un flotteur fixe et un hameçon simple", "Non, jamais", "Oui, avec autant de lignes qu'on veut"], 0, "Oui, côté suisse : une ligne flottante avec flotteur fixe et un hameçon simple."],
  ["Depuis 2026, un pêcheur de loisir qui attrape une perche, une truite ou un omble-chevalier…", ["Doit le garder", "Doit le relâcher", "Peut choisir"], 0, "Il doit le conserver : la remise à l'eau de ces poissons n'est plus permise."],
  ["Sur le Léman, quand on dit « le vent » tout court, il vient…", ["Du sud-ouest", "Du nord-est", "Du sud-est"], 0, "« Le vent », c'est le sud-ouest, souvent avec la pluie. La bise vient du nord-est."],
  ["La « bise noire », c'est…", ["Une tempête d'été", "Un vent du sud chaud", "La bise avec un ciel couvert et gris"], 2, "La bise noire souffle sous un ciel bas et gris. Elle est encore plus froide que la bise claire."],
  ["Quel vent tombe du Jura sans prévenir, souvent en fin de journée ?", ["Le joran", "La vaudaire", "La bise"], 0, "Le joran, du nord-ouest. Il peut passer de rien à plus de 30 nœuds en quelques minutes."],
  ["La proue, c'est…", ["L'arrière du bateau", "L'avant du bateau", "Le côté gauche"], 1, "Proue : l'avant. Poupe : l'arrière."],
  ["La poupe, c'est…", ["L'arrière du bateau", "Le mât", "L'avant du bateau"], 0, "La poupe est l'arrière, la proue l'avant."],
  ["Le tirant d'eau, c'est…", ["La vitesse maximale", "La quantité d'eau dans la cale", "La profondeur de la partie immergée du bateau"], 2, "La hauteur entre la ligne de flottaison et le point le plus bas : il faut au moins cette profondeur d'eau pour passer."],
  ["À quoi servent les pare-battages (défenses) ?", ["À protéger la coque contre le quai ou les autres bateaux", "À éclairer le bateau la nuit", "À flotter si on tombe à l'eau"], 0, "Ils amortissent les chocs contre le quai, le ponton ou le bateau voisin."],
  ["Quel nœud permet d'amarrer vite un bateau à un piquet ou une bitte ?", ["Le nœud en huit", "Le nœud de vache", "Le nœud de cabestan"], 2, "Le nœud de cabestan : rapide à faire et à défaire."],
  ["Quel nœud sert à joindre deux cordages de même diamètre ?", ["Le nœud de chaise", "Le nœud plat", "Le nœud de cabestan"], 1, "Le nœud plat, pour deux bouts de même grosseur."],
  ["Quel nœud empêche une écoute de s'échapper d'une poulie ?", ["Le nœud de chaise", "Le nœud en huit", "Le nœud plat"], 1, "Le nœud en huit est le nœud d'arrêt classique."],
  ["Un nœud (vitesse), c'est…", ["1 km/h", "1,852 km/h", "3,6 km/h"], 1, "1 nœud = 1 mille marin par heure = 1,852 km/h."],
  ["Un mille marin mesure…", ["1000 m", "1852 m", "1609 m"], 1, "1852 m. Le mille terrestre anglais, lui, mesure 1609 m."],
  ["Pour jeter l'ancre, quelle longueur de ligne faut-il au minimum ?", ["3 à 5 fois la profondeur de l'eau", "10 m quelle que soit la profondeur", "La profondeur de l'eau"], 0, "3 à 5 fois la profondeur : plus il y a de vent, plus on en met."],
  ["Pour accoster au ponton, on arrive de préférence…", ["En marche arrière toute", "Face au vent, à petite vitesse", "Vent dans le dos, assez vite"], 1, "Face au vent (ou au courant), lentement : le vent freine le bateau au lieu de le pousser contre le quai."],
  ["Quelqu'un tombe à l'eau. Quel est le premier réflexe ?", ["Crier « un homme à la mer », lancer une bouée et ne jamais le quitter des yeux", "Appeler d'abord ses amis", "Faire demi-tour à pleine vitesse"], 0, "Crier, lancer une bouée, désigner une personne qui ne le quitte pas des yeux, puis revenir lentement, moteur au point mort près de lui."],
  ["Avant de démarrer un moteur in-bord à essence, il faut…", ["Couper la radio", "Aérer le compartiment moteur", "Accélérer à fond"], 1, "Aérer la cale : des vapeurs d'essence peuvent exploser au démarrage."],
  ["En tombant dans une eau à moins de 10 °C, le plus grand danger dans la première minute, c'est…", ["Le choc froid : on halète et on peut avaler de l'eau", "Les crampes aux pieds", "L'hypothermie"], 0, "Le choc froid. Règle 1-10-1 : 1 minute pour calmer sa respiration, 10 minutes de mouvements utiles, environ 1 heure avant de perdre connaissance."],
  ["Un bateau CGN manœuvre à un débarcadère. Vous…", ["Vous amarrez au débarcadère en attendant", "Vous écartez et ne gênez pas sa manœuvre", "Passez juste devant pour la photo"], 1, "Les bateaux en service régulier sont prioritaires. Leurs remous et leurs hélices sont dangereux de près."],
  ["En Suisse, quel numéro appelle-t-on pour la police, y compris pour un accident sur le lac ?", ["118", "117", "1414"], 1, "117 pour la police. 118 : pompiers, 144 : ambulance, 112 : numéro d'urgence européen."],
  ["Vous faites le plein. Que faut-il faire ?", ["Arrêter le moteur et ne pas fumer", "Faire le plein en navigant", "Laisser tourner le moteur pour gagner du temps"], 0, "Moteur arrêté, pas de flamme ni de cigarette, et on essuie les gouttes : l'essence sur l'eau pollue."],
  ["Où vider les eaux usées des toilettes du bateau ?", ["Dans le lac, loin de la rive", "Dans une station de vidange au port", "Dans un ruisseau"], 1, "Jamais dans le lac : on utilise les stations de vidange des ports."]
];
function qzDay() { var d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5); }
function qzSc() { var s; try { s = JSON.parse(ls("nc-qz") || "{}"); } catch (e) { s = {}; } if (s.d != null && s.k == null) s.k = s.d % 24; /* réponses d'avant l'ajout des 80 questions */ return s; }
function qzToday() { var s = qzSc(), dn = qzDay(); return s.d === dn ? s.k : dn % QZ.length; }
/* historique des réponses, par question : { index: { c: réponse, ok: 0/1, d: jour } } — reste sur le téléphone */
function qzHist() { var h; try { h = JSON.parse(ls("nc-qz-h") || "{}"); } catch (e) { h = {}; } var s = qzSc(); if (s.d != null && s.c != null) { var k = s.k; if (!h[k]) { h[k] = { c: s.c, ok: s.c === QZ[k][2] ? 1 : 0, d: s.d }; ls("nc-qz-h", JSON.stringify(h)); } } return h; }
function qzAnswer(k, i, daily) {
  var h = qzHist(), good = i === QZ[k][2];
  if (daily) { var s = qzSc(), dn = qzDay(); s.st = s.d === dn - 1 ? (s.st || 0) + 1 : 1; s.d = dn; s.k = k; s.c = i; s.n = (s.n || 0) + 1; s.ok = (s.ok || 0) + (good ? 1 : 0); ls("nc-qz", JSON.stringify(s)); vue("quiz"); }
  h[k] = { c: i, ok: good ? 1 : 0, d: qzDay(), r: !daily && h[k] ? 1 : 0 }; ls("nc-qz-h", JSON.stringify(h));
}
var qzJust = false; /* la carte reste visible juste après la réponse, puis disparaît jusqu'au lendemain */
window.addEventListener("hashchange", function () { qzJust = false; if (qzCur && qzCur.a != null) qzCur = null; });
function qzOpts(box, k, ans, onPick) {
  var q = QZ[k]; box.textContent = "";
  q[1].forEach(function (t, i) {
    var b = el("button", "qz-b" + (ans != null ? (i === q[2] ? " ok" : i === ans ? " ko" : "") : ""), t); b.type = "button"; b.disabled = ans != null;
    b.onclick = function () { onPick(i); }; box.appendChild(b);
  });
}
function renderQuiz() {
  var C = $("qzHome"); if (!C) return;
  var dn = qzDay(), k = qzToday(), q = QZ[k], s = qzSc(), ans = s.d === dn ? s.c : null;
  if (ans != null && !qzJust) { C.hidden = true; return; }
  C.hidden = false; $("qzQ").textContent = q[0];
  $("qzSc").textContent = s.n ? s.ok + " / " + s.n + " bonnes réponses" + (s.st > 1 ? " · série de " + s.st + " jours" : "") : "";
  qzOpts($("qzO"), k, ans, function (i) { qzAnswer(k, i, true); qzJust = true; renderQuiz(); });
  var R = $("qzR"); R.hidden = ans == null; R.textContent = "";
  if (ans != null) { R.appendChild(document.createTextNode((ans === q[2] ? "Bravo ! " : "Pas tout à fait. ") + q[3] + " Nouvelle question demain. ")); var a = el("a", 0, "Toutes mes questions ›"); a.href = "#quiz"; R.appendChild(a); }
}
/* rubrique Quiz du lac : score, questions déjà vues, revoir ses erreurs */
var qzErr = false, qzCur = null;
/* la question se joue ici même, quoi qu'affiche l'accueil (déc. 2026) : d'abord celle du jour, puis autant d'autres qu'on veut */
function qzNext() {
  var s = qzSc(), h = qzHist(), old = qzCur ? qzCur.k : -1;
  if (s.d !== qzDay()) return { k: qzToday(), j: true, a: null };
  var A = QZ.map(function (q, i) { return i; }).filter(function (i) { return i !== old; });
  var P = A.filter(function (i) { return !h[i]; }); if (!P.length) P = A.filter(function (i) { return !h[i].ok; }); if (!P.length) P = A;
  return { k: P[Math.floor(Math.random() * P.length)], j: false, a: null };
}
function qzPlay() {
  var B = $("qzPlay"); B.textContent = ""; B.hidden = qzErr; if (qzErr) return;
  if (!qzCur || (qzCur.a == null && qzCur.j !== (qzSc().d !== qzDay()))) qzCur = qzNext();
  var c = qzCur, q = QZ[c.k], hd = el("div", "qz-hd"); hd.appendChild(el("span", "ng-k", c.j ? "Question du jour" : "Pour s'entraîner")); B.appendChild(hd); B.appendChild(el("b", 0, q[0]));
  var O = el("div", "qz-o"); B.appendChild(O); qzOpts(O, c.k, c.a, function (i) { c.a = i; qzAnswer(c.k, i, c.j); renderQuizPage(); });
  if (c.a == null) return;
  B.appendChild(el("p", "qz-r", (c.a === q[2] ? "Bravo ! " : "Pas tout à fait. ") + q[3]));
  var b = el("button", "btn", "Une autre question"); b.type = "button"; b.onclick = function () { qzCur = qzNext(); renderQuizPage(); $("qzPlay").scrollIntoView({ block: "center" }); }; B.appendChild(b);
}
function renderQuizPage() {
  qzPlay();
  var h = qzHist(), s = qzSc(), K = Object.keys(h).map(Number).filter(function (k) { return QZ[k]; }).sort(function (a, b) { return h[b].d - h[a].d || b - a; });
  var S = $("qzStat"); S.textContent = "";
  var n = K.length, ok = K.filter(function (k) { return h[k].ok; }).length, ko = n - ok;
  [[s.n ? s.ok + " / " + s.n : "–", "bonnes réponses (question du jour)"], [s.st && s.d >= qzDay() - 1 ? s.st + " j" : "–", "série en cours"], [n ? Math.round(ok / n * 100) + " %" : "–", "questions maîtrisées"]].forEach(function (x) { var d = el("div", "qzs"); d.appendChild(el("b", 0, x[0])); d.appendChild(el("span", 0, x[1])); S.appendChild(d); });
  $("qzErrB").hidden = !ko; $("qzErrB").textContent = qzErr ? "Voir toutes les questions" : "Revoir mes erreurs (" + ko + ")";
  if (!ko) qzErr = false;
  var L = $("qzList"); L.textContent = "";
  if (!n) { L.appendChild(el("p", "mu", "Vos réponses s'ajoutent ici, avec les explications.")); return; }
  K.filter(function (k) { return qzErr ? !h[k].ok : !(qzCur && qzCur.a != null && qzCur.k === k); }).forEach(function (k) {
    var q = QZ[k], e = h[k], c = el("div", "card qz qzl");
    var hd = el("div", "qz-hd"); hd.appendChild(el("span", "ng-k" + (e.ok ? " qz-okk" : " qz-kok"), e.ok ? (e.r ? "✓ Rattrapée" : "✓ Bonne réponse") : "✗ À revoir")); c.appendChild(hd);
    c.appendChild(el("b", 0, q[0]));
    var O = el("div", "qz-o"); c.appendChild(O);
    var R = el("p", "qz-r");
    if (qzErr && !e.ok) { qzOpts(O, k, null, function (i) { qzAnswer(k, i, false); toast(i === q[2] ? "Bravo, c'est juste !" : "Pas encore, regardez l'explication."); qzErr = !!Object.keys(qzHist()).filter(function (x) { return !qzHist()[x].ok; }).length && qzErr; renderQuizPage(); }); R.hidden = true; }
    else { qzOpts(O, k, e.c, function () {}); R.textContent = q[3]; }
    c.appendChild(R); L.appendChild(c);
  });
  L.appendChild(el("p", "mu", n + " question" + (n > 1 ? "s" : "") + " sur " + QZ.length + " déjà vue" + (n > 1 ? "s" : "") + "."));
}
if ($("rgBack")) $("rgBack").onclick = function (e) { if (history.length > 1) { e.preventDefault(); history.back(); } };
if ($("qzErrB")) $("qzErrB").onclick = function () { qzErr = !qzErr; renderQuizPage(); window.scrollTo(0, 0); };
/* exercice SOS (admin) : alerte de test à des testeurs choisis + accusés de réception renvoyés par les téléphones */
var exoPoll = 0;
function exoDev(ua) { ua = ua || ""; return /iPhone|iPad/.test(ua) ? "iPhone" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /SM-|Samsung/i.test(ua) ? "Samsung · Chrome" : /Android/.test(ua) ? "Android · Chrome" : /Windows|Macintosh/.test(ua) ? "Ordinateur" : ""; }
function exoSec(s) { return s < 90 ? s + " s" : Math.round(s / 60) + " min"; }
function exoLoad() {
  if (!sb || !isAdmin) return;
  var keep = (ls("nc-exo-c") || "").split(",");
  sb.rpc("exo_membres").then(function (r) {
    var B = $("exoMb"); B.textContent = ""; (r.data || []).forEach(function (m) {
      var l = el("label", "chk" + (m.n ? "" : " exo-off")), c = el("input"); c.type = "checkbox"; c.value = m.uid; c.checked = m.n > 0 && keep.indexOf(m.uid) > -1; c.disabled = !m.n;
      l.appendChild(c); l.appendChild(document.createTextNode(" " + m.pseudo + (m.n > 1 ? " (" + m.n + " appareils)" : m.n ? "" : " · notifications non activées"))); B.appendChild(l);
    });
    var L0 = r.data || [], k0 = L0.filter(function (m) { return m.n; }).length;
    if (L0.length) B.insertBefore(el("p", "mu", k0 + " membre" + (k0 > 1 ? "s" : "") + " sur " + L0.length + " peuvent recevoir les alertes. Les autres, en gris, n'ont pas activé les notifications."), B.firstChild);
  });
  sb.from("exercices").select("id,t,scenario").order("id", { ascending: false }).limit(20).then(function (r) {
    var S = $("exoSel"), v = S.value; S.textContent = "";
    (r.data || []).forEach(function (x) { S.appendChild(new Option(new Date(x.t).toLocaleString("fr-CH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) + " · " + x.scenario, x.id)); });
    if (v && S.querySelector('option[value="' + v + '"]')) S.value = v; exoShow();
  });
}
function exoShow() {
  var id = +$("exoSel").value, R = $("exoRes"); R.textContent = ""; if (!id) { R.appendChild(el("p", "mu", "Aucun exercice pour l'instant.")); return; }
  sb.rpc("exo_resultats", { p_exo: id }).then(function (r) {
    R.textContent = ""; var L = r.data || [], ok = L.filter(function (x) { return x.recu_s != null; }).length;
    R.appendChild(el("p", "mu", ok + " appareil" + (ok > 1 ? "s" : "") + " sur " + L.length + " ont reçu l'alerte."));
    L.forEach(function (x) {
      var d = el("div", "exo-r " + (x.recu_s != null ? "ok" : x.envoi !== "ok" ? "ko" : "wait"));
      d.appendChild(el("b", 0, x.pseudo + (exoDev(x.ua) ? " · " + exoDev(x.ua) : "")));
      d.appendChild(el("span", 0, x.recu_s != null ? "✓ reçue en " + exoSec(Math.max(0, x.recu_s)) + (x.ouvert_s != null ? " · ouverte après " + exoSec(x.ouvert_s) : " · pas encore ouverte") : x.envoi !== "ok" ? "✗ " + x.envoi : "… pas encore reçue"));
      R.appendChild(d);
    });
  });
}
if ($("exoGo")) {
  $("exoSel").onchange = exoShow; $("exoRf").onclick = exoLoad;
  $("exoGo").onclick = function () {
    var ids = Array.prototype.map.call(document.querySelectorAll("#exoMb input:checked"), function (c) { return c.value; });
    $("exoMsg").textContent = ""; if (!ids.length) { $("exoMsg").textContent = "Cochez au moins un testeur."; return; }
    if (!confirm("Envoyer l'alerte d'exercice à " + ids.length + " testeur" + (ids.length > 1 ? "s" : "") + " ?")) return;
    ls("nc-exo-c", ids.join(",")); $("exoGo").disabled = true;
    sb.functions.invoke("exercice", { body: { uids: ids, scenario: $("exoSc").value } }).then(function (r) {
      $("exoGo").disabled = false;
      if (r.error || !r.data || !r.data.id) { $("exoMsg").textContent = "Envoi impossible. Réessayez."; return; }
      toast("Exercice envoyé à " + r.data.envoyes + " appareil" + (r.data.envoyes > 1 ? "s" : "")); $("exoSel").value = "";
      clearInterval(exoPoll); var n = 0; exoLoad(); exoPoll = setInterval(function () { if (++n > 18 || cur() !== "admin") { clearInterval(exoPoll); return; } exoShow(); }, 10000);
    });
  };
}
/* salon : 300 caractères pour les membres, 1000 pour l'admin (annonces @tous) — limite aussi vérifiée par la base */
function slMax() { return isAdmin || cptNC() ? 1000 : 300; } /* admin et compte officiel Nauticonnect (la base contrôle aussi) */
/* déc. 2026 : Samsung Internet efface souvent la connexion et bloque les notifications → on guide vers Chrome */
function renderSbWarn() {
  var C = $("sbWarn"); if (!C) return;
  C.hidden = !isSamsung() || Date.now() - (+ls("nc-sbwarn2") || 0) < 14 * 864e5;
  if (!C.hidden && $("sbWarnGo")) $("sbWarnGo").textContent = sbTwa() ? "Comment faire ?" : "Ouvrir dans Chrome";
}
function sbTwa() { return isTwa() || matchMedia("(display-mode: standalone)").matches; }
/* ouvre Nauticonnect dans Chrome d'un geste (lien spécial Android) ; sans Chrome, on propose de l'installer */
var CHROME_URL = "intent://nauticonnect.ch/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=" + encodeURIComponent("https://play.google.com/store/apps/details?id=com.android.chrome") + ";end";
if ($("sbWarnGo")) $("sbWarnGo").onclick = function () {
  var twa = sbTwa();
  if (!twa) { location.href = CHROME_URL; setTimeout(sbHelp, 1500); return; } /* si Chrome ne s'est pas ouvert, on montre la marche à suivre */
  sbHelp();
};
function sbHelp() {
  if (document.hidden) return; /* Chrome s'est ouvert : rien à montrer */
  var md = modal("Utiliser Nauticonnect avec Chrome"), bx = md.bx, twa = sbTwa();
  bx.appendChild(el("p", "mu", "Samsung Internet efface souvent la connexion et bloque les alertes. Avec Chrome, vous restez connecté et recevez les SOS et l'alerte vaudaire."));
  if (!twa) { var go = el("a", "btn", "Ouvrir dans Chrome"); go.href = CHROME_URL; go.style.cssText = "display:block;text-align:center;margin:10px 0"; bx.appendChild(go); bx.appendChild(el("p", "mu", "Dans Chrome, connectez-vous une fois, puis menu ⋮ › « Installer l'appli ». Si le bouton ne marche pas :")); }
  var ol = el("ol", "sb-steps");
  (twa ? ["Ouvrez les Réglages du téléphone › Applications › Choisir les applications par défaut.", "Application de navigation : choisissez Chrome.", "Fermez complètement Nauticonnect, puis rouvrez-la.", "Connectez-vous une dernière fois, puis Profil › Notifications › Activer."]
    : ["Ouvrez Chrome et allez sur nauticonnect.ch.", "Connectez-vous avec votre e-mail et votre mot de passe.", "Menu ⋮ › « Ajouter à l'écran d'accueil » (ou « Installer l'appli »).", "Supprimez l'ancienne icône Nauticonnect de Samsung Internet."]).forEach(function (t) { ol.appendChild(el("li", 0, t)); });
  bx.appendChild(ol);
  var ok = el("button", "btn g", "J'ai compris"); ok.onclick = md.close; bx.appendChild(ok);
}
if ($("sbWarnX")) $("sbWarnX").onclick = function () { ls("nc-sbwarn2", String(Date.now())); renderSbWarn(); };
/* bannière animée */
var heroRunning = false;
function heroStart() { if (document.querySelector(".hero").classList.contains("photo")) return; if (!heroRunning && !$("v-accueil").hidden) { heroRunning = true; heroSize(); requestAnimationFrame(heroDraw); } }
var cv = $("heroCv"), cx = cv.getContext("2d"), t0 = performance.now(), still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
function heroSize() { var r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1; cv.width = r.width * d; cv.height = r.height * d; cx.setTransform(d, 0, 0, d, 0, 0); }
function ridge(w, base, amp, seed, col) { cx.beginPath(); cx.moveTo(0, base); for (var x = 0; x <= w; x += 6) { var y = base - amp * (.55 * Math.sin(x * .012 + seed) + .3 * Math.sin(x * .031 + seed * 2) + .15 * Math.sin(x * .07 + seed * 3)); y -= amp * .9 * Math.max(0, 1 - Math.abs(x - w * (.62 + seed * .05)) / (w * .18)); cx.lineTo(x, y); } cx.lineTo(w, base + 400); cx.lineTo(0, base + 400); cx.closePath(); cx.fillStyle = col; cx.fill(); }
function heroDraw(now) {
  var r = cv.getBoundingClientRect(), w = r.width, h = r.height, t = (now - t0) / 1000; cx.clearRect(0, 0, w, h);
  var hz = h * .72, g = cx.createRadialGradient(w * .78, hz - 6, 4, w * .78, hz - 6, 140);
  g.addColorStop(0, "rgba(255,214,150,.95)"); g.addColorStop(.18, "rgba(255,176,110,.55)"); g.addColorStop(1, "rgba(255,160,100,0)"); cx.fillStyle = g; cx.fillRect(0, 0, w, h);
  cx.fillStyle = "rgba(255,230,190,.95)"; cx.beginPath(); cx.arc(w * .78, hz - 4, 16, 0, 7); cx.fill();
  for (var i = 0; i < 22; i++) { cx.fillStyle = "rgba(255,255,255," + (.25 + .35 * Math.abs(Math.sin(t * .6 + i))) + ")"; cx.fillRect((i * 97.3) % w, (i * 41.7) % (h * .32) + 8, 1.6, 1.6); }
  ridge(w, hz, 46, .4, "rgba(52,74,120,.55)"); ridge(w, hz + 4, 30, 1.7, "rgba(28,48,84,.8)");
  var lg = cx.createLinearGradient(0, hz, 0, h); lg.addColorStop(0, "#2a5c86"); lg.addColorStop(1, "#0d3557"); cx.fillStyle = lg; cx.fillRect(0, hz + 4, w, h - hz);
  cx.fillStyle = "rgba(255,190,130,.5)"; for (var k = 0; k < 7; k++) { var ww = 40 - k * 4 + 6 * Math.sin(t * 1.3 + k); cx.fillRect(w * .78 - ww / 2, hz + 10 + k * 7, ww, 2); }
  cx.strokeStyle = "rgba(255,255,255,.14)"; cx.lineWidth = 1.2;
  for (var j = 0; j < 5; j++) { var y0 = hz + 18 + j * 12; cx.beginPath(); cx.moveTo(0, y0); for (var x = 0; x <= w; x += 8) cx.lineTo(x, y0 + 2.5 * Math.sin(x * .04 + t * (still ? 0 : 1.2) + j)); cx.stroke(); }
  var bx = w * .24 + (still ? 0 : Math.sin(t * .25) * 10), by = hz + 20 + (still ? 0 : Math.sin(t * 1.4) * 1.5);
  cx.fillStyle = "rgba(255,255,255,.92)"; cx.beginPath(); cx.moveTo(bx, by - 34); cx.lineTo(bx, by - 4); cx.lineTo(bx + 20, by - 4); cx.closePath(); cx.fill();
  cx.fillStyle = "rgba(255,255,255,.7)"; cx.beginPath(); cx.moveTo(bx - 2, by - 28); cx.lineTo(bx - 2, by - 4); cx.lineTo(bx - 14, by - 4); cx.closePath(); cx.fill();
  cx.fillStyle = "#0a2740"; cx.beginPath(); cx.moveTo(bx - 18, by - 2); cx.lineTo(bx + 24, by - 2); cx.lineTo(bx + 18, by + 4); cx.lineTo(bx - 13, by + 4); cx.closePath(); cx.fill();
  if (!still && !document.hidden && !$("v-accueil").hidden && !document.querySelector(".hero.photo")) requestAnimationFrame(heroDraw); else heroRunning = false;
}
window.addEventListener("resize", heroSize); document.addEventListener("visibilitychange", heroStart);
function photoUrl(path) { return sb ? sb.storage.from("photos").getPublicUrl(path).data.publicUrl : ""; }
function applyBanner() {
  var h = document.querySelector(".hero"), p = REG.banniere;
  $("heroPh").style.backgroundImage = 'url("' + (p ? photoUrl(p) : (window.ncSky ? ncSky() : "fond-accueil.svg?v=1")) + '")'; if ($("nceBg")) $("nceBg").style.backgroundImage = $("heroPh").style.backgroundImage; h.classList.add("photo"); h.classList.toggle("art", !p);
}
$("phIn").onchange = function () {
  var f = this.files && this.files[0], inp = this; if (!f || !isAdmin) return; var lb = $("phPick"); lb.firstChild.textContent = "Envoi… ";
  shrink(f, 2000).then(function (blob) {
    var path = uid + "/banniere-" + Date.now() + ".jpg";
    return sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" }).then(function (r) {
      if (r.error) throw r.error; var old = REG.banniere;
      return sb.from("reglages").upsert({ k: "banniere", v: path }).then(function (r2) { if (r2.error) throw r2.error; REG.banniere = path; applyBanner(); if (old && old.indexOf(uid + "/") === 0) sb.storage.from("photos").remove([old]); });
    });
  }).then(function () { lb.firstChild.textContent = "Choisir une photo"; toast("Bannière mise à jour"); }, function () { lb.firstChild.textContent = "Échec, réessayer"; }).then(function () { inp.value = ""; });
};
$("phReset").onclick = function () {
  if (!isAdmin || !confirm("Remettre l'image de bannière par défaut pour tout le monde ?")) return;
  var old = REG.banniere;
  sb.from("reglages").upsert({ k: "banniere", v: "" }).then(function (r) { if (r.error) { toast("Action impossible."); return; } REG.banniere = ""; applyBanner(); toast("Image par défaut remise"); if (old && old.indexOf(uid + "/") === 0) sb.storage.from("photos").remove([old]); });
};
/* carte « Nouveau » de l'accueil (réglée par l'admin, fermable par chacun) */
var TIPS = [["En panne sur le lac ? Le bouton SOS prévient tout de suite les bateaux proches.", "panne"], ["Créez votre alerte vent sur mesure : votre port, la force et la direction qui vous intéressent.", "profil"], ["Lancez « Mes sorties » en quittant le port : trajet, distance et vitesse sont enregistrés.", "carnet"], ["Vous avez fait le plein ? Indiquez le prix dans Ports, ça aide tous les plaisanciers.", "ports"], ["La boussole vous donne le cap et la direction du port le plus proche.", "boussole"], ["14 webcams pour regarder le lac avant de partir.", "webcams"], ["Envie d'une escale ? Les restos avec ponton sont dans Escales.", "restos"], ["Touchez « Rencontrer des amis » sur l'accueil : les autres voient que vous êtes sur l'eau.", "ponton"], ["Partagez votre position avec vos amis le temps d'une sortie, puis elle s'arrête toute seule.", "ponton"], ["Ajoutez vos ports dans Météo pour voir les prévisions de vent des prochains jours.", "meteo"], ["Révisez les 12 nœuds marins essentiels, expliqués pas à pas.", "noeuds"], ["Une question sur une fonction ? Tout est expliqué dans le mode d'emploi de l'appli.", "aide"], ["Vous voyez un bateau qui coule, abîmé ou mal amarré ? Signalez-le depuis le bouton SOS, le propriétaire est prévenu.", "panne"], ["Grue ou rampe de mise à l'eau ? Filtrez « Mise à l'eau » dans Ports pour trouver où sortir ou mettre votre bateau.", "ports"], ["Envoyez une photo dans vos messages privés : seuls vous et votre contact peuvent la voir.", "ponton"], ["Touchez « Boussole » sur un port ou une escale : l'appli vous guide jusqu'à lui, même sans réseau mobile.", "ports"], ["Feux de tempête, vaudaire, priorités : de courtes vidéos expliquent tout dans Météo › Vidéos explicatives.", "meteo"], ["Le baromètre de Météo vous prévient quand la pression chute d'un coup : souvent un coup de vent ou un orage qui arrive. Réglez l'alerte dans Profil › Notifications.", "meteo"]];
/* astuce de la semaine : la même que la notification du dimanche 10h03, affichée jusqu'au dimanche suivant */
function tipNow() {
  var d = new Date(), z = new Date(d.toLocaleString("en-US", { timeZone: "Europe/Zurich" })), back = z.getDay();
  if (back === 0 && (z.getHours() < 10 || (z.getHours() === 10 && z.getMinutes() < 3))) back = 7;
  var sun = d.getTime() - back * 864e5 - ((z.getHours() * 60 + z.getMinutes()) - 603) * 6e4; /* dimanche 10h03 (heure suisse) */
  var t = TIPS[Math.floor(sun / 6048e5) % TIPS.length];
  return { id: "tip-" + Math.floor(sun / 864e5), t: "Le saviez-vous ?", s: t[0], go: t[1], k: "Astuce de la semaine", at: sun };
}
function nwShow() {
  var o = null; try { o = JSON.parse(REG.nouveau || "null"); } catch (e) {}
  if (!(o && o.t) || (o.go === "notif" && !real())) o = null; /* « activez les notifications » : il faut un compte */
  var tp = tipNow();
  if (o && ls("nc-nouveau") !== String(o.id) && (+o.id || 0) > tp.at) return o; /* carte publiée par l'admin depuis dimanche : prioritaire */
  if (ls("nc-tip") !== tp.id) return tp;
  return null;
}
/* annonce jaune de l'admin : s'ouvre en fenêtre au-dessus de l'accueil, une seule fois par membre (10 déc. 2026) */
var annDone = false;
function annPop(w) {
  if (annDone || $("annPop") || !real() || !popFree()) return; annDone = true; popMark();
  var ov = el("div", "ann-ov"); ov.id = "annPop"; var bx = el("div", "ann-bx"); bx.setAttribute("role", "dialog"); bx.setAttribute("aria-modal", "true");
  var x = el("button", "ann-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Fermer");
  bx.appendChild(x); bx.appendChild(el("span", "ann-k", w.k || "Nouveau")); bx.appendChild(el("b", "ann-t", w.t)); if (w.s) bx.appendChild(el("p", "ann-s", w.s));
  var go = el("button", "btn ann-go", w.bt || "Découvrir"); go.type = "button"; bx.appendChild(go);
  var ok = el("button", "ann-ok", "Fermer"); ok.type = "button"; bx.appendChild(ok);
  ov.appendChild(bx); document.body.appendChild(ov);
  function close() { ls("nc-nouveau", String(w.id)); ov.remove(); renderNw(); }
  x.onclick = ok.onclick = close; ov.onclick = function (e) { if (e.target === ov) close(); };
  /* bouton « notif » (déc. 2026) : active les notifications directement ; déjà activées : pas de bouton */
  if (w.go === "notif" && mySub && myAbo) go.hidden = true;
  go.onclick = function () { if (w.go === "notif") { close(); notifGo(); return; } if (w.tab) { waTab = w.tab; ls("nc-watab", w.tab); } close(); location.hash = "#" + (w.go || "aide"); };
}
function nwGet() { try { var o = JSON.parse(REG.nouveau || "null"); return o && o.t ? o : null; } catch (e) { return null; } }
function renderNw() {
  var c = $("nwHome"); if (!c) return;
  var w = nwShow(); NWCUR = w; c.hidden = true; if (w && w.jaune && String(w.id).indexOf("tip-") !== 0) try { annPop(w); } catch (e) {} /* déc. 2026 : affichée dans la carte « coup de pouce » (une seule carte à la fois) */ if (typeof renderNudge === "function" && $("nudge")) try { renderNudge(); } catch (e) {}
  if (w) { c.querySelector(".nw-k").textContent = w.k || "Nouveau"; $("nwT").textContent = w.t; $("nwS").textContent = w.s || ""; $("nwS").hidden = !w.s; $("nwB").textContent = w.b || ""; $("nwB").hidden = !w.b; $("nwGo").href = "#" + (w.go || "aide"); }
  var o = nwGet();
  if ($("nwInT") && document.activeElement !== $("nwInT") && document.activeElement !== $("nwInS")) { $("nwInT").value = o ? o.t : ""; $("nwInS").value = o ? o.s || "" : ""; if ($("nwInB")) $("nwInB").value = o ? o.b || "" : ""; if (o && o.go) $("nwInGo").value = o.go; }
  if ($("nwAdmSum")) $("nwAdmSum").textContent = o ? "En ligne : " + o.t : "Admin · aucune carte en ligne";
}
function nwClose() { var o = NWCUR; if (o) ls(String(o.id).indexOf("tip-") === 0 ? "nc-tip" : "nc-nouveau", String(o.id)); $("nwHome").hidden = true; renderNw(); }
$("nwX").onclick = nwClose; $("nwGo").onclick = function () { nwClose(); };
function nwPut(v, msg) { sb.from("reglages").upsert({ k: "nouveau", v: v }).then(function (r) { if (r.error) { toast("Action impossible."); return; } REG.nouveau = v; renderNw(); toast(msg); }); }
$("nwSave").onclick = function () {
  if (!isAdmin) return; var t = $("nwInT").value.trim(); if (!t) { toast("Indiquez un titre."); return; }
  nwPut(JSON.stringify({ id: String(Date.now()), t: t, s: $("nwInS").value.trim(), b: ($("nwInB") ? $("nwInB").value.trim() : ""), go: $("nwInGo").value }), "Carte publiée pour tous les membres");
};
$("nwOff").onclick = function () { if (!isAdmin || !confirm("Retirer la carte « Nouveau » pour tout le monde ?")) return; nwPut("", "Carte retirée"); };
/* installation */
var deferredInstall = null;
window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); deferredInstall = e; $("installBox").hidden = /Android/i.test(navigator.userAgent); }); /* Android : encart Google Play à la place (psBox) */
$("installBtn").onclick = function () { if (!deferredInstall) return; deferredInstall.prompt(); deferredInstall.userChoice.then(function () { deferredInstall = null; $("installBox").hidden = true; }); };
window.addEventListener("appinstalled", function () { $("installBox").hidden = true; toast("Nauticonnect est installé !"); });
/* mise à jour automatique : dès qu'une nouvelle version est en ligne, l'appli se recharge toute seule (plus besoin de la fermer) */
if ("serviceWorker" in navigator && location.protocol === "https:") {
  var swHad = !!navigator.serviceWorker.controller, swReloading = false, swPending = false;
  navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(function (r) {
    function chk() { if (!document.hidden) r.update().catch(function () {}); }
    document.addEventListener("visibilitychange", chk); window.addEventListener("online", chk);
    setInterval(chk, 5 * 60000);
  }).catch(function () {});
  function swBusy() { var a = document.activeElement; return !!(a && (a.tagName === "TEXTAREA" || a.tagName === "INPUT") && a.value); }
  function swGo() { if (swReloading) return; swReloading = true; location.reload(); }
  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (!swHad) { swHad = true; return; } /* première installation : rien à recharger */
    if (document.hidden) return swGo();
    /* appli à l'écran : on ne recharge pas sous les yeux du membre ; la nouvelle version s'applique quand il quitte l'appli (18 déc. 2026) */
    swPending = true;
  });
  document.addEventListener("visibilitychange", function () { if (swPending && document.hidden) swGo(); });
}

/* retour dans l'appli après une pause (ex. laissée ouverte toute la nuit) : on remet TOUT à jour, météo comprise */
var ncHidAt = 0;
function ncBack() {
  if (document.hidden) { ncHidAt = ncHidAt || Date.now(); return; }
  var away = ncHidAt ? Date.now() - ncHidAt : 0; ncHidAt = 0;
  if (away < 5 * 60000) return;
  try { loadWind(true); lacAt = 0; if (cur() === "meteo") loadLac(); } catch (e) {}
  if (sb) sb.auth.getSession().catch(function () {}).then(function () { return loadAll(); }).catch(function () {}).then(function () { try { renderAll(); } catch (e) {} });
  else try { renderAll(); } catch (e) {}
}
document.addEventListener("visibilitychange", ncBack);
window.addEventListener("pageshow", function (e) { if (e.persisted) { ncHidAt = ncHidAt || 1; ncBack(); } });
/* ================= MENU LATÉRAL ================= */
function mnShow(on) {
  $("mnDr").hidden = !on; $("mnBg").hidden = !on; 
  if (on) { $("mnAdm").hidden = !realAdmin; var v = cur(); Array.prototype.forEach.call($("mnDr").querySelectorAll("a"), function (a) { a.classList.toggle("on", (a.getAttribute("href").slice(1) || "accueil") === v); }); }
}
/* bouton menu en haut à gauche de chaque page */
Array.prototype.forEach.call(document.querySelectorAll(".hd, .hero-top, .wa-top"), function (hd) {
  var b = document.createElement("button"); b.type = "button"; b.className = "mnb"; b.setAttribute("aria-label", "Menu");
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  b.onclick = function (e) { e.preventDefault(); mnShow(true); };
  hd.insertBefore(b, hd.firstChild);
});
/* bouton menu flottant : reste visible en haut à gauche quand on descend dans une page (déc. 2026) */
(function () {
  var f = document.createElement("button"); f.type = "button"; f.id = "mnFloat"; f.className = "mnb"; f.setAttribute("aria-label", "Menu");
  f.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
  f.onclick = function (e) { e.preventDefault(); mnShow(true); };
  document.body.appendChild(f);
  var tk = false;
  function upd() { tk = false; var v = cur(); f.classList.toggle("on", window.scrollY > 110 && v !== "ponton" && !document.documentElement.classList.contains("splashing")); }
  window.addEventListener("scroll", function () { if (!tk) { tk = true; requestAnimationFrame(upd); } }, { passive: true });
  window.addEventListener("hashchange", function () { setTimeout(upd, 60); });
})();
$("mnX").onclick = $("mnBg").onclick = function () { mnShow(false); };
Array.prototype.forEach.call($("mnDr").querySelectorAll("a"), function (a) { a.addEventListener("click", function () { mnShow(false); }); });
window.addEventListener("hashchange", function () { mnShow(false); });

/* ================= MÉTÉO : carrés qui ouvrent chaque rubrique (déc. 2026) ================= */
var WXP = null;
function wxPane(k, push) {
  var m = $("wxMain"); if (!m) return;
  Array.prototype.forEach.call(document.querySelectorAll("#v-meteo .wxp"), function (p) { p.hidden = p.getAttribute("data-wp") !== k; });
  m.hidden = !!k; var was = WXP; WXP = k || null; $("v-meteo").classList.toggle("wxon", !!k);
  if (k && push) { try { history.pushState({ wxp: k }, "", location.href); } catch (e) {} }
  window.scrollTo(0, 0);
  if (k) [60, 400].forEach(function (d) { setTimeout(function () { try { if (k === "balises") wxRender(); window.dispatchEvent(new Event("resize")); } catch (e) {} }, d); });
  if (!k && was) { var t = document.querySelector('#v-meteo [data-wo="' + was + '"]'); if (t) setTimeout(function () { try { t.scrollIntoView({ block: "center" }); } catch (e) {} }, 30); }
}
Array.prototype.forEach.call(document.querySelectorAll("#v-meteo [data-wo]"), function (b) { b.onclick = function () { LKRET = ""; lkBack(false); wxPane(b.getAttribute("data-wo"), true); }; });
Array.prototype.forEach.call(document.querySelectorAll("#v-meteo .wxp-x"), function (b) { b.onclick = function () { if (history.state && history.state.wxp) history.back(); else wxPane(null); }; });
window.addEventListener("popstate", function (e) { if (WXP && !(e.state && e.state.wxp)) wxPane(null); });
window.addEventListener("hashchange", function () { if (WXP && cur() !== "meteo") wxPane(null); });
/* ================= CORNE DE BRUME ================= */
/* son créé directement par le téléphone (pas de fichier à télécharger) */
var hornCtx = null, sosSeen = null;
function hornOn() { return ls("nc-corne") !== "0"; }
function hornUnlock() { try { if (!hornCtx) hornCtx = new (window.AudioContext || window.webkitAudioContext)(); if (hornCtx.state === "suspended") hornCtx.resume(); } catch (e) {} }
document.addEventListener("pointerdown", hornUnlock, { passive: true });
function hornBlast(c, t0, dur) {
  var out = c.createGain(); out.gain.setValueAtTime(0.0001, t0);
  out.gain.exponentialRampToValueAtTime(0.9, t0 + 0.35); out.gain.setValueAtTime(0.9, t0 + dur - 0.5); out.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  var lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 650; lp.Q.value = 4;
  lp.connect(out); out.connect(c.destination);
  [[110, "sawtooth", 0.5], [110.8, "sawtooth", 0.4], [55, "square", 0.25], [220, "triangle", 0.15]].forEach(function (x) {
    var o = c.createOscillator(), g = c.createGain(); o.type = x[1];
    o.frequency.setValueAtTime(x[0] * 0.92, t0); o.frequency.exponentialRampToValueAtTime(x[0], t0 + 0.3);
    g.gain.value = x[2]; o.connect(g); g.connect(lp); o.start(t0); o.stop(t0 + dur + 0.05);
  });
}
function horn() {
  hornUnlock(); var c = hornCtx; if (!c) return;
  var t = c.currentTime + 0.05; hornBlast(c, t, 2.2); hornBlast(c, t + 2.8, 2.2);
  try { navigator.vibrate && navigator.vibrate([600, 300, 600]); } catch (e) {}
}
function sosCheck(rows) {
  var ids = rows.map(function (a) { return a.id; });
  if (sosSeen) {
    var neuf = rows.filter(function (a) { return sosSeen.indexOf(a.id) < 0 && a.auteur !== uid && a.etat === "ouverte"; });
    if (neuf.length && hornOn() && !document.hidden) { corne(); toast("En difficulté : " + (neuf[0].zone || "sur le lac"), 5000); }
  }
  sosSeen = ids;
}
$("nfCorne").checked = hornOn();
$("nfCorne").onchange = function () { ls("nc-corne", this.checked ? "1" : "0"); };
$("nfCorneTest").onclick = horn;

/* ================= ENTRAIDE DU LAC (en ligne le 24 déc. 2026) =================
   Bandeau calme quand il n'y a rien, rouge et précis quand une alerte est en cours ; page SOS réordonnée.
   L'envoi des alertes, les notifications et la corne ne passent pas par ici. */
try { localStorage.removeItem("nc-veille"); } catch (e) {}
function veT(f, d) { return DE_ ? d : f; }
/* lecture trop vieille ou ratée : on ne dit pas « aucune alerte » */
function veOk() { return Date.now() - VAT < 10 * 6e4 && navigator.onLine !== false; }
function veWait() { return !VAT && navigator.onLine !== false && performance.now() < 12000; }
setTimeout(function () { if (!VAT) { veHome(); if (cur() === "panne") vePage(); } }, 12500);
function veWhere(a) { return veT("Près de ", "Bei ") + (a.zone === "Position GPS" && a.lat != null ? nearZ(a.lat, a.lon)[0] : a.zone) + " · " + ago(a.maj); }
function veTitle(a) { return a.auteur === uid ? (a.genre === "signal" ? veT("Votre signalement", "Ihre Meldung") : veT("Votre alerte est active", "Ihr Alarm ist aktiv")) : a.genre === "signal" ? veT("Bateau signalé", "Boot gemeldet") : /pagaie|^Autre$/.test(a.probleme || "") ? veT("Besoin d'aide", "Hilfe gebraucht") : veT("Bateau en panne", "Boot mit Panne"); }
function veHome() {
  var b = document.querySelector(".sosbar2"); if (!b) return; $("alertPill").hidden = true;
  var t = b.querySelector("b"), r = activeAlerts().sort(function (x, y) { return (y.genre !== "signal" || y.urgent ? 1 : 0) - (x.genre !== "signal" || x.urgent ? 1 : 0) || ts(y.maj) - ts(x.maj); }), a = r[0];
  b.classList.toggle("ve-on", !!a); t.textContent = "";
  if (SOSP && (SOSP.voir || sosVieux())) { b.classList.add("ve-on"); t.appendChild(el("span", "ve-k", veT("Votre alerte n'est pas partie", "Ihr Alarm ist nicht gesendet"))); t.appendChild(el("small", 0, veT("Touchez pour voir votre position et appeler", "Tippen: Position ansehen und anrufen"))); return; }
  t.appendChild(el("span", "ve-k", !a ? veT("Entraide du lac", "Hilfe auf dem See") : r.length > 1 ? r.length + veT(" alertes en cours", " aktive Alarme") : veTitle(a)));
  t.appendChild(el("small", 0, a ? veWhere(a) : veOk() ? veT("Aucune alerte en cours", "Kein aktiver Alarm") : !veWait() ? veT("Alertes pas à jour, vérifiez la connexion", "Alarme nicht aktuell, Verbindung prüfen") : veT("Lecture des alertes…", "Alarme werden geladen…")));
}
var veOrd = false;
function veLayout() {
  if (veOrd) return; veOrd = true;
  var S = $("v-panne"), box = S.querySelector(".sosbox"), map = $("pnMap").parentElement, warn = S.querySelector(".card.warn"), h2 = $("pnList").previousElementSibling;
  box.querySelector(".t").textContent = veT("Entraide du lac", "Hilfe auf dem See");
  $("pnSos").innerHTML = veT("Je suis<br>en panne", "Ich habe<br>eine Panne"); $("sgBtn").innerHTML = veT("Je signale<br>un bateau", "Ich melde<br>ein Boot");
  var u = el("div", "ve-u"), x = el("span"); x.appendChild(el("b", 0, veT("Quelqu'un est en danger ?", "Ist jemand in Gefahr?"))); x.appendChild(document.createTextNode(veT("Appelez d'abord les secours.", "Rufen Sie zuerst die Rettung."))); u.appendChild(x);
  [["117", veT("Appeler le 117, police suisse", "117 anrufen, Schweizer Polizei")], ["112", veT("Appeler le 112, urgences Europe", "112 anrufen, Notruf Europa")]].forEach(function (n) { var l = el("a", 0, n[0]); l.href = "tel:" + n[0]; l.setAttribute("aria-label", n[1]); u.appendChild(l); });
  box.insertAdjacentElement("afterend", u);
  u.insertAdjacentElement("afterend", $("pnForm")); $("pnForm").insertAdjacentElement("afterend", $("sgForm")); $("sgForm").insertAdjacentElement("afterend", $("pnMsg"));
  $("pnMsg").insertAdjacentElement("afterend", map); map.classList.add("ve-map"); map.querySelector("b").id = "veSt"; map.querySelector(".mu").id = "veHint";
  h2.hidden = true; map.insertAdjacentElement("afterend", $("pnList")); $("pnList").insertAdjacentElement("afterend", warn); warn.insertAdjacentElement("afterend", $("locBox"));
  /* la carte montre les ports à choisir seulement pendant qu'on remplit une alerte */
  ["pnSos", "sgBtn"].forEach(function (id) { $(id).addEventListener("click", function () { veMap(); vePage(); }); });
}
function vePage() {
  veLayout(); var n = activeAlerts().length, f = pnE === 2;
  $("veSt").textContent = n ? n + (n > 1 ? veT(" alertes en cours", " aktive Alarme") : veT(" alerte en cours", " aktiver Alarm")) : veOk() ? veT("Aucune alerte en cours", "Kein aktiver Alarm") : veWait() ? veT("Lecture des alertes…", "Alarme werden geladen…") : veT("Alertes pas à jour", "Alarme nicht aktuell");
  $("veHint").textContent = f ? veT("Chaque point est un port.", "Jeder Punkt ist ein Hafen.") : n ? veT("Touchez un point rouge pour voir l'alerte.", "Tippen Sie auf einen roten Punkt, um den Alarm zu sehen.") : veOk() ? veT("Les pannes et les bateaux signalés par les membres s'affichent ici.", "Hier erscheinen Pannen und Boote, die Mitglieder melden.") : veWait() ? "" : veT("Vérifiez votre connexion. En cas de danger, appelez le 117.", "Prüfen Sie Ihre Verbindung. Bei Gefahr die 117 anrufen.");
  $("pnRoute").hidden = true;
  var W = $("pnWho"); if (me() && W.firstChild) W.firstChild.nodeValue = veT("Votre alerte partira au nom de ", "Ihr Alarm geht im Namen von ");
}
function veMap() {
  veLayout(); var s = $("pnMap"); s.textContent = ""; s.setAttribute("viewBox", "0 10 680 400");
  function mk(t, a, st, p) { var e = document.createElementNS(NS, t); for (var k in a) e.setAttribute(k, a[k]); if (st) e.setAttribute("style", st); (p || s).appendChild(e); return e; }
  mk("path", { "class": "lakefill", d: "M" + SHORE.map(function (p) { return X(p[1]).toFixed(1) + "," + Y(p[0]).toFixed(1); }).join(" L") + "Z" });
  if (pnE === 2) {
    var sel = $("pnZone").value === "" ? -1 : +$("pnZone").value;
    Z.forEach(function (z, i) { mk("circle", { cx: X(z[2]), cy: Y(z[1]), r: i === sel ? 11 : 8 }, "fill:" + (i === sel ? "var(--red)" : "var(--tx)") + ";stroke:var(--card);stroke-width:2"); mk("circle", { cx: X(z[2]), cy: Y(z[1]), r: 19 }, "fill:transparent;cursor:pointer").onclick = function () { $("pnZone").value = i; pnChoix(i); }; });
  }
  if (gp) mk("circle", { cx: X(gp.lon), cy: Y(gp.lat), r: 10 }, "fill:#2d7ff9;stroke:#fff;stroke-width:3");
  activeAlerts().forEach(function (a) {
    if (a.lat == null) return; var g = mk("g", { role: "button", tabindex: 0, "aria-label": veTitle(a) + ", " + veWhere(a) }, "cursor:pointer"), sg = a.genre === "signal" && !a.urgent, c = sg ? "#E08A00" : "#C8341A";
    mk("circle", { cx: X(a.lon), cy: Y(a.lat), r: 30 }, "fill:" + c + ";fill-opacity:.2", g); mk("circle", { cx: X(a.lon), cy: Y(a.lat), r: 14 }, "fill:" + c + ";stroke:#fff;stroke-width:4", g);
    g.onclick = function () { var t = $("al-" + a.id); if (t) t.scrollIntoView({ behavior: "smooth", block: "center" }); }; g.onkeydown = function (e) { if (e.key === "Enter") g.onclick(); };
  });
}
["online", "offline"].forEach(function (e) { window.addEventListener(e, function () { if (e === "online") load("alertes"); veHome(); if (cur() === "panne") vePage(); }); });

/* ================= PANNE ================= */
var gp = null, pbv = "", PB = ["Panne moteur", "Batterie / électricité", "Panne de carburant", "Échouement", "Hélice / safran", "Vent ou courant trop fort", "Matériel cassé (pagaie, aileron, mât…)", "Autre"];
Z.map(function (z, i) { return [z, i]; }).sort(function (a, b) { return alpha(a[0][0], b[0][0]); }).forEach(function (x) { var o = el("option", 0, "Zone : " + x[0][0]); o.value = x[1]; $("pnZone").appendChild(o); });
/* lieu de l'alerte : jamais deviné. À l'ouverture du formulaire rien n'est choisi ; l'envoi attend le GPS ou un port (26 déc. 2026).
   PNDEF ne sert qu'à l'affichage (distances, sauvetages proches) : dernière zone choisie, sinon Le Bouveret */
var PNDEF = (function () { var p = ls("nc-zone"); if (p === "" || !Z[+p]) Z.forEach(function (z, i) { if (z[0] === "Le Bouveret") p = i; }); return +p; })();
(function () { var o = el("option", 0, "Ou choisir le port le plus proche"); o.value = ""; $("pnZone").insertBefore(o, $("pnZone").firstChild); $("pnZone").value = ""; })();
function lieuManque(sel, gpsBtn, t) { if (/Recherche/.test($(gpsBtn).textContent)) t = Date.now() - SG.t0 < 10000 ? "Position GPS en cours de recherche, un instant." : "Le GPS cherche encore. Vous pouvez choisir le port le plus proche."; else { $(sel).classList.add("manq"); $(gpsBtn).scrollIntoView({ behavior: "smooth", block: "center" }); } pnMsg(t); toast(t); }
PB.forEach(function (t) { var b = el("button", 0, t); b.type = "button"; b.onclick = function () { pbv = t; pnEtape(3); }; $("pnPbs").appendChild(b); });
function pnPos() { var l = pnLieu(); if (l) return l; if (gp) return gp; var v = $("pnZone").value, z = Z[v === "" ? PNDEF : +v] || Z[PNDEF]; return { nom: z[0], lat: z[1], lon: z[2] }; }
function pnMsg(t) { $("pnMsg").textContent = t || ""; }
/* ---------- position du SOS (31 déc. 2026) ----------
   Le GPS part tout seul et ne s'arrête pas au premier échec : sans réseau, un téléphone peut mettre une minute ou plus.
   Il continue pendant qu'on remplit l'alerte, pendant l'attente du réseau et après l'envoi (dérive). */
var SG = { w: null, t0: 0, err: 0, re: null }, pnE = 0, pnT = null, pnN = 0, pnQm = false, SOSD = null;
function posNote(p) { try { var c = p.coords; localStorage.setItem("nc-pos", JSON.stringify({ lat: c.latitude, lon: c.longitude, prec: Math.round(c.accuracy || 0) || null, t: posT(p) })); } catch (e) {} }
function posT(p) { var t = +p.timestamp || 0, n = Date.now(); return t > n || n - t > 864e5 ? n : t; }
function gpAge() { return gp ? Date.now() - ts(gp.le) : 1e12; }
function sgpsOn() {
  if (SG.w != null || !navigator.geolocation) { if (!navigator.geolocation) SG.err = 2; return; }
  if (!SG.t0) SG.t0 = Date.now();
  var d = sosStock("nc-pos"); if (!gp && d && Date.now() - d.t < 6e5) { gp = { nom: "Position GPS", lat: d.lat, lon: d.lon, prec: d.prec, le: new Date(d.t).toISOString() }; sgpsVu(); }
  SG.w = navigator.geolocation.watchPosition(sgpsPos, sgpsKo, { enableHighAccuracy: true, maximumAge: 15000, timeout: 60000 });
  /* en parallèle, la position approximative ou récente du téléphone, souvent disponible tout de suite */
  navigator.geolocation.getCurrentPosition(sgpsPos, function () {}, { enableHighAccuracy: false, maximumAge: 6e5, timeout: 20000 });
}
function sgpsOff() { clearTimeout(SG.re); SG.re = null; if (SG.w != null) try { navigator.geolocation.clearWatch(SG.w); } catch (e) {} SG.w = null; SG.t0 = 0; SG.err = 0; }
function sgpsPos(p) {
  if (SG.w == null) return; var c = p.coords, pr = Math.round(c.accuracy || 0) || null, t = posT(p); if (pr > 3000) return;
  SG.err = 0; if (gp && t < ts(gp.le) - 5000) return; /* plus vieille que celle qu'on a */
  if (gp && gpAge() < 60000 && pr && gp.prec && pr > gp.prec * 2 && pr > 50) return; /* nettement moins précise */
  gp = { nom: "Position GPS", lat: c.latitude, lon: c.longitude, prec: pr, le: new Date(t).toISOString() }; posNote(p); sgpsVu();
}
function sgpsKo(e) {
  if (SG.w == null) return; SG.err = e.code === 1 ? 1 : e.code === 2 ? 2 : SG.err;
  try { navigator.geolocation.clearWatch(SG.w); } catch (x) {} SG.w = null; clearTimeout(SG.re);
  if (sgpsBesoin()) SG.re = setTimeout(function () { if (sgpsBesoin()) sgpsOn(); }, e.code === 1 ? 10000 : 3000); /* on relance : la localisation vient peut-être d'être activée */
  pnTxt();
}
function sgpsBesoin() { return pnE > 0 || !$("sgForm").hidden || (!!SOSP && SOSP.quoi === "pn") || !!SOSD; }
/* appelée à chaque nouvelle position */
function sgpsVu() {
  if (SOSP && SOSP.quoi === "pn") { sosPlace(SOSP); return; }
  if (SOSD) sosSuit();
  if (!$("sgForm").hidden && $("sgZone").value === "") { var z = nearZ(gp.lat, gp.lon); sgGp = { nom: z[0], lat: gp.lat, lon: gp.lon, prec: gp.prec, le: gp.le }; $("sgZone").classList.remove("manq"); pnMsg(); }
  if (pnE === 2 && pnLieu()) pnEtape(3); else pnTxt();
}
/* à plus de 10 km de tout port : l'alerte est sans doute donnée pour quelqu'un d'autre, on demande */
function pnLoin(g) { var z = nearZ(g.lat, g.lon), d = km(g.lat, g.lon, z[1], z[2]); return d > 10 ? d : 0; }
function pnLieu() {
  if (gp && (pnQm || !pnLoin(gp))) return gp; var v = $("pnZone").value, z = Z[+v]; return v === "" || !z ? null : { nom: z[0], lat: z[1], lon: z[2], port: 1 };
}
function pnEtat() {
  if (gp && pnLoin(gp) && !pnQm) return [0, L2("Le GPS vous situe à ", "Laut GPS sind Sie ") + Math.round(pnLoin(gp)) + L2(" km du lac.", " km vom See entfernt.")];
  if (gp) { var a = Math.round(gpAge() / 6e4); return a > 1 ? [1, L2("Dernière position connue, il y a ", "Letzte bekannte Position, vor ") + a + L2(" min. Le GPS cherche encore.", " Min. Das GPS sucht weiter.")] : [1, L2("Position GPS trouvée", "GPS-Position gefunden") + (gp.prec ? " (± " + gp.prec + " m)" : "")]; }
  if (SG.err === 1) return [0, L2("Position bloquée. Activez la localisation du téléphone et autorisez-la pour Nauticonnect.", "Standort blockiert. Schalten Sie die Ortung am Telefon ein und erlauben Sie sie für Nauticonnect.")];
  if (SG.err === 2 && NTV === 6) return [0, L2("Le GPS ne marche pas avec cette version de l'appli : mettez Nauticonnect à jour dans le Play Store. En attendant, l'alerte part avec le port le plus proche.", "Das GPS funktioniert mit dieser App-Version nicht: Aktualisieren Sie Nauticonnect im Play Store. Bis dahin geht der Alarm mit dem nächsten Hafen raus.")];
  if (SG.err === 2) return [0, L2("Position indisponible. Vérifiez que la localisation du téléphone est activée. L'appli réessaie.", "Standort nicht verfügbar. Prüfen Sie, ob die Ortung am Telefon aktiv ist. Die App versucht es weiter.")];
  return [0, Date.now() - SG.t0 < 10000 ? L2("Recherche de votre position…", "Ihre Position wird gesucht…") : L2("Le GPS cherche encore. Sans réseau, cela peut prendre une minute ou plus, surtout à l'intérieur.", "Das GPS sucht noch. Ohne Netz kann es eine Minute oder länger dauern, vor allem drinnen.")];
}
function pnTxt() {
  if (!$("sgForm").hidden) $("sgGps").textContent = sgGp ? L2("Position GPS utilisée (près de ", "GPS-Position verwendet (bei ") + sgGp.nom + ")" : SG.err === 1 ? L2("Position bloquée, choisissez le port", "Standort blockiert, Hafen wählen") : SG.t0 ? L2("Recherche de la position…", "Position wird gesucht…") : L2("Utiliser ma position GPS", "Meine GPS-Position verwenden");
  if (!pnE) return; var e = pnEtat(), l = pnLieu();
  [$("pnEt1"), $("pnEt2")].forEach(function (x) { x.textContent = e[1]; x.classList.toggle("ok", !!e[0]); });
  $("pnQm").hidden = !(gp && pnLoin(gp) && !pnQm);
  $("pnPb").textContent = pbv; $("pnLi").textContent = !l ? e[1] : l.port ? L2("Port choisi : ", "Gewählter Hafen: ") + l.nom : e[1] + (DE_ ? ", bei " + nearZ(l.lat, l.lon)[0] : ", " + presDe(nearZ(l.lat, l.lon)[0]).replace("Près", "près"));
}
/* étapes : 1 le problème, 2 le port (seulement si le GPS n'a rien trouvé), 3 le compte à rebours, 4 l'envoi */
function pnEtape(n) {
  clearInterval(pnT); pnE = n; var S = $("v-panne"); $("pnForm").hidden = !n;
  [1, 2, 3].forEach(function (i) { $("pnE" + i).hidden = i !== (n === 4 ? 3 : n); S.classList.toggle("pn-" + i, i === (n === 4 ? 3 : n)); });
  S.classList.toggle("pn-envoi", n === 4); S.classList.toggle("pn-on", !!n);
  if (n === 3) { pnN = 5; $("pnN").textContent = pnN; pnT = setInterval(function () { if (cur() !== "panne") { pnFerme(); return; } pnN--; $("pnN").textContent = Math.max(pnN, 0); pnTxt(); if (pnN <= 0) pnEnvoie(); }, 1000); }
  else if (n === 1 || n === 2) pnT = setInterval(pnTxt, 1000);
  if (!n && !sgpsBesoin()) sgpsOff();
  pnTxt(); veMap(); vePage(); if (n && cur() === "panne") window.scrollTo(0, 0);
}
function pnFerme() { pbv = ""; pnQm = false; $("pnZone").value = ""; pnEtape(0); }
function pnChoix(i) { if (i === "") return; PNDEF = +i; ls("nc-zone", i); pnEtape(3); }
function pnEnvoie() {
  clearInterval(pnT); var l = pnLieu(); if (!l) { pnEtape(2); return; }
  if (preview() && viewAs === "invite") { toast("Mode aperçu invité : action désactivée."); pnFerme(); return; }
  var p = me(), v = $("pnZone").value, z = v === "" ? null : Z[+v], pb = pbv; pnEtape(4);
  sosLance("pn", { par: p ? p.pseudo : "Plaisancier", bateau: p ? p.bateau || "" : "", zone: l.nom, lat: l.lat, lon: l.lon, probleme: pb, detail: !l.port && z && km(l.lat, l.lon, z[1], z[2]) > 5 ? "Port choisi : " + z[0] : "", tel: "" }, l.port ? null : l);
  sgpsOn();
}
$("pnZone").onchange = function () { pnChoix(this.value); };
$("pnQm").onclick = function () { pnQm = true; pnEtape(3); };
if (DE_) $("pnRet").textContent = "Zurück";
$("pnGo").onclick = pnEnvoie;
$("pnNon").onclick = $("pnRet").onclick = function () { pnFerme(); };
$("pnSos").onclick = function () { pnMsg(); $("sgForm").hidden = true; pbv = ""; pnQm = false; $("pnZone").value = ""; pnEtape(1); sgpsOn(); pnTxt(); };
window.addEventListener("hashchange", function () { if (cur() !== "panne" && pnE && pnE < 4) pnFerme(); else if (cur() !== "panne" && !$("sgForm").hidden) { $("sgForm").hidden = true; if (!sgpsBesoin()) sgpsOff(); } });
/* position déjà autorisée : le GPS démarre dès l'ouverture de la page SOS, pour gagner du temps */
function sgpsPrep() {
  if (SG.w != null || !navigator.permissions || !navigator.permissions.query) return;
  navigator.permissions.query({ name: "geolocation" }).then(function (q) { if (q.state !== "granted" || cur() !== "panne") return; sgpsOn(); setTimeout(function () { if (!sgpsBesoin()) sgpsOff(); }, 120000); }).catch(function () {});
}
/* la position trouvée remplace celle de l'alerte en attente */
function sosPlace(o) {
  var r = o.row; if (!o.gps && pnLoin(gp)) return;
  if (o.gps && km(r.lat, r.lon, gp.lat, gp.lon) < 0.03 && ts(gp.le) - ts(r.gps_le) < 60000 && !(gp.prec && r.gps_prec && gp.prec < r.gps_prec / 2)) return;
  if (!o.gps && km(r.lat, r.lon, gp.lat, gp.lon) > 5) r.detail = ("Port choisi : " + r.zone + (r.detail ? " · " + r.detail : "")).slice(0, 140);
  o.gps = true; r.zone = "Position GPS"; r.lat = gp.lat; r.lon = gp.lon; r.gps_prec = gp.prec; r.gps_le = gp.le; sosGarde(o); sosVue();
}
/* alerte partie : la position suit la dérive tant que l'appli est ouverte (au plus une fois par minute) */
function sosSuit(force) {
  var d = SOSD; if (!d || !gp || !sb || !uid) return; if (Date.now() - d.t > 6 * 36e5) { sosSuitFin(); return; }
  if (!d.gps && pnLoin(gp)) return;
  var bouge = !d.gps || km(d.lat, d.lon, gp.lat, gp.lon) > 0.1 || (gp.prec && d.prec && gp.prec < d.prec / 2);
  if (d.enc || (!force && (!bouge || (d.gps && Date.now() - (d.maj || 0) < 60000)))) return;
  var g = gp, u = { zone: "Position GPS", lat: g.lat, lon: g.lon, gps_prec: g.prec, gps_le: g.le }; if (!d.gps && km(d.lat, d.lon, g.lat, g.lon) > 5) u.detail = ("Port choisi : " + d.zone + (d.detail ? " · " + d.detail : "")).slice(0, 140); /* sans effacer la précision écrite par la personne */ d.enc = 1;
  sb.from("alertes").update(u).eq("cle", d.cle).eq("auteur", uid).eq("etat", "ouverte").then(function (r) { d.enc = 0; if (r.error || SOSD !== d) return; d.gps = 1; d.lat = g.lat; d.lon = g.lon; d.prec = g.prec; d.maj = Date.now(); sosStock("nc-sos-der", d); load("alertes"); }, function () { d.enc = 0; });
}
function sosSuitFin() { SOSD = null; sosStock("nc-sos-der", null); if (!sgpsBesoin()) sgpsOff(); }
/* signaler un bateau vu en difficulté (pas le sien) */
var SGP = [["Il coule / plein d'eau", true], ["À la dérive", true], ["Mal amarré / amarre cassée", false], ["Abîmé (bâche, choc…)", false], ["Autre", false]], sgv = null, sgGp = null;
SGP.forEach(function (o) { var b = el("button", 0, o[0]); b.type = "button"; b.onclick = function () { sgv = o; Array.prototype.forEach.call($("sgPbs").children, function (x) { x.className = ""; }); b.className = "on"; }; $("sgPbs").appendChild(b); });
$("sgZone").innerHTML = $("pnZone").innerHTML; $("sgZone").value = "";
function nearZ(la, lo) { var best = Z[0], d = 1e9; Z.forEach(function (z) { var k = km(la, lo, z[1], z[2]); if (k < d) { d = k; best = z; } }); return best; }
function sgPos() { if (sgGp) return sgGp; var v = $("sgZone").value, z = Z[v === "" ? PNDEF : +v] || Z[PNDEF]; return { nom: z[0], lat: z[1], lon: z[2] }; }
$("sgZone").onchange = function () { sgGp = null; this.classList.remove("manq"); pnMsg(); if (this.value === "" && gp) sgpsVu(); pnTxt(); if (this.value !== "") $("sgGps").textContent = L2("Utiliser ma position GPS", "Meine GPS-Position verwenden"); };
$("sgGps").onclick = function () { pnMsg(); $("sgZone").value = ""; sgGp = null; SG.err = 0; sgpsOn(); if (gp) sgpsVu(); pnTxt(); };
$("sgPh").onchange = function () { var f = this.files && this.files[0]; $("sgPhL").firstChild.textContent = f ? "Photo ajoutée ✓ " : "Ajouter une photo"; };
$("sgBtn").onclick = function () { pnMsg(); if (pnE) pnFerme(); var f = $("sgForm"); f.hidden = !f.hidden; if (f.hidden) { if (!sgpsBesoin()) sgpsOff(); return; } sgGp = null; $("sgZone").value = ""; $("sgZone").classList.remove("manq"); sgpsOn(); if (gp) sgpsVu(); pnTxt(); f.scrollIntoView({ behavior: "smooth" }); };
$("sgGo").onclick = function () {
  pnMsg();
  if (!sgv) { pnMsg("Étape 1 : choisissez ce que vous voyez."); return; }
  if (!sgGp && $("sgZone").value === "") { lieuManque("sgZone", "sgGps", "Étape 2 : indiquez où est le bateau, avec le GPS ou un port."); return; }
  if (preview() && viewAs === "invite") { toast("Mode aperçu invité : action désactivée."); return; }
  var p = me(), pos = sgPos(), g = sgGp, v = sgv, file = $("sgPh").files && $("sgPh").files[0], go = $("sgGo"); go.disabled = true; go.textContent = "Envoi…";
  var up = Promise.resolve("");
  /* la photo ne doit jamais retenir l'alerte : 15 secondes au plus, sinon elle part sans */
  if (file && real() && navigator.onLine !== false) up = Promise.race([shrink(file, 1600).then(function (blob) { var path = uid + "/signal-" + Date.now() + ".jpg"; return sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" }).then(function (r) { return r.error ? "" : path; }); }).catch(function () { return ""; }), new Promise(function (ok) { setTimeout(ok, 15000, ""); })]);
  else if (file && !real()) toast("La photo est réservée aux membres inscrits : signalement envoyé sans photo.");
  up.then(function (ph) {
    sosLance("sg", { genre: "signal", urgent: v[1], par: p ? p.pseudo : "Plaisancier", bateau: $("sgBoat").value.trim().slice(0, 60), immat: $("sgImm").value.trim().toUpperCase().slice(0, 20) || null, zone: pos.nom, lat: pos.lat, lon: pos.lon, probleme: v[0], detail: $("sgDet").value.trim().slice(0, 140), photo: ph || null }, g);
  });
};
/* adresses e-mail officielles trouvées (nov. 2026) ; ports absents : l'utilisateur choisit le destinataire */
var CAPMAIL = { "Hermance": "capitainerie@etat.ge.ch", "Corsier-Port": "capitainerie@etat.ge.ch", "Genève – Port-Noir / Eaux-Vives": "capitainerie@etat.ge.ch", "Genève – Pâquis": "capitainerie@etat.ge.ch", "Genthod": "capitainerie@etat.ge.ch", "Versoix": "capitainerie@etat.ge.ch",
  "Lausanne – Vidy": "economie@lausanne.ch", "Lausanne – Ouchy": "economie@lausanne.ch", "Clarens / Montreux": "travaux@montreux.ch", "Territet": "travaux@montreux.ch",
  "Évian (F)": "port-plaisance@ville-evian.fr", "Sciez (F)": "port-de-sciez@wanadoo.fr", "Yvoire (F)": "mairie@yvoire.fr" };
function capMail(a) {
  var when = new Date(a.maj).toLocaleString("fr-CH", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  var body = "Bonjour,\n\nUn bateau a été signalé en difficulté via l'appli Nauticonnect :\n\n- Problème : " + a.probleme + "\n" + (a.bateau ? "- Bateau : " + a.bateau + "\n" : "") + (a.immat ? "- Immatriculation : " + a.immat + "\n" : "") + "- Lieu : " + a.zone + " (https://maps.google.com/?q=" + a.lat + "," + a.lon + ")\n" + (a.zone === "Position GPS" ? "- Coordonnées " + coAll(a.lat, a.lon).replace("\nMN95", " · MN95") + "\n" : "") + (a.detail ? "- Détails : " + a.detail + "\n" : "") + (a.photo ? "- Photo : " + photoUrl(a.photo) + "\n" : "") + "- Signalé le " + when + "\n\nMerci de faire vérifier.\n\nCordialement";
  return "mailto:" + (CAPMAIL[a.zone] || "") + "?subject=" + encodeURIComponent("Bateau en difficulté – " + a.zone) + "&body=" + encodeURIComponent(body);
}
/* ---------- SOS fiable (31 déc. 2026) ----------
   Une alerte est gardée sur le téléphone jusqu'à ce que le serveur confirme l'avoir reçue.
   - numéro unique (cle) créé ici : réessayer n'envoie jamais deux alertes ;
   - 10 secondes sans réponse = « personne n'est encore prévenu », avec la position, le 117 et un SMS ;
   - nouvel essai toutes les 15 secondes et au retour du réseau, avec une position fraîche ;
   - appli fermée : sosRelais() confie le renvoi au téléphone (Android/Chrome : « sync » dans sw.js ; iPhone : à brancher dans la future appli Apple, sinon à la réouverture) ;
   - au-delà d'une heure, rien ne part tout seul : on redemande. */
var SOSP = null, sosBusy = false, sosFin = null, SOS_ATT = 10000, SOS_RE = 15000, SOS_MAX = 60 * 6e4;
function sosStock(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || "null"); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} return null; }
function sosCle() { if (window.crypto && crypto.randomUUID) return crypto.randomUUID(); var b = crypto.getRandomValues(new Uint8Array(16)); b[6] = b[6] & 15 | 64; b[8] = b[8] & 63 | 128; var h = Array.prototype.map.call(b, function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20); }
function presDe(z) { return /^Le /.test(z) ? "Près du " + z.slice(3) : /^Les /.test(z) ? "Près des " + z.slice(4) : /^[AEÉÈIOUYH]/.test(z) ? "Près d'" + z : "Près de " + z; }
function sosHeure(t) { var d = new Date(t); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
function sosVieux() { return SOSP && Date.now() - ts(SOSP.row.lance_le) > SOS_MAX; }
function sosGarde(o) { SOSP = o; sosStock("nc-sos-att", o); sosRelais(o); }
function sosRelais(o) {
  if (!("caches" in window) || !("serviceWorker" in navigator)) return;
  caches.open("nc-sos").then(function (c) {
    if (!o || !sb) return c.delete("/sos-attente");
    return sb.auth.getSession().then(function (r) { var se = r && r.data && r.data.session; if (!se || SOSP !== o) return;
      return c.put("/sos-attente", new Response(JSON.stringify({ row: o.row, jeton: se.access_token, de: DE_ ? 1 : 0 }))).then(function () { return navigator.serviceWorker.ready; }).then(function (g) { if (g.sync) return g.sync.register("sos"); }); });
  }).catch(function () {});
}
function sosLance(quoi, row, g) {
  row.cle = sosCle(); row.lance_le = nowIso(); row.gps_prec = g ? g.prec || null : null; row.gps_le = g ? g.le || null : null;
  sosFin = null; sosGarde({ quoi: quoi, row: row, gps: !!g, n: 0 });
  sosEssai(navigator.onLine === false);
}
function sosReseau(r) { var e = r.error || {}, st = +r.status || 0; return !st || st >= 500 || st === 408 || st === 429 || isNetErr(e.message || ""); }
function sosInsere(o, simple, dejaJeton) {
  var row = {}; for (var k in o.row) if (!simple || ["cle", "lance_le", "gps_prec", "gps_le"].indexOf(k) < 0) row[k] = o.row[k];
  return sb.from("alertes").insert(row).then(function (r) {
    if (!r.error || r.error.code === "23505") return "ok"; /* déjà reçue lors d'un essai précédent */
    if (sosReseau(r)) return "reseau";
    if (!dejaJeton && (r.status === 401 || /jwt|expired/i.test(r.error.message || ""))) return sb.auth.refreshSession().then(function () { return sosInsere(o, simple, true); });
    return simple ? "refus" : sosInsere(o, true, dejaJeton);
  });
}
function sosEssai(voir) {
  if (!SOSP || sosBusy) return; if (sosVieux()) { sosVue(); return; }
  var o = SOSP, rendu = false; sosBusy = true; if (voir) o.voir = 1; o.essai = 1; sosVue();
  function suite(q) {
    if (q === "ok") { if (SOSP && SOSP.row.cle === o.row.cle) sosPartie(o); if (!rendu) { rendu = true; sosBusy = false; } return; } /* même si la réponse arrive après les 10 secondes */
    if (rendu) return; rendu = true; sosBusy = false; if (SOSP !== o) return;
    o.n++; o.voir = 1; o.essai = 0; o.refus = q === "refus"; sosStock("nc-sos-att", o); sosVue();
  }
  setTimeout(function () { suite("reseau"); }, SOS_ATT);
  if (!sb) { suite("reseau"); return; } /* module de connexion pas chargé : l'écran de secours s'affiche quand même */
  (uid ? Promise.resolve(true) : sb.auth.signInAnonymously().then(function (r) { if (r.error || !r.data || !r.data.session) return false; onSession(r.data.session, "SIGNED_IN"); return true; }))
    .then(function (ok) { return ok ? sosInsere(o) : "reseau"; }).then(suite, function () { suite("reseau"); });
}
function sosPartie(o) {
  sosGarde(null); sosFin = { t: Date.now(), retard: Date.now() - ts(o.row.lance_le) > 60000, quoi: o.quoi, cle: o.row.cle };
  if (o.quoi === "sg") { $("sgForm").hidden = true; ["sgBoat", "sgImm", "sgDet"].forEach(function (id) { $(id).value = ""; }); $("sgPh").value = ""; $("sgPhL").firstChild.textContent = "Ajouter une photo"; sgv = null; sgGp = null; $("sgGps").textContent = "Utiliser ma position GPS"; Array.prototype.forEach.call($("sgPbs").children, function (x) { x.className = ""; }); toast("Merci ! Signalement envoyé aux membres."); }
  else { var w = o.row; SOSD = { cle: w.cle, lat: w.lat, lon: w.lon, zone: w.zone, prec: w.gps_prec, gps: o.gps ? 1 : 0, t: Date.now(), maj: Date.now() }; sosStock("nc-sos-der", SOSD); pnFerme(); sgpsOn(); if (gp) sosSuit(o.gps && o.n > 0); }
  if (navigator.vibrate) try { navigator.vibrate([200, 100, 200]); } catch (e) {}
  sosVue(); load("alertes"); if (cur() === "panne") window.scrollTo({ top: 0, behavior: "smooth" });
}
/* abandon : si l'alerte était quand même arrivée au serveur, on la clôture dès que possible */
function sosAnnule() { if (!SOSP) return; var L = sosStock("nc-sos-non") || []; L.push(SOSP.row.cle); sosStock("nc-sos-non", L.slice(-5)); sosGarde(null); pnFerme(); sosVue(); sosMenage(); }
function sosMenage() {
  var L = sosStock("nc-sos-non") || []; if (!L.length || !sb || !uid || navigator.onLine === false) return;
  sb.from("alertes").update({ etat: "resolue" }).in("cle", L).eq("auteur", uid).then(function (r) { if (!r.error) { sosStock("nc-sos-non", null); load("alertes"); } });
}
/* position fraîche avant chaque nouvel essai : un bateau en panne dérive */
function sosRelance(voir) {
  if (!SOSP || sosBusy) return; var o = SOSP, fait = false;
  function va() { if (fait) return; fait = true; if (SOSP === o) sosEssai(voir); }
  if (sosVieux() || !o.gps || o.quoi !== "pn" || !navigator.geolocation || (SG.w != null && gpAge() < 60000)) { va(); return; } /* le GPS tourne déjà : on part tout de suite avec sa position */
  setTimeout(va, 6000);
  navigator.geolocation.getCurrentPosition(function (p) { if (SOSP === o && !fait) { o.row.lat = p.coords.latitude; o.row.lon = p.coords.longitude; o.row.gps_prec = Math.round(p.coords.accuracy || 0) || null; o.row.gps_le = nowIso(); sosGarde(o); } va(); }, va, { timeout: 5000, maximumAge: 10000, enableHighAccuracy: true });
}
function sosSms(o) {
  var r = o.row, c = r.lat.toFixed(5) + "," + r.lon.toFixed(5), sg = o.quoi === "sg";
  return L2((sg ? "Bateau en difficulté sur le lac : " : "SOS, je suis en difficulté sur le lac : ") + r.probleme + ". " + (o.gps ? "Position " : "Près de " + r.zone + ", ") + coTxt(r.lat, r.lon) + " https://maps.google.com/?q=" + c + " (" + sosHeure(r.gps_le || r.lance_le) + "). Je n'ai pas internet, appelez-moi ou prévenez le 117.",
    (sg ? "Boot in Not auf dem See: " : "SOS, ich bin auf dem See in Not: ") + r.probleme + ". " + (o.gps ? "Position " : "Bei " + r.zone + ", ") + coTxt(r.lat, r.lon) + " https://maps.google.com/?q=" + c + " (" + sosHeure(r.gps_le || r.lance_le) + "). Ich habe kein Internet, rufen Sie mich an oder die 117.");
}
/* après l'envoi : téléphone et précision, facultatifs */
function sosPlus(b) {
  var cle = sosFin.cle, w = el("div", "sa-plus"); w.appendChild(el("b", 0, L2("Ajouter une précision", "Etwas ergänzen"))); w.appendChild(el("div", "mu", L2("Facultatif, votre alerte est déjà partie.", "Freiwillig, Ihr Alarm ist bereits gesendet.")));
  var t = el("input", "f"), d = el("input", "f"), g = el("button", "btn g", L2("Ajouter", "Ergänzen")), e = el("div", "mu"); g.type = "button";
  t.type = "tel"; t.maxLength = 20; t.placeholder = L2("Téléphone pour être rappelé", "Telefon für einen Rückruf"); t.value = ls("nc-sos-tel"); t.setAttribute("aria-label", t.placeholder);
  d.maxLength = 100; d.placeholder = L2("Nombre de personnes, remorquage…", "Anzahl Personen, Abschleppen…"); d.setAttribute("aria-label", d.placeholder);
  e.textContent = L2("Le numéro est visible par les membres connectés tant que l'alerte est active.", "Die Nummer ist für angemeldete Mitglieder sichtbar, solange der Alarm aktiv ist.");
  g.onclick = function () {
    var n = t.value.trim(), x = d.value.trim(); if (n && !/^[+0-9 ().\/-]{7,20}$/.test(n)) { e.className = "err"; e.textContent = L2("Numéro de téléphone invalide.", "Ungültige Telefonnummer."); return; }
    if (!n && !x) return; var u = {}; if (n) { u.tel = n; ls("nc-sos-tel", n); } if (x) u.detail = x.slice(0, 140);
    g.disabled = true; sb.from("alertes").update(u).eq("cle", cle).eq("auteur", uid).then(function (r) { g.disabled = false; e.className = r.error ? "err" : "okm"; e.textContent = r.error ? L2("Pas envoyé, réessayez.", "Nicht gesendet, bitte erneut versuchen.") : L2("Ajouté, les membres le voient.", "Ergänzt, die Mitglieder sehen es."); if (!r.error) { if (x && SOSD && SOSD.cle === cle) { SOSD.detail = x; sosStock("nc-sos-der", SOSD); } load("alertes"); } }, function () { g.disabled = false; });
  };
  w.appendChild(t); w.appendChild(d); w.appendChild(g); w.appendChild(e); b.appendChild(w);
}
function sosVue() {
  var S = $("v-panne"), b = $("sosAtt"); veLayout();
  if (!b) { b = el("div", "card sosatt"); b.id = "sosAtt"; b.setAttribute("role", "alert"); S.querySelector(".sosbox").insertAdjacentElement("beforebegin", b); }
  var o = SOSP, att = !!o && (o.voir || sosVieux()), fin = !o && sosFin && (Date.now() - sosFin.t < 5 * 6e4 || (b.contains(document.activeElement) && /INPUT/.test(document.activeElement.tagName)));
  [["pnGo", L2("Envoyer tout de suite", "Sofort senden")], ["sgGo", "Envoyer le signalement"]].forEach(function (x) { var en = !!o && !att; $(x[0]).disabled = en; $(x[0]).textContent = en ? L2("Envoi en cours…", "Wird gesendet…") : x[1]; });
  S.classList.toggle("sos-att", att); b.hidden = !att && !fin; b.classList.toggle("ok", !!fin); veHome();
  if (b.hidden) { b.dataset.e = ""; return; }
  var etat = fin ? "fin" + sosFin.t : (sosVieux() ? "vieux" : "att") + o.row.cle; /* on ne redessine pas les boutons sous le doigt */
  if (b.dataset.e !== etat) {
    b.dataset.e = etat; b.textContent = ""; if (cur() === "panne") window.scrollTo(0, 0);
    if (fin) {
      b.appendChild(el("div", "sa-t", sosFin.quoi === "sg" ? L2("Signalement envoyé", "Meldung gesendet") : L2("Alerte envoyée", "Alarm gesendet")));
      b.appendChild(el("div", "sa-d", L2("Reçue par Nauticonnect à ", "Von Nauticonnect empfangen um ") + sosHeure(sosFin.t) + L2(", les membres sont prévenus.", ", die Mitglieder werden benachrichtigt.") + (sosFin.quoi === "sg" ? "" : L2(" Restez à bord, gilets mis. En cas de danger, appelez le 117.", " Bleiben Sie an Bord, Rettungswesten an. Bei Gefahr die 117 anrufen."))));
      if (sosFin.quoi === "pn") sosPlus(b);
      return;
    }
    b.appendChild(el("div", "sa-t", "")); b.appendChild(el("div", "sa-d", "")); b.appendChild(el("div", "mu", o.quoi === "sg" ? L2("Position du bateau", "Position des Bootes") : L2("Votre position", "Ihre Position"))); b.appendChild(el("div", "sa-p", "")); b.appendChild(el("div", "sa-q", ""));
    var a = el("a", "btn r sa-117", L2("Appeler le 117", "117 anrufen")); a.href = "tel:117"; b.appendChild(a);
    var m = el("a", "btn g", L2("Envoyer la position par SMS", "Position per SMS senden")); m.href = "#"; m.onclick = function () { if (SOSP) m.href = "sms:?&body=" + encodeURIComponent(sosSms(SOSP)); }; b.appendChild(m);
    var r = el("button", "btn g sa-re", ""); r.type = "button"; r.onclick = function () { if (sosVieux()) { SOSP.row.lance_le = nowIso(); b.dataset.e = ""; } sosRelance(true); sosVue(); }; b.appendChild(r);
    b.appendChild(el("div", "mu sa-n", ""));
    var x = el("button", "linkb", L2("Je n'ai plus besoin d'aide", "Ich brauche keine Hilfe mehr")); x.type = "button"; x.onclick = function () { if (confirm(L2("Abandonner cette alerte ?", "Diesen Alarm verwerfen?"))) sosAnnule(); }; b.appendChild(x);
  }
  if (!o) return; /* « Alerte envoyée » déjà affichée : rien à mettre à jour */
  var q = function (c) { return b.querySelector(c); }, w = o.row, v = sosVieux(), z = nearZ(w.lat, w.lon), dk = km(w.lat, w.lon, z[1], z[2]);
  q(".sa-t").textContent = v ? L2("Alerte jamais partie", "Alarm nie gesendet") : L2("Alerte pas envoyée", "Alarm nicht gesendet");
  q(".sa-d").textContent = v ? L2("Votre alerte de ", "Ihr Alarm von ") + sosHeure(w.lance_le) + L2(" n'a prévenu personne. Avez-vous encore besoin d'aide ?", " hat niemanden erreicht. Brauchen Sie noch Hilfe?") : L2("Personne n'est encore prévenu. ", "Noch niemand ist benachrichtigt. ") + (o.refus ? L2("Le serveur a refusé l'envoi.", "Der Server hat den Versand abgelehnt.") : L2("Le réseau ne passe pas.", "Keine Netzverbindung."));
  q(".sa-p").textContent = o.gps ? coTxt(w.lat, w.lon) : L2("Près de ", "Bei ") + w.zone; if (!o.gps && !DE_) q(".sa-p").textContent = presDe(w.zone);
  q(".sa-q").textContent = o.gps ? z[0] + L2(" à ", " in ") + dk.toFixed(1).replace(".", ",") + " km · MN95 " + mn95(w.lat, w.lon) + (w.gps_le ? L2(" · relevée à ", " · erfasst um ") + sosHeure(w.gps_le) + (w.gps_prec ? " (± " + w.gps_prec + " m)" : "") : "") : L2("Port choisi par vous. Le GPS cherche encore votre position exacte : elle s'affichera ici.", "Von Ihnen gewählter Hafen. Das GPS sucht noch Ihre genaue Position, sie erscheint dann hier.");
  q(".sa-re").disabled = sosBusy; q(".sa-re").textContent = sosBusy ? L2("Nouvel essai en cours…", "Neuer Versuch läuft…") : v ? L2("Oui, envoyer maintenant", "Ja, jetzt senden") : L2("Réessayer maintenant", "Jetzt erneut versuchen");
  q(".sa-n").textContent = v ? "" : L2("L'appli réessaie toute seule, gardez-la ouverte. « Alerte envoyée » s'affichera quand ce sera parti. Côté France : 112.", "Die App versucht es von selbst weiter, lassen Sie sie offen. Sobald der Alarm weg ist, steht hier „Alarm gesendet“. Französische Seite: 112.");
}
setInterval(function () { if (SOSP && !sosVieux()) sosRelance(); else if (SOSP || sosFin) sosVue(); }, SOS_RE);
window.addEventListener("online", function () { sosRelance(); sosMenage(); });
document.addEventListener("visibilitychange", function () { if (!document.hidden && SOSP) sosRelance(); });
if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", function (e) { var d = e.data || {}; if (d.nc === "sosparti" && SOSP && SOSP.row.cle === d.cle) sosPartie(SOSP); });
function sosReprise() { SOSP = sosStock("nc-sos-att"); if (SOSP && (!SOSP.row || !SOSP.row.cle || Date.now() - ts(SOSP.row.lance_le) > 24 * 36e5)) sosGarde(null); if (SOSP) { SOSP.voir = 1; sosVue(); if (SOSP.quoi === "pn") sgpsOn(); sosRelance(true); } SOSD = sosStock("nc-sos-der"); if (SOSD) { SOSD.enc = 0; if (Date.now() - SOSD.t > 6 * 36e5) sosSuitFin(); else sgpsOn(); } sosMenage(); }
function activeAlerts() { var lim = Date.now() - 6 * 36e5; return A.filter(function (a) { return a.etat === "ouverte" && ts(a.maj) > lim; }); }
function renderPanne() {
  locLoad();
  var p = me(), W = $("pnWho"); W.textContent = "";
  if (p) { W.appendChild(document.createTextNode("Alerte envoyée au nom de ")); W.appendChild(el("b", 0, nameOf(uid))); }
  else W.textContent = "Pas besoin de compte pour alerter. En cas de danger : 117.";
  var L = $("pnList"); L.textContent = ""; var pos = pnPos();
  {
    var r = activeAlerts().map(function (a) { return { a: a, d: km(pos.lat, pos.lon, a.lat, a.lon) }; }).sort(function (x, y) { return (x.a.auteur === uid ? 0 : 1) - (y.a.auteur === uid ? 0 : 1) || x.d - y.d; });
    r.forEach(function (o) {
      var a = o.a, m = a.auteur === uid, sg = a.genre === "signal", c = el("div", "card" + (m ? " mine" : "") + (sg ? " sgc" + (a.urgent ? " urg" : "") : ""));
      c.id = "al-" + a.id; if (ALGO && String(a.id) === ALGO.id) { c.classList.add("al-go"); if (Date.now() - ALGO.t < 10000) { var cc = c; setTimeout(function () { try { cc.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {} }, 120); } }
      c.appendChild(el("b", 0, sg ? (m ? "Mon signalement · " : (a.urgent ? "Urgent · " : "") + "Bateau signalé · ") + a.probleme : (m ? "Mon alerte · " : "") + a.probleme));
      if (sg && (a.bateau || a.immat)) c.appendChild(el("div", "sg-boat", [a.bateau, a.immat].filter(Boolean).join(" · ")));
      if (sg && a.photo) { var im = el("img", "sg-ph"); im.src = photoUrl(a.photo); im.alt = "Photo du bateau signalé"; im.loading = "lazy"; im.onclick = function () { viewPhoto(photoUrl(a.photo)); }; c.appendChild(im); }
      if (!m) { var w = el("div"); w.style.margin = "6px 0"; w.appendChild(badge(a.auteur, a.par)); c.appendChild(w); }
      c.appendChild(el("div", "mu", a.zone + " · à " + o.d.toFixed(1) + " km · " + ago(a.maj)));
      if (a.lance_le && ts(a.maj) - ts(a.lance_le) > 3 * 6e4) c.appendChild(el("div", "mu", L2("Lancée à ", "Ausgelöst um ") + sosHeure(a.lance_le) + L2(", partie plus tard faute de réseau", ", mangels Netz später gesendet") + (a.gps_le ? L2(" · position de ", " · Position von ") + sosHeure(a.gps_le) : "")));
      else if (a.gps_le && ts(a.maj) - ts(a.gps_le) > 3 * 6e4) c.appendChild(el("div", "mu", L2("Position relevée à ", "Position erfasst um ") + sosHeure(a.gps_le)));
      /* position GPS précise : format marin + MN95, à dicter au 117 (déc. 2026) */
      if (a.zone === "Position GPS" && a.lat != null) { var cw = el("div", "loc-mn"); cw.textContent = coTxt(a.lat, a.lon) + " · MN95 " + mn95(a.lat, a.lon); c.appendChild(cw); var cb = el("button", "linkb", "Copier les coordonnées"); cb.type = "button"; cb.onclick = function (ev) { ev.stopPropagation(); coCopy(a.lat, a.lon); }; c.appendChild(cb); }
      if (a.detail) c.appendChild(el("div", 0, a.detail));
      if (a.faux && (isAdmin || m)) c.appendChild(el("div", "err", "Signalée comme fausse alerte par " + a.faux + " membre" + (a.faux > 1 ? "s" : "")));
      if (a.tel && !m) { var t = el("div"); t.appendChild(document.createTextNode("Tél. ")); var tl = el("a", 0, a.tel); tl.href = "tel:" + a.tel.replace(/[^0-9+]/g, ""); tl.style.cssText = "color:var(--ac);font-weight:700"; t.appendChild(tl); c.appendChild(t); }
      var ai = a.aides || [];
      if (ai.length) c.appendChild(el("div", "okm", (sg ? "S'en occupe : " : "Viennent aider : ") + ai.map(function (x) { return nameOf(x); }).join(", ")));
      else if (sg) c.appendChild(el("div", "mu", "Personne ne s'en occupe encore."));
      else if (m) c.appendChild(el("div", "mu", "En attente d’un plaisancier… Si personne ne répond, appelez le 117. L’alerte se désactive seule après 6 heures."));
      var row = el("div", "row"); row.style.marginTop = "8px";
      if (!m) {
        var b = el("button", "btn" + (ai.indexOf(uid) >= 0 ? " g" : ""), ai.indexOf(uid) >= 0 ? (sg ? "Je ne m'en occupe plus" : "Je ne peux plus venir") : (sg ? "Je m'en occupe" : "Je peux aider"));
        b.onclick = function () { if (!memberOk(null, "Pour proposer votre aide, créez votre compte gratuit : la personne en panne saura qui arrive.")) return; b.disabled = true; sb.rpc("basculer_aide", { alerte_id: a.id }).then(function () { load("alertes"); }); };
        row.appendChild(b);
        if (P[a.auteur]) { var w2 = el("button", "btn g", "Écrire"); w2.onclick = function () { openThread(a.auteur); }; row.appendChild(w2); }
        var fk = "nc-faux-" + a.id, b4 = el("button", "linkb", ls(fk) ? "Signalée comme fausse alerte" : "Signaler une fausse alerte"); b4.disabled = !!ls(fk);
        b4.onclick = function () {
          if (!real()) { goAuth(cur(), "Pour signaler une fausse alerte, créez votre compte gratuit."); return; }
          if (!confirm("Signaler une fausse alerte ? À 2 signalements de membres différents, elle est fermée.")) return;
          sb.from("signalements").insert({ quoi: "alerte", ref: String(a.id) }).then(function (r) { if (r.error) { toast("Signalement impossible."); return; } ls(fk, "1"); load("alertes"); toast("Merci, signalement envoyé."); });
        };
        c.appendChild(row); row = el("div"); row.style.marginTop = "6px"; row.appendChild(b4);
        if (isAdmin) { var b3 = el("button", "btn g", "Clôturer (admin)"); b3.onclick = function () { if (!confirm("Clôturer cette alerte ? Elle disparaîtra pour tout le monde.")) return; sb.from("alertes").update({ etat: "resolue" }).eq("id", a.id).then(function (r) { if (r.error) toast("Clôture impossible."); else { load("alertes"); toast("Alerte clôturée"); } }); }; c.appendChild(row); row = el("div", "row"); row.style.marginTop = "8px"; row.appendChild(b3); }
      } else {
        var b2 = el("button", "btn", sg ? "Réglé · retirer le signalement" : "Problème résolu · désactiver l'alerte"); b2.onclick = function () { b2.disabled = true; sb.from("alertes").update({ etat: "resolue" }).eq("id", a.id).then(function (r) { if (r.error) { b2.disabled = false; toast("Impossible de désactiver. Réessayez."); return; } if (!sg) { sosSuitFin(); sosFin = null; sosVue(); } load("alertes"); toast("Alerte désactivée. Bon retour au port !"); }); }; row.appendChild(b2);
      }
      c.appendChild(row);
      if (sg) { var cm = el("a", "btn g sg-cap", CAPMAIL[a.zone] ? "Prévenir la capitainerie par e-mail" : "Préparer un e-mail pour la capitainerie"); cm.href = capMail(a); c.appendChild(cm); }
      L.appendChild(c);
    });
  }
  drawPanneMap(); renderSc(); vePage();
}
function drawPanneMap() { veMap(); }
/* Sections SISL : position du local + coordonnées publiées par les sections (vérifiées nov. 2026) */
var SISL = LAC_BOITE.SISL;
SISL.forEach(function (x) { var o = el("option"); o.value = x.n; $("scDl").appendChild(o); });
function telHref(t) { var d = t.replace(/[^0-9+]/g, ""); if (d.charAt(0) === "0" && d.charAt(1) !== "0") d = "+41" + d.slice(1); return "tel:" + d; }
function scCard(x, pos, big) {
  var c = el("div", "card sccard" + (big ? " near" : "")), h = el("div", "schd");
  h.appendChild(el("b", 0, "Sauvetage " + x.n + (x.pays === "FR" ? " (France)" : "")));
  h.appendChild(el("span", "mu", km(pos.lat, pos.lon, x.la, x.lo).toFixed(1).replace(".", ",") + " km")); c.appendChild(h);
  if (x.lieu) c.appendChild(el("div", "mu", x.lieu + (x.h24 ? " · joignable 24 h/24" : "")));
  var mem = SC.filter(function (s) { return norm(s.nom) === norm(x.n); })[0], tel = x.tel || (mem && mem.tel);
  var A = el("div", "acts");
  if (tel) { var t = el("a", big ? "p" : 0, "Appeler " + tel); t.href = telHref(tel); A.appendChild(t); }
  if (x.mail) { var m = el("a", 0, "E-mail"); m.href = "mailto:" + x.mail; A.appendChild(m); }
  if (x.web) { var w = el("a", 0, "Site"); w.href = x.web; w.target = "_blank"; w.rel = "noopener"; A.appendChild(w); }
  var g = el("a", 0, "Y aller"); g.href = "https://www.google.com/maps/dir/?api=1&destination=" + x.la + "," + x.lo; g.target = "_blank"; g.rel = "noopener"; A.appendChild(g);
  c.appendChild(A);
  if (!x.tel && mem) c.appendChild(el("div", "mu", "Numéro ajouté par un membre, à vérifier."));
  if (!tel && !x.mail && !x.web) c.appendChild(el("div", "mu", "Pas de contact public : en cas de besoin, le 117 alerte cette section."));
  return c;
}
function renderSc() {
  var pos = pnPos(), S = SISL.slice().sort(function (a, b) { return km(pos.lat, pos.lon, a.la, a.lo) - km(pos.lat, pos.lon, b.la, b.lo); });
  $("scWhere").textContent = gp ? "Depuis votre position GPS." : "Depuis " + pos.nom + ". Utilisez le GPS ou choisissez une autre zone plus haut.";
  var N = $("scNear"); N.textContent = ""; S.slice(0, 3).forEach(function (x, i) { N.appendChild(scCard(x, pos, i === 0)); });
  var L = $("scAll"); L.textContent = ""; S.slice(3).forEach(function (x) { L.appendChild(scCard(x, pos, false)); });
  var M = $("scList"); M.textContent = "";
  SC.slice().sort(function (a, b) { return a.nom.localeCompare(b.nom); }).forEach(function (s) { var d = el("div"); d.appendChild(document.createTextNode(s.nom + " : ")); var a = el("a", 0, s.tel); a.href = telHref(s.tel); a.style.color = "var(--ac)"; d.appendChild(a); M.appendChild(d); });
  if (!M.firstChild) M.appendChild(el("div", "mu", "Aucun numéro ajouté par les membres pour l’instant."));
}
$("scAllBtn").onclick = function () { var L = $("scAll"); L.hidden = !L.hidden; this.textContent = L.hidden ? "Voir les 34 sections" : "Masquer les autres sections"; };
$("scSave").onclick = function () {
  pnMsg(); if (!memberOk($("pnMsg"), "Pour ajouter un numéro de sauvetage, créez votre compte gratuit.")) return;
  var n = $("scName").value.trim(), t = $("scTel").value.trim();
  if (!n || !/^[+0-9 ().\/-]{7,20}$/.test(t)) { pnMsg("Section et numéro valide requis."); return; }
  /* seul l'admin enregistre un numéro ; un membre le propose, l'admin vérifie */
  if (!isAdmin) { sb.from("signalements").insert({ quoi: "sauvetage", ref: (n.slice(0, 40) + " : " + t) }).then(function (r) { if (r.error) pnMsg("Envoi impossible. Réessayez."); else { $("scTel").value = ""; pnMsg("Merci ! Le numéro sera vérifié avant d'être ajouté."); } }); return; }
  sb.from("sauvetages").upsert({ nom: n.slice(0, 40), tel: t, maj: nowIso() }).then(function (r) { if (r.error) pnMsg("Enregistrement refusé."); else { $("scTel").value = ""; load("sauvetages"); } });
};

/* ================= LE PONTON ================= */
var rgp = null, rman = null, sel = null, lastPush = 0, openWith = ls("nc-open") || null, FR = [], watchId = null;
var SHARE_MS = 2 * 36e5; /* pavillon, partage amis et position placée à la main : 2 h */
try { var mm = JSON.parse(ls("nc-man") || "null"); if (mm && typeof mm.lat === "number" && mm.t && Date.now() - mm.t < SHARE_MS) rman = mm; else ls("nc-man", ""); } catch (e) {}
/* le partage ne marche que sur le Léman et ses rives (contrôlé aussi par le serveur) */
function nearLeman(p) { return p && p.lat >= 46.17 && p.lat <= 46.57 && p.lon >= 6.09 && p.lon <= 6.98; }
/* contour du Léman (swisstopo, généralisé) : [lat, lon] en 1/10000 de degré depuis 46 / 6. Sert à distinguer « sur l'eau », « au bord » et « à terre » (27 déc. 2026) */
var LAC_C = LAC_BOITE.LAC_C;
function lacM(p, bord) { /* bord = distance à la rive même au large */ /* 0 = sur le lac, sinon distance à la rive en mètres */
  var n = LAC_C.length / 2, x = (p.lon - 6) * 1e4 * 7.67, y = (p.lat - 46) * 1e4 * 11.12, dans = false, best = 1e9;
  for (var i = 0, j = n - 1; i < n; j = i++) {
    var ax = LAC_C[2 * j + 1] * 7.67, ay = LAC_C[2 * j] * 11.12, bx = LAC_C[2 * i + 1] * 7.67, by = LAC_C[2 * i] * 11.12;
    if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) dans = !dans;
    var dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - ax - t * dx, y - ay - t * dy); if (d < best) best = d;
  }
  return dans && !bord ? 0 : best;
}
/* « eau », « bord » (jusqu'à 300 m de la rive, ou près d'un port : terrasse, plage, spot) ou « terre » */
function lieuDe(p) { var m = lacM(p); if (!m) return "eau"; if (m <= 300) return "bord"; for (var k in PGPS) if (km(p.lat, p.lon, PGPS[k][0], PGPS[k][1]) <= 0.4) return "bord"; return "terre"; }
var LIEU_T = { eau: "Sur l'eau", bord: "Au bord de l'eau", port: "Au port" };
function lieuTx(x) { return LIEU_T[x && x.lieu] || LIEU_T.eau; }
function monPort() { var p = me() && me().port, n = p ? pnorm(p.replace(/\s*\(.*$/, "")) : "", r = n && PORTS.filter(function (x) { return pnorm(x.n.replace(/\s*\(.*$/, "")) === n && PGPS[x.id]; })[0]; return r ? { n: r.n, lat: PGPS[r.id][0], lon: PGPS[r.id][1] } : null; }
var rnDem = false; /* question en cours : rien n'est envoyé tant que le membre n'a pas répondu */
function rnDemande(terre) {
  if (rnDem) return; rnDem = true; var fait = false, md = modal(terre ? "Vous semblez être à terre" : "Vous êtes au bord de l'eau", function () { rep(""); }), bx = md.bx, po = monPort(); /* fermer sans choisir = annuler */
  bx.appendChild(el("p", 0, terre ? "Votre position n'est pas envoyée : les membres pourraient voir où vous habitez." : "Les membres verront ce lieu à 250 m près, pendant 2 h. Si c'est chez vous, affichez plutôt votre port."));
  function rep(v) { if (fait) return; fait = true; rnDem = false; if (v) { ls("nc-open-l", ls("nc-open-t") + "|" + v); ls("nc-open-d", ls("nc-open-t")); push(); stat(); } else { shareOff(true, false, ""); rnGpsOff(); renderPonton(); } }
  function bt(c, t, v) { var b = el("button", c, t); b.type = "button"; b.style.marginTop = "8px"; b.onclick = function () { rep(v); md.close(); }; bx.appendChild(b); }
  if (!terre) bt("btn", "Me montrer ici", "ici"); if (po) bt(terre ? "btn" : "btn g", "Afficher mon port : " + po.n, "port"); bt("btn g", "Annuler", "");
  if (terre && !po) bx.insertBefore(el("p", "mu", "Indiquez votre port d'attache dans votre profil pour pouvoir l'afficher ici."), bx.lastChild);
}
function rnChoix() { var a = ls("nc-open-l").split("|"); return a[0] && a[0] === ls("nc-open-t") ? a[1] : ""; }
/* envoie le pavillon public ; l'heure envoyée est celle du départ : il disparaît 2 h après, même oublié ou appli fermée */
function pushPub(p) {
  var ch = rnChoix(), l = lieuDe(p), t0 = +ls("nc-open-t") || Date.now(), po = ch === "port" ? monPort() : null;
  if (po) { p = po; l = "port"; }
  else if (l === "eau") { if (rnParti(t0) || ls("nc-open-d") !== String(t0) || lacM(p, true) > 150) rnEau(t0); } /* mis exprès depuis la rive : il faut avoir vraiment pris le large */
  else if (rnParti(t0) && p === rgp) { if (lacM(p) <= RIVE_M) l = "eau"; else { rnRive(); return; } } /* parti de l'eau, maintenant sur la rive : on vérifie, puis on enlève */
  if (l === "eau" || l === "port") { if (l === "eau" && !ch) ls("nc-open-l", ls("nc-open-t") + "|ici"); }
  else if (l === "terre") { if (ch || Date.now() - t0 > 3 * 6e4) shareOff(true, false, "Vous n'êtes plus au bord du lac : vous n'apparaissez plus sur la carte."); else rnDemande(true); return; }
  else if (!ch) { if (l === "bord") { rnDemande(false); return; } ls("nc-open-l", ls("nc-open-t") + "|ici"); }
  if (rnDem) return;
  /* « Me montrer ici » vaut pour ce lieu : tant qu'on n'a pas pris le large, la position ne suit pas le membre à terre, par exemple jusque chez lui (1er janv. 2027) */
  if (l === "bord" && ch === "ici" && p === rgp && !rnParti(t0)) { var ic = ls("nc-open-p").split("|"); if (ic[0] === String(t0) && +ic[1] && +ic[2]) p = { lat: +ic[1], lon: +ic[2] }; else ls("nc-open-p", t0 + "|" + p.lat + "|" + p.lon); }
  sb.from("ouverts").upsert({ id: uid, msg: $("rnMsgTxt").value.trim().slice(0, 60), lat: Math.round(p.lat * 400) / 400, lon: Math.round(p.lon * 400) / 400 /* arrondi ~250 m */, lieu: l, lac: LAC_ID, maj: new Date(t0).toISOString() }).then(function (r) { if (r.error) rErr("Partage refusé."); else load("ouverts"); });
}
/* retour à terre (29 déc. 2026, demande de Manu) : drapeau mis sur l'eau, puis GPS sur la rive → il s'enlève tout seul.
   Deux lectures GPS à terre et 3 minutes sans être sur l'eau, pour qu'il ne saute pas quand on longe la rive.
   Un drapeau mis exprès depuis une terrasse ou une plage n'est jamais touché. */
var RIVE_M = 40, RIVE_MS = 3 * 6e4, rnVer = false;
function rnEau(t0) { ls("nc-open-e", t0 + "|" + Date.now()); }
/* dernière fois vu sur l'eau pour CE drapeau (0 = jamais) ; les drapeaux d'avant cette version se lisent sur la fiche en ligne */
function rnParti(t0) {
  var a = ls("nc-open-e").split("|"); if (a[0] === String(t0)) return +a[1] || t0;
  if (ls("nc-open-d") === String(t0)) return 0; var o = O.filter(function (x) { return x.id === uid; })[0]; return o && o.lieu === "eau" && Math.abs(ts(o.maj) - t0) < 6e4 ? t0 : 0;
}
function rnATerre(p) { return lieuDe(p) !== "eau" && lacM(p) > RIVE_M; }
/* lecture GPS toute fraîche ; k(« terre » | « eau » | « ? ») */
function rnLire(k) {
  if (!navigator.geolocation) { k("?"); return; }
  navigator.geolocation.getCurrentPosition(function (g) { var p = { lat: g.coords.latitude, lon: g.coords.longitude }; k(g.coords.accuracy > 100 ? "?" : rnATerre(p) ? "terre" : "eau"); }, function () { k("?"); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
}
function rnRive() {
  var t0 = +ls("nc-open-t"), e = rnParti(t0); if (rnVer || !t0 || !e || !$("rnOpen").checked || rnChoix() === "port" || Date.now() - e < RIVE_MS) return;
  rnVer = true; rnLire(function (l) { rnVer = false; if (!$("rnOpen").checked || +ls("nc-open-t") !== t0) return; if (l === "terre") rnRentre(true); else if (l === "eau") rnEau(t0); });
}
function rnRentre(auto) {
  if ($("rnOpen").checked) shareOff(true, false, ""); else if (uid) rnBaisse();
  if (!$("rnFr").checked) rnGpsOff(); stat(); renderPonton();
  toast(auto ? L2("Vous êtes rentré : votre drapeau est enlevé.", "Sie sind zurück: Ihre Flagge wurde entfernt.") : L2("Drapeau enlevé. À bientôt sur l'eau !", "Flagge entfernt. Bis bald auf dem Wasser!"), 6000);
}
/* enlève le drapeau en ligne ; sans réseau, on réessaie jusqu'à ce que ce soit fait */
function rnBaisse() { var id = uid; ls("nc-open-x", id); return sb.from("ouverts").delete().eq("id", id).then(function (r) { if (r.error) return; ls("nc-open-x", ""); load("ouverts"); }, function () {}); }
/* contrôle : à l'ouverture, au retour dans l'appli, puis toutes les 30 s ; seulement si le GPS est déjà autorisé */
function rnVeille() {
  if (document.hidden || !sb || !real()) return;
  if (ls("nc-open-x") === uid && !$("rnOpen").checked && navigator.onLine !== false) rnBaisse();
  if (!$("rnOpen").checked || Date.now() - (+ls("nc-open-t") || 0) > SHARE_MS || rnChoix() === "port" || rman || !rnParti(+ls("nc-open-t"))) return;
  if (rgp) { if (rnATerre(rgp)) rnRive(); return; }
  if (watchId == null && me() && navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: "geolocation" }).then(function (q) { if (q.state === "granted" && watchId == null && $("rnOpen").checked) $("rnGps").onclick(); }, function () {});
}
setInterval(rnVeille, 30000); setTimeout(rnVeille, 6000);
document.addEventListener("visibilitychange", function () { if (!document.hidden) setTimeout(function () { rnVeille(); if ($("rnOpen").checked && rnParti(+ls("nc-open-t"))) rnRive(); }, 1500); });
/* notification « Toujours sur l'eau ? » touchée : le GPS répond s'il peut, sinon on demande */
function rnRetour(n) {
  if (!sb || !real() || !me()) { if ((n || 0) < 20) setTimeout(function () { rnRetour((n || 0) + 1); }, 500); return; }
  load("ouverts").then(function () {
    var o = O.filter(function (x) { return x.id === uid && ts(x.maj) > Date.now() - SHARE_MS; })[0];
    if (!o) { if (navigator.onLine === false) { pasReseau(); return; } toast(L2("Votre drapeau est déjà enlevé.", "Ihre Flagge ist bereits entfernt."), 4000); return; }
    var fait = false, demande = function () {
      if (fait) return; fait = true; var md = modal(L2("Toujours sur l'eau ?", "Noch auf dem Wasser?"), null, true), bx = md.bx;
      bx.appendChild(el("p", 0, L2("Votre drapeau est visible sur la carte jusqu'à ", "Ihre Flagge ist auf der Karte sichtbar bis ") + new Date(ts(o.maj) + SHARE_MS).toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" }) + "."));
      var a = el("button", "btn", L2("Je suis rentré", "Ich bin zurück")), b = el("button", "btn g", L2("Encore sur l'eau", "Noch auf dem Wasser")); a.type = b.type = "button"; b.style.marginTop = "8px";
      a.onclick = function () { md.close(); rnRentre(false); }; b.onclick = function () { md.close(); toast(L2("Bonne navigation !", "Gute Fahrt!")); }; bx.appendChild(a); bx.appendChild(b);
    };
    if (o.lieu !== "eau" || !navigator.permissions || !navigator.permissions.query) { demande(); return; }
    navigator.permissions.query({ name: "geolocation" }).then(function (q) {
      if (q.state !== "granted") { demande(); return; } setTimeout(demande, 6000);
      rnLire(function (l) { if (l === "terre" && !fait) { fait = true; rnRentre(true); } else demande(); });
    }, demande);
  });
}
var FAR_MSG = "Vous êtes trop loin du lac : le partage de position fonctionne seulement sur le Léman et ses rives.";
/* durée du partage avec les amis : 2 h, 4 h ou sans limite (-1) */
function frDur() { var v = +ls("nc-fr-dur"); if (!isPremium() && (v === -1 || v > SHARE_MS)) v = SHARE_MS; return v === -1 ? -1 : (v > 0 ? v : SHARE_MS); }
function frPour() { try { var a = JSON.parse(ls("nc-fr-pour") || "null"); return Array.isArray(a) ? a : null; } catch (e) { return null; } }
/* coupe le pavillon et/ou le partage amis (expiration, hors du lac) */
function shareOff(open, fr, msg) {
  if (open && $("rnOpen").checked) { $("rnOpen").checked = false; ls("nc-isopen", "0"); if (uid) rnBaisse(); }
  if (fr && $("rnFr").checked) { $("rnFr").checked = false; ls("nc-isfr", "0"); if (uid) sb.from("amis").delete().eq("auteur", uid).then(function () {}); }
  if (msg) rErr(msg); stat(); frPick();
}
function shareExpire() {
  var n = Date.now(), fd = frDur(), o = $("rnOpen").checked && n - (+ls("nc-open-t") || 0) > SHARE_MS, f = $("rnFr").checked && fd > 0 && n - (+ls("nc-fr-t") || 0) > fd;
  if (rman && rman.t && n - rman.t > SHARE_MS && !rgp) { rman = null; ls("nc-man", ""); }
  if (o || f) shareOff(o, f, (o && f ? "Vous n'êtes plus sur la carte, ni pour les membres ni pour vos amis" : o ? "Vous n'êtes plus sur la carte" : "Partage avec vos amis arrêté") + " automatiquement" + (o ? " après 2 h" : "") + ". Réactivez-le si vous êtes encore sur l'eau.");
}
function rPos() { return rgp || rman; }
function rErr(t) { $("rnErr").textContent = t || ""; }
$("rnCode").value = ls("nc-code"); $("rnMsgTxt").value = ls("nc-msg");
$("rnOpen").checked = ls("nc-isopen") === "1"; $("rnFr").checked = ls("nc-isfr") === "1"; setTimeout(shareExpire, 4000);
function openOthers() { return openNow().filter(function (x) { return x.id !== uid; }); }
function stat() { rnUI(); }
/* choix « Tout le monde » (pavillon public, ~250 m) ou « Mes amis seulement » (position exacte, amis choisis) + gros bouton hisser/baisser */
function rnMode() { return ls("nc-rn-mode") === "ami" ? "ami" : "pub"; }
function rnSet(box, on) { if (box.checked === on) return; box.checked = on; box.onchange.call(box); }
function rnFrIds() { return friendIds().filter(function (id) { return P[id]; }); }
function rnFrSel() { var ids = rnFrIds(), s0 = frPour(); return s0 ? ids.filter(function (id) { return s0.indexOf(id) >= 0; }) : ids; }
function rnWho() { var ids = rnFrIds(), s = rnFrSel(); if (!ids.length) return "aucun ami"; if (s.length === ids.length) return ids.length > 1 ? "tous mes amis (" + ids.length + ")" : P[s[0]].pseudo; return s.length > 2 ? s.length + " amis" : s.map(function (id) { return P[id].pseudo; }).join(" et "); }
/* temps restant avant que le pavillon descende tout seul */
function rnLeft() {
  var n = Date.now(), L = [];
  if ($("rnOpen").checked) L.push(SHARE_MS - (n - (+ls("nc-open-t") || n)));
  if ($("rnFr").checked) { var fd = frDur(); if (fd === -1) L.push(-1); else L.push(fd - (n - (+ls("nc-fr-t") || n))); }
  if (!L.length) return ""; var v = Math.max.apply(null, L); if (L.indexOf(-1) >= 0) return "sans limite";
  var mn = Math.max(1, Math.round(v / 6e4)); return "encore " + (mn >= 60 ? Math.floor(mn / 60) + " h " + String(mn % 60).padStart(2, "0") : mn + " min");
}
var rnWas = false;
function rnUI() {
  var m = rnMode(), o = $("rnOpen").checked, f = $("rnFr").checked, on = o || f, H = $("rnHisse"); if (!H || !$("rnModePub") || !$("rnHisseT")) return;
  $("rnModePub").classList.toggle("on", m === "pub"); $("rnModeAmi").classList.toggle("on", m === "ami");
  var selN = rnFrSel().length;
  $("rnHisseT").textContent = on ? "Je suis rentré" : m === "pub" ? "Me montrer à tout le monde" : !rnFrIds().length ? "Rencontrer des amis" : !selN ? "Cochez au moins un ami" : "Me montrer à " + rnWho();
  H.disabled = !on && m === "ami" && rnFrIds().length > 0 && !selN;
  H.classList.toggle("g", on); H.classList.toggle("down", on);
  $("rnUp").hidden = !on;
  if (on && $("rnProg")) { var n0 = Date.now(), fd0 = frDur(), pc = o ? 1 - (n0 - (+ls("nc-open-t") || n0)) / SHARE_MS : fd0 === -1 ? 1 : 1 - (n0 - (+ls("nc-fr-t") || n0)) / fd0; $("rnProg").style.width = Math.max(4, Math.min(100, pc * 100)) + "%"; }
  if (on) $("rnUpS").textContent = rnLeft() + " · " + (o && f ? "visible par tous les membres et vos amis" : o ? "visible par tous les membres" : "visible par " + rnWho());
  if (on && !rnWas) { var fl = $("rnUpFlag"); fl.classList.remove("rise"); void fl.offsetWidth; fl.classList.add("rise"); }
  rnWas = on;
  $("rnSafe").textContent = m === "pub" ? "Visible 2 h par tous les membres · position à 250 m près" : "Position exacte · seulement pour les amis que vous cochez, même un seul";
  $("rnMsgBox").hidden = m !== "pub"; rnChips();
}
setInterval(function () { if (!document.hidden && cur() === "ponton" && ($("rnOpen").checked || $("rnFr").checked)) rnUI(); }, 30000);
/* messages tout prêts pour la carte */
var RN_MSG = ["Apéro ?", "En terrasse", "Balade", "Baignade", "Au spot paddle", "Au spot kite", "Je cherche un équipier", "Besoin d'un coup de main"];
function rnChips() {
  var C = $("rnChips"); if (!C) return; C.textContent = ""; var cur1 = $("rnMsgTxt").value.trim(), own = cur1 && RN_MSG.indexOf(cur1) < 0;
  RN_MSG.forEach(function (t) { var b = el("button", "rn-chip" + (cur1 === t ? " on" : ""), t); b.type = "button";
    b.onclick = function () { var v = cur1 === t ? "" : t; $("rnMsgTxt").value = v; $("rnMsgTxt").hidden = true; $("rnMsgTxt").onchange.call($("rnMsgTxt")); rnChips(); }; C.appendChild(b); });
  var w = el("button", "rn-chip" + (own || !$("rnMsgTxt").hidden ? " on" : ""), own ? "« " + cur1 + " »" : "Écrire…"); w.type = "button";
  w.onclick = function () { var I = $("rnMsgTxt"); if (RN_MSG.indexOf(I.value.trim()) >= 0) I.value = ""; I.hidden = false; I.focus(); rnChips(); }; C.appendChild(w);
}
function rnHoist() {
  var m = rnMode();
  if (m === "ami" && rnFrIds().length && !rnFrSel().length) { rErr(""); return; }
  if (!rPos() && navigator.geolocation) $("rnGps").onclick();
  rnSet($("rnOpen"), m === "pub"); rnSet($("rnFr"), m === "ami");
  if (!rPos() && watchId != null && !/amis/.test($("rnErr").textContent)) rErr("");
  stat(); frPick(); renderPonton();
}
if ($("rnHisse")) $("rnHisse").onclick = function () {
  if ($("rnOpen").checked || $("rnFr").checked) { rnSet($("rnOpen"), false); rnSet($("rnFr"), false); rnGpsOff(); stat(); frPick(); renderPonton(); return; } /* pavillon baissé : GPS coupé (batterie) */
  rnHoist();
};
[$("rnModePub"), $("rnModeAmi")].forEach(function (b) { if (b) b.onclick = function () {
  if (rnMode() === b.dataset.m) return; ls("nc-rn-mode", b.dataset.m); rErr("");
  if ($("rnOpen").checked || $("rnFr").checked) rnHoist(); else { stat(); frPick(); }
}; });
/* le marin explique en 3 bulles */
if ($("rnHow")) $("rnHow").onclick = function () {
  var md = modal("Comment ça marche ?"), bx = md.bx;
  ["1. Choisis qui te voit : tous les membres, ou seulement les amis que tu coches. Un seul ami, c'est possible.", "2. Touche « Rencontrer des amis » : tu apparais sur la carte pendant 2 h, puis tu disparais tout seul.", "3. Les autres voient où tu es et peuvent t'écrire. Retrouvez-vous dans un port ou un lieu public !"].forEach(function (t) { bx.appendChild(el("p", "mu vide", t)); });
  var ok = el("button", "btn", "Compris !"); ok.type = "button"; ok.onclick = md.close; bx.appendChild(ok);
};
function code() { return "amitie"; }
function rel(id) { for (var i = 0; i < FS.length; i++) { var f = FS[i]; if ((f.de === uid && f.a === id) || (f.a === uid && f.de === id)) return f.statut === "ok" ? "ami" : f.de === uid ? "envoye" : "recu"; } return ""; }
function friendIds() { return FS.filter(function (f) { return f.statut === "ok"; }).map(function (f) { return f.de === uid ? f.a : f.de; }); }
function pendingIn() { return FS.filter(function (f) { return f.statut === "attente" && f.a === uid; }).map(function (f) { return f.de; }); }
function push() {
  var p = rPos(); if (!p || !uid || !me()) return;
  shareExpire();
  if (!nearLeman(p)) { if ($("rnOpen").checked || $("rnFr").checked) shareOff(true, true, FAR_MSG); return; }
  if ($("rnOpen").checked) pushPub(p);
  var c = code(); if ($("rnFr").checked) sb.from("amis").upsert({ code: c, auteur: uid, lat: p.lat, lon: p.lon, maj: nowIso(), pour: frPour() }, { onConflict: "code,auteur" }).then(function () { loadFriends(); });
}
var frLu = 0; /* dernière lecture : à l'ouverture du Ponton, on lit tout de suite au lieu d'attendre les 30 secondes (1er janv. 2027) */
function loadFriends() { if (!real()) { FR = []; return; } frLu = Date.now(); sb.rpc("positions_amis").then(function (r) { FR = (r.data || []).filter(function (x) { return x.auteur !== uid; }); if (cur() === "ponton") renderPonton(); }); }
setInterval(function () { if (!document.hidden) shareExpire(); if (cur() === "ponton" && !document.hidden) { loadFriends(); if (Date.now() - lastPush > 5 * 60000) { lastPush = Date.now(); push(); } } }, 30000);
$("rnOpen").onchange = function () {
  rErr(); if (!requireProfile()) { this.checked = false; return; }
  ls("nc-isopen", this.checked ? "1" : "0"); if (this.checked) ls("nc-open-t", String(Date.now()));
  if (this.checked) { if (!rPos()) rErr("Localisez-vous (GPS) ou touchez la carte."); ls("nc-open-x", ""); push(); } else rnBaisse();
  stat();
};
$("rnFr").onchange = function () {
  rErr(); if (!requireProfile()) { this.checked = false; return; }
  var c = code(); ls("nc-code", c);
  ls("nc-isfr", this.checked ? "1" : "0"); if (this.checked) ls("nc-fr-t", String(Date.now()));
  if (this.checked) { if (!friendIds().length) rErr("Ajoutez d'abord des amis (recherche ci-dessus)."); if (!rPos()) rErr("Localisez-vous (GPS) ou touchez la carte."); push(); }
  else sb.from("amis").delete().eq("auteur", uid).then(function () { FR = []; renderPonton(); });
  stat(); frPick();
};
/* choisir les amis qui voient ma position (tous par défaut) */
function frPick() {
  var B = $("rnFrPick"); if (!B) return; B.textContent = "";
  var ids = rnFrIds().slice().sort(function (a, b) { return norm(P[a].pseudo).localeCompare(norm(P[b].pseudo)); });
  B.hidden = rnMode() !== "ami" || $("rnOpen").checked || $("rnFr").checked; if (B.hidden) return;
  if (!ids.length) { B.appendChild(el("div", "mu", "Ajoutez d'abord des amis dans l'onglet Amis.")); return; }
  /* qui peut me voir : une pastille par ami, un toucher coche ou décoche (déc. 2026) */
  var sel = rnFrSel();
  B.appendChild(el("div", "rn-q", "Qui peut vous voir ?"));
  var W = el("div", "rn-pk");
  function save(pick) { ls("nc-fr-pour", pick.length === ids.length ? "" : JSON.stringify(pick)); rErr(""); push(); frPick(); stat(); }
  if (ids.length > 1) { var all = el("button", "rn-pc" + (sel.length === ids.length ? " on" : ""), "Tous (" + ids.length + ")"); all.type = "button"; all.onclick = function () { save(sel.length === ids.length ? [] : ids.slice()); }; W.appendChild(all); }
  ids.forEach(function (id) {
    var on = sel.indexOf(id) >= 0, b = el("button", "rn-pc" + (on ? " on" : "")); b.type = "button";
    b.appendChild(putPhoto(el("span", "av", initial(id)), id)); b.appendChild(document.createTextNode(P[id].pseudo));
    b.onclick = function () { save(on ? sel.filter(function (k) { return k !== id; }) : sel.concat([id])); };
    W.appendChild(b);
  });
  B.appendChild(W);
  B.appendChild(el("div", "rn-q", "Pendant combien de temps ?"));
  var D = el("div", "rn-pk"), fd = frDur();
  [[SHARE_MS / 2, "1 h"], [SHARE_MS, "2 h"], [2 * SHARE_MS, "4 h"]].forEach(function (x) {
    var b = el("button", "rn-pc" + (fd === x[0] ? " on" : ""), x[1]); b.type = "button";
    b.onclick = function () { ls("nc-fr-dur", String(x[0])); ls("nc-fr-t", String(Date.now())); frPick(); stat(); };
    D.appendChild(b);
  });
  B.appendChild(D);
};
/* volet « Qui me voit ? » : recherche, Tous / Aucun, une case par ami, durée */
function rnFrSheet() {
  var ids = rnFrIds().slice().sort(function (a, b) { return norm(P[a].pseudo).localeCompare(norm(P[b].pseudo)); });
  var pick = rnFrSel().slice(), md = modal("Qui me voit ?"), bx = md.bx;
  bx.appendChild(el("p", "mu", "Cochez les amis qui verront votre position exacte. Un seul suffit : les autres ne sont pas prévenus."));
  var q = el("input", "f"); q.type = "search"; q.placeholder = "Chercher un ami"; q.setAttribute("aria-label", "Chercher un ami"); if (ids.length > 8) bx.appendChild(q);
  var tb = el("div", "rn-tb"), bA = el("button", "btn g sm", "Tous"), bN = el("button", "btn g sm", "Aucun"); bA.type = bN.type = "button"; tb.appendChild(bA); tb.appendChild(bN); bx.appendChild(tb);
  var L = el("div", "rn-frl"); bx.appendChild(L);
  function draw() {
    L.textContent = ""; var w = norm(q.value || "");
    ids.forEach(function (id) {
      if (w && norm(P[id].pseudo).indexOf(w) < 0) return;
      var l = el("label", "chk rn-fri"), c = el("input"); c.type = "checkbox"; c.checked = pick.indexOf(id) >= 0;
      c.onchange = function () { pick = c.checked ? pick.concat([id]) : pick.filter(function (k) { return k !== id; }); save(); };
      l.appendChild(c); l.appendChild(putPhoto(el("span", "av", initial(id)), id)); l.appendChild(document.createTextNode(P[id].pseudo)); L.appendChild(l);
    });
  }
  /* chaque changement est enregistré tout de suite (pas besoin de valider) */
  function save() { ls("nc-fr-pour", pick.length === ids.length ? "" : JSON.stringify(pick)); rErr(""); push(); frPick(); stat(); cnt(); }
  q.oninput = draw; bA.onclick = function () { pick = ids.slice(); draw(); save(); }; bN.onclick = function () { pick = []; draw(); save(); };
  var dr = el("div", "rn-dur"); dr.appendChild(el("span", "mu", "Durée"));
  var ds = el("select", "f"); ds.setAttribute("aria-label", "Durée du partage");
  [[SHARE_MS, "2 heures"], [2 * SHARE_MS, "4 heures"], [-1, "Jusqu'à ce que je l'arrête"]].forEach(function (x) { var op = el("option", 0, x[1]); op.value = String(x[0]); ds.appendChild(op); });
  ds.value = String(frDur()); dr.appendChild(ds); bx.appendChild(dr);
  ds.onchange = function () { ls("nc-fr-dur", ds.value); ls("nc-fr-t", String(Date.now())); rErr(ds.value === "-1" && frDur() === -1 ? "Partage sans limite : pensez à le couper en rentrant au port." : ""); frPick(); stat(); };
  var ok = el("button", "btn", ""); ok.type = "button"; ok.style.marginTop = "12px"; bx.appendChild(ok);
  function cnt() { ok.textContent = pick.length ? "OK · " + (pick.length === ids.length ? "tous mes amis (" + ids.length + ")" : pick.length + (pick.length > 1 ? " amis" : " ami")) : "OK · personne pour l'instant"; }
  ok.onclick = md.close;
  draw(); cnt();
}
/* ---- trouver des plaisanciers & amis ---- */
function befriend(id) {
  var r = rel(id);
  var q = r === "recu" ? sb.from("amities").update({ statut: "ok" }).eq("de", id).eq("a", uid)
    : r ? sb.from("amities").delete().or("and(de.eq." + uid + ",a.eq." + id + "),and(de.eq." + id + ",a.eq." + uid + ")")
    : sb.from("amities").insert({ a: id });
  q.then(function (x) { if (x.error) { toast("Action impossible. Réessayez."); return; } toast(r === "recu" ? "Vous êtes maintenant amis" : r ? "Retiré" : "Demande d'ami envoyée"); load("amities").then(loadFriends); });
}
function memberCard(id, extra) {
  var pr = P[id] || {}, c = el("div", "card mcard"), r = rel(id); c.appendChild(badge(id));
  var info = [actTxt(pr), pr.port ? pr.port : ""].filter(Boolean).join(" · "); if (info) c.appendChild(el("div", "mu", info));
  if (typeof ONLINE === "object" && ONLINE[id] && id !== uid) c.appendChild(el("div", "mc-on", "En ligne")); else if (typeof onWater === "function" && onWater(id)) c.appendChild(el("div", "mc-on eau", "Sur l'eau en ce moment"));
  var bw = badgeRow(id); if (bw) c.appendChild(bw);
  if (extra) c.appendChild(extra);
  var row = el("div", "row"); row.style.marginTop = "8px";
  var w = el("button", "btn sm", "Écrire"); w.onclick = function () { openThread(id); }; row.appendChild(w);
  if (r === "recu") { var ok = el("button", "btn sm", "Accepter"); ok.onclick = function () { befriend(id); }; row.appendChild(ok); var no = el("button", "btn g sm", "Refuser"); no.onclick = function () { sb.from("amities").delete().eq("de", id).eq("a", uid).then(function () { load("amities"); }); }; row.appendChild(no); }
  else { var f = el("button", "btn g sm", r === "ami" ? "✓ Ami · retirer" : r === "envoye" ? "Demande envoyée · annuler" : "Ajouter en ami"); f.onclick = function () { befriend(id); }; row.appendChild(f); }
  c.appendChild(row); return c;
}
var mbQ = "";
$("mbSearch").oninput = function () { mbQ = this.value; renderMembers(); };
var mbF = "tous", mbMore = false;
/* amis d'amis : visibles via la table amities quand elle est lisible */
function fof(f, id) { return FS.some(function (x) { return x.statut === "ok" && ((x.de === f && x.a === id) || (x.a === f && x.de === id)); }); }
function onWater(id) { return openNow().some(function (x) { return x.id === id; }); }
function memberRow(id) {
  var pr = P[id] || {}, r = rel(id), it = el("button", "wa-it");
  it.appendChild(avatar(id));
  var mid = el("span", "wa-im"); mid.appendChild(el("b", 0, pr.pseudo + (pr.bateau ? " · " + pr.bateau : "")));
  var sub = el("span", "wa-pv", [actTxt(pr), pr.port].filter(Boolean).join(" · ") || "Membre Nauticonnect"); mid.appendChild(sub); it.appendChild(mid);
  var rt = el("span", "wa-ir");
  if (isBl(id)) { rt.appendChild(el("span", "wa-tag", "Bloqué")); it.appendChild(rt); it.onclick = function () { openThread(id); }; return it; }
  if (onWater(id)) rt.appendChild(el("span", "wa-tag on", "Sur l'eau"));
  var fb = el("span", "wa-add" + (r === "ami" || r === "envoye" ? " done" : ""), r === "ami" ? "Ami ✓" : r === "envoye" ? "Demande envoyée" : r === "recu" ? "Accepter" : "Ajouter en ami");
  if (!r || r === "recu") fb.onclick = function (e) { e.stopPropagation(); fb.textContent = "…"; befriend(id); };
  rt.appendChild(fb);
  it.appendChild(rt); it.onclick = function () { openThread(id); }; return it;
}
function renderMembers() {
  var L = $("mbList"); L.textContent = ""; var q = norm(mbQ.trim()), my = me() || {}, words = q.split(/\s+/).filter(Boolean);
  var ids = Object.keys(P).filter(function (id) { return id !== uid && P[id] && P[id].pseudo; });
  var hay = function (id) { var p = P[id]; return norm([p.pseudo, p.bateau, p.port, actsOf(p).join(" "), p.immat].join(" ")); };
  var res = ids;
  if (words.length) res = res.filter(function (id) { var h = hay(id); return words.every(function (w) { return h.indexOf(w) >= 0; }); });
  else if (mbF === "port") res = res.filter(function (id) { return my.port && P[id].port === my.port; });
  else if (mbF === "eau") res = res.filter(function (id) { return onWater(id) || FR.some(function (f) { return f.auteur === id; }); });
  else if (mbF === "amis") res = res.filter(function (id) { return rel(id) === "ami"; });
  var score = function (id) { var p = P[id], sc = 0; if (words.length && norm(p.pseudo).indexOf(words[0]) === 0) sc += 8; if (onWater(id)) sc += 4; if (rel(id) === "ami") sc += 2; if (my.port && p.port === my.port) sc += 1; return sc; };
  res.sort(function (a, b) { return score(b) - score(a) || norm(P[a].pseudo).localeCompare(norm(P[b].pseudo)); });
  var C = $("mbChips"); C.hidden = !!words.length;
  Array.prototype.forEach.call(C.querySelectorAll("button"), function (b) { b.classList.toggle("on", b.dataset.f === mbF); });
  $("mbHead").textContent = words.length ? (res.length ? res.length + " résultat" + (res.length > 1 ? "s" : "") : "") : "Tous les membres (" + Object.keys(P).length + ")"; foldUI();
  $("mbHint").textContent = words.length && !res.length ? "Aucun plaisancier trouvé. Essayez un prénom, un bateau ou un port (ex. « bouveret », « voilier »)."
    : !words.length && !res.length ? (mbF === "port" ? (my.port ? "Personne d'autre à " + my.port + " pour l'instant." : "Indiquez votre port d'attache dans votre profil.") : mbF === "eau" ? "Personne sur l'eau en ce moment. Montre-toi avec le gros bouton jaune !" : "Pas encore d'autres membres.") : "";
  var iv = $("mbInv"); if (iv) iv.remove(); iv = words.length && !res.length ? invVide(mbQ) : null; if (iv) { iv.id = "mbInv"; $("mbHint").textContent = ""; $("mbHint").after(iv); }
  var mbV = !words.length && !res.length && mbF === "eau"; $("mbHint").classList.toggle("vide", mbV); $("mbHint").style.margin = mbV ? "" : "4px 2px";
  var max = mbMore || words.length ? 60 : 15;
  res.slice(0, max).forEach(function (id) { L.appendChild(memberRow(id)); });
  if (res.length > max) { var m = el("button", "linkb", "Voir les " + res.length + " membres"); m.onclick = function () { mbMore = true; renderMembers(); }; L.appendChild(m); }
  $("amHome").hidden = !!words.length;
  var S = $("mbSug"); S.textContent = "";
  var sug = words.length ? [] : ids.filter(function (id) { return !rel(id) && ((my.port && P[id].port === my.port) || onWater(id) || friendIds().some(function (f) { return fof(f, id); })); }).slice(0, 10);
  sug.forEach(function (id) { var pr = P[id], c = el("div", "sg"), a = avatar(id); c.appendChild(a); c.appendChild(el("b", 0, pr.pseudo)); c.appendChild(el("span", "mu", my.port && pr.port === my.port ? "Même port" : onWater(id) ? "Sur l'eau" : "Ami d'un ami"));
    var b = el("button", "btn sm", "Ajouter"); b.onclick = function () { b.disabled = true; b.textContent = "Demande envoyée"; befriend(id); }; c.appendChild(b); c.onclick = function (e) { if (e.target !== b) openThread(id); }; S.appendChild(c); });
  $("mbSugH").hidden = !sug.length;
}
Array.prototype.forEach.call(document.querySelectorAll("#mbChips button"), function (b) { b.onclick = function () { mbF = b.dataset.f; mbMore = false; renderMembers(); }; });
$("rnMsgTxt").onchange = function () { ls("nc-msg", this.value.trim()); push(); };
function rnGpsOff() { if (watchId != null) { try { navigator.geolocation.clearWatch(watchId); } catch (e) {} } watchId = null; rgp = null; $("rnGps").textContent = "Me localiser (GPS)"; }
$("rnGps").onclick = function () {
  rErr(); if (!navigator.geolocation) { rErr("GPS indisponible : touchez la carte pour vous placer."); return; }
  if (watchId != null) { rnGpsOff(); renderPonton(); return; } /* 2e appui : coupe le GPS */
  watchId = navigator.geolocation.watchPosition(function (p) { posNote(p); rgp = { lat: p.coords.latitude, lon: p.coords.longitude }; $("rnGps").textContent = "Position GPS active"; if (Date.now() - lastPush > 20000) { lastPush = Date.now(); push(); } renderPonton(); },
    function () { watchId = null; rErr("GPS refusé ou indisponible : touchez la carte pour vous placer."); }, { enableHighAccuracy: true });
};
$("rnMap").onclick = function (e) { if (rgp || !rnSharing()) return; rman = svgPoint(this, e); rman.t = Date.now(); ls("nc-man", JSON.stringify(rman)); push(); renderPonton(); };
function rnFlag(col) { return '<svg viewBox="0 0 24 24"><path d="M6 23V2.5" stroke="#12212b" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M7 3.5h12l-3.2 4.2L19 12H7z" fill="' + col + '" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>'; }
var RN_BOAT = '<svg viewBox="0 0 24 24"><path d="M11 3v11H4.5z" fill="#2d7ff9" stroke="#fff" stroke-width="1"/><path d="M12.5 6l5 8h-5z" fill="#7fb3ff" stroke="#fff" stroke-width="1"/><path d="M2.5 16h19l-3 4.5h-13z" fill="#2d7ff9" stroke="#fff" stroke-width="1"/></svg>';
/* carte « Sur l'eau » en plein écran, comme une vidéo (déc. 2026) */
/* goThread : on va ouvrir une conversation juste après ; un history.back() (asynchrone) annulerait son ouverture, on remplace donc l'étape plein écran */
function rnFullOff(goThread) { var c = document.querySelector(".rn-mapc"); if (c && c.classList.contains("full")) { c.classList.remove("full"); document.documentElement.classList.remove("rn-noscroll"); rnFullBtn(); rnRefit(); if (history.state && history.state.nc === "rnfull") try { if (goThread) history.replaceState(null, "", location.hash); else history.back(); } catch (e) {} } }
function rnFullOn() { var c = document.querySelector(".rn-mapc"); if (!c) return; c.classList.add("full"); document.documentElement.classList.add("rn-noscroll"); try { history.pushState({ nc: "rnfull" }, "", location.hash); } catch (e) {} rnFullBtn(); rnRefit(); }
function rnRefit() { [30, 250].forEach(function (d) { setTimeout(function () { var m = RM && RM.rnMapL; if (m) { m.invalidateSize(); if (m._ncFitFn && !m._ncUser) m._ncFitFn(); } }, d); }); }
function rnFullBtn() {
  var c = document.querySelector(".rn-mapc"); if (!c) return; var b = c.querySelector(".rn-fs");
  if (!b) { b = el("button", "rn-fs"); b.type = "button"; b.onclick = function (e) { e.stopPropagation(); if (c.classList.contains("full")) rnFullOff(); else rnFullOn(); }; c.appendChild(b); }
  var f = c.classList.contains("full"); b.setAttribute("aria-label", f ? "Fermer le plein écran" : "Agrandir la carte");
  b.innerHTML = f ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
}
window.addEventListener("popstate", function () { var c = document.querySelector(".rn-mapc.full"); if (c && !(history.state && history.state.nc === "rnfull")) { c.classList.remove("full"); document.documentElement.classList.remove("rn-noscroll"); rnFullBtn(); rnRefit(); } });
window.addEventListener("hashchange", function () { if (cur() !== "ponton") { var c = document.querySelector(".rn-mapc.full"); if (c) { c.classList.remove("full"); document.documentElement.classList.remove("rn-noscroll"); rnFullBtn(); } } });
/* se placer en touchant la carte : seulement quand « Rencontrer des amis » est actif (déc. 2026), sinon la carte sert juste à regarder */
function rnSharing() { return !!($("rnOpen").checked || $("rnFr").checked); }
function rnHint() {
  var H = $("rnTapHint"); if (!H) return; H.textContent = "";
  if (rnSharing() && !rgp) H.appendChild(document.createTextNode("Sans GPS, touchez la carte pour indiquer où vous êtes. "));
  if (rman && !rgp) { var x = el("button", "linkbtn", "Effacer ma position"); x.type = "button"; x.onclick = function () { rman = null; ls("nc-man", ""); if (rnSharing()) shareOff(true, true); renderPonton(); }; H.appendChild(x); }
  H.hidden = !H.firstChild;
}
function drawRnMap() {
  rnFullBtn(); rnHint();
  var s = $("rnMap"), mk = baseMap(s, true);
  function pt(x, fill, lab, onc) { var cx2 = X(x.lon), cy2 = Y(x.lat); mk("circle", { cx: cx2, cy: cy2, r: 9 }, "fill:" + fill + ";stroke:#fff;stroke-width:3");
    if (lab) { var t = mk("text", { x: cx2, y: cy2 - 14, "text-anchor": cx2 > 520 ? "end" : "middle", "font-size": 16 }, "fill:var(--tx)"); t.textContent = lab; }
    if (onc) { var h = mk("circle", { cx: cx2, cy: cy2, r: 16 }, "fill:transparent;cursor:pointer"); h.onclick = function (e) { e.stopPropagation(); onc(); }; } }
  var frI = {}; FR.forEach(function (x) { frI[x.auteur] = 1; });
  openOthers().forEach(function (x) { if (frI[x.id]) return; pt(x, rel(x.id) === "ami" ? "var(--ok)" : "var(--or)", (P[x.id] && P[x.id].pseudo) || "Membre", function () { rnFullOff(true); openThread(x.id); }); });
  FR.forEach(function (x) { pt(x, "var(--ok)", (P[x.auteur] && P[x.auteur].pseudo) || "Ami", function () { rnFullOff(true); openThread(x.auteur); }); });
  var p = rPos(); if (p) pt(p, "#2d7ff9", null);
  realMap(s, function (m, LF) {
    /* pavillons (orange : membres, vert : amis) et petit bateau bleu pour moi */
    function dot(x, col, lab, onc, boat) { var k = rmPin(m, LF, x.lat, x.lon, "rm-ic", boat ? RN_BOAT : rnFlag(col), 30, onc, lab || ""); if (lab) k.bindTooltip(lab, { permanent: true, direction: "top", offset: [0, -14], className: "rm-lab" + (onc ? " rm-lab-go" : ""), interactive: !!onc }); } /* le prénom se touche aussi, pas seulement le fanion (déc. 2026) */
    /* toucher un pavillon : petite bulle avec le nom et « Écrire » (déc. 2026) */
    function bulle(x, id) {
      var pr = P[id] || {}, d = el("div", "rn-pop"); d.appendChild(el("b", 0, (pr.pseudo || "Membre") + (pr.bateau ? " · " + pr.bateau : "")));
      var inf = [actTxt(pr), x.msg ? "« " + x.msg + " »" : ""].filter(Boolean).join(" · "); if (inf) d.appendChild(el("div", "mu", inf));
      var w = el("button", "btn sm", "Écrire"); w.type = "button"; w.onclick = function () { m.closePopup(); rnFullOff(true); openThread(id); }; d.appendChild(w);
      LF.popup({ offset: [0, -12], closeButton: true, autoPan: true }).setLatLng([x.lat, x.lon]).setContent(d).openOn(m);
    }
    /* le prénom reste affiché au-dessus de chaque pavillon, pour savoir qui est qui (déc. 2026) */
    /* un ami a toujours le fanion vert, qu'il partage avec tout le monde ou seulement avec ses amis ; jamais deux fanions pour la même personne (déc. 2026) */
    var frIds = {}; FR.forEach(function (x) { frIds[x.auteur] = 1; });
    openOthers().forEach(function (x) { if (frIds[x.id]) return; dot(x, rel(x.id) === "ami" ? "#1f8a4c" : "#e08a00", (P[x.id] && P[x.id].pseudo) || "Membre", function () { bulle(x, x.id); }); });
    FR.forEach(function (x) { dot(x, "#1f8a4c", (P[x.auteur] && P[x.auteur].pseudo) || "Ami", function () { bulle(x, x.auteur); }); });
    var q = rPos(); if (q) dot(q, "", null, null, true);
  }, function (la, lo) { if (rgp || !rnSharing()) return; rman = { lat: la, lon: lo, t: Date.now() }; ls("nc-man", JSON.stringify(rman)); push(); renderPonton(); });
}
function personCard(id, x) {
  var p = rPos(), c = el("div", "card"), pr = P[id] || {}; c.appendChild(badge(id));
  var info = [actTxt(pr), pr.port ? "port d'attache : " + pr.port : ""].filter(Boolean).join(" · "); if (info) c.appendChild(el("div", "mu", info));
  if (x) c.appendChild(el("div", "rn-lieu " + (x.lieu || "eau"), lieuTx(x)));
  if (x && x.msg) c.appendChild(el("div", 0, "« " + x.msg + " »"));
  if (x) c.appendChild(el("div", "mu", (p ? km(p.lat, p.lon, x.lat, x.lon).toFixed(1) + " km · " : "") + (x.lieu === "port" ? "à son port d'attache · " : "position arrondie · ") + ago(x.maj)));
  var b = el("button", "btn sm", "Écrire"); b.onclick = function () { openThread(id); }; c.appendChild(b); return c;
}
var PRESETS = ["Salut !", "Un apéro au port ?", "On se retrouve au port ?", "Besoin d'aide ?"];
var NCOL = ["#d9534f", "#0b6fa4", "#1f8a5b", "#b4521c", "#7a3fb0", "#b8860b", "#c2185b", "#00838f"];
function ncol(id) { var h = 0; for (var i = 0; i < (id || "").length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return NCOL[h % NCOL.length]; }
function hhmm(v) { var d = new Date(ts(v)); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
function dayKey(v) { var d = new Date(ts(v)); return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); }
function dayLabel(v) { var d = new Date(ts(v)), n = new Date(); if (dayKey(d) === dayKey(n)) return "Aujourd'hui"; n.setDate(n.getDate() - 1); if (dayKey(d) === dayKey(n)) return "Hier"; return d.toLocaleDateString("fr-CH", { weekday: "long", day: "numeric", month: "long" }); }
function listTime(v) { var d = new Date(ts(v)), n = new Date(); if (dayKey(d) === dayKey(n)) return hhmm(v); n.setDate(n.getDate() - 1); if (dayKey(d) === dayKey(n)) return "Hier"; return ("0" + d.getDate()).slice(-2) + "." + ("0" + (d.getMonth() + 1)).slice(-2); }
function avatar(id) { var a = el("span", "wa-av", initial(id)); a.style.backgroundColor = ncol(id); return zoomable(putPhoto(a, id), id); }
/* lu / non lu par discussion */
/* téléphone neuf, appli réinstallée ou données effacées : rien n'est mémorisé, on part de « tout lu » au lieu d'afficher tout l'historique en non lu */
if (!ls("nc-seen") && !ls("nc-seenmap") && !ls("nc-slseen")) { ls("nc-seen", String(Date.now())); ls("nc-slseen", String(Date.now())); }
function seenMap() { try { return JSON.parse(ls("nc-seenmap") || "{}"); } catch (e) { return {}; } }
function seenOf(id) { var m = seenMap(); return m[id] || +ls("nc-seen") || 0; }
function markThread(id) { var m = seenMap(); m[id] = Date.now(); ls("nc-seenmap", JSON.stringify(m)); }
function markRead() { if (openWith) markThread(openWith); }
function threads() { var T = {}, C = {}; M.forEach(function (m) { var o = m.de === uid ? m.a : m.a === uid ? m.de : null; if (!o || isBl(o)) return; if (C[o] == null) C[o] = +ls("nc-clr-" + o) || 0; if (ts(m.t) <= C[o]) return; (T[o] = T[o] || []).push(m); }); return T; }
function unreadOf(id, list) { var s = seenOf(id); return (list || []).filter(function (m) { return m.de === id && ts(m.t) > s; }).length; }
function unread() { if (!uid) return 0; var T = threads(), n = 0; Object.keys(T).forEach(function (k) { if (!(cur() === "ponton" && waTab === "prive" && k === openWith)) n += unreadOf(k, T[k]); }); return n; }
function slVuK(k) { return "nc-slseen" + (k === "leman" ? "" : "-" + k); } /* dernier message lu, un par lac */
function slUnread() { var s = +ls(slVuK(LAC_ID)) || 0; return SL.filter(function (m) { return m.de !== uid && !isBl(m.de) && ts(m.t) > s; }).length; }
/* onglets */
/* bouton retour du téléphone dans le chat : conversation -> liste Privé -> Salon -> page d'avant */
function chSt() { var st = history.state; return st && st.nc ? st : null; }
function chPushTab(t) { try { if (chSt()) history.replaceState({ nc: "tab", t: t }, "", location.hash); else history.pushState({ nc: "tab", t: t }, "", location.hash); } catch (e) {} }
function chToSalon() { try { var st = chSt(); if (st && st.nc === "thr") history.go(-2); else if (st) history.back(); } catch (e) {} }
window.addEventListener("popstate", function () {
  if (cur() !== "ponton") return; var st = chSt();
  if (st && st.nc === "thr") return; /* revenu sur une conversation (rare) : on laisse tel quel */
  openWith = null; ls("nc-open", ""); if (typeof setReply === "function") try { setReply("prive", null); } catch (e) {}
  waTab = st ? st.t || "prive" : Date.now() - eauReq < 2000 ? "eau" : "salon"; ls("nc-watab", waTab); renderPonton(); if (waTab === "salon") slBottom(true);
});
var waTab = ls("nc-watab") || "salon"; openWith = null; ls("nc-open", ""); if (["salon", "prive", "amis", "eau"].indexOf(waTab) < 0) waTab = "salon";
Array.prototype.forEach.call(document.querySelectorAll(".wa-tabs button"), function (b) { b.onclick = function () { if (b.dataset.t === "salon") chToSalon(); else chPushTab(b.dataset.t); waTab = b.dataset.t; ls("nc-watab", waTab); vue("ponton:" + waTab); openWith = null; ls("nc-open", ""); renderPonton(); if (waTab === "salon") slBottom(true); }; });
function openThread(id, txt) {
  if (!id || id === uid) return;
  openWith = id; ls("nc-open", id); waTab = "prive"; ls("nc-watab", "prive"); if ($("pvTyp")) $("pvTyp").hidden = true; typJoin();
  if (cur() !== "ponton") location.hash = "ponton";
  try { var st = chSt(); if (st && st.nc === "thr") history.replaceState({ nc: "thr", t: "prive" }, "", location.hash); else { if (!st || st.t !== "prive") chPushTab("prive"); history.pushState({ nc: "thr", t: "prive" }, "", location.hash); } } catch (e) {}
  if (cur() === "ponton") renderPonton();
  setTimeout(function () { pvBottom(true); var i = $("pvIn"); if (txt) { i.value = txt; brNote(i); } pvCompte(); if (me()) i.focus(); }, 150);
}
$("pvBack").onclick = function () { var st = chSt(); if (st && st.nc === "thr") { history.back(); return; } setReply("prive", null); openWith = null; ls("nc-open", ""); renderPonton(); };
/* rendu des bulles, commun au salon et au privé */
/* bandeaux jaunes en bas du salon : qui a hissé le pavillon, près de quel port */
function nearPort(lat, lon) { var best = null, bd = 1e9; Z.forEach(function (z) { var d = km(lat, lon, z[1], z[2]); if (d < bd) { bd = d; best = z[0]; } }); return best ? best.replace(/\s*\((F|CH)\)\s*$/, "") : "le lac"; }
function soBanners(box) {
  if (!SORTIES_ON) return; var lim = Date.now() - 2 * 864e5;
  soUp().filter(function (x) { return ts(x.t) > lim && x.auteur !== uid && P[x.auteur] && !isBl(x.auteur); }).slice(0, 2).forEach(function (x) {
    var b = el("button", "wa-pav wa-so"); b.type = "button"; b.appendChild(el("i", 0, ""));
    var t = el("span"); t.appendChild(el("b", 0, P[x.auteur].pseudo)); t.appendChild(document.createTextNode(" propose " + (x.places ? x.places + " place" + (x.places > 1 ? "s" : "") : "des places") + " à bord · " + dFr(x.jour) + " · départ " + x.depart));
    t.appendChild(el("em", 0, x.titre)); t.appendChild(el("small", 0, "Touchez pour demander une place")); b.appendChild(t);
    b.onclick = function () { location.hash = "sorties"; }; box.appendChild(b);
  });
}
function pavBanners(box) {
  soBanners(box); ckBanners(box);
  openOthers().filter(function (x) { return P[x.id] && !isBl(x.id); }).sort(function (a, b) { return ts(b.maj) - ts(a.maj); }).slice(0, 3).forEach(function (x) {
    var b = el("button", "wa-pav"); b.type = "button";
    b.appendChild(el("i", 0, "")); var t = el("span"); t.appendChild(el("b", 0, P[x.id].pseudo)); t.appendChild(document.createTextNode(" est sur l'eau près de " + nearPort(x.lat, x.lon)));
    if (x.msg) t.appendChild(el("em", 0, "« " + x.msg + " »")); t.appendChild(el("small", 0, ago(x.maj))); b.appendChild(t);
    b.onclick = function () { var tb = document.querySelector('.wa-tabs button[data-t="eau"]'); if (tb) tb.click(); window.scrollTo(0, 0); };
    box.appendChild(b);
  });
}
function drawBubbles(box, list, group) {
  var atBottom = box.dataset.n !== String(list.length) ? null : true;
  box.textContent = ""; var lastDay = "", lastDe = "", lastT = 0;
  if (group) box.appendChild(pinBlock());
  if (!list.length) { box.appendChild(el("div", "wa-empty vide", group ? "Le salon est calme. Lance la conversation !" : "Dis bonjour !")); }
  list.forEach(function (m) {
    var dk = dayKey(m.t); if (dk !== lastDay) { box.appendChild(el("div", "wa-day", dayLabel(m.t))); lastDay = dk; lastDe = ""; }
    var mine = m.de === uid, cont = m.de === lastDe && ts(m.t) - lastT < 5 * 6e4;
    if (group && m.tous) { /* annonce de l'équipe (@tous) : encadré officiel, distinct des discussions */
      var ar = el("div", "wa-row ann" + (isSel(m, group) ? " sel" : "")); ar.id = "sl-" + m.id;
      var ab = el("div", "wa-b wa-ann"), hd = el("div", "ann-hd"), lg = el("img", "ann-lg"); lg.src = "marin-face-300.png?v=2"; lg.alt = ""; hd.appendChild(lg); hd.appendChild(el("b", 0, "Équipe Nauticonnect")); hd.appendChild(el("small", 0, hhmm(m.t))); ab.appendChild(hd);
      if (m.photo) ab.appendChild(photoBlock(m));
      if (m.txt) ab.appendChild(el("div", "ann-tx", m.txt.replace(/(^|\s)@tous(?![\wÀ-ÿ])\s*/gi, "$1").trim()));
      var rr0 = reactRow(m, group); if (rr0) ab.appendChild(rr0);
      bindBubble(ab, ar, m, group, mine); ar.appendChild(ab); box.appendChild(ar); lastDe = ""; lastT = 0; return;
    }
    var row = el("div", "wa-row " + (mine ? "out" : "in") + (cont ? " cont" : "") + (isSel(m, group) ? " sel" : "")); row.id = (group ? "sl-" : "pm-") + m.id;
    if (group && !mine) { var av = avatar(m.de); if (cont) av.style.visibility = "hidden"; else if (P[m.de] && !photoOf(m.de)) { av.style.cursor = "pointer"; av.onclick = function () { openThread(m.de); }; } row.appendChild(av); }
    var b = el("div", "wa-b");
    if (group && !mine && !cont) { var nm = el("b", "wa-nm", (P[m.de] && P[m.de].pseudo) || "Plaisancier"); nm.style.color = ncol(m.de); var pr = P[m.de]; if (pr && subOf(pr)) nm.appendChild(el("span", 0, " · " + subOf(pr))); b.appendChild(nm); }
    if (m.reponse) { var q = list.filter(function (x) { return x.id === m.reponse; })[0]; b.appendChild(quoteBlock(q, box)); }
    if (group && m.photo) b.appendChild(photoBlock(m));
    else if (!group && m.photo) b.appendChild(pvPhotoBlock(m));
    if (m.audio) b.appendChild(vocBlock(m));
    else if (m.txt) b.appendChild(mentionText(m));
    var rr = reactRow(m, group); if (rr) b.appendChild(rr);
    if (group && m.cites && m.cites.indexOf(uid) >= 0 && !mine) b.classList.add("cited");
    var meta = el("small", "wa-meta", hhmm(m.t)); if (mine && !group) meta.appendChild(el("span", "wa-tick" + (m.lu ? " lu" : ""), " ✓✓")); b.appendChild(meta);
    bindBubble(b, row, m, group, mine);
    row.appendChild(b); box.appendChild(row); lastDe = m.de; lastT = ts(m.t);
  });
  vocUrls(list);
  if (group) { var dmb = demainBlock(); if (dmb) box.appendChild(dmb); } /* toujours en bas du salon */
  box.dataset.n = String(list.length);
}
function nearBottom() { return window.innerHeight + window.scrollY >= document.body.scrollHeight - 160; }
function slBottom(force) { if (force || nearBottom()) setTimeout(function () { window.scrollTo(0, document.body.scrollHeight); }, 30); }
var pvBottom = slBottom;
/* envoi */
var sending = false;
/* brouillons (29 déc. 2026) : un texte pas encore envoyé reste sur le téléphone, par compte et par conversation ; effacé à l'envoi ou à la déconnexion */
function brLire() { try { return JSON.parse(ls("nc-br") || "{}") || {}; } catch (e) { return {}; } }
function brEcrire(id, k, v) { if (!id) return; var o = brLire(), m = o[id] || {}; if ((m[k] || "") === v) return; if (v.trim()) m[k] = v; else delete m[k]; o[id] = m; ls("nc-br", JSON.stringify(o)); }
function brOubli(id) { var o = brLire(); if (o[id]) { delete o[id]; ls("nc-br", JSON.stringify(o)); } ["slIn", "pvIn"].forEach(function (x) { $(x).value = ""; $(x).dataset.br = ""; }); }
function brNote(i) { var d = i.dataset.br; if (d) brEcrire(d.split("|")[0], d.split("|")[1], i.value); }
function brMontre(i, k) { var d = uid + "|" + k; if (i.dataset.br === d) return; brNote(i); i.dataset.br = d; i.value = (brLire()[uid] || {})[k] || ""; }
/* message vraiment parti : on l'enlève, sauf si le membre a déjà écrit autre chose */
function brParti(i, id, k, v) { var d = id + "|" + k; if (i.dataset.br === d) { if (i.value === v) i.value = ""; brNote(i); } else if ((brLire()[id] || {})[k] === v) brEcrire(id, k, ""); }
document.addEventListener("visibilitychange", function () { if (document.hidden) { brNote($("slIn")); brNote($("pvIn")); } });
window.addEventListener("pagehide", function () { brNote($("slIn")); brNote($("pvIn")); });
$("slIn").addEventListener("input", function () { brNote(this); });
function sendMsg(to, txt, brut) {
  txt = (txt || "").trim().slice(0, 1000); if (!txt || sending || !uid) return; sending = true; var qui = uid;
  sb.from("messages").insert({ a: to, txt: txt, reponse: replyTo.prive && replyTo.prive.de !== undefined ? replyTo.prive.id : null }).then(function (r) { if (r.error) toast("Message non envoyé."); else { if (brut != null) { brParti($("pvIn"), qui, "p-" + to, brut); pvCompte(); } setReply("prive", null); if (brut == null) openWith = to; markThread(to); load("messages").then(function () { pvBottom(true); }); } }).catch(function () { toast("Message non envoyé."); }).then(function () { sending = false; });
}
/* « X écrit… » en privé : petit signal en direct (rien n'est enregistré) */
var TYPIN = null, TYPOUT = null, typLast = 0, typHide = null;
function typJoin() {
  if (!sb || !real() || TYPIN) return;
  TYPIN = sb.channel("typ-" + uid).on("broadcast", { event: "t" }, function (p) { var f = p && p.payload && p.payload.f; if (f && f === openWith && cur() === "ponton") typShow(f); }).subscribe();
}
function typLeave() { [TYPIN, TYPOUT && TYPOUT.ch].forEach(function (c) { if (c) try { sb.removeChannel(c); } catch (e) {} }); TYPIN = null; TYPOUT = null; }
function typSend() {
  if (!sb || !real() || !openWith || Date.now() - typLast < 2500) return; typLast = Date.now();
  if (!TYPOUT || TYPOUT.id !== openWith) { if (TYPOUT) try { sb.removeChannel(TYPOUT.ch); } catch (e) {} var ch = sb.channel("typ-" + openWith); ch.subscribe(); TYPOUT = { id: openWith, ch: ch }; }
  try { TYPOUT.ch.send({ type: "broadcast", event: "t", payload: { f: uid } }); } catch (e) {}
}
function typShow(f) {
  var t = $("pvTyp"); if (!t) return; t.textContent = ""; t.appendChild(el("span", 0, ((P[f] && P[f].pseudo) || "Votre ami") + " écrit")); t.appendChild(el("i", "typ-dots")); t.hidden = false;
  clearTimeout(typHide); typHide = setTimeout(function () { t.hidden = true; }, 4500);
}
/* messages privés : 1000 caractères, compteur dès 800 (27 déc. 2026) */
function pvCompte() { var n = $("pvIn").value.length, c = $("pvCpt"); c.hidden = n < 800; c.textContent = n + " / 1000"; c.classList.toggle("fin", n >= 1000); }
$("pvIn").addEventListener("input", function () { pvCompte(); brNote(this); if (this.value.trim()) typSend(); });
$("pvBar").onsubmit = function (e) { e.preventDefault(); var i = $("pvIn"), v = i.value; if (!openWith || !v.trim()) return; sendMsg(openWith, v, v); };
$("slBar").onsubmit = function (e) {
  e.preventDefault(); var i = $("slIn"), v = i.value.trim().slice(0, slMax()); if (!v || sending) return; sending = true;
  sb.from("salon").insert({ lac: LAC_ID, txt: v, cites: citesOf(v), tous: isTous(v), reponse: replyTo.salon ? replyTo.salon.id : null }).then(function (r) {
    sending = false;
    if (r.error) { toast(/rapide/.test(r.error.message || "") ? "Doucement, un message toutes les 3 secondes." : "Message non envoyé."); return; }
    i.value = ""; brNote(i); slTags = {}; setReply("salon", null); $("slSug").hidden = true; load("salon").then(function () { slBottom(true); });
  });
};
/* répondre à un message */
var replyTo = { salon: null, prive: null };
function snippet(m) { return m ? (m.txt ? m.txt.slice(0, 90) : m.photo ? "Photo" : "") : "Message supprimé"; }
function quoteBlock(q, box) {
  var d = el("div", "wa-q"); if (q) d.style.borderLeftColor = ncol(q.de);
  var n = el("b", 0, q ? (q.de === uid ? "Vous" : (P[q.de] && P[q.de].pseudo) || "Plaisancier") : ""); if (q) n.style.color = ncol(q.de); d.appendChild(n);
  d.appendChild(el("span", 0, snippet(q)));
  if (q) d.onclick = function (e) { e.stopPropagation(); var r = box.querySelector("#" + (box.id === "slMsgs" ? "sl-" : "pm-") + q.id); if (r) { r.scrollIntoView({ behavior: "smooth", block: "center" }); r.classList.add("flash"); setTimeout(function () { r.classList.remove("flash"); }, 1200); } };
  return d;
}
function setReply(kind, m) {
  replyTo[kind] = m; var R = $(kind === "salon" ? "slRe" : "pvRe"); R.textContent = "";
  if (!m) { R.hidden = true; return; }
  var q = quoteBlock(m, $(kind === "salon" ? "slMsgs" : "pvMsgs")); R.appendChild(q);
  var x = el("button", "wa-rex", "✕"); x.type = "button"; x.setAttribute("aria-label", "Annuler la réponse"); x.onclick = function () { setReply(kind, null); }; R.appendChild(x);
  R.hidden = false; var i = $(kind === "salon" ? "slIn" : "pvIn");
  i.focus();
}
function bubbleMenu(b, m, group, mine) {
  var old = document.querySelector(".wa-menu"); if (old) { var was = old.parentNode === b; old.remove(); if (was) return; }
  if (!me()) return;
  var M = el("div", "wa-menu"), add = function (t, f, cls) { var x = el("button", cls || 0, t); x.type = "button"; x.onclick = function (e) { e.stopPropagation(); M.remove(); f(); }; M.appendChild(x); };
  add("Répondre", function () { setReply(group ? "salon" : "prive", m); });
  /* copier le texte d'un message (déc. 2026) : la sélection du texte est bloquée par l'appui long */
  if (m.txt && !m.audio) add("Copier", function () { var t = String(m.txt); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Message copié"); }, function () { var a = el("textarea"); a.value = t; a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); var ok = false; try { ok = document.execCommand("copy"); } catch (e) {} a.remove(); if (ok) toast("Message copié"); else prompt("Copiez le message :", t); }); });
  var mr = myReact(m, group), eb = el("div", "wa-emo"); EMO.forEach(function (e) { var x = el("button", e === mr ? "on" : 0, e); x.type = "button"; x.setAttribute("aria-label", "Réagir " + e); x.onclick = function (ev) { ev.stopPropagation(); M.remove(); react(m, group, e); }; eb.appendChild(x); }); M.appendChild(eb);
  if (canSel(m, group)) add("Sélectionner", function () { selStart(m, group); });
  if (!group && mine) add("Supprimer", function () { delMsgs([m.id], false); }, "red");
  if (group && m.de !== uid && P[m.de]) add("Message privé", function () { openThread(m.de); });
  if (group && (mine || isAdmin)) add("Supprimer", function () { delMsgs([m.id], true); }, "red");
  if (group && !mine && real()) add("Signaler", function () { if (!confirm("Signaler ce message à l'admin ?")) return; sb.from("signalements").insert({ quoi: "salon", ref: String(m.id) }).then(function () { toast("Signalé, merci"); }); });
  if (!group && !mine && real()) add("Signaler", function () { if (!confirm("Signaler ce message à l'admin ?")) return; sb.from("signalements").insert({ quoi: "prive", ref: String(m.id) }).then(function () { toast("Signalé, merci"); }); });
  if (!mine && m.de && m.de !== uid && real()) add("Bloquer ce membre", function () { toggleBlock(m.de); }, "red");
  b.appendChild(M);
  /* le menu ne doit pas rester caché sous la barre de saisie (dernier message) */
  setTimeout(function () { try { var r = M.getBoundingClientRect(), bar = document.querySelector(group ? "#slBar" : "#pvBar") || $("nav"), lim = bar && !bar.hidden ? bar.getBoundingClientRect().top - 10 : innerHeight - 90; if (r.bottom > lim) { var sc = (function (t) { while (t && t !== document.body) { if (t.scrollHeight > t.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(t).overflowY)) return t; t = t.parentElement; } return null; })(b); var dlt = r.bottom - lim; if (sc) sc.scrollTop += dlt; else window.scrollBy(0, dlt); } } catch (e) {} }, 30);
}

/* photos du salon façon Instagram */
var HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.2 3.2 4.5 6.9 4.5c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3 3.7 0 6 3.7 4.5 7.2C19.5 16.4 12 21 12 21z"/></svg>';
/* réactions smileys : salon (table salon_likes) et privé (colonne reactions) */
var EMO = ["❤️", "👍", "😂", "😮", "⛵", "🙏"];
function likesOf(id) { return LK.filter(function (l) { return l.salon_id === id; }); }
function reactsOf(m, group) {
  if (group) return likesOf(m.id).map(function (l) { return { uid: l.uid, e: l.emoji || "❤️" }; });
  var R = m.reactions || {}, out = Object.keys(R).map(function (k) { return { uid: k, e: R[k] }; });
  (m.likes || []).forEach(function (k) { if (!R[k]) out.push({ uid: k, e: "❤️" }); });
  return out;
}
function myReact(m, group) { var r = reactsOf(m, group).filter(function (x) { return x.uid === uid; })[0]; return r ? r.e : ""; }
function react(m, group, e, force) {
  if (!me()) { toast("Créez votre profil pour réagir aux messages"); return; }
  var cur0 = myReact(m, group);
  if (force && cur0) return;
  if (group) {
    if (cur0 === e) { LK = LK.filter(function (l) { return !(l.salon_id === m.id && l.uid === uid); }); sb.from("salon_likes").delete().eq("salon_id", m.id).eq("uid", uid).then(function () {}); }
    else if (cur0) { LK.forEach(function (l) { if (l.salon_id === m.id && l.uid === uid) l.emoji = e; }); sb.from("salon_likes").update({ emoji: e }).eq("salon_id", m.id).eq("uid", uid).then(function (r) { if (r.error) { toast("Action impossible. Réessayez."); load("likes"); } }); }
    else { LK.push({ salon_id: m.id, uid: uid, emoji: e }); sb.from("salon_likes").insert({ salon_id: m.id, emoji: e }).then(function (r) { if (r.error) { toast("Action impossible. Réessayez."); load("likes"); } }); }
    renderPonton(); return;
  }
  var oldR = m.reactions, oldL = m.likes, R = Object.assign({}, m.reactions || {});
  (m.likes || []).forEach(function (k) { if (!R[k]) R[k] = "❤️"; });
  if (cur0 === e) delete R[uid]; else R[uid] = e;
  m.reactions = R; m.likes = (m.likes || []).filter(function (k) { return k !== uid; }).concat(R[uid] === "❤️" ? [uid] : []); renderPonton();
  sb.rpc("reagir_message", { mid: m.id, emo: e }).then(function (r) { if (r.error) { m.reactions = oldR; m.likes = oldL; renderPonton(); toast("Action impossible. Réessayez."); } else load("messages"); });
}
function toggleLike(m, force) { react(m, true, "❤️", force); }
function reactRow(m, group) {
  var L = reactsOf(m, group), photo = group && m.photo;
  if (!L.length && !photo) return null;
  var mine = myReact(m, group), r = el("div", "wa-like" + (photo ? "" : " sm"));
  if (photo) { var b = el("button", "wa-lk" + (mine === "❤️" ? " on" : "")); b.type = "button"; b.innerHTML = HEART; b.setAttribute("aria-label", mine === "❤️" ? "Je n'aime plus" : "J'aime"); b.onclick = function (e) { e.stopPropagation(); react(m, true, "❤️"); }; r.appendChild(b); }
  if (L.length) {
    var C = {}; L.forEach(function (x) { C[x.e] = (C[x.e] || 0) + 1; });
    var ch = el("button", "wa-rc"); ch.type = "button"; ch.setAttribute("aria-label", "Voir qui a réagi");
    EMO.forEach(function (e) { if (C[e]) { var s2 = el("span", e === mine ? "on" : 0, e + (C[e] > 1 ? " " + C[e] : "")); ch.appendChild(s2); } });
    ch.onclick = function (ev) { ev.stopPropagation(); whoReacted(L); }; r.appendChild(ch);
  }
  return r;
}
function whoReacted(L) {
  var md = modal("Réactions"), W = el("div", "wa-list");
  L.slice().sort(function (a, b) { return (b.uid === uid) - (a.uid === uid) || EMO.indexOf(a.e) - EMO.indexOf(b.e); }).forEach(function (x) {
    var it = el("div", "wa-it"); it.appendChild(avatar(x.uid)); var mid = el("span", "wa-im"); mid.appendChild(el("b", 0, x.uid === uid ? "Vous" : (P[x.uid] && P[x.uid].pseudo) || "Plaisancier")); it.appendChild(mid);
    var rt = el("span", "wa-ir"); rt.appendChild(el("span", "wa-re1", x.e)); it.appendChild(rt); W.appendChild(it);
  });
  md.bx.appendChild(W);
}
/* photos des messages privés : espace protégé « prives », liens temporaires (seuls les deux membres de la conversation y ont accès) */
var PVURL = {};
function pvPhotoBlock(m) {
  var w = el("div", "wa-ph"), im = el("img"); im.alt = "Photo"; im.loading = "lazy"; w.appendChild(im);
  var c = PVURL[m.photo];
  if (c && c.t > Date.now()) im.src = c.u;
  else sb.storage.from("prives").createSignedUrl(m.photo, 3600).then(function (r) { if (r.data && r.data.signedUrl) { PVURL[m.photo] = { u: r.data.signedUrl, t: Date.now() + 50 * 60000 }; im.src = r.data.signedUrl; } else w.appendChild(el("span", "mu", "Photo indisponible")); });
  w.onclick = function (e) { e.stopPropagation(); if (im.src) viewPhoto(im.src); };
  return w;
}
$("pvPhIn").onchange = function () {
  var f = this.files && this.files[0]; this.value = ""; if (!f || !openWith || !me()) return;
  var to = openWith, i = $("pvIn"), cap = i.value.trim().slice(0, 1000), path = uid + "/pv-" + Date.now() + ".jpg"; toast("Envoi de la photo…");
  shrink(f, 1400).then(function (blob) { return sb.storage.from("prives").upload(path, blob, { contentType: "image/jpeg" }); })
    .then(function (r) { if (r.error) throw r.error; return sb.from("messages").insert({ a: to, txt: cap, photo: path, reponse: replyTo.prive && replyTo.prive.de !== undefined ? replyTo.prive.id : null }); })
    .then(function (r) { if (r.error) throw r.error; brParti(i, uid, "p-" + to, i.value.trim() === cap ? i.value : cap); pvCompte(); setReply("prive", null); openWith = to; load("messages").then(function () { if (cur() === "ponton") { renderPonton(); slBottom(true); } }); })
    .catch(function () { toast("Photo non envoyée. Réessayez."); });
};
function photoBlock(m) {
  var w = el("div", "wa-ph"), im = el("img"); im.src = photoUrl(m.photo); im.alt = "Photo de " + ((P[m.de] && P[m.de].pseudo) || "un plaisancier"); im.loading = "lazy"; w.appendChild(im);
  var last = 0; w.onclick = function (e) { e.stopPropagation(); var n = Date.now();
    if (n - last < 320) { clearTimeout(w._t); var h = el("span", "wa-burst"); h.innerHTML = HEART; w.appendChild(h); setTimeout(function () { h.remove(); }, 700); toggleLike(m, true); }
    else w._t = setTimeout(function () { viewPhoto(im.src); }, 330);
    last = n; };
  return w;
}
/* ================= MESSAGES VOCAUX (25 déc. 2026) =================
   Salon et privé, 1 minute au maximum. Fichiers dans l'espace protégé « vocaux » (liens temporaires), effacés après 7 jours par le serveur.
   La base garde le texte « Message vocal » : les notifications et les anciennes versions de l'appli affichent ainsi quelque chose de juste. */
var VOCMAX = 60, VOCURL = {}, VOC = { p: "", a: null, d: 0, w: false }, VR = null;
var VOC_PLAY = "M7 4.5v15l12.5-7.5z", VOC_PAUSE = "M6.5 5h4v14h-4zM13.5 5h4v14h-4z";
function vocMs(s) { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
/* liens temporaires demandés d'avance, tous ensemble : la lecture démarre ainsi au premier toucher (obligatoire sur iPhone) */
function vocUrls(list) {
  if (!sb || !real()) return;
  var L = list.filter(function (m) { var c = m.audio && VOCURL[m.audio]; return m.audio && !(c && c.t > Date.now()); }).map(function (m) { return m.audio; }).slice(-60);
  if (!L.length) return;
  L.forEach(function (p) { VOCURL[p] = { u: "", t: Date.now() + 20000 }; });
  sb.storage.from("vocaux").createSignedUrls(L, 3600).then(function (r) { (r.data || []).forEach(function (x) { if (x.path) VOCURL[x.path] = { u: x.signedUrl || "", t: Date.now() + (x.signedUrl ? 50 : 1) * 60000 }; }); }, function () {});
}
function vocBars(t, o) { for (var i = 0; i < 40; i++) { var b = el("i"); b.style.height = (o ? 4 + Math.round((+o.charAt(Math.floor(i * o.length / 40)) || 0) * 2.3) : 4) + "px"; t.appendChild(b); } }
function vocRate() { var r = +ls("nc-voc-v"); return r === 1.5 || r === 2 ? r : 1; }
function vocBlock(m) {
  var w = el("div", "vo"), b = el("button", "vo-p"), r = el("div", "vo-m"), t = el("div", "vo-t"), f = el("div", "vo-f"), v = el("button", "vo-v"); b.type = v.type = "button";
  w.setAttribute("data-voc", m.audio); w.setAttribute("data-d", m.duree || 0);
  svgEl("path", { d: VOC_PLAY }, svgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, b));
  vocBars(t, m.onde); f.appendChild(el("small", 0, "")); f.appendChild(v); r.appendChild(t); r.appendChild(f); w.appendChild(b); w.appendChild(r);
  b.onclick = function (e) { e.stopPropagation(); vocPlay(m); };
  v.onclick = function (e) { e.stopPropagation(); var q = vocRate(); ls("nc-voc-v", String(q === 1 ? 1.5 : q === 1.5 ? 2 : 1)); if (VOC.a) VOC.a.defaultPlaybackRate = VOC.a.playbackRate = vocRate(); vocUi(); };
  t.onclick = function (e) { if (VOC.p !== m.audio || !VOC.a) return; e.stopPropagation(); var q = t.getBoundingClientRect(); try { VOC.a.currentTime = Math.max(0, Math.min(.98, (e.clientX - q.left) / q.width)) * (m.duree || 1); } catch (x) {} vocUi(); };
  vocDraw(w); return w;
}
function vocDraw(w) {
  var on = w.getAttribute("data-voc") === VOC.p, d = +w.getAttribute("data-d") || 0, c = on && VOC.a ? Math.min(VOC.a.currentTime || 0, d) : 0, jo = on && VOC.a && (VOC.w || !VOC.a.paused), v = w.querySelector(".vo-v"), n = d ? c / d * 40 : 0;
  w.querySelector("path").setAttribute("d", jo ? VOC_PAUSE : VOC_PLAY); w.querySelector(".vo-p").setAttribute("aria-label", jo ? (DE_ ? "Pause" : "Mettre en pause") : (DE_ ? "Sprachnachricht anhören" : "Écouter le message vocal"));
  Array.prototype.forEach.call(w.querySelectorAll(".vo-t i"), function (b, i) { b.className = i < n ? "on" : ""; });
  w.querySelector("small").textContent = c > 0 ? vocMs(c) + " / " + vocMs(d) : vocMs(d);
  v.hidden = !on; v.textContent = String(vocRate()).replace(".", ",") + "x"; v.setAttribute("aria-label", (DE_ ? "Tempo " : "Vitesse ") + v.textContent);
}
function vocUi() { Array.prototype.forEach.call(document.querySelectorAll("[data-voc]"), vocDraw); }
function vocStop() { var a = VOC.a; VOC.p = ""; VOC.w = false; if (a) { try { a.pause(); } catch (e) {} } vocUi(); }
function vocErr() { if (!VOC.p) return; delete VOCURL[VOC.p]; vocStop(); toast(DE_ ? "Wiedergabe nicht möglich. Versuchen Sie es noch einmal." : "Lecture impossible. Réessayez."); }
function vocPlay(m) {
  if (VR) return;
  if (!VOC.a) {
    VOC.a = new Audio(); VOC.a.preload = "auto";
    ["timeupdate", "pause", "playing"].forEach(function (ev) { VOC.a.addEventListener(ev, function () { if (ev === "playing") VOC.w = false; vocUi(); }); });
    VOC.a.addEventListener("ended", vocStop); VOC.a.addEventListener("error", vocErr);
  }
  if (VOC.p === m.audio && VOC.a.src) { if (VOC.a.paused) { var q = VOC.a.play(); if (q && q.catch) q.catch(function (e) { if (e && e.name !== "AbortError") vocErr(); }); } else VOC.a.pause(); return; }
  try { bulStop(); } catch (e) {}
  VOC.p = ""; try { VOC.a.pause(); } catch (e) {}
  VOC.p = m.audio; VOC.w = true; vocUi();
  function go(u) { if (VOC.p !== m.audio) return; VOC.a.src = u; VOC.a.defaultPlaybackRate = VOC.a.playbackRate = vocRate(); var p = VOC.a.play(); if (p && p.catch) p.catch(function (e) { if (VOC.p === m.audio && e && e.name !== "AbortError") vocErr(); }); }
  var c = VOCURL[m.audio]; if (c && c.u && c.t > Date.now()) { go(c.u); return; }
  sb.storage.from("vocaux").createSignedUrl(m.audio, 3600).then(function (r) { var u = r.data && r.data.signedUrl; if (!u) { if (VOC.p === m.audio) vocErr(); return; } VOCURL[m.audio] = { u: u, t: Date.now() + 50 * 60000 }; go(u); }, function () { if (VOC.p === m.audio) vocErr(); });
}
/* ---- enregistrement ---- */
function vocMime() {
  if (!window.MediaRecorder || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return null;
  var L = ["audio/mp4;codecs=mp4a.40.2", "audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];
  for (var i = 0; i < L.length; i++) try { if (MediaRecorder.isTypeSupported(L[i])) return L[i]; } catch (e) {}
  return null;
}
function vocIci(v) { return cur() === "ponton" && (v.g ? waTab === "salon" : waTab === "prive" && openWith === v.to); }
function vocMic(v) { if (v.src) { try { v.src.disconnect(); } catch (e) {} v.src = null; } v.an = null; if (v.st) { v.st.getTracks().forEach(function (t) { t.stop(); }); v.st = null; } }
function vocFin() { var v = VR; if (!v) return; VR = null; clearInterval(v.iv); v.non = true; try { if (v.r && v.r.state !== "inactive") v.r.stop(); } catch (e) {} vocMic(v); if (v.ui) v.ui.remove(); v.bar.classList.remove("rec", "hold"); }
function vocHalt() { var v = VR; if (!v || !v.r || v.r.state === "inactive") return; v.d = Math.max(1, Math.min(VOCMAX, Math.round((Date.now() - v.t0) / 1000))); clearInterval(v.iv); try { v.r.stop(); } catch (e) { vocFin(); } }
/* forme d'onde : 40 barres de 0 à 9, mesurées pendant l'enregistrement */
function vocOnde(v) {
  var L = v.lv, m = Math.max.apply(null, L.concat([.02])), o = "", n = Math.min(40, L.length); if (!n) return null;
  for (var i = 0; i < n; i++) o += Math.round(Math.sqrt(Math.max.apply(null, L.slice(Math.floor(i * L.length / n), Math.max(Math.floor(i * L.length / n) + 1, Math.floor((i + 1) * L.length / n)))) / m) * 9); return o;
}
/* mains libres : croix à gauche, envoi à droite (toucher simple, glissé vers le haut, ou doigt levé trop tôt) */
function vocLibre(v) { if (VR !== v || !v.hold) return; v.hold = false; v.bar.classList.remove("hold"); v.ui.style.removeProperty("--dx"); vocLbl(v); }
function vocLbl(v) { v.l.textContent = v.b ? (DE_ ? "Bereit zum Senden" : "Prêt à envoyer") : !v.t0 ? (DE_ ? "Mikrofon…" : "Micro…") : v.hold ? (DE_ ? "‹ Zum Abbrechen schieben" : "‹ Glissez pour annuler") : ""; v.s.classList.toggle("li", !!v.t0 && !v.hold && !v.b); }
function vocRec(g, hold) {
  if (VR || !me() || !sb) return null; var mt = vocMime(), to = g ? null : openWith; if (!mt || (!g && !to)) return null;
  vocStop(); try { bulStop(); } catch (e) {}
  var bar = $(g ? "slBar" : "pvBar"), v = VR = { g: g, to: to, bar: bar, mt: mt, c: [], lv: [], non: false, hold: !!hold };
  bar.classList.add("rec"); if (hold) bar.classList.add("hold");
  var ui = v.ui = el("div", "vo-rec"), x = el("button", "wa-cam vo-x", "✕"), s = v.s = el("div", "vo-r"), go = el("button", "wa-send"), lk = el("div", "vo-lk"); x.type = go.type = "button";
  x.setAttribute("aria-label", DE_ ? "Aufnahme verwerfen" : "Annuler l'enregistrement"); go.setAttribute("aria-label", DE_ ? "Sprachnachricht senden" : "Envoyer le message vocal"); go.disabled = true;
  svgEl("path", { d: "M4 12l16-8-6 16-2.5-6.5z" }, svgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, go));
  svgEl("path", { d: "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3M12 2" }, svgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, lk)); lk.appendChild(el("span", 0, DE_ ? "Hoch: freihändig" : "En haut : mains libres"));
  s.appendChild(el("i")); var n = el("b", 0, "0:00"), l = v.l = el("span", 0, ""), wv = el("div", "vo-lv"); for (var k = 0; k < 24; k++) wv.appendChild(el("u")); s.appendChild(n); s.appendChild(wv); s.appendChild(l); ui.appendChild(x); ui.appendChild(s); ui.appendChild(go); ui.appendChild(lk); bar.appendChild(ui); vocLbl(v);
  x.onclick = vocFin;
  v.envoi = function () { if (v.go) return; v.go = true; vocLibre(v); go.disabled = true; s.classList.remove("li"); l.textContent = DE_ ? "Wird gesendet…" : "Envoi…"; if (v.b) vocSend(v, go, l); else vocHalt(); }; go.onclick = function () { if (!v.lt || Date.now() - v.lt > 400) v.envoi(); };
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }).then(function (st) {
    if (VR !== v) { st.getTracks().forEach(function (t) { t.stop(); }); return; }
    v.st = st; var r = v.r = new MediaRecorder(st, { mimeType: mt, audioBitsPerSecond: 32000 });
    try { hornUnlock(); if (hornCtx) { v.an = hornCtx.createAnalyser(); v.an.fftSize = 1024; v.src = hornCtx.createMediaStreamSource(st); v.src.connect(v.an); v.bf = new Uint8Array(1024); } } catch (e) { v.an = null; }
    r.ondataavailable = function (e) { if (e.data && e.data.size) v.c.push(e.data); };
    r.onstop = function () { vocMic(v); if (v.non || VR !== v) return; clearInterval(v.iv); if (!v.d) v.d = Math.max(1, Math.min(VOCMAX, Math.round((Date.now() - v.t0) / 1000)));
      v.b = new Blob(v.c, { type: mt.split(";")[0] }); v.o = vocOnde(v); s.classList.add("fin"); n.textContent = vocMs(v.d); vocLibre(v);
      if (!v.b.size) { vocFin(); toast(DE_ ? "Nichts aufgenommen. Versuchen Sie es noch einmal." : "Rien n'a été enregistré. Réessayez."); return; }
      if (v.go) vocSend(v, go, l); else vocLbl(v); };
    r.start(1000); v.t0 = Date.now(); go.disabled = false; vocLbl(v); if (v.hold && navigator.vibrate) try { navigator.vibrate(15); } catch (e) {}
    v.iv = setInterval(function () {
      if (!vocIci(v)) { vocFin(); return; } var d = (Date.now() - v.t0) / 1000; n.textContent = vocMs(d);
      if (v.an) { v.an.getByteTimeDomainData(v.bf); var q = 0; for (var i = 0; i < v.bf.length; i++) { var y = (v.bf[i] - 128) / 128; q += y * y; } v.lv.push(Math.sqrt(q / v.bf.length)); var L = v.lv.slice(-24), U = wv.children; for (i = 0; i < 24; i++) U[i].style.height = Math.max(3, Math.min(22, Math.sqrt(L[L.length - 24 + i] || 0) * 45)) + "px"; }
      if (d >= VOCMAX) vocHalt();
    }, 100);
  }).catch(function (e) {
    if (VR !== v) return; vocFin(); var k = e && e.name;
    toast(k === "NotAllowedError" || k === "SecurityError" ? (DE_ ? "Mikrofon blockiert. Erlauben Sie es in den Einstellungen des Telefons für Nauticonnect." : "Micro bloqué. Autorisez-le pour Nauticonnect dans les réglages du téléphone.") : (DE_ ? "Mikrofon nicht verfügbar." : "Micro indisponible sur cet appareil."));
  });
  return v;
}
/* gestes façon messagerie : doigt appuyé = on parle, lâché = envoyé, à gauche = annulé, vers le haut = mains libres.
   Doigt levé avant 0,8 s d'enregistrement (toucher simple, demande du micro) : on passe en mains libres, rien ne part tout seul. */
function vocGeste(b, g) {
  var v = null, x0 = 0, y0 = 0, id = null;
  b.addEventListener("pointerdown", function (e) { if (e.button || VR) return; e.preventDefault(); v = vocRec(g, true); if (!v) return; x0 = e.clientX; y0 = e.clientY; id = e.pointerId; try { b.setPointerCapture(id); } catch (x) {} });
  b.addEventListener("pointermove", function (e) { if (!v || e.pointerId !== id || VR !== v || !v.hold) return; var dx = Math.min(0, e.clientX - x0), dy = e.clientY - y0; if (dx < -100) { vocFin(); v = null; toast(DE_ ? "Sprachnachricht verworfen" : "Message vocal annulé"); return; } if (dy < -65 && dy < dx) { vocLibre(v); return; } v.ui.style.setProperty("--dx", Math.round(dx) + "px"); });
  b.addEventListener("pointerup", function (e) { var q = v; if (e.pointerId !== id) return; v = null; if (q) q.lt = Date.now(); if (!q || VR !== q || !q.hold) return; if (q.t0 && Date.now() - q.t0 >= 800) q.envoi(); else vocLibre(q); });
  b.addEventListener("pointercancel", function () { var q = v; v = null; if (q) vocLibre(q); });
  b.addEventListener("touchend", function (e) { if (e.cancelable) e.preventDefault(); }); /* le doigt levé ne doit pas toucher le bouton d'envoi apparu à la même place */
  b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  b.addEventListener("click", function (e) { if (!e.detail && !VR) vocRec(g, false); }); /* clavier et lecteur d'écran */
}
function vocSend(v, go, l) {
  var ty = v.b.type, ext = ty === "audio/mp4" ? "m4a" : ty === "audio/ogg" ? "ogg" : "webm", path = uid + "/" + (v.g ? "salon-" : "pv-") + Date.now() + "." + ext, up = false, re = v.g ? replyTo.salon : replyTo.prive;
  sb.storage.from("vocaux").upload(path, v.b, { contentType: ty }).then(function (r) {
    if (r.error) throw r.error; up = true; var o = { txt: "Message vocal", audio: path, duree: v.d, onde: v.o || null, reponse: re && re.de !== undefined ? re.id : null };
    if (v.g) { o.cites = re && re.de !== uid ? [re.de] : []; o.tous = false; o.lac = LAC_ID; } else o.a = v.to;
    return sb.from(v.g ? "salon" : "messages").insert(o);
  }).then(function (r) {
    if (r.error) throw r.error; if (VR === v) vocFin(); setReply(v.g ? "salon" : "prive", null, true); vue("vocal");
    if (!v.g) markThread(v.to); load(v.g ? "salon" : "messages").then(function () { if (vocIci(v)) { if (!v.g) renderPonton(); slBottom(true); } });
  }).catch(function (e) {
    if (up) sb.storage.from("vocaux").remove([path]).then(function () {}, function () {});
    if (VR === v) { v.go = false; go.disabled = false; l.textContent = DE_ ? "Nicht gesendet" : "Non envoyé, réessayez"; }
    toast(/rapide/.test((e && e.message) || "") ? "Doucement, un message toutes les 3 secondes." : "Message non envoyé.");
  });
}
(function () {
  if (!vocMime()) return; /* téléphone trop ancien : la barre reste comme avant */
  document.documentElement.classList.add("voc");
  [["slMic", true], ["pvMic", false]].forEach(function (x) { var b = $(x[0]); b.hidden = false; vocGeste(b, x[1]); });
  /* appel, écran éteint ou autre appli : l'enregistrement s'arrête, rien ne continue en cachette ; on peut encore l'envoyer */
  document.addEventListener("visibilitychange", function () { if (document.hidden) { vocHalt(); if (VR && !VR.r) vocFin(); } });
  window.addEventListener("hashchange", function () { if (VR && !vocIci(VR)) vocFin(); if (cur() !== "ponton") vocStop(); });
  document.addEventListener("click", function () { setTimeout(function () { if (VR && !vocIci(VR)) vocFin(); }, 0); });
})();
function viewPhoto(src) {
  var o = el("div", "wa-view"), im = el("img"), x = el("button", "wa-vx", "✕"); x.type = "button"; x.setAttribute("aria-label", "Fermer la photo");
  im.src = src; o.appendChild(im); o.appendChild(x); document.body.appendChild(o);
  /* le bouton « retour » du téléphone ferme aussi la photo */
  var pushed = false; try { history.pushState({ ncView: 1 }, ""); pushed = true; } catch (e) {}
  function gone() { window.removeEventListener("popstate", gone); o.remove(); }
  window.addEventListener("popstate", gone);
  o.onclick = function () { if (pushed && history.state && history.state.ncView) history.back(); else gone(); };
}
$("slPhIn").onchange = function () {
  var f = this.files && this.files[0]; this.value = ""; if (!f || !me()) return;
  var i = $("slIn"), cap = i.value.trim().slice(0, slMax()), path = uid + "/salon-" + Date.now() + ".jpg"; toast("Envoi de la photo…");
  shrink(f, 1400).then(function (blob) { return sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" }); })
    .then(function (r) { if (r.error) throw r.error; return sb.from("salon").insert({ lac: LAC_ID, txt: cap, photo: path, cites: citesOf(cap), tous: isTous(cap), reponse: replyTo.salon ? replyTo.salon.id : null }); })
    .then(function (r) { if (r.error) throw r.error; i.value = ""; brNote(i); slTags = {}; load("salon").then(function () { slBottom(true); }); })
    .catch(function (e) { toast(/rapide/.test((e && e.message) || "") ? "Doucement, une publication toutes les 3 secondes." : "Envoi impossible. Réessayez."); });
};

/* @mentions dans le salon */
var slTags = {};
function tagUser(id) {
  if (!me()) return; var i = $("slIn"), ps = P[id].pseudo; slTags[ps] = id;
  var v = i.value.replace(/@([^\s@]*)$/, ""); i.value = (v && !/\s$/.test(v) ? v + " " : v) + "@" + ps + " "; $("slSug").hidden = true; i.focus();
}
function citesOf(v) { var out = []; if (replyTo.salon && replyTo.salon.de !== uid) out.push(replyTo.salon.de); Object.keys(slTags).forEach(function (ps) { if (v.indexOf("@" + ps) >= 0 && out.indexOf(slTags[ps]) < 0 && slTags[ps] !== uid) out.push(slTags[ps]); }); return out.slice(0, 5); }
/* @tous : l'admin prévient tous les membres (vérifié aussi côté serveur) */
function isTous(v) { return !!isAdmin && /(^|\s)@tous(?![\wÀ-ÿ])/i.test(v || ""); }
function mentionText(m) {
  var sp = el("span", "wa-tx"), names = m.tous ? ["tous"] : (m.cites || []).map(function (id) { return P[id] && P[id].pseudo; }).filter(Boolean);
  if (!names.length) { sp.textContent = m.txt; return sp; }
  names.sort(function (a, b) { return b.length - a.length; });
  var re = new RegExp("(" + names.map(function (n) { return "@" + n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")", m.tous ? "gi" : "g");
  m.txt.split(re).forEach(function (part, k) { if (k % 2) { var t = el("b", "wa-at", part); sp.appendChild(t); } else if (part) sp.appendChild(document.createTextNode(part)); });
  return sp;
}
$("slIn").oninput = function () {
  var S = $("slSug"), mt = this.value.match(/@([^\s@]*)$/); S.textContent = "";
  if (!mt) { S.hidden = true; return; }
  var q = norm(mt[1]), ids = Object.keys(P).filter(function (id) { return id !== uid && P[id].pseudo && norm(P[id].pseudo).indexOf(q) === 0; }).slice(0, 6);
  if (!ids.length && q) ids = Object.keys(P).filter(function (id) { return id !== uid && P[id].pseudo && norm(P[id].pseudo).indexOf(q) >= 0; }).slice(0, 6);
  if (isAdmin && "tous".indexOf(q) === 0) { var bt = el("button", "wa-sg"); bt.type = "button"; var tt = el("span"); tt.appendChild(el("b", 0, "@tous")); tt.appendChild(el("small", 0, "Prévenir tous les membres")); bt.appendChild(tt); bt.onclick = function () { var i = $("slIn"), v = i.value.replace(/@([^\s@]*)$/, ""); i.value = (v && !/\s$/.test(v) ? v + " " : v) + "@tous "; S.hidden = true; i.focus(); }; S.appendChild(bt); }
  ids.forEach(function (id) { var b = el("button", "wa-sg"); b.type = "button"; b.appendChild(avatar(id)); var t = el("span"); t.appendChild(el("b", 0, P[id].pseudo)); if (subOf(P[id])) t.appendChild(el("small", 0, subOf(P[id]))); b.appendChild(t); b.onclick = function () { tagUser(id); }; S.appendChild(b); });
  S.hidden = !S.firstChild;
};

/* rejoindre : compte puis juste un pseudo */
function drawJoin() {
  var J = $("waJoin"); J.textContent = ""; J.classList.remove("lock");
  if (!real()) {
    J.classList.add("lock");
    J.appendChild(el("b", "lk-t", "Le Ponton est réservé aux membres"));
    var st = el("div", "lk-st"); J.appendChild(st);
    var nm = nbMb();
    function lkStat(n, t) { var d = el("div"); d.appendChild(el("b", 0, String(n))); d.appendChild(el("span", 0, t)); st.appendChild(d); }
    if (nm) lkStat(nm, "membre" + (nm > 1 ? "s" : ""));
    if (PST) { if (PST.msg7) lkStat(PST.msg7, "message" + (PST.msg7 > 1 ? "s" : "") + " cette semaine"); } else setTimeout(loadPst, 0);
    if (openNow().length) lkStat(openNow().length, "sur l'eau");
    st.hidden = !st.firstChild;
    var ul = el("ul", "lk-ul");
    ["Discutez avec les plaisanciers du Léman", "Écrivez en privé et ajoutez des amis", "Voyez qui est sur l'eau près de vous", "Donnez-vous rendez-vous au port ou au large"].forEach(function (t) { ul.appendChild(el("li", 0, t)); });
    J.appendChild(ul);
    J.appendChild(el("div", "mu", "Un compte gratuit avec votre e-mail, puis juste un prénom. Une minute en tout."));
    var a = el("a", "btn", "Créer mon compte"); a.href = "#compte"; a.onclick = function () { try { sessionStorage.setItem("nc-ret", "ponton"); sessionStorage.setItem("nc-why", ""); } catch (e) {} }; J.appendChild(a);
    var l = el("a", "linkb", "J'ai déjà un compte"); l.href = "#compte"; l.onclick = a.onclick; J.appendChild(l);
    return;
  }
  J.appendChild(el("b", 0, "Comment vous appelle-t-on sur le Ponton ?"));
  J.appendChild(el("div", "mu", "Votre prénom ou un pseudo. Le reste de votre fiche (bateau, port) peut attendre."));
  var f = el("form", "wa-jf"), i = el("input", "f"); i.maxLength = 24; i.placeholder = "ex. Julien"; i.setAttribute("aria-label", "Prénom ou pseudo");
  var b = el("button", "btn", "Entrer"); f.appendChild(i); f.appendChild(b); J.appendChild(f);
  var m = el("div", "err"); J.appendChild(m);
  f.onsubmit = function (e) {
    e.preventDefault(); var ps = i.value.trim().slice(0, 24); if (ps.length < 2) { m.textContent = "Au moins 2 lettres."; return; }
    b.disabled = true; var d = { id: uid, pseudo: ps, maj: nowIso() };
    sb.from("profils").upsert(d).then(function (r) { b.disabled = false; if (r.error) { m.textContent = /réservé à l'appli/.test(r.error.message) ? "Ce nom est réservé à l'appli. Choisissez un autre prénom ou pseudo." : "Enregistrement impossible, réessayez."; return; } noteOrigine(); P[uid] = Object.assign({}, P[uid], d); toast("Bienvenue à bord, " + ps + " !"); renderAll(); slBottom(true); setTimeout(nfEtape, 1500); });
  };
}
/* repère d'effacement : jamais avant le dernier message (l'horloge du téléphone peut retarder sur celle du serveur) */
function clrStamp(o) { var mx = Date.now(); M.forEach(function (m) { if ((m.de === o && m.a === uid) || (m.a === o && m.de === uid)) mx = Math.max(mx, ts(m.t) + 1); }); return mx; }
function renderThreads() {
  var W = $("rnThreads"); W.textContent = ""; var T = threads();
  var nb0 = el("button", "btn sm wa-newmsg", "+ Nouveau message"); nb0.type = "button"; nb0.style.margin = "4px 0 10px"; nb0.onclick = newMsgPicker; W.appendChild(nb0);
  var keys = Object.keys(T).sort(function (a, b) { var ua = unreadOf(a, T[a]) ? 1 : 0, ub = unreadOf(b, T[b]) ? 1 : 0; return ub - ua || ts(T[b][T[b].length - 1].t) - ts(T[a][T[a].length - 1].t); });
  /* discussions effacées de la liste par erreur : on peut les faire revenir (déc. 2026) */
  var HID = {}; M.forEach(function (m) { var o = m.de === uid ? m.a : m.a === uid ? m.de : null; if (o && !isBl(o) && !T[o] && +ls("nc-clr-" + o)) HID[o] = 1; });
  var hidK = Object.keys(HID);
  function hidLink() {
    if (!hidK.length) return;
    var hl = el("button", "linkb wa-hid", "Discussions effacées (" + hidK.length + ") · Réafficher"); hl.type = "button";
    hl.onclick = function () { Object.keys(HID).concat(Object.keys(T)).forEach(function (o) { try { localStorage.removeItem("nc-clr-" + o); } catch (e) {} }); toast("Discussions réaffichées"); renderThreads(); };
    W.appendChild(hl);
  }
  if (!keys.length) { W.appendChild(el("p", "mu wa-empty vide", "Pas encore de discussion privée. Touche « Nouveau message » pour écrire à un membre.")); hidLink(); return; }
  keys.forEach(function (k) {
    var L = T[k], last = L[L.length - 1], n = unreadOf(k, L), it = el("button", "wa-it" + (n ? " unr" : ""));
    it.appendChild(avatar(k));
    var mid = el("span", "wa-im"), nb = el("b", 0, nameOf(k)); if (n) nb.appendChild(el("span", "wa-new", n > 1 ? n + " nouveaux" : "Nouveau")); mid.appendChild(nb); mid.appendChild(el("span", "wa-pv", (last.de === uid ? "Vous : " : "") + (last.txt || (last.photo ? "Photo" : "")))); it.appendChild(mid);
    var rt = el("span", "wa-ir"); rt.appendChild(el("small", 0, listTime(last.t))); if (n) rt.appendChild(el("span", "wa-n", String(n))); it.appendChild(rt);
    it.onclick = function () { if (it.dataset.sw) return; openThread(k); };
    var sw = el("div", "wa-sw"), del = el("button", "wa-swdel", "Effacer"); del.type = "button";
    del.onclick = function () { var old = ls("nc-clr-" + k); ls("nc-clr-" + k, String(clrStamp(k))); sw.classList.add("gone"); undoToast("Discussion effacée", function () { if (old) ls("nc-clr-" + k, old); else try { localStorage.removeItem("nc-clr-" + k); } catch (e) {} renderThreads(); }); setTimeout(renderThreads, 220); };
    sw.appendChild(del); sw.appendChild(it); swipeRow(sw, it); W.appendChild(sw);
  });
  hidLink();
}
/* glisser une ligne vers la gauche pour faire apparaître « Effacer » (comme une boîte mail) ; appui long = pareil */
var SWOPEN = null;
function swipeRow(row, it) {
  var x0 = 0, y0 = 0, dx = 0, drag = false, lp = null, lng = false, W = 96;
  function set(v, anim) { it.style.transition = anim ? "transform .2s" : "none"; it.style.transform = v ? "translateX(" + v + "px)" : ""; if (v) row.classList.add("sw-on"); else setTimeout(function () { if (!it.style.transform) row.classList.remove("sw-on"); }, anim ? 220 : 0); }
  function open() { if (SWOPEN && SWOPEN !== close) SWOPEN(); set(-W, true); it.dataset.sw = "1"; SWOPEN = close; }
  function close() { set(0, true); setTimeout(function () { delete it.dataset.sw; }, 50); if (SWOPEN === close) SWOPEN = null; }
  it.addEventListener("touchstart", function (e) { var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY; dx = 0; drag = false; lng = false; clearTimeout(lp); if (!it.dataset.sw) lp = setTimeout(function () { lng = true; if (navigator.vibrate) navigator.vibrate(30); open(); }, 480); }, { passive: true });
  it.addEventListener("touchcancel", function () { clearTimeout(lp); });
  it.addEventListener("touchmove", function (e) { var t = e.touches[0], mx = t.clientX - x0, my = t.clientY - y0; if (!drag && Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my)) { drag = true; clearTimeout(lp); } if (Math.abs(my) > 10 && !drag) clearTimeout(lp); if (!drag) return; var base = it.dataset.sw ? -W : 0; dx = Math.max(-W - 30, Math.min(0, base + mx)); set(dx, false); }, { passive: true });
  it.addEventListener("touchend", function () { clearTimeout(lp); if (!drag) return; if (dx < -W / 2) open(); else close(); });
  it.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  it.addEventListener("click", function (e) { if (lng) { lng = false; e.stopImmediatePropagation(); e.preventDefault(); return; } if (it.dataset.sw) { e.stopImmediatePropagation(); close(); } }, true);
}
document.addEventListener("touchstart", function (e) { if (SWOPEN && !e.target.closest(".wa-sw")) SWOPEN(); }, { passive: true });
/* choisir un membre pour lancer une discussion privée */
function newMsgPicker() {
  var md = modal("Nouveau message"), bx = md.bx;
  var q = el("input", "f"); q.type = "search"; q.placeholder = "Prénom, bateau ou port"; q.setAttribute("aria-label", "Chercher un membre"); q.style.cssText = "width:100%;margin:6px 0 10px"; bx.appendChild(q);
  var L = el("div", "wa-list"); L.style.cssText = "max-height:60vh;overflow-y:auto"; bx.appendChild(L);
  var ids = Object.keys(P).filter(function (id) { return id !== uid && P[id] && P[id].pseudo && !isBl(id); });
  ids.sort(function (a, b) { var fa = rel(a) === "ami" ? 1 : 0, fb = rel(b) === "ami" ? 1 : 0; return fb - fa || norm(P[a].pseudo).localeCompare(norm(P[b].pseudo)); });
  function draw() {
    L.textContent = ""; var w = norm(q.value.trim()).split(/\s+/).filter(Boolean);
    var res = ids.filter(function (id) { var p = P[id], h = norm([p.pseudo, p.bateau, actsOf(p).join(" "), p.port].join(" ")); return w.every(function (x) { return h.indexOf(x) >= 0; }); });
    var iv = w.length && !res.length ? invVide(q.value) : null; if (iv) { L.appendChild(iv); return; }
    if (!res.length) { L.appendChild(el("p", "mu", w.length ? "Aucun membre trouvé." : "Pas encore d'autres membres.")); return; }
    res.slice(0, 80).forEach(function (id) {
      var p = P[id], it = el("button", "wa-it"); it.type = "button"; it.appendChild(avatar(id));
      var mid = el("span", "wa-im"); mid.appendChild(el("b", 0, p.pseudo + (p.bateau ? " · " + p.bateau : ""))); mid.appendChild(el("span", "wa-pv", [rel(id) === "ami" ? "Ami" : "", p.port].filter(Boolean).join(" · ") || "Membre Nauticonnect")); it.appendChild(mid);
      it.onclick = function () { md.close(); openThread(id); }; L.appendChild(it);
    });
  }
  q.oninput = draw; draw(); setTimeout(function () { try { q.focus(); } catch (e) {} }, 50);
}
var marking = {};
function renderConv() {
  var k = openWith, L = threads()[k] || [];
  var W = $("pvWho"); W.textContent = ""; W.appendChild(avatar(k)); var t = el("span", "wa-ti"); t.appendChild(el("b", 0, (P[k] && P[k].pseudo) || "Plaisancier")); var pr = P[k] || {}; t.appendChild(el("span", 0, [pr.bateau || (NOBOAT(pr.type) ? subOf({ type: pr.type }) : ""), pr.port].filter(Boolean).join(" · ") || "Membre Nauticonnect")); W.appendChild(t);
  if (rel(k) === "ami") t.firstChild.appendChild(el("span", "wa-amitag", "Ami"));
  $("pvBar").hidden = isBl(k);
  if (isBl(k)) { $("pvMsgs").textContent = ""; $("pvMsgs").appendChild(el("div", "wa-empty", "Vous avez bloqué ce membre. Touchez ⋮ en haut à droite, puis « Débloquer ce membre » pour lui écrire à nouveau.")); $("pvPre").hidden = true; return; }
  drawBubbles($("pvMsgs"), L, false); markThread(k);
  if (L.some(function (m) { return m.de === k && !m.lu; }) && !document.hidden && !marking[k]) { marking[k] = 1; sb.rpc("marquer_lus", { autre: k }).then(function () { marking[k] = 0; L.forEach(function (m) { if (m.de === k) m.lu = m.lu || nowIso(); }); }); }
  var Pp = $("pvPre"); Pp.textContent = ""; Pp.hidden = L.length > 0; PRESETS.forEach(function (x) { var b = el("button", "wa-chip", x); b.onclick = function () { sendMsg(k, x); }; Pp.appendChild(b); });
}
/* ---- onglet Amis ---- */
function goTab(t) { if (t === "salon") chToSalon(); else chPushTab(t); selEnd(); waTab = t; vue("ponton:" + t); ls("nc-watab", t); openWith = null; ls("nc-open", ""); renderPonton(); window.scrollTo(0, 0); }
function pendingOut() { return FS.filter(function (f) { return f.statut === "attente" && f.de === uid; }).map(function (f) { return f.a; }); }
function friendRow(id) {
  var pr = P[id] || {}, it = el("button", "wa-it"), T = threads()[id] || [], last = T[T.length - 1], p = rPos();
  it.appendChild(avatar(id));
  var mid = el("span", "wa-im"); mid.appendChild(el("b", 0, pr.pseudo + (pr.bateau ? " · " + pr.bateau : "")));
  var x = FR.filter(function (f) { return f.auteur === id; })[0];
  var info = x ? (p ? km(p.lat, p.lon, x.lat, x.lon).toFixed(1) + " km · " : "") + "position partagée " + ago(x.maj)
    : last ? (last.de === uid ? "Vous : " : "") + (last.txt || (last.photo ? "Photo" : ""))
    : [actTxt(pr), pr.port].filter(Boolean).join(" · ") || "Membre Nauticonnect";
  mid.appendChild(el("span", x ? "wa-pv am-pos" : "wa-pv", info)); it.appendChild(mid);
  var rt = el("span", "wa-ir");
  if (onWater(id) || x) rt.appendChild(el("span", "wa-tag on", "Sur l'eau"));
  else if (last) rt.appendChild(el("small", 0, listTime(last.t)));
  var n = unreadOf(id, T); if (n) rt.appendChild(el("span", "wa-n", String(n)));
  it.appendChild(rt); it.onclick = function () { openThread(id); }; return it;
}
function renderAmis() {
  var ids = friendIds().filter(function (id) { return P[id]; });
  var live = function (id) { return onWater(id) || FR.some(function (f) { return f.auteur === id; }); };
  var lastT = function (id) { var T = threads()[id] || []; return T.length ? ts(T[T.length - 1].t) : 0; };
  ids.sort(function (a, b) { return lastT(b) - lastT(a) || norm(P[a].pseudo).localeCompare(norm(P[b].pseudo)); });
  var on = ids.filter(live), off = ids.filter(function (id) { return !live(id); });
  $("amSum").textContent = ids.length ? ids.length + (ids.length > 1 ? " amis" : " ami") + (on.length ? " · " + on.length + " sur l'eau" : "") : "";
  var R = $("amReq"); R.textContent = ""; pendingIn().forEach(function (id) { if (P[id]) R.appendChild(memberCard(id, el("div", "okm", "veut devenir votre ami"))); });
  $("amReqH").hidden = !R.firstChild;
  var O = $("amOn"); O.textContent = ""; on.forEach(function (id) { O.appendChild(friendRow(id)); }); $("amOnH").hidden = !on.length;
  var L = $("amList"); L.textContent = ""; off.forEach(function (id) { L.appendChild(friendRow(id)); });
  $("amAllH").textContent = (on.length ? "Mes autres amis" : "Mes amis") + (off.length ? " (" + off.length + ")" : ""); $("amAllH").hidden = !!on.length && !off.length; foldUI();
  if (!ids.length) L.appendChild(el("p", "mu vide", "Pas encore d'amis à bord ? Cherche un plaisancier dans la barre en haut (prénom, bateau ou port), puis touche « Ajouter en ami »."));
  var S = $("amSent"); S.textContent = "";
  pendingOut().forEach(function (id) { if (!P[id]) return; var r = el("div", "wa-it"); r.appendChild(avatar(id)); var m = el("span", "wa-im"); m.appendChild(el("b", 0, P[id].pseudo)); m.appendChild(el("span", "wa-pv", "En attente de réponse")); r.appendChild(m);
    var c = el("button", "btn g sm", "Annuler"); c.onclick = function () { c.disabled = true; befriend(id); }; r.appendChild(c); S.appendChild(r); });
  $("amSentH").hidden = !S.firstChild; $("amSentH").textContent = "Mes demandes en attente (" + S.children.length + ")"; foldUI();
}
var PST = null, pstBusy = false;
function loadPst() { if (!sb || pstBusy) return; pstBusy = true; sb.rpc("ponton_stats").then(function (r) { if (r.data) { PST = r.data; if (cur() === "ponton") renderPonton(); } }); }
function renderPonton() {
  if (cur() === "ponton" && sb && real() && !document.hidden && Date.now() - frLu > 25000) loadFriends();
  var ok = !!me(), mem = real();
  /* chat réservé aux membres : les visiteurs ne voient que l'invitation */
  document.querySelector(".wa-tabs").hidden = !mem;
  if (!mem) { ["paneSalon", "panePrive", "paneAmis", "paneEau", "waNotif"].forEach(function (k) { $(k).hidden = true; }); $("waJoin").hidden = false; drawJoin(); return; }
  Array.prototype.forEach.call(document.querySelectorAll(".wa-tabs button"), function (b) { b.classList.toggle("on", b.dataset.t === waTab); });
  $("paneSalon").hidden = waTab !== "salon"; $("panePrive").hidden = waTab !== "prive"; $("paneAmis").hidden = waTab !== "amis" || !ok; $("paneEau").hidden = waTab !== "eau";
  presSub(); presJoin(); if (Date.now() - ACTIFT > 5 * 6e4) actifsLoad();
  $("waJoin").hidden = ok; if (!ok) drawJoin();
  $("waNotif").hidden = !(ok && pushOk && !cptRelai() && !(mySub && myAbo) && Notification.permission !== "denied");
  /* salon : membres uniquement */
  drawBubbles($("slMsgs"), SL.filter(function (m) { return !isBl(m.de); }), true); $("slBar").hidden = !ok; $("slIn").maxLength = slMax(); if (ok) brMontre($("slIn"), "s-" + LAC_ID);
  if (ok) pavBanners($("slMsgs"));
  if (waTab === "salon") { if (SL.length) ls(slVuK(LAC_ID), String(ts(SL[SL.length - 1].t))); slBottom(false); salAutre(); }
  var su = slUnread(); $("unreadSl").hidden = !su || waTab === "salon"; $("unreadSl").textContent = su;
  /* nombre de plaisanciers sur l'eau en ce moment (moi non compris), sur l'onglet « Sur l'eau » (déc. 2026) */
  try { var ew = {}; openOthers().forEach(function (x) { ew[x.id] = 1; }); (FR || []).forEach(function (x) { if (x.auteur && x.auteur !== uid) ew[x.auteur] = 1; }); var ne = Object.keys(ew).length; if ($("unreadEau")) { $("unreadEau").hidden = !ne; $("unreadEau").textContent = ne; } } catch (e) {}
  /* privé */
  var conv = waTab === "prive" && ok && openWith && openWith !== uid;
  $("pvList").hidden = conv || !ok; $("pvConv").hidden = !conv;
  if (ok) { if (conv) { brMontre($("pvIn"), "p-" + openWith); pvCompte(); renderConv(); slBottom(false); } else renderThreads(); }
  var u = unread(); $("unreadRn").hidden = !u || (waTab === "prive" && !conv); $("unreadRn").textContent = u;
  var ua = ok ? pendingIn().filter(function (id) { return P[id]; }).length : 0; $("unreadAm").hidden = !ua; $("unreadAm").textContent = ua;
  if (waTab === "amis" && ok) { renderAmis(); renderMembers(); }
  /* sur l'eau */
  if (waTab === "eau") {
    if (!ok) { $("paneEau").hidden = true; return; }
    stat(); frPick(); drawRnMap();
    var D = $("rnDet"); D.textContent = ""; /* plus de carte en double en haut : le membre touché sur la carte s'ouvre dans une bulle (déc. 2026) */
    var Fr = $("rnFriends"); Fr.textContent = ""; var p = rPos();
    /* seulement les amis qui partagent leur position en ce moment (la liste complète est dans l'onglet Amis) */
    friendIds().filter(function (id) { return P[id] && FR.some(function (f) { return f.auteur === id; }); }).forEach(function (id) {
      var x = FR.filter(function (f) { return f.auteur === id; })[0], ex = null;
      if (x) { ex = el("div"); ex.appendChild(el("div", "okm", (p ? km(p.lat, p.lon, x.lat, x.lon).toFixed(1) + " km · " : "") + "position partagée " + ago(x.maj)));
        var a = el("a", "btn g sm", "Itinéraire"); a.href = "https://www.google.com/maps/dir/?api=1&destination=" + x.lat + "," + x.lon; a.target = "_blank"; a.rel = "noopener"; ex.appendChild(a); }
      Fr.appendChild(memberCard(id, ex)); });
    if ($("rnFrH")) $("rnFrH").hidden = !Fr.firstChild;
    var Lo = $("rnOpenList"); Lo.textContent = ""; if ($("rnOpenH")) $("rnOpenH").hidden = !openOthers().length; /* vide : le marin parle seul, sans titre */ openOthers().sort(function (a, b) { return ts(b.maj) - ts(a.maj); }).forEach(function (x) { Lo.appendChild(personCard(x.id, x)); });
    if (!Lo.firstChild && !Fr.firstChild) Lo.appendChild(el("p", "mu vide", $("rnOpen").checked || $("rnFr").checked ? "Tu es sur la carte ! Personne d'autre sur l'eau pour l'instant." : "Personne sur l'eau en ce moment. Montre-toi avec le gros bouton jaune !"));
  }
}

/* ================= BOÎTE À IDÉES ================= */
var avType = "fix", avFilt = "tout", avBusy = false;
var AVT = { like: "J'aime", fix: "À améliorer", idea: "Idée" }, STL = { prevu: "Prévu", encours: "En cours", fait: "Fait ✓", non: "Pas retenu" };
var MODS = ["Général", "Le Ponton (chat)", "Panne / SOS", "Météo", "Webcams", "Ports", "Escales gourmandes", "À vendre · Troc", "Location", "Vitesse", "Nœuds", "Épaves"];
MODS.forEach(function (m) { $("avMod").appendChild(el("option", 0, m)); });
Object.keys(AVT).forEach(function (k) { var b = el("button", 0, AVT[k]); b.dataset.k = k; b.onclick = function () { avType = k; drawAvChips(); }; $("avType").appendChild(b); });
[["tout", "Tout"], ["like", "J'aime"], ["fix", "À améliorer"], ["idea", "Idées"]].forEach(function (f) { var b = el("button", 0, f[1]); b.dataset.k = f[0]; b.onclick = function () { avFilt = f[0]; renderAvis(); }; $("avFilt").appendChild(b); });
function drawAvChips() {
  Array.prototype.forEach.call($("avType").children, function (b) { b.classList.toggle("on", b.dataset.k === avType); });
  $("avTxt").placeholder = avType === "like" ? "Ex. : la carte des webcams est top, je la regarde avant chaque sortie." : avType === "idea" ? "Ex. : ajouter les horaires des bateaux CGN." : "Ex. : la carte est difficile à lire sur mon téléphone.";
}
drawAvChips();
$("avSend").onclick = function () {
  var m = $("avMsg"); m.className = "err"; m.textContent = ""; if (!memberOk(m, "Pour publier un avis, créez votre compte gratuit.")) return;
  var t = $("avTxt").value.trim(); if (t.length < 5) { m.textContent = "Écrivez au moins quelques mots."; return; } if (avBusy) return;
  avBusy = true; $("avSend").disabled = true;
  sb.from("avis").insert({ ty: avType, module: $("avMod").value, txt: t.slice(0, 300) }).then(function (r) {
    if (r.error) m.textContent = "Envoi impossible. Réessayez."; else { $("avTxt").value = ""; m.className = "okm"; m.textContent = "Merci ! Votre avis est publié."; load("avis"); }
  }).then(function () { avBusy = false; $("avSend").disabled = false; });
};
function renderAvis() {
  Array.prototype.forEach.call($("avFilt").children, function (b) { b.classList.toggle("on", b.dataset.k === avFilt); });
  var c = {}, mine = {}; VO.forEach(function (v) { c[v.avis_id] = (c[v.avis_id] || 0) + 1; if (v.auteur === uid) mine[v.avis_id] = 1; });
  var L = $("avList"); L.textContent = "";
  var items = AV.filter(function (x) { return avFilt === "tout" || x.ty === avFilt; }).sort(function (a, b) { return (c[b.id] || 0) - (c[a.id] || 0) || ts(b.t) - ts(a.t); });
  if (!items.length) { L.appendChild(el("p", "mu vide", AV.length ? "Rien dans cette catégorie pour l'instant." : "Aucun avis pour l'instant. Le premier avis est le plus utile !")); return; }
  items.forEach(function (x) {
    var d = el("div", "avi"), on = !!mine[x.id], vb = el("button", "vote" + (on ? " on" : ""), String(c[x.id] || 0)); vb.appendChild(el("small", 0, on ? "voté" : "+1")); vb.setAttribute("aria-label", "Voter pour cet avis");
    vb.onclick = function () { if (!memberOk(null, "Pour voter, créez votre compte gratuit.")) return; vb.disabled = true; (on ? sb.from("votes").delete().eq("avis_id", x.id).eq("auteur", uid) : sb.from("votes").insert({ avis_id: x.id })).then(function () { load("votes"); }); };
    d.appendChild(vb);
    var bd = el("div", "body"), h = el("div"); h.appendChild(el("span", "pl " + x.ty, AVT[x.ty])); if (x.statut) h.appendChild(el("span", "pl st", STL[x.statut])); h.appendChild(el("span", "mu", x.module)); bd.appendChild(h);
    bd.appendChild(el("div", "txt", x.txt)); var f = el("div", "mu"); f.appendChild(document.createTextNode(nameOf(x.auteur) + " · " + ago(x.t)));
    if (x.auteur === uid || isAdmin) { var del = el("button", "del", "Supprimer"); del.onclick = function () { sb.from("avis").delete().eq("id", x.id).then(function () { load("avis"); }); }; f.appendChild(del); }
    bd.appendChild(f);
    if (isAdmin) { var se = el("select"); [["", "Statut…"], ["prevu", "Prévu"], ["encours", "En cours"], ["fait", "Fait"], ["non", "Pas retenu"]].forEach(function (o) { var op = el("option", 0, o[1]); op.value = o[0]; se.appendChild(op); }); se.value = x.statut || ""; se.setAttribute("aria-label", "Statut"); se.onchange = function () { sb.from("avis").update({ statut: se.value }).eq("id", x.id).then(function () { load("avis"); }); }; bd.appendChild(se); }
    d.appendChild(bd); L.appendChild(d);
  });
}

/* ================= PHOTO DE PROFIL ================= */
function squareJpeg(file, size) {
  return (window.createImageBitmap ? createImageBitmap(file) : Promise.reject()).catch(function () {
    return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = URL.createObjectURL(file); });
  }).then(function (src) {
    var w = src.width || src.naturalWidth, h = src.height || src.naturalHeight, m = Math.min(w, h), c = document.createElement("canvas");
    c.width = c.height = size; c.getContext("2d").drawImage(src, (w - m) / 2, (h - m) / 2, m, m, 0, 0, size, size);
    return new Promise(function (r) { c.toBlob(r, "image/jpeg", .85); });
  });
}
function drawPfPhoto() {
  var p = me(), A = $("pfAv"); A.className = "pfav"; A.style.backgroundImage = ""; A.textContent = p ? initial(uid) : "?";
  A.onclick = null; A.style.cursor = ""; A.removeAttribute("role"); A.removeAttribute("aria-label");
  if (p) zoomable(putPhoto(A, uid), uid);
  $("pfPhRm").hidden = !(p && p.photo);
  $("pfPhSt").textContent = !p ? "Enregistrez d'abord votre profil, puis ajoutez une photo." : !p.photo ? "Une photo de vous ou de votre bateau, visible par les membres." : "Votre photo est visible par les membres.";
  $("pfPhLb").hidden = !p;
  drawPfQueue();
}
$("pfPhIn").onchange = function () {
  var f = this.files && this.files[0]; this.value = ""; if (!f || !me()) return;
  var old = me().photo, path = uid + "/profil-" + Date.now() + ".jpg"; $("pfPhSt").textContent = "Envoi de la photo…";
  squareJpeg(f, 400).then(function (blob) { return sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" }); })
    .then(function (r) { if (r.error) throw r.error; return sb.from("profils").update({ photo: path }).eq("id", uid); })
    .then(function (r) { if (r.error) throw r.error; P[uid].photo = path; P[uid].photo_ok = true; if (old) sb.storage.from("photos").remove([old]); toast("Photo de profil mise à jour !"); renderAll(); drawPfPhoto(); })
    .catch(function () { $("pfPhSt").textContent = "Envoi impossible. Réessayez avec une autre photo."; });
};
$("pfPhCam").onchange = $("pfPhIn").onchange;
$("pfPhRm").onclick = function () {
  var p = me(); if (!p || !p.photo) return; var old = p.photo;
  sb.from("profils").update({ photo: "" }).eq("id", uid).then(function (r) { if (r.error) { toast("Action impossible."); return; } P[uid].photo = ""; sb.storage.from("photos").remove([old]); renderAll(); drawPfPhoto(); });
};
function drawPfQueue() {
  var Q2 = $("pfQueue"); Q2.textContent = ""; var ids = isAdmin ? Object.keys(P).filter(function (k) { return k !== uid && P[k].photo; }) : [];
  $("pfQueueBox").hidden = !ids.length;
  ids.forEach(function (k) {
    var c = el("div", "pfq"), a = el("span", "pfav sm"); putPhoto(a, k); c.appendChild(a);
    var mid = el("div"); mid.appendChild(el("b", 0, P[k].pseudo));
    var no = el("button", "btn g sm", "Retirer cette photo"); no.style.marginTop = "6px";
    no.onclick = function () { if (!confirm("Retirer la photo de profil de " + P[k].pseudo + " ?")) return; no.disabled = true; var path = P[k].photo; sb.rpc("valider_photo_profil", { membre: k, ok: false }).then(function (r) { if (r.error) { toast("Erreur"); no.disabled = false; return; } sb.storage.from("photos").remove([path]); P[k].photo = ""; toast("Photo retirée"); renderAll(); drawPfPhoto(); }); };
    mid.appendChild(no); c.appendChild(mid); Q2.appendChild(c);
  });
}

/* ================= PHOTOS ================= */
function shrink(file, max) {
  return (window.createImageBitmap ? createImageBitmap(file) : Promise.reject()).catch(function () {
    return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = URL.createObjectURL(file); });
  }).then(function (src) {
    var w = src.width || src.naturalWidth, h = src.height || src.naturalHeight, s = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas");
    c.width = Math.round(w * s); c.height = Math.round(h * s); c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
    return new Promise(function (r) { c.toBlob(r, "image/jpeg", .82); });
  });
}
function pub(p) { return !p.statut || p.statut === "publie"; }
function photosOf(k) { return PH.filter(function (p) { return p.k === k && pub(p); }).sort(function (a, b) { return ts(b.t) - ts(a.t); }); }
function playVid(src, poster, title) {
  var v = el("video", "vid-full"); v.src = src; v.poster = poster; v.controls = true; v.autoplay = true; v.muted = false; v.loop = false; v.setAttribute("playsinline", ""); v.preload = "auto";
  var md = modal(title, function () { try { v.pause(); } catch (x) {} }, true); md.bx.appendChild(v); modFin(md);
  /* vidéos doublées (voix, 20 déc. 2026) : lecture avec le son ; si le téléphone refuse, on relance sans le son */
  var p = v.play(); if (p && p.catch) p.catch(function () { v.muted = true; var q = v.play(); if (q && q.catch) q.catch(function () {}); });
}
var VIDS = [
  { f: "feux-tempete", t: "Les feux d'avis de tempête", d: "Lent ou rapide : ce que le feu orange veut dire", tde: "Die Sturmwarnleuchten", dde: "Langsam oder schnell: was das orange Licht bedeutet" },
  { f: "vaudaire", t: "La vaudaire", d: "Le fœhn du Léman : d'où il vient, comment le voir venir", tde: "Die Vaudaire", dde: "Der Föhn am Léman: woher er kommt, wie man ihn erkennt" },
  { f: "bise", t: "La bise", d: "Le vent du nord-est : où il souffle, et quand rester au port", tde: "Die Bise", dde: "Der Nordostwind: wo er weht und wann man im Hafen bleibt" },
  { f: "joran", des: new Date(2026, 11, 29), t: "Le joran", d: "Le vent qui tombe du Jura : les signes avant les rafales", tde: "Der Joran", dde: "Der Fallwind vom Jura: die Zeichen vor den Böen" }, /* des : visible dans la liste à partir de cette date */
  { f: "vent", des: new Date(2027, 0, 5), t: "Le Vent", d: "Le sudois : ce qu'il annonce, et jusqu'où il peut monter", tde: "Le Vent (Südwestwind)", dde: "Was er ankündigt und wie stark er werden kann" },
  { f: "bornan", des: new Date(2027, 0, 12), t: "Le bornan", d: "Le vent d'orage de Savoie : les signes, et quoi faire", tde: "Der Bornan", dde: "Der Gewitterwind aus Savoyen: Zeichen und Verhalten" },
  { f: "rebat", des: new Date(2027, 0, 19), t: "Le rebat et le séchard", d: "Les brises des beaux jours, et le piège du soir en paddle", tde: "Rebat und Séchard", dde: "Die Schönwetterbrisen und die Abendfalle beim Paddeln" },
  { f: "priorite", t: "Qui a la priorité ?", d: "Du bateau en service régulier au kitesurf, et la règle des 50 m", tde: "Wer hat Vortritt?", dde: "Vom Kursschiff bis zum Kitesurf, und die 50-m-Regel" },
  { f: "zone-300m", t: "La bande des 300 m", d: "Près de la rive : 10 km/h maximum, et pourquoi", tde: "Die 300-m-Uferzone", dde: "In Ufernähe: höchstens 10 km/h, und warum" },
  { f: "noeud-taquet", t: "Le nœud de taquet", d: "Bien amarrer son bateau en 3 gestes", tde: "Der Klampenschlag", dde: "Das Boot in 3 Handgriffen richtig festmachen" },
  { f: "remorquage", t: "Tracter quelqu'un", d: "Ski nautique, wake, bouée : les règles du Léman", tde: "Jemanden ziehen", dde: "Wasserski, Wakeboard, Tube: die Regeln am Léman" },
  { f: "paddle", t: "Les règles du paddle", d: "Gilet, leash, lumière : l'essentiel avant de partir", tde: "Die Regeln fürs Paddeln", dde: "Weste, Leash, Licht: das Wichtigste vor dem Start" }
];
function vidList() {
  var md = modal(DE_ ? "Erklärvideos" : "Vidéos explicatives", null, true), bx = md.bx;
  if (DE_) bx.appendChild(el("div", "mu", "Die Videos sind auf Französisch."));
  VIDS.filter(function (v) { return !v.des || new Date() >= v.des; }).forEach(function (v) {
    var it = el("button", "vid-it"); it.type = "button";
    var im = el("img"); im.src = "videos/" + v.f + ".jpg"; im.alt = ""; im.loading = "lazy"; it.appendChild(im);
    var tx = el("span", "vid-tx"); tx.appendChild(el("b", 0, DE_ ? v.tde : v.t)); tx.appendChild(el("small", 0, DE_ ? v.dde : v.d)); it.appendChild(tx);
    it.onclick = function () { /* la liste reste dessous : le retour y ramène */ vue("video:" + v.f); playVid("videos/" + v.f + ".mp4?v=2", "videos/" + v.f + ".jpg", DE_ ? v.tde : v.t); };
    bx.appendChild(it);
  });
  modFin(md);
}
function modFin(md) { var b = el("button", "btn g mod-fin", DE_ ? "Schliessen" : "Fermer"); b.type = "button"; b.onclick = md.close; md.bx.appendChild(b); }
document.addEventListener("click", function (e) {
  var b = e.target.closest && e.target.closest("#vidList, #mnVid"); if (!b) return;
  if (b.id === "mnVid") e.preventDefault();
  vidList();
});
/* fenêtres que le bouton retour du téléphone ferme (22 déc. 2026) : modal(titre, fin, true). Une étape d'historique par fenêtre ouverte. */
var MBK = [], MBKQ = 0; /* MBKQ : retours demandés par la croix, à ne pas transmettre à la page dessous */
window.addEventListener("popstate", function (e) {
  if (!MBK.length && !MBKQ) return; if (MBKQ) MBKQ--; e.stopImmediatePropagation(); /* ce retour ne concerne que la fenêtre, pas la page dessous */
  var st = history.state, d = st && st.nc === "mod" ? st.n : 0; MBK.slice().reverse().forEach(function (m) { if (m.n > d) m.off(); });
}, true);
window.addEventListener("hashchange", function () { MBK.slice().forEach(function (m) { m.off(); }); });
function modal(title, onClose, back) {
  var ov = el("div", "ph-ov"), bx = el("div", "ph-box"); ov.appendChild(bx);
  var hd = el("div", "ph-hd"); hd.appendChild(el("b", 0, title)); var x = el("button", "ph-x", "✕"); x.setAttribute("aria-label", "Fermer"); hd.appendChild(x); bx.appendChild(hd);
  var mb = null;
  function off() { if (!ov.isConnected) return; ov.remove(); document.removeEventListener("keydown", esc); if (mb) MBK = MBK.filter(function (m) { return m !== mb; }); if (onClose) onClose(); }
  function close() { if (!ov.isConnected) return; var st = history.state, h = mb && st && st.nc === "mod" && st.n === mb.n; if (h) MBKQ++; off(); if (h) history.back(); }
  function esc(e) { if (e.key === "Escape" && (!mb || MBK[MBK.length - 1] === mb)) close(); }
  if (back) { mb = { n: MBK.length + 1, off: off }; MBK.push(mb); try { history.pushState({ nc: "mod", n: mb.n }, "", location.href); } catch (e) {} }
  x.onclick = close; ov.onclick = function (e) { if (e.target === ov) close(); }; document.addEventListener("keydown", esc); document.body.appendChild(ov);
  return { bx: bx, close: close };
}
function pickPhoto(k, label) {
  if (!sb) return;
  if (!real()) { goAuth(cur(), "Pour partager des photos, créez votre compte gratuit."); return; }
  var md = modal("Ajouter une photo"), bx = md.bx;
  bx.appendChild(el("div", "mu", label));
  var fi = el("input", "f"); fi.type = "file"; fi.accept = "image/jpeg,image/png,image/webp"; fi.style.marginTop = "8px"; bx.appendChild(fi);
  var im = el("img", "ph-prev"); im.alt = ""; im.hidden = true; bx.appendChild(im);
  var cap = el("input", "f"); cap.maxLength = 120; cap.placeholder = "Légende (ex. ponton visiteurs plein, lac calme…)"; cap.style.marginTop = "8px"; bx.appendChild(cap);
  var go = el("button", "btn", "Publier la photo"); go.disabled = true; bx.appendChild(go);
  var msg = el("div", "err"); bx.appendChild(msg);
  var rl = el("div", "card wxal"); rl.style.margin = "10px 0 0"; rl.appendChild(el("b", 0, "Règles des photos")); rl.appendChild(el("div", "mu", "Photos du lac, des ports et de la météo uniquement. Aucune personne reconnaissable sans son accord. " + "Votre photo est visible tout de suite. Toute photo peut être signalée et retirée par l'administrateur. Les abus entraînent la suppression du compte.")); bx.appendChild(rl);
  fi.onchange = function () { var f = fi.files && fi.files[0]; go.disabled = !f; if (f) { im.src = URL.createObjectURL(f); im.hidden = false; } };
  go.onclick = function () {
    var f = fi.files && fi.files[0]; if (!f) return; go.disabled = true; msg.className = "mu"; msg.textContent = "Envoi en cours…";
    var path = uid + "/" + Date.now() + ".jpg";
    shrink(f, 1600).then(function (blob) { return sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" }); })
      .then(function (r) { if (r.error) throw r.error; return sb.from("photos").insert({ lac: LAC_ID, k: k, chemin: path, c: cap.value.trim().slice(0, 120) }); })
      .then(function (r) { if (r.error) throw r.error; md.close(); toast("Photo publiée, merci !"); load("photos"); })
      .catch(function () { msg.className = "err"; msg.textContent = "L'envoi a échoué. Vérifiez la connexion et réessayez (photo JPEG ou PNG)."; go.disabled = false; });
  };
}
function photoReport(p, done) {
  if (!confirm("Signaler cette photo ? Elle sera masquée tout de suite, puis vérifiée.")) return;
  if (!guestOk(function () { photoReport(p, done); })) return;
  sb.from("signalements").insert({ quoi: "photo", ref: String(p.id) }).then(function (r) {
    if (r.error) { toast("Signalement impossible. Réessayez."); return; }
    PH = PH.filter(function (x) { return x.id !== p.id; }); toast("Photo signalée et masquée. Merci !"); renderAll(); if (done) done();
  });
}
function photoDel(p) { return sb.from("photos").delete().eq("id", p.id).then(function () { sb.storage.from("photos").remove([p.chemin]); PH = PH.filter(function (x) { return x.id !== p.id; }); renderAll(); }); }
function renderPhotoMod() {
  var B = $("phMod"); B.textContent = ""; var q = PH.filter(function (p) { return !pub(p); });
  var mine = q.filter(function (p) { return p.auteur === uid; });
  if (!isAdmin) { B.hidden = !mine.length; if (mine.length) B.appendChild(el("div", "note", "Vous avez " + mine.length + " photo" + (mine.length > 1 ? "s" : "") + " en attente de vérification.")); return; }
  B.hidden = false; B.appendChild(el("h2", 0, "Photos à vérifier (" + q.length + ")"));
  if (!q.length) { B.appendChild(el("p", "mu", "Rien à vérifier.")); return; }
  q.forEach(function (p) {
    var it = el("div", "card ph-item"), img = el("img"); img.loading = "lazy"; img.alt = p.c || "Photo"; img.src = photoUrl(p.chemin); it.appendChild(img);
    it.appendChild(el("div", 0, (p.c ? p.c + " · " : "") + nameOf(p.auteur) + " · " + ago(p.t)));
    var r = el("div", "row"); r.style.marginTop = "8px";
    var ok = el("button", "btn sm", "✓ Publier"); ok.onclick = function () { ok.disabled = true; sb.from("photos").update({ statut: "publie" }).eq("id", p.id).then(function (x) { if (x.error) { toast("Erreur"); ok.disabled = false; return; } p.statut = "publie"; toast("Photo publiée"); renderAll(); }); };
    var no = el("button", "btn g sm", "✕ Supprimer"); no.onclick = function () { if (confirm("Supprimer définitivement cette photo ?")) photoDel(p).then(function () { toast("Photo supprimée"); }); };
    r.appendChild(ok); r.appendChild(no); it.appendChild(r); B.appendChild(it);
  });
}
function gallery(title, k, label) {
  var md = modal(title), bx = md.bx;
  function draw() {
    while (bx.children.length > 1) bx.lastChild.remove();
    var add = el("button", "btn", "Ajouter une photo"); add.onclick = function () { md.close(); pickPhoto(k, label || title); }; bx.appendChild(add);
    var ps = photosOf(k); if (!ps.length) bx.appendChild(el("div", "mu", "Pas encore de photo. Soyez le premier à documenter !"));
    var wrap = el("div"); wrap.style.marginTop = "12px"; bx.appendChild(wrap);
    ps.slice(0, 20).forEach(function (p) {
      var it = el("div", "ph-item"), img = el("img"); img.loading = "lazy"; img.alt = p.c || "Photo"; img.src = photoUrl(p.chemin); it.appendChild(img);
      if (p.c) it.appendChild(el("div", 0, p.c));
      var m = el("div", "ph-meta"); m.appendChild(el("span", 0, nameOf(p.auteur) + " · " + ago(p.t)));
      if (p.auteur !== uid && !isAdmin) { var sg = el("button", "del", "Signaler"); sg.onclick = function () { photoReport(p, function () { draw(); }); }; m.appendChild(sg); }
      if (p.auteur === uid || isAdmin) { var d = el("button", "del", "Supprimer"); d.onclick = function () { sb.from("photos").delete().eq("id", p.id).then(function () { sb.storage.from("photos").remove([p.chemin]); PH = PH.filter(function (x) { return x.id !== p.id; }); draw(); renderAll(); }); }; m.appendChild(d); }
      it.appendChild(m); wrap.appendChild(it);
    });
  }
  draw();
}
function thumb(k, title, label) {
  var w = el("div", "ph-thumb"), ps = photosOf(k);
  if (ps.length) { var i = el("img"); i.alt = ""; i.src = photoUrl(ps[0].chemin); w.appendChild(i); }
  if (!ps.length) w.classList.add("ph-first"); /* sans photo : vrai bouton bien visible */
  w.appendChild(el("span", 0, ps.length ? ps.length + " photo" + (ps.length > 1 ? "s" : "") + " · dernière " + ago(ps[0].t) + " · ajouter" : "+ Ajouter une photo"));
  w.onclick = function (e) { e.stopPropagation(); ps.length ? gallery(title, k, label) : pickPhoto(k, label || title); };
  return w;
}

/* ================= PORTS ================= */
var PORTS = LAC_BOITE.PORTS.map(function (a) { return { id: a[0], n: a[1], r: a[2], z: a[3] }; });
/* prix du carburant signalés par les membres (table carbu) */
var CB = [], cbForm = null, CBOLD = 30 * 864e5;
var CBT = [["sp95", "Sans plomb 95", "SP95 "], ["sp98", "Sans plomb 98", "SP98 "], ["diesel", "Diesel", "diesel "]];
function cbLast(port, type) { for (var i = 0; i < CB.length; i++) if (CB[i].port === port && (CB[i].type === type || (type === "sp95" && CB[i].type === "essence"))) return CB[i]; return null; } /* « essence » = anciens signalements, comptés en 95 */
function cbShort(ty) { return ty === "sp98" ? "SP98 " : ty === "diesel" ? "diesel " : "SP95 "; } /* CB est trié du plus récent au plus ancien */
function cbFmt(r) { return (+r.prix).toFixed(2).replace(".", ",") + " " + r.devise; }
function cbMin(port) { var x = CBT.map(function (t) { return cbLast(port, t[0]); }).filter(function (r) { return r && Date.now() - ts(r.t) < CBOLD; }); return x.length ? x.sort(function (a, b) { return a.prix - b.prix; })[0] : null; }
function cbBlock(p) {
  var w = el("div", "cbx");
  CBT.forEach(function (tt) {
    var ty = tt[0], r = cbLast(p.id, ty); if (!r) return;
    var old = Date.now() - ts(r.t) > CBOLD, ln = el("div", "cbl" + (old ? " old" : ""));
    ln.appendChild(el("b", 0, tt[1] + " : " + cbFmt(r) + "/l"));
    ln.appendChild(el("span", 0, " · " + ((P[r.auteur] && P[r.auteur].pseudo) || "un membre") + " · " + ago(r.t) + (old ? " · peut-être plus à jour" : "")));
    if (uid && (r.auteur === uid || isAdmin)) { var x = el("button", "cbdel", "Retirer"); x.type = "button"; x.onclick = function (e) { e.stopPropagation(); sb.from("carbu").delete().eq("id", r.id).then(function (q) { if (q.error) toast("Action impossible."); else load("carbu"); }); }; ln.appendChild(x); }
    w.appendChild(ln);
  });
  if (!w.firstChild) w.appendChild(el("div", "mu", "Pas encore de prix signalé. Vous avez fait le plein ici ? Partagez le prix !"));
  if (cbForm !== p.id) {
    var b = el("button", "btn g sm cbgo", "J'ai fait le plein : signaler le prix"); b.type = "button";
    b.onclick = function (e) { e.stopPropagation(); if (!memberOk(null, "Pour signaler un prix, créez votre compte gratuit.")) return; cbForm = p.id; renderPorts(); };
    w.appendChild(b); return w;
  }
  var f = el("form", "cbf"), ty = el("select", "f"), pr = el("input", "f"), dv = el("select", "f"), ok = el("button", "btn sm", "Envoyer"), cx = el("button", "btn g sm", "Annuler");
  CBT.forEach(function (t) { var o = el("option", 0, t[1]); o.value = t[0]; ty.appendChild(o); });
  ["CHF", "EUR"].forEach(function (t) { var o = el("option", 0, t); o.value = t; dv.appendChild(o); }); dv.value = p.z === "Rive française" ? "EUR" : "CHF";
  pr.type = "number"; pr.inputMode = "decimal"; pr.step = "0.01"; pr.min = "0.5"; pr.max = "5"; pr.placeholder = "Prix au litre, ex. 2.45";
  ty.setAttribute("aria-label", "Carburant"); pr.setAttribute("aria-label", "Prix au litre"); dv.setAttribute("aria-label", "Monnaie");
  cx.type = "button"; cx.onclick = function (e) { e.stopPropagation(); cbForm = null; renderPorts(); };
  var m = el("div", "err");
  f.onclick = function (e) { e.stopPropagation(); };
  f.onsubmit = function (e) {
    e.preventDefault(); var v = parseFloat(String(pr.value).replace(",", "."));
    if (!(v >= 0.5 && v <= 5)) { m.textContent = "Indiquez le prix au litre, entre 0,50 et 5,00."; return; }
    ok.disabled = true;
    sb.from("carbu").insert({ port: p.id, type: ty.value, prix: Math.round(v * 100) / 100, devise: dv.value }).then(function (r) {
      ok.disabled = false; if (r.error) { m.textContent = "Envoi impossible, réessayez dans quelques secondes."; return; }
      cbForm = null; toast("Merci ! Prix partagé avec les plaisanciers."); load("carbu");
    });
  };
  var row = el("div", "row"); row.appendChild(ty); row.appendChild(pr); row.appendChild(dv); f.appendChild(row);
  var row2 = el("div", "row"); row2.appendChild(cx); row2.appendChild(ok); f.appendChild(row2); f.appendChild(m);
  w.appendChild(f); setTimeout(function () { try { pr.focus(); } catch (x) {} }, 50);
  return w;
}
/* grues et rampes de mise à l'eau : infos officielles connues (nov. 2026) + compléments des membres (table misealeau) */
var LAUNCH = {
  gen: { g: "Grue électrique du port des Eaux-Vives, sur réservation par une entreprise agréée" },
  ver: { g: "Grue électrique à Port Choiseul, sur réservation par une entreprise agréée" },
  gpa: { g: "Grue manuelle, gratuite" },
  vid: { g: "Grue 10 t, CHF 54.– par 30 min, réservation au Bureau du lac" },
  ouc: { g: "Grue 10 t, CHF 54.– par 30 min, réservation au Bureau du lac" },
  mor: { g: "Grue au port du Château" },
  pic: { g: "Grue au port", r: "Rampe de mise à l'eau" },
  cla: { g: "Grue portuaire sur le quai" },
  tho: { g: "Grutage par le port" },
  evi: { g: "Grue jusqu'à 8 t", r: "Cale de mise à l'eau gratuite" },
  sci: { g: "Grutage par le chantier naval de Sciez", r: "Rampe avec badge de mise à l'eau (capitainerie)" },
  amp: { r: "2 rampes de mise à l'eau" },
  bou: { g: "Grue au port", r: "Rampe de mise à l'eau" },
  vrh: { g: "Grue 20 t au chantier naval du Vieux-Rhône", r: "Rampe de mise à l'eau" },
  nov: { r: "Petite rampe de mise à l'eau" }
};
/* pompes à eaux noires (toilettes du bateau) : ok = site officiel du port, de la commune ou du canton ; sinon annoncée par plusieurs guides (vérifié déc. 2026, idée d'un membre) */
var POMPE = LAC_BOITE.POMPE;
function ppHas(port) { var m = mwLast(port, "pompe"); return m ? m.dispo : !!POMPE[port]; }
function ppTxt(port) { var q = POMPE[port]; return q ? "oui, " + q.t + (q.m ? " · signalé par un membre" : q.ok ? "" : " · à confirmer") : ""; }
var mwForm = null;
function mwLast(port, ty) { for (var i = 0; i < MW.length; i++) if (MW[i].port === port && MW[i].type === ty) return MW[i]; return null; }
function mwHas(port) { var L = LAUNCH[port] || {}, g = mwLast(port, "grue"), r = mwLast(port, "rampe"); return !!((g ? g.dispo : L.g) || (r ? r.dispo : L.r)); }
function mwTags(port) { var L = LAUNCH[port] || {}, g = mwLast(port, "grue"), r = mwLast(port, "rampe"), t = []; if (g ? g.dispo : L.g) t.push("Grue"); if (r ? r.dispo : L.r) t.push("Rampe"); return "Mise à l'eau · " + t.join(" · "); }
function mwBlock(p) {
  var w = el("div", "mwx"), L = LAUNCH[p.id] || {};
  w.appendChild(el("b", "mwh", "Équipements du port"));
  [["grue", "Grue", L.g], ["rampe", "Rampe", L.r], ["pompe", "Pompe eaux noires (WC du bateau)", ppTxt(p.id)]].forEach(function (o) {
    var m = mwLast(p.id, o[0]), ln = el("div", "mwl");
    if (m) {
      ln.appendChild(el("span", 0, o[1] + " : " + (m.dispo ? "oui" : "non") + (m.info ? " – " + m.info : "")));
      ln.appendChild(el("span", "mu", " · signalé par " + ((P[m.auteur] && P[m.auteur].pseudo) || "un membre") + " · " + ago(m.t)));
      if (uid && (m.auteur === uid || isAdmin)) { var x = el("button", "cbdel", "Retirer"); x.type = "button"; x.onclick = function (e) { e.stopPropagation(); sb.from("misealeau").delete().eq("id", m.id).then(function (q) { if (q.error) toast("Action impossible."); else load("misealeau"); }); }; ln.appendChild(x); }
    } else ln.appendChild(el("span", o[2] ? 0 : "mu", o[1] + " : " + (o[2] || "non renseigné")));
    w.appendChild(ln);
  });
  if (mwForm !== p.id) {
    var b = el("button", "btn g sm cbgo", "Compléter ou corriger"); b.type = "button";
    b.onclick = function (e) { e.stopPropagation(); if (!memberOk(null, "Pour compléter les équipements du port, créez votre compte gratuit.")) return; mwForm = p.id; renderPorts(); };
    w.appendChild(b); return w;
  }
  var f = el("form", "cbf"), ty = el("select", "f"), dp = el("select", "f"), inf = el("input", "f"), ok = el("button", "btn sm", "Envoyer"), cx = el("button", "btn g sm", "Annuler"), msg = el("div", "err");
  [["grue", "Grue"], ["rampe", "Rampe"], ["pompe", "Pompe eaux noires"]].forEach(function (t) { var o = el("option", 0, t[1]); o.value = t[0]; ty.appendChild(o); });
  [["1", "Il y en a une"], ["0", "Il n'y en a pas"]].forEach(function (t) { var o = el("option", 0, t[1]); o.value = t[0]; dp.appendChild(o); });
  inf.maxLength = 120; inf.placeholder = "Détails : tonnage, prix, qui la gère…";
  ty.setAttribute("aria-label", "Équipement"); dp.setAttribute("aria-label", "Disponible"); inf.setAttribute("aria-label", "Détails");
  cx.type = "button"; cx.onclick = function (e) { e.stopPropagation(); mwForm = null; renderPorts(); };
  f.onclick = function (e) { e.stopPropagation(); };
  f.onsubmit = function (e) {
    e.preventDefault(); ok.disabled = true;
    sb.from("misealeau").insert({ port: p.id, type: ty.value, dispo: dp.value === "1", info: inf.value.trim().slice(0, 120) || null }).then(function (r) {
      ok.disabled = false; if (r.error) { msg.textContent = "Envoi impossible, réessayez dans quelques secondes."; return; }
      mwForm = null; toast("Merci ! Info partagée avec les plaisanciers."); load("misealeau");
    });
  };
  var r1 = el("div", "row"); r1.appendChild(ty); r1.appendChild(dp); f.appendChild(r1); f.appendChild(inf);
  var r2 = el("div", "row"); r2.appendChild(cx); r2.appendChild(ok); f.appendChild(r2); f.appendChild(msg);
  w.appendChild(f); return w;
}
/* ports avec station de carburant pour bateaux (sources : bateau-geneve.ch, ports-du-leman.ch, sites des ports) */
var FUEL = { gen: "Essence et diesel (La Nautique, à côté de Port-Noir)", ver: "Essence", nyo: "Essence et diesel (prépaiement)", rol: "Essence",
  mor: "Essence et diesel (port de la Baie de l'Église)", ssu: "Essence (port des Pierrettes)", ouc: "Sans plomb 95, sans plomb 98 et diesel", cul: "Essence (port de Moratel)",
  pic: "Essence (port de la Pichette Est, Corseaux)", bou: "Essence et diesel", evi: "Sans plomb 98 et gasoil, 24 h/24 par carte", tho: "Essence et diesel" };
/* recherche des ports : autres noms, quartiers, communes voisines + position pour « Près de moi » */
var PALIAS = { gen: "port-noir eaux-vives cologny geneve", her: "hermance", ver: "choiseul versoix", cop: "coppet", nyo: "nyon", rol: "rolle",
  spx: "saint-prex", mor: "baie de l'eglise morges", ssu: "pierrettes saint-sulpice", vid: "vidy lausanne", ouc: "ouchy lausanne", pul: "pully", lut: "lutry",
  cul: "moratel cully lavaux", pic: "corseaux pichette est ouest chardonne vevey lavaux", vev: "vevey lavaux", ltp: "tour-de-peilz", cla: "clarens montreux", vil: "villeneuve",
  vrh: "noville vieux-rhone grangettes port public", nov: "noville vieux-rhone chantier naval", bou: "port-valais bouveret valais", sgi: "saint-gingolph", evi: "evian", tho: "thonon rives", rip: "port ripaille thonon marina dranse", yvo: "yvoire",
  gpa: "paquis bains geneve", ven: "vengeron pregny chambesy bellevue", gth: "genthod", mie: "mies tannay", cel: "celigny", pra: "promenthoux promenthouse prangins", ani: "anieres", cbe: "bellerive collonge vesenaz", gla: "dullive gland", aub: "aubonne buchillon allaman", pre: "preverenges", pau: "paudex", chn: "tougues chens", mes: "messery", ner: "nernier", exc: "excenevex", sci: "sciez", cou: "coudree sciez", sec: "sechex margencel anthy", amp: "amphion publier", lug: "tourronde lugrin", mei: "meillerie" };
var PGPS = LAC_BOITE.PGPS;
function pnorm(t) { return norm(t).replace(/['’-]/g, " ").replace(/\bst\b/g, "saint").replace(/\s+/g, " ").trim(); }
function portHay(p) { return pnorm([p.n, p.r, p.z, PALIAS[p.id] || "", FUEL[p.id] ? "carburant essence diesel station" : ""].join(" ")); }
var poGps = null, poGpsBusy = false;
function poNear() {
  if (poGps) { renderPorts(); return; }
  if (!navigator.geolocation) { toast("Position indisponible sur ce téléphone."); return; }
  if (poGpsBusy) return; poGpsBusy = true; toast("Recherche de votre position…");
  navigator.geolocation.getCurrentPosition(function (x) { poGpsBusy = false; poGps = [x.coords.latitude, x.coords.longitude]; renderPorts(); },
    function () { poGpsBusy = false; poZone = "Tous"; ls("nc-pzone", "Tous"); renderPorts(); toast("Activez la localisation pour voir les ports les plus proches."); }, { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 });
}
var PZ = ["Tous", "Près de moi", "Favoris", "Carburant", "Mise à l'eau", "Eaux noires"].concat(LAC_BOITE.PZZ || ["Haut-Lac", "Côte vaudoise", "Rive française", "Petit-Lac"]), PZZ = PZ.slice(6), poZo = null, poZone = ls("nc-pzone") || "Tous", poQ = "", favs = {};
try { JSON.parse(ls("nc-favs") || "[]").forEach(function (f) { favs[f] = 1; }); } catch (e) {}
var PZL = { "Côte vaudoise": "Côte vaudoise", "Rive française": "Rive française", "Eaux noires": "Pompe eaux noires" }, poOpen = null;
$("poChips").className = "pogrid";
PZ.slice(1, 6).forEach(function (z) { var b = el("button", 0, PZL[z] || z); b.dataset.z = z; b.onclick = function () { if (poZone === z) z = "Tous"; else z = b.dataset.z; poZone = z; ls("nc-pzone", z); if (z === "Près de moi") poNear(); else renderPorts(); }; $("poChips").appendChild(b); });
if (poZone === "Près de moi" || PZZ.indexOf(poZone) >= 0) poZone = "Tous";
$("poQ").oninput = function () { poQ = pnorm(this.value); renderPorts(); };
var LBL = { libre: "Places libres", peu: "Peu de places", complet: "Complet" };
/* téléphone de la capitainerie (sources officielles : canton, commune ou office du tourisme, vérifiées déc. 2026) ; [numéro, qui répond, horaires] */
var GEC = ["+41 22 388 55 50", "Capitainerie cantonale de Genève", "lun, mar, jeu, ven 9 h – 12 h 30"];
var PTEL = { gen: GEC, her: GEC, ver: GEC, gpa: GEC, ven: GEC, gth: GEC, cel: GEC, ani: GEC, cbe: GEC,
  vid: ["+41 21 315 32 35", "Bureau du lac, Lausanne"], ouc: ["+41 21 315 32 35", "Bureau du lac, Lausanne"],
  spx: ["+41 79 542 18 64", "Garde-port"], mor: ["+41 21 823 03 45", "Capitainerie, port du Petit-Bois"],
  evi: ["+33 4 56 30 11 33", "Capitainerie du port des Mouettes"], tho: ["+33 4 50 71 24 00", "Capitainerie du port de Rives"],
  rip: ["+33 4 50 71 60 62", "Bureau d'accueil de Port Ripaille"], yvo: ["+33 4 50 72 83 28", "Capitainerie"],
  ner: ["+33 4 50 72 82 26", "Capitainerie"], sci: ["+33 4 50 72 60 33", "Capitainerie"],
  pic: ["+41 79 378 52 16", "Garde-port"], vrh: ["+41 79 289 76 54", "Garde-port, commune de Noville"],
  bou: ["+41 79 397 67 71", "Garde-port du Bouveret", "mai à sept. : 9 h 30 – 11 h et 16 h 30 – 18 h 30"] };
/* ---- fiche port : grande photo, itinéraire, avis des membres (table avis_ports) ---- */
var APO = [], apoForm = null, apoAll = null, APOC = [["accueil", "Accueil au port"], ["proprete", "Propreté"], ["amarrage", "Facilité pour amarrer"]];
function apoMoy(a) { return (a.accueil + a.proprete + a.amarrage) / 3; }
function apoFmt(v) { return (Math.round(v * 10) / 10).toString().replace(".", ","); }
function apoStats(port) {
  var L = APO.filter(function (a) { return a.port === port; }); if (!L.length) return null;
  var s = { n: L.length, list: L, m: 0 }; APOC.forEach(function (c) { s[c[0]] = L.reduce(function (t, a) { return t + a[c[0]]; }, 0) / L.length; });
  s.m = (s.accueil + s.proprete + s.amarrage) / 3; return s;
}
function apoNote(st) { var w = el("span", "pnote"); w.appendChild(lrStars(Math.round(st.m))); w.appendChild(el("span", 0, apoFmt(st.m) + "/5 · " + st.n + " avis")); return w; }
function portHero(p) {
  var k = "port-" + p.id, ps = photosOf(k), label = "Port : " + p.n + " (ponton visiteurs, capitainerie, état du port…)";
  if (!ps.length) { var t = thumb(k, p.n, label); t.classList.add("ph-first"); return t; }
  var w = el("div", "ph-hero"), i = el("img"); i.alt = "Photo du port de " + p.n; i.src = photoUrl(ps[0].chemin); w.appendChild(i);
  w.appendChild(el("span", 0, ps.length + " photo" + (ps.length > 1 ? "s" : "") + " · dernière " + ago(ps[0].t)));
  w.onclick = function (e) { e.stopPropagation(); gallery(p.n, k, label); };
  return w;
}
function apoBlock(p) {
  var st = apoStats(p.id), bx = el("div", "apo"), mine = uid ? APO.filter(function (a) { return a.port === p.id && a.auteur === uid; })[0] : null;
  bx.appendChild(el("h4", 0, "Avis des plaisanciers"));
  if (st) {
    var sm = el("div", "apo-sum"); sm.appendChild(el("b", "apo-big", apoFmt(st.m))); var sr = el("div"); sr.appendChild(lrStars(Math.round(st.m))); sr.appendChild(el("span", "mu", st.n + " avis")); sm.appendChild(sr); bx.appendChild(sm);
    APOC.forEach(function (c) { var r = el("div", "apo-crit"); r.appendChild(el("span", 0, c[1])); var g = el("i"), f = el("i"); f.style.width = (st[c[0]] / 5 * 100) + "%"; g.appendChild(f); r.appendChild(g); r.appendChild(el("b", 0, apoFmt(st[c[0]]))); bx.appendChild(r); });
    var L = st.list.filter(function (a) { return a.txt || a.auteur === uid; }), all = apoAll === p.id;
    (all ? L : L.slice(0, 3)).forEach(function (a) {
      var it = el("div", "apo-it"), hd = el("div", "apo-hd"); hd.appendChild(el("b", 0, (P[a.auteur] && P[a.auteur].pseudo) || "Membre")); hd.appendChild(lrStars(Math.round(apoMoy(a)))); hd.appendChild(el("span", "mu", ago(a.t)));
      if (uid && (a.auteur === uid || isAdmin)) { var x = el("button", "cbdel", "Retirer"); x.type = "button"; x.onclick = function (e) { e.stopPropagation(); if (!confirm("Retirer cet avis ?")) return; sb.from("avis_ports").delete().eq("id", a.id).then(function (q) { if (q.error) toast("Action impossible."); else { toast("Avis retiré."); load("avis_ports"); } }); }; hd.appendChild(x); }
      it.appendChild(hd); if (a.txt) it.appendChild(el("p", 0, a.txt)); bx.appendChild(it);
    });
    if (L.length > 3) { var mo = el("button", "btn g sm", all ? "Masquer" : "Voir tous les avis (" + L.length + ")"); mo.type = "button"; mo.onclick = function (e) { e.stopPropagation(); apoAll = all ? null : p.id; renderPorts(); }; bx.appendChild(mo); }
  } else bx.appendChild(el("p", "mu vide", "Aucun avis pour l'instant. Sois le premier à noter ce port."));
  if (apoForm !== p.id) {
    var gb = el("button", "btn sm", mine ? "Modifier mon avis" : "Donner mon avis"); gb.type = "button";
    gb.onclick = function (e) { e.stopPropagation(); if (!memberOk(null, "Pour donner votre avis sur un port, créez votre compte gratuit.")) return; apoForm = p.id; renderPorts(); };
    bx.appendChild(gb); return bx;
  }
  var fm = el("div", "apo-form"), val = {}; fm.onclick = function (e) { e.stopPropagation(); };
  fm.appendChild(el("b", 0, "Votre avis sur ce port"));
  APOC.forEach(function (c) {
    val[c[0]] = mine ? mine[c[0]] : 0; fm.appendChild(el("span", "l", c[1]));
    var row = el("div", "stars big apo-st"), bs = [];
    for (var i = 1; i <= 5; i++) (function (n) { var b = el("button"); b.type = "button"; b.setAttribute("aria-label", c[1] + " : " + n + " sur 5"); b.onclick = function () { val[c[0]] = n; bs.forEach(function (x, j) { x.classList.toggle("on", j < n); }); }; bs.push(b); row.appendChild(b); })(i);
    bs.forEach(function (x, j) { x.classList.toggle("on", j < val[c[0]]); }); fm.appendChild(row);
  });
  var tx = el("textarea", "f"); tx.maxLength = 280; tx.rows = 3; tx.placeholder = "Commentaire (facultatif) : accueil, ponton visiteurs, services…"; if (mine && mine.txt) tx.value = mine.txt; fm.appendChild(tx);
  var msg = el("div", "err"), rw = el("div", "row"), ok = el("button", "btn", "Publier mon avis"), cx = el("button", "btn g", "Annuler"); ok.type = cx.type = "button";
  cx.onclick = function () { apoForm = null; renderPorts(); };
  ok.onclick = function () {
    if (!val.accueil || !val.proprete || !val.amarrage) { msg.textContent = "Notez les 3 critères."; return; }
    ok.disabled = true;
    sb.from("avis_ports").upsert({ port: p.id, auteur: uid, accueil: val.accueil, proprete: val.proprete, amarrage: val.amarrage, txt: tx.value.trim().slice(0, 280) || null, t: nowIso() }, { onConflict: "port,auteur" }).then(function (r) {
      if (r.error) { ok.disabled = false; msg.textContent = "Envoi impossible. Réessayez."; return; }
      apoForm = null; toast("Merci ! Votre avis est publié."); load("avis_ports");
    });
  };
  rw.appendChild(ok); rw.appendChild(cx); fm.appendChild(msg); fm.appendChild(rw); bx.appendChild(fm);
  return bx;
}
function portStatus(id) { var best = null, n = 0, lim = Date.now() - 12 * 36e5; PL.forEach(function (r) { if (r.port !== id || ts(r.t) < lim) return; n++; if (!best || ts(r.t) > ts(best.t)) best = r; }); return best ? { s: best.s, t: best.t, n: n } : null; }
/* carte des ports (13 déc. 2026) : on zoome et on réduit avec les doigts, comme dans Mes sorties ; elle suit le filtre */
var poMapKey = "";
/* plein écran de la carte des ports, avec une croix pour fermer (même principe que la carte « Sur l'eau ») */
function poBox() { return document.querySelector(".pomap"); }
function poRefit() { [30, 250].forEach(function (d) { setTimeout(function () { var m = RM && RM.poMapL; if (m) { m.invalidateSize(); if (m._ncFitFn && !m._ncUser) m._ncFitFn(); } }, d); }); }
function poFullOn() { var c = poBox(); if (!c) return; c.classList.add("full"); document.documentElement.classList.add("rn-noscroll"); try { history.pushState({ nc: "pofull" }, "", location.hash); } catch (e) {} poFullBtn(); poRefit(); }
function poFullOff() { var c = poBox(); if (!c || !c.classList.contains("full")) return; c.classList.remove("full"); document.documentElement.classList.remove("rn-noscroll"); poFullBtn(); poRefit(); if (history.state && history.state.nc === "pofull") try { history.replaceState(null, "", location.hash); } catch (e) {} }
function poFullBtn() {
  var c = poBox(); if (!c) return; var b = c.querySelector(".rn-fs");
  if (!b) { b = el("button", "rn-fs"); b.type = "button"; b.onclick = function (e) { e.stopPropagation(); if (c.classList.contains("full")) { poFullOff(); } else poFullOn(); }; c.appendChild(b); }
  var f = c.classList.contains("full"); b.setAttribute("aria-label", f ? "Fermer le plein écran" : "Agrandir la carte");
  b.innerHTML = f ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
}
/* bouton retour du téléphone ou changement de page : on sort du plein écran */
window.addEventListener("popstate", function () { var c = poBox(); if (c && c.classList.contains("full") && !(history.state && history.state.nc === "pofull")) { c.classList.remove("full"); document.documentElement.classList.remove("rn-noscroll"); poFullBtn(); poRefit(); } });
/* en quittant Ports : carte remise en petit et recadrée sur le lac au retour (13 déc. 2026) */
window.addEventListener("hashchange", function () { if (cur() === "ports") return; var c = poBox(); if (c && c.classList.contains("full")) { c.classList.remove("full"); document.documentElement.classList.remove("rn-noscroll"); poFullBtn(); } poMapKey = ""; if (RM && RM.poMapL) RM.poMapL._ncUser = 0; });
function poMapDraw(res) {
  var svg = $("poMap"); if (!svg) return; detailedLake(svg);
  var key = poZone + "|" + poQ, chg = key !== poMapKey; poMapKey = key;
  if (chg && RM.poMapL) RM.poMapL._ncUser = 0; /* nouveau filtre : on recadre sur les ports affichés */
  realMap(svg, function (m, LF) {
    var ll = [];
    res.forEach(function (p) {
      var g = PGPS[p.id]; if (!g) return; ll.push(g);
      var s = portStatus(p.id), col = s ? (s.s === "libre" ? "var(--ok)" : s.s === "peu" ? "var(--or)" : "var(--red)") : "#8A9BA8", on = poOpen === p.id;
      var k = rmPin(m, LF, g[0], g[1], "rm-dot" + (on ? " on" : ""), '<i style="background:' + col + '"></i>', on ? 24 : 18, function () {
        poFullOff(); poOpen = p.id; renderPorts(); setTimeout(function () { var x = $("po-" + p.id); if (x) x.scrollIntoView({ behavior: "smooth", block: "start" }); }, 40);
      }, p.n);
      var cm = FUEL[p.id] && cbMin(p.id);
      if (cm || on) k.bindTooltip(cm ? cbFmt(cm) : p.n.split(" – ")[0], { permanent: true, direction: "top", offset: [0, -10], className: "rm-lab" + (cm ? " rm-fuel" : "") });
    });
    poFullBtn();
    if (!ll.length || (poZone === "Tous" && !poQ)) return null;
    return LF.latLngBounds(ll);
  });
}
function renderPorts() {
  Array.prototype.forEach.call($("poChips").children, function (b) { b.classList.toggle("on", b.dataset.z === poZone); });
  var L = $("poList"); L.textContent = ""; var last = null, shown = 0;
  var words = poQ ? poQ.split(" ") : [], near = !words.length && poZone === "Près de moi" && poGps;
  var dist = function (p) { var g = PGPS[p.id]; return poGps && g ? km(poGps[0], poGps[1], g[0], g[1]) : 999; };
  var flat = words.length || poZone !== "Tous";
  var res = PORTS.filter(function (p) {
    if (words.length) { var h = portHay(p); return words.every(function (w) { return h.indexOf(w) >= 0; }); } /* la recherche cherche dans tous les ports */
    return poZone === "Tous" || poZone === "Près de moi" || (poZone === "Favoris" ? favs[p.id] : poZone === "Carburant" ? FUEL[p.id] : poZone === "Mise à l'eau" ? mwHas(p.id) : poZone === "Eaux noires" ? ppHas(p.id) : p.z === poZone);
  }).sort(function (a, b) { if (!words.length && poZone === "Carburant") { var ma = cbMin(a.id), mb = cbMin(b.id); if (ma || mb) return (ma ? ma.prix : 99) - (mb ? mb.prix : 99); } return near ? dist(a) - dist(b) : (flat ? 0 : PZ.indexOf(a.z) - PZ.indexOf(b.z)) || alpha(a.n, b.n); });
  if (near) res = res.slice(0, 8);
  try { poMapDraw(res); } catch (e) {}
  if (words.length) L.appendChild(el("div", "mu", res.length ? res.length + " port" + (res.length > 1 ? "s" : "") + " trouvé" + (res.length > 1 ? "s" : "") : ""));
  if (near) L.appendChild(el("div", "mu", "Les 8 ports les plus proches de vous"));
  /* liste courte : mon port et mes favoris en haut, puis les zones à ouvrir (déc. 2026) */
  if (!flat) {
    var mp = me() && me().port ? pnorm(me().port.replace(/\s*\(.*$/, "")) : "", mine0 = res.filter(function (p) { return favs[p.id] || (mp && pnorm(p.n) === mp); });
    if (poOpen && !mine0.some(function (p) { return p.id === poOpen; })) PORTS.forEach(function (p) { if (p.id === poOpen) poZo = p.z; });
    if (mine0.length) L.appendChild(el("h3", "sub", mp ? "Mon port et mes favoris" : "Mes favoris"));
    var all0 = res; res = mine0.map(function (p) { return p; });
    PZZ.forEach(function (z) { var q = all0.filter(function (p) { return p.z === z; }); res.push({ zone: z, n: q.length, noms: q.map(function (p) { return p.n.replace(/ – .*$/, ""); }).filter(function (n, i, A) { return A.indexOf(n) === i; }) }); if (poZo === z) res = res.concat(q.filter(function (p) { return mine0.indexOf(p) < 0; })); });
  }
  res.forEach(function (p) {
    if (p.zone) { shown++; if (p.zone === PZZ[0]) L.appendChild(el("h3", "sub", "Tous les ports")); var zb = el("button", "pzone" + (poZo === p.zone ? " on" : "")), zt = el("span"); zb.type = "button"; zb.setAttribute("aria-expanded", poZo === p.zone); zt.appendChild(el("b", 0, p.zone + " · " + p.n)); zt.appendChild(el("small", 0, p.noms.join(", "))); zb.appendChild(zt); zb.appendChild(el("i", 0, poZo === p.zone ? "−" : "+")); zb.onclick = function () { poZo = poZo === p.zone ? null : p.zone; poOpen = null; renderPorts(); }; L.appendChild(zb); return; }
    shown++; var s = portStatus(p.id), open = poOpen === p.id, c = el("div", "port pl" + (open ? " open" : ""));
    var top = el("div", "ptop"), d = el("div", "sdot" + (s ? " " + s.s : "")), nm = el("div", "nm"); nm.appendChild(el("b", 0, p.n));
    var sub = [p.r]; if (poGps && (near || words.length || poZone === "Près de moi") && PGPS[p.id]) sub.push(dist(p).toFixed(1).replace(".", ",") + " km");
    if (s) sub.push(LBL[s.s] + " " + ago(s.t)); nm.appendChild(el("span", 0, sub.join(" · ")));
    var ast = apoStats(p.id); if (ast) nm.appendChild(apoNote(ast));
    if (!open && mwHas(p.id) && poZone !== "Eaux noires") nm.appendChild(el("span", "pmw", mwTags(p.id)));
    if (poZone === "Eaux noires" && !open && ppHas(p.id)) nm.appendChild(el("span", "pmw", "Pompe eaux noires" + (!POMPE[p.id] || POMPE[p.id].ok || mwLast(p.id, "pompe") ? "" : " · à confirmer")));
    if (FUEL[p.id] && !open) { var cm = cbMin(p.id); nm.appendChild(el("span", "pfuel", cm ? "Carburant · " + cbShort(cm.type) + cbFmt(cm) : "Carburant")); }
    var fv = el("button", "fav" + (favs[p.id] ? " on" : ""), "★"); fv.setAttribute("aria-label", "Favori"); fv.onclick = function (e) { e.stopPropagation(); if (favs[p.id]) delete favs[p.id]; else favs[p.id] = 1; ls("nc-favs", JSON.stringify(Object.keys(favs))); renderPorts(); };
    var ch = el("span", "pchev", open ? "−" : "+");
    top.appendChild(d); top.appendChild(nm); top.appendChild(fv); top.appendChild(ch); c.appendChild(top);
    top.onclick = function () { poOpen = open ? null : p.id; renderPorts(); if (!open) setTimeout(function () { var x = $("po-" + p.id); if (x) x.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, 30); };
    c.id = "po-" + p.id; L.appendChild(c);
    if (!open) return;
    c.appendChild(portHero(p));
    var go = el("div", "pgo"), it = el("a", "btn", "Itinéraire");
    it.href = PGPS[p.id] ? "https://www.google.com/maps/dir/?api=1&destination=" + PGPS[p.id][0] + "," + PGPS[p.id][1] : mapsSearch(p.id === "nov" ? "Chantier Naval du Vieux-Rhône, Noville" : "port " + p.n.replace(" – ", " ")); it.target = "_blank"; it.rel = "noopener"; go.appendChild(it);
    var fv2 = el("button", "btn g", favs[p.id] ? "En favori" : "Favori"); fv2.type = "button"; fv2.onclick = function (e) { e.stopPropagation(); fv.onclick(e); }; go.appendChild(fv2);
    c.appendChild(go);
    var tl = PTEL[p.id];
    if (tl) { var ca = el("a", "btn g pcall", "Appeler la capitainerie"); ca.href = "tel:" + tl[0].replace(/\s/g, ""); c.appendChild(ca); c.appendChild(el("div", "mu pcall-i", tl[1] + " · " + tl[0] + (tl[2] ? " · " + tl[2] : ""))); }
    c.appendChild(el("h4", "pst", "Places visiteurs maintenant"));
    c.appendChild(el("div", "st " + (s ? s.s : "none"), s ? LBL[s.s] + " · " + ago(s.t) + (s.n > 1 ? " · " + s.n + " signalements" : "") : "Pas de signalement récent"));
    var a = el("div", "act"), mine = PL.filter(function (r) { return r.port === p.id && r.auteur === uid && ts(r.t) > Date.now() - 12 * 36e5; })[0];
    ["libre", "peu", "complet"].forEach(function (k) { var b = el("button", k + (mine && mine.s === k ? " mine" : ""), k === "libre" ? "Libre" : k === "peu" ? "Peu" : "Complet");
      b.onclick = function () { if (!memberOk(null, "Pour indiquer les places libres au port, créez votre compte gratuit.")) return; b.disabled = true; (mine && mine.s === k ? sb.from("places").delete().eq("port", p.id).eq("auteur", uid) : sb.from("places").upsert({ port: p.id, auteur: uid, s: k, t: nowIso() }, { onConflict: "port,auteur" })).then(function () { load("places"); toast("Merci pour le signalement !"); }); };
      a.appendChild(b); });
    c.appendChild(a);
    var a2 = el("div", "act");
    if (PGPS[p.id]) { var gb = el("button", 0, "Boussole"); gb.type = "button"; gb.onclick = function (e) { e.stopPropagation(); bsGuide(p.n, PGPS[p.id][0], PGPS[p.id][1]); }; a2.appendChild(gb); }
    var wc = el("a", 0, "Webcam"); wc.href = "#webcams"; wc.onclick = function () { wcPort = p.id; }; a2.appendChild(wc);
    c.appendChild(a2);
    if (FUEL[p.id]) { c.appendChild(el("div", "fuel", "Carburant : " + FUEL[p.id])); c.appendChild(cbBlock(p)); }
    c.appendChild(mwBlock(p));
    c.appendChild(apoBlock(p));
  });
  if (poZone === "Carburant" && shown) L.insertBefore(el("div", "note", "Ports avec une station de carburant pour bateaux, du moins cher au plus cher selon les prix signalés par les membres. Les prix changent : la date du dernier signalement est indiquée. Horaires et paiement variables, appelez la capitainerie avant de compter dessus, surtout hors saison."), L.firstChild);
  if (poZone === "Eaux noires" && shown && !words.length) L.insertBefore(el("div", "note", "Où vider les toilettes de votre bateau. En hiver, la pompe est souvent arrêtée : appelez le port avant. Il en manque une ? Ouvrez le port, puis « Compléter ou corriger »."), L.firstChild);
  if (!shown) {
    var nt = el("div", "note", words.length ? "Aucun port trouvé pour « " + $("poQ").value.trim() + " ». Essayez le nom de la commune (ex. « Montreux », « Lausanne », « Évian »). Il manque un port ? Écrivez-nous à " + CFG.contact + "." : poZone === "Favoris" ? "Touchez ★ sur un port pour l'ajouter à vos favoris." : poZone === "Près de moi" ? "Recherche de votre position…" : "Aucun port ne correspond.");
    L.appendChild(nt);
    if (words.length) { var cl = el("button", "btn g sm", "Effacer la recherche"); cl.onclick = function () { $("poQ").value = ""; poQ = ""; renderPorts(); }; L.appendChild(cl); }
  }
}

/* ================= MÉTÉO ================= */
var MZ = LAC_BOITE.MZ || ["Genève – Petit-Lac", "Nyon – Coppet", "Rolle – Morges", "Lausanne – Lutry", "Lavaux – Vevey", "Montreux – Villeneuve", "Le Bouveret – Saint-Gingolph", "Évian – Thonon", "Yvoire – Sciez", "Large du Grand-Lac"];
/* centre de chaque zone, pour la choisir d'après la position (déc. 2026) */
var MZC = LAC_BOITE.MZC;
/* liste rangée d'est en ouest : Haut-Lac (Valais) en premier */
MZ.map(function (z, i) { return [z, i]; }).sort(function (a, b) { return (a[1] === 6 ? -1 : b[1] === 6 ? 1 : 0) || MZC[b[1]][1] - MZC[a[1]][1]; }) /* Le Bouveret – Saint-Gingolph (Valais) en tête */.forEach(function (x) { var o = el("option", 0, x[0]); o.value = "z" + x[1]; $("mZone").appendChild(o); });
function mzNear(la, lo) { var b = 0, bd = 1e9; MZC.forEach(function (c, i) { var d = Math.pow(c[0] - la, 2) + Math.pow((c[1] - lo) * 0.69, 2); if (d < bd) { bd = d; b = i; } }); return "z" + b; }
/* zone par défaut : position du téléphone (si déjà autorisée), sinon port d'attache ; un choix fait à la main est gardé 3 heures */
function mzAuto() {
  var man = ls("nc-mzone"), mt = +ls("nc-mzone-t") || 0; if (man && Date.now() - mt < 3 * 36e5) { $("mZone").value = man; return; }
  var p = me(), z = p && p.port ? Z.filter(function (x) { return x[0] === p.port; })[0] : null; if (z) $("mZone").value = mzNear(z[1], z[2]);
  try { if (navigator.permissions && navigator.geolocation) navigator.permissions.query({ name: "geolocation" }).then(function (st) { if (st.state === "granted") navigator.geolocation.getCurrentPosition(function (g) { posNote(g); if (!(+ls("nc-mzone-t") > Date.now() - 3 * 36e5)) $("mZone").value = mzNear(g.coords.latitude, g.coords.longitude); }, function () {}, { maximumAge: 6e5, timeout: 8000 }); }).catch(function () {}); } catch (e) {}
}
$("mZone").onchange = function () { ls("nc-mzone", this.value); ls("nc-mzone-t", String(Date.now())); };
$("mAdd").onclick = function () { /* zone vérifiée juste avant la photo */  pickPhoto("meteo-" + $("mZone").value, "Zone : " + $("mZone").options[$("mZone").selectedIndex].text); };
function renderMeteoFeed() {
  var F = $("mFeed"); F.textContent = ""; var lim = Date.now() - 48 * 36e5;
  var ps = PH.filter(function (p) { return p.k.indexOf("meteo-") === 0 && pub(p) && ts(p.t) > lim; }).slice(0, 15);
  if (!ps.length) { F.appendChild(el("p", "mu vide", "Personne n'a encore photographié le lac aujourd'hui. Partage la première photo !")); return; }
  ps.forEach(function (p) {
    var zi = +p.k.replace(/^meteo-z/, ""), zn = MZ[zi] || "Léman" /* déc. 2026 : slice(8) lisait toujours la zone 0 (Genève) */, c = el("div", "feed"), im = el("img"); im.loading = "lazy"; im.alt = p.c || "État du lac"; im.src = photoUrl(p.chemin); c.appendChild(im);
    var d = el("div"); d.appendChild(el("b", 0, zn)); if (p.c) d.appendChild(el("div", 0, p.c)); d.appendChild(el("span", "mu", nameOf(p.auteur) + " · " + ago(p.t))); c.appendChild(d);
    c.onclick = function () { gallery(zn, p.k, "Zone : " + zn); }; F.appendChild(c);
  });
}
var WINDS = LAC_BOITE.WINDS || [
  { n: "Bise", d: "NE", dirs: ["N", "NE", "E"], t: "Vent froid et sec du nord-est, souvent par beau temps. Il souffle sur tout le lac, fort surtout vers Genève, et lève des vagues courtes et creuses. Il peut durer plusieurs jours.", w: "Fort et durable" },
  { n: "Vent", d: "SO", dirs: ["SO", "O", "S"], t: "Le « vent » du sud-ouest arrive souvent avec le mauvais temps et la pluie. Il souffle fort sur le Grand-Lac, avec des vagues longues.", w: "Souvent annonciateur de pluie" },
  { n: "Joran", d: "NO", dirs: ["NO", "N", "O"], t: "Descend du Jura vers le lac, souvent brutalement, en fin de journée ou derrière un orage. Il peut passer du calme au coup de vent en quelques minutes.", w: "Soudain et dangereux" },
  { n: "Vaudaire", d: "SE", dirs: ["SE", "S", "E"], t: "Foehn qui sort de la vallée du Rhône et balaie le Haut-Lac (Villeneuve, Montreux, Le Bouveret). Chaud et très rafaleux.", w: "Rafales violentes" },
  { n: "Séchard", d: "NE", dirs: ["NE", "E"], t: "Brise légère du nord-est par beau temps, sur le Petit-Lac et le Grand-Lac. Agréable pour naviguer.", w: "" },
  { n: "Brises thermiques", d: "variable", dirs: [], t: "Par beau temps calme, des brises locales se lèvent l'après-midi (du lac vers la terre) et le soir (de la terre vers le lac). Elles restent faibles.", w: "" }];
WINDS.forEach(function (w, i) { var c = el("div", "card wind"); c.id = "w" + i; c.appendChild(el("span", "dir", w.d)); c.appendChild(el("b", 0, w.n)); c.appendChild(el("div", "mu", w.t)); if (w.w) c.appendChild(el("span", "wwarn", w.w)); $("mWinds").appendChild(c); });
["N", "NE", "E", "SE", "S", "SO", "O", "NO"].forEach(function (d) {
  var b = el("button", 0, d); b.onclick = function () {
    Array.prototype.forEach.call($("mRose").children, function (x) { x.classList.toggle("on", x === b); });
    var m = []; WINDS.forEach(function (w, i) { var hit = w.dirs.indexOf(d) >= 0; $("w" + i).classList.toggle("hl", hit); if (hit) m.push([w, i]); });
    $("mRes").textContent = m.length ? "Probablement : " + m.map(function (x) { return x[0].n; }).join(" ou ") + "." : "Pas de vent régional typique : sans doute une brise locale.";
    if (m[0]) $("w" + m[0][1]).scrollIntoView({ behavior: "smooth", block: "center" });
  }; $("mRose").appendChild(b);
});
var BF = [[0,0,.5,"Calme, lac miroir"],[1,1,3,"Rides"],[2,4,6,"Vaguelettes"],[3,7,10,"Petits moutons épars"],[4,11,16,"Moutons nombreux"],[5,17,21,"Vagues marquées : prudence"],[6,22,27,"Vent fort : petites embarcations à l'abri"],[7,28,33,"Grand frais : rester au port"],[8,34,40,"Coup de vent"],[9,41,47,"Fort coup de vent"]];
BF.forEach(function (r) { var tr = el("tr"); tr.appendChild(el("td", 0, r[0])); tr.appendChild(el("td", 0, r[0] === 0 ? "< 1" : r[1] + "–" + r[2])); tr.appendChild(el("td", 0, r[3])); $("mBf").tBodies[0].appendChild(tr); });
function conv() {
  var x = parseFloat($("mV").value), u = $("mU").value; if (isNaN(x) || x < 0) { $("mCv").textContent = ""; return; }
  var kn = u === "kn" ? x : u === "kmh" ? x / 1.852 : x * 1.94384, b = -1; for (var i = 0; i < BF.length; i++) if (kn < BF[i][2] + .5) { b = i; break; } if (b < 0) b = kn < 56 ? 10 : kn < 64 ? 11 : 12;
  $("mCv").textContent = kn.toFixed(1) + " nœuds · " + (kn * 1.852).toFixed(0) + " km/h · " + (kn / 1.94384).toFixed(1) + " m/s · force " + b;
  Array.prototype.forEach.call($("mBf").tBodies[0].rows, function (t, i) { t.classList.toggle("sel", i === b); });
}
$("mV").oninput = conv; $("mU").onchange = conv; conv();

/* ================= BALISES VENT & ALERTES ================= */
var BAL = LAC_BOITE.BAL;
var WX = null, wxLoading = false, wxH = 0, wxSel = null;
function dirTxt(d) { return ["N", "NE", "E", "SE", "S", "SO", "O", "NO"][Math.round(((d % 360) + 360) % 360 / 45) % 8]; }
function inDir(d, a, b) { return a <= b ? d >= a && d <= b : d >= a || d <= b; }
function knCol(k) { return k < 8 ? "var(--ok)" : k < 15 ? "var(--ac)" : k < 22 ? "var(--or)" : "var(--red)"; }
function hourTxt(t) { return new Date(t).getHours() + "h00"; }
function loadWind(force) {
  if (wxLoading) return; if (!force && WX && Date.now() - WX.at < 10 * 6e4) return;
  if (!WX) { try { var c = JSON.parse(ls("nc-wx") || "null"); if (c && Date.now() - c.at < 60 * 6e4 && c.st && c.st.length === BAL.length) { WX = c; wxRender(); } } catch (e) {} }
  wxLoading = true; loadBaro();
  var u = "https://api.open-meteo.com/v1/forecast?latitude=" + BAL.map(function (b) { return b.la; }).join(",") + "&longitude=" + BAL.map(function (b) { return b.lo; }).join(",") +
    "&current=wind_speed_10m,wind_direction_10m,wind_gusts_10m&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m&forecast_hours=13&wind_speed_unit=kn&timezone=Europe%2FZurich";
  fetch(u).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
    if (!Array.isArray(j)) j = [j];
    var st = j.map(function (d, i) {
      var h = d.hourly || {}, H = [];
      (h.time || []).forEach(function (t, k) { H.push({ t: t, s: h.wind_speed_10m[k], d: h.wind_direction_10m[k], g: h.wind_gusts_10m[k] }); });
      var c = d.current || {};
      return { now: { t: c.time, s: c.wind_speed_10m, d: c.wind_direction_10m, g: c.wind_gusts_10m }, H: H };
    });
    WX = { at: Date.now(), st: st }; ls("nc-wx", JSON.stringify(WX));
  }).catch(function () { if (!WX) WX = { err: 1, at: Date.now() - 9 * 6e4 }; }).then(function () { wxLoading = false; wxRender(); });
}
/* ================= BAROMÈTRE (9 déc. 2026) =================
   Pression au niveau de la mer au milieu du lac : 24 h passées + 12 h de prévision.
   Une chute de 3 hPa en 3 h = pression en baisse rapide ; 5 hPa en 3 h = chute brutale (coup de vent ou orage possible). */
var BARO = null, baroBusy = false;
function loadBaro() {
  if (baroBusy || (BARO && !BARO.err && Date.now() - BARO.at < 10 * 6e4)) return;
  if (!BARO) { try { var c = JSON.parse(ls("nc-baro") || "null"); if (c && c.p && Date.now() - c.at < 60 * 6e4) BARO = c; } catch (e) {} }
  baroBusy = true;
  fetch("https://api.open-meteo.com/v1/forecast?latitude=" + (LAC_BOITE.ctr || [46.445, 6.6]).join("&longitude=") + "&hourly=pressure_msl&past_hours=24&forecast_hours=13&timezone=Europe%2FZurich")
    .then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
      var h = j.hourly || {}; if (!h.time || !h.pressure_msl || h.time.length < 8) throw 0;
      BARO = { at: Date.now(), t: h.time, p: h.pressure_msl }; ls("nc-baro", JSON.stringify(BARO));
    }).catch(function () { if (!BARO) BARO = { err: 1, at: Date.now() }; }).then(function () { baroBusy = false; try { wxRender(); } catch (e) {} });
}
/* index de l'heure en cours dans la série */
function baroNow() { var n = Date.now(), k = -1; for (var i = 0; i < BARO.t.length; i++) { if (new Date(BARO.t[i]).getTime() <= n) k = i; else break; } return k; }
function baroCalc() {
  if (!BARO || BARO.err || !BARO.p) return null;
  var P = BARO.p, i0 = baroNow(); if (i0 < 3 || P[i0] == null || P[i0 - 3] == null) return null;
  var d3 = P[i0] - P[i0 - 3], al = null;
  /* première fenêtre de 3 h (en cours ou à venir, jusqu'à +12 h) où la pression perd au moins 3 hPa */
  for (var j = i0; j < P.length; j++) {
    if (P[j] == null || P[j - 3] == null) continue; var dr = P[j - 3] - P[j];
    if (dr >= 3) { if (!al) al = { j: j, drop: dr }; else al.drop = Math.max(al.drop, dr); }
    else if (al) break;
  }
  return { i0: i0, now: P[i0], d3: d3, al: al };
}
function baroTrend(d) { return d <= -5 ? ["red", "Chute brutale"] : d <= -3 ? ["or", "Baisse rapide"] : d <= -1 ? ["mid", "En baisse"] : d < 1 ? ["ok", "Stable"] : d < 3 ? ["ok", "En hausse"] : ["ok", "Hausse rapide"]; }
/* ce que le baromètre annonce, en mots simples (27 déc. 2026) : flèche, mot, phrase */
function baroMots(b) {
  var d = b.d3, p = b.now; if (b.al && d > -3) return ["↘", L2("Va chuter", "Fällt bald"), L2("Dégradation à venir", "Verschlechterung in Sicht")];
  return d <= -5 ? ["↓", L2("Chute brutale", "Starker Abfall"), L2("Coup de vent ou orage possible", "Sturm oder Gewitter möglich")]
    : d <= -3 ? ["↘", L2("Baisse vite", "Fällt schnell"), L2("Le temps se dégrade", "Das Wetter verschlechtert sich")]
    : d <= -1 ? ["↘", L2("En baisse", "Fällt"), L2("Le temps peut changer", "Das Wetter kann umschlagen")]
    : d >= 3 ? ["↗", L2("Monte vite", "Steigt schnell"), L2("Mieux, mais du vent possible", "Besser, aber Wind möglich")]
    : d >= 1 ? ["↗", L2("En hausse", "Steigt"), L2("Plutôt signe d'amélioration", "Eher Besserung in Sicht")]
    : ["→", L2("Stable", "Stabil"), p < 1005 ? L2("Pression basse, temps instable", "Tiefer Druck, unbeständig") : L2("Pas de changement en vue", "Keine Änderung in Sicht")];
}
function baroAlert() {
  var b = baroCalc(); if (!b || !b.al) return null;
  var lv = b.al.drop >= 5 ? 2 : 1, dr = String(Math.round(b.al.drop * 10) / 10).replace(".", ","), when = b.al.j - 3 <= b.i0 ? "en ce moment" : "vers " + hourTxt(BARO.t[b.al.j - 3]);
  return { k: "pression", h: Math.max(0, b.al.j - 3 - b.i0), lv: lv, t: (lv === 2 ? "Chute brutale de la pression " : "Pression en baisse rapide ") + when,
    d: "Le baromètre perd " + dr + " hPa en 3 heures. C'est souvent le signe qu'un coup de vent ou un orage arrive : préparez le retour au port. Sur le Léman, la bise et le joran peuvent aussi se lever sans chute de pression : regardez aussi les balises vent." };
}
function baroRender() {
  var B = $("wxBaro"); if (!B) return; B.textContent = "";
  if (!BARO) { B.appendChild(skel(2, "Chargement du baromètre")); return; }
  var b = baroCalc();
  if (!b) { B.appendChild(el("p", "mu", "Baromètre indisponible pour le moment.")); return; }
  var tr = baroTrend(b.d3), c = el("div", "card baro" + (b.al ? (b.al.drop >= 5 ? " red" : " or") : ""));
  var bm = baroMots(b), mo = el("div", "baro-mo"), mt = el("div"); mo.appendChild(el("span", "baro-fl " + tr[0], bm[0])); mt.appendChild(el("b", 0, bm[1])); mt.appendChild(el("span", 0, bm[2])); mo.appendChild(mt); c.appendChild(mo);
  var top = el("div", "baro-top"), v = el("div", "baro-v"); v.appendChild(el("b", 0, String(Math.round(b.now))));
  v.appendChild(el("span", 0, "hPa")); top.appendChild(v);
  var r = el("div", "baro-r");
  r.appendChild(el("span", "mu", "Sur 3 h : " + (b.d3 > 0 ? "+" : b.d3 < 0 ? "−" : "") + String(Math.abs(Math.round(b.d3 * 10) / 10)).replace(".", ",") + " hPa")); top.appendChild(r); c.appendChild(top);
  /* courbe : 24 h passées (trait plein) puis 12 h de prévision (pointillé) */
  var P = BARO.p, n = P.length, mn = 1e9, mx = -1e9; P.forEach(function (x) { if (x != null) { mn = Math.min(mn, x); mx = Math.max(mx, x); } });
  if (mx - mn < 6) { var m = (mx + mn) / 2; mn = m - 3; mx = m + 3; }
  var W = 300, H = 40, X = function (i) { return (i / (n - 1) * W).toFixed(1); }, Y = function (x) { return (4 + (mx - x) / (mx - mn) * (H - 8)).toFixed(1); };
  var s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "0 0 " + W + " " + H); s.setAttribute("class", "baro-c"); s.setAttribute("role", "img"); s.setAttribute("aria-label", "Courbe de la pression sur 36 heures");
  var past = [], fut = []; P.forEach(function (x, i) { if (x == null) return; var pt = X(i) + "," + Y(x); if (i <= b.i0) past.push(pt); if (i >= b.i0) fut.push(pt); });
  if (b.al) svgEl("rect", { x: X(b.al.j - 3), y: 0, width: Math.max(4, X(b.al.j) - X(b.al.j - 3)), height: H, class: "baro-z" }, s);
  svgEl("polyline", { points: past.join(" "), class: "baro-l" }, s);
  svgEl("polyline", { points: fut.join(" "), class: "baro-l f" }, s);
  svgEl("line", { x1: X(b.i0), x2: X(b.i0), y1: 0, y2: H, class: "baro-n" }, s);
  svgEl("circle", { cx: X(b.i0), cy: Y(b.now), r: 3.5, class: "baro-d" }, s);
  c.appendChild(s);
  var lg = el("div", "baro-lg"); lg.appendChild(el("span", 0, "Hier")); var lm = el("span", "baro-m", "Maintenant"); lm.style.left = (b.i0 / (n - 1) * 100).toFixed(1) + "%"; lg.appendChild(lm); lg.appendChild(el("span", 0, "+12 h")); c.appendChild(lg);
  if (b.al) { var a = baroAlert(); c.appendChild(el("b", "baro-at", a.t)); c.appendChild(el("div", "mu", a.d)); c.appendChild(el("div", "wx-off", "Prévision Nauticonnect. Une chute de 3 hPa en 3 h est un signal d'alerte, 5 hPa une chute brutale.")); }
  var ai = el("div", "baro-ai"); [["↘", L2("Il baisse : le temps se gâte. Plus c'est rapide, plus il faut se méfier.", "Er fällt: Das Wetter wird schlechter. Je schneller, desto mehr Vorsicht.")], ["→", L2("Il est stable : pas de changement en vue.", "Er ist stabil: keine Änderung in Sicht.")], ["↗", L2("Il monte : le temps s'améliore.", "Er steigt: Das Wetter wird besser.")]].forEach(function (x) { var y = el("div"); y.appendChild(el("b", 0, x[0])); y.appendChild(el("span", 0, x[1])); ai.appendChild(y); });
  ai.appendChild(el("p", "mu", L2("Attention : la bise et le joran peuvent souffler même s'il est stable. Regardez toujours le vent aussi.", "Achtung: Bise und Joran können auch bei stabilem Druck wehen. Schauen Sie immer auch auf den Wind."))); c.appendChild(ai);
  B.appendChild(c);
}
/* valeur d'une balise à l'échéance h (0 = maintenant, sinon +h heures) */
function wxAt(i, h) { var s = WX.st[i]; if (!h) return s.now; var nowT = new Date(s.now.t || Date.now()).getTime(); for (var k = 0; k < s.H.length; k++) if (new Date(s.H[k].t).getTime() >= nowT + h * 36e5 - 18e5) return s.H[k]; return s.now; }
/* verdict simple pour paddle / kayak selon le vent moyen et les rafales (nœuds) */
function pdVerdict(v) { var s = v.s || 0, g = Math.max(v.g || 0, s); return s <= 7 && g <= 11 ? ["ok", "Paddle : idéal"] : s <= 11 && g <= 16 ? ["mid", "Paddle : prudence"] : ["no", "Paddle : déconseillé"]; }
/* jamais « idéal » juste avant un coup de vent : alerte sur le lac, ou « déconseillé » à cette balise, dans les 3 heures suivantes (2 janv. 2027) */
function pdProche(h) { var A = []; try { A = wxAlertsCalc(h, h + 3); } catch (e) {} return A.length > 0; }
function pdBalise(i, h, al) {
  var p = pdVerdict(wxAt(i, h)); if (p[0] !== "ok") return p;
  for (var k = h; k <= h + 3 && k <= 12 && !al; k++) if (pdVerdict(wxAt(i, k))[0] === "no") al = true;
  return al ? ["mid", "Paddle : prudence"] : p;
}
/* de, a : heures regardées (0 à 12 par défaut) */
function wxAlertsCalc(de, a) {
  de = de || 0; a = a == null ? 12 : Math.min(a, 12);
  var A = []; if (!WX || !WX.st) return A;
  function scan(test) { /* première échéance (0..12 h) où la règle se déclenche */
    for (var h = de; h <= a; h++) { var hit = []; BAL.forEach(function (b, i) { var v = wxAt(i, h); if (v && v.s != null && test(b, v)) hit.push([b, v]); }); if (hit.length) return { h: h, hit: hit, t: wxAt(0, h).t }; } return null;
  }
  function maxG(r) { return Math.round(Math.max.apply(null, r.hit.map(function (x) { return x[1].g; }))); }
  function when(r) { return r.h === 0 ? "en ce moment" : "vers " + hourTxt(r.t); }
  function where(r) { var n = r.hit.map(function (x) { return x[0].n; }); return n.slice(0, 3).join(", ") + (n.length > 3 ? "…" : ""); }
  var v = scan(function (b, x) { return b.z === "haut" && inDir(x.d, 100, 210) && (x.g >= 18 || x.s >= 12); });
  if (v) { var g = maxG(v); A.push({ hit: v.hit, k: "vaudaire", lv: g >= 30 ? 2 : 1, t: "Alerte vaudaire " + when(v), d: "Foehn du sud-est sur le Haut-Lac (" + where(v) + "), rafales jusqu'à " + g + " nœuds. Vent chaud qui arrive brutalement par rafales : attention aux amarres et au retour au port." }); }
  var bi = scan(function (b, x) { return inDir(x.d, 20, 95) && x.s >= 12; });
  if (bi && bi.hit.length >= 3) { var g2 = maxG(bi); A.push({ hit: bi.hit, k: "bise", lv: g2 >= 30 ? 2 : 1, t: "Bise " + when(bi), d: "Vent du nord-est (" + where(bi) + "), rafales jusqu'à " + g2 + " nœuds. Vagues courtes et creuses, surtout vers Genève." }); }
  var jo = scan(function (b, x) { return (b.z === "nord" || b.z === "petit" || b.z === "large") && inDir(x.d, 280, 350) && x.g >= 20; });
  if (jo) { var g3 = maxG(jo); A.push({ hit: jo.hit, k: "joran", lv: g3 >= 30 ? 2 : 1, t: "Joran possible " + when(jo), d: "Vent du nord-ouest qui descend du Jura (" + where(jo) + "), rafales jusqu'à " + g3 + " nœuds. Il peut se lever en quelques minutes." }); }
  var so = scan(function (b, x) { return inDir(x.d, 200, 265) && x.s >= 15; });
  if (so && so.hit.length >= 2) { var g4 = maxG(so); A.push({ hit: so.hit, k: "vent", lv: g4 >= 30 ? 2 : 1, t: "Vent du sud-ouest " + when(so), d: "Le « vent » souffle fort sur le Grand-Lac (" + where(so) + "), rafales jusqu'à " + g4 + " nœuds, souvent avec la pluie." }); }
  var cov = {}; [v, bi, jo, so].forEach(function (r) { if (r) r.hit.forEach(function (x) { cov[x[0].id] = 1; }); });
  var cv = scan(function (b, x) { return x.g >= 25 && !cov[b.id]; });
  if (cv) { var g5 = maxG(cv); A.push({ hit: cv.hit, k: "fort", lv: g5 >= 34 ? 2 : 1, t: (g5 >= 34 ? "Rafales de tempête prévues " : "Coup de vent prévu ") + when(cv), d: "Rafales jusqu'à " + g5 + " nœuds (" + where(cv) + "). Petites embarcations : restez au port ou près de la rive." }); }
  try { var ba = baroAlert(); if (ba && ba.h <= a && ba.h + 3 >= de) A.push(ba); } catch (e) {}
  return A.sort(function (a, b) { return b.lv - a.lv; });
}
/* ================= INSTRUMENTS (25 déc. 2026) =================
   Haut de la page Météo : le ciel, le vent, le baromètre, le niveau, l'air et l'eau au port d'attache, puis les 3 prochains jours.
   Aucune donnée nouvelle à part le ciel (Open-Meteo, modèle MétéoSuisse) : le reste vient des balises, du baromètre et du lac. */
var CIEL = null, cielBusy = false, insOpen = "", insVentO = false;
function L2(fr, de) { return DE_ ? de : fr; }
function cielPort() { var pn = portMoi(), f = function (n) { return Z.filter(function (q) { return q[0] === n; })[0]; }; return f(pn) || f("Le Bouveret"); }
function cielTxt(c, jour) {
  var k = c === 0 ? "clair" : c <= 2 ? "eclair" : c === 3 ? "couvert" : c <= 48 ? "brouillard" : c <= 57 ? "bruine" : c <= 67 || (c >= 80 && c <= 82) ? "pluie" : c <= 77 || c === 85 || c === 86 ? "neige" : "orage";
  var T = { clair: jour ? ["Soleil", "Sonnig"] : ["Ciel clair", "Klar"], eclair: jour ? ["Soleil et nuages", "Sonne und Wolken"] : ["Quelques nuages", "Leicht bewölkt"], couvert: ["Couvert", "Bedeckt"], brouillard: ["Brouillard", "Nebel"], bruine: ["Bruine", "Nieselregen"], pluie: ["Pluie", "Regen"], neige: ["Neige", "Schnee"], orage: ["Orages", "Gewitter"] };
  return { k: k, t: T[k][DE_ ? 1 : 0] };
}
function cielIco(k, jour) {
  var s = svgEl("svg", { viewBox: "0 0 24 24", "aria-hidden": "true" }, document.createDocumentFragment()), p = function (c, d) { svgEl("path", { "class": c, d: d }, s); }, N = "M7 17.5a3.8 3.8 0 0 1-.3-7.6 5.3 5.3 0 0 1 10.3 1.2 3.2 3.2 0 0 1 .2 6.4z", H = "M7 13.5a3.6 3.6 0 0 1-.3-7.2 5.2 5.2 0 0 1 10.2 1.1 3 3 0 0 1 .2 6.1z";
  if (k === "clair") p("so", jour ? "M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 2v2.2M12 19.8V22M2 12h2.2M19.8 12H22M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6" : "M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z");
  else if (k === "eclair") { p("so", jour ? "M13.2 6.2a3.6 3.6 0 0 1 6.3 3.4M16.4 1.8v1.6M22.2 7.6h-1.6M20.5 3.5l-1.2 1.2M12.3 3.5l1.2 1.2" : "M13.4 5.6a4 4 0 0 0 6.4 4.2 4.6 4.6 0 0 0-4-6.6"); svgEl("path", { "class": "nu", d: N, transform: "translate(-1.5 2.5)" }, s); }
  else if (k === "couvert") p("nu", N);
  else if (k === "brouillard") { p("nu", H); p("nu", "M4 17h16M7 20.5h10"); }
  else { p("nu", H); p(k === "orage" ? "so" : "pl", k === "orage" ? "M12.5 14.5l-2.5 4h4l-2.5 4" : k === "neige" ? "M8 17.5v.01M12 17.5v.01M16 17.5v.01M10 21v.01M14 21v.01" : k === "bruine" ? "M8.5 17l-.5 1.5M12.5 17l-.5 1.5M16.5 17l-.5 1.5" : "M8.5 16.5L7 20.5M12.5 16.5L11 20.5M16.5 16.5L15 20.5"); }
  return s;
}
function cielLoad() {
  var z = cielPort(); if (!$("insCiel") || cielBusy || !z) return;
  if (!CIEL || CIEL.err) { try { var c = JSON.parse(ls("nc-ciel") || "null"); if (c && c.pn === z[0] && Date.now() - c.at < 60 * 6e4) CIEL = c; } catch (e) {} }
  if (CIEL && !CIEL.err && CIEL.pn === z[0] && Date.now() - CIEL.at < 15 * 6e4) { insRender(); return; }
  cielBusy = true;
  fetch("https://api.open-meteo.com/v1/forecast?latitude=" + z[1] + "&longitude=" + z[2] + "&current=temperature_2m,apparent_temperature,weather_code,is_day&hourly=temperature_2m,weather_code,is_day,precipitation&forecast_hours=16&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max&forecast_days=4&wind_speed_unit=kn&timezone=Europe%2FZurich")
    .then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { if (!j.current || !j.hourly || !j.daily) throw 0; CIEL = { at: Date.now(), pn: z[0], j: j }; ls("nc-ciel", JSON.stringify(CIEL)); })
    .catch(function () { if (!CIEL || CIEL.pn !== z[0]) CIEL = { err: 1, at: 0 }; }).then(function () { cielBusy = false; insRender(); });
}
function insCiel() { var z = cielPort(); return CIEL && !CIEL.err && z && CIEL.pn === z[0] && Date.now() - CIEL.at < 3 * 36e5 ? CIEL.j : null; }
function insBal() { /* balise la plus proche du port d'attache */
  var z = cielPort(), best = -1, bd = 1e9; if (!z || !WX || !WX.st) return -1;
  BAL.forEach(function (b, i) { var d = Math.pow(b.la - z[1], 2) + Math.pow((b.lo - z[2]) * .69, 2); if (d < bd && WX.st[i] && WX.st[i].now && WX.st[i].now.s != null) { bd = d; best = i; } }); return best;
}
var INS_D = { fr: ["du nord", "du nord-est", "de l'est", "du sud-est", "du sud", "du sud-ouest", "de l'ouest", "du nord-ouest"], de: ["aus Nord", "aus Nordost", "aus Ost", "aus Südost", "aus Süd", "aus Südwest", "aus West", "aus Nordwest"] };
function insDir(d) { return INS_D[DE_ ? "de" : "fr"][Math.round(((d % 360) + 360) % 360 / 45) % 8]; }
function insBf(k) { var B = [1, 4, 7, 11, 17, 22, 28, 34, 41, 48, 56, 64], i = 0; while (i < 12 && k >= B[i]) i++; return i; }
function insTxt(g, s, at) { var t = svgEl("text", at, g); t.textContent = s; return t; }
function insMm(v) { return (v < 10 ? Math.round(v * 10) / 10 : Math.round(v)).toString().replace(".", ",") + " mm"; }
function insHead(D, t) { D.textContent = ""; D.appendChild(el("h2", "ins-h", t)); }
function insRender() {
  var S = $("insSub"); if (!S) return; var z = cielPort(), pn = z ? z[0].replace(/ \((F|CH)\)$/, "") : "", at = WX && WX.st ? WX.at : 0, mn = at ? Math.round((Date.now() - at) / 6e4) : -1;
  S.textContent = pn + (mn < 0 ? "" : " · " + (mn < 1 ? L2("à l'instant", "gerade eben") : mn < 60 ? L2("il y a " + mn + " min", "vor " + mn + " Min.") : L2("il y a " + Math.round(mn / 60) + " h", "vor " + Math.round(mn / 60) + " Std.")));
  [insDrawCiel, insDrawVent, insDrawG, insDrawJours, insDrawMap].forEach(function (f) { try { f(); } catch (e) { if (window.console) console.warn("instruments", e); } });
  $("insSrc").textContent = L2("Prévision Nauticonnect : modèle MétéoSuisse via Open-Meteo, eau Alplakes (Eawag), niveau OFEV. Sur le lac, ce sont les feux d'avis de tempête qui font foi.", "Prognose Nauticonnect: Modell MeteoSchweiz via Open-Meteo, Wasser Alplakes (Eawag), Pegel BAFU. Auf dem See gelten die Sturmwarnleuchten.");
}
function insDrawCiel() {
  var D = $("insCiel"), j = insCiel(); if (!j) { if (CIEL && !cielBusy) D.hidden = true; return; } D.hidden = false; D.textContent = "";
  var c = j.current, x = cielTxt(c.weather_code, c.is_day), n = el("div", "ciel-n"), t = el("div"); n.appendChild(cielIco(x.k, c.is_day)); t.appendChild(el("b", 0, Math.round(c.temperature_2m) + "°")); t.appendChild(el("span", 0, x.t)); n.appendChild(t); D.appendChild(n);
  var h = el("div", "ciel-h"), q = j.hourly, k0 = 0, i; while (k0 < q.time.length - 1 && new Date(q.time[k0 + 1]).getTime() <= Date.now()) k0++;
  for (var n5 = 1; n5 <= 5; n5++) { i = k0 + n5 * 3; if (i >= q.time.length) break; var pr = (q.precipitation || []).slice(i - 2, i + 1).reduce(function (a, b) { return a + (b || 0); }, 0), y = cielTxt(pr >= .1 ? Math.max.apply(null, q.weather_code.slice(i - 2, i + 1)) : q.weather_code[i], q.is_day[i]), e = el("div"); e.setAttribute("aria-label", y.t); e.appendChild(el("small", 0, +q.time[i].slice(11, 13) + (DE_ ? " Uhr" : " h"))); e.appendChild(cielIco(y.k, q.is_day[i])); e.appendChild(el("b", 0, Math.round(q.temperature_2m[i]) + "°")); e.appendChild(el("i", 0, pr >= .1 ? insMm(pr) : "")); h.appendChild(e); }
  D.appendChild(h);
}
function insDrawVent() {
  var D = $("insVent"), b = insBal(); if (b < 0) { D.hidden = !!(WX && WX.err); return; } D.hidden = false;
  var v = WX.st[b].now, s = Math.round(v.s || 0), g = Math.round(Math.max(v.g || 0, v.s || 0));
  insHead(D, L2("Vent · ", "Wind · ") + BAL[b].n);
  var R = el("div", "ins-v"), V = svgEl("svg", { viewBox: "0 0 150 150", role: "img", "aria-label": L2("Vent ", "Wind ") + (s ? insDir(v.d) + ", " : "") + s + L2(" nœuds", " Knoten") }, R);
  svgEl("circle", { cx: 75, cy: 75, r: 72, "class": "ro" }, V); svgEl("circle", { cx: 75, cy: 75, r: 50, "class": "rp" }, V);
  [["N", 75, 20], [DE_ ? "O" : "E", 134, 80], ["S", 75, 141], [DE_ ? "W" : "O", 16, 80]].forEach(function (p) { insTxt(V, p[0], { x: p[1], y: p[2], "text-anchor": "middle" }); });
  if (s && v.d != null) { var a = svgEl("g", { transform: "rotate(" + Math.round((v.d + 180) % 360) + " 75 75)" }, V), f = svgEl("path", { d: "M75 28 L91 82 L75 73 L59 82Z" }, a); f.style.fill = insCol(s); svgEl("path", { d: "M75 73V120", "class": "rq" }, a); }
  var t = el("div", "ins-vt"), l = el("div", "ins-big"); l.appendChild(el("b", 0, String(s))); l.appendChild(el("span", 0, L2(s > 1 ? "nœuds" : "nœud", "Knoten"))); t.appendChild(l);
  if (s && v.d != null) t.appendChild(el("span", "ins-d", L2("Vent ", "Wind ") + insDir(v.d)));
  t.appendChild(el("span", g >= 15 ? "ins-r" : "mu", L2("Rafales ", "Böen ") + g + L2(" nœuds · ", " Knoten · ") + Math.round(g * 1.852) + " km/h"));
  t.appendChild(el("span", "mu", Math.round((v.s || 0) * 1.852) + L2(" km/h · force ", " km/h · Stärke ") + insBf(s) + " Beaufort")); R.appendChild(t); D.appendChild(R);
  var H = WX.st[b].H.filter(function (q) { return new Date(q.t).getTime() > Date.now() - 36e5 && q.s != null; }).slice(0, 12); if (H.length < 6) return;
  /* calme (moins de 10 nœuds, rafales sous 15) : une seule ligne, le graphique s'ouvre au toucher (27 déc. 2026) */
  var hS = 0, hG = 0, hQ = H[0]; H.forEach(function (q) { var y = Math.max(q.g || 0, q.s); if (q.s > hS) hS = q.s; if (y > hG) { hG = y; hQ = q; } });
  var hh_ = function (q) { return new Date(q.t).getHours() + (DE_ ? " Uhr" : " h"); }, calme = hS < 10 && hG < 15, T12 = el(calme ? "button" : "div", "ins-12" + (calme ? " c" : "")), tl = el("span");
  tl.appendChild(el("b", 0, calme ? L2("Calme jusqu'à ", "Ruhig bis ") + hh_(H[H.length - 1]) : L2("Les 12 prochaines heures", "Die nächsten 12 Stunden")));
  tl.appendChild(el("span", "mu", calme ? L2("Rafales " + Math.round(hG) + " nœuds au plus", "Böen höchstens " + Math.round(hG) + " Knoten") : L2("Le plus fort : rafales " + Math.round(hG) + " nœuds vers ", "Am stärksten: Böen " + Math.round(hG) + " Knoten gegen ") + hh_(hQ))); T12.appendChild(tl);
  if (calme) { T12.type = "button"; T12.setAttribute("aria-expanded", insVentO ? "true" : "false"); T12.appendChild(el("em", 0, insVentO ? L2("Fermer", "Schliessen") : L2("Détails ›", "Details ›"))); T12.onclick = function () { insVentO = !insVentO; insDrawVent(); }; }
  D.appendChild(T12); if (calme && !insVentO) return;
  var mx = Math.max(15, hG), G = svgEl("svg", { viewBox: "0 0 330 76", role: "img", "class": "ins-b", "aria-label": L2("Vent maximal prévu : ", "Höchster Wind: ") + Math.round(Math.max.apply(null, H.map(function (q) { return q.s; }))) + L2(" nœuds", " Knoten") }, D), w = 330 / H.length;
  H.forEach(function (q, i) { var x = i * w + 5, hh = Math.max(2, q.s / mx * 48), gy = 54 - Math.max(q.g || 0, q.s) / mx * 48; var r = svgEl("rect", { x: x.toFixed(1), y: (54 - hh).toFixed(1), width: (w - 10).toFixed(1), height: hh.toFixed(1), rx: 3 }, G); r.style.fill = insCol(q.s); svgEl("line", { x1: x.toFixed(1), x2: (x + w - 10).toFixed(1), y1: gy.toFixed(1), y2: gy.toFixed(1) }, G); if (i % 3 === 0) insTxt(G, new Date(q.t).getHours() + " h", { x: (x + (w - 10) / 2).toFixed(1), y: 72, "text-anchor": i ? "middle" : "middle" }); });
  D.appendChild(el("span", "mu", L2("Barre : vent · trait : rafales · orange dès 15", "Balken: Wind · Strich: Böen · orange ab 15")));
}
function insCol(k) { return k < 15 ? "var(--ac)" : k < 22 ? "var(--or)" : "var(--red)"; }
function insTile(k, t, v, u, s, cl) {
  var c = el(k ? "button" : "div", "card ins-c"); if (k) { c.type = "button"; c.setAttribute("aria-expanded", insOpen === k ? "true" : "false"); c.onclick = function () { insOpen = insOpen === k ? "" : k; insDrawG(); if (insOpen) setTimeout(function () { try { $(k === "baro" ? "insBaro" : "insEau").scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {} }, 40); }; }
  c.appendChild(el("span", "ins-h", t)); var b = el("span", "ins-n"); b.appendChild(el("b", 0, v)); if (u) b.appendChild(el("i", 0, u)); c.appendChild(b); c.appendChild(el("small", cl || 0, s)); if (k) c.appendChild(el("em", 0, insOpen === k ? L2("Fermer", "Schliessen") : L2("Détails ›", "Details ›"))); return c;
}
function insDrawG() {
  var G = $("insG"), b = baroCalc(), j = insCiel(), z = cielPort(), F = document.createDocumentFragment();
  if (b) { var tr = baroTrend(b.d3), bm = baroMots(b), bt = F.appendChild(insTile("baro", L2("Baromètre", "Barometer"), bm[0], bm[1], bm[2], tr[0] === "red" || tr[0] === "or" || b.al ? "ins-r" : 0)); bt.classList.add("insb"); }
  if (LAC && LAC.niveau) { var n = LAC.niveau, d = Math.round((n.m - n.moy) * 100); F.appendChild(insTile("", L2("Niveau du lac", "Seepegel"), n.m.toFixed(2).replace(".", ","), "m", (d === 0 ? L2("Dans la moyenne", "Im Durchschnitt") : (d > 0 ? "+" : "−") + Math.abs(d) + L2(" cm sur la moyenne", " cm zum Mittel")) + (Date.now() - ts(n.at) > 3 * 36e5 ? " · " + ago(n.at) : ""))); }
  if (j) F.appendChild(insTile("", L2("Air", "Luft"), String(Math.round(j.current.temperature_2m)), "°C", j.current.apparent_temperature != null ? L2("Ressenti ", "Gefühlt ") + Math.round(j.current.apparent_temperature) + "°" : ""));
  var T = LAC && LAC.temp || [], w = LAC_ID !== "leman" ? eauLac(z) : null; if (LAC_ID === "leman" && T.length && z) { var zn = z[2] > 6.75 ? "Haut-Lac" : z[2] < 6.36 ? "Petit-Lac" : "Grand-Lac", p1 = z[0].split(" ")[0]; w = T.filter(function (t) { return t.n && t.n.indexOf(p1) >= 0; })[0] || T.filter(function (t) { return t.n && t.n.indexOf(zn) >= 0; })[0] || T[0]; }
  if (w) F.appendChild(insTile("eau", L2("Eau", "Wasser"), String(w.t).replace(".", ","), "°C", String(w.n).split(" – ")[0]));
  G.textContent = ""; G.appendChild(F); G.hidden = !G.children.length;
  $("insBaro").hidden = !(b && (insOpen === "baro" || b.al)); $("insEau").hidden = !(w && insOpen === "eau"); /* pression qui chute : le détail reste ouvert */
}
function insDrawJours() {
  var D = $("insJours"), j = insCiel(); D.hidden = !j; if (!j) return; insHead(D, L2("Les 3 prochains jours", "Die nächsten 3 Tage"));
  var g = el("div", "ins-j"), q = j.daily, J = DE_ ? ["So.", "Mo.", "Di.", "Mi.", "Do.", "Fr.", "Sa."] : ["Dim.", "Lun.", "Mar.", "Mer.", "Jeu.", "Ven.", "Sam."], td = new Date(); td = td.getFullYear() + "-" + ("0" + (td.getMonth() + 1)).slice(-2) + "-" + ("0" + td.getDate()).slice(-2);
  q.time.forEach(function (d, i) { if (d <= td || g.children.length > 2) return; var y = cielTxt(q.weather_code[i], 1), e = el("div"), w = q.wind_speed_10m_max ? Math.round(q.wind_speed_10m_max[i]) : null, p = q.precipitation_sum[i];
    e.appendChild(el("b", 0, J[new Date(d + "T12:00").getDay()])); e.appendChild(cielIco(y.k, 1)); e.appendChild(el("span", 0, y.t)); e.appendChild(el("b", 0, Math.round(q.temperature_2m_min[i]) + "° / " + Math.round(q.temperature_2m_max[i]) + "°")); if (w != null) e.appendChild(el("small", w >= 15 ? "ins-r" : 0, L2("vent ", "Wind ") + w + L2(" nd", " kn"))); if (p >= .1) e.appendChild(el("i", 0, insMm(p))); g.appendChild(e); });
  D.appendChild(g);
}
function insDrawMap() {
  var D = $("insMap"); if (!WX || !WX.st) { D.hidden = true; return; } D.hidden = false; D.textContent = ""; D.onclick = function () { lkOpen(); }; D.appendChild(el("span", "ins-h", L2("Vent sur le Léman", "Wind auf dem Léman")));
  var V = svgEl("svg", { viewBox: "20 0 390 250", "aria-hidden": "true" }, D), M = {}, P3 = SHORE.map(function (p) { return [X2(p[1]), Y2(p[0])]; }), x0 = Math.min.apply(null, P3.map(function (p) { return p[0]; })) - 10, y0 = Math.min.apply(null, P3.map(function (p) { return p[1]; })) - 8, A = [];
  V.setAttribute("viewBox", [x0, y0, Math.max.apply(null, P3.map(function (p) { return p[0]; })) + 10 - x0, Math.max.apply(null, P3.map(function (p) { return p[1]; })) + 8 - y0].map(Math.round).join(" "));
  svgEl("path", { d: "M" + P3.map(function (p) { return p[0].toFixed(0) + "," + p[1].toFixed(0); }).join(" L") + "Z", "class": "la" }, V);
  BAL.forEach(function (b, i) { var v = WX.st[i] && WX.st[i].now; if (!v || v.s == null) return; var k = lkZoneOf(b.la, b.lo); if (!M[k] || v.s > M[k]) M[k] = v.s; });
  [["petit", -4], ["grand", 0], ["haut", 0]].forEach(function (y) { var k = y[0], q = LKZ[k]; if (M[k] == null) return; var X = +X2(q.c[1]).toFixed(0), Y = +Y2(q.c[0]).toFixed(0), n = Math.round(M[k]), g = svgEl("g", { transform: "translate(" + X + "," + Y + ")" }, V), c = svgEl("circle", { r: 21 }, g); c.style.fill = insCol(n); insTxt(g, String(n), { y: 7, "text-anchor": "middle", "class": "k" }); A.push(q.n + " " + n); });
  D.setAttribute("aria-label", L2("Vent sur le Léman, en nœuds : ", "Wind auf dem Léman, in Knoten: ") + A.join(", ") + L2(". Ouvrir la carte", ". Karte öffnen"));
  D.appendChild(el("small", "mu", A.join(" · ") + L2(" nœuds · Carte ›", " Knoten · Karte ›")));
}
function arrow(g, d, k, sz) { /* flèche dans le sens où va le vent */
  var a = svgEl("g", { transform: "rotate(" + ((d + 180) % 360) + ")" }, g);
  svgEl("path", { d: "M0,-" + sz + " L" + (sz * .55) + "," + (sz * .5) + " L0," + (sz * .2) + " L-" + (sz * .55) + "," + (sz * .5) + "Z", style: "fill:" + knCol(k) + ";stroke:var(--card);stroke-width:1" }, a);
}
/* la vidéo qui va avec l'alerte (bise, vaudaire, joran, vent, coup de vent), si elle est déjà sortie */
function alVid(k) { var f = k === "fort" ? "feux-tempete" : k; return VIDS.filter(function (v) { return v.f === f && (!v.des || new Date() >= v.des); })[0]; }
var WX_OFF = "Prévision Nauticonnect. Sur le lac, ce sont les feux d'avis de tempête qui font foi.";
function wxRender() { try { bulShow(); } catch (e) {} try { condRender(); } catch (e) {} try { baroRender(); } catch (e) {} try { insRender(); } catch (e) {}
  var AL = $("wxAlerts"), hb = $("homeWind");
  if (!WX || WX.err || !WX.st) {
    if (AL) { AL.textContent = ""; AL.appendChild(WX && WX.err ? el("p", "mu", "Données de vent indisponibles (pas de connexion ?). Consultez MétéoSuisse dans « Sites météo ».") : skel(3, "Chargement des données de vent")); }
    hb.hidden = true; return;
  }
  var A = wxAlertsCalc();
  /* bandeau accueil */
  hb.textContent = "";
  if (A.length) { hb.hidden = false; hb.className = "card windbar" + (A[0].lv === 2 ? " red" : ""); var hi = el("span", "ic"); hi.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h8"/></svg>'; hb.appendChild(hi); var d = el("div"); d.appendChild(el("b", 0, A[0].t)); d.appendChild(el("span", "mu", "Prévision Nauticonnect · " + (A.length > 1 ? "+ " + (A.length - 1) + " autre" + (A.length > 2 ? "s" : "") + " alerte" + (A.length > 2 ? "s" : "") + " ›" : "voir les balises ›"))); hb.appendChild(d); }
  else hb.hidden = true;
  hb.onclick = function (e) { if (!A.length) return; e.preventDefault(); lkInline(A.map(lkFromCalc), 0); }; /* le bandeau rouge montre l'endroit sur la carte (20 déc. 2026) */
  try { var lk = $("lkFs"); if (lk && !lk.hidden) { if (LKI < 0) lkSet(); lkDraw(); } } catch (e) {} /* carte générale ouverte avant l'arrivée des balises */
  if (!AL) return;
  AL.textContent = "";
  if (!A.filter(function (a) { return a.k !== "pression"; }).length) { var c0 = el("div", "ins-ok"); c0.appendChild(el("i")); c0.appendChild(el("b", 0, "Pas de vent fort prévu")); c0.appendChild(el("span", 0, L2("12 prochaines heures", "nächste 12 Stunden"))); AL.appendChild(c0); }
  A.forEach(function (a, j) { if (a.k === "pression") return; var c = el("div", "card wxal" + (a.lv === 2 ? " red" : "")); c.appendChild(el("b", 0, a.t)); c.appendChild(el("div", "mu", a.d));
    var mb = el("button", "btn sm g lk-go", "Voir sur la carte"); mb.type = "button"; mb.onclick = function () { lkInline(A.map(lkFromCalc), j); }; var ab = el("div", "al-b"); ab.appendChild(mb);
    var vi = alVid(a.k); if (vi) { var vb = el("button", "btn sm g", a.k === "fort" ? (DE_ ? "Video: Warnleuchten" : "Vidéo : les feux") : DE_ ? "Video: " + vi.tde : "Vidéo : " + vi.t.charAt(0).toLowerCase() + vi.t.slice(1)); vb.type = "button"; vb.onclick = function () { vue("video:" + vi.f); playVid("videos/" + vi.f + ".mp4?v=2", "videos/" + vi.f + ".jpg", DE_ ? vi.tde : vi.t); }; ab.appendChild(vb); }
    c.appendChild(ab); c.appendChild(el("div", "wx-off", WX_OFF)); AL.appendChild(c); });
  /* échéances */
  var W = $("wxWhen"); W.textContent = "";
  [0, 3, 6, 9, 12].forEach(function (h) { var b = el("button", h === wxH ? "on" : "", h ? "+" + h + " h · " + hourTxt(wxAt(0, h).t) : "Maintenant"); b.onclick = function () { wxH = h; wxRender(); }; W.appendChild(b); });
  /* carte */
  var g = detailedLake($("wxMap"));
  Object.keys(LKZ).forEach(function (k) { var t = svgEl("text", { x: X2(LKZ[k].s[1]).toFixed(1), y: Y2(LKZ[k].s[0]).toFixed(1), "text-anchor": "middle", class: "lk-zt" }, g); t.textContent = LKZ[k].n; });
  BAL.forEach(function (b, i) {
    var v = wxAt(i, wxH); if (!v || v.s == null || b.hide) return;
    var n = svgEl("g", { class: "bal" + (b.id === wxSel ? " on" : ""), tabindex: 0, role: "button", "aria-label": b.n + " : " + Math.round(v.s) + " nœuds du " + dirTxt(v.d), transform: "translate(" + X2(b.lo).toFixed(1) + "," + Y2(b.la).toFixed(1) + ")" }, g);
    svgEl("circle", { class: "b", r: 13, style: "fill:var(--card);fill-opacity:.85" }, n);
    arrow(n, v.d, v.s, 9);
    var t = svgEl("text", { "text-anchor": "middle", y: 24 }, n); t.textContent = Math.round(v.s) + (v.g >= v.s + 5 ? "/" + Math.round(v.g) : "");
    n.onclick = function () { wxSel = b.id; wxRender(); var r = $("bl-" + b.id); if (r) r.scrollIntoView({ behavior: "smooth", block: "center" }); };
  });
  realMap($("wxMap"), function (m, LF) { lkLabels(m, LF); BAL.forEach(function (b, i) {
    var v = wxAt(i, wxH); if (!v || v.s == null || b.hide) return;
    var h = '<svg viewBox="-10 -10 20 20" width="18" height="18" aria-hidden="true"><g transform="rotate(' + Math.round((v.d + 180) % 360) + ')"><path d="M0,-9 L5,4.5 L0,1.8 L-5,4.5Z" style="fill:' + knCol(v.s) + '"/></g></svg><b>' + Math.round(v.s) + (v.g >= v.s + 5 ? "/" + Math.round(v.g) : "") + "</b>";
    rmPin(m, LF, b.la, b.lo, "rm-wind" + (b.id === wxSel ? " on" : ""), h, 34, function () { wxSel = b.id; wxRender(); var r = $("bl-" + b.id); if (r) r.scrollIntoView({ behavior: "smooth", block: "center" }); }, b.n);
  }); });
  /* liste */
  var L = $("wxList"), pdAl = pdProche(wxH); L.textContent = "";
  BAL.forEach(function (b, i) {
    var v = wxAt(i, wxH); if (!v || v.s == null) return;
    var c = el("div", "card wxrow" + (b.id === wxSel ? " on" : "")); c.id = "bl-" + b.id;
    var s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", "-14 -14 28 28"); s.setAttribute("width", 34); s.setAttribute("height", 34); arrow(s, v.d, v.s, 12); c.appendChild(s);
    var d = el("div"); d.appendChild(el("b", 0, b.n)); d.appendChild(el("span", "mu", "Du " + dirTxt(v.d) + " (" + Math.round(v.d) + "°)")); var pv = pdBalise(i, wxH, pdAl); d.appendChild(el("span", "pdv " + pv[0], pv[1])); c.appendChild(d);
    var k = el("div", "kn", Math.round(v.s) + " nd"); k.style.color = knCol(v.s); k.appendChild(el("small", 0, "rafales " + Math.round(v.g) + " nd")); c.appendChild(k);
    L.appendChild(c);
  });
  var mn = Math.round((Date.now() - WX.at) / 6e4);
  $("wxSrc").textContent = "Valeurs du modèle météo (Open-Meteo, modèle MétéoSuisse), mises à jour il y a " + (mn < 1 ? "moins d'une minute" : mn + " min") + ". Les rafales locales peuvent être plus fortes : fiez-vous toujours aux feux d'avis de tempête.";
}
loadWind(); setInterval(function () { if (!document.hidden) { loadWind(); if (cur() === "meteo") cielLoad(); } }, 15 * 6e4);
/* ===== carte du lac en plein écran (20 déc. 2026) =====
   Toucher une alerte (bandeau rouge, « Alertes météo en cours », notification, alerte de Météo) ou la petite carte de l'accueil
   ouvre le Léman en grand : la partie du lac concernée (Petit-Lac, Grand-Lac, Haut-Lac) est colorée et nommée,
   les balises ou ports touchés sont entourés. Une croix (ou le bouton retour du téléphone) referme la carte. */
/* c : nom au milieu de la partie colorée ; s : nom en petit, posé à côté des balises pour ne pas les cacher */
/* les trois parties du lac, découpées sur le contour du plan : Petit-Lac jusqu'à la ligne Promenthoux – Yvoire,
   Haut-Lac à l'est de la ligne Vevey – Saint-Gingolph */
var LKN = [46.471, 6.800], LKS = [46.397, 6.770];
var LKZ = LAC_BOITE.LKZ || {
  petit: { n: "Petit-Lac", c: [46.300, 6.205], s: [46.345, 6.120], p: SHORE.slice(0, 6).concat(SHORE.slice(28)) },
  grand: { n: "Grand-Lac", c: [46.440, 6.540], s: [46.415, 6.390], p: SHORE.slice(5, 15).concat([LKN, LKS]).concat(SHORE.slice(22, 29)) },
  haut: { n: "Haut-Lac", c: [46.425, 6.865], s: [46.343, 6.860], p: [LKN].concat(SHORE.slice(15, 22)).concat([LKS]) }
};
function lkZoneOf(la, lo) { return lo >= 6.775 ? "haut" : lo <= 6.29 ? "petit" : "grand"; }
/* lieux cités par les alertes du serveur (mêmes noms que le serveur) */
var LKPL = LAC_BOITE.LKPL;
function lkFind(txt) { /* lieux nommés dans un texte : lieux du serveur, balises, puis ports */
  var out = [], seen = {}; txt = String(txt || "");
  function add(n, g) { if (!g || seen[n]) return; seen[n] = 1; out.push([g[0], g[1], n]); }
  Object.keys(LKPL).forEach(function (n) { if (txt.indexOf(n) >= 0) add(n, LKPL[n]); });
  BAL.forEach(function (b) { if (txt.indexOf(b.n) >= 0) add(b.n, [b.la, b.lo]); });
  if (!out.length) PORTS.forEach(function (p) { if (txt.indexOf(p.n) >= 0) add(p.n, PGPS[p.id]); });
  /* nom court (« Vent sur Ouchy ») : on cherche aussi dans les noms complets des balises et des ports */
  if (!out.length && txt.length > 2 && txt.length < 40) { BAL.forEach(function (b) { if (b.n.indexOf(txt) >= 0) add(b.n, [b.la, b.lo]); }); if (!out.length) PORTS.forEach(function (p) { if (p.n.indexOf(txt) >= 0) add(txt, PGPS[p.id]); }); out = out.slice(0, 1); }
  return out;
}
/* alerte calculée dans l'appli (bandeau rouge, alertes de Météo) */
function lkFromCalc(a) {
  var pts = (a.hit || []).map(function (x) { return [x[0].la, x[0].lo, x[0].n]; });
  var z = a.k === "vaudaire" ? ["haut"] : a.k === "vent" ? ["grand"] : null;
  return { t: a.t, d: a.d, lv: a.lv, pts: pts, z: z, all: a.k === "pression" ? 1 : 0 };
}
/* alerte reçue du serveur (notification, « Alertes météo en cours ») : vaudaire, coup de vent, vent sur mon port, baromètre */
function lkFromSrv(k, titre, corps) {
  k = k || ""; titre = titre || ""; corps = corps || "";
  if (!k) k = /^Alerte vaudaire/.test(titre) ? "vaudaire" : /^Coup de vent/.test(titre) ? "coupdevent" : /^Vent sur /.test(titre) ? "vp" : /pression/i.test(titre) ? "pression" : "";
  var o = { t: titre, d: corps.replace(/^Prévision Nauticonnect · /, ""), lv: /vaudaire|coupdevent/.test(k) ? 2 : 1, pts: [], z: null };
  if (k === "vaudaire") { o.z = ["haut"]; o.pts = lkFind(corps); }
  else if (k === "coupdevent") { var m = / vers ([^.]+?)(?: vers \d+h00)?\./.exec(corps); o.pts = lkFind(m ? m[1] : corps); }
  else if (k.indexOf("vp") === 0) { var g = /^vp-(-?[\d.]+),(-?[\d.]+)/.exec(k), n = titre.replace(/^Vent sur /, ""); o.pts = g ? [[+g[1], +g[2], n]] : lkFind(n); }
  else if (k === "pression") o.all = 1;
  else o.pts = lkFind(titre + " " + corps);
  return o;
}
function lkZones(o) { if (!o) return []; if (o.z) return o.z; var z = []; o.pts.forEach(function (p) { var k = lkZoneOf(p[0], p[1]); if (z.indexOf(k) < 0) z.push(k); }); return z; }
function lkLabels(m, LF) { Object.keys(LKZ).forEach(function (k) { LF.marker(LKZ[k].s, { zIndexOffset: -1000, icon: LF.divIcon({ className: "lk-zl", html: "<span>" + LKZ[k].n + "</span>", iconSize: [110, 28], iconAnchor: [55, 14] }), interactive: false, keyboard: false }).addTo(m); }); }
var LKL = null, LKI = 0;
/* déc. 2026 : depuis une alerte, la carte s'ouvre d'abord en petit en haut de Météo, avec un bouton pour l'agrandir ;
   la petite carte de l'accueil, elle, s'ouvre directement en grand. En grand, la croix ramène à la carte en petit. */
var LKM = "", LKBK = 0, LKGO = 0;
function lkBox() {
  var c = $("lkFs"); if (c) return c;
  c = el("div", "lkfs"); c.id = "lkFs"; c.hidden = true; c.setAttribute("aria-label", "Carte du Léman");
  var hd = el("div", "lkfs-hd"); hd.appendChild(el("b", "lkfs-t"));
  var f = el("button", "lkfs-fs"); f.type = "button"; f.setAttribute("aria-label", "Agrandir la carte");
  f.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>'; f.onclick = lkFull; hd.appendChild(f);
  var x = el("button", "lkfs-x"); x.type = "button"; x.setAttribute("aria-label", "Fermer la carte");
  x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>'; x.onclick = lkClose; hd.appendChild(x); c.appendChild(hd);
  c.appendChild(el("div", "chips lkfs-ch"));
  var mb = el("div", "lkfs-m"), s = document.createElementNS(NS, "svg"); s.id = "lkMap"; s.setAttribute("class", "map"); s.setAttribute("role", "img"); s.setAttribute("aria-label", "Carte du Léman"); mb.appendChild(s); c.appendChild(mb);
  c.appendChild(el("div", "lkfs-b"));
  document.body.appendChild(c); return c;
}
function lkSet(L, i) {
  if (!L || !L.length) { var A = []; try { A = wxAlertsCalc().filter(function (a) { return a.k !== "pression"; }).map(lkFromCalc); } catch (e) {} LKL = A; LKI = -1; }
  else { LKL = L; LKI = i || 0; }
  if (RM && RM.lkMapL) RM.lkMapL._ncUser = 0;
}
function lkRefit() { [40, 300].forEach(function (d) { setTimeout(function () { var m = RM && RM.lkMapL; if (m) { m.invalidateSize(); if (m._ncFitFn && !m._ncUser) m._ncFitFn(); } }, d); }); }
/* alerte : carte en petit en haut de Météo */
function lkInline(L, i) {
  if (LKBK) { var aa = arguments; setTimeout(function () { LKBK = 0; lkInline.apply(null, aa); }, 80); return; }
  lkSet(L, i); LKM = "in";
  var c = lkBox(), h = $("lkHost"); if (c.classList.contains("full")) lkUnfull();
  if (h && c.parentNode !== h) h.appendChild(c);
  if (cur() !== "meteo") { LKGO = 1; location.hash = "#meteo"; }
  try { if (WXP) wxPane(null); } catch (e) {}
  setTimeout(function () { c.hidden = false; lkDraw(); lkRefit(); setTimeout(function () { try { c.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {} }, 250); }, 60);
}
/* petite carte de l'accueil : directement en grand */
function lkOpen(L, i) {
  if (LKBK) { var aa = arguments; setTimeout(function () { LKBK = 0; lkOpen.apply(null, aa); }, 80); return; }
  lkSet(L, i); LKM = "fs"; var c = lkBox(); c.hidden = false; lkFull(); lkDraw();
}
function lkFull() {
  var c = lkBox(); if (c.classList.contains("full")) return;
  if (c.parentNode !== document.body) document.body.appendChild(c);
  c.classList.add("full"); c.setAttribute("role", "dialog"); document.documentElement.classList.add("rn-noscroll");
  try { history.pushState({ nc: "lkfs" }, "", location.hash || "#"); } catch (e) {}
  lkRefit();
}
function lkUnfull() { /* sortie du grand écran : retour à la carte en petit dans Météo, ou fermeture si on venait de l'accueil */
  var c = $("lkFs"); if (!c || !c.classList.contains("full")) return;
  c.classList.remove("full"); c.removeAttribute("role"); document.documentElement.classList.remove("rn-noscroll");
  var h = $("lkHost");
  if (LKM === "in" && h && cur() === "meteo") { h.appendChild(c); lkRefit(); } else c.hidden = true;
}
function lkHide() { var c = $("lkFs"); if (!c) return; if (c.classList.contains("full")) { LKM = ""; lkUnfull(); } c.hidden = true; }
function lkClose() {
  var c = $("lkFs"); if (!c || c.hidden) return;
  if (!c.classList.contains("full")) { c.hidden = true; return; } /* croix de la carte en petit : on la range */
  if (history.state && history.state.nc === "lkfs") { LKBK = 1; lkUnfull(); history.back(); } else lkUnfull();
}
/* toucher une balise sur la carte : page « Balises vent », sur cette balise ; le retour ramène à la même carte (26 déc. 2026) */
var LKRET = "", LKRM = "";
function lkBack(on) { var b = document.querySelector('#v-meteo .wxp[data-wp="balises"] .wxp-x'); if (!b) return; b.parentNode.classList.toggle("lkb", !!on); b.textContent = on ? (DE_ ? "← Karte" : "← Carte") : (DE_ ? "← Wetter" : "← Météo"); }
function lkGoBal(id) {
  var c = lkBox(), full = c.classList.contains("full"), st = { wxp: "balises", lk: 1 };
  LKRET = full ? "fs" : "in"; LKRM = LKM; wxSel = id; wxH = 0;
  if (full) { c.classList.remove("full"); c.removeAttribute("role"); document.documentElement.classList.remove("rn-noscroll"); c.hidden = true; }
  var far = cur() !== "meteo";
  if (far) { location.hash = "#meteo"; try { history.replaceState(st, "", location.href); } catch (e) {} }
  else { try { history.pushState(st, "", location.href); } catch (e) {} }
  setTimeout(function () {
    if (cur() !== "meteo") return;
    wxPane("balises"); lkBack(true);
    setTimeout(function () { var r = $("bl-" + id); if (WXP === "balises" && r) r.scrollIntoView({ behavior: "smooth", block: "center" }); }, 480);
  }, far ? 80 : 0);
}
function lkReturn() { /* retour depuis la balise : la carte telle qu'on l'avait laissée */
  var c = lkBox(), m = LKRET; LKRET = ""; LKM = LKRM; lkBack(false);
  if (m === "fs") {
    if (c.parentNode !== document.body) document.body.appendChild(c);
    c.classList.add("full"); c.setAttribute("role", "dialog"); document.documentElement.classList.add("rn-noscroll"); c.hidden = false; lkRefit();
  } else if (m === "in") { c.hidden = false; lkRefit(); setTimeout(function () { try { c.scrollIntoView({ block: "start" }); } catch (e) {} }, 60); }
}
window.addEventListener("popstate", function () {
  LKBK = 0; var st = history.state, fs = st && st.nc === "lkfs";
  if (LKRET && !(st && st.wxp) && (LKRET === "in" ? cur() === "meteo" : fs)) { lkReturn(); return; }
  if (!fs) lkUnfull();
});
window.addEventListener("hashchange", function () { if (LKGO) { LKGO = 0; return; } var c = $("lkFs"); if (!c) return;
  if (c.classList.contains("full") && history.state && history.state.nc === "lkfs") return; /* carte rouverte par le bouton retour */
  if (cur() !== "meteo") { LKRET = ""; lkBack(false); }
  if (c.classList.contains("full")) lkUnfull(); if (cur() !== "meteo") c.hidden = true; });
document.addEventListener("keydown", function (e) { if (e.key === "Escape") lkClose(); });
function lkDraw() {
  var c = lkBox(), L = LKL || [], a = LKI >= 0 ? L[LKI] : null, de = DE_;
  /* zones à colorer : celle de l'alerte choisie, ou celles de toutes les alertes sur la vue générale */
  var hz = {}, pts = [], col = "var(--or)";
  (a ? [a] : L).forEach(function (o) { lkZones(o).forEach(function (z) { hz[z] = Math.max(hz[z] || 0, o.lv || 1); }); var one = (o.pts || []).length === 1; (o.pts || []).forEach(function (p) { pts.push([p[0], p[1], one ? p[2] : "", o.lv === 2]); }); });
  if (a && a.lv === 2) col = "var(--red)";
  c.querySelector(".lkfs-t").textContent = a ? a.t : de ? "Der Léman · Wind live" : "Le Léman · vent en direct";
  var ch = c.querySelector(".lkfs-ch"); ch.textContent = ""; ch.hidden = L.length < 2 && !(L.length === 1 && LKI < 0);
  if (!ch.hidden) {
    var b0 = el("button", LKI < 0 ? "on" : "", de ? "Ganzer See" : "Tout le lac"); b0.type = "button"; b0.onclick = function () { LKI = -1; lkDraw(); }; ch.appendChild(b0);
    L.forEach(function (o, j) { var b = el("button", j === LKI ? "on" : "", o.t); b.type = "button"; b.onclick = function () { LKI = j; if (RM && RM.lkMapL) RM.lkMapL._ncUser = 0; lkDraw(); }; ch.appendChild(b); });
  }
  var B = c.querySelector(".lkfs-b"); B.textContent = "";
  var zn = Object.keys(hz).map(function (z) { return LKZ[z].n; });
  if (a) { if (zn.length) B.appendChild(el("b", "lkfs-z", (de ? "Betroffen: " : "Zone concernée : ") + zn.join(", "))); else if (a.all) B.appendChild(el("b", "lkfs-z", de ? "Ganzer Léman" : "Tout le Léman")); if (a.d) B.appendChild(el("div", "mu", a.d)); }
  else B.appendChild(el("div", "mu", L.length ? (de ? "Rot oder orange: Seeteile mit einer Warnung. Tippen Sie oben auf eine Warnung." : "En couleur : les parties du lac où une alerte est en cours. Touchez une alerte en haut pour la voir seule.") : (de ? "Keine Sturmwarnung. Die drei Teile des Sees: Petit-Lac, Grand-Lac, Haut-Lac." : "Pas d'alerte vent en ce moment. Les trois parties du lac : Petit-Lac, Grand-Lac et Haut-Lac.")));
  B.appendChild(el("div", "wx-off", WX_OFF));
  if (cur() !== "meteo") { var gm = el("button", "btn sm g", de ? "Detailliertes Wetter" : "Voir la météo détaillée"); gm.type = "button"; gm.onclick = function () { lkHide(); location.hash = "#meteo"; }; B.appendChild(gm); }
  /* plan dessiné (secours sans réseau) */
  var s = $("lkMap"), g = detailedLake(s);
  Object.keys(LKZ).forEach(function (k) { var Z = LKZ[k];
    if (hz[k] || (a && a.all)) svgEl("path", { d: "M" + Z.p.map(function (p) { return X2(p[1]).toFixed(1) + "," + Y2(p[0]).toFixed(1); }).join(" L") + "Z", style: "fill:" + (hz[k] === 2 ? "var(--red)" : col) + ";fill-opacity:.3" }, g);
    var q = hz[k] ? Z.c : Z.s, t = svgEl("text", { x: X2(q[1]).toFixed(1), y: Y2(q[0]).toFixed(1), "text-anchor": "middle", class: "lk-zt" + (hz[k] ? " on" : "") }, g); t.textContent = Z.n; });
  pts.forEach(function (p) { svgEl("circle", { cx: X2(p[1]).toFixed(1), cy: Y2(p[0]).toFixed(1), r: 9, style: "fill:none;stroke:" + (p[3] ? "var(--red)" : "var(--or)") + ";stroke-width:3" }, g); });
  /* vraie carte */
  realMap(s, function (m, LF) {
    var bb = [];
    Object.keys(LKZ).forEach(function (k) { var Z = LKZ[k], on = hz[k] || (a && a.all);
      if (on) { var cc = hz[k] === 2 || (a && a.lv === 2) ? "#d62f2f" : "#e08a00"; LF.polygon(Z.p, { color: cc, weight: 2, dashArray: "6 5", fillColor: cc, fillOpacity: .28, interactive: false }).addTo(m); if (hz[k]) bb = bb.concat(Z.p); }
      LF.marker(hz[k] ? Z.c : Z.s, { zIndexOffset: hz[k] ? 500 : -1000, icon: LF.divIcon({ className: "lk-zl" + (hz[k] ? " on" + (hz[k] === 2 ? " red" : "") : ""), html: "<span>" + Z.n + "</span>", iconSize: [110, 28], iconAnchor: [55, 14] }), interactive: false, keyboard: false }).addTo(m);
    });
    if (WX && WX.st) BAL.forEach(function (b, i) { var v = wxAt(i, 0); if (!v || v.s == null || b.hide) return;
      var h = '<svg viewBox="-10 -10 20 20" width="18" height="18" aria-hidden="true"><g transform="rotate(' + Math.round((v.d + 180) % 360) + ')"><path d="M0,-9 L5,4.5 L0,1.8 L-5,4.5Z" style="fill:' + knCol(v.s) + '"/></g></svg><b>' + Math.round(v.s) + (v.g >= v.s + 5 ? "/" + Math.round(v.g) : "") + "</b>";
      rmPin(m, LF, b.la, b.lo, "rm-wind", h, 34, function () { lkGoBal(b.id); }, b.n); });
    pts.forEach(function (p) { LF.circleMarker([p[0], p[1]], { radius: 22, color: p[3] ? "#d62f2f" : "#e08a00", weight: 3, fill: false, interactive: false }).addTo(m); bb.push([p[0], p[1]]);
      if (p[2]) LF.marker([p[0], p[1]], { icon: LF.divIcon({ className: "lk-pn", html: "<span>" + p[2].replace(/</g, "") + "</span>", iconSize: [120, 20], iconAnchor: [60, -22] }), interactive: false, keyboard: false }).addTo(m); });
    return bb.length ? LF.latLngBounds(bb).pad(0.15) : null;
  });
}


/* ================= WEBCAMS ================= */
var CAMS = LAC_BOITE.CAMS;
/* déc. 2026 : les webcams viennent de la base (Nauti Gestion) ; la liste ci-dessus sert de secours */
function camsSet(rows) { if (!rows || !rows.length) return; CAMS = rows.filter(function (x) { return x.actif; }).sort(function (a, b) { return a.ordre - b.ordre; }).map(function (x) { var c = { id: x.code, n: x.nom, d: x.descr, la: x.la, lo: x.lo, u: x.url, s: x.source, k: x.genre }; if (x.dx != null) c.dx = x.dx; return c; }); }
try { camsSet(JSON.parse(localStorage.getItem("nc-webcams") || "null")); } catch (e) {}
var PORTXY = LAC_BOITE.PORTXY;
Object.keys(PGPS).forEach(function (k) { if (!PORTXY[k]) PORTXY[k] = PGPS[k]; });
var wcCur = null, wcPort = null;
function renderWebcams() {
  var g = detailedLake($("wcMap"));
  CAMS.forEach(function (c, i) {
    var n = svgEl("g", { class: "cam" + (c.id === wcCur ? " on" : ""), tabindex: 0, role: "button", "aria-label": c.n, transform: "translate(" + (X2(c.lo) + (c.dx || 0)).toFixed(1) + "," + Y2(c.la).toFixed(1) + ")" }, g);
    svgEl("circle", { r: 20, style: "fill:transparent" }, n); svgEl("circle", { class: "b", r: 11 }, n); var t = svgEl("text", { class: "num", "text-anchor": "middle", y: 4 }, n); t.textContent = i + 1;
    n.onclick = function () { wcPick(c.id, true); }; n.onkeydown = function (e) { if (e.key === "Enter") wcPick(c.id, true); };
  });
  realMap($("wcMap"), function (m, LF) { CAMS.forEach(function (c, i) { rmPin(m, LF, c.la, c.lo, "rm-num" + (c.id === wcCur ? " on" : ""), String(i + 1), 24, function () { wcPick(c.id, true); }, c.n); }); });
  var L = $("wcList"); L.textContent = "";
  CAMS.forEach(function (c, i) { var b = el("button", "item" + (c.id === wcCur ? " on" : "")), d = el("div"); b.appendChild(el("i", 0, i + 1)); d.appendChild(el("b", 0, c.n)); d.appendChild(el("span", "mu", c.k + " · " + c.s)); b.appendChild(d); b.onclick = function () { wcPick(c.id); window.scrollTo({ top: 0, behavior: "smooth" }); }; L.appendChild(b); });
  var c = CAMS.filter(function (x) { return x.id === wcCur; })[0] || CAMS[0], S = $("wcSel"); S.textContent = "";
  S.appendChild(el("b", 0, c.n)); S.lastChild.style.cssText = "font-size:18px;display:block"; S.appendChild(el("div", "mu", c.d)); S.appendChild(el("span", "pill", c.k + " · " + c.s));
  /* lien externe seulement : YouTube s'ouvre à part, la vidéo n'est pas intégrée dans l'appli (17 déc. 2026) */
  var a = el("a", "btn", /youtube\.com|youtu\.be/.test(c.u || "") ? "Voir sur YouTube" : "Voir la webcam"); a.href = c.u; a.target = "_blank"; a.rel = "noopener"; a.style.marginTop = "12px"; S.appendChild(a);
}
function wcPick(id, scroll) { wcCur = id; renderWebcams(); if (scroll) $("wcSel").scrollIntoView({ behavior: "smooth", block: "nearest" }); }
function wcFromHash() {
  var note = $("wcNote"), p = wcPort ? PORTXY[wcPort] : null; wcPort = null;
  if (!p) { note.hidden = true; if (!wcCur) wcCur = CAMS[0].id; return; }
  var best = null, bd = 1e9; CAMS.forEach(function (c) { var d = km(p[0], p[1], c.la, c.lo); if (d < bd) { bd = d; best = c; } });
  var pn = PORTS.filter(function (x) { return PORTXY[x.id] === p; })[0]; pn = pn ? pn.n : "ce port";
  note.hidden = false; note.textContent = (bd <= 12 ? "Webcam la plus proche de " : "Pas de webcam répertoriée près de ") + pn + (bd <= 12 ? " : " : ". La plus proche : ") + best.n + " (environ " + Math.max(1, Math.round(bd)) + " km).";
  wcCur = best.id;
}

/* ================= ESCALES ================= */
var RESTOS = LAC_BOITE.RESTOS;
/* les escales officielles viennent de la base (Nauti Gestion) ; RESTOS ne sert plus que de secours tant que la base n'a pas répondu */
var ES = (function () { try { return JSON.parse(localStorage.getItem(ESK) || "null"); } catch (e) { return null; } })();
function escList() {
  if (!ES || !ES.length) return RESTOS;
  return ES.filter(function (x) { return x.statut !== "ferme"; }).map(function (x) { return { id: x.code, n: x.nom, l: x.lieu, r: x.region, a: x.acces, la: x.la, lo: x.lo, d: (x.statut === "saison" ? "Fermé pour la saison. " : "") + x.descr, saison: x.statut === "saison" }; });
}
var ACC = { ponton: ["Ponton du restaurant", "pt"], port: ["Au port", "pt"], non: ["Pas d'accès bateau", ""] };
var RF = [["tous", "Tous"], ["offres", "Offres membres"], ["bateau", "Accès en bateau"], ["CH", "Rive suisse"], ["FR", "Rive française"], ["user", "Ajouts des membres"]], reFilt = "tous", reCur = null;
RF.forEach(function (f) { var b = el("button", 0, f[1]); b.dataset.k = f[0]; b.onclick = function () { reFilt = f[0]; renderRestos(); }; $("reChips").appendChild(b); });
var PLACES = LAC_BOITE.PLACES;
function placeOf(l) { var s = norm(l); for (var i = 0; i < PLACES.length; i++) if (s.indexOf(PLACES[i][0]) >= 0) return PLACES[i]; return null; }
function today() { return new Date().toISOString().slice(0, 10); }
function paActive(x) { return x.jusqu >= today(); }
function allRestos() {
  var on = PA.filter(function (x) { return paActive(x) || isAdmin; });
  var taken = {}; on.forEach(function (x) { if (paActive(x)) taken[norm(x.nom)] = 1; });
  var pa = on.map(function (x) { var p = placeOf(x.lieu), j = (x.id % 7) - 3, ok = x.la != null && x.lo != null; return { id: "p" + x.id, pa: x, n: x.nom, l: x.lieu, a: x.acces, d: x.descr, r: p ? p[3] : "", la: ok ? x.la : p ? p[1] + j * .0012 : null, lo: ok ? x.lo : p ? p[2] - j * .0018 : null }; });
  return pa.concat(escList().concat(RU.map(function (x) { var p = placeOf(x.lieu), j = (x.id % 7) - 3; var ok = x.la != null && x.lo != null; /* position exacte si l'admin l'a renseignée */ return { id: "u" + x.id, dbid: x.id, u: x.auteur, n: x.nom, l: x.lieu, a: x.acces, d: x.descr, r: p ? p[3] : "", la: ok ? x.la : p ? p[1] + j * .0015 : null, lo: ok ? x.lo : p ? p[2] + j * .002 : null }; })).filter(function (x) { return !taken[norm(x.n)]; }));
}
/* pastilles des restos : bleu marine avec une fourchette, doré pour les partenaires ; plus de rouge, qui veut dire « Complet » dans Ports (25 déc. 2026) */
var RE_ICO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3v7M5 3v4a3 3 0 0 0 6 0V3M8 10v11M17 21V3c-2 1-3 4-3 7h3"/></svg>';
/* liste courte (déc. 2026) : les 5 escales les plus proches de mon port, en lignes à toucher ; les partenaires restent toujours visibles en grand */
var reAll = false;
function rePort() { var pn = portMoi(), f = function (n) { return Z.filter(function (q) { return q[0] === n; })[0]; }; return f(pn) || f("Le Bouveret"); }
function reKm(x) { var z = rePort(); return z && x.la != null ? km(z[1], z[2], x.la, x.lo) : 999; }
function renderRestos() {
  Array.prototype.forEach.call($("reChips").children, function (b) { b.classList.toggle("on", b.dataset.k === reFilt); });
  var S = allRestos().filter(function (x) { return reFilt === "tous" || (reFilt === "offres" ? hasOffer(x) : reFilt === "bateau" ? (x.a === "ponton" || x.a === "port") : reFilt === "user" ? !!x.u : x.r === reFilt); });
  S.sort(function (a, b) { return (b.pa && paActive(b.pa) ? 1 : 0) - (a.pa && paActive(a.pa) ? 1 : 0) || reKm(a) - reKm(b) || alpha(a.n, b.n); }); /* partenaires d'abord, puis du plus proche au plus loin de mon port */
  var g = detailedLake($("reMap"));
  S.forEach(function (x) { if (x.la == null) return; var n = svgEl("g", { class: "pin" + (x.u ? " user" : "") + (x.pa ? " star" : "") + (x.id === reCur ? " on" : ""), transform: "translate(" + X2(x.lo).toFixed(1) + "," + Y2(x.la).toFixed(1) + ")" }, g);
    svgEl("circle", { r: 18, style: "fill:transparent" }, n); svgEl("circle", { class: "pb", r: x.id === reCur ? 10 : 8 }, n);
    n.onclick = function () { reCur = x.id; renderRestos(); var c = $("r-" + x.id); if (c) c.scrollIntoView({ behavior: "smooth", block: "center" }); }; });
  realMap($("reMap"), function (m, LF) { S.forEach(function (x) { if (x.la == null) return; var on = x.id === reCur;
    rmPin(m, LF, x.la, x.lo, "rm-resto" + (x.u ? " user" : "") + (x.pa ? " star" : "") + (on ? " on" : ""), RE_ICO, on ? 30 : 23, function () { reCur = x.id; renderRestos(); var c = $("r-" + x.id); if (c) c.scrollIntoView({ behavior: "smooth", block: "center" }); }, x.n); }); });
  var L = $("reList"); L.textContent = "";
  if (!S.length) L.appendChild(el("p", "mu vide", reFilt === "offres" ? "Pas encore d'offre membres. Les restos partenaires arrivent bientôt !" : reFilt === "user" ? "Aucune adresse ajoutée pour l'instant. Sois le premier !" : "Aucune adresse."));
  var near = 0, reste = 0;
  /* partenaires sous leur propre titre, à part des plus proches (26 déc. 2026) */
  var on = S.filter(function (x) { return x.pa && paActive(x.pa); }).length;
  S.forEach(function (x, i) {
    if (on && i === 0) L.appendChild(el("h3", "sub", on > 1 ? "Nos partenaires" : "Notre partenaire"));
    if (i === on) L.appendChild(el("h3", "sub", "Les plus proches : " + rePort()[0].replace(/ \(F\)$/, "")));
    if (!x.pa && x.id !== reCur && !reAll && near >= 5) { reste++; return; } if (!x.pa) near++;
    if (!x.pa && x.id !== reCur) {
      var q = el("button", "rligne"), qt = el("span"), dk = reKm(x); q.type = "button"; q.id = "r-" + x.id; qt.appendChild(el("b", 0, x.n)); qt.appendChild(el("small", 0, x.l + (dk < 999 ? " · " + (dk < 10 ? dk.toFixed(1).replace(".", ",") : Math.round(dk)) + " km" : "") + (x.a === "ponton" ? " · ponton" : x.a === "port" ? " · au port" : ""))); q.appendChild(qt); q.appendChild(el("i", 0, "+")); q.onclick = function () { reCur = x.id; renderRestos(); }; L.appendChild(q); return;
    }
    /* partenaire fermé : fiche courte dorée, la suite s'ouvre au toucher (26 déc. 2026) */
    if (x.pa && paActive(x.pa) && x.id !== reCur) {
      var pq = el("button", "rligne rpart"), ps = el("span"); pq.type = "button"; pq.id = "r-" + x.id; pq.setAttribute("aria-expanded", "false");
      if (x.pa.photo) { var pi = el("img"); pi.alt = ""; pi.loading = "lazy"; pi.src = photoUrl(x.pa.photo); pq.appendChild(pi); }
      ps.appendChild(el("b", 0, x.n)); ps.appendChild(el("small", 0, x.l + (x.a === "ponton" ? " · ponton" : x.a === "port" ? " · au port" : " · en voiture")));
      if (x.pa.offre) ps.appendChild(el("em", 0, x.pa.offre));
      pq.appendChild(ps); pq.appendChild(el("i", 0, "+")); pq.onclick = function () { reCur = x.id; renderRestos(); }; paSeen(x.pa); L.appendChild(pq); return;
    }
    var c = el("div", "card rcard" + (x.pa ? " partner" : "") + (x.id === reCur ? " on" : "")); c.id = "r-" + x.id;
    if (x.pa && x.pa.photo) { var hp = el("img", "rc-hero"); hp.alt = x.n; hp.loading = "lazy"; hp.src = photoUrl(x.pa.photo); hp.onclick = function (e) { e.stopPropagation(); window.open(hp.src, "_blank"); }; c.appendChild(hp); }
    if (x.pa) c.appendChild(el("div", "pbadge", paActive(x.pa) ? "Partenaire Nauticonnect" : "Partenariat expiré (visible par l'admin seulement)"));
    c.appendChild(el("h3", 0, x.n)); c.appendChild(el("div", "where", x.l + (x.r ? " · " + (x.r === "CH" ? "Suisse" : "France") : "")));
    var T = el("div", "tags"), ac = ACC[x.a]; if (ac) T.appendChild(el("span", "tag " + ac[1], ac[0])); if (x.u) T.appendChild(el("span", "tag us", "Ajouté par " + ((P[x.u] && P[x.u].pseudo) || "un membre"))); c.appendChild(T);
    if (hasOffer(x)) {
      var of = el("div", "poffre"); of.appendChild(el("span", "pof-l", "Offre membres")); of.appendChild(el("div", "pof-t", x.pa.offre));
      var ob = el("button", "btn sm", real() ? "Montrer ma carte membre" : "Créer mon compte pour en profiter");
      ob.onclick = function () { paHit(x.pa, "offre"); if (requireProfile(null, "Pour profiter de l'offre membres chez " + x.n + ", créez votre compte gratuit. C'est l'affaire d'une minute.")) offerCard(x); };
      of.appendChild(ob); c.appendChild(of);
    } else if (x.pa && x.pa.offre) c.appendChild(el("div", "poffre", x.pa.offre));
    if (x.d) c.appendChild(el("div", 0, x.d));
    if (!x.pa) c.appendChild(thumb("resto-" + x.id, x.n, "Escale : " + x.n + " (plats, terrasse, ponton…)"));
    var A2 = el("div", "acts"), go = el("a", "p", "Y aller"); go.href = mapsSearch(x.n + " " + x.l); go.target = "_blank"; go.rel = "noopener"; A2.appendChild(go);
    if (x.pa) { paSeen(x.pa); go.addEventListener("click", function () { paHit(x.pa, "route"); }); }
    if (x.la != null) { var gb = el("button", 0, "Boussole"); gb.onclick = function () { if (x.pa) paHit(x.pa, "route"); bsGuide(x.n, x.la, x.lo); }; A2.appendChild(gb); }
    if (x.pa && x.pa.tel) { var tl = el("a", 0, "Appeler"); tl.href = "tel:" + x.pa.tel.replace(/[^0-9+]/g, ""); tl.addEventListener("click", function () { paHit(x.pa, "appel"); }); A2.appendChild(tl); }
    if (x.pa && /^https?:\/\//.test(x.pa.site)) { var st = el("a", 0, "Site"); st.href = x.pa.site; st.target = "_blank"; st.rel = "noopener"; st.addEventListener("click", function () { paHit(x.pa, "site"); }); A2.appendChild(st); }
    var sh = el("button", 0, "Partager"); sh.onclick = function () { if (x.pa) paHit(x.pa, "partage"); shareIt(x.n + " (" + x.l + ") : une escale à découvrir sur le Léman, repérée sur Nauticonnect.", "restos", "Partager cette escale"); }; A2.appendChild(sh);
    if (x.pa && isAdmin) { var ed = el("button", 0, "Modifier"); ed.onclick = function () { paFill(x.pa); }; A2.appendChild(ed); }
    if ((x.u && (x.u === uid || isAdmin)) || (x.pa && isAdmin)) { var mv = el("button", 0, "Déplacer sur la carte"); mv.onclick = function () { reMove(x); }; A2.appendChild(mv); }
    if (x.u && (x.u === uid || isAdmin)) { var rm = el("button", 0, "Retirer"); rm.onclick = function () { sb.from("restos").delete().eq("id", x.dbid).then(function () { load("restos"); }); }; A2.appendChild(rm); }
    if (x.pa && isAdmin) c.appendChild(el("div", "mu", "Partenaire jusqu'au " + x.pa.jusqu.split("-").reverse().join(".")));
    c.appendChild(A2); c.onclick = function (e) { if (e.target.closest("a,button,.ph-thumb")) return; reCur = reCur === x.id ? null : x.id; renderRestos(); }; L.appendChild(c);
  });
  if (reste || reAll) { var pl = el("button", "btn g", reAll ? "Voir moins" : reste > 1 ? "Voir les " + reste + " autres escales" : "Voir une autre escale"); pl.type = "button"; pl.onclick = function () { reAll = !reAll; renderRestos(); }; L.appendChild(pl); }
  $("paAdmin").hidden = !isAdmin;
}
/* déplacer le point d'un resto (membre qui l'a ajouté, ou admin) */
function reMove(x) {
  var md = modal("Déplacer " + x.n), bx = md.bx, pk = posPicker(bx, function () { return x.l; }, [x.la, x.lo]);
  var msg = el("div", "err"); bx.appendChild(msg);
  var ok = el("button", "btn", "Enregistrer la position"); ok.type = "button"; ok.style.marginTop = "10px"; bx.appendChild(ok);
  ok.onclick = function () {
    ok.disabled = true; msg.textContent = "";
    var q = x.pa ? sb.from("partenaires").update({ la: pk.la, lo: pk.lo }).eq("id", x.pa.id).then(function (r) { return !r.error; }) : sb.rpc("resto_pos", { p: x.dbid, la: pk.la, lo: pk.lo }).then(function (r) { return !r.error && r.data === true; });
    q.then(function (good) { ok.disabled = false; if (!good) { msg.textContent = "Enregistrement impossible. Réessayez."; return; } md.close(); toast("Position enregistrée."); reCur = x.id; load(x.pa ? "partenaires" : "restos"); });
  };
}
/* ---- sondage avant l'ouverture (déc. 2026) : une carte sur l'accueil, résultats pour l'admin ---- */
var SD_CH = [["balises", "Balises vent et météo"], ["webcams", "Webcams du lac"], ["photos", "Photos de l'état du lac"], ["eau", "Qui est sur l'eau"], ["evenements", "Événements du week-end"], ["restos", "Restos partenaires"]], sdSel = {};
function sdDev() { var d = ls("nc-dev"); if (!d) { d = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); ls("nc-dev", d); } return d; }
function renderSondage() {
  var W = $("sdHome"); if (!W) return;
  /* croix : cachée 2 jours, puis le sondage revient une dernière fois (« xx » = fermé pour de bon) */
  var on = REG.sondage === "1", sv = ls("nc-sd"), shut = sv === "v" || sv === "xx" || (sv.indexOf("x1:") === 0 && Date.now() - (+sv.slice(3) || 0) < 2 * 864e5), done = sv === "1" || sv === "v";
  if (!on || (!isAdmin && shut)) { W.hidden = true; return; } /* sondage terminé : plus rien, même pour l'admin (27 déc. 2026). Réponses gardées dans la table « sondage » ; réglage « sondage » à 1 pour le relancer */
  if (isAdmin && shut) { /* admin : carte fermée, il garde juste une petite ligne vers les résultats */
    if (W.dataset.built === "mini" + on) { W.hidden = false; return; }
    W.dataset.built = "mini" + on; W.textContent = ""; W.hidden = false; W.className = "sd-mini";
    var lk = el("button", "linkb", (on ? "Sondage en cours" : "Sondage arrêté") + " · voir les résultats ›"); lk.type = "button"; lk.onclick = sdResults; W.appendChild(lk);
    var ro = el("button", "linkb", "Réafficher"); ro.type = "button"; ro.onclick = function () { ls("nc-sd", ls("nc-sd") === "v" ? "1" : ""); W.dataset.built = ""; renderSondage(); }; W.appendChild(ro);
    return;
  }
  var bk = (on ? "1" : "0") + (done ? "d" : "") + (isAdmin ? "a" : ""); /* l'admin est connu après le 1er affichage : on reconstruit alors la carte avec ses boutons */
  if (W.dataset.built === bk && W.children.length) { W.hidden = false; return; }
  W.dataset.built = bk; W.textContent = ""; W.hidden = false; W.className = "card nwcard sdcard";
  W.appendChild(el("span", "nw-k", on ? "Sondage avant l'ouverture" : "Sondage arrêté (visible par vous seul)"));
  if (!done && on) {
    var x = el("button", "nw-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Fermer"); x.onclick = function () { ls("nc-sd", sv.indexOf("x1:") === 0 || sv === "x" ? "xx" : "x1:" + Date.now()); renderSondage(); }; W.appendChild(x);
    W.appendChild(el("b", 0, "Qu'aimeriez-vous voir sur la page d'accueil ?"));
    W.appendChild(el("span", "sd-s", "Plusieurs choix possibles. Votre avis décide de la suite !"));
    var G = el("div", "sd-ch");
    SD_CH.forEach(function (c) { var b = el("button", "sd-o" + (sdSel[c[0]] ? " on" : ""), c[1]); b.type = "button"; b.onclick = function () { sdSel[c[0]] = !sdSel[c[0]]; b.classList.toggle("on", !!sdSel[c[0]]); }; G.appendChild(b); });
    W.appendChild(G);
    var T = el("textarea", "f sd-t"); T.maxLength = 300; T.rows = 2; T.placeholder = "Autre chose à changer ? (facultatif)"; W.appendChild(T);
    var M = el("div", "err"); W.appendChild(M);
    var go = el("button", "btn", "Envoyer mon avis"); go.type = "button"; W.appendChild(go);
    go.onclick = function () {
      var ch = SD_CH.filter(function (c) { return sdSel[c[0]]; }).map(function (c) { return c[0]; }), tx = T.value.trim().slice(0, 300);
      if (!ch.length && !tx) { M.textContent = "Cochez au moins un choix ou écrivez un mot."; return; }
      if (!sb) { M.textContent = "Pas de connexion internet ?"; return; }
      go.disabled = true; M.textContent = "";
      var d = { appareil: sdDev(), choix: ch, texte: tx }; if (uid && !guest) d.auteur = uid;
      sb.from("sondage").insert(d).then(function (r) {
        go.disabled = false;
        if (r.error && r.error.code !== "23505") { M.textContent = "Envoi impossible, réessayez."; return; }
        ls("nc-sd", "1"); W.dataset.built = ""; renderSondage(); toast(r.error ? "Vous avez déjà répondu, merci !" : "Merci pour votre avis !");
      });
    };
  } else if (done && on) {
    { var x2 = el("button", "nw-x", "✕"); x2.type = "button"; x2.setAttribute("aria-label", "Fermer"); x2.onclick = function () { ls("nc-sd", "v"); renderSondage(); }; W.appendChild(x2); }
    W.appendChild(el("b", 0, "Merci ! Voici ce que les autres ont répondu"));
    var RB = el("div"); RB.appendChild(el("span", "sd-s", "Chargement…")); W.appendChild(RB);
    if (sb) sb.rpc("sondage_resultats").then(function (r) { RB.textContent = ""; if (r.error || !r.data) { RB.appendChild(el("span", "sd-s", "Résultats indisponibles pour l'instant.")); return; } sdBars(RB, r.data.n || 0, r.data.c || {}); });
  }
  if (isAdmin) {
    var R = el("div", "row"); R.style.marginTop = "8px";
    var rs = el("button", "btn g sm", "Voir les résultats"); rs.type = "button"; rs.onclick = sdResults; R.appendChild(rs);
    var st = el("button", "btn g sm", on ? "Arrêter le sondage" : "Relancer le sondage"); st.type = "button";
    st.onclick = function () { if (on && !st.dataset.ok) { st.dataset.ok = "1"; st.textContent = "Confirmer l'arrêt"; return; } sb.from("reglages").upsert({ k: "sondage", v: on ? "0" : "1" }).then(function (r) { if (r.error) { toast("Action impossible."); return; } REG.sondage = on ? "0" : "1"; W.dataset.built = ""; renderSondage(); toast(on ? "Sondage arrêté." : "Sondage relancé."); }); };
    R.appendChild(st); W.appendChild(R);
  }
}
function sdBars(B, n, C) {
  B.appendChild(el("span", "sd-s", n + " réponse" + (n > 1 ? "s" : "") + " pour l'instant"));
  SD_CH.map(function (c) { return [c[1], C[c[0]] || 0]; }).sort(function (a, b) { return b[1] - a[1]; }).forEach(function (c) {
    var row = el("div", "sd-r"), pc = n ? Math.round(c[1] / n * 100) : 0;
    row.appendChild(el("div", "sd-rl", c[0] + " · " + pc + " %")); var bar = el("div", "sd-bar"), f = el("i"); f.style.width = pc + "%"; bar.appendChild(f); row.appendChild(bar); B.appendChild(row);
  });
}
function sdResults() {
  var md = modal("Résultats du sondage"), bx = md.bx; bx.appendChild(el("div", "mu", "Chargement…"));
  sb.from("sondage").select("*").order("t", { ascending: false }).limit(2000).then(function (r) {
    while (bx.children.length > 1) bx.removeChild(bx.lastChild);
    if (r.error) { bx.appendChild(el("p", "err", "Lecture impossible.")); return; }
    var L = r.data || [], n = L.length;
    bx.appendChild(el("p", "mu", n + " réponse" + (n > 1 ? "s" : "") + (n ? " · la dernière " + ago(L[0].t) : "")));
    SD_CH.map(function (c) { return [c[1], L.filter(function (x) { return (x.choix || []).indexOf(c[0]) >= 0; }).length]; }).sort(function (a, b) { return b[1] - a[1]; }).forEach(function (c) {
      var row = el("div", "sd-r"), pc = n ? Math.round(c[1] / n * 100) : 0;
      row.appendChild(el("div", "sd-rl", c[0] + " · " + c[1] + " (" + pc + " %)"));
      var bar = el("div", "sd-bar"), f = el("i"); f.style.width = pc + "%"; bar.appendChild(f); row.appendChild(bar); bx.appendChild(row);
    });
    var tx = L.filter(function (x) { return x.texte; });
    bx.appendChild(el("h3", 0, "Messages écrits (" + tx.length + ")"));
    if (!tx.length) bx.appendChild(el("p", "mu", "Aucun pour l'instant."));
    tx.forEach(function (x) { var c = el("div", "card sd-m"); c.appendChild(el("p", 0, x.texte)); c.appendChild(el("span", "mu", ((x.auteur && P[x.auteur] && P[x.auteur].pseudo) || "Visiteur") + " · " + ago(x.t))); bx.appendChild(c); });
    /* qui a voté (admin seulement, fait partie des résultats du sondage) */
    bx.appendChild(el("h3", 0, "Qui a voté (" + n + ")"));
    if (!n) { bx.appendChild(el("p", "mu", "Personne pour l'instant.")); return; }
    var QV = el("div"); bx.appendChild(QV);
    var lab = {}; SD_CH.forEach(function (c) { lab[c[0]] = c[1]; });
    var draw = function (NM) {
      QV.textContent = "";
      L.forEach(function (x) {
        var nm = x.auteur ? (NM[x.auteur] || (P[x.auteur] && P[x.auteur].pseudo) || "Membre") : "Visiteur sans compte";
        var c = el("div", "card sd-m"); c.appendChild(el("b", 0, nm));
        c.appendChild(el("p", 0, (x.choix || []).map(function (k) { return lab[k] || k; }).join(", ") || "Aucun choix coché"));
        c.appendChild(el("span", "mu", ago(x.t))); QV.appendChild(c);
      });
    };
    var miss = L.filter(function (x) { return x.auteur && !(P[x.auteur] && P[x.auteur].pseudo); }).map(function (x) { return x.auteur; });
    if (!miss.length) { draw({}); return; }
    sb.from("profils").select("id,pseudo").in("id", miss).then(function (q) { var NM = {}; (q.data || []).forEach(function (p) { NM[p.id] = p.pseudo; }); draw(NM); });
  });
}
/* ---- demande de partenariat par un restaurateur (sans compte) ---- */
var PD_ACC = [["ponton", "Ponton du restaurant pour les bateaux"], ["port", "Au port, à pied depuis les places visiteurs"], ["non", "Pas d'accès en bateau"]];
$("pdGo").onclick = function () {
  var md = modal("Devenir restaurant partenaire"), bx = md.bx, F = {};
  bx.appendChild(el("div", "mu", "Remplissez ce formulaire : l'équipe Nauticonnect vous recontacte pour les conditions. Rien n'est publié avant notre accord."));
  [["nom", "Nom du restaurant *", "ex. Restaurant du Port", 60], ["lieu", "Lieu *", "ex. Le Bouveret", 50]].forEach(function (x) { bx.appendChild(el("label", "l", x[1])); var i = el("input", "f"); i.maxLength = x[3]; i.placeholder = x[2]; bx.appendChild(i); F[x[0]] = i; });
  bx.appendChild(el("label", "l", "Emplacement sur la carte *")); var pk = posPicker(bx, function () { return F.lieu.value; }); F.lieu.addEventListener("change", pk.center);
  bx.appendChild(el("label", "l", "Accès en bateau")); var ac = el("select", "f"); PD_ACC.forEach(function (a) { var o = el("option", 0, a[1]); o.value = a[0]; ac.appendChild(o); }); bx.appendChild(ac); F.acces = ac;
  [["descr", "Description", "Spécialités, vue, terrasse…", 200], ["offre", "Offre réservée aux membres Nauticonnect", "ex. apéritif offert sur présentation de l'appli", 160], ["tel", "Téléphone pour les réservations", "ex. 024 123 45 67", 20], ["site", "Site web", "ex. www.monrestaurant.ch", 200], ["contact", "Votre e-mail ou téléphone pour vous recontacter *", "ex. info@monrestaurant.ch", 120]].forEach(function (x) { bx.appendChild(el("label", "l", x[1])); var i = el("input", "f"); i.maxLength = x[3]; i.placeholder = x[2]; bx.appendChild(i); F[x[0]] = i; });
  bx.appendChild(el("label", "l", "Photo de votre restaurant (terrasse, salle, vue…)"));
  var pl = el("label", "btn g", "Choisir une photo"), pi = el("input"); pi.type = "file"; pi.accept = "image/*"; pi.hidden = true; pl.appendChild(pi); bx.appendChild(pl);
  var pv = el("img", "mo-ph"); pv.alt = ""; pv.hidden = true; bx.appendChild(pv);
  pi.onchange = function () { var f = pi.files && pi.files[0]; if (f) { pv.src = URL.createObjectURL(f); pv.hidden = false; pl.firstChild.textContent = "Changer la photo"; } };
  var msg = el("div", "err"); bx.appendChild(msg);
  var ok = el("button", "btn", "Envoyer ma demande"); ok.type = "button"; ok.style.marginTop = "10px"; bx.appendChild(ok);
  ok.onclick = function () {
    var d = {}; Object.keys(F).forEach(function (k) { d[k] = F[k].value.trim(); });
    if (d.nom.length < 2 || d.lieu.length < 2) { msg.textContent = "Indiquez le nom et le lieu du restaurant."; return; }
    if (pk.la == null) { msg.textContent = "Touchez la carte pour placer votre restaurant."; return; }
    d.la = pk.la; d.lo = pk.lo;
    if (d.contact.length < 5) { msg.textContent = "Indiquez un e-mail ou un téléphone pour vous recontacter."; return; }
    if (d.tel && !/^[+0-9 ().\/-]{7,20}$/.test(d.tel)) { msg.textContent = "Numéro de téléphone invalide."; return; }
    if (d.site && !/^https?:\/\//.test(d.site)) d.site = "https://" + d.site;
    ok.disabled = true; msg.className = "mu"; msg.textContent = "Envoi…";
    var f = pi.files && pi.files[0];
    (f ? shrink(f, 1600).then(function (bl) { var path = "demandes/" + Date.now() + "-" + Math.random().toString(36).slice(2, 8) + ".jpg"; return sb.storage.from("prives").upload(path, bl, { contentType: "image/jpeg" }).then(function (u) { return u.error ? null : path; }); }).catch(function () { return null; }) : Promise.resolve(null))
    .then(function (ph) { if (ph) d.photo = ph; return sb.from("partenaire_demandes").insert(d); }).then(function (r) { msg.className = "err"; msg.textContent = "";
      ok.disabled = false; if (r.error) { msg.textContent = "Envoi impossible, réessayez ou écrivez à " + ((window.NC_CONFIG || {}).contact || "info@nauticonnect.ch") + "."; return; }
      while (bx.children.length > 1) bx.removeChild(bx.lastChild); /* garde l'en-tête avec la croix */
      bx.appendChild(el("b", 0, "Merci, votre demande est envoyée !")); bx.appendChild(el("p", "mu", "Nous vous recontactons rapidement : " + d.contact));
      var cl = el("button", "btn", "Fermer"); cl.type = "button"; cl.onclick = md.close; bx.appendChild(cl);
    });
  };
};
/* ---- demandes de partenariat : traitement par l'admin (Espace modérateur) ---- */
/* copie la photo de la demande (privée) vers les photos publiques de l'admin */
function pdPhotoCopy(path) {
  if (!path) return Promise.resolve(null);
  return sb.storage.from("prives").download(path).then(function (r) {
    if (r.error || !r.data) return null; var np = uid + "/partenaire-" + Date.now() + ".jpg";
    return sb.storage.from("photos").upload(np, r.data, { contentType: "image/jpeg" }).then(function (u) { if (u.error) return null; sb.storage.from("prives").remove([path]); return np; });
  }).catch(function () { return null; });
}
/* statistiques des restos partenaires (pas comptées pour l'admin) */
var PAVU = {};
function paHit(pa, k) { if (!pa || realAdmin || !sb || !paActive(pa)) return; sb.rpc("pa_stat", { p: pa.id, k: k }).then(function () {}); }
function paSeen(pa) { if (cur() !== "restos" || PAVU[pa.id]) return; PAVU[pa.id] = 1; paHit(pa, "vu"); }
/* prévenir le resto accepté : message prêt à envoyer depuis votre téléphone */
function paPrevenir(nom, contact, jusqu) {
  var md = modal("Prévenir " + nom), bx = md.bx, fin = String(jusqu || "").split("-").reverse().join(".");
  var txt = "Bonjour,\n\nBonne nouvelle : " + nom + " est maintenant partenaire de Nauticonnect, l'appli des plaisanciers du Léman" + (fin ? ", jusqu'au " + fin : "") + ".\n\nVotre établissement apparaît en tête de la rubrique « Escales gourmandes », avec votre offre pour les membres. Pour la voir : https://nauticonnect.ch/#restos\n\nUne question ou une modification ? Répondez simplement à ce message.\n\nBon vent,\nManu · Nauticonnect\ninfo@nauticonnect.ch";
  bx.appendChild(el("p", "mu", "Message prêt à envoyer. Vous pouvez le modifier avant l'envoi."));
  var ta = el("textarea", "f"); ta.rows = 10; ta.value = txt; bx.appendChild(ta);
  var row = el("div", "row"); row.style.marginTop = "10px"; contact = String(contact || "").trim();
  if (/@/.test(contact)) { var m = el("a", "btn", "Envoyer par e-mail"); m.onclick = function () { m.href = "mailto:" + contact + "?subject=" + encodeURIComponent("Bienvenue parmi les partenaires Nauticonnect") + "&body=" + encodeURIComponent(ta.value); }; row.appendChild(m); }
  else if (contact) { var nb = contact.replace(/[^0-9+]/g, ""), sm = el("a", "btn", "Envoyer par SMS"), wa = el("a", "btn g", "WhatsApp");
    sm.onclick = function () { sm.href = "sms:" + nb + "?body=" + encodeURIComponent(ta.value); };
    wa.onclick = function () { wa.href = "https://wa.me/" + nb.replace(/^0/, "41").replace(/^\+/, "") + "?text=" + encodeURIComponent(ta.value); }; wa.target = "_blank"; wa.rel = "noopener";
    row.appendChild(sm); row.appendChild(wa); }
  else bx.appendChild(el("p", "mu", "Pas de contact enregistré pour ce resto : copiez le message et envoyez-le vous-même."));
  var cp = el("button", "btn g", "Copier le texte"); cp.type = "button"; cp.onclick = function () { try { navigator.clipboard.writeText(ta.value).then(function () { toast("Texte copié"); }); } catch (e) {} }; row.appendChild(cp);
  bx.appendChild(row);
}
/* liste des partenaires dans l'Espace modérateur : fin, chiffres, prolonger */
var PA_K = [["vu", "vues"], ["appel", "appels"], ["route", "itinéraires"], ["site", "site"], ["offre", "offres montrées"], ["partage", "partages"]];
function paAdmList() {
  var L = $("paList"); if (!L || !isAdmin) return;
  var d = new Date(); d.setFullYear(d.getFullYear() - 1);
  sb.from("pa_stats").select("pa,k,n").gte("jour", d.toISOString().slice(0, 10)).then(function (r) {
    var T = {}; (r.data || []).forEach(function (x) { (T[x.pa] = T[x.pa] || {})[x.k] = (T[x.pa][x.k] || 0) + x.n; });
    L.textContent = "";
    if (!PA.length) { L.appendChild(el("p", "mu", "Aucun partenaire pour l'instant.")); return; }
    PA.slice().sort(function (a, b) { return a.jusqu < b.jusqu ? -1 : 1; }).forEach(function (x) {
      var jr = Math.round((new Date(x.jusqu + "T12:00") - new Date(today() + "T12:00")) / 864e5), c = el("div", "pd-it" + (jr < 0 ? " done" : ""));
      c.appendChild(el("b", 0, x.nom + " · " + x.lieu));
      var fin = x.jusqu.split("-").reverse().join(".");
      c.appendChild(el("div", jr < 0 ? "mu" : jr <= 30 ? "err" : "mu", jr < 0 ? "Partenariat terminé le " + fin : jr === 0 ? "Se termine ce soir" : "Jusqu'au " + fin + " · encore " + jr + " jour" + (jr > 1 ? "s" : "")));
      var t = T[x.id] || {}, parts = PA_K.filter(function (k) { return t[k[0]]; }).map(function (k) { return t[k[0]] + " " + k[1]; });
      c.appendChild(el("div", "pa-st", parts.length ? parts.join(" · ") : "Pas encore de chiffres."));
      var row = el("div", "row"); row.style.marginTop = "8px";
      var pr = el("button", "btn sm", "Prolonger d'un an"); pr.type = "button";
      pr.onclick = function () { pr.disabled = true; sb.rpc("pa_prolonger", { p: x.id }).then(function (q) { if (q.error) { pr.disabled = false; toast("Action impossible."); return; } toast(x.nom + " : prolongé jusqu'au " + String(q.data).split("-").reverse().join(".")); load("partenaires"); setTimeout(paAdmList, 800); }); };
      row.appendChild(pr);
      var ed = el("button", "btn g sm", "Modifier"); ed.type = "button"; ed.onclick = function () { location.hash = "restos"; setTimeout(function () { paFill(x); var a = $("paAdmin"); if (a) { a.open = true; a.scrollIntoView({ behavior: "smooth", block: "start" }); } }, 300); }; row.appendChild(ed);
      if (x.contact || x.tel) { var ct = el("button", "btn g sm", "Écrire"); ct.type = "button"; ct.onclick = function () { paPrevenirRenouv(x); }; row.appendChild(ct); }
      c.appendChild(row); L.appendChild(c);
    });
  });
}
function paPrevenirRenouv(x) {
  paPrevenir(x.nom, x.contact || x.tel, x.jusqu);
  var ta = document.querySelector(".ph-box textarea"); if (!ta) return;
  ta.value = "Bonjour,\n\nVotre partenariat Nauticonnect pour " + x.nom + " se termine le " + x.jusqu.split("-").reverse().join(".") + ".\n\nSouhaitez-vous le renouveler pour une année ? Votre établissement resterait en tête des « Escales gourmandes », avec votre offre pour les membres.\n\nBon vent,\nManu · Nauticonnect\ninfo@nauticonnect.ch";
}
function pdLoad() {
  var B = $("pdBox"); if (!B) return; B.hidden = !isAdmin; if (!isAdmin) return;
  sb.from("partenaire_demandes").select("*").order("t", { ascending: false }).limit(50).then(function (r) {
    var L = $("pdList"), D = r.data || [], nv = D.filter(function (x) { return x.statut === "nouvelle"; }); L.textContent = ""; ADM_PD = nv.length; admDots(); paAdmList();
    $("pdSum").textContent = nv.length ? nv.length + (nv.length > 1 ? " nouvelles demandes" : " nouvelle demande") : "Aucune demande en attente";
    if (!D.length) { L.appendChild(el("p", "mu", "Aucune demande pour l'instant.")); return; }
    D.forEach(function (x) {
      var c = el("div", "pd-it" + (x.statut !== "nouvelle" ? " done" : "")); c.appendChild(el("b", 0, x.nom + " · " + x.lieu));
      c.appendChild(el("div", "mu", ago(x.t) + " · " + (x.statut === "nouvelle" ? "à traiter" : x.statut === "acceptee" ? "acceptée" : "refusée")));
      var dl = el("div", "lr-kv"); [["Accès", (PD_ACC.filter(function (a) { return a[0] === x.acces; })[0] || ["", x.acces])[1]], ["Offre", x.offre || "—"], ["Description", x.descr || "—"], ["Téléphone", x.tel || "—"], ["Site", x.site || "—"]].forEach(function (k) { dl.appendChild(el("span", 0, k[0])); dl.appendChild(el("b", 0, k[1])); }); c.appendChild(dl);
      if (x.photo) { var ip = el("img", "mo-ph"); ip.alt = "Photo envoyée"; c.appendChild(ip); sb.storage.from("prives").createSignedUrl(x.photo, 3600).then(function (q) { if (q.data) ip.src = q.data.signedUrl; }); }
      var ct = el("a", "btn g sm", "Contacter : " + x.contact); ct.href = /@/.test(x.contact) ? "mailto:" + x.contact + "?subject=" + encodeURIComponent("Partenariat Nauticonnect · " + x.nom) : "tel:" + x.contact.replace(/[^0-9+]/g, ""); c.appendChild(ct);
      if (x.statut === "nouvelle") {
        var row = el("div", "pd-acc"), j = el("input", "f"); j.type = "date"; var dd = new Date(); dd.setFullYear(dd.getFullYear() + 1); j.value = dd.toISOString().slice(0, 10); j.setAttribute("aria-label", "Partenaire jusqu'au");
        var ok = el("button", "btn sm", "Accepter (jusqu'à la date)"), no = el("button", "btn g sm", "Refuser"); ok.type = no.type = "button";
        ok.onclick = function () { ok.disabled = true; pdPhotoCopy(x.photo).then(function (pp) { return sb.from("partenaires").insert({ nom: x.nom, lieu: x.lieu, acces: x.acces, offre: x.offre, descr: x.descr, tel: x.tel, site: x.site, jusqu: j.value, photo: pp, contact: x.contact, la: x.la, lo: x.lo }); }).then(function (r) { if (r.error) { ok.disabled = false; toast("Ajout impossible : " + r.error.message); return; } return sb.from("partenaire_demandes").update({ statut: "acceptee" }).eq("id", x.id).then(function () { toast(x.nom + " est maintenant partenaire."); load("partenaires"); pdLoad(); paPrevenir(x.nom, x.contact, j.value); }); }); };
        no.onclick = function () { if (!no.dataset.ok) { no.dataset.ok = "1"; no.textContent = "Confirmer le refus"; return; } sb.from("partenaire_demandes").update({ statut: "refusee" }).eq("id", x.id).then(function () { pdLoad(); }); };
        row.appendChild(el("label", "l", "Partenaire jusqu'au")); row.appendChild(j); var bt = el("div", "row"); bt.appendChild(ok); bt.appendChild(no); row.appendChild(bt); c.appendChild(row);
      } else { var del = el("button", "linkb", "Effacer la demande"); del.type = "button"; del.onclick = function () { sb.from("partenaire_demandes").delete().eq("id", x.id).then(function () { pdLoad(); }); }; c.appendChild(del); }
      L.appendChild(c);
    });
  });
}
/* ---- restos partenaires : gestion par l'admin ---- */
var paEdit = null, paPh; /* paPh : undefined = inchangée, null = retirée, File = nouvelle */
if ($("paPhIn")) $("paPhIn").onchange = function () { var f = this.files && this.files[0]; if (!f) return; paPh = f; $("paPhV").src = URL.createObjectURL(f); $("paPhV").hidden = false; $("paPhRm").hidden = false; };
if ($("paPhRm")) $("paPhRm").onclick = function () { paPh = null; $("paPhV").hidden = true; $("paPhRm").hidden = true; $("paPhIn").value = ""; };
function paMsg(t, ok) { $("paMsg").className = ok ? "okm" : "err"; $("paMsg").textContent = t || ""; }
function paFill(x) {
  paEdit = x ? x.id : null;
  $("paN").value = x ? x.nom : ""; $("paL").value = x ? x.lieu : ""; $("paA").value = x ? x.acces : "port";
  $("paO").value = x ? x.offre : ""; $("paD").value = x ? x.descr : ""; $("paT").value = x ? x.tel : ""; $("paS").value = x ? x.site : "";
  var d = new Date(); d.setFullYear(d.getFullYear() + 1); $("paJ").value = x ? x.jusqu : d.toISOString().slice(0, 10);
  paPh = undefined; if ($("paPhIn")) { $("paPhIn").value = ""; var pv = $("paPhV"); pv.hidden = !(x && x.photo); if (x && x.photo) pv.src = photoUrl(x.photo); $("paPhRm").hidden = !(x && x.photo); }
  $("paSave").textContent = x ? "Enregistrer les modifications" : "Ajouter le partenaire"; $("paDel").hidden = !x; $("paNew").hidden = !x; paMsg();
  if (x) { $("paAdmin").open = true; $("paAdmin").scrollIntoView({ behavior: "smooth" }); }
}
$("paNew").onclick = function () { paFill(null); };
$("paSave").onclick = function () {
  if (!isAdmin) return;
  var n = $("paN").value.trim(), l = $("paL").value.trim(), t = $("paT").value.trim(), si = $("paS").value.trim();
  if (n.length < 2 || l.length < 2) { paMsg("Nom et lieu obligatoires."); return; }
  if (t && !/^[+0-9 ().\/-]{7,20}$/.test(t)) { paMsg("Numéro de téléphone invalide."); return; }
  if (si && !/^https?:\/\//.test(si)) si = "https://" + si;
  if (!$("paJ").value) { paMsg("Choisissez une date de fin."); return; }
  var d = { nom: n, lieu: l, acces: $("paA").value, offre: $("paO").value.trim(), descr: $("paD").value.trim(), tel: t, site: si, jusqu: $("paJ").value };
  $("paSave").disabled = true;
  (paPh ? shrink(paPh, 1600).then(function (bl) { var np = uid + "/partenaire-" + Date.now() + ".jpg"; return sb.storage.from("photos").upload(np, bl, { contentType: "image/jpeg" }).then(function (u) { return u.error ? undefined : np; }); }) : Promise.resolve(paPh === null ? null : undefined))
  .then(function (ph) { if (ph !== undefined) d.photo = ph; return paEdit ? sb.from("partenaires").update(d).eq("id", paEdit) : sb.from("partenaires").insert(d); }).then(function (r) {
    if (r.error) { paMsg("Enregistrement impossible : " + r.error.message); return; }
    var ok = paEdit ? "Partenaire mis à jour." : "Partenaire ajouté ! Il apparaît en tête de liste."; paFill(null); paMsg(ok, true); load("partenaires");
  }).then(function () { $("paSave").disabled = false; });
};
$("paDel").onclick = function () {
  if (!paEdit || !isAdmin) return;
  if ($("paDel").dataset.ok !== "1") { $("paDel").dataset.ok = "1"; $("paDel").textContent = "Confirmer la suppression"; return; }
  $("paDel").dataset.ok = ""; $("paDel").textContent = "Supprimer ce partenaire";
  sb.from("partenaires").delete().eq("id", paEdit).then(function () { paFill(null); paMsg("Partenaire supprimé.", true); load("partenaires"); });
};
paFill(null);
/* la carte pour placer le resto s'ouvre quand on commence à remplir le formulaire */
var rePk = null;
function rePkOpen() { if (rePk) return; var w = $("rePos"); w.textContent = ""; w.hidden = false; rePk = posPicker(w, function () { return $("reL").value; }); }
["reN", "reL"].forEach(function (k) { $(k).addEventListener("focus", rePkOpen); });
$("reL").addEventListener("change", function () { if (rePk) rePk.center(); });
$("reAdd").onclick = function () {
  var m = $("reMsg"); m.className = "err"; m.textContent = ""; if (!memberOk(m, "Pour ajouter un restaurant, créez votre compte gratuit.")) return;
  var n = $("reN").value.trim(), l = $("reL").value.trim(); if (n.length < 2 || l.length < 2) { m.textContent = "Indiquez au moins le nom et le lieu."; return; }
  rePkOpen(); if (rePk.la == null) { m.textContent = "Touchez la carte pour placer le restaurant."; return; }
  $("reAdd").disabled = true;
  sb.from("restos").insert({ nom: n, lieu: l, acces: $("reA").value, descr: $("reD").value.trim().slice(0, 140), la: rePk.la, lo: rePk.lo }).then(function (r) {
    if (r.error) m.textContent = "Ajout impossible. Réessayez."; else { m.className = "okm"; m.textContent = "Merci ! L'adresse est visible par tous."; $("reN").value = $("reL").value = $("reD").value = ""; if (rePk.m) try { rePk.m.remove(); } catch (e) {} rePk = null; $("rePos").hidden = true; $("rePos").textContent = ""; reFilt = "user"; load("restos"); }
  }).then(function () { $("reAdd").disabled = false; });
};

/* ================= ÉPAVES ================= */
var epEd = null, epPend = null, epSel = null;
function epCol(p) { return p <= 30 ? "#2e9e5b" : p <= 60 ? "#e08a00" : "#c0392b"; }
function renderEpaves() {
  var mk = baseMap($("epMap"), true);
  EP.forEach(function (w) { var x = X(w.lon), y = Y(w.lat); mk("circle", { cx: x, cy: y, r: epSel === w.id ? 12 : 9 }, "fill:" + epCol(+w.pm || 0) + ";stroke:#fff;stroke-width:3"); var h = mk("circle", { cx: x, cy: y, r: 16 }, "fill:transparent;cursor:pointer"); h.onclick = function (e) { e.stopPropagation(); epSel = w.id; renderEpaves(); }; });
  if (epPend) mk("circle", { cx: X(epPend.lon), cy: Y(epPend.lat), r: 11 }, "fill:none;stroke:#2d7ff9;stroke-width:4");
  realMap($("epMap"), function (m, LF) {
    EP.forEach(function (w) { var on = epSel === w.id; rmPin(m, LF, w.lat, w.lon, "rm-dot" + (on ? " on" : ""), '<i style="background:' + epCol(+w.pm || 0) + '"></i>', on ? 24 : 18, function () { epSel = w.id; renderEpaves(); }, w.nom); });
    if (epPend) rmPin(m, LF, epPend.lat, epPend.lon, "rm-ring", "", 26);
  }, function (la, lo) { if ($("epForm").hidden) return; epPend = { lat: la, lon: lo }; $("epPs").textContent = "Position choisie : " + la.toFixed(4) + ", " + lo.toFixed(4); renderEpaves(); });
  var D = $("epDet"), L = $("epList"); D.textContent = ""; L.textContent = "";
  function card(w) { var c = el("div", "card"); c.appendChild(el("b", 0, w.nom + (w.annee ? " · " + w.annee : ""))); c.appendChild(el("div", "mu", "Profondeur max : " + (w.pm ? w.pm + " m" : "inconnue") + " · " + (w.approx ? "position approximative" : "position précise"))); if (w.note) c.appendChild(el("div", 0, w.note));
    if (uid && (w.auteur === uid || isAdmin)) { var b = el("button", "btn g sm", "Modifier"); b.onclick = function () { epOpen(w); }; c.appendChild(b); } return c; }
  EP.filter(function (w) { return w.id === epSel; }).forEach(function (w) { D.appendChild(card(w)); });
  EP.slice().sort(function (a, b) { return (+a.pm || 0) - (+b.pm || 0); }).forEach(function (w) { L.appendChild(card(w)); });
  if (!EP.length) L.appendChild(el("p", "mu vide", "Aucune épave pour l’instant."));
}
$("epMap").onclick = function (e) { if ($("epForm").hidden) return; epPend = svgPoint(this, e); $("epPs").textContent = "Position choisie : " + epPend.lat.toFixed(4) + ", " + epPend.lon.toFixed(4); renderEpaves(); };
function epOpen(w) { epEd = w ? w.id : null; $("epN").value = w ? w.nom : ""; $("epA").value = w ? w.annee || "" : ""; $("epP").value = w ? w.pm || "" : ""; $("epT").value = w ? w.note || "" : ""; $("epAp").checked = w ? !!w.approx : true; epPend = w ? { lat: w.lat, lon: w.lon } : null; $("epPs").textContent = w ? "Touchez la carte pour déplacer l’épave." : "Touchez la carte pour placer l’épave."; $("epForm").hidden = false; renderEpaves(); $("epMap").scrollIntoView({ behavior: "smooth" }); }
$("epAdd").onclick = function () { if (!memberOk($("epMsg"), "Pour ajouter une épave, créez votre compte gratuit.")) return; epOpen(null); };
$("epCx").onclick = function () { $("epForm").hidden = true; epPend = null; renderEpaves(); };
$("epSv").onclick = function () {
  var m = $("epMsg"); m.textContent = ""; var n = $("epN").value.trim(); if (!n) { m.textContent = "Nom requis."; return; } if (!epPend) { m.textContent = "Touchez la carte pour placer l’épave."; return; }
  var o = { nom: n, annee: $("epA").value.trim(), pm: parseInt($("epP").value, 10) || 0, note: $("epT").value.trim(), lat: epPend.lat, lon: epPend.lon, approx: $("epAp").checked, maj: nowIso() };
  (epEd ? sb.from("epaves").update(o).eq("id", epEd) : sb.from("epaves").insert(Object.assign({ lac: LAC_ID }, o))).then(function (r) { if (r.error) m.textContent = "Enregistrement refusé."; else { $("epForm").hidden = true; epPend = null; epEd = null; load("epaves"); } });
};

/* ================= VITESSE ================= */
var gRun = false, gWid = null, glp = null, gls = null, gDist = 0, gMax = 0, gEl = 0, gSt = 0, gTk = null, gWl = null;
function hav(a, b, c, d) { return km(a, b, c, d) * 1000; }
function gMsg(t) { $("gMsg").textContent = t || ""; }
function gTimer() { var s = Math.floor((gEl + (gRun ? Date.now() - gSt : 0)) / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), c = s % 60, p = function (n) { return (n < 10 ? "0" : "") + n; }; $("gTm").textContent = (h ? h + ":" : "") + p(m) + ":" + p(c); var hrs = (gEl + (gRun ? Date.now() - gSt : 0)) / 3.6e6; $("gAv").textContent = hrs > 0 ? (gDist / 1852 / hrs).toFixed(1) : "0.0"; }
function gOk(p) {
  var c = p.coords, t = p.timestamp; $("gAc").textContent = "±" + Math.round(c.accuracy) + " m"; $("gAc").classList.remove("g-wait"); if ($("gHd").classList.contains("g-wait")) { $("gHd").textContent = "—"; $("gHd").classList.remove("g-wait"); }
  if (c.accuracy > 50) { gMsg("Signal GPS faible, attendez…"); return; } gMsg();
  var s = c.speed; if (s == null && glp) { var dt = (t - glp.t) / 1000; if (dt > 0) s = hav(glp.la, glp.lo, c.latitude, c.longitude) / dt; }
  var v = (s || 0) * 1.943844; if (v < .3) v = 0;
  $("gV").textContent = v.toFixed(1); $("gK").textContent = (v * 1.852).toFixed(1) + " km/h"; if (v > gMax) { gMax = v; $("gMx").textContent = gMax.toFixed(1); }
  if (c.heading != null && !isNaN(c.heading) && v > .5) $("gHd").textContent = Math.round(c.heading) + "° " + ["N", "NE", "E", "SE", "S", "SO", "O", "NO"][Math.round(c.heading / 45) % 8];
  if (!gls) gls = { la: c.latitude, lo: c.longitude }; else { var d = hav(gls.la, gls.lo, c.latitude, c.longitude); if (d > Math.max(5, c.accuracy / 2)) { gDist += d; gls = { la: c.latitude, lo: c.longitude }; $("gDs").textContent = (gDist / 1852).toFixed(2); } }
  glp = { la: c.latitude, lo: c.longitude, t: t };
}
function gStop() { gRun = false; gEl += Date.now() - gSt; if (gWid != null) navigator.geolocation.clearWatch(gWid); gWid = null; clearInterval(gTk); try { if (gWl) gWl.release(); } catch (e) {} gWl = null; $("gGo").textContent = "▶ Reprendre"; $("gGo").classList.remove("r"); $("gV").textContent = "0.0"; $("gK").textContent = "0.0 km/h"; }
$("gGo").onclick = function () {
  gMsg(); if (gRun) { gStop(); return; } if (!navigator.geolocation) { gMsg("GPS indisponible sur cet appareil."); return; }
  gRun = true; gSt = Date.now(); glp = null; gls = null; $("gGo").textContent = "Arrêter"; $("gGo").classList.add("r");
  gWid = navigator.geolocation.watchPosition(gOk, function (e) { gMsg(e.code === 1 ? "GPS refusé : autorisez la position pour Nauticonnect." : "Position indisponible, réessayez en extérieur."); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 });
  gTk = setInterval(gTimer, 1000); try { navigator.wakeLock.request("screen").then(function (w) { gWl = w; }).catch(function () {}); } catch (e) {}
};
$("gRs").onclick = function () { ["gHd", "gAc"].forEach(function (i) { $(i).textContent = "Au départ"; $(i).classList.add("g-wait"); }); if (gRun) gStop(); gDist = 0; gMax = 0; gEl = 0; glp = null; gls = null; ["gMx", "gAv", "gV"].forEach(function (i) { $(i).textContent = "0.0"; }); $("gDs").textContent = "0.00"; $("gK").textContent = "0.0 km/h"; $("gTm").textContent = "00:00"; $("gHd").textContent = "—"; $("gAc").textContent = "—"; $("gGo").textContent = "▶ Démarrer"; gMsg(); };

/* ================= NŒUDS ================= */
var KN = [
{n:"Nœud de huit",en:"Figure-eight knot",c:"Arrêt",d:1,u:"Bloquer le bout d’une écoute pour qu’elle ne s’échappe pas d’une poulie. Il se défait facilement, même après avoir été tendu.",s:["Faites une boucle en croisant le bout par-dessus le courant (la partie longue du cordage).","Passez le bout derrière le courant.","Ramenez-le devant et glissez-le dans la boucle, de l’avant vers l’arrière.","Serrez en tirant sur le bout et sur le courant : le nœud a la forme d’un 8."],t:"Laissez dépasser quelques centimètres de bout après avoir serré."},
{n:"Nœud plat",en:"Reef knot",c:"Jonction",d:1,u:"Relier deux bouts de même diamètre pour un usage léger : prendre un ris, fermer un sac ou une voile roulée.",s:["Prenez un bout dans chaque main.","Croisez le bout de droite sur celui de gauche et faites un demi-nœud (un tour de l’un autour de l’autre).","Croisez maintenant le bout qui est devenu à gauche sur celui de droite et refaites un demi-nœud.","Serrez en tirant sur les quatre brins. Les deux boucles doivent être symétriques."],t:"Mémo : « droite sur gauche, puis gauche sur droite ».",w:"Ne l’utilisez jamais pour relier deux cordages qui portent une charge importante : il peut se défaire. Si les boucles ne sont pas symétriques, c’est un nœud de vache qui glisse."},
{n:"Nœud de chaise",en:"Bowline",c:"Boucle",d:2,u:"Faire une boucle fixe au bout d’un cordage, qui ne se resserre pas : œil sur un anneau, écoute de foc, boucle de sécurité à passer autour d’un taquet. Il tient sous charge et se défait quand on le détend.",s:["Faites une petite boucle dans le courant, à la distance voulue du bout, en passant le bout par-dessus. Cette boucle est le « terrier du lapin ».","Le « lapin » (le bout) sort du terrier par le dessous.","Il fait le tour de l’« arbre » (le courant), par derrière.","Il redescend dans son terrier, par le dessus de la boucle.","Serrez en tirant sur le courant tout en tenant les deux brins de la boucle."],t:"Laissez au moins 10 cm de bout libre, ou davantage sur un cordage glissant. Un nœud de chaise tient mal sur du cordage très lisse.",w:"Sous charge très variable ou si le bout peut se mettre à flotter, assurez-le par une demi-clé de plus."},
{n:"Nœud de cabestan",en:"Clove hitch",c:"Amarrage",d:1,u:"Fixer rapidement un bout sur un poteau, une filière ou un anneau, par exemple pour suspendre un pare-battage. Facile à faire et à régler.",s:["Faites un tour autour du support avec le bout.","Croisez le bout par-dessus le courant et faites un second tour dans le même sens.","Glissez le bout sous ce second tour, entre le support et la croisée.","Serrez en tirant sur les deux brins."],t:"Il se règle en faisant glisser le nœud sur son support.",w:"Il peut se desserrer si la traction n’est pas constante : ajoutez une demi-clé pour un amarrage durable."},
{n:"Deux demi-clés",en:"Two half hitches",c:"Amarrage",d:1,u:"Amarrer un bateau à un anneau de quai ou à un poteau. Simple, solide et facile à défaire.",s:["Passez le bout dans l’anneau (ou autour du poteau).","Faites un tour autour du courant et glissez le bout dans la boucle formée : c’est la première demi-clé.","Recommencez dans le même sens pour faire la seconde demi-clé.","Serrez en glissant les demi-clés contre le support."],t:"Les deux demi-clés doivent être faites dans le même sens, sinon le nœud peut glisser."},
{n:"Tour mort et deux demi-clés",en:"Round turn and two half hitches",c:"Amarrage",d:2,u:"Amarrer sous forte traction : bateau au mouillage, remorquage, grosse houle. Le tour mort absorbe la traction pendant que l’on fait les demi-clés.",s:["Faites un tour complet (le « tour mort ») autour du support, voire deux si le bout glisse.","Tenez le courant fermement avec le tour mort pour garder la tension.","Faites deux demi-clés dans le même sens autour du courant.","Serrez le tout contre le support."],t:"Pratique pour un nœud qu’on doit pouvoir défaire même après une forte charge."},
{n:"Nœud de taquet",en:"Cleat hitch",c:"Amarrage",d:2,u:"Fixer une amarre ou une écoute sur un taquet. À maîtriser en priorité pour l’amarrage au port.",s:["Faites un tour complet autour de la base du taquet, sous les deux cornes.","Passez le bout par-dessus le taquet en diagonale, puis sous la corne opposée.","Revenez en diagonale par-dessus le taquet et faites un second huit.","Terminez par une demi-clé de blocage : passez une boucle autour d’une corne, le bout ressortant parallèle au courant."],t:"Deux huit suffisent. Plus de trois huit n’apportent rien et le nœud devient difficile à défaire.",w:"Si la demi-clé de blocage est faite à l’envers, elle ne bloque pas et le nœud peut glisser."},
{n:"Double nœud de pêcheur",en:"Double fisherman's knot",c:"Jonction",d:2,u:"Relier deux bouts fins de même diamètre (lignes, cordelettes). Très sûr et il ne glisse pas.",s:["Placez les deux bouts côte à côte, en sens opposés.","Avec le bout A, faites un double tour autour du courant de B, puis passez-le dans la boucle : c’est un nœud simple double.","Avec le bout B, faites la même chose autour du courant de A.","Tirez sur les deux courants pour que les deux nœuds se rejoignent et se serrent."],t:"Humidifiez la corde avant de serrer, cela aide sur les matériaux lisses."},
{n:"Nœud d’écoute",en:"Sheet bend",c:"Jonction",d:2,u:"Relier deux cordages de diamètres différents, par exemple une écoute à une amarre. Il est plus sûr que le nœud plat.",s:["Faites une boucle en U au bout du cordage le plus gros.","Passez le bout du cordage fin par l’arrière dans cette boucle.","Contournez ensuite les deux brins de la boucle.","Glissez le bout du cordage fin sous lui-même, puis serrez en tirant sur les courants."],t:"Si les diamètres sont très différents, faites un second tour autour de la boucle (nœud d’écoute double)."},
{n:"Nœud d’ancre",en:"Anchor bend",c:"Amarrage",d:3,u:"Fixer une ligne de mouillage à l’organeau (anneau) de l’ancre. Il résiste aux à-coups, aux secousses et au frottement.",s:["Passez deux fois le bout dans l’organeau pour faire un double tour.","Faites passer le bout autour du courant, puis sous les deux tours pour faire une première demi-clé.","Faites une seconde demi-clé autour du courant.","Serrez, puis assurez le bout avec un brin de fil si le mouillage doit rester longtemps en place."],t:"Vérifiez ce nœud avant chaque mouillage."},
{n:"Nœud de bois",en:"Timber hitch",c:"Divers",d:2,u:"Tirer, hisser ou remorquer un objet de forme cylindrique : tronc, espar, bidon. Il se serre sous la traction et se défait facilement.",s:["Passez le bout autour de l’objet.","Faites passer le bout autour de son propre courant.","Faites au moins trois tours en torsade du bout autour de lui-même, vers l’objet.","Tirez sur le courant : le nœud se serre sur l’objet."],t:"Plus l’objet est lisse, plus il faut faire de torsades."},
{n:"Nœud de jambe de chien",en:"Sheepshank",c:"Divers",d:3,u:"Raccourcir temporairement un cordage sans le couper, ou isoler une partie usée. Il ne tient que sous tension.",s:["Repliez le cordage en forme de Z pour obtenir la longueur à raccourcir (trois brins parallèles).","À chaque extrémité, faites une demi-clé autour du pli voisin.","Serrez les deux demi-clés.","Tendez le cordage : le nœud tient."],t:"Un cordage tendu en permanence peut s’abîmer au niveau des plis.",w:"Il se défait dès que la tension disparaît : ne l’utilisez pas pour une charge qui fluctue."}];
var KNIMG = ["huit", "plat", "chaise", "cabestan", "demicles", "tourmort", "taquet", "pecheur", "ecoute", "ancre", "bois", "jambe"];
function knProg() { var n = KN.filter(function (k, i) { return ls("kn" + i) === "1"; }).length; $("knPg").textContent = "Appris : " + n + " sur " + KN.length; $("knPb").style.width = (n * 100 / KN.length) + "%"; }
function renderNoeuds() {
  var L = $("knList"), q = norm($("knQ").value), fc = $("knC").value; L.textContent = "";
  KN.forEach(function (k, i) {
    if (fc && k.c !== fc) return; if (norm(k.n + " " + k.en + " " + k.u + " " + k.c).indexOf(q) < 0) return;
    var d = el("details", "kn"), s = el("summary"), l = el("div"); if (KNIMG[i]) { var th = el("img", "knth"); th.src = "noeuds/" + KNIMG[i] + ".svg?v=1"; th.alt = ""; th.loading = "lazy"; s.appendChild(th); } l.appendChild(el("b", 0, k.n)); l.appendChild(el("span", "mu", k.en + " · " + k.c + " · " + ["Facile", "Moyen", "Avancé"][k.d - 1])); s.appendChild(l);
    var ok = el("span", "okm", ls("kn" + i) === "1" ? "✓" : ""); ok.style.fontSize = "20px"; s.appendChild(ok); d.appendChild(s);
    var n = el("div", "kin");
    if (KNIMG[i]) { var fg = el("figure", "knimg"), im = el("img"); im.src = "noeuds/" + KNIMG[i] + ".svg?v=1"; im.alt = "Dessin du " + k.n.toLowerCase(); im.loading = "lazy"; fg.appendChild(im); fg.appendChild(el("figcaption", 0, "Le rond marque le bout (l'extrémité libre). Là où la corde est coupée, elle passe dessous.")); n.appendChild(fg); }
    n.appendChild(el("div", 0, k.u)); var o = el("ol"); k.s.forEach(function (t) { o.appendChild(el("li", 0, t)); }); n.appendChild(o);
    if (k.t) n.appendChild(el("div", "tip", "Astuce : " + k.t)); if (k.w) n.appendChild(el("div", "wr", "À éviter : " + k.w));
    var lb = el("label", "sw"), cb = el("input"); cb.type = "checkbox"; cb.checked = ls("kn" + i) === "1"; cb.onchange = function () { ls("kn" + i, cb.checked ? "1" : "0"); ok.textContent = cb.checked ? "✓" : ""; knProg(); }; lb.appendChild(cb); lb.appendChild(el("b", 0, "Je sais le faire")); n.appendChild(lb);
    d.appendChild(n); L.appendChild(d);
  });
  if (!L.firstChild) L.appendChild(el("p", "mu", "Aucun nœud trouvé.")); knProg();
}
$("knQ").oninput = renderNoeuds; $("knC").onchange = renderNoeuds;

/* ================= ANNONCES ================= */
var CATS = ["Moteurs et hélices", "Voiles et gréement", "Électronique et GPS", "Sécurité", "Ancres et mouillage", "Remorques", "Annexes et pneumatiques", "Bateaux", "Plongée et loisirs", "Autre"];
var COL = { Vente: "#1f8a4c", Troc: "#0b6fa4", Don: "#c26a00", Recherche: "#7a3fb0" }, anEd = null;
function anTyL(t) { return t === "Recherche" ? "Je recherche" : t; }
/* formulaire : libellés adaptés quand on cherche un objet */
function anTyUI() { var r = $("anTy").value === "Recherche"; $("anPrL").textContent = r ? "Budget max (CHF, facultatif)" : "Prix (CHF)"; $("anTi").placeholder = r ? "Ex. Pare-battage d'occasion" : "Ex. Moteur hors-bord 15 CV, révisé"; $("anEt").parentNode.hidden = r; }
$("anTy").onchange = anTyUI;
var fo = el("option", 0, "Toutes catégories"); fo.value = ""; $("anFc").appendChild(fo);
CATS.forEach(function (c) { $("anFc").appendChild(el("option", 0, c)); $("anCt").appendChild(el("option", 0, c)); });
function anMsg(t) { $("anMsg").textContent = t || ""; }
function renderAnnonces() {
  var L = $("anList"); L.textContent = ""; var q = norm($("anQ").value), ft = $("anFt").value, fc = $("anFc").value;
  $("anQ").hidden = !AN.length; $("anFt").parentNode.hidden = !AN.length; /* pas de recherche tant qu'aucune annonce */
  AN.filter(function (a) { return (!ft || a.type === ft) && (!fc || a.cat === fc) && norm([a.titre, a.descr, a.lieu, a.cat].join(" ")).indexOf(q) > -1; }).forEach(function (a) {
    var c = el("div", "card an"), h = el("div"), b = el("span", "bdg", anTyL(a.type)), R = a.type === "Recherche"; b.style.background = COL[a.type] || "#555"; h.appendChild(b); h.appendChild(el("b", "an-t", a.titre)); c.appendChild(h);
    c.appendChild(el("div", "price", R ? (+a.prix ? "Budget : " + a.prix + " CHF" : "Budget à discuter") : a.type === "Vente" ? (+a.prix ? a.prix + " CHF" : "Prix à discuter") : a.type === "Don" ? "Gratuit" : "Troc"));
    c.appendChild(el("div", "mu", [a.cat, R ? "" : a.etat, a.lieu].filter(Boolean).join(" · "))); if (a.descr) c.appendChild(el("div", 0, a.descr));
    var by = el("div", "mu an-by"); by.appendChild(document.createTextNode("Par ")); by.appendChild(badge(a.auteur)); by.appendChild(document.createTextNode(" · " + ago(a.maj))); c.appendChild(by);
    if (a.auteur === uid || isAdmin) {
      var e = el("button", "btn g sm", "Modifier"); e.onclick = function () { anOpen(a); }; c.appendChild(e);
      var d = el("button", "btn g sm", R ? "Retirer (trouvé)" : "Retirer (vendu / donné)"); d.onclick = function () { sb.from("annonces").delete().eq("id", a.id).then(function () { load("annonces"); }); }; c.appendChild(d);
    } else {
      var k = el("button", "btn sm", R ? "J'en ai un, je le contacte" : "Contacter"); k.onclick = function () { openThread(a.auteur, R ? "Bonjour, j'ai peut-être ce que vous recherchez (« " + a.titre + " »). " : "Bonjour, votre annonce « " + a.titre + " » m'intéresse. "); }; c.appendChild(k);
      var r = el("button", "btn g sm", "Signaler"); r.onclick = function () { if (!guestOk(function () { r.onclick(); })) return; sb.from("signalements").insert({ quoi: "annonce", ref: String(a.id) }).then(function () { r.textContent = "Signalée"; r.disabled = true; }); }; c.appendChild(r);
    }
    L.appendChild(c);
  });
  if (!L.firstChild) L.appendChild(el("p", "mu vide", "Aucune annonce pour l’instant. Publie la première !"));
}
function anOpen(a) { anEd = a ? a.id : null; $("anTi").value = a ? a.titre : ""; $("anTy").value = a ? a.type : "Vente"; $("anPr").value = a ? a.prix || "" : ""; $("anCt").value = a ? a.cat : CATS[0]; $("anEt").value = a ? a.etat : "Bon"; $("anLo").value = a ? a.lieu || "" : ""; $("anDs").value = a ? a.descr || "" : ""; $("anForm").hidden = false; anTyUI(); $("anForm").scrollIntoView({ behavior: "smooth" }); }
$("anAdd").onclick = function () { anMsg(); if (!memberOk($("anMsg"), "Pour publier une annonce, créez votre compte gratuit.")) return; anOpen(null); };
$("anAddR").onclick = function () { anMsg(); if (!memberOk($("anMsg"), "Pour publier une recherche, créez votre compte gratuit.")) return; anOpen(null); $("anTy").value = "Recherche"; anTyUI(); $("anTi").focus(); };
$("anCx").onclick = function () { $("anForm").hidden = true; anEd = null; };
$("anSv").onclick = function () {
  anMsg(); var t = $("anTi").value.trim(); if (t.length < 2) { anMsg("Titre requis."); return; }
  var o = { titre: t, type: $("anTy").value, prix: ($("anTy").value === "Vente" || $("anTy").value === "Recherche") ? +$("anPr").value || 0 : 0, cat: $("anCt").value, etat: $("anEt").value, lieu: $("anLo").value.trim(), descr: $("anDs").value.trim(), maj: nowIso() };
  (anEd ? sb.from("annonces").update(o).eq("id", anEd) : sb.from("annonces").insert(o)).then(function (r) { if (r.error) anMsg("Publication impossible. Réessayez."); else { $("anForm").hidden = true; anEd = null; load("annonces"); toast("Annonce publiée"); } });
};
["anQ", "anFt", "anFc"].forEach(function (i) { $(i).oninput = renderAnnonces; $(i).onchange = renderAnnonces; });

/* ================= LOCATION ENTRE MEMBRES ================= */
var LTYPES = ["Bateau à moteur", "Voilier", "Pneumatique / semi-rigide", "Wakeboard / ski", "Bateau sans permis", "Paddle / kayak", "Autre"];
LTYPES.forEach(function (t) { $("loTy").appendChild(el("option", 0, t)); });
var loEd = null, loStep = 1, loFiles = [], LOF = "", LOPRO = {}, LONOTE = {};
var LOCHIPS = [["", "Tous"], ["t:Bateau à moteur", "Moteur"], ["t:Voilier", "Voilier"], ["np", "Sans permis"], ["sk", "Avec skipper"]], MYRESA = [];
function loProNom(u) { var p = LOPRO[u]; return (p && p.nom) || "Loueur"; }
function loIsPro() { return !!(LOUEUR && !LOUEUR.membre && LRUID === uid); }
function loMsg(t) { $("loMsg").textContent = t || ""; }
function chf(n) { return (+n || 0).toLocaleString("fr-CH") + " CHF"; }
function loPorts(cur) {
  var S = $("loPo"); S.textContent = ""; var o0 = el("option", 0, "— Choisir le port —"); o0.value = ""; S.appendChild(o0);
  var names = ZA().map(function (z) { return z[0]; }); if (cur && names.indexOf(cur) < 0) names.unshift(cur);
  names.forEach(function (n) { var o = el("option", 0, n); o.value = n; S.appendChild(o); }); S.value = cur || "";
}
/* prix affiché en grand : le moins cher */
function loFrom(x) {
  var d = +x.prix_demi, j = +x.prix_jour;
  if (d) return { p: "dès " + chf(d), u: "la ½ journée" }; if (j) return { p: chf(j), u: "la journée" }; return { p: "Prix sur demande", u: "" };
}
function loPhotos(x) { return x && x.id ? photosOf("loc-" + x.id) : []; }
function loBoatIc() { var w = el("span", "lo-noph"); w.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17c2 1.5 4 1.5 6 0s4-1.5 6 0 4 1.5 6 0"/><path d="M5 14l1-5h12l1 5"/><path d="M12 9V4l4 3"/></svg>'; return w; }
/* carte courte de la liste */
function loCard(x, prevImg) {
  var c = el("button", "card lo-card" + (!x.actif || x.signale ? " off" : "")); c.type = "button";
  var ph = el("div", "lo-ph"), ps = loPhotos(x), src = prevImg || (ps[0] && photoUrl(ps[0].chemin));
  if (src) { var i = el("img"); i.alt = ""; i.loading = "lazy"; i.src = src; ph.appendChild(i); } else ph.appendChild(loBoatIc());
  if (ps.length > 1) ph.appendChild(el("span", "lo-nph", ps.length + " photos"));
  if (x.signale) ph.appendChild(el("span", "lo-st", "Signalée")); else if (!x.actif) ph.appendChild(el("span", "lo-st", "En pause"));
  c.appendChild(ph);
  var b = el("div", "lo-cb"); b.appendChild(el("b", "lo-nm", x.nom));
  b.appendChild(el("div", "lo-lr", loProNom(x.auteur)));
  b.appendChild(el("div", "mu", [x.port, x.places + " pers. max."].filter(Boolean).join(" · ")));
  var tg = el("div", "lo-tags"); if (LONOTE[x.auteur]) tg.appendChild(loNotePill(x.auteur)); tg.appendChild(el("span", "pill", x.permis ? "Permis requis" : "Sans permis")); if (x.skipper) tg.appendChild(el("span", "pill", "Skipper possible")); b.appendChild(tg);
  var f = loFrom(x), pr = el("div", "lo-pr"); pr.appendChild(el("b", 0, f.p)); if (f.u) pr.appendChild(el("span", 0, " " + f.u)); b.appendChild(pr);
  c.appendChild(b);
  if (!prevImg) c.onclick = function () { loDetail(x); };
  return c;
}
/* fiche détaillée */
function loDetail(x) {
  var md = modal(x.nom), bx = md.bx, mine = x.auteur === uid, ps = loPhotos(x);
  var st = el("div", "lo-strip");
  if (ps.length) ps.forEach(function (p) { var i = el("img"); i.alt = x.nom; i.loading = "lazy"; i.src = photoUrl(p.chemin); i.onclick = function () { gallery(x.nom, "loc-" + x.id, "Photos du bateau " + x.nom); }; st.appendChild(i); });
  else st.appendChild(loBoatIc());
  bx.appendChild(st);
  bx.appendChild(el("div", "mu", [x.type, x.port, x.places + " personnes max."].filter(Boolean).join(" · ")));
  var tg = el("div", "lo-tags"); tg.appendChild(el("span", "pill", x.permis ? "Permis requis" : "Sans permis")); if (x.skipper) tg.appendChild(el("span", "pill", "Skipper possible")); bx.appendChild(tg);
  if (accList(x.acc).length) { var aw = el("div", "lo-acc"); aw.appendChild(el("b", 0, "Accessoires : ")); aw.appendChild(document.createTextNode(accTxt(x.acc))); bx.appendChild(aw); }
  var t = el("div", "lo-prices");
  [["½ journée", +x.prix_demi ? chf(x.prix_demi) : "—"], ["Journée", +x.prix_jour ? chf(x.prix_jour) : "—"], ["Caution", +x.caution ? chf(x.caution) : "Aucune"]].forEach(function (r) { var d = el("div"); d.appendChild(el("span", 0, r[0])); d.appendChild(el("b", 0, r[1])); t.appendChild(d); });
  bx.appendChild(t);
  if (!+x.prix_demi && !+x.prix_jour) bx.appendChild(el("div", "mu", "Prix sur demande auprès du loueur."));
  if (x.descr) { bx.appendChild(el("h3", "dh", "Description")); bx.appendChild(el("p", "lo-ds", x.descr)); }
  if (LONOTE[x.auteur]) { var av = el("div"); bx.appendChild(el("h3", "dh", "Avis des clients")); var hn = el("div", "lo-avh"); hn.appendChild(lrStars(Math.round(LONOTE[x.auteur].moyenne))); hn.appendChild(el("b", 0, String(LONOTE[x.auteur].moyenne).replace(".", ",") + "/5")); hn.appendChild(el("span", "mu", LONOTE[x.auteur].nb + " avis")); bx.appendChild(hn); bx.appendChild(av);
    sb.rpc("loueur_avis", { u: x.auteur }).then(function (r) { (r.data || []).forEach(function (a) { var c = el("div", "lr-av"); var h = el("div", "lr-avh"); h.appendChild(lrStars(a.note)); h.appendChild(el("b", 0, a.nom || "Client")); h.appendChild(el("span", "mu", ago(a.t))); c.appendChild(h); c.appendChild(el("p", 0, a.texte)); av.appendChild(c); }); }); }
  var pi = LOPRO[x.auteur] || {}, by = el("div", "lo-by"); by.appendChild(el("b", 0, loProNom(x.auteur))); by.appendChild(document.createTextNode((pi.port_nom ? " · " + pi.port_nom : "") + " · mis à jour " + ago(x.maj))); bx.appendChild(by);
  var A = el("div", "lo-acts");
  function bt(txt, cls, fn) { var b = el("button", "btn" + (cls ? " " + cls : ""), txt); b.type = "button"; b.onclick = fn; A.appendChild(b); return b; }
  if (x.signale && isAdmin) bt("Rétablir l'annonce", "", function () { sb.from("locations").update({ signale: false }).eq("id", x.id).then(function () { md.close(); load("locations"); toast("Annonce rétablie"); }); });
  if (mine) {
    bt("Modifier l'annonce", "g", function () { md.close(); loOpen(x); });
    bt(x.actif ? "Mettre en pause" : "Réactiver l'annonce", "g", function () { sb.from("locations").update({ actif: !x.actif }).eq("id", x.id).then(function () { md.close(); load("locations"); toast(x.actif ? "Annonce en pause" : "Annonce réactivée"); }); });
  } else if (!x.signale) {
    bt("Réserver ce bateau", "", function () { md.close(); loAsk(x); });
    var C2 = el("div", "lo-ct");
    if (pi.tel) { var tl = el("a", "btn g", "Appeler"); tl.href = "tel:" + pi.tel.replace(/[^0-9+]/g, ""); C2.appendChild(tl); }
    var zz = Z.filter(function (q) { return q[0] === x.port; })[0], pla = pi.port_la != null && (!zz || pi.port_nom === x.port) ? [pi.port_la, pi.port_lo] : zz ? [zz[1], zz[2]] : null;
    if (pla) { var it = el("a", "btn g", "Itinéraire"); it.href = "https://www.google.com/maps/dir/?api=1&destination=" + pla[0] + "," + pla[1]; it.target = "_blank"; it.rel = "noopener"; C2.appendChild(it); }
    if (C2.children.length) A.appendChild(C2);
  }
  bx.appendChild(A);
  if (mine || isAdmin) { var d = el("button", "linkb lo-del", "Supprimer l'annonce"); d.type = "button"; d.onclick = function () { if (confirm("Supprimer cette annonce de location ?")) sb.from("locations").delete().eq("id", x.id).then(function () { md.close(); load("locations"); toast("Annonce supprimée"); }); }; bx.appendChild(d); }
  if (!mine) {
    var r = el("button", "linkb lo-sig", "Signaler cette annonce"); r.type = "button";
    r.onclick = function () { if (!confirm("Signaler cette annonce ? Elle sera masquée et vérifiée.")) return; if (!guestOk(function () { r.onclick(); })) return; sb.from("signalements").insert({ quoi: "location", ref: String(x.id) }).then(function () { LO = LO.filter(function (y) { return y.id !== x.id; }); md.close(); renderLoc(); toast("Annonce signalée, merci."); }); };
    bx.appendChild(r);
  }
}
function loChips() {
  var C = $("loChips"); if (!C) return; C.textContent = "";
  LOCHIPS.forEach(function (k) { var b = el("button", LOF === k[0] ? "on" : "", k[1]); b.type = "button"; b.onclick = function () { LOF = k[0]; renderLoc(); }; C.appendChild(b); });
}
function loNotePill(u) { var n = LONOTE[u], p = el("span", "pill lo-note"); p.appendChild(lrStars(1)); p.appendChild(document.createTextNode(" " + String(n.moyenne).replace(".", ",") + " · " + n.nb + " avis")); return p; }
function loMatch(x) {
  if (!LOF) return true; if (LOF.indexOf("t:") === 0) return x.type === LOF.slice(2);
  return LOF === "np" ? !x.permis : LOF === "sk" ? x.skipper : true;
}
var LOATT = false, LOATTK = false;
function renderLoc() {
  if (typeof vtRender === "function" && vtRender()) return; /* nouvelle vitrine des loueurs (loueurs.js) */
  if (!LOATTK && sb && real()) { LOATTK = true; sb.from("lo_attente").select("uid").eq("uid", uid).maybeSingle().then(function (r) { if (r.data) { LOATT = true; if (cur() === "location") renderLoc(); } }); }
  var q = norm($("loQ").value), L = $("loList"), M2 = $("loMod"); L.textContent = ""; M2.textContent = ""; loChips();
  var loAny = LO.some(function (x) { return x.actif && !x.signale && LOPRO[x.auteur]; }); /* pas de recherche ni de filtres tant qu'aucun bateau n'est publié */
  $("loQ").hidden = !loAny; $("loChips").hidden = !loAny;
  $("loAdd").style.display = loIsPro() ? "" : "none";
  resaDraw(M2);
  var rep = LO.filter(function (x) { return x.signale; });
  if (isAdmin && rep.length) { M2.appendChild(el("h2", 0, "Annonces signalées (" + rep.length + ")")); var g0 = el("div", "lo-grid"); rep.forEach(function (x) { g0.appendChild(loCard(x)); }); M2.appendChild(g0); }
  var mine = LO.filter(function (x) { return x.auteur === uid; });
  if (mine.length) { L.appendChild(el("h2", 0, "Mes bateaux publiés")); var g1 = el("div", "lo-grid"); mine.forEach(function (x) { g1.appendChild(loCard(x)); }); L.appendChild(g1); }
  var res = LO.filter(function (x) { return x.actif && !x.signale && x.auteur !== uid && LOPRO[x.auteur] && loMatch(x) && norm([x.nom, x.type, x.port, x.descr, loProNom(x.auteur)].join(" ")).indexOf(q) > -1; });
  res.sort(function (a, b) { var na = LONOTE[a.auteur], nb = LONOTE[b.auteur]; return ((nb && nb.moyenne) || 0) - ((na && na.moyenne) || 0); }); /* les mieux notés d'abord */
  if (mine.length || res.length) L.appendChild(el("h2", 0, "Bateaux à louer"));
  if (res.length) { var g = el("div", "lo-grid"); res.forEach(function (x) { g.appendChild(loCard(x)); }); L.appendChild(g); return; }
  var others = LO.filter(function (x) { return x.actif && !x.signale && x.auteur !== uid && LOPRO[x.auteur]; }).length;
  if (others) { L.appendChild(el("p", "mu", "Aucun bateau ne correspond à votre recherche.")); return; }
  var e = el("div", "card lo-empty"); e.appendChild(el("b", "lo-et", "Les loueurs du Léman arrivent bientôt"));
  var ol = el("ol", "lo-how");
  ["Choisissez un bateau chez un loueur du lac.", "Appelez-le ou écrivez-lui : vous réservez directement chez lui.", "Au comptoir, montrez votre appli et profitez de son geste pour les membres."].forEach(function (t) { ol.appendChild(el("li", 0, t)); });
  e.appendChild(ol);
  if (!loIsPro() && real()) {
    var pv = el("button", "btn lo-prev", LOATT ? "C'est noté : vous serez prévenu" : "Être prévenu quand ça ouvre"); pv.type = "button"; pv.disabled = !!LOATT;
    pv.onclick = function () {
      pv.disabled = true;
      sb.from("lo_attente").upsert({ uid: uid }).then(function (r) {
        if (r.error) { pv.disabled = false; toast("Action impossible, réessayez."); return; }
        LOATT = true; pv.textContent = "C'est noté : vous serez prévenu";
        if (typeof mySub !== "undefined" && !mySub && window.Notification && Notification.permission !== "granted") toast("Activez les notifications dans Profil pour recevoir l'alerte."); else toast("Vous recevrez une notification dès l'ouverture.");
      });
    };
    e.appendChild(pv);
  }
  if (loIsPro()) e.appendChild(el("div", "mu", "Rendez vos bateaux visibles depuis votre Espace loueur › Ma flotte pour apparaître ici."));
  L.appendChild(e);
  if (!loIsPro()) { var vl = el("div", "card cl-new"), va = el("a", "btn g", "Créer ma vitrine"); vl.appendChild(el("b", 0, "Vous louez des bateaux ?")); vl.appendChild(el("div", "mu", "Préparez votre vitrine dès maintenant : vos bateaux, vos ports, vos prix. Les clients vous appelleront directement.")); va.href = "#ma-vitrine"; vl.appendChild(va); L.appendChild(vl); }
}
/* ----- réservations en ligne : côté client ----- */
var RST = { demande: ["En attente de réponse", "wait"], acceptee: ["Confirmée", "ok"], refusee: ["Pas disponible", "no"], annulee: ["Annulée", "off"] };
function resaMine() {
  if (!sb || !real()) { MYRESA = []; return; }
  sb.from("reservations").select("*").eq("client", uid).gte("fin", new Date(Date.now() - 2 * 864e5).toISOString()).order("debut").limit(30).then(function (r) { MYRESA = r.data || []; if (cur() === "location") renderLoc(); });
}
function resaDraw(W) {
  var R = MYRESA.filter(function (r) { return r.statut !== "annulee" || ts(r.t) > Date.now() - 864e5; }); if (!R.length) return;
  W.appendChild(el("h2", 0, "Mes réservations"));
  R.forEach(function (r) {
    var c = el("div", "card resa-it"), st = RST[r.statut] || [r.statut, ""];
    var h = el("div", "resa-h"); h.appendChild(el("b", 0, r.bateau)); h.appendChild(el("span", "resa-st " + st[1], st[0])); c.appendChild(h);
    c.appendChild(el("div", 0, dtTxt(r.debut) + " → " + hhmm(r.fin) + " · " + r.personnes + " pers."));
    c.appendChild(el("div", "mu", loProNom(r.loueur) + ((LOPRO[r.loueur] || {}).port_nom ? " · " + LOPRO[r.loueur].port_nom : "")));
    if (r.statut === "refusee" && r.reponse) c.appendChild(el("div", "mu", "Message du loueur : « " + r.reponse + " »"));
    if (r.statut === "acceptee") c.appendChild(el("div", "okm", "Présentez-vous au loueur à l'heure prévue. Il vous fera scanner le QR code du suivi de sécurité au départ."));
    if (r.statut === "acceptee" && ts(r.fin) > Date.now()) { var rg = el("a", "btn sm rg-go", "Avant de partir : les 6 règles du lac"); rg.href = "#regles"; c.appendChild(rg); }
    var A = el("div", "resa-a"), tel = (LOPRO[r.loueur] || {}).tel;
    if (tel) { var a = el("a", "btn g sm", "Appeler le loueur"); a.href = "tel:" + tel.replace(/[^0-9+]/g, ""); A.appendChild(a); }
    if ((r.statut === "demande" || r.statut === "acceptee") && ts(r.debut) > Date.now()) {
      var x = el("button", "btn g sm", "Annuler"); x.type = "button";
      x.onclick = function () { if (!x.dataset.ok) { x.dataset.ok = "1"; x.textContent = "Confirmer l'annulation"; return; } x.disabled = true; sb.rpc("resa_annuler", { r: r.id }).then(function (q) { if (q.error) toast("Annulation impossible. Appelez le loueur."); else toast("Réservation annulée"); resaMine(); }); };
      A.appendChild(x);
    }
    if (A.children.length) c.appendChild(A);
    W.appendChild(c);
  });
}
document.addEventListener("visibilitychange", function () { if (!document.hidden && cur() === "location") resaMine(); });
/* formulaire en 3 étapes */
function loGo(n) {
  loStep = n; [1, 2, 3].forEach(function (i) { $("loS" + i).hidden = i !== n; $("loSteps").children[i - 1].className = i === n ? "on" : i < n ? "done" : ""; });
  $("loNx").textContent = n === 3 ? (LOBAT != null || loEd ? "Enregistrer" : "Publier l'annonce") : "Suivant";
  $("loCx").textContent = n === 1 ? "Annuler" : "Retour"; loMsg();
  if (n === 3) loPreview();
  try { $("loForm").scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
}
function loData() {
  return { nom: $("loNo").value.trim(), type: $("loTy").value, port: $("loPo").value, places: Math.min(30, Math.max(1, +$("loPl").value || 1)), caution: Math.max(0, +$("loCa").value || 0),
    prix_demi: Math.max(0, +$("loPd").value || 0), prix_jour: Math.max(0, +$("loPj").value || 0), permis: $("loPe").checked, skipper: $("loSk").checked, descr: $("loDs").value.trim() };
}
function loDataFull() { var d = loData(); if (LOBAT != null) { d.bateau = LOBAT; d.actif = $("loVis").checked; var ac = accList((lrEntry(LOBAT) || {}).acc); d.acc = ac.length ? ac : null; } return d; }
function loPhDraw() {
  var W = $("loPhs"); W.textContent = ""; var old = loEd ? photosOf("loc-" + loEd) : [];
  old.forEach(function (p) { var t = el("div", "lo-pht"); var i = el("img"); i.alt = ""; i.src = photoUrl(p.chemin); t.appendChild(i); W.appendChild(t); });
  loFiles.forEach(function (f, k) { var t = el("div", "lo-pht"); var i = el("img"); i.alt = ""; i.src = f.u; t.appendChild(i); var x = el("button", "lo-phx", "✕"); x.type = "button"; x.setAttribute("aria-label", "Retirer cette photo"); x.onclick = function () { loFiles.splice(k, 1); loPhDraw(); }; t.appendChild(x); W.appendChild(t); });
  var n = old.length + loFiles.length;
  $("loPhSt").textContent = n ? n + " photo" + (n > 1 ? "s" : "") + (old.length ? " (dont " + old.length + " déjà publiée" + (old.length > 1 ? "s" : "") + ", gérables depuis la fiche)" : "") + ". La première est la photo principale." : "Au moins une photo. La première sera la photo principale.";
}
$("loPhIn").onchange = function () {
  Array.prototype.forEach.call(this.files || [], function (f) { if (loFiles.length < 8) loFiles.push({ f: f, u: URL.createObjectURL(f) }); });
  this.value = ""; loPhDraw();
};
function loPreview() {
  var W = $("loPrev"); W.textContent = ""; var d = loData(); d.actif = true; d.id = loEd;
  var img = loFiles[0] ? loFiles[0].u : null; W.appendChild(loCard(d, img || (loPhotos(d)[0] && photoUrl(loPhotos(d)[0].chemin)) || null));
}
function loOpen(x) {
  loEd = x ? x.id : null; loFiles = [];
  $("loNo").value = x ? x.nom : ""; $("loTy").value = x ? x.type : LTYPES[0]; loPorts(x ? x.port : ((me() && me().port) || ""));
  $("loPl").value = x ? x.places : 6; $("loCa").value = x && +x.caution ? x.caution : ""; $("loPd").value = x && +x.prix_demi ? x.prix_demi : ""; $("loPj").value = x && +x.prix_jour ? x.prix_jour : "";
  $("loPe").checked = x ? x.permis : true; $("loSk").checked = x ? x.skipper : false; $("loDs").value = x ? x.descr : "";
  $("loForm").hidden = false; $("loAdd").hidden = true; loPhDraw(); loGo(1);
}
function loClose() { $("loForm").hidden = true; $("loAdd").hidden = false; loEd = null; loFiles = []; LOBAT = null; $("loVisL").hidden = true; if (LOFMD) { var m = LOFMD; LOFMD = null; m.close(); } }
/* fiche publique d'un bateau de la flotte : le formulaire d'annonce s'ouvre dans une fenêtre */
var LOBAT = null, LOFMD = null;
function loAnnOf(n) { return LO.filter(function (x) { return x.auteur === LRUID && (x.bateau === n || (!x.bateau && x.nom === n)); })[0] || null; }
function loFleetOpen(n, vis) {
  var f = $("loForm"), home = f.parentNode, nx = f.nextSibling, an = loAnnOf(n);
  if (LOFMD) LOFMD.close();
  LOFMD = modal("Fiche publique · " + n, function () { f.hidden = true; home.insertBefore(f, nx); if (LOFMD) { LOFMD = null; loClose(); } });
  loOpen(an); LOBAT = n;
  if (!an) { var be = lrEntry(n) || {}; $("loNo").value = n; if (be.t && LTYPES.indexOf(be.t) >= 0) $("loTy").value = be.t; if (be.pl) $("loPl").value = Math.min(30, be.pl); if (be.pe != null) $("loPe").checked = !!be.pe; if (be.cv && !$("loDs").value) $("loDs").value = be.cv + " CV. "; }
  $("loVis").checked = an ? (vis == null ? !!an.actif : vis) : !!vis; $("loVisL").hidden = false;
  LOFMD.bx.appendChild(f); loGo(1);
}
$("loAdd").onclick = function () { location.hash = "loueur"; setTimeout(function () { lrTab("flotte"); }, 250); };
$("loCx").onclick = function () { if (loStep > 1) loGo(loStep - 1); else loClose(); };
$("loTy").onchange = function () { if (this.value === "Bateau sans permis" || this.value === "Paddle / kayak") $("loPe").checked = false; };
$("loNx").onclick = function () {
  var d = loDataFull();
  if (loStep === 1) {
    if (d.nom.length < 2) { loMsg("Indiquez le nom ou le modèle du bateau."); return; }
    if (!d.port) { loMsg("Choisissez le port."); return; }
    if (!loFiles.length && !(loEd && photosOf("loc-" + loEd).length)) { loMsg("Ajoutez au moins une photo du bateau : c'est ce qui donne envie de louer."); return; }
    loGo(2); return;
  }
  if (loStep === 2) { loGo(3); return; }
  var btn = $("loNx"); btn.disabled = true; loMsg();
  var q = loEd ? sb.from("locations").update(d).eq("id", loEd).select().single() : sb.from("locations").insert(Object.assign({ lac: LAC_ID }, d)).select().single();
  q.then(function (r) {
    if (r.error || !r.data) { btn.disabled = false; loMsg("Publication impossible. Réessayez."); return; }
    var id = r.data.id, files = loFiles.slice(), n = 0, wasEd = !!loEd;
    var up = files.reduce(function (pr, f) {
      return pr.then(function () { var path = uid + "/" + Date.now() + "-" + (n++) + ".jpg";
        return shrink(f.f, 1600).then(function (blob) { return sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" }); })
          .then(function (u) { if (u.error) throw u.error; return sb.from("photos").insert({ lac: LAC_ID, k: "loc-" + id, chemin: path, c: "" }); })
          .catch(function () { n = -99; }); });
    }, Promise.resolve());
    if (files.length) loMsg("Envoi des photos…");
    up.then(function () {
      var fromFleet = LOBAT != null, vis = d.actif; btn.disabled = false; loClose(); load("locations"); load("photos"); if (fromFleet) setTimeout(lrFleetDraw, 900);
      toast(n < 0 ? "Fiche enregistrée, mais une photo n'a pas pu être envoyée. Ajoutez-la depuis la fiche." : fromFleet ? (vis ? "Fiche enregistrée : le bateau est visible dans Louer un bateau" : "Fiche enregistrée, pas encore visible") : wasEd ? "Annonce mise à jour" : "Votre bateau est en ligne !");
    });
  });
};
/* réservation en ligne : le client choisit jour, heure et durée ; le loueur accepte ou refuse */
function loAsk(x) {
  if (!requireProfile(null, "Pour réserver un bateau, créez votre compte gratuit. C'est l'affaire d'une minute.")) return;
  var md = modal("Réserver « " + x.nom + " »"), bx = md.bx;
  bx.appendChild(el("div", "mu", loProNom(x.auteur) + (x.port ? " · " + x.port : "")));
  var d = el("input", "f"); d.type = "date"; d.min = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10); d.value = d.min;
  var h = el("select", "f"); for (var m = 7 * 60; m <= 20 * 60; m += 30) { var o = el("option", 0, String(Math.floor(m / 60)).padStart(2, "0") + ":" + String(m % 60).padStart(2, "0")); o.value = m; h.appendChild(o); } h.value = 600;
  var du = el("select", "f"); [[60, "1 heure"], [120, "2 heures"], [180, "3 heures"], [240, "½ journée (4 h)"], [480, "Journée (8 h)"]].forEach(function (t) { var o = el("option", 0, t[1]); o.value = t[0]; du.appendChild(o); }); du.value = 240;
  var pe = el("input", "f"); pe.type = "number"; pe.min = 1; pe.max = x.places; pe.value = Math.min(2, x.places);
  var tel = el("input", "f"); tel.type = "tel"; tel.maxLength = 25; tel.placeholder = "ex. 079 123 45 67"; tel.value = ls("nc-resa-tel") || "";
  var ms = el("textarea", "f"); ms.rows = 3; ms.maxLength = 500; ms.placeholder = "Une question, une demande particulière (skipper, ski nautique…)";
  var row = el("div", "row"), c1 = el("div"), c2 = el("div");
  c1.appendChild(el("label", "l", "Jour")); c1.appendChild(d); c2.appendChild(el("label", "l", "Heure de départ")); c2.appendChild(h); row.appendChild(c1); row.appendChild(c2); bx.appendChild(row);
  [["Durée", du], ["Nombre de personnes (max. " + x.places + ")", pe], ["Votre téléphone (pour que le loueur puisse vous joindre) *", tel], ["Message (facultatif)", ms]].forEach(function (f) { bx.appendChild(el("label", "l", f[0])); bx.appendChild(f[1]); });
  var AP = null; if (accList(x.acc).length) { bx.appendChild(el("label", "l", "Accessoires")); AP = accPicker(x.acc, []); bx.appendChild(AP.box); AP.cbs.forEach(function (k) { k[0].onchange = function () { upd(); }; }); }
  var busy = el("div", "resa-busy"); bx.appendChild(busy);
  var pr = el("div", "resa-pr"); bx.appendChild(pr);
  var msg = el("div", "err"); var go = el("button", "btn", "Envoyer ma demande"); go.type = "button";
  var B = [];
  function span() { var a = new Date(d.value + "T00:00"); a.setMinutes(+h.value); return [a, new Date(a.getTime() + (+du.value) * 6e4)]; }
  function clash() { var S = span(); return B.filter(function (b) { return ts(b.debut) < S[1].getTime() && ts(b.fin) > S[0].getTime(); })[0]; }
  function upd() {
    var c = clash(); busy.textContent = "";
    if (B.length) { busy.appendChild(el("b", 0, "Déjà réservé ce jour-là : ")); busy.appendChild(document.createTextNode(B.map(function (b) { return hhmm(b.debut) + "–" + hhmm(b.fin); }).join(", "))); }
    else if (d.value) busy.appendChild(el("span", "okm", "Bateau libre toute la journée"));
    busy.className = "resa-busy" + (c ? " no" : "");
    var mn = +du.value, p = mn >= 480 && +x.prix_jour ? chf(x.prix_jour) : mn >= 240 && mn < 480 && +x.prix_demi ? chf(x.prix_demi) : "";
    var ach = AP ? AP.get() : [], ax = ach.reduce(function (t2, k) { return t2 + (+k.p || 0); }, 0), base = mn >= 480 && +x.prix_jour ? +x.prix_jour : mn >= 240 && mn < 480 && +x.prix_demi ? +x.prix_demi : 0;
    if (p && ax) p = chf(base + ax) + " (dont accessoires " + chf(ax) + ")";
    pr.textContent = p ? "Prix indicatif : " + p + " · à régler sur place chez le loueur" : ax ? "Accessoires : +" + chf(ax) + " · prix du bateau chez le loueur" : "Prix et paiement : directement chez le loueur";
    msg.textContent = c ? "Ce créneau chevauche une autre réservation (" + hhmm(c.debut) + "–" + hhmm(c.fin) + "). Choisissez une autre heure." : "";
  }
  function dispo() { if (!d.value) return; var a = new Date(d.value + "T00:00"); sb.rpc("lo_dispo", { u: x.auteur, b: x.bateau || x.nom, d0: a.toISOString(), d1: new Date(a.getTime() + 864e5).toISOString() }).then(function (r) { B = (r.data || []).sort(function (p, q) { return ts(p.debut) - ts(q.debut); }); upd(); }); }
  d.onchange = dispo; h.onchange = upd; du.onchange = upd; dispo(); upd();
  bx.appendChild(msg); bx.appendChild(go);
  bx.appendChild(el("div", "mu", "Rien n'est payé dans l'appli. Le loueur confirme votre demande, vous recevez une notification."));
  go.onclick = function () {
    var S = span(), t = tel.value.trim();
    if (!d.value) { msg.textContent = "Choisissez le jour."; return; }
    if (S[0].getTime() < Date.now() - 15 * 6e4) { msg.textContent = "Cette heure est déjà passée."; return; }
    if (clash()) { upd(); return; }
    if (t.replace(/[^0-9]/g, "").length < 9) { msg.textContent = "Indiquez votre numéro de téléphone."; return; }
    go.disabled = true; ls("nc-resa-tel", t);
    var achosen = AP ? AP.get() : [];
    sb.from("reservations").insert({ acc: achosen.length ? achosen : null, loueur: x.auteur, annonce: x.id, bateau: x.bateau || x.nom, client_nom: (me() && me().pseudo) || "", client_tel: t, debut: S[0].toISOString(), fin: S[1].toISOString(), personnes: Math.min(x.places, Math.max(1, +pe.value || 1)), message: ms.value.trim() }).then(function (r) {
      go.disabled = false; if (r.error) { msg.textContent = "Envoi impossible. Réessayez."; return; }
      md.close(); toast("Demande envoyée ! Vous serez prévenu dès que le loueur répond."); resaMine();
    });
  };
}
/* suivi de sécurité entre membres : ouvre l'Espace loueur (mode membre) avec ce bateau */
var LRPRE = null;
function loSuivi(x) {
  sb.rpc("lo_suivi_activer").then(function (r) {
    if (r.error || !r.data) { toast("Suivi indisponible, réessayez."); return; }
    LOUEUR = r.data; LRUID = r.data.uid; lrTitles();
    var go = function () { LRPRE = x.nom; if (cur() === "loueur") lrEnter(); else location.hash = "loueur"; };
    if (lrFleet().indexOf(x.nom) >= 0) { go(); return; }
    var z = Z.filter(function (q) { return q[0] === x.port; })[0], pt = {}; if (z) pt[x.nom] = { p: x.port };
    lrFleetSave(lrFleet().concat([x.nom]), pt, go);
  });
}
$("loQ").oninput = renderLoc;

/* ================= NOTIFICATIONS PUSH ================= */
/* iPhone dans Safari (appli pas ajoutée à l'écran d'accueil) : les notifications n'y fonctionnent pas (déc. 2026) */
var IOSWEB = (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) && !(navigator.standalone === true || matchMedia("(display-mode: standalone)").matches);
/* iPhone, lien ouvert dans Facebook, Instagram ou Messenger : il faut d'abord passer dans Safari (29 déc. 2026) */
var IOSAPP = IOSWEB && /FBAN|FBAV|FB_IAB|Instagram|Messenger/.test(navigator.userAgent);
function iosGuide(fin) {
  var md = modal(L2("Notifications sur iPhone", "Benachrichtigungen auf dem iPhone"), typeof fin === "function" ? fin : null), bx = md.bx;
  bx.appendChild(el("p", 0, L2("Sur iPhone, les notifications marchent seulement si Nauticonnect est ajoutée à votre écran d'accueil. Une petite minute suffit :", "Auf dem iPhone funktionieren Benachrichtigungen nur, wenn Nauticonnect zum Home-Bildschirm hinzugefügt wurde. Eine Minute genügt:")));
  var S = [];
  if (IOSAPP) S.push(L2("Vous êtes dans Facebook ou Instagram. Touchez ••• puis « Ouvrir dans le navigateur ». Sinon, copiez le lien ci-dessous et collez-le dans Safari.", "Sie sind in Facebook oder Instagram. Tippen Sie auf ••• und dann auf « Im Browser öffnen ». Oder kopieren Sie den Link unten und fügen Sie ihn in Safari ein."));
  S.push(L2("Dans Safari, touchez Partager : le carré avec la flèche vers le haut.", "Tippen Sie in Safari auf Teilen: das Quadrat mit dem Pfeil nach oben."),
    L2("Choisissez « Sur l'écran d'accueil », puis « Ajouter ».", "Wählen Sie « Zum Home-Bildschirm », dann « Hinzufügen »."),
    L2("Ouvrez Nauticonnect avec l'icône du marin. Reconnectez-vous si l'appli le demande.", "Öffnen Sie Nauticonnect über das Seemann-Symbol. Melden Sie sich wieder an, falls nötig."),
    L2("Touchez « Activer les notifications », puis « Autoriser ».", "Tippen Sie auf « Mitteilungen aktivieren », dann auf « Erlauben »."));
  var o = el("ol", "nfg"); S.forEach(function (t, k) { var li = el("li"); li.appendChild(el("span", "wl-n", String(k + 1))); li.appendChild(el("span", 0, t)); o.appendChild(li); }); bx.appendChild(o);
  if (IOSAPP) {
    var cp = el("button", "btn", L2("Copier le lien", "Link kopieren")); cp.type = "button";
    cp.onclick = function () { var u = "https://nauticonnect.ch/"; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { toast(L2("Lien copié", "Link kopiert")); }, function () { prompt(L2("Copiez ce lien :", "Kopieren Sie diesen Link:"), u); }); };
    bx.appendChild(cp);
  }
  var ok = el("button", "btn" + (IOSAPP ? " g" : ""), L2("Compris", "Verstanden")); ok.type = "button"; ok.style.marginTop = "8px"; ok.onclick = md.close; bx.appendChild(ok);
}
/* dernière étape de l'inscription : les notifications, seules sur un écran (29 déc. 2026). Sur 27 nouveaux sans notifications, 19 étaient sur iPhone et ne voyaient aucune marche à suivre */
function nfEtape(suite) {
  suite = suite || function () {};
  if (!(pushOk || IOSWEB) || (mySub && myAbo) || cptRelai() || (pushOk && Notification.permission === "denied")) { suite(); return; }
  popMark(); ls("nc-notif-inv", String(Date.now()));
  var fait = false, tm = 0, guide = false;
  var md = modal(L2("Dernière étape", "Letzter Schritt"), function () { clearInterval(tm); if (!fait && !guide) { fait = true; suite(); } }), bx = md.bx; bx.classList.add("nf-et");
  var im = el("img", "nf-inv-m"); im.src = "marin-face-300.png?v=2"; im.alt = ""; bx.appendChild(im);
  bx.appendChild(el("h2", 0, L2("Soyez prévenu à temps", "Rechtzeitig gewarnt")));
  bx.appendChild(el("p", "mu", L2("Sans les notifications, un appel à l'aide ne vous parvient que si l'appli est ouverte.", "Ohne Benachrichtigungen erreicht Sie ein Hilferuf nur, wenn die App offen ist.")));
  var u = el("ul", "nf-et-l");
  [[L2("Un bateau en difficulté", "Ein Boot in Not"), L2("Les membres peuvent aller l'aider", "Die Mitglieder können helfen")],
   [L2("Vaudaire et coups de vent", "Vaudaire und Sturmböen"), L2("Avant que ça se lève", "Bevor der Wind auffrischt")],
   [L2("Vos messages", "Ihre Nachrichten"), L2("Quand on vous écrit sur le Ponton", "Wenn Ihnen jemand auf dem Ponton schreibt")]].forEach(function (t) { var li = el("li"); li.appendChild(el("b", 0, t[0])); li.appendChild(el("span", 0, t[1])); u.appendChild(li); });
  bx.appendChild(u);
  var go = el("button", "btn nf-et-go", IOSWEB ? L2("Voir comment faire", "So geht's") : L2("Activer les notifications", "Mitteilungen aktivieren")); go.type = "button";
  go.onclick = function () {
    if (IOSWEB) { guide = true; md.close(); iosGuide(function () { if (!fait) { fait = true; suite(); } }); return; }
    pushEnable(); clearInterval(tm);
    tm = setInterval(function () { if ((mySub && myAbo) || Notification.permission === "denied") md.close(); }, 500);
  };
  bx.appendChild(go);
  var no = el("button", "linkb nf-et-no", L2("Plus tard", "Später")); no.type = "button"; no.onclick = md.close; bx.appendChild(no);
  bx.appendChild(el("p", "mu nf-et-n", L2("Vous choisissez ce que vous recevez dans Profil › Notifications.", "Unter Profil › Mitteilungen wählen Sie, was Sie erhalten.")));
}
var pushOk = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window && !!CFG.vapid;
var mySub = null, myAbo = null;
function b64u(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; var r = atob(s), a = new Uint8Array(r.length); for (var i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a; }
/* corne de brume : jouée par l'appli quand un SOS (ou un exercice) arrive pendant qu'elle est ouverte */
/* même corne que celle des SOS détectés en direct (horn) ; pas deux fois de suite si les deux arrivent ensemble */
var hornLast = 0;
function corne(force) { if (!force && (!hornOn() || Date.now() - hornLast < 15000)) return; hornLast = Date.now(); horn(); }
if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", function (e) { if (e.data && e.data.nc === "sos" && document.visibilityState === "visible") corne(); });
/* déc. 2026 : à l'ouverture de l'appli, on efface les notifications Nauticonnect restées dans le volet (sinon Samsung garde un chiffre fantôme sur l'icône) ; les alertes SOS, bateaux en difficulté et exercices SOS restent jusqu'à ce que le membre les touche */
function notifsClear() { if (!("serviceWorker" in navigator) || document.visibilityState !== "visible") return; navigator.serviceWorker.getRegistration().then(function (r) { return r && r.getNotifications ? r.getNotifications() : []; }).then(function (ns) { ns.forEach(function (n) { var c = /^cpt-([0-9a-f-]{36})-/.exec(n.tag || ""); if (c ? c[1] === uid : !/^(corne:)?(sos|sig|exo)-/.test(n.tag || "")) n.close(); }); }).catch(function () {}); }
notifsClear(); document.addEventListener("visibilitychange", notifsClear);
if ($("cbPlay")) $("cbPlay").onclick = function () { corne(true); };
function swReg() { return navigator.serviceWorker.getRegistration().then(function (r) { return r || navigator.serviceWorker.register("sw.js"); }).then(function () { return navigator.serviceWorker.ready; }); }
var pushKnown = false;
function pushRefresh() {
  if (!pushOk || !real()) { mySub = null; myAbo = null; pushKnown = true; notifUI(); return Promise.resolve(); }
  var r; return swReg().then(function (x) { r = x; return r.pushManager.getSubscription(); }).then(function (s) {
    if (!s && Notification.permission === "granted" && !ls("nc-push-off")) return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(CFG.vapid) }).then(function (n) { return pushSave(n); }); /* déjà autorisé : on réabonne sans rien demander */
    mySub = s; if (!s) { myAbo = null; pushKnown = true; notifUI(); return; }
    cptAbo(s);
    return sb.from("push_abos").select("*").eq("endpoint", s.endpoint).maybeSingle().then(function (r) {
      myAbo = r.data || null; pushKnown = true;
      if (myAbo) cptPrincipal(s); else if (cptRelai()) { notifUI(); return; } /* deux comptes : l'autre compte tient déjà l'abonnement de ce téléphone */
      if (!myAbo && Notification.permission === "granted" && !ls("nc-push-off")) return pushSave(s); /* réabonner ce compte sur cet appareil */
      if (myAbo && ((myAbo.lang || "fr") !== (window.NC_LANG === "de" ? "de" : "fr") || myAbo.dev !== devId())) return pushSave(s, {}); /* langue à jour + empreinte de l'appareil (anti-doublons) */ /* langue des notifications = langue de l'appli */
      notifUI();
    });
  }).catch(function () { pushKnown = true; notifUI(); });
}
/* empreinte de l'appareil (modèle + écran) : le serveur ne garde qu'un abonnement par téléphone, pour éviter les notifications en double */
function devId() { var t = [navigator.userAgent, screen.width + "x" + screen.height, window.devicePixelRatio || 1].join("|"), h = 0; for (var i = 0; i < t.length; i++) { h = (h * 31 + t.charCodeAt(i)) | 0; } return "d" + (h >>> 0).toString(36); }
function pushSave(s, prefs) {
  var j = s.toJSON(), o = { endpoint: s.endpoint, uid: uid, p256dh: j.keys.p256dh, auth: j.keys.auth, maj: nowIso(), lang: window.NC_LANG === "de" ? "de" : "fr", dev: devId() };
  if (prefs) for (var k in prefs) o[k] = prefs[k];
  return sb.from("push_abos").upsert(o, { onConflict: "endpoint" }).select().maybeSingle().then(function (r) { if (r.error) { if (r.error.code === "42501" && cptRepare(s)) return; throw r.error; } myAbo = r.data; mySub = s; pushKnown = true; cptPrincipal(s); notifUI(); });
}
/* navigateur Samsung ou Chrome : le chemin des réglages n'est pas le même */
/* appli Play Store (TWA) : Android ouvre la page avec un referrer android-app://, on s'en souvient */
try { if (/^android-app:\/\//.test(document.referrer)) ls("nc-twa", "1"); } catch (e) {}
function isTwa() { return ls("nc-twa") === "1"; }
/* Android dans le navigateur : proposer l'appli Google Play, jamais à ceux qui l'ont déjà (26 déc. 2026) */
$("psBox").hidden = !/Android/i.test(navigator.userAgent) || sbTwa();
$("psBox").onclick = function () { vue("google-play"); };
function isSamsung() { return /SamsungBrowser/.test(navigator.userAgent); }
function notifHelp() {
  /* déc. 2026 : marche à suivre étape par étape selon le cas (appli Play Store, Chrome, Samsung Internet) */
  if (isSamsung()) return "Samsung Internet bloque souvent les notifications de Nauticonnect. Le plus simple : mettez Chrome comme navigateur par défaut (Réglages du téléphone › Applications › Choisir les applications par défaut › Application de navigation › Chrome), puis rouvrez Nauticonnect et réactivez les notifications.";
  if (isTwa() || matchMedia("(display-mode: standalone)").matches) return "Pour les débloquer :\n1. Réglages du téléphone › Applications › Nauticonnect Léman › Notifications › Autoriser.\n2. Si c'est encore bloqué : ouvrez Chrome › ⋮ › Paramètres › Paramètres des sites › Notifications, touchez nauticonnect.ch › Autoriser.\n3. Revenez ici et touchez « Réparer les notifications ».";
  return "Pour les débloquer :\n1. Dans Chrome : ⋮ › Paramètres › Paramètres des sites › Notifications, touchez nauticonnect.ch › Autoriser.\n2. Réglages du téléphone › Applications › Chrome › Notifications › Autoriser.\n3. Revenez ici et touchez « Réparer les notifications ».";
}
/* une étape qui ne répond pas (fenêtre d'autorisation bloquée, etc.) ne doit pas laisser le bouton muet */
function withTimeout(p, ms, what) { return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error("délai dépassé : " + what)); }, ms); })]); }
function pushLog(log) { try { if (sb && real()) sb.from("push_diag").insert({ info: { log: log, ua: navigator.userAgent, standalone: matchMedia("(display-mode: standalone)").matches, auto: true } }).then(function () {}); } catch (e) {} }
var pushBusy = false;
function pushEnable(prefs) {
  if (!pushOk) { toast("Votre navigateur ne gère pas les notifications. Installez l'appli sur l'écran d'accueil."); pushLog(["navigateur non compatible"]); return; }
  if (!requireProfile(null, "Pour recevoir l'alerte vaudaire et les appels à l'aide sur votre téléphone, créez votre compte gratuit.")) return; ls("nc-push-off", "");
  if (pushBusy) { toast("Une fenêtre s'affiche : touchez « Autoriser »."); return; }
  pushBusy = true; setTimeout(function () { pushBusy = false; }, 25000);
  var log = ["autorisation avant : " + Notification.permission];
  toast(Notification.permission === "granted" ? "Activation des notifications…" : "Une fenêtre va s'afficher : touchez « Autoriser ».", 6000);
  withTimeout(Notification.requestPermission(), 20000, "fenêtre d'autorisation").then(function (p) {
    log.push("autorisation après : " + p);
    pushBusy = false;
    if (p === "default") { pushLog(log); toast("Vous n'avez pas répondu. Attention : si la demande est ignorée plusieurs fois, le téléphone la bloque. Réessayez et touchez « Autoriser ».", 9000); notifUI(); return; }
    if (p !== "granted") { pushLog(log); toast("Notifications bloquées. Suivez les étapes affichées dans Profil.", 7000); notifUI(); return; }
    return withTimeout(swReg(), 15000, "service worker").then(function (r) { log.push("service worker : ok"); return r.pushManager.getSubscription().then(function (s) { return s || withTimeout(r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(CFG.vapid) }), 20000, "abonnement"); }); })
      .then(function (s) { log.push("abonnement : ok"); return pushSave(s, prefs && (prefs.vent || prefs.lacs) ? prefs : null); }).then(function () { log.push("enregistré : ok"); pushLog(log); toast(prefs && prefs.vent ? "Alerte vaudaire activée sur ce téléphone !" : "Notifications activées !"); renderVd(); });
  }).catch(function (e) {
    log.push("ERREUR : " + ((e && (e.name + " " + e.message)) || e)); pushLog(log);
    toast(/délai/.test(String(e && e.message)) ? "Le téléphone ne répond pas. Fermez complètement l'appli, rouvrez-la et réessayez. Si ça bloque encore : " + notifHelp() : "Activation impossible. Réessayez.", 9000);
  });
}
function pushDisable() {
  var s = mySub; if (!s) return Promise.resolve();
  return sb.from("push_abos").delete().eq("endpoint", s.endpoint).then(function () { return s.unsubscribe(); }).then(function () { mySub = null; myAbo = null; notifUI(); });
}
function notifUI() {
  var on = !!(mySub && myAbo), den = pushOk && Notification.permission === "denied";
  if (!on && !den && cptRelai()) { /* second compte : messages reçus, réglages sur le compte principal */
    $("nfState").textContent = "Activées pour vos deux comptes sur ce téléphone. Les réglages (SOS, vent, astuces) se font sur le compte " + cptP().n + "."; if ($("nfSum")) $("nfSum").textContent = "Activées";
    $("nfOn").hidden = true; $("nfPrefs").hidden = true; $("notifAsk").hidden = true; if ($("waNotif")) $("waNotif").hidden = true; renderVd(); return;
  }
  $("nfState").textContent = !pushOk ? "Pas disponible sur ce navigateur. Installez l'appli sur l'écran d'accueil (Chrome)." : den ? "Bloquées sur ce téléphone. " + notifHelp() : on ? "Activées sur ce téléphone." : "Désactivées.";
  if ($("nfSum")) $("nfSum").textContent = on ? "Activées" : den ? "Bloquées" : "Désactivées";
  $("nfOn").hidden = on || !pushOk || den; $("nfPrefs").hidden = !on;
  if (on) { $("nfMsg").checked = myAbo.msg; $("nfSos").checked = myAbo.sos; $("nfVent").checked = myAbo.vent; $("nfAstuce").checked = myAbo.astuce !== false; $("nfBaro").checked = myAbo.baro !== false; baroSegUI(); }
  /* accueil : rappel tant que les notifications sont coupées (le « Plus tard » ne vaut que 7 jours), aide si elles sont bloquées */
  var ask = $("notifAsk"), later = +ls("nc-notif-later") || 0; ask.hidden = !((pushOk || IOSWEB) && me() && !on && (den || Date.now() - later > 2 * 864e5));
  if (!ask.hidden) { /* déc. 2026 : gros bouton encadré en haut de l'accueil, « Plus tard » ne cache que 2 jours */ $("notifAskT").textContent = den ? "Notifications bloquées" : "Activer les notifications"; $("notifAskS").textContent = den ? "Touchez pour savoir comment les débloquer" : IOSWEB ? "Sur iPhone : touchez pour savoir comment" : "Messages, vent, météo du week-end"; $("notifAskNo").hidden = den; }
  if ($("waNotif")) $("waNotif").hidden = !(pushOk && me() && !on && !den);
  renderVd(); notifInvite(on, den);
}
/* déc. 2026 : fenêtre d'invitation à l'ouverture pour ceux qui n'ont pas activé les notifications (au plus une fois par semaine) */
var nfInvDone = false;
function notifInvite(on, den) {
  if (nfInvDone || on || !(pushOk || IOSWEB) || !pushKnown || !real() || Date.now() - (+ls("nc-notif-inv") || 0) < 7 * 864e5) return;
  nfInvDone = true;
  setTimeout(function () {
    if (mySub && myAbo) return; var it = $("ncIntro"); if ((it && !it.hidden) || !popFree()) { setTimeout(function () { nfInvDone = false; notifUI(); }, it && !it.hidden ? 2500 : 6e5); return; }
    popMark(); ls("nc-notif-inv", String(Date.now()));
    var md = modal(den ? "Notifications bloquées" : "Ne ratez pas les SOS du lac"), bx = md.bx; bx.classList.add("nf-inv");
    var im = el("img", "nf-inv-m"); im.src = "marin-face-300.png?v=2"; im.alt = ""; bx.appendChild(im);
    bx.appendChild(el("p", 0, den ? "Les notifications de Nauticonnect sont bloquées sur ce téléphone : vous ne recevrez pas les SOS des bateaux proches." : "Activez les notifications pour être prévenu quand un bateau est en difficulté près de vous, en cas de vaudaire ou de coup de vent, et quand on vous écrit sur le Ponton."));
    var go = el("button", "btn", den ? "Comment les débloquer" : IOSWEB ? L2("Voir comment faire", "So geht's") : "Activer les notifications"); go.type = "button";
    go.onclick = function () { md.close(); if (IOSWEB) iosGuide(); else if (den) toast(notifHelp(), 15000); else pushEnable(); }; bx.appendChild(go);
    var no = el("button", "btn g", "Plus tard"); no.type = "button"; no.style.marginTop = "8px"; no.onclick = md.close; bx.appendChild(no);
  }, 3500);
}
function nfPrefs() { return { msg: $("nfMsg").checked, sos: $("nfSos").checked, vent: $("nfVent").checked, astuce: $("nfAstuce").checked, baro: $("nfBaro").checked, baro_seuil: (myAbo && myAbo.baro_seuil) === 3 ? 3 : 5 }; }
["nfMsg", "nfSos", "nfVent", "nfAstuce", "nfBaro"].forEach(function (id) { $(id).onchange = function () { if (!mySub) return; baroSegUI(); pushSave(mySub, nfPrefs()).then(function () { toast("Préférences enregistrées"); }); }; });
/* baromètre (9 déc. 2026) : seuil de la notification, 5 hPa (chute brutale, par défaut) ou 3 hPa (plus tôt) */
function baroSegUI() { var on = $("nfBaro").checked, v = (myAbo && myAbo.baro_seuil) === 3 ? 3 : 5; $("nfBaroBox").hidden = !on; Array.prototype.forEach.call(document.querySelectorAll("#nfBaroBox [data-s]"), function (b) { b.classList.toggle("on", +b.dataset.s === v); }); $("nfBaroW").hidden = v !== 3; }
Array.prototype.forEach.call(document.querySelectorAll("#nfBaroBox [data-s]"), function (b) { b.onclick = function () { if (!mySub) return; var o = nfPrefs(); o.baro_seuil = +b.dataset.s; pushSave(mySub, o).then(function () { toast(o.baro_seuil === 3 ? "Alerte baromètre : dès 3 hPa en 3 h" : "Alerte baromètre : chute brutale seulement"); }); }; });
$("nfOn").onclick = function () { pushEnable(); }; $("notifAskGo").onclick = function () { if (IOSWEB) { iosGuide(); return; } if (window.Notification && Notification.permission === "denied") toast(notifHelp(), 15000); else pushEnable(); }; $("waNotifGo").onclick = function () { pushEnable(); };
function notifGo() { if (IOSWEB) { iosGuide(); return; } if (window.Notification && Notification.permission === "denied") toast(notifHelp(), 15000); else pushEnable(); }
$("notifAskNo").onclick = function () { ls("nc-notif-later", String(Date.now())); $("notifAsk").hidden = true; };
$("nfOff").onclick = function () { ls("nc-push-off", "1"); pushDisable().then(function () { toast("Notifications désactivées"); }); };
/* diagnostic : chaque étape est affichée et envoyée à l'admin */
$("nfFix").onclick = function () {
  var D = $("nfDiag"), log = [], step = function (t) { log.push(t); D.textContent = log.join("\n"); };
  var send = function () { if (sb && real()) sb.from("push_diag").insert({ info: { log: log, ua: navigator.userAgent, standalone: matchMedia("(display-mode: standalone)").matches } }).then(function () {}); };
  ls("nc-push-off", ""); D.textContent = "";
  step("Navigateur compatible : " + (pushOk ? "oui" : "non")); if (!pushOk) { send(); return; }
  step("Autorisation : " + Notification.permission);
  if (!requireProfile()) { step("Pas connecté"); return; }
  Notification.requestPermission().then(function (p) {
    step("Autorisation après demande : " + p); if (p !== "granted") throw new Error("autorisation refusée");
    return swReg();
  }).then(function (r) {
    step("Service worker : " + (r.active ? "actif (" + (r.active.scriptURL.split("/").pop()) + ")" : "inactif"));
    return r.showNotification("Nauticonnect · test direct", { body: "Si vous voyez ceci, le téléphone peut afficher les notifications.", icon: "icon-192.png?v=3", tag: "local" })
      .then(function () { step("Notification directe : affichée par l'appli"); }, function (e) { step("Notification directe : ERREUR " + (e && e.message)); })
      .then(function () { return r; });
  }).then(function (r) {
    return r.pushManager.getSubscription().then(function (s) { step("Ancien abonnement : " + (s ? "oui, supprimé" : "aucun")); return s ? s.unsubscribe().then(function () { return r; }) : r; });
  }).then(function (r) {
    return r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(CFG.vapid) });
  }).then(function (s) {
    step("Nouvel abonnement : " + s.endpoint.split("/")[2]);
    return pushSave(s);
  }).then(function () {
    step("Enregistré dans la base : oui");
    return sb.rpc("push_test");
  }).then(function (r) {
    step(r && r.error ? "Test : erreur " + r.error.message : "Test envoyé. Une notification doit arriver dans quelques secondes.");
    send(); toast("Diagnostic terminé");
  }).catch(function (e) { step("ERREUR : " + (e && (e.name + " " + e.message) || e)); send(); });
};
$("nfTest").onclick = function () { sb.rpc("push_test").then(function (r) { toast(r.error ? "Test impossible." : "Test envoyé : il arrive dans quelques secondes. Pas de son ni de vibration ? Réglages du téléphone › Applications › Nauticonnect Léman › Notifications › choisissez « Alerte » (pas « Silencieux »).", 9000); }); };

/* ================= INVITER UN AMI ================= */
var INV_TXT = "Rejoins-moi sur Nauticonnect, l'appli des plaisanciers du Léman : chat, entraide en cas de panne, vent et météo du lac";
/* inviter : QR code à faire scanner (Android et iPhone), ou envoi du lien */
/* un seul lien pour tous (28 déc. 2026) : Android ouvre Google Play, iPhone et ordinateur ouvrent le site (app/index.html) */
function invLien(src, code) { var c = code || (src === "invitation" ? invGroupe() : ""); return location.origin + location.pathname.replace(/[^/]*$/, "") + "app/?src=" + src + (c ? "&de=" + c : ""); }
/* 28 déc. 2026 : l'ami invité devient ami tout seul. Code « perso » = une seule personne ; code « groupe » (lien partagé) = simple demande d'ami, car un ami voit la position précise. */
function invNew() { var A = "abcdefghijklmnopqrstuvwxyz0123456789", o = "", u = crypto.getRandomValues(new Uint32Array(12)); for (var i = 0; i < 12; i++) o += A.charAt(u[i] % 36); return o; }
function invPeut() { return !!(sb && real() && me()); }
function invSave(L, genre) { return sb.from("invitations").insert(L.map(function (c) { return { code: c, genre: genre }; })).then(function (x) { return !x.error; }, function () { return false; }); }
function invGroupe() {
  if (!invPeut()) return ""; var g = null; try { g = JSON.parse(ls("nc-invg") || "null"); } catch (e) {}
  if (g && g.u === uid && Date.now() - g.t < 30 * 864e5) return g.c;
  g = { c: invNew(), t: Date.now(), u: uid }; ls("nc-invg", JSON.stringify(g));
  invSave([g.c], "groupe").then(function (ok) { if (!ok) ls("nc-invg", ""); }); return g.c;
}
/* un code perso d'avance : WhatsApp doit s'ouvrir dès le toucher, sans attendre le réseau */
var INVC = "", INVCB = false;
function invPret() { if (INVC || INVCB || !invPeut()) return; INVCB = true; var c = invNew(); invSave([c], "perso").then(function (ok) { INVCB = false; if (ok) INVC = c; }); }
function invMsg(nom, lk) {
  return (nom ? veT("Salut " + nom + " ! ", "Hallo " + nom + "! ") : veT("Salut ! ", "Hallo! ")) + veT("Installe Nauticonnect, comme ça on se voit sur la carte quand on navigue : ", "Installiere Nauticonnect, dann sehen wir uns auf der Karte, wenn wir auf dem See sind: ") + lk;
}
/* numéro au format WhatsApp (international, sans +). Il reste sur le téléphone : jamais enregistré ni envoyé à Nauticonnect. */
function invTel(L) {
  var fr = /\(F\)/.test((me() || {}).port || ""), R = (L || []).map(function (t) {
    var n = String(t).replace(/\(0\)/g, "").replace(/[^\d+]/g, "");
    if (n.charAt(0) === "+") n = n.slice(1); else if (n.slice(0, 2) === "00") n = n.slice(2);
    else if (n.charAt(0) === "0") n = (/^06/.test(n) || (/^07/.test(n) && (!/^07[5-9]/.test(n) || (fr && !/^079/.test(n)))) || (!/^07/.test(n) && fr) ? "33" : "41") + n.slice(1);
    return n.length >= 10 && n.length <= 15 ? n : "";
  }).filter(Boolean);
  return R.filter(function (n) { return /^(417|33[67])/.test(n); })[0] || R[0] || "";
}
function invDeja() { try { return JSON.parse(ls("nc-invites") || "[]"); } catch (e) { return []; } }
function invNote(nom) { if (!nom) return; var L = invDeja().filter(function (x) { return x !== nom; }); L.unshift(nom); ls("nc-invites", JSON.stringify(L.slice(0, 60))); }
function invRow(c) {
  var it = el("div", "wa-it"), av = el("span", "wa-av", (c.nom || "?").charAt(0).toUpperCase()); av.style.backgroundColor = "#0b6fa4"; it.appendChild(av);
  var mid = el("span", "wa-im"), nb = el("b", 0, c.nom || c.tel); nb.setAttribute("data-nt", ""); mid.appendChild(nb); it.appendChild(mid);
  var fait = invDeja().indexOf(c.nom) >= 0, a = el("a", "wa-add inv-go" + (fait ? " done" : ""), fait ? "Invité" : "Inviter");
  a.href = "https://wa.me/" + c.tel + "?text=" + encodeURIComponent(invMsg(c.nom.split(/\s+/)[0], invLien("invitation", c.code))); a.target = "_blank"; a.rel = "noopener";
  a.onclick = function () { invNote(c.nom); a.textContent = "Invité"; a.classList.add("done"); }; it.appendChild(a); return it;
}
/* 28 déc. 2026 : écran refait au propre. Une action principale, puis une liste ; le QR code a sa propre vue. */
var INV_IC = {
  whatsapp: "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z",
  sms: "M4 5h16v11H10l-6 4z", qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2M14 18h2v2M20 18v2h-2", affiche: "M6 3h12v18H6zM9 7h6M9 17h6M9.500 10h5v4h-5z", plus: "M12 5v14M5 12h14"
};
function invLi(ic, txt, href) {
  var r = el(href ? "a" : "button", "iv-li" + (ic === "whatsapp" ? " iv-wa" : "")); if (href) { r.href = href; r.target = "_blank"; r.rel = "noopener"; } else r.type = "button";
  r.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + INV_IC[ic] + '"/></svg>'; r.appendChild(el("span", 0, txt));
  r.insertAdjacentHTML("beforeend", '<svg class="iv-ch" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>'); return r;
}
function invite() {
  var md = modal("Inviter vos amis de bateau"), bx = md.bx, hd = bx.querySelector(".ph-hd"), lk = invLien("invitation"), ok = invPeut(), pk = ok && "contacts" in navigator && "ContactsManager" in window;
  bx.classList.add("iv"); var im = el("img"); im.src = "marin-360.png?v=2"; im.alt = ""; hd.insertBefore(im, hd.firstChild);
  var V = el("div", "iv-b"), Q = el("div", "iv-b"); Q.hidden = true; bx.appendChild(V); bx.appendChild(Q);
  V.appendChild(el("p", "iv-p", ok ? "Une fois inscrits, vous vous voyez sur la carte quand vous naviguez." : "Plus on est nombreux sur le Léman, plus l'entraide marche."));
  var L = el("div", "inv-l"), M = el("div", "iv-m"), wt = "https://wa.me/?text=" + encodeURIComponent(ok ? invMsg("", lk) : INV_TXT + " " + lk);
  V.appendChild(L);
  if (pk) {
    var ch = el("button", "btn", "Choisir dans mes contacts"), pl = invLi("plus", "Choisir d'autres contacts"); pl.hidden = true;
    ch.onclick = pl.onclick = function () {
      navigator.contacts.select(["name", "tel"], { multiple: true }).then(function (R) {
        R = (R || []).slice(0, 20).map(function (x) { return { nom: String((x.name || [])[0] || "").trim(), tel: invTel(x.tel), code: invNew() }; }); if (!R.length) return;
        ch.disabled = true;
        return invSave(R.map(function (x) { return x.code; }), "perso").then(function (bon) {
          ch.disabled = false; L.textContent = ""; if (!bon) R.forEach(function (x) { x.code = ""; });
          R.forEach(function (x) { L.appendChild(invRow(x)); }); ch.hidden = true; pl.hidden = false;
        });
      }).catch(function () { ch.disabled = false; toast("Impossible d'ouvrir vos contacts. Utilisez le bouton WhatsApp."); });
    };
    V.appendChild(ch); M.appendChild(pl);
    var g = invLi("whatsapp", "WhatsApp", wt); g.onclick = function () { md.close(); }; M.appendChild(g);
  } else {
    var wa = el("a", "btn", "Envoyer sur WhatsApp"); wa.href = wt; wa.target = "_blank"; wa.rel = "noopener"; wa.onclick = function () { md.close(); }; V.appendChild(wa);
  }
  var ot = invLi("sms", "SMS ou e-mail"); ot.onclick = function () { md.close(); shareIt(INV_TXT, "", "Inviter un ami"); }; M.appendChild(ot);
  var qr = invLi("qr", "Faire scanner un QR code"); M.appendChild(qr); M.appendChild(invLi("affiche", "Affiche pour votre port", "affiche.html")); V.appendChild(M);
  V.appendChild(el("p", "iv-f", pk ? "Pour Android et iPhone. Vos contacts ne sont pas enregistrés." : "Pour Android et iPhone."));
  qr.onclick = function () {
    if (!Q.firstChild) {
      var q = el("img", "iv-qr"); q.alt = "QR code vers Nauticonnect"; q.src = "https://api.qrserver.com/v1/create-qr-code/?size=480x480&margin=0&data=" + encodeURIComponent(invLien("qr")); Q.appendChild(q);
      Q.appendChild(el("p", "iv-p iv-c", "À scanner avec l'appareil photo du téléphone, Android ou iPhone."));
      var re = el("button", "btn g", veT("Retour", "Zurück")); re.setAttribute("data-nt", ""); re.onclick = function () { Q.hidden = true; V.hidden = false; }; Q.appendChild(re);
    }
    V.hidden = true; Q.hidden = false;
  };
}
/* recherche sans résultat : la personne n'est pas encore membre, on propose de l'inviter */
function invVide(q) {
  q = q.trim(); if (q.length < 2 || q.length > 30 || !invPeut()) return null; invPret();
  var nom = /^[A-Za-zÀ-ÿ'’-]+$/.test(q) ? q.charAt(0).toUpperCase() + q.slice(1) : "", D = el("div", "inv-vide"), p = el("p", 0, veT("« " + q + " » n'est pas encore à bord.", "« " + q + " » ist noch nicht an Bord.")); p.setAttribute("data-nt", ""); D.appendChild(p);
  var b = el("button", "btn", "Inviter sur WhatsApp"); b.type = "button";
  b.onclick = function () { var c = INVC; INVC = ""; window.open("https://wa.me/?text=" + encodeURIComponent(invMsg(nom, invLien("invitation", c))), "_blank", "noopener"); invNote(nom); };
  D.appendChild(b); return D;
}
/* l'invité : le code du lien est gardé sur le téléphone jusqu'à ce que sa fiche existe */
var PARRB = false;
function parrain() {
  var c = ls("nc-parrain"); if (!c || PARRB || !invPeut()) return; PARRB = true;
  sb.rpc("invitation_prendre", { c: c }).then(function (x) {
    PARRB = false; if (x.error) return; var d = x.data || {}; if (d.r === "compte") return; ls("nc-parrain", "");
    if (d.r === "ami") toast(veT("Vous êtes maintenant ami avec " + d.n, "Sie sind jetzt mit " + d.n + " befreundet"), 6000);
    else if (d.r === "demande") toast(veT("Demande d'ami envoyée à " + d.n, "Freundschaftsanfrage an " + d.n + " gesendet"), 6000);
    if (d.r === "ami" || d.r === "demande") load("amities").then(loadFriends);
  }, function () { PARRB = false; });
}
(function () { /* écran d'entrée : « Manu vous a invité » */
  var c = ls("nc-parrain"), h = document.querySelector("#ncEntry .nce-ti h1"); if (!c || !sb || !h || !/^[a-z0-9]{12}$/.test(c)) return;
  sb.rpc("invitation_de", { c: c }).then(function (x) { if (!x.data || invPeut()) return; h.setAttribute("data-nt", ""); h.textContent = veT(x.data + " vous attend à bord", x.data + " erwartet Sie an Bord"); }, function () {});
})();

/* ===== Localiser quelqu'un (déc. 2026) : lien envoyé par SMS/WhatsApp, la personne partage sa position 30 min (page loc.html) ===== */
var LOCS = [], LOCT = null;
function dmm(v, p, n) { var a = Math.abs(v), d = Math.floor(a), m = (a - d) * 60; if (m >= 59.995) { d++; m = 0; } return d + "°" + (m < 10 ? "0" : "") + m.toFixed(2).replace(".", ",") + "′ " + (v >= 0 ? p : n); }
/* coordonnées suisses MN95 (formule approchée de swisstopo, précision ~1 m), utilisées par la police et le sauvetage */
function mn95(la, lo) {
  var p = (la * 3600 - 169028.66) / 10000, l = (lo * 3600 - 26782.5) / 10000;
  var E = 2600072.37 + 211455.93 * l - 10938.51 * l * p - 0.36 * l * p * p - 44.54 * l * l * l;
  var N = 1200147.07 + 308807.95 * p + 3745.25 * l * l + 76.63 * p * p - 194.56 * l * l * p + 119.79 * p * p * p;
  var f = function (v) { return String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, "'"); };
  return f(E) + " / " + f(N);
}
function coTxt(la, lo) { return dmm(la, "N", "S") + "  " + dmm(lo, "E", "O"); }
function coAll(la, lo) { return "WGS84 : " + coTxt(la, lo) + " (" + la.toFixed(5) + ", " + lo.toFixed(5) + ")\nMN95 : " + mn95(la, lo); }
function coCopy(la, lo) { var t = coAll(la, lo); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { toast("Coordonnées copiées"); }, function () { prompt("Coordonnées :", t.replace("\n", " · ")); }); }
function locUrl(l) { return location.origin + location.pathname.replace(/[^/]*$/, "") + "loc.html?t=" + l.id; }
function locEtat(l) {
  var c = ts(l.cree), d = l.debut ? ts(l.debut) : 0, now = Date.now();
  if (l.refus) return { k: "no", t: "A refusé de partager sa position" };
  if (l.arret) return { k: "fin", t: "Partage arrêté par " + l.nom + (l.maj ? " · dernière position " + ago(l.maj) : "") };
  if (!d) return now - c > 36e5 ? { k: "fin", t: "Lien expiré sans réponse" } : { k: "wait", t: "En attente : " + l.nom + " n'a pas encore ouvert le lien" };
  if (now - d > 30 * 6e4) return { k: "fin", t: "Partage terminé · dernière position " + ago(l.maj) };
  return { k: "on", t: "Position reçue " + ago(l.maj) + (l.prec ? " · précision ± " + Math.round(l.prec) + " m" : "") };
}
function locLoad() {
  if (!sb || !real()) { LOCS = []; locDraw(); return; }
  sb.from("localisations").select("*").gte("cree", new Date(Date.now() - 3 * 36e5).toISOString()).order("cree", { ascending: false }).then(function (r) { LOCS = r.data || []; locDraw(); });
  clearTimeout(LOCT); LOCT = setTimeout(function () { if (cur() === "panne" && LOCS.some(function (l) { var e = locEtat(l).k; return e === "on" || e === "wait"; })) locLoad(); }, 10000);
}
function locShare(l) {
  var p = me(), url = locUrl(l), txt = "Bonjour " + l.nom + ", c'est " + ((p && p.pseudo) || "moi") + " (Nauticonnect). Touche ce lien pour m'envoyer ta position sur le lac, ça m'aidera à te retrouver : " + url;
  if (navigator.share) { navigator.share({ title: "Nauticonnect", text: txt }).catch(function () {}); return; }
  var md = modal("Envoyer le lien à " + l.nom), bx = md.bx;
  var wa = el("a", "btn", "Envoyer par WhatsApp"); wa.href = "https://wa.me/?text=" + encodeURIComponent(txt); wa.target = "_blank"; wa.rel = "noopener"; bx.appendChild(wa);
  var sm = el("a", "btn g", "Envoyer par SMS"); sm.href = "sms:?&body=" + encodeURIComponent(txt); sm.style.marginTop = "8px"; bx.appendChild(sm);
  var cp = el("button", "btn g", "Copier le lien"); cp.type = "button"; cp.style.marginTop = "8px"; cp.onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast("Lien copié"); }, function () { prompt("Copiez le lien :", url); }); }; bx.appendChild(cp);
}
function locDraw() {
  var L = $("locList"); if (!L) return; L.textContent = "";
  LOCS.forEach(function (l) {
    var e = locEtat(l), c = el("div", "loc-it loc-" + e.k), h = el("div", "loc-h");
    h.appendChild(el("b", 0, l.nom)); h.appendChild(el("span", "mu", "demandé " + ago(l.cree))); c.appendChild(h);
    c.appendChild(el("div", "loc-st", e.t));
    var R = el("div", "loc-b");
    if (l.lat != null) {
      c.appendChild(el("div", "loc-co", coTxt(l.lat, l.lon)));
      c.appendChild(el("div", "loc-mn", "MN95 : " + mn95(l.lat, l.lon)));
      var g = el("button", "btn sm", "Me guider"); g.type = "button"; g.onclick = function () { bsGuide(l.nom, l.lat, l.lon); }; R.appendChild(g);
      var cp = el("button", "btn g sm", "Copier les coordonnées"); cp.type = "button"; cp.onclick = function () { coCopy(l.lat, l.lon); }; R.appendChild(cp);
      var mp = el("a", "btn g sm", "Carte"); mp.href = "https://www.google.com/maps?q=" + l.lat + "," + l.lon; mp.target = "_blank"; mp.rel = "noopener"; R.appendChild(mp);
    }
    if (e.k === "wait") { var rs = el("button", "btn g sm", "Renvoyer le lien"); rs.type = "button"; rs.onclick = function () { locShare(l); }; R.appendChild(rs); }
    var dl = el("button", "linkb", "Supprimer"); dl.type = "button"; dl.onclick = function () { sb.from("localisations").delete().eq("id", l.id).then(function () { locLoad(); }); }; R.appendChild(dl);
    c.appendChild(R); L.appendChild(c);
  });
}
if ($("locNew")) $("locNew").onclick = function () {
  if (!real()) { goAuth("panne", "Pour localiser quelqu'un, créez votre compte gratuit."); return; }
  var md = modal("Je recherche un ami en difficulté"), bx = md.bx;
  bx.appendChild(el("label", "l", "Prénom de la personne en difficulté"));
  var ip = el("input", "f"); ip.maxLength = 40; ip.placeholder = "Ex. Ivan"; bx.appendChild(ip);
  bx.appendChild(el("p", "mu", "C'est elle qui recevra le lien, par SMS ou WhatsApp. Si elle accepte, vous verrez où elle est pendant 30 minutes. Elle n'a pas besoin de l'appli."));
  var go = el("button", "btn", "Envoyer le lien"); go.type = "button"; bx.appendChild(go);
  var ms = el("div", "err"); bx.appendChild(ms);
  bx.appendChild(el("p", "mu", "Danger pour des personnes : appelez d'abord le 117 ou le 112."));
  setTimeout(function () { try { ip.focus(); } catch (e) {} }, 100);
  go.onclick = function () {
    var n = ip.value.trim(); if (!n) { ms.textContent = "Indiquez le prénom de la personne en difficulté."; return; }
    go.disabled = true;
    sb.from("localisations").insert({ nom: n }).select().single().then(function (r) {
      go.disabled = false;
      if (r.error) { ms.textContent = /Trop de demandes/.test(r.error.message) ? "Trop de demandes : réessayez dans une heure." : "Création impossible, réessayez."; return; }
      md.close(); locShare(r.data); locLoad();
    });
  };
};
/* ancien guide iPhone de l'accueil remplacé (déc. 2026) par le bouton « Activer les notifications » et iosGuide() */
function shareIt(txt, hash, title) {
  var url = hash ? location.origin + location.pathname + "?src=partage#" + hash : invLien("invitation");
  if (navigator.share) { navigator.share({ title: "Nauticonnect", text: txt, url: url }).catch(function () {}); return; }
  var md = modal(title || "Partager"), bx = md.bx;
  var wa = el("a", "btn", "Partager sur WhatsApp"); wa.href = "https://wa.me/?text=" + encodeURIComponent(txt + " " + url); wa.target = "_blank"; wa.rel = "noopener"; bx.appendChild(wa);
  var sm = el("a", "btn g", "Envoyer par SMS"); sm.href = "sms:?&body=" + encodeURIComponent(txt + " " + url); sm.style.marginTop = "8px"; bx.appendChild(sm);
  var cp = el("button", "btn g", "Copier le lien"); cp.style.marginTop = "8px"; cp.onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast("Lien copié"); }, function () { prompt("Copiez le lien :", url); }); }; bx.appendChild(cp);
}
Array.prototype.forEach.call(document.querySelectorAll("[data-invite]"), function (b) { b.onclick = invite; });

/* ================= LE LAC : TEMPÉRATURE & NIVEAU ================= */
var LAC = null, lacAt = 0;
/* la source ne répond pas toujours : on garde la dernière mesure du niveau (3 jours au plus), avec son heure */
function lacNiv() { try { var n = JSON.parse(ls("nc-niv") || "null"); return n && n.m && Date.now() - ts(n.at) < 3 * 864e5 ? n : null; } catch (e) { return null; } }
function loadLac() {
  if (Date.now() - lacAt < 20 * 6e4) return; lacAt = Date.now();
  if (LAC_ID !== "leman") { /* autre lac : température seulement, le niveau affiché est celui du Léman */
    fetch(CFG.url + "/functions/v1/lac?lac=" + LAC_ID).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { LAC = { temp: j.lac === LAC_ID && j.temp || [], niveau: null }; renderLac(); }).catch(function () { lacAt = 0; LAC = { temp: [], niveau: null }; renderLac(); });
    return;
  }
  fetch(CFG.url + "/functions/v1/lac").then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) { LAC = j; if (j.niveau) ls("nc-niv", JSON.stringify(j.niveau)); else j.niveau = lacNiv(); renderLac(); }).catch(function () { LAC = { err: 1, niveau: lacNiv() }; renderLac(); });
}
/* Trois-Lacs : l'eau du lac où se trouve ce port (balise la plus proche : n- Neuchâtel, b- Bienne, m- Morat) ; rien si elle manque, jamais celle d'un autre lac */
function eauLac(z) {
  if (!z || !LAC || !LAC.temp) return null; var m = "", bd = 1e9; BAL.forEach(function (b) { var d = Math.pow(b.la - z[1], 2) + Math.pow((b.lo - z[2]) * .69, 2); if (d < bd) { bd = d; m = b.id.charAt(0); } });
  var n = { n: "Neuchâtel", b: "Bienne", m: "Morat" }[m]; return LAC.temp.filter(function (t) { return t.n === n; })[0] || null;
}
function renderLac() {
  try { condRender(); } catch (e) {} try { insRender(); } catch (e) {}
  var B = $("lacBox"); if (!B) return; B.textContent = "";
  if (!LAC) { B.appendChild(skel(3)); return; }
  if (LAC.err || (!LAC.temp.length && !LAC.niveau)) { B.appendChild(el("p", "mu", "Données du lac indisponibles pour le moment.")); return; }
  if (LAC.temp.length) {
    var g = el("div", "lacg");
    LAC.temp.forEach(function (t) { var c = el("div", "lact"); c.appendChild(el("b", 0, String(t.t).replace(".", ",") + " °C")); c.appendChild(el("span", 0, t.n)); g.appendChild(c); });
    B.appendChild(g);
  }
  if (LAC.niveau) {
    var n = LAC.niveau, d = Math.round((n.m - n.moy) * 100), c = el("div", "card lacn");
    c.appendChild(el("b", 0, "Niveau du lac : " + n.m.toFixed(2).replace(".", ",") + " m"));
    c.appendChild(el("div", "mu", (d === 0 ? "Pile dans la moyenne" : Math.abs(d) + " cm " + (d > 0 ? "au-dessus" : "au-dessous") + " de la moyenne") + " · mesuré à Saint-Prex " + ago(n.at)));
    B.appendChild(c);
  }
  B.appendChild(el("p", "note", "Eau en surface : modèle Alplakes (Eawag), mis à jour toutes les 3 h." + (LAC_ID === "leman" ? " Niveau : mesure de l'OFEV." : "")));
}

/* ================= RENDU GLOBAL & DÉMARRAGE ================= */
/* ================= FIL « SUR LE LAC » ================= */
function feedItems() {
  var I = [], wk = Date.now() - 7 * 864e5, today = new Date().toISOString().slice(0, 10);
  openNow().forEach(function (x) { I.push({ t: ts(x.maj), who: x.id, txt: ((P[x.id] && P[x.id].pseudo) || "Un plaisancier") + (x.lieu === "bord" ? " est au bord de l'eau" : x.lieu === "port" ? " est au port" : " est sur l'eau") + (x.msg ? " : « " + x.msg + " »" : ""), go: "ponton", k: "on" }); });
  PH.filter(function (x) { return pub(x) && ts(x.t) > wk; }).slice(0, 4).forEach(function (x) { I.push({ t: ts(x.t), who: x.auteur, txt: ((P[x.auteur] && P[x.auteur].pseudo) || "Un membre") + " a partagé une photo du lac" + (x.c ? " : " + x.c : ""), go: "meteo", img: photoUrl(x.chemin), k: "ph" }); });
  RU.filter(function (x) { return ts(x.t) > wk; }).forEach(function (x) { I.push({ t: ts(x.t), who: x.auteur, txt: "Nouvelle escale : " + x.nom + (x.lieu ? " (" + x.lieu + ")" : ""), go: "restos", k: "re" }); });
  EV.filter(function (e) { return e.statut === "publie" && e.fin >= today && e.debut <= new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10); }).forEach(function (e) { I.push({ t: Date.now() - 1, txt: e.titre + " · " + evDates(e) + " · " + e.lieu, go: "evenements", k: "ev" }); });
  AN.filter(function (x) { return ts(x.maj) > wk; }).slice(0, 3).forEach(function (x) { I.push({ t: ts(x.maj), who: x.auteur, txt: (x.type === "Recherche" ? "Recherché : " : "Petite annonce : ") + x.titre + (x.prix ? " · " + (x.type === "Recherche" ? "budget " : "") + x.prix + " CHF" : ""), go: "annonces", k: "an" }); });
  LO.filter(function (x) { return x.actif !== false && ts(x.maj) > wk; }).slice(0, 3).forEach(function (x) { I.push({ t: ts(x.maj), who: x.auteur, txt: "Nouveau bateau à louer : " + x.nom + (x.port ? " à " + x.port : ""), go: "location", k: "lo" }); });
  EP.filter(function (x) { return ts(x.maj) > wk; }).slice(0, 2).forEach(function (x) { I.push({ t: ts(x.maj), who: x.auteur, txt: "Épave ajoutée sur la carte : " + x.nom, go: "epaves", k: "ep" }); });
  SO.filter(function (x) { return ts(x.t) > wk && x.jour >= today; }).forEach(function (x) { I.push({ t: ts(x.t), who: x.auteur, txt: ((P[x.auteur] && P[x.auteur].pseudo) || "Un membre") + " propose des places à bord : " + x.titre + " · " + dFr(x.jour), go: "sorties", k: "so" }); });
  var n = SL.filter(function (m) { return Date.now() - ts(m.t) < 864e5; }).length;
  if (n) I.push({ t: Math.max.apply(null, SL.map(function (m) { return ts(m.t); })), txt: n + " message" + (n > 1 ? "s" : "") + " sur le Ponton ces dernières 24 h", go: "ponton", k: "sl" });
  return I.sort(function (a, b) { return b.t - a.t; }).slice(0, 6);
}
function renderFeed() {
  var F = $("feed"); if (!F) return; F.textContent = "";
  var I = sb ? feedItems() : [];
  $("feedBox").hidden = true; /* « Sur le lac en ce moment » retiré de l'accueil (future vitrine des commerçants) */
  I.forEach(function (x) {
    var a = el("a", "fd-it fd-" + x.k); a.href = "#" + x.go;
    if (x.img) { var im = el("span", "fd-img"); im.style.backgroundImage = "url(\"" + x.img + "\")"; a.appendChild(im); }
    else if (x.who && P[x.who]) a.appendChild(putPhoto(el("span", "av", initial(x.who)), x.who));
    else a.appendChild(el("span", "fd-dot"));
    var b = el("span", "fd-tx"); b.appendChild(el("span", 0, x.txt)); if (x.k !== "ev") b.appendChild(el("small", 0, ago(new Date(x.t).toISOString()))); a.appendChild(b);
    F.appendChild(a);
  });
}
/* ================= MÉTÉO VÉCUE : ce que les membres vivent sur l'eau ================= */
/* aussi depuis « Mes sorties » : en pleine sortie, on signale sans changer d'écran (idée de Bastien, déc. 2026) */
if ($("cbMo")) $("cbMo").onclick = function () { moForm(); };
var MO = [], MO_T = [["vent", "Plus de vent que prévu"], ["vagues", "Vagues, clapot"], ["orage", "Orage ou grain"], ["brouillard", "Brouillard"], ["calme", "Calme plat"]];
function moLab(t) { for (var i = 0; i < MO_T.length; i++) if (MO_T[i][0] === t) return MO_T[i][1]; return t; }
function moDraw() {
  var W = $("moBox"); if (!W) return; W.textContent = "";
  var go = el("button", "btn mo-go", "Signaler ce que je vis sur l'eau"); go.type = "button"; go.onclick = moForm; W.appendChild(go);
  var L = MO.filter(function (o) { return Date.now() - ts(o.t) < 3 * 36e5; });
  if (!L.length) { W.appendChild(el("p", "mu vide", "Aucun signalement depuis 3 heures. Tu es sur l'eau ? Dis aux autres ce que tu vis : ça vaut toutes les prévisions.")); return; }
  L.slice(0, 20).forEach(function (o) {
    var c = el("div", "card mo-it mo-" + o.type), h = el("div", "mo-h");
    h.appendChild(el("b", 0, moLab(o.type))); h.appendChild(el("span", "mu", (o.zone ? o.zone + " · " : "") + ago(o.t))); c.appendChild(h);
    if (o.note) c.appendChild(el("p", 0, o.note));
    if (o.photo) { var im = el("img", "mo-ph"); im.alt = ""; im.loading = "lazy"; im.src = photoUrl(o.photo); im.onclick = function () { window.open(im.src, "_blank"); }; c.appendChild(im); }
    var by = el("div", "mo-by"); by.appendChild(badge(o.auteur));
    if (o.auteur === uid || isAdmin) { var d = el("button", "linkb", "Retirer"); d.type = "button"; d.onclick = function () { sb.from("meteo_obs").delete().eq("id", o.id).then(function () { if (o.photo) sb.storage.from("photos").remove([o.photo]); load("meteo_obs"); }); }; by.appendChild(d); }
    c.appendChild(by); W.appendChild(c);
  });
}
function moForm() {
  if (!requireProfile(null, "Pour signaler la météo sur le lac, créez votre compte gratuit.")) return;
  var md = modal("Ce que je vis sur l'eau"), bx = md.bx, ty = null;
  bx.appendChild(el("div", "mu", "Votre position est arrondie et le signalement disparaît après 3 heures."));
  var g = el("div", "mo-tg");
  MO_T.forEach(function (t) { var b = el("button", "btn g", t[1]); b.type = "button"; b.onclick = function () { ty = t[0]; Array.prototype.forEach.call(g.children, function (x) { x.className = "btn " + (x === b ? "" : "g"); }); }; g.appendChild(b); });
  bx.appendChild(g);
  var nt = el("input", "f"); nt.maxLength = 120; nt.placeholder = "Un détail ? ex. rafales à 25 nœuds devant Saint-Gingolph"; bx.appendChild(nt);
  var pl = el("label", "btn g", "Ajouter une photo"), pi = el("input"); pi.type = "file"; pi.accept = "image/*"; pi.setAttribute("capture", "environment"); pi.hidden = true; pl.appendChild(pi); pl.style.marginTop = "8px"; bx.appendChild(pl);
  var pv = el("img", "mo-ph"); pv.alt = ""; pv.hidden = true; bx.appendChild(pv);
  pi.onchange = function () { var f = pi.files && pi.files[0]; if (f) { pv.src = URL.createObjectURL(f); pv.hidden = false; } };
  var msg = el("div", "err"); bx.appendChild(msg);
  var ok = el("button", "btn", "Envoyer"); ok.type = "button"; ok.style.marginTop = "10px"; bx.appendChild(ok);
  ok.onclick = function () {
    if (!ty) { msg.textContent = "Choisissez ce que vous vivez."; return; }
    if (!navigator.geolocation) { msg.textContent = "Position indisponible sur ce téléphone."; return; }
    ok.disabled = true; msg.className = "mu"; msg.textContent = "Recherche de votre position…";
    navigator.geolocation.getCurrentPosition(function (p) {
      /* à plus d'un kilomètre du lac (plus l'imprécision du GPS) : on ne signale que ce qu'on voit sur l'eau ou depuis la rive (1er janv. 2027) */
      if (lacM({ lat: p.coords.latitude, lon: p.coords.longitude }) > 1000 + Math.min(p.coords.accuracy || 0, 1000)) { ok.disabled = false; msg.className = "err"; msg.textContent = "Vous êtes trop loin du lac. On signale seulement ce qu'on voit sur l'eau ou depuis la rive."; return; }
      var la = Math.round(p.coords.latitude * 1000) / 1000, lo = Math.round(p.coords.longitude * 1000) / 1000, f = pi.files && pi.files[0];
      var up = f ? shrink(f, 1400).then(function (bl) { var path = uid + "/meteo-" + Date.now() + ".jpg"; return sb.storage.from("photos").upload(path, bl, { contentType: "image/jpeg" }).then(function (r) { return r.error ? null : path; }); }).catch(function () { return null; }) : Promise.resolve(null);
      up.then(function (ph) { return sb.from("meteo_obs").insert({ lat: la, lon: lo, zone: nearPort(la, lo), type: ty, note: nt.value.trim().slice(0, 120), photo: ph }); }).then(function (r) {
        ok.disabled = false; if (r.error) { msg.className = "err"; msg.textContent = "Envoi impossible, réessayez."; return; }
        md.close(); toast("Merci ! Les plaisanciers voient votre signalement."); load("meteo_obs");
      });
    }, function () { ok.disabled = false; msg.className = "err"; msg.textContent = "Autorisez la position pour signaler où vous êtes."; }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  };
}
/* signalements récents près d'une position (pour les loueurs) */
function moNear(la, lo, r, h) { return MO.filter(function (o) { return o.type !== "calme" && Date.now() - ts(o.t) < (h || 1) * 36e5 && km(la, lo, o.lat, o.lon) <= (r || 5); }); }
/* pastille rouge « à traiter » pour l'admin : demandes de partenariat et événements en attente */
var ADM_PD = 0, admT = 0;
function admPoll(force) {
  if (!isAdmin || (!force && Date.now() - admT < 60000)) return; admT = Date.now();
  sb.from("partenaire_demandes").select("id", { count: "exact", head: true }).eq("statut", "nouvelle").then(function (r) { if (r.count != null && r.count !== ADM_PD) { ADM_PD = r.count; admDots(); } });
}
/* Espace modérateur : grille de tuiles carrées, chaque tuile ouvre sa rubrique */
var ADM_T = [
  ["stBox", "Statistiques", '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'],
  ["evAdmin", "Événements", '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'],
  ["pdBox", "Partenariats", '<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 3c-2 0-3 3-3 6s1 4 3 4v8"/>'],
  ["nwAdm", "Carte des nouveautés", '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6-4.5-4.2 6.1-.7z"/>'],
  ["phBtn", "Bannière", '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 8"/>'],
  ["modBox", "Bienvenue du chat", '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 21l1.9-5.4A8 8 0 1 1 21 12z"/>'],
  ["mbBox", "Membres", '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>'],
  ["pfQueueBox", "Photos de profil", '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="10" r="3"/><path d="M6.5 18.5a6.5 6.5 0 0 1 11 0"/>'],
  ["bkBox", "Sauvegarde", '<path d="M12 3v12M7 10l5 5 5-5M4 21h16"/>'],
  ["pvBox", "Voir en tant que membre", '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'],
  ["chBox", "Vider le chat", '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>']
], admSel = "";
function admGrid() {
  var G = $("admGrid"); if (!G || G.firstChild) return;
  ADM_T.forEach(function (t) {
    var p = $(t[0]); if (!p) return; p.classList.add("adm-off");
    var b = el("button", "adm-tile" + (t[0] === "chBox" ? " danger" : "")); b.type = "button"; b.dataset.p = t[0];
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + t[2] + "</svg>";
    b.appendChild(el("span", 0, t[1]));
    b.onclick = function () { admOpen(admSel === t[0] ? "" : t[0]); };
    G.appendChild(b);
  });
}
function admOpen(id) {
  admSel = id;
  ADM_T.forEach(function (t) { var p = $(t[0]); if (!p) return; var on = t[0] === id; p.classList.toggle("adm-off", !on); if (p.tagName === "DETAILS" && on && !p.open) p.open = true; });
  Array.prototype.forEach.call($("admGrid").children, function (b) { b.classList.toggle("on", b.dataset.p === id); });
  if (id) setTimeout(function () { $(id).scrollIntoView({ behavior: "smooth", block: "start" }); }, 30);
}
function admBadge(id, n) { var b = document.querySelector('.adm-tile[data-p="' + id + '"]'); if (!b) return; var d = b.querySelector(".adm-n"); if (!n) { if (d) d.remove(); return; } if (!d) { d = el("i", "adm-n"); b.appendChild(d); } d.textContent = n; }
/* haut de l'Espace modérateur : ce qu'il y a à traiter */
function admTodo(ev, pd) {
  var B = $("admTodo"); if (!B) return; B.hidden = !isAdmin; if (!isAdmin) return; B.textContent = "";
  if (!ev && !pd) { B.className = "card adm-todo ok"; B.appendChild(el("b", 0, "Rien à traiter ✓")); return; }
  B.className = "card adm-todo"; B.appendChild(el("b", 0, "À traiter"));
  [[ev, "evAdmin", ev > 1 ? " événements à valider" : " événement à valider"], [pd, "pdBox", pd > 1 ? " demandes de partenariat" : " demande de partenariat"]].forEach(function (x) {
    if (!x[0]) return; var b = el("button", "btn sm", x[0] + x[2] + " ›"); b.type = "button";
    b.onclick = function () { admOpen(x[1]); }; B.appendChild(b);
  });
}
function admDots() {
  var ev = isAdmin ? EV.filter(function (e) { return e.statut === "attente"; }).length : 0, pd = isAdmin ? ADM_PD : 0, n = ev + pd;
  function dot(host, k, v) { if (!host) return; var d = host.querySelector(".dot.adm"); if (!v) { if (d) d.remove(); return; } if (!d) { d = el("span", "dot adm"); host.appendChild(d); } d.textContent = v; }
  dot($("admLink"), 0, n); dot($("mnAdm"), 0, n); dot(document.querySelector('nav a[data-v="profil"]'), 0, n);
  dot(document.querySelector("#pdBox>summary>b"), 0, pd); dot(document.querySelector("#evAdmin>summary>b"), 0, ev);
  admTodo(ev, pd); admBadge("evAdmin", ev); admBadge("pdBox", pd);
}
document.addEventListener("visibilitychange", function () { if (!document.hidden) admPoll(true); });
/* accueil : le lac en direct (déc. 2026). Photo d'un membre de moins de 48 h si elle existe,
   sinon l'image du direct YouTube de la webcam du port du Bouveret (rafraîchie toutes les 3 min).
   Si aucune image ne charge, la carte reste cachée. */
var camTimer = null;
/* 16 déc. 2026 : à la demande du port (vérification protection des données), la webcam du Bouveret n'est plus diffusée en grand sur l'accueil.
   17 déc. 2026 : retirée aussi de la rubrique Webcams (webcam masquée dans Nauti Gestion) en attendant la réponse du port.
   Pour la remettre sur l'accueil : Nauti Gestion › Webcams › « Webcam du Bouveret sur l'accueil » (réglage cam_accueil = "1"). */
function camAccueil() { return !!(REG && REG.cam_accueil === "1"); }
function camPauseTxt(de) { return de ? "Der Hafen Port-Valais überprüft derzeit seine Webcam (Datenschutz). Bis dahin zeigen wir sie auf seinen Wunsch nicht mehr. Sie kommt zurück, sobald es möglich ist." : "Le port de Port-Valais vérifie actuellement sa webcam (protection des données). En attendant, à sa demande, nous ne la diffusons plus. Elle reviendra dès que possible."; }
function camYt() {
  if (!camAccueil()) return null;
  var c = CAMS.filter(function (x) { return x.id === "bouveret"; })[0]; if (!c || !c.u) return null;
  var m = /(?:youtube\.com\/(?:live\/|watch\?v=|embed\/)|youtu\.be\/)([\w-]{11})/.exec(c.u); return m ? { id: m[1], c: c } : null;
}
function camPauseHome(on) {
  var P = $("camPause"), A = $("camHome");
  var vu = false; try { vu = !!localStorage.getItem("nc-campz-vu"); } catch (e) {}
  if (!on || camAccueil() || vu) { if (P) P.hidden = true; return; }
  if (!P && A) {
    var de = DE_; P = el("a", "card campz"); P.id = "camPause"; P.href = "#meteo";
    P.appendChild(el("b", 0, de ? "Webcam Le Bouveret pausiert" : "Webcam du Bouveret en pause"));
    P.appendChild(el("span", "campz-t", camPauseTxt(de)));
    P.appendChild(el("span", "campz-go", de ? "Teilen Sie inzwischen ein Foto vom See ›" : "En attendant, partagez une photo du lac ›"));
    var x = el("button", "campz-x", "✕"); x.type = "button"; x.setAttribute("aria-label", de ? "Schliessen" : "Fermer");
    x.onclick = function (e) { e.preventDefault(); e.stopPropagation(); try { localStorage.setItem("nc-campz-vu", "1"); } catch (er) {} P.hidden = true; };
    P.appendChild(x);
    A.parentNode.insertBefore(P, A.nextSibling);
  }
  if (P) P.hidden = false;
}
function renderCamHome() {
  var A = $("camHome"), I = $("camIm"); if (!A) return; camPauseHome(false);
  var lim = Date.now() - 48 * 36e5, de = DE_;
  var p = PH.filter(function (x) { return x.k && x.k.indexOf("meteo-") === 0 && pub(x) && ts(x.t) > lim; }).sort(function (a, b) { return ts(b.t) - ts(a.t); })[0];
  var src = "", yt = null;
  if (p) {
    var zo = $("mZone") ? Array.prototype.filter.call($("mZone").options, function (o) { return o.value === p.k.slice(6); })[0] : null;
    src = photoUrl(p.chemin);
    $("camLive").classList.add("ph"); $("camLiveT").textContent = de ? "FOTO VOM SEE" : "PHOTO DU LAC";
    $("camT").textContent = zo ? zo.text : (de ? "Der See" : "Le lac");
    $("camS").textContent = (de ? "Foto von " : "Photo de ") + String(nameOf(p.auteur)).split(" · ")[0] + " · " + ago(p.t);
    A.href = "#meteo"; $("camGo").textContent = de ? "Alle Fotos vom See ›" : "Voir les photos du lac ›";
  } else {
    yt = camYt(); if (!yt) { A.hidden = true; camPauseHome(true); return; }
    src = "https://i.ytimg.com/vi/" + yt.id + "/maxresdefault_live.jpg?t=" + Math.floor(Date.now() / 18e4);
    $("camLive").classList.remove("ph");
    $("camT").textContent = "Le Bouveret · Port-Valais";
    $("camS").textContent = de ? "Hafen-Webcam, live" : "Webcam du port, en direct";
    A.href = "#webcams"; $("camGo").textContent = de ? "Alle Webcams ›" : "Voir toutes les webcams ›";
  }
  $("camPlay").hidden = !yt; $("camHome").classList.toggle("yt", !!yt); if (yt) $("camLiveT").textContent = de ? "LIVE · ANTIPPEN" : "DIRECT · TOUCHER";
  if (I.dataset.src === src) return;
  var im = new Image();
  im.onload = function () {
    /* YouTube renvoie une petite image grise (120 px) quand la grande n'existe pas : on prend alors la moyenne */
    if (yt && im.naturalWidth <= 120 && src.indexOf("maxres") > 0) { src = src.replace("maxresdefault_live", "hqdefault_live"); im.src = src; return; }
    I.dataset.src = src; I.style.backgroundImage = 'url("' + src + '")'; I.classList.toggle("hq", src.indexOf("hqdefault") > 0); A.hidden = false;
  };
  im.onerror = function () { if (!I.dataset.src) A.hidden = true; };
  im.src = src;
  if (!camTimer) camTimer = setInterval(function () { if (!document.hidden && cur() === "accueil") try { renderCamHome(); } catch (e) {} }, 18e4);
}
/* chaque lac a son salon : une ligne en haut du chat mène à l'autre et dit s'il s'y passe quelque chose */
var SLA = { t: 0, n: {} };
function salAutre() {
  var L = real() && me() ? LACL.filter(function (x) { return x[0] !== LAC_ID && (realAdmin || lacOuvert(x[0])); }) : [], B = $("slAutre");
  if (!L.length) { if (B) B.remove(); return; }
  if (!B) { B = el("div"); B.id = "slAutre"; $("paneSalon").insertBefore(B, $("slMsgs")); }
  var dessin = function () {
    B.textContent = "";
    L.forEach(function (x) {
      var n = SLA.n[x[0]] || 0, b = el("button", "sl-autre" + (n ? " on" : "")); b.type = "button";
      b.appendChild(el("span", 0, x[0] === "leman" ? L2("Salon du Léman", "Salon Léman") : L2("Salon des " + x[1], "Salon " + x[1])));
      b.appendChild(el("b", 0, n ? L2(n + (n > 1 ? " nouveaux ›" : " nouveau ›"), n + " neu ›") : L2("Ouvrir ›", "Öffnen ›"))); b.onclick = function () { lacAller(x[0]); }; B.appendChild(b);
    });
  };
  dessin(); if (Date.now() - SLA.t < 3e4) return; SLA.t = Date.now(); var u = uid;
  L.forEach(function (x) {
    sb.from("salon").select("id", { count: "exact", head: true }).eq("lac", x[0]).neq("de", u).gt("t", new Date(Math.max(+ls(slVuK(x[0])) || 0, Date.now() - 7 * 864e5)).toISOString()).then(function (r) { if (!r.error && u === uid) { SLA.n[x[0]] = r.count || 0; dessin(); } }, function () {});
  });
}
/* ---------------- choix du lac (27 déc. 2026) ----------------
   Une seule appli : on choisit le lac en haut de l'accueil, la page se recharge avec les données de ce lac.
   Tant que le réglage « lacs » ne nomme pas un lac, seul l'admin voit le bouton (contrôlé aussi par la base). */
var LACL = [["leman", "Léman"], ["troislacs", "Trois-Lacs"]];
/* cartes du choix : silhouette (tirée des rives de l'appli), sous-titre */
var LACD = {
  leman: { s: ["Haut-Lac, Grand-Lac, Petit-Lac", "Oberer, Grosser und Kleiner See"], p: "M68.1,4.5 69.5,5.8 70.5,5.7 73.5,7.3 73.5,7.0 74.2,6.9 75.7,7.4 79.0,7.2 80.6,7.6 84.4,9.3 87.3,11.5 89.8,10.7 91.5,11.3 93.0,12.8 95.6,14.0 96.9,14.1 100.1,15.1 100.8,15.0 103.5,15.4 104.1,16.9 106.5,17.7 107.7,19.8 108.6,19.5 110.2,20.1 110.7,20.9 112.4,21.4 113.7,21.3 114.2,21.6 115.0,23.4 115.4,23.7 116.2,23.6 118.0,27.9 117.1,30.1 116.5,30.6 113.6,30.5 112.9,31.0 111.8,30.6 110.2,30.7 108.7,31.2 107.7,30.7 107.4,32.8 106.0,32.2 103.1,32.6 99.6,31.0 97.5,31.1 91.9,28.8 89.4,28.6 86.7,27.9 80.8,28.0 79.4,28.6 74.7,28.3 72.1,28.9 67.7,29.1 61.2,30.7 56.7,28.7 53.4,30.1 52.4,31.0 52.0,31.7 52.0,33.5 51.2,34.9 44.7,38.1 41.7,38.3 40.5,40.2 39.9,40.4 38.4,42.5 34.4,41.0 32.8,38.5 32.4,36.7 31.6,36.1 29.6,36.2 29.0,35.8 25.7,36.9 25.4,37.5 21.7,40.4 21.8,41.4 18.8,45.7 19.0,46.8 17.7,49.6 16.5,50.1 16.6,51.5 15.7,53.2 14.5,54.2 11.8,58.4 10.2,58.8 9.5,60.2 9.4,64.4 6.3,69.9 3.6,71.5 2.0,71.4 3.6,70.1 3.6,67.9 3.0,67.0 3.5,61.6 5.2,59.0 5.5,59.1 6.2,56.2 5.7,54.8 6.1,53.5 6.1,52.3 9.8,47.5 10.5,45.7 11.0,43.5 11.5,42.9 11.7,40.8 13.6,37.6 17.3,33.3 17.6,32.6 19.1,31.3 21.3,31.8 21.9,30.7 22.6,30.2 22.5,28.5 23.7,26.7 23.8,24.9 26.6,22.9 28.1,20.4 29.9,19.2 31.8,16.8 36.9,15.9 37.7,16.1 38.7,16.9 40.6,17.0 42.6,15.3 47.1,14.0 48.0,12.9 48.9,13.0 49.2,11.4 50.4,10.3 51.6,10.3 52.8,8.1 54.2,7.3 55.5,5.2 56.3,5.0 57.9,5.2 60.5,6.8 63.2,6.8 64.2,5.8 65.5,5.5 66.5,4.6 67.4,4.7Z" },
  troislacs: { s: ["Neuchâtel, Bienne, Morat", "Neuenburger-, Bieler- und Murtensee"], test: 1, p: "M68.6,28.5 69.9,29.0 71.8,28.5 72.1,29.2 71.3,30.0 80.1,18.9 79.5,18.7 79.6,18.3 84.2,16.2 85.4,14.2 91.0,11.0 93.8,8.9 95.3,7.1 99.5,3.4 101.6,2.0 102.2,2.7 100.1,5.7 99.6,7.4 97.8,10.2 97.8,11.7 95.1,16.3 94.6,16.5 94.0,16.1 93.6,17.7 92.0,19.2 89.9,19.7 85.7,21.7 84.6,21.8 84.1,21.4 83.2,19.9 80.3,19.9 80.1,18.9 71.3,30.0 72.7,28.4 73.7,28.5 76.0,32.3 74.7,33.4 74.7,33.7 74.2,33.6 85.2,37.0 84.6,38.4 85.9,38.4 87.7,40.7 87.7,41.3 83.2,45.7 81.6,45.7 81.6,46.7 80.9,47.5 78.2,49.1 75.7,48.9 73.9,46.8 73.9,45.4 78.5,41.5 84.6,38.4 85.2,37.0 74.2,33.6 74.7,33.7 74.2,35.4 72.6,37.4 66.5,41.2 66.2,42.5 60.9,47.1 59.1,48.1 58.7,49.0 55.4,50.8 55.3,51.5 49.1,58.4 46.4,60.0 46.6,60.4 45.8,61.2 42.1,63.2 34.6,70.3 33.6,70.1 32.7,69.3 32.2,69.7 29.7,69.4 22.5,73.4 20.5,74.0 19.6,73.8 18.9,73.1 19.1,72.9 18.8,72.4 18.3,72.6 17.8,70.8 18.2,70.2 21.2,67.6 23.7,66.5 25.2,64.7 27.3,63.4 29.2,61.1 31.2,60.3 34.4,57.6 36.8,52.2 38.3,51.5 41.8,46.9 44.6,45.5 45.4,44.7 46.2,44.9 46.6,43.5 47.5,42.3 49.4,41.8 51.0,40.8 51.6,35.8 53.3,34.7 56.2,34.0 58.7,31.9 59.4,32.0 60.0,31.4 62.8,30.5 63.5,29.4 65.0,28.9 65.8,28.0 68.2,27.8Z" }
};
/* météo du jour de ce lac, la même que dans son salon : [quand, résumé] */
function lacDemain(k) {
  try {
    var v = JSON.parse(REG[k === "leman" ? "demain_lac" : "demain_" + k] || "null"), t = v && (v[DE_ ? "de" : "fr"] || v.fr); if (!t || !t.r) return null;
    var f = function (d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }, n = new Date(), d = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1);
    return v.d === f(n) ? [L2("Aujourd'hui", "Heute"), t.r] : v.d === f(d) ? [L2("Demain", "Morgen"), t.r] : null;
  } catch (e) { return null; }
}
var LACT = LACT || []; /* lacs que ce membre teste (table lac_testeurs, remplie dans Nauti Gestion) */
function lacTestLoad() {
  var u = uid; sb.from("lac_testeurs").select("lac").eq("uid", u).then(function (r) {
    if (r.error || u !== uid) return; LACT = (r.data || []).map(function (x) { return x.lac; });
    if (LAC_ID !== "leman" && Object.keys(REG || {}).length && !lacOuvert(LAC_ID)) { lacAller("leman"); return; } /* seulement une fois les réglages reçus */
    if (LACT.length) lacBtn();
  }, function () {});
}
function lacOuvert(k) { return k === "leman" || LACT.indexOf(k) >= 0 || !!(REG && String(REG.lacs || "").split(",").indexOf(k) >= 0); }
function lacAller(k) {
  if (k === LAC_ID) return; shareOff(true, true, "");
  ["nc-wx", "nc-baro", "nc-ciel", "nc-fc", "nc-mzone", "nc-mzone-t", "nc-zone", "nc-pzone", "nc-man"].forEach(function (x) { try { localStorage.removeItem(x); } catch (e) {} });
  ls("nc-lac", k); setTimeout(function () { location.reload(); }, 250);
}
function lacBtn() {
  var L = LACL.filter(function (x) { return realAdmin || lacOuvert(x[0]); }), b = $("lacBt"), H = document.querySelector("#hero .hero-top"); if (!H) return;
  if (L.length < 2 && LAC_ID === "leman") { if (b) b.remove(); H.classList.remove("aveclac"); return; }
  if (b) return;
  b = el("button", "lacbt" + (LAC_ID === "leman" ? "" : " on")); b.id = "lacBt"; b.type = "button"; b.setAttribute("aria-label", L2("Changer de lac", "See wechseln"));
  b.appendChild(el("span", 0, LAC_BOITE.court || LAC_BOITE.nom)); b.appendChild(el("i", 0, "▾"));
  b.onclick = function () {
    var m = modal(L2("Alors, tu navigues où ?", "Na, wo bist du unterwegs?"), null, true);
    m.bx.classList.add("lc-box"); var hb = m.bx.querySelector(".ph-hd b"), mi = el("img", "lc-m"); mi.src = "marin-face-300.png?v=2"; mi.alt = ""; hb.className = "lc-q0"; hb.parentNode.insertBefore(mi, hb);
    LACL.filter(function (x) { return realAdmin || lacOuvert(x[0]); }).forEach(function (x) {
      var D = LACD[x[0]] || {}, ici = x[0] === LAC_ID, c = el("button", "lc" + (ici ? " on" : "")), t = el("span", "lc-t"); c.type = "button"; if (ici) c.setAttribute("aria-current", "true");
      if (D.p) { var g = el("span", "lc-f"); g.setAttribute("aria-hidden", "true"); g.innerHTML = '<svg viewBox="0 0 120 76"><path d="' + D.p + '"/></svg>'; c.appendChild(g); }
      var h = el("span", "lc-n", x[1]); t.appendChild(h); if (D.s) t.appendChild(el("span", "lc-s", L2(D.s[0], D.s[1])));
      var w = lacDemain(x[0]); if (w) { var wl = el("span", "lc-w"); wl.appendChild(el("b", 0, w[0])); wl.appendChild(document.createTextNode(" " + w[1])); }
      var e = el("span", "lc-e"); if (ici) e.appendChild(el("i", "ici", L2("Vous êtes ici", "Sie sind hier"))); if (D.test) e.appendChild(el("i", 0, L2("Nouveau", "Neu"))); if (e.firstChild) t.appendChild(e);
      c.appendChild(t); if (w) c.appendChild(wl); c.onclick = function () { if (ici) { m.close(); return; } c.classList.add("va"); lacAller(x[0]); }; m.bx.appendChild(c);
    });
    if (LACT.length && !(REG && REG.lacs)) m.bx.appendChild(el("p", "note", L2("Version test : elle n'est visible que par vous et quelques testeurs. Merci de la garder pour vous et de ne pas en parler dans le salon.", "Testversion: Nur Sie und einige Tester sehen sie. Bitte behalten Sie sie für sich und erwähnen Sie sie nicht im Salon.")));
    var q = el("div", "lc-q"); q.appendChild(el("b", 0, L2("Vous changez de lac avec votre bateau ?", "Sie wechseln den See mit Ihrem Boot?")));
    q.appendChild(el("span", 0, L2("Nettoyez la coque et videz l'eau avant, à cause de la moule quagga. Certains cantons exigent aussi une déclaration.", "Vorher Rumpf reinigen und Wasser ablassen, wegen der Quaggamuschel. Einige Kantone verlangen zudem eine Meldung."))); m.bx.appendChild(q);
  };
  H.insertBefore(b, $("meChip")); H.classList.add("aveclac");
}
function renderAll() {
  var al = $("admLink"); if (al) al.hidden = !realAdmin; admPoll(); admDots(); if (typeof clSync === "function") clSync(); if (typeof btSync === "function") btSync(); if (typeof cptSync === "function") cptSync();
  parrain(); lacBtn(); renderHome(); renderFeed(); renderHomeSorties(); renderVd(); try { renderCamHome(); } catch (e) {}
  var v = cur();
  if (v === "panne") { renderPanne(); sgpsPrep(); } else if (v === "ponton") renderPonton();
  else if (v === "avis") renderAvis(); else if (v === "ports") renderPorts(); else if (v === "meteo") { moDraw(); try { mzAuto(); } catch (e) {} renderMeteoFeed(); renderPhotoMod(); loadWind(); wxRender(); cielLoad(); loadLac(); renderLac(); fcLoad(); renderVpMeteo(); wxAlVu(); }
  else if (v === "profil") { notifUI(); renderMyBadges(); }
  else if (v === "admin") { admGrid(); $("stBox").hidden = !isAdmin; $("chBox").hidden = !isAdmin; $("bkBox").hidden = !isAdmin; $("modBox").hidden = !isAdmin; $("mbBox").hidden = !isAdmin; $("exoBox").hidden = !isAdmin; if (isAdmin) exoLoad(); drawPfQueue(); renderEvAdmin(); pdLoad(); }
  else if (v === "sorties") renderSorties(); else if (v === "carnet") renderCarnet(); else if (v === "aide") renderAide();
  else if (v === "webcams") renderWebcams(); else if (v === "restos") renderRestos(); else if (v === "epaves") renderEpaves();
  else if (v === "noeuds") renderNoeuds(); else if (v === "annonces") renderAnnonces(); else if (v === "location") renderLoc(); else if (v === "evenements") renderEvents(); else if (v === "prix") renderPrix(); else if (v === "quiz") renderQuizPage();
}
if (!configured || !sb) {
  var warn = el("div", "card warn"); warn.style.margin = "16px";
  warn.innerHTML = "<b>Appli pas encore configurée.</b> Ouvrez le fichier <b>config.js</b> et collez-y l'adresse et la clé de votre projet Supabase (étape 4 du guide).";
  if (configured && !window.supabase) { /* lancée sans réseau : bande discrète, et l'appli se recharge seule au retour du réseau */
    netBand(true); window.addEventListener("online", function () { location.reload(); });
  } else document.body.insertBefore(warn, document.body.firstChild);
}
/* la connexion passe AVANT l'affichage : une erreur d'affichage ne doit jamais empêcher de se connecter */
if (sb) {
  sb.auth.onAuthStateChange(function (ev, s) { if (ev === "INITIAL_SESSION") return; if (ev === "TOKEN_REFRESHED" && s && s.user && s.user.id === uid) { session = s; cptSync(); rattrape(); return; } try { onSession(s, ev); } catch (e) { showErr(e); } });
  setTimeout(authDone, 8000); /* réseau très lent : on n'attend pas plus de 8 s */
  /* ouverte sans réseau avec une connexion à renouveler : le membre reste reconnu, au lieu de passer pour un visiteur */
  var sesGardee = function () { try { var o = JSON.parse(localStorage.getItem("sb-" + new URL(CFG.url).hostname.split(".")[0] + "-auth-token") || "null"); return o && o.user && o.refresh_token ? o : null; } catch (e) { return null; } };
  if (navigator.onLine === false && !NC_RECOV && sesGardee()) { try { onSession(sesGardee(), "INITIAL"); } catch (e) { showErr(e); } authDone(); }
  sb.auth.getSession().then(function (r) { if (!r.data.session && r.error && sesGardee()) r = { data: { session: sesGardee() } }; var rec = NC_RECOV && r.data.session; NC_RECOV = false; try { onSession(r.data.session, rec ? "PASSWORD_RECOVERY" : "INITIAL"); } catch (e) { showErr(e); } authDone(); if (rec) setTimeout(function () { location.hash = "compte"; setAuthMode("reset"); var m = $("auMsg"); if (m) { m.className = "okm"; m.textContent = "Choisissez votre nouveau mot de passe, puis validez."; } }, 400); if (!r.data.session) { subscribeAll(); loadAll(); } });
}
try { route(); } catch (e) { showErr(e); }

/* ================= ÉVÉNEMENTS (publication gratuite, vérifiée par l'admin ; paiement retiré pour la règle de facturation Google Play) ================= */
var MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."], JOURS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
function dFr(d) { var x = new Date(d + "T12:00:00"); return JOURS[x.getDay()] + " " + x.getDate() + " " + MOIS[x.getMonth()]; }
function evDates(e) { return e.debut === e.fin ? dFr(e.debut) : "du " + dFr(e.debut) + " au " + dFr(e.fin); }
function evPrice() { return REG.ev_prix || "30"; }
var STE = { attente: "En attente de validation", publie: "Publié", refuse: "Refusé" };
function evCard(e, adm) {
  var c = el("div", "card evcard"), x = new Date(e.debut + "T12:00:00");
  if (e.photo) { var ip = el("img", "ev-ph"); ip.alt = e.titre; ip.loading = "lazy"; ip.src = photoUrl(e.photo); ip.onclick = function () { viewPhoto(photoUrl(e.photo)); }; c.appendChild(ip); }
  var dt = el("div", "evdate"); dt.appendChild(el("b", 0, String(x.getDate()))); dt.appendChild(el("span", 0, MOIS[x.getMonth()])); c.appendChild(dt);
  var b = el("div", "evbody"); b.appendChild(el("h3", 0, e.titre));
  b.appendChild(el("div", "mu", evDates(e) + (e.heure ? " · " + e.heure : "") + " · " + e.lieu));
  if (e.descr) b.appendChild(el("div", "ev-descr", e.descr));
  if (e.statut !== "publie" || adm) b.appendChild(el("div", e.statut === "publie" ? "okm" : "err", STE[e.statut]));
  var A = el("div", "lacts");
  if (/^https?:\/\//.test(e.site)) { var a = el("a", "btn sm", "Infos"); a.href = e.site; a.target = "_blank"; a.rel = "noopener"; A.appendChild(a); }
  var go = el("a", "btn g sm", "Y aller"); go.href = mapsSearch(e.lieu); go.target = "_blank"; go.rel = "noopener"; A.appendChild(go);
  if (e.statut === "publie") { var sh = el("button", "btn g sm", "Partager"); sh.onclick = function () { shareIt(e.titre + ", " + evDates(e) + (e.heure ? " · " + e.heure : "") + " · " + e.lieu + ". On y va en bateau ?", "evenements", "Partager l'événement"); }; A.appendChild(sh); }
  if (e.contact) { /* le champ peut contenir un e-mail, un téléphone, ou les deux */
    var cm = /[^\s<>·,;:]+@[^\s<>·,;:]+\.[a-z]{2,}/i.exec(e.contact), cr = cm ? e.contact.replace(cm[0], " ") : e.contact, cp = /\+?\d[\d\s.\/()'-]{7,}\d/.exec(cr);
    if (cp) { var c1 = el("a", "btn g sm", "Appeler"); c1.href = "tel:" + cp[0].replace(/\(0\)/, "").replace(/[^0-9+]/g, ""); A.appendChild(c1); }
    if (cm) { var c2 = el("a", "btn g sm", cp ? "E-mail" : "Contact"); c2.href = "mailto:" + cm[0]; A.appendChild(c2); }
  }
  b.appendChild(A);
  if (real() && (isAdmin || e.auteur === uid)) { /* corriger une erreur : l'auteur ou l'admin (29 déc. 2026) */
    var ed = el("button", "btn g sm ev-mod", "Modifier"); ed.type = "button"; ed.onclick = function () { evOuvrir(e); }; if (!isAdmin) b.appendChild(ed);
  }
  if (isAdmin && real()) {
    var PR = el("div", "row ev-phr");
    PR.appendChild(ed);
    var pl = el("label", "btn g sm", e.photo ? "Changer la photo" : "Ajouter une photo"), pin = el("input"); pin.type = "file"; pin.accept = "image/*"; pin.hidden = true; pl.appendChild(pin);
    pin.onchange = function () { var f = pin.files && pin.files[0]; if (!f) return; pl.textContent = "Envoi…"; evPhUp(f).then(function (p) { if (!p) throw 0; return sb.from("evenements").update({ photo: p }).eq("id", e.id).then(function (r) { if (r.error) throw r.error; evPhDel(e.photo); toast("Photo ajoutée"); load("evenements"); }); }).catch(function () { toast("Envoi de la photo impossible."); load("evenements"); }); };
    PR.appendChild(pl);
    if (e.photo) { var pr = el("button", "btn g sm", "Retirer la photo"); pr.onclick = function () { sb.from("evenements").update({ photo: "" }).eq("id", e.id).then(function (r) { if (r.error) { toast("Action impossible."); return; } evPhDel(e.photo); load("evenements"); }); }; PR.appendChild(pr); }
    b.appendChild(PR);
  }
  if (adm && isAdmin) {
    var R = el("div", "lacts ev-adm");
    if (e.statut !== "publie") { var ok = el("button", "btn sm", "Publier"); ok.onclick = function () { evSet(e.id, "publie"); }; R.appendChild(ok); }
    if (e.statut !== "refuse") { var no = el("button", "btn g sm", "Refuser"); no.onclick = function () { evSet(e.id, "refuse"); }; R.appendChild(no); }
    var del = el("button", "btn g sm", "Supprimer"); del.onclick = function () { if (del.dataset.ok !== "1") { del.dataset.ok = "1"; del.textContent = "Confirmer"; return; } sb.from("evenements").delete().eq("id", e.id).then(function (r) { if (!r.error) evPhDel(e.photo); load("evenements"); }); }; R.appendChild(del);
    b.appendChild(R);
    if (e.contact) b.appendChild(el("div", "mu ev-ct", "Contact : " + e.contact));
  } else if (e.auteur === uid && e.statut === "attente") {
    var cx = el("button", "btn g sm", "Annuler ma demande"); cx.onclick = function () { sb.from("evenements").delete().eq("id", e.id).then(function (r) { if (!r.error) evPhDel(e.photo); load("evenements"); }); }; b.appendChild(cx);
  } else if (e.auteur === uid && e.statut === "refuse") { /* refusé : l'auteur peut l'enlever de « Mes demandes » (29 déc. 2026) */
    var rx = el("button", "btn g sm", L2("Enlever de la liste", "Aus der Liste entfernen")); rx.type = "button"; rx.style.color = "var(--red)"; rx.style.marginTop = "8px";
    rx.onclick = function () { if (rx.dataset.ok !== "1") { rx.dataset.ok = "1"; rx.textContent = L2("Confirmer : enlever", "Bestätigen: entfernen"); return; } rx.disabled = true;
      sb.from("evenements").delete().eq("id", e.id).select("id").then(function (r) { if (r.error || !(r.data && r.data.length)) { rx.disabled = false; toast(L2("Action impossible, réessayez.", "Nicht möglich, versuchen Sie es nochmals.")); return; } evPhDel(e.photo); toast(L2("Événement enlevé", "Anlass entfernt")); load("evenements"); }); }; b.appendChild(rx);
  }
  c.appendChild(b); return c;
}
function evPhUp(f) { return shrink(f, 1600).then(function (bl) { var p = uid + "/ev-" + Date.now() + ".jpg"; return sb.storage.from("photos").upload(p, bl, { contentType: "image/jpeg" }).then(function (u) { return u.error ? "" : p; }); }).catch(function () { return ""; }); }
function evPhDel(p) { if (p) sb.storage.from("photos").remove([p]); }
function evSet(id, st) { var ev0 = EV.filter(function (x) { return x.id === id; })[0], up = { statut: st }; if (st === "refuse" && ev0 && ev0.photo) up.photo = ""; sb.from("evenements").update(up).eq("id", id).then(function (r) { if (r.error) toast("Action impossible."); else { if (up.photo === "") evPhDel(ev0.photo); toast(st === "publie" ? "Événement publié" : "Événement refusé"); load("evenements"); } }); }
function payBox() { var w = $("evPay"); if (w) { w.textContent = ""; w.style.display = "none"; } }
/* zones (Valais d'abord) : filtre de la liste ; tri par date, les événements en cours ou les plus proches en haut */
var EVZ = [["valais", "Valais"], ["vaud", "Vaud"], ["geneve", "Genève"], ["france", "France"]], evZone = "";
function evKey(e, d) { return (e.debut < d ? d : e.debut) + e.fin; }
function renderEvents() {
  if (!EVZ) { setTimeout(renderEvents, 0); return; } /* ouverture directe sur cette page : la suite du fichier n'est pas encore lue */
  var d = today(), L = $("evList"); L.textContent = "";
  var pub = EV.filter(function (e) { return e.statut === "publie" && e.fin >= d; }).sort(function (a, b) { return evKey(a, d) < evKey(b, d) ? -1 : evKey(a, d) > evKey(b, d) ? 1 : 0; });
  var zs = EVZ.filter(function (z) { return pub.some(function (e) { return e.zone === z[0]; }); });
  if (evZone && !zs.some(function (z) { return z[0] === evZone; })) evZone = "";
  if (zs.length > 1) {
    var C = el("div", "chips evz");
    [["", "Tous"]].concat(zs).forEach(function (z) { var bt = el("button", z[0] === evZone ? "on" : "", z[1]); bt.type = "button"; bt.onclick = function () { evZone = z[0]; renderEvents(); }; C.appendChild(bt); });
    L.appendChild(C);
  }
  var vis = pub.filter(function (e) { return !evZone || e.zone === evZone; });
  vis.forEach(function (e) { L.appendChild(evCard(e)); });
  if (!pub.length) L.appendChild(el("p", "mu vide", "Aucun événement à venir pour l'instant."));
  var M = $("evMine"); M.textContent = "";
  EV.filter(function (e) { return uid && e.auteur === uid && e.statut !== "publie"; }).forEach(function (e) { M.appendChild(evCard(e)); });
  $("evMineH").hidden = !M.firstChild; payBox();
  renderEvAdmin();
}
/* validation des événements : dans l'Espace modérateur (la page Événements reste la même pour tous) */
function renderEvAdmin() {
  var box = $("evAdmin"); if (!box) return;
  box.hidden = !isAdmin;
  var n = EV.filter(function (e) { return e.statut === "attente"; }).length, sm = $("evAdmSum");
  if (sm) sm.textContent = n ? "Admin · " + n + " demande" + (n > 1 ? "s" : "") + " en attente" : "Admin · aucune demande en attente";
  if (isAdmin) {
    var Q2 = $("evQueue"); Q2.textContent = "";
    EV.filter(function (e) { return e.statut === "attente"; }).forEach(function (e) { Q2.appendChild(evCard(e, true)); });
    if (!Q2.firstChild) Q2.appendChild(el("p", "mu", "Aucune demande en attente."));
    var O2 = $("evAll"); O2.textContent = "";
    EV.filter(function (e) { return e.statut !== "attente"; }).forEach(function (e) { O2.appendChild(evCard(e, true)); });
  }
}
function evMsg(t, ok) { $("evMsg").className = ok ? "okm" : "err"; $("evMsg").textContent = t || ""; }
var evEd = null; /* événement en cours de modification */
var EVCH = { evTi: "titre", evLi: "lieu", evZo: "zone", evD1: "debut", evD2: "fin", evHe: "heure", evDs: "descr", evSi: "site", evCt: "contact" };
function evOuvrir(e) {
  if (!real()) { memberOk($("evMsg"), "Pour proposer un événement, créez votre compte gratuit."); return; }
  evEd = e || null; evMsg(); evPh = null; $("evPhIn").value = "";
  for (var k in EVCH) $(k).value = e ? e[EVCH[k]] || "" : "";
  if (e && e.fin === e.debut) $("evD2").value = "";
  $("evPhV").hidden = !(e && e.photo); if (e && e.photo) $("evPhV").src = photoUrl(e.photo); $("evPhRm").hidden = true;
  $("evPlus").open = !!(e && (e.photo || e.heure || e.descr || e.site || e.contact));
  $("evFt").textContent = e ? "Modifier l'événement" : "Votre événement"; $("evSv").textContent = e ? "Enregistrer" : isAdmin ? "Publier" : "Envoyer";
  $("evNote").hidden = isAdmin; $("evNote").textContent = e && e.statut === "publie" ? "Votre correction est vérifiée avant de réapparaître. D'ici là, l'événement n'est plus affiché." : "Gratuit. Votre événement est vérifié, puis affiché à tous.";
  $("evForm").hidden = false; $("evAdd").hidden = true; if (cur() !== "evenements") location.hash = "evenements"; setTimeout(function () { $("evForm").scrollIntoView({ behavior: "smooth", block: "start" }); }, 60);
}
function evFermer() { evEd = null; evPh = null; $("evForm").hidden = true; $("evAdd").hidden = false; evMsg(); }
$("evAdd").onclick = function () { evOuvrir(null); };
$("evCx").onclick = evFermer;
var evPh = null;
if ($("evPhIn")) $("evPhIn").onchange = function () { var f = this.files && this.files[0]; if (!f) return; evPh = f; $("evPhV").src = URL.createObjectURL(f); $("evPhV").hidden = false; $("evPhRm").hidden = false; };
if ($("evPhRm")) $("evPhRm").onclick = function () { evPh = null; $("evPhV").hidden = !(evEd && evEd.photo); if (evEd && evEd.photo) $("evPhV").src = photoUrl(evEd.photo); $("evPhRm").hidden = true; $("evPhIn").value = ""; };
$("evSv").onclick = function () {
  evMsg(); if (!memberOk($("evMsg"), "Pour publier un événement, créez votre compte gratuit.")) return;
  var d = { titre: $("evTi").value.trim(), lieu: $("evLi").value.trim(), zone: $("evZo").value, debut: $("evD1").value, fin: $("evD2").value || $("evD1").value, heure: $("evHe").value.trim(), descr: $("evDs").value.trim(), site: $("evSi").value.trim(), contact: $("evCt").value.trim(), lac: LAC_ID };
  if (d.titre.length < 3 || d.lieu.length < 2) { evMsg("Indiquez le nom de l'événement et le lieu."); return; }
  if (!d.zone && LAC_ID === "leman") { evMsg("Choisissez la région."); return; }
  if (!d.debut) { evMsg("Choisissez la date."); return; }
  if (d.fin < today()) { evMsg("La date est déjà passée."); return; }
  if (d.fin < d.debut) { evMsg("La date de fin est avant la date de début."); return; }
  if (d.contact && !(evEd && d.contact === evEd.contact) && !/@/.test(d.contact) && !/^[+0-9 ().\/-]{7,20}$/.test(d.contact)) { evMsg("Le contact doit être un e-mail ou un téléphone."); return; }
  if (d.site && !/^https?:\/\//.test(d.site)) d.site = "https://" + d.site;
  var ed = evEd; if (ed) { d.lac = ed.lac; if (!isAdmin) d.statut = "attente"; } else if (isAdmin) d.statut = "publie";
  $("evSv").disabled = true;
  (evPh && real() ? evPhUp(evPh) : Promise.resolve("")).then(function (p) { if (p) d.photo = p; return (ed ? sb.from("evenements").update(d).eq("id", ed.id).select("id") : sb.from("evenements").insert(d)).then(function (r) { if (ed && !r.error && !(r.data && r.data.length)) r.error = { message: "réessayez." }; if (r.error && p) evPhDel(p); if (!r.error && p && ed && ed.photo) evPhDel(ed.photo); return r; }); }).then(function (r) {
    if (r.error) { evMsg("Envoi impossible : " + r.error.message); return; }
    for (var k in EVCH) $(k).value = "";
    evFermer(); load("evenements");
    toast(ed ? (isAdmin ? "Événement modifié" : "Merci ! Votre correction sera vérifiée.") : isAdmin ? "Événement publié" : "Merci ! Votre événement sera publié après vérification.");
    setTimeout(function () { var h = $("evMineH"); if (h && !h.hidden) h.scrollIntoView({ behavior: "smooth" }); }, 600);
  }).then(function () { $("evSv").disabled = false; });
};
$("evSetSv").onclick = function () {
  if (!isAdmin) return;
  var pr = $("evSetP").value.trim(), lk = $("evSetL").value.trim();
  if (!/^\d{1,4}$/.test(pr)) { toast("Prix invalide"); return; }
  sb.from("reglages").upsert([{ k: "ev_prix", v: pr }, { k: "ev_paiement", v: lk }]).then(function (r) { toast(r.error ? "Enregistrement impossible" : "Réglages enregistrés"); load("reglages"); });
};

/* ================= LANGUE ================= */
(function () { var de = window.NC_LANG === "de"; ["langBtn", "nceLang"].forEach(function (id) { var b = $(id); if (!b) return; b.textContent = de ? "FR" : "DE"; b.setAttribute("aria-label", de ? "Version française" : "Deutsche Version"); b.onclick = function () { if (window.ncSetLang) ncSetLang(de ? "fr" : "de"); }; }); })();

if ($("joinLater")) $("joinLater").onclick = function () { ls("nc-join-later", String(Date.now())); $("joinBar").hidden = true; };
if ($("joinGo")) $("joinGo").onclick = function () { try { sessionStorage.setItem("nc-ret", "accueil"); sessionStorage.setItem("nc-why", ""); } catch (e) {} };

/* ================= OFFRES MEMBRES ================= */
function hasOffer(x) { return !!(x.pa && x.pa.offre && paActive(x.pa)); }
function offerCard(x) {
  var p = me(); if (!p) return;
  var md = modal("Carte membre"), bx = md.bx, c = el("div", "mcarte");
  var top = el("div", "mc-top"); top.appendChild(el("span", "mc-brand", "Nauticonnect")); top.appendChild(el("span", "mc-live", "")); c.appendChild(top);
  var who = el("div", "mc-who"); who.appendChild(putPhoto(el("span", "av mc-av", initial(uid)), uid));
  var n = el("div"); n.appendChild(el("b", 0, p.pseudo)); n.appendChild(el("span", 0, [p.bateau, p.port].filter(Boolean).join(" · ") || "Membre")); who.appendChild(n); c.appendChild(who);
  var o = el("div", "mc-off"); o.appendChild(el("small", 0, "Offre membres chez " + x.n)); o.appendChild(el("b", 0, x.pa.offre)); c.appendChild(o);
  var clk = el("div", "mc-clk"); c.appendChild(clk);
  bx.appendChild(c);
  bx.appendChild(el("p", "mu", "Montrez cet écran au restaurant. L'heure défile en direct : une capture d'écran n'est pas valable."));
  var D = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  function tick() { if (!c.isConnected) { clearInterval(iv); return; } var d = new Date(); clk.textContent = D[d.getDay()] + " " + d.toLocaleDateString("fr-CH") + " · " + d.toLocaleTimeString("fr-CH"); }
  var iv = setInterval(tick, 1000); tick();
}

/* ================= SORTIES ================= */
function soUp() { var d = today(); return SO.filter(function (x) { return x.jour >= d; }).sort(function (a, b) { return (a.jour + a.heure).localeCompare(b.jour + b.heure); }); }
function soWho(id) { return SI.filter(function (i) { return i.sortie_id === id && (i.statut || "ok") === "ok"; }).map(function (i) { return i.uid; }); }
function soReq(id) { return SI.filter(function (i) { return i.sortie_id === id && i.statut === "demande"; }); }
function soMine(id) { return SI.filter(function (i) { return i.sortie_id === id && i.uid === uid; })[0] || null; }
function soDecide(x, u, st, btn) { if (btn) btn.disabled = true; sb.from("sortie_inscrits").update({ statut: st }).eq("sortie_id", x.id).eq("uid", u).then(function (r) { if (r.error) toast(/complet/.test(r.error.message || "") ? "Toutes les places sont déjà prises." : "Action impossible. Réessayez."); else toast(st === "ok" ? "Accepté : l'équipier est prévenu." : "Demande refusée."); load("sortie_inscrits"); }); }
function soCard(x, small) {
  var c = el("div", "card evcard socard" + (x.auteur === uid ? " mine" : "")), d = new Date(x.jour + "T12:00:00");
  var dt = el("div", "evdate"); dt.appendChild(el("b", 0, String(d.getDate()))); dt.appendChild(el("span", 0, MOIS[d.getMonth()])); c.appendChild(dt);
  var b = el("div", "evbody"); b.appendChild(el("h3", 0, x.titre));
  b.appendChild(el("div", "mu", dFr(x.jour) + (x.heure ? " · " + x.heure : "") + " · départ " + x.depart + (x.dest ? " → " + x.dest : "")));
  var w = el("div"); w.style.margin = "6px 0"; w.appendChild(badge(x.auteur)); b.appendChild(w);
  var ins = soWho(x.id), full = x.places && ins.length >= x.places, inn = ins.indexOf(uid) >= 0;
  if (!small && x.descr) b.appendChild(el("div", 0, x.descr));
  if (x.frais) b.appendChild(el("div", "so-fr", "Participation aux frais : " + x.frais));
  var pl = el("div", "so-pl");
  if (ins.length) { var st = el("span", "stack"); ins.slice(0, 6).forEach(function (u) { st.appendChild(putPhoto(el("span", "av", initial(u)), u)); }); pl.appendChild(st); }
  pl.appendChild(el("span", "mu", ins.length ? ins.length + " à bord" + (x.places ? " sur " + x.places : "") + (small ? "" : " : " + ins.map(function (u) { return (P[u] && P[u].pseudo) || "?"; }).join(", ")) : x.places ? x.places + " place" + (x.places > 1 ? "s" : "") + " · soyez le premier" : "Soyez le premier à rejoindre"));
  b.appendChild(pl);
  if (small) { c.onclick = function () { location.hash = "sorties"; }; c.appendChild(b); return c; }
  var A = el("div", "row"); A.style.marginTop = "8px";
  if (x.auteur !== uid) {
    var my = soMine(x.id), mst = my ? (my.statut || "ok") : "";
    if (mst) b.appendChild(el("div", mst === "ok" ? "okm" : mst === "refuse" ? "err" : "mu", mst === "ok" ? "Vous êtes à bord ✓" : mst === "refuse" ? "Demande refusée par l'organisateur" : "Demande envoyée : l'organisateur va vous répondre"));
    var j = el("button", "btn sm" + (mst ? " g" : ""), mst === "ok" ? "Je ne viens plus" : mst === "demande" ? "Annuler ma demande" : mst === "refuse" ? "Demande refusée" : full ? "Complet" : "Je demande une place");
    j.disabled = mst === "refuse" || (!mst && full);
    j.onclick = function () {
      if (!requireProfile(null, "Pour demander une place à bord, créez votre compte gratuit : l'organisateur saura qui vous êtes.")) return;
      j.disabled = true;
      (mst ? sb.from("sortie_inscrits").delete().eq("sortie_id", x.id).eq("uid", uid) : sb.from("sortie_inscrits").insert({ sortie_id: x.id }))
        .then(function (r) { if (r.error) toast(full ? "Toutes les places sont prises." : "Action impossible. Réessayez."); else toast(mst ? "C'est noté." : "Demande envoyée ! L'organisateur est prévenu."); load("sortie_inscrits"); });
    };
    A.appendChild(j);
    if (real() && P[x.auteur]) { var wr = el("button", "btn g sm", "Écrire"); wr.onclick = function () { openThread(x.auteur, "Bonjour, à propos de la sortie « " + x.titre + " »… "); }; A.appendChild(wr); }
  } else {
    var rq = soReq(x.id);
    if (rq.length) {
      var R = el("div", "so-req"); R.appendChild(el("b", 0, rq.length + " demande" + (rq.length > 1 ? "s" : "") + " de place"));
      rq.forEach(function (i) {
        var r = el("div", "so-rq"); r.appendChild(badge(i.uid));
        var ok = el("button", "btn sm", "Accepter"), no = el("button", "btn g sm", "Refuser");
        ok.disabled = !!full; ok.onclick = function () { soDecide(x, i.uid, "ok", ok); }; no.onclick = function () { soDecide(x, i.uid, "refuse", no); };
        r.appendChild(ok); r.appendChild(no); R.appendChild(r);
      });
      b.appendChild(R);
    }
    if (ins.length) {
      var Rk = el("div", "so-req"); Rk.appendChild(el("b", 0, "À bord"));
      ins.forEach(function (u) { var r = el("div", "so-rq"); r.appendChild(badge(u)); var w2 = el("button", "btn g sm", "Écrire"); w2.onclick = function () { openThread(u); }; var rm = el("button", "btn g sm", "Retirer"); rm.onclick = function () { if (rm.dataset.ok !== "1") { rm.dataset.ok = "1"; rm.textContent = "Confirmer"; return; } sb.from("sortie_inscrits").delete().eq("sortie_id", x.id).eq("uid", u).then(function () { load("sortie_inscrits"); }); }; r.appendChild(w2); r.appendChild(rm); Rk.appendChild(r); });
      b.appendChild(Rk);
    }
    var del = el("button", "btn g sm", "Annuler la sortie");
    del.onclick = function () { if (del.dataset.ok !== "1") { del.dataset.ok = "1"; del.textContent = "Confirmer l'annulation"; return; } sb.from("sorties").delete().eq("id", x.id).then(function () { toast("Sortie annulée"); load("sorties"); }); };
    A.appendChild(del);
  }
  if (isAdmin && x.auteur !== uid) { var ad = el("button", "btn g sm", "Retirer (admin)"); ad.onclick = function () { if (confirm("Retirer cette sortie ?")) sb.from("sorties").delete().eq("id", x.id).then(function () { load("sorties"); }); }; A.appendChild(ad); }
  var sh = el("button", "btn g sm", "Partager"); sh.onclick = function () { shareIt("Places à bord sur le Léman : " + x.titre + ", " + dFr(x.jour) + (x.heure ? " à " + x.heure : "") + ", départ " + x.depart + ". Demande ta place sur Nauticonnect", "sorties", "Partager la sortie"); }; A.appendChild(sh);
  b.appendChild(A); c.appendChild(b); return c;
}
function renderSorties() {
  var L = $("soList"); L.textContent = ""; var up = soUp();
  if (!up.length) L.appendChild(el("p", "mu", "Aucune place à bord proposée pour l'instant. Vous avez de la place sur votre bateau ? Proposez-la : une balade, un apéro au large, une virée à Yvoire…"));
  up.forEach(function (x) { L.appendChild(soCard(x)); });
}
function renderHomeSorties() {
  var H = $("homeSo"); if (!H) return; H.textContent = "";
  document.querySelector(".hso").hidden = !SORTIES_ON; if (!SORTIES_ON) return;
  var up = sb ? soUp() : [];
  up.slice(0, 2).forEach(function (x) { H.appendChild(soCard(x, true)); });
  if (!up.length) H.appendChild(el("p", "mu", "Aucune place à bord proposée. De la place sur votre bateau ? Proposez-la !"));
  $("homeSoAll").textContent = up.length > 2 ? "Voir les " + up.length + " sorties" : "Voir tout";
}
function soMsg(t, ok) { $("soMsg").className = ok ? "okm" : "err"; $("soMsg").textContent = t || ""; }
(function () { var dl = $("soPorts"); if (dl) ZA().forEach(function (z) { var o = document.createElement("option"); o.value = z[0]; dl.appendChild(o); }); })();
$("soAdd").onclick = function () {
  soMsg(); if (!requireProfile($("soMsg"), "Pour proposer des places à bord, créez votre compte gratuit.")) return;
  var f = $("soForm"); f.hidden = false; if (!$("soJo").value) $("soJo").value = today(); $("soJo").min = today();
  if (!$("soDe").value && me().port) $("soDe").value = me().port; $("soTi").focus();
};
$("homeSoAdd").onclick = function () { location.hash = "sorties"; setTimeout(function () { $("soAdd").onclick(); }, 50); };
$("soCx").onclick = function () { $("soForm").hidden = true; soMsg(); };
$("soSv").onclick = function () {
  soMsg(); if (!requireProfile($("soMsg"))) return;
  var d = { titre: $("soTi").value.trim(), depart: $("soDe").value.trim(), dest: $("soDs").value.trim(), jour: $("soJo").value, heure: $("soHe").value, places: +$("soPl").value || null, descr: $("soTx").value.trim() }; var frEl = $("soFr"); if (frEl && frEl.value.trim()) d.frais = frEl.value.trim().slice(0, 60);
  if (d.titre.length < 3) { soMsg("Donnez un titre à la sortie (ex. Apéro au large de Saint-Gingolph)."); return; }
  if (d.depart.length < 2) { soMsg("Indiquez le port de départ."); return; }
  if (!d.jour || d.jour < today()) { soMsg("Choisissez une date à venir."); return; }
  $("soSv").disabled = true;
  sb.from("sorties").insert(d).then(function (r) {
    if (r.error) { soMsg("Publication impossible. Réessayez."); return; }
    $("soForm").hidden = true; ["soTi", "soDs", "soHe", "soPl", "soTx", "soFr"].forEach(function (k) { if ($(k)) $(k).value = ""; });
    toast("C'est publié ! Les membres sont prévenus."); load("sorties");
  }).then(function () { $("soSv").disabled = false; });
};

/* ================= ACCUEIL DES NOUVEAUX ================= */
function welcome(ret) {
  var p = me(); if (!p) return;
  popMark(); var md = modal("Bienvenue à bord, " + p.pseudo + " !"), bx = md.bx;
  bx.appendChild(el("p", "mu", L2("Pour bien démarrer sur Nauticonnect.", "Für einen guten Start auf Nauticonnect.")));
  if (!friendIds().length && !PARRB && isTwa()) bx.appendChild(el("p", "mu", "Un ami vous a invité ? Touchez encore une fois son lien : vous serez amis automatiquement."));
  function step(n, t, sub) { var c = el("div", "card wl-st"); var h = el("div", "wl-h"); h.appendChild(el("span", "wl-n", String(n))); h.appendChild(el("b", 0, t)); c.appendChild(h); if (sub) c.appendChild(el("div", "mu", sub)); bx.appendChild(c); return c; }
  var mine = Object.keys(P).filter(function (k) { return k !== uid; }), same = p.port ? mine.filter(function (k) { return P[k].port === p.port; }) : [];
  var L = (same.length ? same : mine).slice(0, 5);
  if (L.length) {
    var s2 = step(1, same.length ? "Leur bateau est aussi à " + p.port : "Quelques membres du lac", "Ajoutez-les en ami : vous saurez quand ils sont sur l'eau.");
    L.forEach(function (id) {
      var r = el("div", "wl-m"); r.appendChild(badge(id));
      var b = el("button", "btn g sm", rel(id) === "ami" ? "Ami" : rel(id) === "envoye" ? "Demande envoyée" : "Ajouter en ami");
      b.disabled = !!rel(id); b.onclick = function () { befriend(id); b.textContent = "Demande envoyée"; b.disabled = true; };
      r.appendChild(b); s2.appendChild(r);
    });
  }
  if (SORTIES_ON) {
  var s3 = step(L.length ? 2 : 1, "Retrouvez-vous sur l'eau", soUp().length ? soUp().length + " sortie" + (soUp().length > 1 ? "s" : "") + " avec des places à bord : demandez la vôtre, ou proposez de la place sur votre bateau." : "Proposez de la place sur votre bateau, ou dites bonjour sur le Ponton.");
  var r3 = el("div", "row"), a = el("button", "btn sm", "Places à bord"), b2 = el("button", "btn g sm", "Ouvrir le chat");
  a.onclick = function () { md.close(); location.hash = "sorties"; }; b2.onclick = function () { md.close(); location.hash = "ponton"; };
  r3.appendChild(a); r3.appendChild(b2); s3.appendChild(r3);
  } else {
    var s3b = step(L.length ? 2 : 1, "Dites bonjour sur le Ponton", "Le chat des plaisanciers du Léman : présentez-vous et votre bateau.");
    var c3 = el("button", "btn sm", "Ouvrir le chat"); c3.onclick = function () { md.close(); location.hash = "ponton"; }; s3b.appendChild(c3);
  }
  var gd = el("button", "linkb", "Découvrir toutes les fonctions (mode d'emploi)"); gd.onclick = function () { md.close(); location.hash = "aide"; }; bx.appendChild(gd);
  var go = el("button", "btn", "C'est parti"); go.style.marginTop = "6px"; go.onclick = function () { md.close(); location.hash = ret && ret !== "profil" ? ret : ""; }; bx.appendChild(go);
}

/* ================= BADGES ================= */
/* retirés de l'appli le 28 déc. 2026 (tout le monde avait « fondateur », presque personne les autres). Calculés à partir des actions : rien n'est perdu, remettre à true pour les revoir. */
var BADGES_ON = false;
var BG = {}, bgT = null;
function loadBadges() { if (!sb || !BADGES_ON) return; sb.rpc("badges").then(function (r) { if (r.error || !r.data) return; var o = {}; r.data.forEach(function (x) { o[x.uid] = x; }); BG = o; renderAll(); }); }
function badgesSoon() { clearTimeout(bgT); bgT = setTimeout(loadBadges, 3000); }
setInterval(function () { if (!document.hidden) loadBadges(); }, 10 * 60000);
/* [clé, nom, comment l'obtenir, obtenu ?, détail] */
function badgeList(id) {
  var b = BG[id] || { aides: 0, orga: 0, rejoint: 0, photos: 0, rang: 0 };
  return [
    ["fond", "Membre fondateur", "Faire partie des 100 premiers membres", b.rang > 0 && b.rang <= 100, b.rang ? "Membre n° " + b.rang : ""],
    ["aide", b.aides >= 5 ? "Sauveteur du lac" : "Entraide", "Proposer son aide à un bateau en panne", b.aides >= 1, b.aides ? "A répondu à " + b.aides + " appel" + (b.aides > 1 ? "s" : "") + " à l'aide" : ""],
  ].concat(SORTIES_ON ? [
    ["orga", "Capitaine de sorties", "Organiser une sortie", b.orga >= 1, b.orga ? b.orga + " sortie" + (b.orga > 1 ? "s" : "") + " organisée" + (b.orga > 1 ? "s" : "") : ""],
    ["equi", "Équipier fidèle", "Rejoindre 3 sorties", b.rejoint >= 3, b.rejoint ? b.rejoint + " sortie" + (b.rejoint > 1 ? "s" : "") + " rejointe" + (b.rejoint > 1 ? "s" : "") : ""]] : [], [
    ["repo", "Reporter du lac", "Partager 3 photos du lac", b.photos >= 3, b.photos ? b.photos + " photo" + (b.photos > 1 ? "s" : "") + " partagée" + (b.photos > 1 ? "s" : "") : ""]
  ]);
}
function badgeRow(id) {
  if (!BADGES_ON) return null;
  /* « Membre fondateur » reste dans le profil (Mes badges) mais n'est plus affiché dans les listes, pour ne pas créer de jaloux */
  var got = badgeList(id).filter(function (x) { return x[3] && x[0] !== "fond"; }); if (!got.length) return null;
  var w = el("div", "bdg-row"); got.forEach(function (x) { var s = el("span", "bdg bdg-" + x[0], x[1]); s.title = x[4]; w.appendChild(s); }); return w;
}
function renderMyBadges() {
  var B = $("myBadges"); if (!B) return; B.textContent = "";
  $("bdgBox").hidden = !BADGES_ON || !me(); if (!BADGES_ON || !me()) return;
  var L = badgeList(uid), n = L.filter(function (x) { return x[3]; }).length;
  $("bdgSum").textContent = n + " sur " + L.length;
  L.forEach(function (x) {
    var r = el("div", "bdg-it" + (x[3] ? " on" : "")); r.appendChild(el("span", "bdg bdg-" + x[0], x[1]));
    r.appendChild(el("span", "mu", x[3] ? x[4] || "Obtenu" : "Pour l'obtenir : " + x[2].charAt(0).toLowerCase() + x[2].slice(1)));
    B.appendChild(r);
  });
}

/* ================= COMPTEUR DE VISITES (anonyme) ================= */
(function () {
  if (!sb) return;
  var d = new Date().toISOString().slice(0, 10), src = "";
  try { src = (new URLSearchParams(location.search).get("src") || "").slice(0, 20); } catch (e) {}
  if (src) { ls("nc-src", src); try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {} }
  if (ls("nc-vis") === d) return;
  /* nouveau = ce téléphone n'a jamais été compté (avant : on regardait « nc-seen », que le chat pose dès le démarrage → tout le monde passait pour un « retour ») */
  var neuf = !ls("nc-vis"); ls("nc-vis", d);
  /* déc. 2026 : on note aussi si l'habitué arrive par l'appli Play (lancée depuis l'icône) ou par le navigateur */
  var twaNow = false; try { twaNow = /^android-app:\/\//.test(document.referrer); } catch (e) {}
  sb.rpc("visite", { src: neuf ? (src || (/^(facebook|instagram|tiktok|groupe|whatsapp)$/.test(ls("nc-src") || "") ? ls("nc-src") : "") || (ls("nc-twa") ? "play-store" : "direct")) : (twaNow ? "retour-play" : "retour"), nouveau: neuf }).then(function () {});
})();

/* ================= TABLEAU DE BORD ADMIN ================= */
/* statistiques : une seule carte, 2 onglets (tableau de bord / rubriques) */
var stTab = "dash";
function stShow(k) { stTab = k; $("stDash").hidden = k !== "dash"; $("stRb").hidden = k !== "rb"; Array.prototype.forEach.call($("stTabs").children, function (b) { b.classList.toggle("g", b.dataset.st !== k); }); if (k === "dash") loadDash(); else loadRb(); }
Array.prototype.forEach.call($("stTabs").children, function (b) { b.onclick = function () { stShow(b.dataset.st); }; });
$("stBox").addEventListener("toggle", function () { if (this.open) stShow(stTab); });
function loadDash() {
  var D = $("dash"); D.textContent = ""; D.appendChild(skel(4));
  sb.rpc("stats_admin").then(function (r) {
    D.textContent = "";
    if (r.error || !r.data) { D.appendChild(el("p", "err", "Statistiques indisponibles.")); return; }
    var s = r.data;
    function tiles(t, list) {
      D.appendChild(el("h3", "dh", t)); var g = el("div", "dgrid");
      list.forEach(function (x) { var c = el("div", "dt"); c.appendChild(el("b", 0, String(x[1]))); c.appendChild(el("span", 0, x[0])); g.appendChild(c); });
      D.appendChild(g);
    }
    tiles("Membres", [["inscrits", s.membres], ["nouveaux cette semaine", s.nouveaux7], ["nouveaux sur 30 jours", s.nouveaux30], ["actifs cette semaine", s.actifs7], ["avec profil", s.fiches], ["notifications activées", s.notifs]]);
    D.appendChild(el("h3", "dh", "Inscriptions par semaine"));
    var ch = el("div", "dchart"), W = s.semaines || [], mx = Math.max.apply(null, W.map(function (w) { return w.n; }).concat([1]));
    W.forEach(function (w) { var c = el("div", "dcol"); c.appendChild(el("small", 0, String(w.n))); var bar = el("i"); bar.style.height = Math.max(3, Math.round(w.n / mx * 90)) + "px"; c.appendChild(bar); c.appendChild(el("span", 0, w.s)); ch.appendChild(c); });
    D.appendChild(ch);
    tiles("Activité", [["messages salon (7 j)", s.salon7], ["messages privés (7 j)", s.prives7], ].concat(SORTIES_ON ? [["sorties à venir", s.sorties], ["inscrits aux sorties", s.inscrits]] : [], [["alertes panne (30 j)", s.alertes30]]));
    tiles("Visites", [["visites (7 j)", s.visites7], ["nouveaux visiteurs (7 j)", s.nouvvis7], ["depuis l'appli Play (7 j)", s.play7 || 0], ["appli Play aujourd'hui", s.playjour || 0]]);
    /* jeu « C'est quel port ? » : totaux anonymes sur 7 jours */
    var JX = el("div"); D.appendChild(JX);
    sb.rpc("jeu_stats").then(function (q) {
      if (q.error || !q.data) return; var j = q.data, g = el("div", "dgrid"); JX.appendChild(el("h3", "dh", "Jeu des vieux ports (7 j)"));
      [["ont vu la photo", j.vu], ["ont joué", j.joue], ["ont fini", j.fini], ["ont trouvé", j.trouve], ["ont partagé", j.partage], ["venus par un ami", j.arrive], ["passés sur l'appli", j.appli], ["inscrits ensuite", j.inscrit]].forEach(function (x) { var c = el("div", "dt"); c.appendChild(el("b", 0, String(x[1] || 0))); c.appendChild(el("span", 0, x[0])); g.appendChild(c); });
      JX.appendChild(g);
    });
    var SRC = { direct: "Accès direct", affiche: "Affiche QR", qr: "QR d'invitation", partage: "Contenu partagé", invitation: "Invitation d'un membre", jeu: "Jeu des vieux ports", "play-store": "Play Store", facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", groupe: "Groupe Facebook", whatsapp: "WhatsApp", autre: "Autre" };
    var src = {}, raw = s.sources || {};
    Object.keys(raw).forEach(function (k) { var c = SRC[k] ? k : "autre"; src[c] = (src[c] || 0) + (Number(raw[k]) || 0); });
    var ks = Object.keys(src).sort(function (a, b) { return a === "autre" ? 1 : b === "autre" ? -1 : src[b] - src[a]; });
    D.appendChild(el("h3", "dh", "D'où viennent les nouveaux visiteurs (30 j)"));
    if (!ks.length) D.appendChild(el("p", "mu", "Pas encore de données : le compteur démarre aujourd'hui."));
    ks.forEach(function (k) { var r2 = el("div", "dsrc"); r2.appendChild(el("span", 0, SRC[k] || k)); r2.appendChild(el("b", 0, String(src[k]))); D.appendChild(r2); });
    D.appendChild(el("p", "mu", "Les visites sont comptées une fois par jour et par téléphone, sans aucune donnée personnelle."));
  });
}

/* ================= RUBRIQUES LES PLUS UTILISÉES (admin) ================= */
var RBN = { "video:feux-tempete": "Vidéo · feux de tempête", "video:vaudaire": "Vidéo · vaudaire", "video:bise": "Vidéo · bise", "video:joran": "Vidéo · joran", "video:vent": "Vidéo · Vent", "video:bornan": "Vidéo · bornan", "video:rebat": "Vidéo · rebat", "video:priorite": "Vidéo · priorité", "video:zone-300m": "Vidéo · bande des 300 m", "video:noeud-taquet": "Vidéo · nœud de taquet", "video:remorquage": "Vidéo · remorquage", "video:paddle": "Vidéo · paddle", accueil: "Accueil", compte: "Connexion / inscription", profil: "Mon profil", panne: "SOS / signalement", "ponton:salon": "Chat · salon", "ponton:prive": "Chat · messages privés", "ponton:amis": "Chat · amis", "ponton:eau": "Chat · sur l'eau", avis: "Boîte à idées", ports: "Ports", meteo: "Météo", webcams: "Webcams", restos: "Escales gourmandes", epaves: "Épaves", vitesse: "Compteur de vitesse", noeuds: "Nœuds marins", boussole: "Boussole", carnet: "Mes sorties", aide: "Mode d'emploi", annonces: "À vendre / recherche", location: "Louer un bateau", evenements: "Événements", sorties: "Places à bord", prix: "Prix du lac", quiz: "Quiz du lac", regles: "Règles du lac", bulletin: "Bulletin météo vocal", entree: "Écran d'entrée", "entree:sans-compte": "Entrée · continuer sans compte" };

var RBV = { accueil: "ouvert l'accueil", compte: "ouvert la page connexion / inscription", profil: "ouvert leur profil", panne: "ouvert SOS / signalement", chat: "utilisé le chat", "ponton:salon": "lu le salon", "ponton:prive": "ouvert les messages privés", "ponton:amis": "regardé les amis et membres", "ponton:eau": "regardé qui est sur l'eau", avis: "ouvert la boîte à idées", ports: "consulté les ports", meteo: "regardé la météo", webcams: "regardé les webcams", restos: "consulté les escales gourmandes", epaves: "regardé les épaves", vitesse: "utilisé le compteur de vitesse", noeuds: "regardé les nœuds marins", boussole: "utilisé la boussole", carnet: "ouvert Mes sorties", aide: "lu le mode d'emploi", annonces: "regardé les annonces", location: "regardé la location entre membres", evenements: "regardé les événements", sorties: "regardé les places à bord", prix: "consulté les prix du lac", quiz: "utilisé le quiz du lac", regles: "lu les règles du lac" };
function vue(r) {
  if (!sb || !r || r === "admin" || realAdmin || ls("nc-adm")) return;
  var now = Date.now(); if (vueLast[r] && now - vueLast[r] < 30000) return; vueLast[r] = now;
  var a = ls("nc-dev"); if (!a) { a = Math.random().toString(36).slice(2) + now.toString(36); ls("nc-dev", a); }
  try { sb.rpc("vue", { r: r, a: a }).then(function () {}); } catch (e) {}
}
var rbJ = 1;
/* sauvegarde des données (admin) */
var bkFile = null;
function bkInfo() { var d = ls("nc-bk-last"); $("bkSum").textContent = d ? "Dernière sauvegarde téléchargée : " + new Date(+d).toLocaleDateString("fr-CH") : "Admin · copie de sécurité à garder chez vous"; }
bkInfo();
$("bkGo").onclick = function () {
  var b = this, m = $("bkMsg"); b.disabled = true; m.className = "mu"; m.textContent = "Préparation de la sauvegarde…";
  sb.rpc("admin_sauvegarde").then(function (r) {
    b.disabled = false;
    if (r.error || !r.data) { m.className = "err"; m.textContent = "Sauvegarde impossible. Réessayez."; return; }
    var txt = JSON.stringify(r.data), d = new Date(), nom = "nauticonnect-sauvegarde-" + d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0") + ".json";
    var blob = new Blob([txt], { type: "application/json" });
    try { bkFile = new File([blob], nom, { type: "application/json" }); } catch (e) { bkFile = null; }
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = nom; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
    ls("nc-bk-last", String(Date.now())); bkInfo();
    var n = (r.data.profils || []).length, k = Math.round(txt.length / 1024);
    m.className = "okm"; m.textContent = "Fichier « " + nom + " » téléchargé (" + k + " Ko, " + n + " profils). Il est dans vos Téléchargements.";
    $("bkShare").hidden = !(bkFile && navigator.canShare && navigator.canShare({ files: [bkFile] }));
  });
};
$("bkShare").onclick = function () { if (bkFile) navigator.share({ files: [bkFile], title: bkFile.name }).catch(function () {}); };
Array.prototype.forEach.call($("rbPer").querySelectorAll("button"), function (b) { b.onclick = function () { rbJ = +b.dataset.j; loadRb(); }; });
function loadRb() {
  Array.prototype.forEach.call($("rbPer").querySelectorAll("button"), function (b) { b.className = "btn sm" + (+b.dataset.j === rbJ ? "" : " g"); });
  var O = $("rbOut"); O.textContent = ""; O.appendChild(el("p", "mu", "Chargement…"));
  sb.rpc("stats_rubriques", rbJ === 2 ? { jours: 1, decal: 1 } : { jours: rbJ, decal: 0 }).then(function (r) {
    O.textContent = "";
    if (r.error || !r.data) { O.appendChild(el("p", "err", "Statistiques indisponibles.")); return; }
    var J = r.data.jours || [], R = r.data.rub || [];
    if (J.length > 1) {
      O.appendChild(el("h3", "dh", "Membres actifs par jour"));
      var ch = el("div", "dchart"), mx = Math.max.apply(null, J.map(function (d) { return d.m; }).concat([1])), many = J.length > 10;
      J.forEach(function (d, i) { var c = el("div", "dcol"); c.appendChild(el("small", 0, many && d.m === 0 ? "" : String(d.m))); var bar = el("i"); bar.style.height = Math.max(3, Math.round(d.m / mx * 90)) + "px"; c.appendChild(bar); c.appendChild(el("span", 0, many && i % 5 && i !== J.length - 1 ? "" : d.d)); ch.appendChild(c); });
      O.appendChild(ch);
    } else if (J.length) { O.appendChild(el("p", 0, "")).innerHTML = "<b>" + J[0].m + "</b> membre" + (J[0].m > 1 ? "s" : "") + " actif" + (J[0].m > 1 ? "s" : "") + (rbJ === 2 ? " hier" : " aujourd'hui"); }
    var per = rbJ === 1 ? "aujourd'hui" : rbJ === 2 ? "hier" : "ces " + rbJ + " derniers jours";
    O.appendChild(el("h3", "dh", "Ce qu'ils ont fait " + per));
    if (!R.length) { O.appendChild(el("p", "mu", "Pas encore de données sur cette période : le comptage a démarré le 28 novembre.")); return; }
    O.appendChild(el("p", 0, "")).innerHTML = "<b>" + (r.data.total || 0) + "</b> personne" + ((r.data.total || 0) > 1 ? "s ont" : " a") + " ouvert l'appli " + per + ".";
    var sub = R.filter(function (x) { return x.r.indexOf("ponton:") === 0; }), L = R.filter(function (x) { return x.r.indexOf("ponton:") !== 0; });
    if (sub.length && r.data.chat) L.push({ r: "chat", m: r.data.chat.m, n: r.data.chat.n, sub: sub });
    L.sort(function (x, y) { return y.m - x.m || y.n - x.n; });
    var mm = Math.max.apply(null, L.map(function (x) { return x.m; }).concat([1]));
    function phr(m, t) { return "<b>" + m + "</b> personne" + (m > 1 ? "s ont " : " a ") + t; }
    L.forEach(function (x) {
      var it = el("div", "rb-it"), l = el("div", "rb-l");
      var t = el("span"); t.innerHTML = phr(x.m, RBV[x.r] || "ouvert « " + (RBN[x.r] || x.r) + " »"); l.appendChild(t);
      l.appendChild(el("small", 0, x.n + " fois"));
      it.appendChild(l); var b = el("div", "rb-bar"), i = el("i"); i.style.width = Math.max(3, Math.round(x.m / mm * 100)) + "%"; b.appendChild(i); it.appendChild(b);
      if (x.sub) x.sub.forEach(function (y) { var d = el("div", "rb-sub"); d.innerHTML = "dont " + phr(y.m, RBV[y.r] || RBN[y.r]) + " <small>(" + y.n + " fois)</small>"; it.appendChild(d); });
      O.appendChild(it);
    });
    O.appendChild(el("p", "mu", "Compté par téléphone, sans savoir qui. Vos propres visites ne sont pas comptées."));
  });
}


/* ================= ESPACE LOUEUR : suivi des bateaux loués ================= */
/* Le loueur crée une location et montre un QR code ; le locataire l'ouvre, accepte, et son téléphone envoie sa position
   tant que l'appli est ouverte. Positions visibles par le loueur seulement, effacées 48 h après la fin. */
var LRST = { attente: "En attente du locataire", en_cours: "Partage actif", stoppee: "Partage arrêté par le locataire", terminee: "Terminée", annulee: "Annulée" };
function dtLocal(d) { var z = new Date(d.getTime() - d.getTimezoneOffset() * 6e4); return z.toISOString().slice(0, 16); }
function dtTxt(t) { var d = new Date(t); return d.toLocaleDateString("fr-CH", { weekday: "short", day: "numeric", month: "short" }) + " à " + d.toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" }); }
function lrCode() { var A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", s = ""; for (var i = 0; i < 6; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }
function lrUrl(c) { return "https://nauticonnect.ch/#suivi=" + c; }
/* carte détaillée (Leaflet + OpenStreetMap), chargée seulement quand on en a besoin */
function leafLoad(cb) {
  if (window.L && window.L.map) { cb(); return; }
  if (!document.getElementById("lfCss")) { var c = document.createElement("link"); c.id = "lfCss"; c.rel = "stylesheet"; c.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; document.head.appendChild(c); }
  var sc = document.getElementById("lfJs"); if (sc) { sc.addEventListener("load", cb); return; }
  sc = document.createElement("script"); sc.id = "lfJs"; sc.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"; sc.onload = cb; sc.onerror = function () { toast("Carte indisponible (pas de connexion ?)"); }; document.head.appendChild(sc);
}
function leafMap(id, keep) {
  var box = $(id); if (!box) return null;
  if (keep && keep._container === box) { keep.invalidateSize(); keep.eachLayer(function (ly) { if (!ly._url) keep.removeLayer(ly); }); return keep; }
  if (keep) { try { keep.remove(); } catch (e) {} }
  var m = L.map(box, { zoomControl: true, attributionControl: true }).setView((LAC_BOITE.ctr || [46.43, 6.55]), 10);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: "© OpenStreetMap" }).addTo(m);
  return m;
}
/* vraies cartes (déc. 2026) : le plan dessiné reste affiché tant que la carte n'est pas chargée, et sert de secours sans réseau */
var LEMAN_B = LAC_BOITE.LEMAN_B, LEMAN_MAX = LAC_BOITE.LEMAN_MAX, RM = {};
function realMap(svg, draw, click) {
  if (!svg || !svg.parentNode) return; var id = svg.id + "L", box = $(id);
  if (!box) { box = el("div", "rmap"); box.id = id; box.hidden = true; svg.parentNode.insertBefore(box, svg); }
  leafLoad(function () {
    var LF = window.L; if (!LF || !LF.map) return;
    box.hidden = false; svg.style.display = "none";
    var fresh = !RM[id] || RM[id]._container !== box, m = RM[id] = leafMap(id, RM[id]); if (!m) return;
    if (fresh) { /* la carte reste sur la région du Léman : on zoome librement mais on ne peut pas partir à perpète */
      m.setMinZoom(9); m.setMaxBounds(LEMAN_MAX); m.options.maxBoundsViscosity = 1;
      if (click) m.on("click", function (e) { click(e.latlng.lat, e.latlng.lng); });
      ["pointerdown", "wheel", "touchstart"].forEach(function (ev) { box.addEventListener(ev, function () { m._ncUser = 1; }, { passive: true }); }); /* tant qu'on n'a pas déplacé la carte, elle reste cadrée sur le lac */
      if (window.ResizeObserver) { var lastH = 0; new ResizeObserver(function () { var h = box.clientHeight; if (h && h !== lastH) { lastH = h; if (m._ncFitFn) m._ncFitFn(); } }).observe(box); }
    }
    var b = draw(m, LF);
    if (NATIF === "essai" && b && LF.latLngBounds(LEMAN_MAX) && !LF.latLngBounds(LEMAN_MAX).contains(b)) { m.setMinZoom(0); m.setMaxBounds(LF.latLngBounds(b).pad(3)); } /* appli d'essai : trajet de test loin du lac */
    var fit = function () { if (!box.clientWidth || !box.clientHeight) return false; m.invalidateSize(); if (b) m.fitBounds(b, { padding: [24, 24], maxZoom: 15, animate: false }); else if (!m._ncUser) m.fitBounds(LEMAN_B, { animate: false }); m._ncFit = 1; return true; };
    m._ncFitFn = fit;
    if (!fit()) setTimeout(fit, 300);
    /* la page peut encore bouger (images, polices) après l'affichage : on recalcule la taille pour éviter une moitié de carte grise */
    [250, 800, 1600].forEach(function (d) { setTimeout(function () { try { if (box.clientWidth) m.invalidateSize(); } catch (e) {} }, d); });
  });
}
function rmPin(m, LF, la, lo, cls, html, sz, onc, title) {
  var k = LF.marker([la, lo], { icon: LF.divIcon({ className: "rm-pin " + cls, html: html || "", iconSize: [sz, sz], iconAnchor: [sz / 2, sz / 2] }), title: title || "", keyboard: !!onc }).addTo(m);
  if (onc) k.on("click", function (e) { if (e.originalEvent) LF.DomEvent.stopPropagation(e.originalEvent); onc(); });
  return k;
}
/* poser le point d'un resto sur la carte : on touche la carte, on peut toucher ailleurs pour le déplacer */
function posPicker(parent, getLieu, init) {
  var st = { la: init && init[0] != null ? init[0] : null, lo: init && init[1] != null ? init[1] : null, m: null, k: null };
  var hint = el("div", "mu", st.la != null ? "Touchez la carte pour déplacer le point." : "Touchez la carte à l'endroit exact du restaurant.");
  var box = el("div", "rmap pospk"); parent.appendChild(hint); parent.appendChild(box);
  function put() { if (!st.m) return; if (st.k) st.k.setLatLng([st.la, st.lo]); else st.k = rmPin(st.m, window.L, st.la, st.lo, "rm-resto on", "", 22); }
  st.center = function () { if (!st.m || st.la != null) return; var p = placeOf(getLieu ? getLieu() : ""); if (p) st.m.setView([p[1], p[2]], 15); };
  leafLoad(function () {
    var LF = window.L; if (!LF || !LF.map || !box.isConnected) return;
    var m = st.m = LF.map(box, { zoomControl: true, attributionControl: true }).setView(st.la != null ? [st.la, st.lo] : (LAC_BOITE.ctr || [46.43, 6.55]), st.la != null ? 17 : 10);
    LF.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(m);
    m.setMinZoom(9); m.setMaxBounds(LEMAN_MAX); m.options.maxBoundsViscosity = 1;
    if (st.la != null) put(); else st.center();
    m.on("click", function (e) { st.la = +e.latlng.lat.toFixed(5); st.lo = +e.latlng.lng.toFixed(5); put(); hint.textContent = "Point posé. Touchez ailleurs pour le déplacer."; if (st.onset) st.onset(); });
    [250, 800].forEach(function (d) { setTimeout(function () { try { m.invalidateSize(); } catch (e) {} }, d); });
  });
  return st;
}
function lrPortOpts(sel, cur) { sel.textContent = ""; var o0 = el("option", 0, "— Aucun —"); o0.value = ""; sel.appendChild(o0); ZA().forEach(function (z) { var o = el("option", 0, z[0]); o.value = z[0]; sel.appendChild(o); }); sel.value = cur || ""; }
function lrSettings() {
  setTimeout(lrObDraw, 0);
  if (!LOUEUR) return;
  $("lrNom").value = LOUEUR.nom || ""; $("lrTel").value = LOUEUR.tel || ""; $("lrCons").value = LOUEUR.consignes || ""; lrPortOpts($("lrPort"), LOUEUR.port_nom); $("lrZone").value = LOUEUR.zone_km ? String(LOUEUR.zone_km) : "";
  lrFleetDraw();
  $("lrSetSum").textContent = [LOUEUR.nom, LOUEUR.port_nom, LOUEUR.zone_km ? "zone " + LOUEUR.zone_km + " km" : ""].filter(Boolean).join(" · ") || "Nom, téléphone, port de retour, zone autorisée";
}
$("lrSetSave").onclick = function () {
  var pn = $("lrPort").value, z = Z.filter(function (x) { return x[0] === pn; })[0], zk = +$("lrZone").value || null;
  var d = { consignes: $("lrCons").value.trim().slice(0, 1200), nom: $("lrNom").value.trim().slice(0, 40), tel: $("lrTel").value.trim().slice(0, 20), port_nom: pn, port_la: z ? z[1] : null, port_lo: z ? z[2] : null, zone_km: z ? zk : null };
  if (d.tel && !/^[+0-9 ().\/-]{7,20}$/.test(d.tel)) { toast("Numéro de téléphone invalide."); return; }
  sb.from("loueurs").update(d).eq("uid", LRUID).then(function (r) { if (r.error) { toast("Enregistrement impossible."); return; } Object.assign(LOUEUR, d); lrSettings(); $("lrSet").open = false;
    /* les locations en cours prennent aussi le nouveau port et la nouvelle zone */
    var en = LRL.filter(function (l) { return l.statut === "attente" || l.statut === "en_cours"; });
    Promise.all(en.map(function (l) { var u = lrLocPZ(l.bateau); u.hors_zone = false; return sb.from("suivi_loc").update(u).eq("id", l.id); })).then(function () { toast(en.length ? "Réglages enregistrés, aussi pour les locations en cours" : "Réglages enregistrés"); lrRefresh(); }); });
};
/* flotte du loueur : liste de ses bateaux, menu déroulant à la création */
/* chaque bateau : un nom (texte) ou { n: nom, z: zone en km (0 = pas de zone), p: port de retour } ; sans z ou p = réglages par défaut */
function lrFleetRaw() { return (LOUEUR && Array.isArray(LOUEUR.bateaux)) ? LOUEUR.bateaux : []; }
function lrFleet() { return lrFleetRaw().map(function (x) { return typeof x === "string" ? x : (x && x.n) || ""; }).filter(Boolean); }
function lrEntry(n) { return lrFleetRaw().filter(function (x) { return x && typeof x === "object" && x.n === n; })[0] || null; }
function lrZoneOf(n) { var e = lrEntry(n); return e && e.z != null ? e.z : undefined; }
function lrPortOf(n) { var e = lrEntry(n); return e && e.p ? e.p : undefined; }
/* port de retour effectif d'un bateau (le sien, sinon celui des réglages) */
function lrPortEff(n) {
  var pn = n && lrFleet().indexOf(n) >= 0 ? lrPortOf(n) : undefined;
  if (pn) { var z = Z.filter(function (x) { return x[0] === pn; })[0]; if (z) return { nom: pn, la: z[1], lo: z[2] }; }
  return { nom: LOUEUR.port_nom || "", la: LOUEUR.port_la, lo: LOUEUR.port_lo };
}
function lrZoneEff(n) { if (lrPortEff(n).la == null) return null; var z = n && lrFleet().indexOf(n) >= 0 ? lrZoneOf(n) : undefined; return z === undefined ? (LOUEUR.zone_km || null) : (z || null); }
/* champs port + zone d'une location pour ce bateau */
function lrLocPZ(n) { var p = lrPortEff(n); return { port_nom: p.nom, port_la: p.la, port_lo: p.lo, zone_km: lrZoneEff(n) }; }
var LR_ZONES = [1, 2, 3, 5, 8, 10, 15];
/* patch : { "nom": { z: …, p: … } } ; une valeur undefined remet le réglage par défaut */
/* patch : { "nom": { z, p, h, si, sv, rep, rn } } ; une valeur undefined retire le réglage */
function lrFleetSave(list, patch, cb) {
  var raw = list.map(function (n) {
    var e = Object.assign({}, lrEntry(n) || {}), pt = patch && patch[n]; e.n = n;
    if (pt) Object.keys(pt).forEach(function (k) { if (pt[k] === undefined) delete e[k]; else e[k] = pt[k]; });
    return Object.keys(e).length > 1 ? e : n;
  });
  sb.from("loueurs").update({ bateaux: raw }).eq("uid", LRUID).then(function (r) { if (r.error) { toast("Enregistrement impossible."); return; } LOUEUR.bateaux = raw; lrFleetDraw(); try { lrBatOpts(); lrRender(); } catch (e) {} /* tuiles, planning et bandeau suivent la flotte tout de suite */ if (cb) cb(); });
}
/* applique le port et la zone d'un bateau à sa location en cours */
function lrBoatApply(n) {
  var d = lrLocPZ(n); d.hors_zone = false;
  sb.from("suivi_loc").update(d).eq("loueur", LRUID).eq("bateau", n).in("statut", ["attente", "en_cours"]).then(function () { lrRefresh(); });
}
var LRFO = {};
function lrFleetDraw() {
  setTimeout(lrObDraw, 0);
  var F = $("lrFleet"); if (!F) return; F.textContent = ""; var list = lrFleet();
  var fs = $("lrFleetSum"); if (fs) fs.textContent = list.length ? list.length + (list.length > 1 ? " bateaux" : " bateau") + " · port, zone et entretien" : "Ajoutez vos bateaux";
  if (!list.length) F.appendChild(el("p", "mu", "Touchez « + Ajouter un bateau » : vos bateaux apparaîtront ensuite dans le planning et dans « Nouvelle location »."));
  list.forEach(function (n, i) {
    var mt = lrMaint(n), pz = lrPortOf(n), zz = lrZoneOf(n);
    var r = el("details", "lr-fl"); r.open = !!LRFO[n]; r.addEventListener("toggle", function () { LRFO[n] = r.open; });
    var sm = el("summary"), tx = el("span", "lr-bt"); tx.appendChild(el("b", 0, n));
    var anS = loIsPro() ? loAnnOf(n) : null; tx.appendChild(el("small", "lr-flsub " + mt.c, [pz || "Port par défaut", zz === undefined ? "zone par défaut" : zz ? "zone " + zz + " km" : "pas de zone", mt.txt].concat(anS && anS.actif ? ["en ligne"] : []).join(" · ")));
    var bi = lrBoatInfo(n); if (bi) tx.appendChild(el("small", "lr-flinf", bi));
    sm.appendChild(tx); r.appendChild(sm);
    var bd = el("div", "lr-flb"), g = el("div", "lr-flg");
    var lp = el("label", "l", "Port de retour"), ps = el("select", "f"); ps.setAttribute("aria-label", "Port de retour pour " + n);
    var opd = el("option", 0, "Port par défaut"); opd.value = ""; ps.appendChild(opd);
    ZA().forEach(function (z) { var o = el("option", 0, z[0]); o.value = z[0]; ps.appendChild(o); }); ps.value = pz || "";
    ps.onchange = function () { var pt = {}; pt[n] = { p: this.value || undefined }; lrFleetSave(list, pt, function () { lrBoatApply(n); toast("Port de " + n + " enregistré"); }); };
    var lz = el("label", "l", "Zone autorisée"), zs = el("select", "f"); zs.setAttribute("aria-label", "Zone autorisée pour " + n);
    var od = el("option", 0, "Zone par défaut"); od.value = "d"; zs.appendChild(od);
    var o0 = el("option", 0, "Pas de zone"); o0.value = "0"; zs.appendChild(o0);
    LR_ZONES.forEach(function (k) { var o = el("option", 0, "Zone " + k + " km"); o.value = String(k); zs.appendChild(o); });
    zs.value = zz === undefined ? "d" : String(zz);
    zs.onchange = function () { var pt = {}; pt[n] = { z: this.value === "d" ? undefined : +this.value }; lrFleetSave(list, pt, function () { lrBoatApply(n); toast("Zone de " + n + " enregistrée"); }); };
    var c1 = el("div"), c2 = el("div"); c1.appendChild(lp); c1.appendChild(ps); c2.appendChild(lz); c2.appendChild(zs); g.appendChild(c1); g.appendChild(c2); bd.appendChild(g);
    var ml = el("div", "lr-mt " + mt.c); ml.appendChild(el("span", 0, mt.txt)); bd.appendChild(ml);
    if (loIsPro()) {
      var an = loAnnOf(n), pb = el("div", "lr-pubrow"), sw = el("label", "chk lr-sw"), cb = el("input"); cb.type = "checkbox"; cb.checked = !!(an && an.actif && !an.signale);
      sw.appendChild(cb); sw.appendChild(document.createTextNode(" Visible dans « Louer un bateau »")); pb.appendChild(sw);
      cb.onchange = function () {
        if (!an) { cb.checked = false; loFleetOpen(n, true); toast("Complétez d'abord la fiche publique de " + n); return; }
        cb.disabled = true; sb.from("locations").update({ actif: cb.checked, bateau: n }).eq("id", an.id).then(function (q) { cb.disabled = false; if (q.error) { cb.checked = !cb.checked; toast("Action impossible."); return; } an.actif = cb.checked; toast(cb.checked ? n + " est visible dans Louer un bateau" : n + " n'est plus visible"); load("locations"); lrFleetDraw(); });
      };
      var fb = el("button", "btn g sm", an ? "Fiche publique" : "Créer la fiche publique"); fb.type = "button"; fb.onclick = function () { loFleetOpen(n); }; pb.appendChild(fb);
      if (an && an.signale) pb.appendChild(el("div", "err", "Annonce signalée par un membre : elle est masquée en attendant la vérification."));
      bd.appendChild(pb);
    }
    var ac = el("div", "lr-flac");
    var cb2 = el("button", "btn g sm", "Caractéristiques"); cb2.type = "button"; cb2.onclick = function () { lrBoatForm(n); }; ac.appendChild(cb2);
    var mb = el("button", "btn g sm", "Entretien"); mb.type = "button"; mb.onclick = function () { lrMaintEdit(n); }; ac.appendChild(mb);
    var x = el("button", "btn g sm lr-flx", "Retirer ce bateau"); x.type = "button"; x.onclick = function () { if (!x.dataset.ok) { x.dataset.ok = "1"; x.textContent = "Toucher encore pour retirer"; setTimeout(function () { if (x.isConnected) { delete x.dataset.ok; x.textContent = "Retirer ce bateau"; } }, 4000); return; } var l2 = list.slice(); l2.splice(i, 1); delete LRFO[n]; lrFleetSave(l2); }; ac.appendChild(x);
    bd.appendChild(ac); r.appendChild(bd); F.appendChild(r);
  });
  lrBatOpts();
}
function lrBatOpts() {
  var S = $("lrBatSel"); if (!S) return; var keep = LRPRE != null ? LRPRE : S.value, pre = LRPRE != null, list = lrFleet(), busy = {}; LRPRE = null;
  var nw = Date.now(); LRL.forEach(function (l) { if ((l.statut === "en_cours" || l.statut === "stoppee") || (l.statut === "attente" && ts(l.debut) <= nw + 36e5 && ts(l.fin) > nw)) busy[l.bateau] = 1; });
  S.textContent = "";
  list.forEach(function (n) { var o = el("option", 0, n + (lrMaint(n).rep ? " (en réparation)" : busy[n] ? " (en location)" : "")); o.value = n; S.appendChild(o); });
  var oa = el("option", 0, list.length ? "Autre…" : "Tapez le nom ci-dessous"); oa.value = ""; S.appendChild(oa);
  if (keep && Array.prototype.some.call(S.options, function (o) { return o.value === keep; })) S.value = keep;
  else { var free = list.filter(function (n) { return !busy[n] && !lrMaint(n).rep; })[0]; S.value = free != null ? free : (list[0] || ""); }
  $("lrBat").hidden = S.value !== ""; lrZoneInfo();
  if (pre) lrNewOpen();
}
function lrZoneInfo() {
  var I = $("lrZoneInfo"); if (!I || !LOUEUR) return; var n = $("lrBatSel").value || $("lrBat").value.trim();
  var p = lrPortEff(n), z = lrZoneEff(n);
  I.textContent = p.la == null ? "Pas de port de retour : choisissez-en un dans vos réglages pour activer la zone." : "Retour à " + p.nom + (z ? " · zone autorisée " + z + " km." : " · pas de zone.");
}
$("lrBatSel").onchange = function () { $("lrBat").hidden = this.value !== ""; if (!this.value) $("lrBat").focus(); lrZoneInfo(); };
$("lrBat").addEventListener("input", lrZoneInfo);
/* accessoires (wakeboard, ski, bouée…) : [{ n: nom, p: prix en CHF, 0 = inclus }] */
var ACC_DEF = ["Wakeboard", "Ski nautique", "Bouée tractée"];
function accList(a) { return Array.isArray(a) ? a.filter(function (x) { return x && x.n; }) : []; }
function accTxt(a) { return accList(a).map(function (x) { return x.n.toLowerCase() + (+x.p ? " (+" + chf(x.p) + ")" : " (inclus)"); }).join(", "); }
function accShort(a) { return accList(a).map(function (x) { return x.n.toLowerCase(); }).join(", "); }
function accPicker(list, sel) { /* cases à cocher ; renvoie { box, get } */
  var box = el("div", "acc-pk"), cbs = [];
  accList(list).forEach(function (x) { var l = el("label", "chk"), c = el("input"); c.type = "checkbox"; c.checked = accList(sel).some(function (y) { return y.n === x.n; }); l.appendChild(c); l.appendChild(document.createTextNode(" " + x.n + (+x.p ? " · +" + chf(x.p) : " · inclus"))); box.appendChild(l); cbs.push([c, x]); });
  return { box: box, get: function () { return cbs.filter(function (k) { return k[0].checked; }).map(function (k) { return { n: k[1].n, p: +k[1].p || 0 }; }); }, cbs: cbs };
}
/* ajouter / modifier un bateau de la flotte : type, nom, chevaux, permis, places */
var LR_BTYPES = ["Bateau à moteur", "Bateau sans permis", "Voilier", "Pneumatique / semi-rigide", "Wakeboard / ski", "Paddle / kayak", "Autre"];
function lrBoatInfo(n) { var e = lrEntry(n) || {}, a = []; if (e.t) a.push(e.t); if (e.cv) a.push(e.cv + " CV"); if (e.pl) a.push(e.pl + " places"); if (e.pe != null) a.push(e.pe ? "permis" : "sans permis"); if (accList(e.acc).length) a.push("+ " + accShort(e.acc)); return a.join(" · "); }
function lrBoatForm(n) {
  var e = n ? (lrEntry(n) || {}) : {}, md = modal(n ? "Caractéristiques · " + n : "Ajouter un bateau"), bx = md.bx;
  function fld(lab, inp) { var l = el("label", "l", lab); bx.appendChild(l); bx.appendChild(inp); return inp; }
  var ty = el("select", "f"); LR_BTYPES.forEach(function (t) { var o = el("option", 0, t); o.value = t; ty.appendChild(o); }); ty.value = e.t || LR_BTYPES[0]; fld("Type de bateau", ty);
  var nm = el("input", "f"); nm.maxLength = 40; nm.placeholder = "ex. Princess, Bateau 3, Quicksilver 1"; nm.value = n || ""; if (n) { nm.disabled = true; } fld("Nom", nm);
  var rw = el("div", "row"), c1 = el("div"), c2 = el("div");
  var cv = el("input", "f"); cv.type = "number"; cv.inputMode = "numeric"; cv.min = "0"; cv.max = "2000"; cv.placeholder = "ex. 115"; cv.value = e.cv || "";
  var pl = el("input", "f"); pl.type = "number"; pl.inputMode = "numeric"; pl.min = "1"; pl.max = "60"; pl.placeholder = "ex. 6"; pl.value = e.pl || "";
  c1.appendChild(el("label", "l", "Chevaux (CV)")); c1.appendChild(cv); c2.appendChild(el("label", "l", "Nombre de places")); c2.appendChild(pl); rw.appendChild(c1); rw.appendChild(c2); bx.appendChild(rw);
  bx.appendChild(el("label", "l", "Permis"));
  var pr = el("div", "lr-seg lr-pe"), pe = e.pe != null ? !!e.pe : true;
  [[true, "Avec permis"], [false, "Sans permis"]].forEach(function (v) { var b = el("button", "", v[1]); b.type = "button"; b.onclick = function () { pe = v[0]; Array.prototype.forEach.call(pr.children, function (x, i) { x.className = (i === 0) === pe ? "on" : ""; }); }; pr.appendChild(b); });
  Array.prototype.forEach.call(pr.children, function (x, i) { x.className = (i === 0) === pe ? "on" : ""; }); bx.appendChild(pr);
  ty.onchange = function () { if (ty.value === "Bateau sans permis" || ty.value === "Paddle / kayak") pr.children[1].click(); };
  bx.appendChild(el("label", "l", "Accessoires disponibles"));
  bx.appendChild(el("div", "mu", "Cochez ce que vous proposez avec ce bateau. Prix en CHF, vide = inclus."));
  var AW = el("div", "acc-ed"); bx.appendChild(AW); var AR = [];
  function accRow(name, on, price) { var r = el("div", "acc-row"), c = el("input"), lb = el("label", "chk"), pi = el("input", "f"); c.type = "checkbox"; c.checked = on; lb.appendChild(c); lb.appendChild(document.createTextNode(" " + name)); pi.type = "number"; pi.inputMode = "decimal"; pi.min = "0"; pi.placeholder = "inclus"; pi.value = +price ? price : ""; pi.setAttribute("aria-label", "Prix " + name); r.appendChild(lb); r.appendChild(pi); AW.appendChild(r); AR.push([name, c, pi]); }
  var ea = accList(e.acc), names = ACC_DEF.slice(); ea.forEach(function (x) { if (names.indexOf(x.n) < 0) names.push(x.n); });
  names.forEach(function (nn) { var f = ea.filter(function (x) { return x.n === nn; })[0]; accRow(nn, !!f, f ? f.p : ""); });
  var ar = el("div", "row acc-add"), ai = el("input", "f"), ab = el("button", "btn g sm", "Ajouter"); ai.maxLength = 30; ai.placeholder = "Autre accessoire (paddle, glacière…)"; ab.type = "button";
  ab.onclick = function () { var v2 = ai.value.trim().slice(0, 30); if (!v2 || AR.some(function (k) { return norm(k[0]) === norm(v2); })) return; accRow(v2, true, ""); ai.value = ""; };
  ar.appendChild(ai); ar.appendChild(ab); bx.appendChild(ar);
  var msg = el("div", "err"); bx.appendChild(msg);
  var ok = el("button", "btn", n ? "Enregistrer" : "Ajouter à ma flotte"); ok.type = "button"; ok.style.marginTop = "12px"; bx.appendChild(ok);
  ok.onclick = function () {
    var v = n || nm.value.trim().slice(0, 40), list = lrFleet().slice();
    if (!v) { msg.textContent = "Indiquez le nom du bateau."; return; }
    if (!n && list.some(function (x) { return norm(x) === norm(v); })) { msg.textContent = "Ce bateau est déjà dans votre flotte."; return; }
    if (!n && list.length >= 40) { msg.textContent = "40 bateaux au maximum."; return; }
    if (!n) list.push(v);
    var acc = AR.filter(function (k) { return k[1].checked; }).map(function (k) { return { n: k[0], p: Math.max(0, +k[2].value || 0) }; });
    var pt = {}; pt[v] = { t: ty.value, cv: +cv.value > 0 ? Math.round(+cv.value) : undefined, pl: +pl.value > 0 ? Math.round(+pl.value) : undefined, pe: pe, acc: acc.length ? acc : undefined };
    ok.disabled = true; lrFleetSave(list, pt, function () { md.close(); toast(n ? "Bateau mis à jour" : v + " est ajouté à votre flotte"); var an = typeof loAnnOf === "function" && loIsPro() ? loAnnOf(v) : null; if (an) sb.from("locations").update({ acc: acc.length ? acc : null }).eq("id", an.id).then(function () { load("locations"); }); });
  };
}
$("lrBoatNew").onclick = function () { lrBoatForm(null); };
/* Nouvelle location rapide : « Partir maintenant », durées en un geste, prix rempli d'office */
var LRPRIXM = false; /* le loueur a tapé le prix lui-même */
function lrQdSync() { var d = new Date($("lrDeb").value), f = new Date($("lrFin").value), mn = isNaN(d) || isNaN(f) ? 0 : Math.round((f - d) / 6e4); Array.prototype.forEach.call($("lrQd").querySelectorAll("[data-d]"), function (b) { b.classList.toggle("on", +b.dataset.d === mn); }); }
function lrPrixAuto() {
  if (LRPRIXM) return; var b = ($("lrBatSel").value || "").trim(), an = b && typeof loAnnOf === "function" ? loAnnOf(b) : null, d = new Date($("lrDeb").value), f = new Date($("lrFin").value);
  if (isNaN(d) || isNaN(f) || f <= d) return; var h = (f - d) / 36e5, base = 0;
  if (an) { var pd = +an.prix_demi || 0, pj = +an.prix_jour || 0;
    if (h >= 8 && pj) base = pj; else if (h >= 4 && pd) base = h > 4 && pj ? Math.min(pj, pd + (pj - pd) * (h - 4) / 4) : pd; else if (pd) base = pd / 4 * h; else if (pj) base = pj / 8 * h; }
  var ax = (LRACCP ? LRACCP.get() : []).reduce(function (t, k) { return t + (+k.p || 0); }, 0), tot = Math.round((base + ax) / 5) * 5;
  $("lrPrix").value = tot ? tot : "";
}
Array.prototype.forEach.call($("lrQd").querySelectorAll("button"), function (b) {
  b.onclick = function () {
    if (b.dataset.n) { var dn = new Date(); dn.setSeconds(0, 0); var old = new Date($("lrDeb").value), dur = !isNaN(old) && !isNaN(new Date($("lrFin").value)) ? new Date($("lrFin").value) - old : 2 * 36e5; $("lrDeb").value = dtLocal(dn); $("lrFin").value = dtLocal(new Date(dn.getTime() + dur)); }
    else { var d = new Date($("lrDeb").value); if (isNaN(d)) { d = new Date(); d.setSeconds(0, 0); $("lrDeb").value = dtLocal(d); } $("lrFin").value = dtLocal(new Date(d.getTime() + (+b.dataset.d) * 6e4)); }
    lrQdSync(); lrPrixAuto(); lrConfCheck(); lrAvailDraw();
  };
});
$("lrPrix").addEventListener("input", function () { LRPRIXM = this.value !== ""; });
["lrDeb", "lrFin"].forEach(function (k) { $(k).addEventListener("change", function () { lrQdSync(); lrPrixAuto(); }); });
$("lrBatSel").addEventListener("change", lrPrixAuto);
/* clients qui reviennent : suggestions de noms (et téléphone) d'après les anciennes locations */
function lrCliList() {
  var D = $("lrCliL"); if (!D) return; D.textContent = ""; var seen = {};
  LRL.slice().sort(function (a, b) { return ts(b.debut) - ts(a.debut); }).forEach(function (l) { var n = (l.locataire_nom || "").trim(); if (!n || seen[n.toLowerCase()]) return; seen[n.toLowerCase()] = l; var o = el("option"); o.value = n; if (l.client_tel) o.label = n + " · " + l.client_tel; D.appendChild(o); });
  return seen;
}
$("lrCli").addEventListener("change", function () {
  var n = this.value.trim().toLowerCase(), l = LRL.filter(function (x) { return (x.locataire_nom || "").trim().toLowerCase() === n && x.client_tel; }).sort(function (a, b) { return ts(b.debut) - ts(a.debut); })[0];
  if (l && !$("lrCliT").value) { $("lrCliT").value = l.client_tel; toast("Client déjà venu : téléphone repris"); }
});
/* premiers pas d'un nouveau loueur : liste à cocher, disparaît quand tout est fait */
if ($("lrObShow")) $("lrObShow").onclick = function () { ls("nc-lr-ob", "f"); lrObDraw(); lrTab(""); setTimeout(function () { var b = $("lrOb"); if (b) try { b.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {} }, 80); };
function lrObDraw() {
  var B = $("lrOb"); if (!B) return; B.textContent = "";
  if (!LOUEUR || LOUEUR.membre || ls("nc-lr-ob") === "x") { B.hidden = true; return; }
  var S = [["Mon nom et mon téléphone", !!(LOUEUR.nom && LOUEUR.tel), "set"], ["Mon port de retour et ma zone", LOUEUR.port_la != null, "set"], ["Ajouter mes bateaux", lrFleet().length > 0, "flotte"], ["Ma première location", LRL.length > 0, "new"]];
  var done = S.filter(function (x) { return x[1]; }).length;
  if (done === S.length && ls("nc-lr-ob") !== "f") { B.hidden = true; return; } /* « f » : réaffichée à la demande, même terminée */
  B.hidden = false;
  var h = el("div", "lr-obh"); h.appendChild(el("b", 0, "Bien démarrer · " + done + "/" + S.length)); var x = el("button", "linkb", "Masquer"); x.type = "button"; x.onclick = function () { ls("nc-lr-ob", "x"); B.hidden = true; }; h.appendChild(x); B.appendChild(h);
  S.forEach(function (st, i) {
    var r = el("button", "lr-obr" + (st[1] ? " ok" : "")); r.type = "button";
    r.appendChild(el("span", "lr-obn", st[1] ? "✓" : String(i + 1))); r.appendChild(el("span", 0, st[0])); if (!st[1]) r.appendChild(el("span", "lr-obg", "›"));
    r.onclick = function () { if (st[2] === "new") { lrNewOpen(); return; } lrTab(st[2]); var w = $("lrTabs"); setTimeout(function () { try { window.scrollTo({ top: w.getBoundingClientRect().bottom + window.pageYOffset - 60, behavior: "smooth" }); } catch (e) {} }, 60); };
    B.appendChild(r);
  });
}
var LRACCP = null;
function lrAccDraw() { var W = $("lrAccBox"); if (!W) return; W.textContent = ""; LRACCP = null; var n = $("lrBatSel").value, A = accList((lrEntry(n) || {}).acc); if (!A.length) { lrPrixAuto(); return; } W.appendChild(el("label", "l", "Accessoires")); LRACCP = accPicker(A, []); LRACCP.cbs.forEach(function (k) { k[0].addEventListener("change", lrPrixAuto); }); W.appendChild(LRACCP.box); lrPrixAuto(); }
/* « Nouvelle location » : disponibilités du jour et contrôle des chevauchements */
function lrBusy(n, a, b, skip) { return LRL.filter(function (l) { return l.bateau === n && l.id !== skip && l.statut !== "annulee" && l.statut !== "terminee" && ts(l.debut) < b && ts(l.fin) > a; })[0] || null; }
function lrConfCheck() {
  var m = $("lrConf"); if (!m) return; var n = ($("lrBatSel").value || $("lrBat").value).trim(), a = new Date($("lrDeb").value).getTime(), b = new Date($("lrFin").value).getTime();
  var c = n && a && b && b > a ? lrBusy(n, a, b) : null;
  m.textContent = c ? "Attention : " + n + " est déjà loué de " + hhmm(c.debut) + " à " + hhmm(c.fin) + (c.locataire_nom ? " (" + c.locataire_nom + ")" : "") + "." : "";
}
function lrAvailDraw() {
  var W = $("lrAvail"); if (!W || !LOUEUR) return; W.textContent = "";
  var dv = $("lrDeb").value ? new Date($("lrDeb").value) : new Date(), d0 = lrDay0(dv.getTime()).getTime(), H0 = 8, H1 = 21, a = d0 + H0 * 36e5, z = d0 + H1 * 36e5, span = z - a, now = Date.now();
  var boats = lrFleet(); if (!boats.length) return;
  var hd = el("div", "lr-avh"); hd.appendChild(el("b", 0, "Disponibilités · " + dv.toLocaleDateString("fr-CH", { weekday: "long", day: "numeric", month: "long" }))); hd.appendChild(el("span", "mu", "touchez un créneau libre")); W.appendChild(hd);
  var sc = el("div", "lr-avs"); for (var h = H0; h <= H1; h += 2) { var t = el("span", 0, h + "h"); t.style.left = ((h - H0) / (H1 - H0) * 100) + "%"; sc.appendChild(t); }
  var hr = el("div", "lr-avr"); hr.appendChild(el("span", "lr-avn", "")); hr.appendChild(sc); W.appendChild(hr);
  var pct = function (t2) { return ((Math.min(z, Math.max(a, t2)) - a) / span * 100); };
  boats.forEach(function (n) {
    var m = lrMaint(n), row = el("div", "lr-avr"), tr = el("div", "lr-avt" + (m.rep ? " rep" : ""));
    row.appendChild(el("span", "lr-avn", n));
    var L = LRL.filter(function (l) { return l.bateau === n && l.statut !== "annulee" && ts(l.debut) < z && ts(l.fin) > a; }).sort(function (x, y) { return ts(x.debut) - ts(y.debut); });
    L.forEach(function (l) { var st = lrPlState(l), k = el("i", "lr-avb st-" + st[0]); k.style.left = pct(ts(l.debut)) + "%"; k.style.width = Math.max(1.5, pct(ts(l.fin)) - pct(ts(l.debut))) + "%"; k.title = hhmm(l.debut) + "–" + hhmm(l.fin) + (l.locataire_nom ? " · " + l.locataire_nom : ""); tr.appendChild(k); });
    if (m.rep) tr.appendChild(el("span", "lr-avrep", "En réparation"));
    else {
      var from = lrDay0(now).getTime() === d0 ? Math.max(a, Math.ceil(now / 9e5) * 9e5) : a, gaps = [];
      L.forEach(function (l) { if (ts(l.debut) - from >= 18e5) gaps.push([from, ts(l.debut)]); from = Math.max(from, ts(l.fin)); }); if (z - from >= 18e5) gaps.push([from, z]);
      gaps.forEach(function (g) { var fb = el("button", "lr-avf"); fb.type = "button"; fb.style.left = pct(g[0]) + "%"; fb.style.width = (pct(g[1]) - pct(g[0])) + "%"; fb.setAttribute("aria-label", n + " libre de " + hhmm(new Date(g[0]).toISOString()) + " à " + hhmm(new Date(g[1]).toISOString()));
        fb.onclick = function () { var S = $("lrBatSel"); S.value = n; $("lrBat").hidden = true; lrZoneInfo(); $("lrDeb").value = dtLocal(new Date(g[0])); $("lrFin").value = dtLocal(new Date(Math.min(g[1], g[0] + 2 * 36e5))); lrConfCheck(); lrAvailDraw(); lrAccDraw(); lrQdSync(); };
        tr.appendChild(fb); });
    }
    var sel = ($("lrBatSel").value || "") === n; if (sel) row.classList.add("on");
    row.appendChild(tr); W.appendChild(row);
  });
}
["lrDeb", "lrFin"].forEach(function (k) { $(k).addEventListener("change", function () { lrConfCheck(); if (k === "lrDeb") lrAvailDraw(); }); });
$("lrBatSel").addEventListener("change", function () { lrConfCheck(); lrAvailDraw(); lrAccDraw(); });
$("lrBat").addEventListener("input", lrConfCheck);
function lrLoad() {
  if (!sb || !uid) return;
  sb.rpc("lr_owner").then(function (o) { LRUID = o.data || uid;
    sb.from("loueurs").select("*").eq("uid", LRUID).maybeSingle().then(function (r) { LOUEUR = r.data || null; if (!LOUEUR) LRUID = uid; lrTitles(); if (cur() === "loueur") lrEnter(); else lrResaCount(); if (cur() === "location") renderLoc(); });
  });
}
/* un membre (location entre membres) voit « Suivi de mes locations » ; un loueur pro « Espace loueur » */
function lrTitles() {
  var b = $("lrLink"), m = LOUEUR && LOUEUR.membre, t = m ? "Suivi de mes locations" : "Espace loueur";
  if (b) { b.hidden = !LOUEUR; b.textContent = t; } var jl = $("lrJoinLink"); if (jl) jl.hidden = true; /* retiré le 28 déc. 2026 : ancien Espace loueur caché */ var h = $("lrH1"); if (h) h.textContent = t;
  var pv = $("lrPub"); if (pv) pv.hidden = true; lrTilesSync();
}
function lrTeamBanner() { var b = $("lrTeamBan"); if (b) { b.hidden = !lrIsTeam(); b.textContent = lrIsTeam() ? "Vous gérez la flotte de " + (LOUEUR.nom || "votre loueur") + "." : ""; } var tb = $("lrTeam"); if (tb) tb.hidden = !LOUEUR; lrTilesSync(); }
function lrEnter() {
  lrTitles(); if (!LOUEUR) lrJoinUI(); else { lrTeamBanner(); lrTeamDraw(); }
  clearInterval(lrTimer);
  var no = $("lrNo"), yes = $("lrYes"); no.hidden = !!LOUEUR; yes.hidden = !LOUEUR; if (!LOUEUR) return; lrSettings();
  if (!$("lrDeb").value) { var d = new Date(); d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0); $("lrDeb").value = dtLocal(d); $("lrFin").value = dtLocal(new Date(d.getTime() + 3 * 36e5)); }
  lrRefresh(); lrTimer = setInterval(function () { if (cur() === "loueur" && !document.hidden) lrRefresh(); }, 30000);
  /* temps réel : confirmation du locataire, sortie de zone… affichées tout de suite */
  if (!lrChan && sb && LRUID) lrChan = sb.channel("lr-" + LRUID).on("postgres_changes", { event: "*", schema: "public", table: "suivi_loc", filter: "loueur=eq." + LRUID }, function () {
    clearTimeout(lrDeb); lrDeb = setTimeout(function () { if (cur() === "loueur") lrRefresh(); }, 600);
  }).on("postgres_changes", { event: "*", schema: "public", table: "reservations", filter: "loueur=eq." + LRUID }, function () {
    clearTimeout(lrDeb); lrDeb = setTimeout(function () { if (cur() === "loueur") lrRefresh(); else lrResaCount(); }, 600);
  }).subscribe();
}
var lrChan = null, lrDeb = null;
/* retour sur l'appli : mise à jour immédiate */
document.addEventListener("visibilitychange", function () { if (!document.hidden && cur() === "loueur" && LOUEUR) lrRefresh(); });
function lrRefresh() {
  sb.from("suivi_loc").select("*").eq("loueur", LRUID).order("debut", { ascending: false }).limit(200).then(function (r) {
    LRL = r.data || []; lrBatOpts(); var act = LRL.filter(function (l) { return l.statut === "en_cours" || l.statut === "stoppee"; }).map(function (l) { return l.id; });
    var pend = 4, done = function () { if (--pend === 0) lrRender(); };
    sb.from("reservations").select("*").eq("loueur", LRUID).eq("statut", "demande").order("debut").limit(50).then(function (q) { LRRESA = q.data || []; done(); });
    lrAvisLoad(done);
    lrEdlLoad(LRL.slice(0, 120).map(function (l) { return l.id; }), done);
    if (!act.length) { LRP = {}; done(); return; }
    sb.from("suivi_pos").select("loc,t,la,lo,acc,bat").in("loc", act).gte("t", new Date(Date.now() - 12 * 36e5).toISOString()).order("t").limit(3000).then(function (q) {
      LRP = {}; (q.data || []).forEach(function (p) { (LRP[p.loc] = LRP[p.loc] || []).push(p); }); done();
    });
  });
}
/* modifier les horaires d'une location (client en avance, prolongation…) */
function lrHoraire(l) {
  var md = modal("Horaires · " + l.bateau), bx = md.bx, dur = ts(l.fin) - ts(l.debut), live = l.statut !== "attente";
  bx.appendChild(el("div", "mu", "Actuellement : " + dtTxt(l.debut) + " → " + hhmm(l.fin)));
  var dl = el("label", "l", "Départ"), di = el("input", "f"); di.type = "datetime-local"; di.value = dtLocal(new Date(ts(l.debut))); di.disabled = live; bx.appendChild(dl); bx.appendChild(di);
  if (live) bx.appendChild(el("div", "mu", "La location a commencé : seul le retour peut être changé."));
  var kp = el("label", "chk"), kc = el("input"); kc.type = "checkbox"; kc.checked = true; kp.appendChild(kc); kp.appendChild(document.createTextNode(" Garder la même durée")); if (!live) bx.appendChild(kp);
  var nw = el("button", "btn sm", "Départ maintenant"); nw.type = "button"; if (!live) bx.appendChild(nw);
  var fl = el("label", "l", "Retour prévu"), fi = el("input", "f"); fi.type = "datetime-local"; fi.value = dtLocal(new Date(ts(l.fin))); bx.appendChild(fl); bx.appendChild(fi);
  var q = el("div", "row"); q.style.cssText = "flex-wrap:wrap;gap:6px;margin-top:8px";
  [[30, "+30 min"], [60, "+1 h"], [120, "+2 h"]].forEach(function (x) { var b = el("button", "btn g sm", "Retour " + x[1]); b.type = "button"; b.onclick = function () { var f = new Date(fi.value); fi.value = dtLocal(new Date(f.getTime() + x[0] * 6e4)); }; q.appendChild(b); });
  bx.appendChild(q);
  di.onchange = function () { if (kc.checked) { var d = new Date(di.value); if (!isNaN(d)) fi.value = dtLocal(new Date(d.getTime() + dur)); } };
  nw.onclick = function () { var d = new Date(); d.setSeconds(0, 0); di.value = dtLocal(d); di.onchange(); };
  var msg = el("div", "err"); bx.appendChild(msg);
  var sv = el("button", "btn", "Enregistrer"); sv.type = "button"; sv.style.marginTop = "10px"; bx.appendChild(sv);
  sv.onclick = function () {
    var d = live ? new Date(ts(l.debut)) : new Date(di.value), f = new Date(fi.value); msg.textContent = "";
    if (isNaN(d) || isNaN(f) || f <= d) { msg.textContent = "Le retour doit être après le départ."; return; }
    sv.disabled = true;
    sb.rpc("suivi_horaire", { l: l.id, d: d.toISOString(), f: f.toISOString() }).then(function (r) {
      sv.disabled = false;
      if (r.error) { var e = r.error.message || ""; msg.textContent = /conflit/.test(e) ? "Ce bateau est déjà loué sur ce créneau (" + e.replace(/^.*conflit\s*/, "") + "). Choisissez d'autres heures." : /longue/.test(e) ? "14 jours au maximum." : /finie/.test(e) ? "Cette location est terminée." : "Modification impossible, réessayez."; return; }
      md.close(); toast("Horaires modifiés" + (l.locataire || live ? " · le locataire est prévenu" : "")); lrRefresh();
    });
  };
}
/* « Faire partir » : constat de départ (ou passer) puis QR ou départ sans suivi */
function lrPartir(l) {
  function lancer() {
    var md = modal("Départ · " + (l.locataire_nom ? l.locataire_nom + " · " : "") + l.bateau), bx = md.bx;
    bx.appendChild(el("p", "mu", "Comment le client part-il ?"));
    var a = el("button", "btn lr-big", "Le client scanne le QR code"); a.type = "button"; a.onclick = function () { md.close(); lrQr(l); }; bx.appendChild(a);
    bx.appendChild(el("div", "mu lr-bigs", "Le suivi GPS démarre dès qu'il accepte sur son téléphone."));
    var b = el("button", "btn g lr-big", "Départ sans suivi"); b.type = "button"; b.onclick = function () { md.close(); lrSansSuivi(l); }; bx.appendChild(b);
    bx.appendChild(el("div", "mu lr-bigs", "Le client n'a pas de téléphone : seul le retard est surveillé."));
  }
  if ((LREDL[l.id] || {}).depart) return lancer();
  var md = modal("Faire partir · " + l.bateau), bx = md.bx;
  bx.appendChild(el("p", 0, "Commencez par le constat de départ : photos, carburant et signature du client."));
  var c = el("button", "btn lr-big", "Faire le constat de départ"); c.type = "button"; c.onclick = function () { md.close(); lrEdl(l, "depart", lancer); }; bx.appendChild(c);
  var sk = el("button", "linkb", "Passer le constat"); sk.type = "button"; sk.onclick = function () { md.close(); lancer(); }; bx.appendChild(sk);
}
/* « Faire rentrer » : constat de retour (ou passer), clôture, puis paiement */
function lrRentrer(l) {
  function clore() {
    sb.from("suivi_loc").update({ statut: "terminee" }).eq("id", l.id).then(function (r) {
      if (r.error) { toast("Action impossible, réessayez."); return; }
      lrRefresh();
      if (l.paye) { toast("Location terminée · déjà payée"); return; }
      var md = modal("Location terminée · " + l.bateau), bx = md.bx;
      bx.appendChild(el("p", 0, (l.locataire_nom || "Le client") + " a-t-il payé" + (l.prix != null ? " " + chf(l.prix) : "") + " ?"));
      var y = el("button", "btn lr-big", "Oui, payé"); y.type = "button";
      y.onclick = function () { y.disabled = true; sb.from("suivi_loc").update({ paye: true, paye_t: new Date().toISOString() }).eq("id", l.id).then(function () { md.close(); toast("Payé · bonne journée !"); lrRefresh(); }); };
      var n = el("button", "btn g lr-big", "Pas encore"); n.type = "button"; n.onclick = function () { md.close(); toast("Noté « non payé » : à encaisser"); };
      bx.appendChild(y); bx.appendChild(n);
    });
  }
  if ((LREDL[l.id] || {}).retour) return clore();
  var md = modal("Faire rentrer · " + l.bateau), bx = md.bx;
  bx.appendChild(el("p", 0, "Constat de retour : photos, carburant et signature du client."));
  var c = el("button", "btn lr-big", "Faire le constat de retour"); c.type = "button"; c.onclick = function () { md.close(); lrEdl(l, "retour", clore); }; bx.appendChild(c);
  var sk = el("button", "linkb", "Passer le constat et terminer"); sk.type = "button"; sk.onclick = function () { md.close(); clore(); }; bx.appendChild(sk);
}
/* le locataire n'a pas de téléphone : départ enregistré sans suivi GPS (retard toujours surveillé) */
function lrSansSuivi(l) {
  var md = modal("Départ sans suivi · " + l.bateau), bx = md.bx;
  bx.appendChild(el("p", 0, "Le client part sans partager sa position, par exemple s'il n'a pas de téléphone."));
  var ul = el("ul", "lr-ssl"); ["Toujours actifs : compte à rebours, alerte de retard, planning et statistiques.", "Pas disponibles : position sur la carte, alerte hors zone, SOS du client."].forEach(function (t) { ul.appendChild(el("li", 0, t)); }); bx.appendChild(ul);
  var nm = el("input", "f"); nm.maxLength = 40; nm.placeholder = "Nom du client"; nm.value = l.locataire_nom || ""; bx.appendChild(el("label", "l", "Nom du client")); bx.appendChild(nm);
  var go = el("button", "btn", "Confirmer le départ"); go.type = "button"; go.style.marginTop = "12px"; bx.appendChild(go);
  go.onclick = function () {
    go.disabled = true; var al = Object.assign({}, l.alerte || {}); al.silence = "sans_suivi";
    var d = { statut: "en_cours", sans_suivi: true, accepte: new Date().toISOString(), locataire_nom: nm.value.trim().slice(0, 40) || null, alerte: al };
    sb.from("suivi_loc").update(d).eq("id", l.id).then(function (q) { go.disabled = false; if (q.error) { toast("Action impossible, réessayez."); return; } md.close(); toast(l.bateau + " est parti · sans suivi GPS"); lrRefresh(); });
  };
}
function lrQr(l) {
  var md = modal("QR code · " + l.bateau), bx = md.bx;
  bx.appendChild(el("p", "mu", l.statut === "attente" ? "Le locataire scanne ce code avec l'appareil photo de son téléphone, puis accepte le partage de sa position." : "Location en cours. Si le locataire change de téléphone ou a fermé l'appli, il scanne à nouveau ce code puis touche « C'est moi : reprendre le suivi ici »."));
  var q = el("img", "qrimg"); q.alt = "QR code de suivi"; q.src = "https://api.qrserver.com/v1/create-qr-code/?size=480x480&margin=8&data=" + encodeURIComponent(lrUrl(l.code)); q.style.cssText = "display:block;width:240px;max-width:100%;margin:10px auto"; bx.appendChild(q);
  var c = el("div", "lr-code", l.code); bx.appendChild(c);
  bx.appendChild(el("p", "mu", "Sans appareil photo : ouvrir nauticonnect.ch, menu, « Suivi de location », et taper ce code."));
  var sh = el("button", "btn g", "Envoyer le lien au locataire"); sh.type = "button"; sh.onclick = function () { var t = "Location " + l.bateau + " : ouvrez ce lien pour activer le suivi de sécurité pendant votre sortie : " + lrUrl(l.code); if (navigator.share) navigator.share({ text: t }).catch(function () {}); else { try { navigator.clipboard.writeText(t); toast("Lien copié"); } catch (e) {} } }; bx.appendChild(sh);
}
/* rappel au port : le loueur demande au locataire de rentrer */
var LRRAP = null, LR_MOTIFS = [["meteo", "Météo, vent qui se lève"], ["zone", "Hors de la zone"], ["heure", "Heure de retour dépassée"], ["", "Retour immédiat"]];
function lrRapUI(c, l) {
  var b = el("button", "btn lr-rap", LRRAP === l.id ? "Choisir le motif du rappel" : l.rappel_t && !l.rappel_vu ? "Renvoyer le rappel" : "Faire revenir le bateau"); b.type = "button";
  b.onclick = function () { LRRAP = LRRAP === l.id ? null : l.id; lrRender(); }; c.appendChild(b);
  if (LRRAP !== l.id) return;
  var g = el("div", "lr-rapg");
  LR_MOTIFS.forEach(function (m) { var x = el("button", "btn g", m[1]); x.type = "button"; x.onclick = function () {
    x.disabled = true;
    sb.rpc("suivi_rappeler", { l: l.id, motif: m[0] }).then(function (r) { x.disabled = false; if (r.error) { toast("Rappel impossible, réessayez."); return; }
      LRRAP = null; toast("Rappel envoyé à " + (l.locataire_nom || "votre locataire")); lrRefresh(); });
  }; g.appendChild(x); });
  g.appendChild(el("div", "mu", "Le locataire reçoit une alerte sonore en plein écran, si l'appli est ouverte sur son téléphone. Sinon, il la verra dès qu'il la rouvrira."));
  c.appendChild(g);
}
/* décompte loueur : temps restant avant le retour prévu */
function lrLeft(fin) {
  var r = ts(fin) - Date.now(), late = r < 0, m = Math.floor(Math.abs(r) / 6e4), h = Math.floor(m / 60), sec = Math.floor(Math.abs(r) / 1000) % 60;
  var t = h ? h + " h " + String(m % 60).padStart(2, "0") + " min" : (m % 60) + " min " + String(sec).padStart(2, "0") + " s";
  return { t: late ? "En retard de " + t : t + " restantes", c: late ? "no" : r < 15 * 6e4 ? "mid" : "ok", late: late };
}
function lrTick() {
  Array.prototype.forEach.call(document.querySelectorAll("#v-loueur [data-fin]"), function (e) {
    var x = lrLeft(e.dataset.fin); e.textContent = x.t; e.className = e.className.replace(/\b(ok|mid|no)\b/g, "").trim() + " " + x.c;
  });
}
setInterval(function () { if (cur() === "loueur" && !document.hidden) lrTick(); }, 1000);
/* batterie du téléphone du locataire (dernière position) */
function lrBat(l) { var P = LRP[l.id] || [], p = P[P.length - 1]; return p && p.bat != null && Date.now() - ts(p.t) < 18e5 ? +p.bat : null; }
/* ----- météo de la flotte : vent prévu sur les ports de retour des bateaux en mer ----- */
var LRWX = null, lrWxBusy = false;
function lrWxPorts() {
  var U = {}, act = LRL.filter(function (l) { return l.statut === "en_cours" && l.port_la != null; });
  act.forEach(function (l) { U[l.port_nom] = { n: l.port_nom, la: l.port_la, lo: l.port_lo }; });
  if (!act.length && LOUEUR && LOUEUR.port_la != null) U[LOUEUR.port_nom] = { n: LOUEUR.port_nom, la: LOUEUR.port_la, lo: LOUEUR.port_lo };
  return Object.keys(U).sort().map(function (k) { return U[k]; });
}
function lrWx() {
  var P = lrWxPorts(), key = P.map(function (x) { return x.n; }).join("|");
  if (!P.length) { LRWX = null; lrWxDraw(); return; }
  if (LRWX && LRWX.key === key && Date.now() - LRWX.at < 10 * 6e4) { lrWxDraw(); return; }
  if (lrWxBusy) return; lrWxBusy = true;
  var u = "https://api.open-meteo.com/v1/forecast?latitude=" + P.map(function (x) { return x.la; }).join(",") + "&longitude=" + P.map(function (x) { return x.lo; }).join(",") +
    "&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m&forecast_hours=4&wind_speed_unit=kn&timezone=Europe%2FZurich";
  fetch(u).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
    if (!Array.isArray(j)) j = [j];
    LRWX = { at: Date.now(), key: key, P: P.map(function (p, i) { var h = (j[i] && j[i].hourly) || {}; return { n: p.n, t: h.time || [], s: h.wind_speed_10m || [], g: h.wind_gusts_10m || [], d: h.wind_direction_10m || [] }; }) };
  }).catch(function () {}).then(function () { lrWxBusy = false; lrWxDraw(); });
}
var LR_DIRS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
function lrWxDraw() {
  var W = $("lrWx"); if (!W) return; W.textContent = ""; lrHero();
  var sea = LRL.filter(function (l) { return l.statut === "en_cours"; });
  var hit = null;
  if (LRWX) LRWX.P.forEach(function (p) { for (var h = 0; h < 4 && h < p.g.length; h++) if (p.g[h] >= 20 || p.s[h] >= 14) { if (!hit || h < hit.h || (h === hit.h && p.g[h] > hit.g)) hit = { h: h, g: p.g[h], d: p.d[h], n: p.n, t: p.t[h] }; break; } });
  var c = el("div", "card lr-wx" + (hit && sea.length ? " alert" : ""));
  if (hit && sea.length) {
    c.appendChild(el("b", "lr-wxt", "Vent fort prévu " + (hit.h === 0 ? "maintenant" : "vers " + new Date(hit.t).getHours() + "h00") + " · " + sea.length + (sea.length > 1 ? " bateaux en mer" : " bateau en mer")));
    c.appendChild(el("div", 0, "Rafales jusqu'à " + Math.round(hit.g) + " nœuds du " + LR_DIRS[Math.round(hit.d / 45) % 8] + " vers " + hit.n + "."));
  } else if (LRWX) {
    var ln = el("div", "lr-wxl"); ln.appendChild(el("b", 0, "Vent prochaines 3 h"));
    LRWX.P.forEach(function (p) { var s = p.s.slice(0, 4), g = p.g.slice(0, 4); if (!s.length) return; ln.appendChild(el("span", 0, p.n + " : " + Math.round(Math.min.apply(0, s)) + "–" + Math.round(Math.max.apply(0, s)) + " nœuds, rafales " + Math.round(Math.max.apply(0, g)))); });
    c.appendChild(ln);
  } else c.appendChild(el("div", "mu", lrWxPorts().length ? "Chargement du vent…" : "Indiquez votre port de retour dans Réglages pour voir le vent prévu."));
  var seen = {}, obs = [];
  sea.forEach(function (l) { var ps = lrPos(l); if (ps) moNear(ps[0], ps[1], 5, 1).forEach(function (o) { if (!seen[o.id]) { seen[o.id] = 1; obs.push(o); } }); });
  if (sea.length && obs.some(function (o) { return o.type === "orage" || o.type === "vent"; })) c.className += " alert";
  obs.slice(0, 3).forEach(function (o) { c.appendChild(el("div", "lr-obs", "Signalé par un membre " + ago(o.t) + (o.zone ? " près de " + o.zone : "") + " : " + moLab(o.type).toLowerCase() + (o.note ? " (« " + o.note + " »)" : ""))); });
  if (sea.length) lrFleetRecall(c, !!hit || obs.some(function (o) { return o.type === "orage" || o.type === "vent"; }));
  W.appendChild(c);
  /* alerte météo avec des bateaux en mer : tout en haut, sous la carte ; sinon dans la tuile Météo */
  var al = / alert/.test(c.className), top = $("lrTop"), pane = document.querySelector('#v-loueur .lr-pane[data-p="wx"]');
  if (al && top) { if (W.parentNode !== top) top.insertBefore(W, $("lrList")); } else if (pane && W.parentNode !== pane) pane.appendChild(W);
}
setInterval(function () { if (cur() === "loueur" && !document.hidden && LOUEUR) lrWx(); }, 5 * 6e4);
/* ----- rappeler toute la flotte ----- */
function lrFleetRecall(c, wind) {
  var sea = LRL.filter(function (l) { return l.statut === "en_cours"; }), t0 = +ls("nc-lr-flt") || 0;
  var sent = sea.filter(function (l) { return l.rappel_t && ts(l.rappel_t) >= t0 - 6e4 && t0; }), ok = sent.filter(function (l) { return l.rappel_vu; });
  if (t0 && sent.length && Date.now() - t0 < 3 * 36e5) c.appendChild(el("div", ok.length === sent.length ? "okm" : "err", "Rappel de la flotte envoyé à " + hhmm(t0) + " · " + ok.length + " sur " + sent.length + (ok.length > 1 ? " ont confirmé" : " a confirmé") + (ok.length < sent.length ? " (" + sent.filter(function (l) { return !l.rappel_vu; }).map(function (l) { return l.bateau; }).join(", ") + ")" : "")));
  var b = el("button", "btn " + (wind ? "lr-rap" : "g"), "Rappeler toute la flotte (" + sea.length + ")"); b.type = "button";
  b.onclick = function () {
    if (!b.dataset.ok) { b.dataset.ok = "1"; b.textContent = "Toucher encore pour rappeler " + sea.length + (sea.length > 1 ? " bateaux" : " bateau"); setTimeout(function () { if (b.isConnected) { delete b.dataset.ok; b.textContent = "Rappeler toute la flotte (" + sea.length + ")"; } }, 4000); return; }
    b.disabled = true; var now = Date.now(); ls("nc-lr-flt", String(now));
    Promise.all(sea.map(function (l) { return sb.rpc("suivi_rappeler", { l: l.id, motif: wind ? "meteo" : "" }); })).then(function (rs) {
      var bad = rs.filter(function (r) { return r.error; }).length;
      toast(bad ? "Rappel envoyé, sauf à " + bad + " bateau(x). Réessayez." : "Rappel envoyé à toute la flotte"); lrRefresh();
    });
  };
  c.appendChild(b);
}
/* ----- trajet complet d'une location ----- */
function lrTrajet(l) {
  var md = modal("Trajet · " + l.bateau), bx = md.bx;
  bx.appendChild(el("div", "mu", dtTxt(l.debut) + " → " + hhmm(l.fin) + (l.locataire_nom ? " · " + l.locataire_nom : "")));
  var st = el("div", "lr-trs"); bx.appendChild(st); st.appendChild(el("p", "mu", "Chargement du trajet…"));
  var mp = el("div", "lfmap"); mp.id = "lrTrMap"; mp.style.height = "320px"; mp.style.marginTop = "10px"; bx.appendChild(mp);
  var nt = el("p", "mu"); nt.textContent = "Les positions sont conservées 48 h après la fin de la location."; bx.appendChild(nt);
  sb.from("suivi_pos").select("t,la,lo,acc,bat").eq("loc", l.id).order("t").limit(5000).then(function (r) {
    var P = (r.data || []).filter(function (p) { return p.acc == null || p.acc <= 100; }); st.textContent = "";
    if (!P.length) { st.appendChild(el("p", "mu", "Aucune position enregistrée pour cette location.")); mp.remove(); return; }
    var d = 0, vmax = 0, outs = 0, wasOut = false, far = 0;
    for (var i = 0; i < P.length; i++) {
      if (i) { var k = km(P[i - 1].la, P[i - 1].lo, P[i].la, P[i].lo), dt = (ts(P[i].t) - ts(P[i - 1].t)) / 36e5; d += k; if (dt >= 20 / 3600) vmax = Math.max(vmax, k / dt); }
      if (l.port_la != null) { var dp = km(l.port_la, l.port_lo, P[i].la, P[i].lo); far = Math.max(far, dp); var o = l.zone_km && dp > l.zone_km; if (o && !wasOut) outs++; wasOut = !!o; }
    }
    var dur = (ts(P[P.length - 1].t) - ts(P[0].t)) / 6e4;
    [["Distance", d < 1 ? Math.round(d * 1000) + " m" : d.toFixed(1) + " km"], ["Durée suivie", dur >= 60 ? Math.floor(dur / 60) + " h " + String(Math.round(dur % 60)).padStart(2, "0") : Math.round(dur) + " min"],
     ["Vitesse max.", Math.round(vmax / 1.852) + " nœuds"], [l.zone_km ? "Sorties de zone" : "Éloignement max.", l.zone_km ? String(outs) : (far ? far.toFixed(1) + " km" : "—")]].forEach(function (x) {
      var b = el("div", "lr-stat" + (x[0] === "Sorties de zone" && outs ? " no" : "")); b.appendChild(el("b", 0, x[1])); b.appendChild(el("span", 0, x[0])); st.appendChild(b);
    });
    leafLoad(function () {
      var LF = window.L, M = leafMap("lrTrMap", null); if (!M) return; var ll = P.map(function (p) { return [p.la, p.lo]; });
      LF.polyline(ll, { color: "#1F6F78", weight: 4, opacity: .8 }).addTo(M);
      LF.circleMarker(ll[0], { radius: 7, color: "#fff", weight: 2, fillColor: "#1F8A4C", fillOpacity: 1 }).addTo(M).bindTooltip("Départ " + hhmm(P[0].t));
      LF.circleMarker(ll[ll.length - 1], { radius: 8, color: "#fff", weight: 2, fillColor: "#0b6fa4", fillOpacity: 1 }).addTo(M).bindTooltip("Dernière position " + hhmm(P[P.length - 1].t), { permanent: true, direction: "top", offset: [0, -8] });
      if (l.port_la != null) { LF.marker([l.port_la, l.port_lo]).addTo(M).bindTooltip("Port de retour : " + l.port_nom); if (l.zone_km) LF.circle([l.port_la, l.port_lo], { radius: l.zone_km * 1000, color: "#E0A100", weight: 2, fill: false, dashArray: "6 6" }).addTo(M); ll.push([l.port_la, l.port_lo]); }
      M.fitBounds(ll, { padding: [24, 24], maxZoom: 15 }); setTimeout(function () { M.invalidateSize(); }, 200);
    });
  });
}
/* ===== cockpit loueur : bandeau du jour, onglets, tuiles de bateaux, nouvelle location en fenêtre ===== */
var LRT = [
  ["resa", "Réservations", '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'],
  ["plan", "Planning", '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4M7 14h4M7 17h7"/>'],
  ["flotte", "Ma flotte", '<path d="M12 3v12M12 4l7 9h-7M3 17l2 4h14l2-4z"/>'],
  ["hist", "Historique", '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>'],
  ["wx", "Météo", '<path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h8"/>'],
  ["stats", "Statistiques", '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>', "lrStats"],
  ["avis", "Avis clients", '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6-4.5-4.2 6.1-.7z"/>', "lrAvis"],
  ["team", "Équipe", '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6"/>', "lrTeam"],
  ["set", "Réglages", '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>', "lrSet"],
  ["info", "Comment ça marche", '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>', "lrInfo"]
];
var LRTAB = "", LRNEWMD = null;
(function () {
  var G = $("lrTabs"); if (!G) return;
  LRT.forEach(function (x) {
    var b = el("button", "adm-tile"); b.type = "button"; b.dataset.t = x[0];
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + x[2] + "</svg>";
    b.appendChild(el("span", 0, x[1]));
    b.onclick = function () { if (LRTAB === x[0]) { lrTab(""); return; } lrTab(x[0]); var w = $("lrTabs"); setTimeout(function () { try { window.scrollTo({ top: w.getBoundingClientRect().bottom + window.pageYOffset - 60, behavior: "smooth" }); } catch (e) {} }, 40); };
    G.appendChild(b);
  });
})();
function lrTilesSync() { if (!LRT) { setTimeout(lrTilesSync, 0); return; } /* idem renderEvents */ LRT.forEach(function (x) { if (!x[3]) return; var e = $(x[3]), b = document.querySelector('#lrTabs [data-t="' + x[0] + '"]'); if (e && b) b.hidden = e.hidden; }); }
function lrTab(t) {
  if (t === "jour") t = ""; /* « Aujourd'hui » est toujours affiché en haut */
  LRTAB = t; lrTilesSync();
  var it = LRT.filter(function (x) { return x[0] === t; })[0], sub = it && it[3], pane = !t ? "" : sub ? "plus" : t;
  Array.prototype.forEach.call(document.querySelectorAll("#lrTabs .adm-tile"), function (b) { b.classList.toggle("on", b.dataset.t === t); });
  Array.prototype.forEach.call(document.querySelectorAll("#v-loueur .lr-pane"), function (p) { p.hidden = p.dataset.p !== pane; });
  LRT.forEach(function (x) { if (!x[3]) return; var e = $(x[3]); if (!e) return; var on = x[0] === t; e.classList.toggle("adm-off", !on); if (on && e.tagName === "DETAILS") e.open = true; });
  if (t === "stats") { try { lrStatsDraw(); } catch (e) {} }
}
lrTab(LRTAB);
/* fenêtre « Nouvelle location » : le formulaire existant est déplacé dans la fenêtre, puis remis en place */
function lrNewOpen(boat) {
  var f = $("lrNew"); if (!f || LRNEWMD) return;
  var home = f.parentNode, nx = f.nextSibling;
  LRNEWMD = modal("Nouvelle location", function () { f.hidden = true; home.insertBefore(f, nx); LRNEWMD = null; });
  if (boat) { var S = $("lrBatSel"); if (Array.prototype.some.call(S.options, function (o) { return o.value === boat; })) { S.value = boat; $("lrBat").hidden = true; lrZoneInfo(); } }
  $("lrMsg").textContent = ""; f.hidden = false; LRNEWMD.bx.appendChild(f);
  LRPRIXM = $("lrPrix").value !== ""; lrCliList();
  setTimeout(function () { lrAvailDraw(); lrConfCheck(); lrAccDraw(); lrQdSync(); }, 0);
}
$("lrFab").onclick = function () { lrNewOpen(); };
function lrShow(id) { lrRowOpen(id); }
/* ----- réservations en ligne : côté loueur ----- */
var LRRESA = [];
function lrResaCount() { if (!sb || !LOUEUR || LOUEUR.membre) return; sb.from("reservations").select("id", { count: "exact", head: true }).eq("loueur", LRUID).eq("statut", "demande").then(function (r) { if (r.count != null) { LRRESA = LRRESA.slice(0, r.count); lrResaDot(r.count); } }); }
function lrResaDot(n) {
  var l = $("lrLink"); if (l) { var d = l.querySelector(".dot.rs"); if (!n) { if (d) d.remove(); } else { if (!d) { d = el("span", "dot adm rs"); l.appendChild(d); } d.textContent = n; } }
  var t = document.querySelector('#lrTabs [data-t="resa"]'); if (t) { var e = t.querySelector(".dot"); if (!n) { if (e) e.remove(); } else { if (!e) { e = el("span", "dot"); t.appendChild(e); } e.textContent = n; } }
}
function lrResaDraw() {
  var W = $("lrResa"); if (!W) return; W.textContent = ""; lrResaDot(LRRESA.length); if (!LRRESA.length) return;
  W.appendChild(el("h2", "lr-rh", LRRESA.length > 1 ? LRRESA.length + " demandes de réservation" : "1 demande de réservation"));
  LRRESA.forEach(function (r) {
    var c = el("div", "card lr-rq"), h = el("div", "resa-h"); h.appendChild(el("b", 0, r.bateau)); h.appendChild(el("span", "mu", "reçue " + ago(r.t))); c.appendChild(h);
    c.appendChild(el("div", "lr-rq-t", dtTxt(r.debut) + " → " + hhmm(r.fin)));
    c.appendChild(el("div", 0, (r.client_nom || "Client") + " · " + r.personnes + " pers."));
    if (accList(r.acc).length) c.appendChild(el("div", "lr-accl", "+ " + accTxt(r.acc)));
    if (r.message) c.appendChild(el("div", "mu", "« " + r.message + " »"));
    var cf = lrConflict(r.bateau, ts(r.debut), ts(r.fin)); if (cf) c.appendChild(el("div", "err", "Attention : chevauche " + dtTxt(cf.debut) + " → " + hhmm(cf.fin) + (cf.locataire_nom ? " (" + cf.locataire_nom + ")" : "") + "."));
    if (lrFleet().indexOf(r.bateau) >= 0 && lrMaint(r.bateau).rep) c.appendChild(el("div", "err", "Ce bateau est noté en réparation."));
    var A = el("div", "lr-rq-a");
    if (r.client_tel) { var tl = el("a", "btn g sm", "Appeler"); tl.href = "tel:" + r.client_tel.replace(/[^0-9+]/g, ""); A.appendChild(tl); }
    var no = el("button", "btn g sm", "Refuser"), ok = el("button", "btn sm", "Accepter"); no.type = ok.type = "button"; A.appendChild(no); A.appendChild(ok); c.appendChild(A);
    var why = el("input", "f"); why.maxLength = 300; why.placeholder = "Motif pour le client (facultatif) : ex. déjà loué, météo…"; why.hidden = true; c.insertBefore(why, A);
    no.onclick = function () { if (why.hidden) { why.hidden = false; no.textContent = "Confirmer le refus"; why.focus(); return; } no.disabled = true; sb.from("reservations").update({ statut: "refusee", reponse: why.value.trim() }).eq("id", r.id).then(function (q) { if (q.error) toast("Action impossible."); else toast("Demande refusée · le client est prévenu"); lrRefresh(); }); };
    ok.onclick = function () {
      ok.disabled = true;
      (function go(n) {
        var row = { loueur: LRUID, bateau: r.bateau, debut: r.debut, fin: r.fin, code: lrCode(), port_nom: "", prix: null, locataire_nom: (r.client_nom || "").slice(0, 40), client_tel: r.client_tel || null, acc: accList(r.acc).length ? r.acc : null };
        Object.assign(row, lrLocPZ(r.bateau));
        sb.from("suivi_loc").insert(row).select().single().then(function (q) {
          if (q.error && n < 3) return go(n + 1);
          if (q.error) { ok.disabled = false; toast("Acceptation impossible, réessayez."); return; }
          sb.from("reservations").update({ statut: "acceptee", loc: q.data.id, code: q.data.code }).eq("id", r.id).then(function () { toast("Réservation confirmée · le client est prévenu"); lrRefresh(); });
          if (lrFleet().indexOf(r.bateau) < 0 && lrFleet().length < 40) lrFleetSave(lrFleet().concat([r.bateau]));
        });
      })(0);
    };
    W.appendChild(c);
  });
}
function lrPortName() { var p = LOUEUR && LOUEUR.port_nom; if (!p) { var f = lrFleet()[0]; p = f ? lrPortEff(f).nom : ""; } return p || ""; }
function lrHero() {
  var H = $("lrHero"); if (!H || !LOUEUR) return; H.textContent = "";
  var now = Date.now(), act = LRL.filter(function (l) { return l.statut === "en_cours" || l.statut === "stoppee"; });
  var late = act.filter(function (l) { return now > ts(l.fin); }).length, soon = act.filter(function (l) { var r = ts(l.fin) - now; return r >= 0 && r <= 36e5; }).length;
  var busy = {}; act.forEach(function (l) { busy[l.bateau] = 1; }); LRL.forEach(function (l) { if (l.statut === "attente" && ts(l.debut) <= now + 36e5) busy[l.bateau] = 1; });
  var free = lrFleet().filter(function (n) { return !busy[n] && !lrMaint(n).rep; }).length;
  var D = ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"], M = ["janv", "févr", "mars", "avr", "mai", "juin", "juil", "août", "sept", "oct", "nov", "déc"], d = new Date();
  var top = el("div", "lh-top"); top.appendChild(el("span", 0, D[d.getDay()] + " " + d.getDate() + " " + M[d.getMonth()] + (lrPortName() ? " · " + lrPortName() : "")));
  if (LRWX && LRWX.P[0] && LRWX.P[0].s.length) { var p0 = LRWX.P[0]; top.appendChild(el("span", "lh-wind" + (p0.g[0] >= 20 ? " no" : ""), Math.round(p0.s[0]) + " nœuds · rafales " + Math.round(p0.g[0]))); }
  H.appendChild(top);
  var todo = LRL.filter(function (l) { return l.statut === "attente" && ts(l.debut) < lrDay0(now).getTime() + 864e5; }).length;
  var alerts = act.filter(function (l) { var P = LRP[l.id] || [], p = P[P.length - 1]; return now > ts(l.fin) || l.hors_zone || l.statut === "stoppee" || (!l.sans_suivi && (!p || now - ts(p.t) > 18e5)); }).length;
  var hl = el("div", "lh-hl"), ht = el("div", "lh-nom", act.length + " en mer · " + todo + " à venir");
  hl.appendChild(ht); hl.appendChild(el("span", "lh-al" + (alerts ? " no" : ""), alerts ? alerts + " alerte" + (alerts > 1 ? "s" : "") : "Tout va bien"));
  H.appendChild(hl);
  if (LOUEUR.nom) top.firstChild.textContent = LOUEUR.nom + " · " + top.firstChild.textContent;
  var K = el("div", "lh-kpi");
  [["En mer", act.length, ""], ["Retour < 1 h", soon, ""], ["En retard", late, late ? "no" : ""], ["Libres", free, ""]].forEach(function (k) { var b = el("div", "lh-k " + k[2]); b.appendChild(el("b", 0, String(k[1]))); b.appendChild(el("span", 0, k[0])); K.appendChild(b); });
  H.appendChild(K);
}
/* tuiles : une par bateau, couleur selon l'état, action directe */
function lrBoard() {
  var W = $("lrBoard"); if (!W || !LOUEUR) return; W.textContent = "";
  var now = Date.now(), act = LRL.filter(function (l) { return l.statut === "en_cours" || l.statut === "stoppee"; });
  var wait = LRL.filter(function (l) { return l.statut === "attente" && ts(l.fin) > now; }).sort(function (a, b) { return ts(a.debut) - ts(b.debut); });
  var old = function (l) { var P = LRP[l.id] || [], p = P[P.length - 1]; return !p || now - ts(p.t) > 18e5; };
  var T = [], used = {};
  act.forEach(function (l) {
    used[l.bateau] = 1; var bt = lrBat(l), eB = l.statut === "en_cours" ? lrEta(l) : null, lateNow = now > ts(l.fin);
    var why = l.hors_zone ? "Hors zone" : old(l) ? "Sans position" : bt != null && bt <= 15 ? "Batterie " + bt + " %" : eB && eB.late > 5 && ts(l.fin) - now < 90 * 6e4 ? "Retour estimé " + hhmm(eB.at) : l.statut === "stoppee" ? "Partage arrêté" : "";
    T.push({ k: lateNow || why ? "no" : "sea", o: lateNow ? 0 : why ? 1 : 2, at: ts(l.fin), n: l.bateau, who: l.locataire_nom || "Locataire", fin: l.fin, why: why, l: l, act: ["Voir le détail", function () { lrShow(l.id); }] });
  });
  wait.forEach(function (l) {
    if (used[l.bateau]) return; used[l.bateau] = 1; var td = new Date(ts(l.debut)).toDateString() === new Date().toDateString();
    T.push({ k: "wait", o: 3, at: ts(l.debut), n: l.bateau, who: l.locataire_nom || "Réservé", top: "Départ " + (td ? "à " + hhmm(l.debut) : dtTxt(l.debut)), l: l, act: ["Afficher le QR", function () { lrQr(l); }] });
  });
  lrFleet().forEach(function (n) {
    if (used[n]) return; var mt = lrMaint(n);
    if (mt.rep) T.push({ k: "rep", o: 5, at: 0, n: n, who: "Indisponible", top: "En réparation", act: ["Entretien", function () { lrTab("flotte"); }] });
    else T.push({ k: "free", o: 4, at: 0, n: n, who: mt.c === "no" ? "Service à faire" : "À quai", top: "Libre", due: mt.c === "no", act: ["Louer maintenant", function () { lrNewOpen(n); }] });
  });
  if (!T.length) { var e = el("div", "card lr-empty"); e.appendChild(el("b", 0, "Ajoutez vos bateaux")); e.appendChild(el("div", "mu", "Juste en dessous, ajoutez chaque bateau une fois : vous le verrez ici avec son état en direct.")); var gb = el("button", "btn sm", "Ouvrir la flotte"); gb.type = "button"; gb.onclick = function () { lrTab("flotte"); }; e.appendChild(gb); W.appendChild(e); return; }
  T.sort(function (a, b) { return a.o - b.o || a.at - b.at || alpha(a.n, b.n); });
  var G = el("div", "lr-tiles");
  T.forEach(function (t) {
    var c = el("div", "lr-tile " + t.k);
    if (t.fin) { var x = lrLeft(t.fin), tm = el("span", "lt-top", x.t); tm.dataset.fin = t.fin; c.appendChild(tm); } else c.appendChild(el("span", "lt-top", t.top));
    c.appendChild(el("b", "lt-n", t.n)); c.appendChild(el("span", "lt-who" + (t.due ? " due" : ""), t.who));
    if (t.why) c.appendChild(el("span", "lt-why", t.why));
    var a = el("button", "lt-act", t.act[0]); a.type = "button"; a.onclick = function (e) { e.stopPropagation(); t.act[1](); }; c.appendChild(a);
    if (t.l && t.k !== "wait") c.onclick = function () { lrShow(t.l.id); };
    G.appendChild(c);
  });
  W.appendChild(G);
  if (act.length) { var nn = {}; act.forEach(function (l) { var ps = lrPos(l); if (ps) lrNear(ps[0], ps[1]).forEach(function (o) { nn[o.id] = 1; }); }); var k = Object.keys(nn).length;
    W.appendChild(el("div", "lr-filet" + (k ? " ok" : ""), k ? "Filet de sécurité : " + k + (k > 1 ? " membres Nauticonnect sur l'eau" : " membre Nauticonnect sur l'eau") + " près de votre flotte" : "Filet de sécurité : aucun membre sur l'eau près de votre flotte pour l'instant")); }
}
/* ===== volet 2 loueur : planning, état des lieux, entretien ===== */
/* --- entretien : heures moteur, intervalle de service, réparation (gardés dans la fiche du bateau) --- */
var LR_SI = [25, 50, 100, 150, 200];
function lrMaint(n) {
  var e = lrEntry(n) || {}, h = e.h != null ? +e.h : null, si = +e.si || 100, sv = e.sv != null ? +e.sv : 0, left = h != null ? Math.round((sv + si - h) * 10) / 10 : null;
  var txt = e.rep ? "En réparation" + (e.rn ? " · " + e.rn : "") : h == null ? "Heures moteur à renseigner" : "Moteur " + h + " h · service " + (left <= 0 ? "dépassé de " + Math.abs(left) + " h" : "dans " + left + " h");
  return { h: h, si: si, sv: sv, left: left, rep: !!e.rep, txt: txt, c: e.rep || (left != null && left <= 0) ? "no" : left != null && left <= 10 ? "mid" : "" };
}
function lrMaintEdit(n) {
  var md = modal("Entretien · " + n), bx = md.bx, m = lrMaint(n), e = lrEntry(n) || {};
  bx.appendChild(el("label", "l", "Heures moteur actuelles"));
  var hi = el("input", "f"); hi.type = "number"; hi.inputMode = "decimal"; hi.step = "0.1"; hi.min = "0"; hi.value = m.h != null ? m.h : ""; hi.placeholder = "ex. 412"; bx.appendChild(hi);
  bx.appendChild(el("div", "mu", "Mises à jour toutes seules à chaque état des lieux de retour."));
  bx.appendChild(el("label", "l", "Service (vidange, contrôle) toutes les"));
  var si = el("select", "f"); LR_SI.forEach(function (k) { var o = el("option", 0, k + " heures"); o.value = String(k); si.appendChild(o); }); si.value = String(m.si); bx.appendChild(si);
  var lst = el("div", "mu"); lst.textContent = "Dernier service à " + m.sv + " h moteur."; bx.appendChild(lst);
  var sd = el("button", "btn g", "Service fait aujourd'hui"); sd.type = "button"; sd.style.marginTop = "8px"; bx.appendChild(sd);
  var svNew = null; sd.onclick = function () { if (hi.value === "") { toast("Indiquez d'abord les heures moteur."); return; } svNew = +hi.value; lst.textContent = "Service noté à " + svNew + " h moteur (enregistrez pour confirmer)."; };
  var rp = el("label", "chk"), rc = el("input"); rc.type = "checkbox"; rc.checked = !!e.rep; rp.appendChild(rc); rp.appendChild(document.createTextNode(" Bateau en réparation (indisponible)")); rp.style.marginTop = "14px"; bx.appendChild(rp);
  var rn = el("input", "f"); rn.maxLength = 60; rn.placeholder = "Motif, ex. hélice à changer"; rn.value = e.rn || ""; bx.appendChild(rn);
  bx.appendChild(el("div", "mu", "En réparation : le bateau ne peut plus être loué et son annonce dans Location est mise en pause."));
  var ok = el("button", "btn", "Enregistrer"); ok.type = "button"; ok.style.marginTop = "12px"; bx.appendChild(ok);
  ok.onclick = function () {
    var pt = {}; pt[n] = { h: hi.value === "" ? undefined : Math.max(0, +hi.value), si: +si.value === 100 ? undefined : +si.value, rep: rc.checked || undefined, rn: rc.checked && rn.value.trim() ? rn.value.trim().slice(0, 60) : undefined };
    if (svNew != null) pt[n].sv = svNew;
    var was = !!e.rep;
    lrFleetSave(lrFleet(), pt, function () {
      md.close(); toast("Entretien enregistré"); lrRender();
      if (was !== rc.checked && typeof LO !== "undefined") LO.filter(function (x) { return x.auteur === uid && x.nom === n; }).forEach(function (x) { sb.from("locations").update({ actif: !rc.checked }).eq("id", x.id).then(function () { load("locations"); }); });
    });
  };
}
/* --- planning : vue jour, bateau par bateau --- */
var LRDAY = null, LR_H0 = 7, LR_H1 = 24;
function lrDay0(d) { var x = new Date(d); x.setHours(0, 0, 0, 0); return x; }
/* planning en plein écran : 1 h ≈ 1 cm, défilement horizontal, noms et horaires dans les blocs */
var LRBIG = null, LRBIGV = "jour", LRBRES = [];
function lrPlanOpen(l) { lrRowOpen(l.id); }
/* état d'une location pour la couleur : ok (en mer), wait (pas parti), pb (problème), end (terminée) */
function lrPlState(l) {
  if (l.statut === "terminee") return ["end", ""];
  if (l.statut === "attente") return ["wait", "pas encore parti"];
  var P = LRP[l.id] || [], p = P[P.length - 1];
  if (l.hors_zone) return ["pb", "hors zone"]; if (l.statut === "stoppee") return ["pb", "partage arrêté"];
  if (Date.now() > ts(l.fin)) return ["pb", "en retard"];
  if (l.sans_suivi) return ["ok", ""];
  if (!p || Date.now() - ts(p.t) > 18e5) return ["pb", "sans nouvelles"];
  return ["ok", ""];
}
function lrDurTxt(ms) { var m = Math.round(ms / 6e4), h = Math.floor(m / 60); return h ? h + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : "") : m + " min"; }
function lrPlanBig() {
  if (LRBIG) LRBIG.remove();
  var ov = el("div", "lr-full"); LRBIG = ov; document.body.appendChild(ov); document.body.style.overflow = "hidden";
  function close() { ov.remove(); LRBIG = null; document.body.style.overflow = ""; }
  function fetchRes() {
    if (!sb || !LRUID) return;
    var d0 = (LRDAY || lrDay0(Date.now())).getTime();
    sb.from("reservations").select("loc,personnes,statut,client_nom,debut,fin,bateau").eq("loueur", LRUID).in("statut", ["demande", "acceptee"]).lt("debut", new Date(d0 + 8 * 864e5).toISOString()).gt("fin", new Date(d0 - 864e5).toISOString()).then(function (r) { LRBRES = r.data || []; if (LRBIG === ov) draw(false); });
  }
  function head(title, prev, next) {
    var hd = el("div", "lr-fhd");
    var pv = el("button", "btn g sm", "‹"); pv.type = "button"; pv.setAttribute("aria-label", "Précédent"); pv.onclick = prev;
    var nx = el("button", "btn g sm", "›"); nx.type = "button"; nx.setAttribute("aria-label", "Suivant"); nx.onclick = next;
    var sg = el("div", "lr-seg"); [["jour", "Jour"], ["sem", "Semaine"]].forEach(function (v) { var b = el("button", v[0] === LRBIGV ? "on" : "", v[1]); b.type = "button"; b.onclick = function () { LRBIGV = v[0]; draw(true); }; sg.appendChild(b); });
    var x = el("button", "ph-x", "✕"); x.type = "button"; x.setAttribute("aria-label", "Fermer"); x.onclick = close;
    hd.appendChild(pv); hd.appendChild(el("b", 0, title)); hd.appendChild(nx); hd.appendChild(sg); hd.appendChild(x); ov.appendChild(hd);
  }
  function dayLocs(d0) { return LRL.filter(function (l) { return l.statut !== "annulee" && ts(l.debut) < d0 + 864e5 && ts(l.fin) > d0; }); }
  function boatList(day) { var B = lrFleet().slice(); day.forEach(function (l) { if (B.indexOf(l.bateau) < 0) B.push(l.bateau); }); return B; }
  /* occupation sur 8 h – 20 h */
  function occ(locs, d0) { var o0 = d0 + 8 * 36e5, o1 = d0 + 20 * 36e5, m = 0; locs.forEach(function (l) { m += Math.max(0, Math.min(o1, ts(l.fin)) - Math.max(o0, ts(l.debut))); }); return Math.min(100, Math.round(m / (o1 - o0) * 100)); }
  function draw(scrollNow) {
    ov.textContent = ""; if (!LRDAY) LRDAY = lrDay0(Date.now());
    if (LRBIGV === "sem") return drawWeek();
    var d0 = LRDAY.getTime(), a = d0 + LR_H0 * 36e5, z = d0 + LR_H1 * 36e5, HW = 64, nh = LR_H1 - LR_H0, now = Date.now(), today = lrDay0(now).getTime() === d0;
    head((today ? "Aujourd'hui · " : "") + LRDAY.toLocaleDateString("fr-CH", { weekday: "long", day: "numeric", month: "long" }),
      function () { LRDAY = lrDay0(d0 - 864e5 + 2 * 36e5); draw(true); lrPlanDraw(); fetchRes(); }, function () { LRDAY = lrDay0(d0 + 864e5 + 2 * 36e5); draw(true); lrPlanDraw(); fetchRes(); });
    var lg = el("div", "lr-leg"); [["ok", "En mer"], ["wait", "Pas encore parti"], ["pb", "Problème"], ["end", "Terminée"], ["rs", "Réservation en ligne"], ["free", "Libre · touchez pour louer"]].forEach(function (k) { var sp = el("span"); sp.appendChild(el("i", "lr-lg " + k[0])); sp.appendChild(document.createTextNode(k[1])); lg.appendChild(sp); }); ov.appendChild(lg);
    if (!today) { var td = el("button", "linkb", "Revenir à aujourd'hui"); td.type = "button"; td.style.margin = "0 14px"; td.onclick = function () { LRDAY = null; draw(true); lrPlanDraw(); }; ov.appendChild(td); }
    var day = dayLocs(d0), boats = boatList(day);
    var pend = LRBRES.filter(function (r) { return r.statut === "demande" && ts(r.debut) < d0 + 864e5 && ts(r.fin) > d0; });
    var resOf = {}; LRBRES.forEach(function (r) { if (r.loc) resOf[r.loc] = r; });
    pend.forEach(function (r) { if (boats.indexOf(r.bateau) < 0) boats.push(r.bateau); });
    var sc = el("div", "lr-fsc"), g = el("div", "lr-fg"); g.style.width = (128 + nh * HW + 14) + "px";
    var hr = el("div", "lr-frow lr-fhr"); hr.appendChild(el("span", "lr-fn", ""));
    var ht = el("div", "lr-ftr"); ht.style.width = (nh * HW) + "px"; for (var h = LR_H0; h < LR_H1; h++) { var t = el("span", "lr-fh", h + "h"); t.style.left = ((h - LR_H0) * HW) + "px"; ht.appendChild(t); }
    if (today && now > a && now < z) { var nl = el("span", "lr-nowl", hhmm(new Date(now).toISOString())); nl.style.left = ((now - a) / 36e5 * HW) + "px"; ht.appendChild(nl); }
    hr.appendChild(ht); g.appendChild(hr);
    var busy = 0, ca = 0;
    boats.forEach(function (n) {
      var m = lrMaint(n), mine = day.filter(function (l) { return l.bateau === n; }).sort(function (x, y) { return ts(x.debut) - ts(y.debut); }), oc = occ(mine, d0);
      if (mine.length) busy++; mine.forEach(function (l) { ca += +l.prix || 0; });
      /* état du bateau maintenant */
      var cur = mine.filter(function (l) { return (l.statut === "en_cours" || l.statut === "stoppee") && ts(l.debut) <= now + 36e5; })[0], nxt = mine.filter(function (l) { return l.statut === "attente" && ts(l.debut) > now; })[0], stc, stt;
      if (m.rep) { stc = "end"; stt = "En réparation"; } else if (cur) { var ps = lrPlState(cur); stc = ps[0]; stt = ps[1] ? ps[1].charAt(0).toUpperCase() + ps[1].slice(1) : "En mer"; } else if (today && nxt) { stc = "wait"; stt = "Départ " + hhmm(nxt.debut); } else { stc = "free"; stt = "Libre"; }
      var row = el("div", "lr-frow"), nm = el("span", "lr-fn"); nm.appendChild(el("b", 0, n)); var sm = el("small"); sm.appendChild(el("i", "lr-lg " + stc)); sm.appendChild(document.createTextNode(stt + (m.rep ? "" : " · " + oc + " %"))); nm.appendChild(sm); row.appendChild(nm);
      var tr = el("div", "lr-ftr" + (m.rep ? " rep" : "")); tr.style.width = (nh * HW) + "px";
      var px = function (t2) { return (t2 - a) / 36e5 * HW; };
      for (var h = 1; h < nh; h++) { var gl = el("i", "lr-pgl"); gl.style.left = (h * HW) + "px"; tr.appendChild(gl); }
      if (m.rep) { tr.appendChild(el("span", "lr-prep", "En réparation")); }
      var occs = [];
      mine.forEach(function (l) {
        var s1 = Math.max(a, ts(l.debut)), f1 = Math.min(z, ts(l.fin)); if (f1 <= s1) return; occs.push([ts(l.debut), ts(l.fin)]);
        var st = lrPlState(l), rr = resOf[l.id], k = el("button", "lr-pb lr-fb st-" + st[0]); k.type = "button";
        k.style.left = px(s1) + "px"; k.style.width = Math.max(26, px(f1) - px(s1) - 2) + "px";
        k.appendChild(el("b", 0, (l.locataire_nom || (rr && rr.client_nom) || "Location") + (rr && rr.personnes ? " · " + rr.personnes + " pers." : "") + (st[0] === "pb" ? " ⚠ " + st[1] : "")));
        var sub = hhmm(l.debut) + "–" + hhmm(l.fin);
        if (st[0] === "ok" && now < ts(l.fin)) sub += " · " + lrDurTxt(ts(l.fin) - now) + " restant"; else if (st[0] === "wait") sub += " · pas encore parti";
        if (rr) sub += " · en ligne";
        if (accList(l.acc).length) sub += " · + " + accShort(l.acc);
        k.appendChild(el("span", 0, sub)); k.title = sub;
        k.onclick = function () { close(); lrPlanOpen(l); }; tr.appendChild(k);
      });
      pend.filter(function (r) { return r.bateau === n; }).forEach(function (r) {
        var s1 = Math.max(a, ts(r.debut)), f1 = Math.min(z, ts(r.fin)); if (f1 <= s1) return; occs.push([ts(r.debut), ts(r.fin)]);
        var k = el("button", "lr-pb lr-fb st-rs"); k.type = "button"; k.style.left = px(s1) + "px"; k.style.width = Math.max(26, px(f1) - px(s1) - 2) + "px";
        k.appendChild(el("b", 0, (r.client_nom || "Demande") + (r.personnes ? " · " + r.personnes + " pers." : ""))); k.appendChild(el("span", 0, hhmm(r.debut) + "–" + hhmm(r.fin) + " · demande à accepter"));
        k.onclick = function () { close(); lrTab("resa"); }; tr.appendChild(k);
      });
      /* créneaux libres (pas dans le passé), au moins 30 min */
      if (!m.rep) {
        occs.sort(function (x, y) { return x[0] - y[0]; });
        var from = today ? Math.max(a, Math.ceil(now / 9e5) * 9e5) : a, gaps = [];
        occs.forEach(function (o) { if (o[0] - from >= 18e5) gaps.push([from, o[0]]); from = Math.max(from, o[1]); });
        if (z - from >= 18e5) gaps.push([from, z]);
        gaps.forEach(function (gp) {
          if (gp[1] <= a || gp[0] >= z) return;
          var fb = el("button", "lr-free"); fb.type = "button"; fb.style.left = (px(gp[0]) + 2) + "px"; fb.style.width = Math.max(24, px(gp[1]) - px(gp[0]) - 4) + "px";
          var first = gp[0] <= (today ? Math.max(a, now) + 9e5 : a), last = gp[1] >= z;
          fb.textContent = first && last ? "Libre toute la journée" : last ? "Libre dès " + hhmm(new Date(gp[0]).toISOString()) : first ? "Libre jusqu'à " + hhmm(new Date(gp[1]).toISOString()) : "Libre " + lrDurTxt(gp[1] - gp[0]);
          fb.onclick = function () {
            close(); lrNewOpen(n);
            var d1 = new Date(gp[0]), d2 = new Date(Math.min(gp[1], gp[0] + 2 * 36e5)); $("lrDeb").value = dtLocal(d1); $("lrFin").value = dtLocal(d2);
          };
          tr.appendChild(fb);
        });
      }
      if (today && now > a && now < z) { var ln = el("i", "lr-pnow"); ln.style.left = px(now) + "px"; tr.appendChild(ln); }
      row.appendChild(tr); g.appendChild(row);
    });
    if (!boats.length) g.appendChild(el("p", "mu", "Ajoutez vos bateaux dans « Ma flotte » pour voir le planning."));
    sc.appendChild(g); ov.appendChild(sc);
    var ft = el("div", "lr-fft"), fl = el("span"), totOcc = boats.length ? Math.round(boats.reduce(function (sum, n) { return sum + occ(day.filter(function (l) { return l.bateau === n; }), d0); }, 0) / boats.length) : 0;
    fl.appendChild(el("b", 0, day.length + " location" + (day.length > 1 ? "s" : ""))); fl.appendChild(document.createTextNode(" · " + busy + " bateau" + (busy > 1 ? "x" : "") + " occupé" + (busy > 1 ? "s" : "") + " · occupation du jour ")); fl.appendChild(el("b", 0, totOcc + " %"));
    ft.appendChild(fl); if (ca) { var fr = el("span"); fr.appendChild(el("b", 0, "CHF " + Math.round(ca).toLocaleString("fr-CH"))); fr.appendChild(document.createTextNode(" prévus")); ft.appendChild(fr); }
    ov.appendChild(ft);
    if (scrollNow !== false) { var h0 = today ? Math.max(0, (now - a) / 36e5 - 1.5) : 1.5; setTimeout(function () { sc.scrollLeft = h0 * HW; }, 30); }
  }
  function drawWeek() {
    var w0 = LRDAY.getTime(), days = []; for (var i = 0; i < 7; i++) days.push(lrDay0(w0 + i * 864e5 + 2 * 36e5).getTime());
    var f = function (t2, o) { return new Date(t2).toLocaleDateString("fr-CH", o); };
    head(f(days[0], { day: "numeric", month: "short" }) + " – " + f(days[6], { day: "numeric", month: "short" }),
      function () { LRDAY = lrDay0(w0 - 7 * 864e5 + 2 * 36e5); draw(true); fetchRes(); }, function () { LRDAY = lrDay0(w0 + 7 * 864e5 + 2 * 36e5); draw(true); fetchRes(); });
    var all = [], seenL = {}; days.forEach(function (d) { dayLocs(d).forEach(function (l) { if (!seenL[l.id]) { seenL[l.id] = 1; all.push(l); } }); }); var boats = boatList(all), now0 = lrDay0(Date.now()).getTime();
    var sc = el("div", "lr-fsc"), tb = el("div", "lr-wk"); tb.style.gridTemplateColumns = "112px repeat(7, minmax(64px, 1fr))";
    tb.appendChild(el("span", ""));
    days.forEach(function (d) { var hc = el("span", "lr-wkh" + (d === now0 ? " td" : "")); hc.appendChild(el("b", 0, f(d, { weekday: "short" }))); hc.appendChild(document.createTextNode(" " + f(d, { day: "numeric" }))); tb.appendChild(hc); });
    boats.forEach(function (n) {
      var m = lrMaint(n); tb.appendChild(el("span", "lr-wkn", n));
      days.forEach(function (d) {
        var L = dayLocs(d).filter(function (l) { return l.bateau === n; }), pd = LRBRES.filter(function (r) { return r.statut === "demande" && r.bateau === n && ts(r.debut) < d + 864e5 && ts(r.fin) > d; }), o = occ(L, d);
        var c = el("button", "lr-wkc" + (d === now0 ? " td" : "") + (m.rep && d === now0 ? " rep" : "")); c.type = "button";
        c.style.setProperty("--o", o + "%");
        c.appendChild(el("b", 0, L.length ? L.length + " loc." : "—")); c.appendChild(el("span", 0, L.length ? o + " %" : "libre"));
        if (pd.length) c.appendChild(el("i", "lr-wkd", pd.length + " dem."));
        c.onclick = function () { LRDAY = lrDay0(d + 2 * 36e5); LRBIGV = "jour"; draw(true); lrPlanDraw(); };
        tb.appendChild(c);
      });
    });
    if (!boats.length) tb.appendChild(el("p", "mu", "Ajoutez vos bateaux dans « Ma flotte »."));
    sc.appendChild(tb); ov.appendChild(sc);
    var ca = all.reduce(function (sum, l) { return sum + (+l.prix || 0); }, 0), ft = el("div", "lr-fft"), fl = el("span");
    fl.appendChild(el("b", 0, all.length + " location" + (all.length > 1 ? "s" : "") + " sur 7 jours")); fl.appendChild(document.createTextNode(" · touchez un jour pour l'ouvrir")); ft.appendChild(fl);
    if (ca) { var fr = el("span"); fr.appendChild(el("b", 0, "CHF " + Math.round(ca).toLocaleString("fr-CH"))); fr.appendChild(document.createTextNode(" prévus")); ft.appendChild(fr); }
    ov.appendChild(ft);
  }
  draw(true); fetchRes();
}
function lrPlanDraw() {
  var W = $("lrPlanB"); if (!W || !LOUEUR) return; W.textContent = ""; if (!LRDAY) LRDAY = lrDay0(Date.now());
  var d0 = LRDAY.getTime(), a = d0 + LR_H0 * 36e5, b = d0 + LR_H1 * 36e5, span = b - a, today = lrDay0(Date.now()).getTime() === d0;
  var nav = el("div", "lr-pnav");
  var pv = el("button", "btn g sm", "‹"); pv.type = "button"; pv.setAttribute("aria-label", "Jour précédent"); pv.onclick = function () { LRDAY = new Date(d0 - 864e5 + 2 * 36e5); LRDAY = lrDay0(LRDAY); lrPlanDraw(); };
  var nx = el("button", "btn g sm", "›"); nx.type = "button"; nx.setAttribute("aria-label", "Jour suivant"); nx.onclick = function () { LRDAY = lrDay0(d0 + 864e5 + 2 * 36e5); lrPlanDraw(); };
  var lb = el("b", 0, (today ? "Aujourd'hui · " : "") + LRDAY.toLocaleDateString("fr-CH", { weekday: "long", day: "numeric", month: "long" }));
  nav.appendChild(pv); nav.appendChild(lb); nav.appendChild(nx); W.appendChild(nav);
  var big = el("button", "btn sm lr-pbig", "Agrandir le planning"); big.type = "button"; big.onclick = lrPlanBig; W.appendChild(big);
  if (!today) { var td = el("button", "linkb", "Revenir à aujourd'hui"); td.type = "button"; td.onclick = function () { LRDAY = null; lrPlanDraw(); }; W.appendChild(td); }
  var day = LRL.filter(function (l) { return l.statut !== "annulee" && ts(l.debut) < d0 + 864e5 && ts(l.fin) > d0; });
  var boats = lrFleet().slice(); day.forEach(function (l) { if (boats.indexOf(l.bateau) < 0) boats.push(l.bateau); });
  if (!boats.length) { W.appendChild(el("p", "mu", "Ajoutez vos bateaux dans « Ma flotte » pour voir le planning.")); return; }
  var g = el("div", "lr-pg"), hd = el("div", "lr-prow lr-phd"); hd.appendChild(el("span", "lr-pn", ""));
  var sc = el("div", "lr-ptr"); for (var h = LR_H0 + 1; h <= LR_H1; h += 3) { var t = el("span", "lr-ph", h === 24 ? "0h" : h + "h"); t.style.left = ((h - LR_H0) / (LR_H1 - LR_H0) * 100) + "%"; sc.appendChild(t); } hd.appendChild(sc); g.appendChild(hd);
  boats.forEach(function (n) {
    var m = lrMaint(n), row = el("div", "lr-prow"), nm = el("span", "lr-pn", n); row.appendChild(nm);
    var tr = el("div", "lr-ptr" + (m.rep ? " rep" : ""));
    for (var h = LR_H0 + 1; h < LR_H1; h += 3) { var gl = el("i", "lr-pgl"); gl.style.left = ((h - LR_H0) / (LR_H1 - LR_H0) * 100) + "%"; tr.appendChild(gl); }
    if (m.rep) tr.appendChild(el("span", "lr-prep", "En réparation"));
    day.filter(function (l) { return l.bateau === n; }).forEach(function (l) {
      var s = Math.max(a, ts(l.debut)), f = Math.min(b, ts(l.fin)); if (f <= a || s >= b) return;
      var k = el("button", "lr-pb " + l.statut); k.type = "button";
      k.style.left = ((s - a) / span * 100) + "%"; k.style.width = Math.max(4, (f - s) / span * 100) + "%";
      k.textContent = l.locataire_nom || hhmm(l.debut); k.title = hhmm(l.debut) + "–" + hhmm(l.fin) + (l.locataire_nom ? " · " + l.locataire_nom : ""); k.onclick = function () { lrTab("jour"); LROPEN[l.id] = true; var c = $("lrc-" + l.id); if (c) { c.open = true; if (c.closest(".lr-hist")) c.closest(".lr-hist").open = true; try { c.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {} } };
      tr.appendChild(k);
    });
    if (today) { var nw = Date.now(); if (nw > a && nw < b) { var ln = el("i", "lr-pnow"); ln.style.left = ((nw - a) / span * 100) + "%"; tr.appendChild(ln); } }
    row.appendChild(tr); g.appendChild(row);
  });
  W.appendChild(g);
  var n = day.length; W.appendChild(el("div", "mu lr-pft", n ? n + " location" + (n > 1 ? "s" : "") + " ce jour · touchez un bloc pour l'ouvrir" : "Aucune location ce jour. Créez-en une ci-dessous, même des jours à l'avance."));
}
/* chevauchement avec une autre location du même bateau */
function lrConflict(b, d, f, skip) {
  return LRL.filter(function (l) { return l.id !== skip && l.bateau === b && (l.statut === "attente" || l.statut === "en_cours" || l.statut === "stoppee") && ts(l.debut) < f && ts(l.fin) > d; })[0] || null;
}
/* --- état des lieux numérique --- */
var LREDL = {}, LR_FUEL = ["Vide", "¼", "½", "¾", "Plein"];
var LR_SHOTS = ["Coque, avant", "Coque, arrière", "Moteur", "Cockpit / intérieur", "Jauge de carburant"];
function lrEdlLoad(ids, cb) {
  if (!ids.length) { LREDL = {}; cb(); return; }
  sb.from("suivi_edl").select("id,loc,sens,t,carburant,heures").in("loc", ids).then(function (r) { LREDL = {}; (r.data || []).forEach(function (e) { (LREDL[e.loc] = LREDL[e.loc] || {})[e.sens] = e; }); cb(); });
}
function lrSig(box) {
  var cv = el("canvas", "lr-sig"); box.appendChild(cv); var ctx = null, drawing = false, any = false;
  function fit() { var r = cv.getBoundingClientRect(), k = window.devicePixelRatio || 1; cv.width = Math.round(r.width * k); cv.height = Math.round(r.height * k); ctx = cv.getContext("2d"); ctx.scale(k, k); ctx.lineWidth = 2.4; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#0a2740"; }
  setTimeout(fit, 50);
  function pt(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  cv.addEventListener("pointerdown", function (e) { if (!ctx) fit(); drawing = true; any = true; cv.setPointerCapture(e.pointerId); var p = pt(e); ctx.beginPath(); ctx.moveTo(p[0], p[1]); e.preventDefault(); });
  cv.addEventListener("pointermove", function (e) { if (!drawing) return; var p = pt(e); ctx.lineTo(p[0], p[1]); ctx.stroke(); e.preventDefault(); });
  ["pointerup", "pointercancel", "pointerleave"].forEach(function (t) { cv.addEventListener(t, function () { drawing = false; }); });
  var cl = el("button", "linkb", "Effacer la signature"); cl.type = "button"; cl.onclick = function () { if (ctx) ctx.clearRect(0, 0, cv.width, cv.height); any = false; }; box.appendChild(cl);
  return { empty: function () { return !any; }, blob: function () { return new Promise(function (ok) { cv.toBlob(ok, "image/png"); }); } };
}
function lrEdl(l, sens, cb) {
  var dep = sens === "depart", md = modal((dep ? "État des lieux départ · " : "État des lieux retour · ") + l.bateau), bx = md.bx, prev = (LREDL[l.id] || {}).depart;
  bx.appendChild(el("div", "mu", (l.locataire_nom ? l.locataire_nom + " · " : "") + dtTxt(l.debut) + " → " + hhmm(l.fin)));
  bx.appendChild(el("h3", "dh", "Photos"));
  var shots = {}, gr = el("div", "lr-shots");
  LR_SHOTS.concat(["Autre photo", "Autre photo"]).forEach(function (lab, i) {
    var c = el("label", "lr-shot"), fi = el("input"); fi.type = "file"; fi.accept = "image/*"; fi.setAttribute("capture", "environment"); fi.hidden = true;
    var im = el("img"); im.alt = ""; im.hidden = true; c.appendChild(im); c.appendChild(el("span", 0, lab)); c.appendChild(fi);
    fi.onchange = function () { var f = fi.files && fi.files[0]; if (!f) return; shots[i] = { f: f, lab: lab }; im.src = URL.createObjectURL(f); im.hidden = false; c.classList.add("ok"); };
    gr.appendChild(c);
  });
  bx.appendChild(gr);
  bx.appendChild(el("h3", "dh", "Carburant"));
  var fuel = null, fg = el("div", "lr-fuel");
  LR_FUEL.forEach(function (t, k) { var b = el("button", "btn g", t); b.type = "button"; b.onclick = function () { fuel = k; Array.prototype.forEach.call(fg.children, function (x, j) { x.className = "btn " + (j === k ? "" : "g"); }); }; fg.appendChild(b); });
  bx.appendChild(fg);
  if (!dep && prev && prev.carburant != null) bx.appendChild(el("div", "mu", "Au départ : " + LR_FUEL[prev.carburant] + (prev.heures != null ? " · moteur " + prev.heures + " h" : "")));
  bx.appendChild(el("label", "l", "Heures moteur au compteur"));
  var hm = el("input", "f"); hm.type = "number"; hm.inputMode = "decimal"; hm.step = "0.1"; hm.min = "0"; var mh = lrMaint(l.bateau).h; hm.value = !dep && prev && prev.heures != null ? "" : mh != null ? mh : ""; hm.placeholder = "Facultatif"; bx.appendChild(hm);
  var ck = {};
  if (dep) {
    bx.appendChild(el("h3", "dh", "Vérifications"));
    [["permis_vu", "Permis bateau vu"], ["identite_vue", "Pièce d'identité vue"], ["caution_recue", "Caution reçue"]].forEach(function (x) { var lb = el("label", "chk"), c = el("input"); c.type = "checkbox"; lb.appendChild(c); lb.appendChild(document.createTextNode(" " + x[1])); bx.appendChild(lb); ck[x[0]] = c; });
    var ca = el("input", "f"); ca.type = "number"; ca.inputMode = "decimal"; ca.placeholder = "Montant de la caution (CHF)"; bx.appendChild(ca); ck.caution = ca;
  }
  bx.appendChild(el("label", "l", dep ? "Défauts ou dégâts déjà présents" : "Nouveaux dégâts, remarques"));
  var rm = el("textarea", "f"); rm.rows = 3; rm.maxLength = 600; rm.placeholder = dep ? "ex. rayure à bâbord, coussin taché" : "ex. RAS, ou hélice abîmée"; bx.appendChild(rm);
  bx.appendChild(el("h3", "dh", "Signature du locataire"));
  bx.appendChild(el("div", "mu", dep ? "Je confirme l'état du bateau décrit ci-dessus et les consignes reçues." : "Je confirme avoir rendu le bateau dans l'état décrit ci-dessus."));
  var nm = el("input", "f"); nm.maxLength = 60; nm.placeholder = "Nom du locataire"; nm.value = l.locataire_nom || ""; bx.appendChild(nm);
  var sig = lrSig(bx);
  var msg = el("div", "err"); bx.appendChild(msg);
  var ok = el("button", "btn", dep ? "Valider le départ" : "Valider le retour"); ok.type = "button"; ok.style.marginTop = "10px"; bx.appendChild(ok);
  ok.onclick = function () {
    msg.textContent = "";
    if (fuel == null) { msg.textContent = "Indiquez le niveau de carburant."; return; }
    if (!nm.value.trim()) { msg.textContent = "Indiquez le nom du locataire."; return; }
    if (sig.empty()) { msg.textContent = "Faites signer le locataire dans le cadre."; return; }
    ok.disabled = true; msg.className = "mu"; msg.textContent = "Enregistrement…";
    var base = "edl/" + LRUID + "/" + l.id + "-" + sens + "-" + Date.now(), keys = Object.keys(shots), photos = [];
    var up = keys.reduce(function (pr, k, i) { return pr.then(function () { return shrink(shots[k].f, 1600).then(function (bl) { var path = base + "-" + i + ".jpg"; return sb.storage.from("prives").upload(path, bl, { contentType: "image/jpeg" }).then(function (r) { if (!r.error) photos.push({ p: path, c: shots[k].lab }); }); }); }); }, Promise.resolve());
    var sigPath = base + "-signature.png";
    up.then(function () { return sig.blob(); }).then(function (bl) { return sb.storage.from("prives").upload(sigPath, bl, { contentType: "image/png" }); }).then(function (r) {
      var row = { loc: l.id, sens: sens, carburant: fuel, heures: hm.value === "" ? null : +hm.value, remarques: rm.value.trim(), photos: photos, signature: r.error ? null : sigPath, signataire: nm.value.trim().slice(0, 60) };
      if (dep) { row.permis_vu = ck.permis_vu.checked; row.identite_vue = ck.identite_vue.checked; row.caution_recue = ck.caution_recue.checked; row.caution = ck.caution.value === "" ? null : +ck.caution.value; }
      return sb.from("suivi_edl").upsert(row, { onConflict: "loc,sens" });
    }).then(function (r) {
      ok.disabled = false;
      if (r.error) { msg.className = "err"; msg.textContent = "Enregistrement impossible, réessayez."; return; }
      md.close(); toast(dep ? "État des lieux de départ enregistré" : "État des lieux de retour enregistré");
      var h = hm.value === "" ? null : +hm.value, cur = lrMaint(l.bateau).h;
      if (h != null && lrFleet().indexOf(l.bateau) >= 0 && (cur == null || h > cur)) { var pt = {}; pt[l.bateau] = { h: h }; lrFleetSave(lrFleet(), pt); }
      (LREDL[l.id] = LREDL[l.id] || {})[sens] = { t: new Date().toISOString() };
      lrRefresh(); if (cb) setTimeout(cb, 200);
    }).catch(function () { ok.disabled = false; msg.className = "err"; msg.textContent = "Envoi impossible. Vérifiez la connexion et réessayez."; });
  };
}
function lrEdlView(l) {
  var md = modal("État des lieux · " + l.bateau), bx = md.bx;
  bx.appendChild(el("div", "mu", (l.locataire_nom ? l.locataire_nom + " · " : "") + dtTxt(l.debut) + " → " + hhmm(l.fin)));
  var W = el("div"); W.appendChild(skel(3)); bx.appendChild(W);
  sb.from("suivi_edl").select("*").eq("loc", l.id).then(function (r) {
    W.textContent = ""; var E = {}; (r.data || []).forEach(function (e) { E[e.sens] = e; });
    if (E.depart && E.retour) {
      var cmp = []; if (E.depart.carburant != null && E.retour.carburant != null) cmp.push("Carburant " + LR_FUEL[E.depart.carburant] + " → " + LR_FUEL[E.retour.carburant]);
      if (E.depart.heures != null && E.retour.heures != null) cmp.push("moteur " + (Math.round((E.retour.heures - E.depart.heures) * 10) / 10) + " h d'utilisation");
      if (cmp.length) W.appendChild(el("div", "card lr-cmp", cmp.join(" · ")));
    }
    var paths = []; ["depart", "retour"].forEach(function (s) { var e = E[s]; if (!e) return; (e.photos || []).forEach(function (p) { paths.push(p.p); }); if (e.signature) paths.push(e.signature); });
    var draw = function (urls) {
      ["depart", "retour"].forEach(function (s) {
        var e = E[s], c = el("div", "card lr-edl"); c.appendChild(el("b", "lr-edlt", s === "depart" ? "Départ" : "Retour"));
        if (!e) { c.appendChild(el("div", "mu", "Pas encore fait.")); W.appendChild(c); return; }
        c.appendChild(el("div", "mu", "Fait le " + dtTxt(e.t)));
        var li = [["Carburant", e.carburant != null ? LR_FUEL[e.carburant] : "—"], ["Heures moteur", e.heures != null ? e.heures + " h" : "—"]];
        if (s === "depart") li.push(["Permis vu", e.permis_vu ? "Oui" : "Non"], ["Pièce d'identité vue", e.identite_vue ? "Oui" : "Non"], ["Caution reçue", e.caution_recue ? "Oui" + (e.caution ? " · " + chf(e.caution) : "") : "Non"]);
        var tb = el("div", "lr-kv"); li.forEach(function (x) { tb.appendChild(el("span", 0, x[0])); tb.appendChild(el("b", 0, x[1])); }); c.appendChild(tb);
        if (e.remarques) { c.appendChild(el("div", "l", "Remarques")); c.appendChild(el("p", "lo-ds", e.remarques)); }
        if ((e.photos || []).length) { var st = el("div", "lr-shots v"); e.photos.forEach(function (p) { var f = el("figure"), im = el("img"); im.alt = p.c; im.loading = "lazy"; im.src = urls[p.p] || ""; im.onclick = function () { if (im.src) window.open(im.src, "_blank"); }; f.appendChild(im); f.appendChild(el("figcaption", 0, p.c)); st.appendChild(f); }); c.appendChild(st); }
        if (e.signature && urls[e.signature]) { var sg = el("img", "lr-sigimg"); sg.alt = "Signature"; sg.src = urls[e.signature]; c.appendChild(sg); }
        c.appendChild(el("div", "mu", "Signé par " + (e.signataire || "le locataire")));
        W.appendChild(c);
      });
      var dl = (LREDL[l.id] || {}); if (!dl.retour && dl.depart && l.statut !== "attente") { var go = el("button", "btn", "Faire l'état des lieux de retour"); go.type = "button"; go.onclick = function () { md.close(); lrEdl(l, "retour"); }; W.appendChild(go); }
    };
    if (!paths.length) { draw({}); return; }
    sb.storage.from("prives").createSignedUrls(paths, 3600).then(function (q) { var U = {}; (q.data || []).forEach(function (x) { if (x.signedUrl) U[x.path] = x.signedUrl; }); draw(U); });
  });
}
/* ===== volet 3 loueur : statistiques, avis, briefing, équipe ===== */
var LRUID = null, LRAV = [];
function lrIsTeam() { return LRUID && uid && LRUID !== uid; }
/* --- retour prédit : au rythme actuel, à quelle heure le bateau sera-t-il au port ? --- */
function etaCalc(P, pla, plo) {
  if (!P || P.length < 2 || pla == null) return null; var p = P[P.length - 1]; if (Date.now() - ts(p.t) > 18e5) return null;
  var d = km(p.la, p.lo, pla, plo); if (d < 0.3) return { at: Date.now(), d: d, v: 0 };
  var sum = 0, tm = 0; for (var i = 1; i < P.length; i++) { var k = km(P[i - 1].la, P[i - 1].lo, P[i].la, P[i].lo), dt = (ts(P[i].t) - ts(P[i - 1].t)) / 36e5; if (dt > 0 && dt < 0.5) { var v = k / dt; if (v > 2 && v < 80) { sum += k; tm += dt; } } }
  var vv = Math.max(4, tm > 0.05 ? sum / tm : 10); return { at: Date.now() + d / vv * 36e5, d: d, v: vv };
}
function lrEta(l) { var e = etaCalc(LRP[l.id], l.port_la, l.port_lo); if (e) e.late = Math.round((e.at - ts(l.fin)) / 6e4); return e; }
/* --- filet de sécurité du lac : membres sur l'eau (pavillon hissé) près d'un bateau loué --- */
function lrNear(la, lo, r) { if (la == null || typeof O === "undefined") return []; var lim = Date.now() - 2 * 36e5; return (O || []).filter(function (o) { return o.lat != null && o.id !== uid && ts(o.maj) > lim && km(la, lo, o.lat, o.lon) <= (r || 5); }); }
function lrPos(l) { var P = LRP[l.id] || [], p = P[P.length - 1]; return p ? [p.la, p.lo] : l.port_la != null ? [l.port_la, l.port_lo] : null; }
var LR_AIDE = ["Ne répond plus", "Semble en panne", "Hors zone et injoignable", "Autre urgence"], LRAIDE = null;
function lrAideUI(c, l) {
  var ps = lrPos(l), n = ps ? lrNear(ps[0], ps[1]).length : 0;
  c.appendChild(el("div", "lr-filet" + (n ? " ok" : ""), n ? "Filet de sécurité : " + n + (n > 1 ? " plaisanciers Nauticonnect sur l'eau" : " plaisancier Nauticonnect sur l'eau") + " à moins de 5 km" : "Filet de sécurité : aucun membre sur l'eau à proximité pour l'instant"));
  var b = el("button", "btn g lr-aide", LRAIDE === l.id ? "Choisir la raison de l'alerte" : "Alerter les plaisanciers proches"); b.type = "button";
  b.onclick = function () { LRAIDE = LRAIDE === l.id ? null : l.id; lrRender(); }; c.appendChild(b);
  if (LRAIDE !== l.id) return;
  var g = el("div", "lr-rapg");
  LR_AIDE.forEach(function (m) { var x = el("button", "btn g", m); x.type = "button"; x.onclick = function () {
    if (!x.dataset.ok) { x.dataset.ok = "1"; x.textContent = "Toucher encore : envoyer « " + m + " »"; setTimeout(function () { if (x.isConnected) { delete x.dataset.ok; x.textContent = m; } }, 4000); return; }
    x.disabled = true;
    sb.rpc("lr_aide", { l: l.id, motif: m }).then(function (r) { x.disabled = false; if (r.error) { toast(/aucune position/.test(r.error.message) ? "Pas de position connue pour ce bateau." : "Alerte impossible, réessayez."); return; }
      LRAIDE = null; toast(n ? "Alerte envoyée : " + n + (n > 1 ? " plaisanciers proches prévenus en premier, puis tous les membres." : " plaisancier proche prévenu en premier, puis tous les membres.") : "Alerte envoyée à tous les membres Nauticonnect.", 6000); lrRender(); });
  }; g.appendChild(x); });
  g.appendChild(el("div", "mu", "L'alerte apparaît dans SOS avec la dernière position du bateau. Les membres sur l'eau à moins de 5 km reçoivent une notification avec leur distance, puis tous les membres qui ont activé les alertes SOS. En cas de danger pour des personnes, appelez aussi le 112."));
  c.appendChild(g);
}
/* --- consignes par défaut (briefing du locataire) --- */
var LR_CONS0 = ["Un gilet de sauvetage à bord pour chaque personne.", "Restez dans la zone autorisée par le loueur.", "Ralentissez près des rives, des ports et des baigneurs.", "Pas d'alcool pour la personne qui conduit.", "Vent qui se lève ou orage : rentrez au port sans attendre.", "Rentrez à l'heure prévue."];
function lrConsList(t) { var x = String(t || "").split(/\n+/).map(function (s) { return s.replace(/^[-•*\s]+/, "").trim(); }).filter(Boolean); return x.length ? x : LR_CONS0; }
/* --- statistiques --- */
var LRST_P = 30;
$("lrStats").addEventListener("toggle", function () { if (this.open) lrStatsDraw(); });
function lrStatsDraw() {
  var W = $("lrStatsB"); if (!W || !LOUEUR) return; W.textContent = "";
  var ch = el("div", "chips");
  [[7, "7 jours"], [30, "30 jours"], ["s", "Saison"], ["a", "Année"]].forEach(function (k) { var b = el("button", LRST_P === k[0] ? "on" : "", k[1]); b.type = "button"; b.onclick = function () { LRST_P = k[0]; lrStatsDraw(); }; ch.appendChild(b); });
  W.appendChild(ch);
  var now = new Date(), since = LRST_P === "s" ? new Date(now.getFullYear(), 3, 1) : LRST_P === "a" ? new Date(now.getFullYear(), 0, 1) : new Date(Date.now() - LRST_P * 864e5);
  if (LRST_P === "s" && since > now) since = new Date(now.getFullYear() - 1, 3, 1);
  var box = el("div"); box.appendChild(el("p", "mu", "Calcul…")); W.appendChild(box);
  sb.from("suivi_loc").select("id,bateau,debut,fin,statut,prix,locataire_nom").eq("loueur", LRUID).gte("debut", since.toISOString()).lte("debut", now.toISOString()).neq("statut", "annulee").order("debut").limit(2000).then(function (r) {
    var L = r.data || []; box.textContent = "";
    var days = Math.max(1, Math.round((now - since) / 864e5)), B = {}, wd = [0, 0, 0, 0, 0, 0, 0], H = 0, CA = 0;
    lrFleet().forEach(function (n) { B[n] = { n: n, k: 0, h: 0, ca: 0 }; });
    L.forEach(function (l) { var h = Math.max(0, (Math.min(ts(l.fin), Date.now()) - ts(l.debut)) / 36e5), b = B[l.bateau] = B[l.bateau] || { n: l.bateau, k: 0, h: 0, ca: 0 }; b.k++; b.h += h; b.ca += +l.prix || 0; H += h; CA += +l.prix || 0; wd[new Date(l.debut).getDay()]++; });
    var nb = lrFleet().length || Object.keys(B).length || 1, occ = Math.round(H / (nb * days * 10) * 100);
    var note = LRAV.length ? Math.round(LRAV.reduce(function (s, a) { return s + a.note; }, 0) / LRAV.length * 10) / 10 : null;
    var st = el("div", "lr-stats");
    [["Locations", String(L.length)], ["Heures en mer", String(Math.round(H))], ["Chiffre d'affaires", CA ? Math.round(CA).toLocaleString("fr-CH") + " CHF" : "—"], ["Occupation", occ + " %"]].forEach(function (x) { var b = el("div", "lr-stat"); b.appendChild(el("b", 0, x[1])); b.appendChild(el("span", 0, x[0])); st.appendChild(b); });
    box.appendChild(st);
    if (!L.length) { box.appendChild(el("p", "mu", "Aucune location sur cette période.")); }
    else {
      var JN = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], bi = wd.indexOf(Math.max.apply(0, wd));
      box.appendChild(el("p", "mu", "Meilleur jour : le " + JN[bi] + " (" + wd[bi] + " location" + (wd[bi] > 1 ? "s" : "") + ")" + (note != null ? " · note moyenne " + note + "/5 (" + LRAV.length + " avis)" : "")));
      var tb = el("div", "lr-sttab"); tb.appendChild(el("span", "h", "Bateau")); tb.appendChild(el("span", "h", "Loc.")); tb.appendChild(el("span", "h", "Heures")); tb.appendChild(el("span", "h", "Occup.")); tb.appendChild(el("span", "h", "CHF"));
      Object.keys(B).map(function (k) { return B[k]; }).sort(function (a, b) { return b.h - a.h; }).forEach(function (b) {
        var o = Math.round(b.h / (days * 10) * 100);
        tb.appendChild(el("span", "n", b.n)); tb.appendChild(el("span", 0, String(b.k))); tb.appendChild(el("span", 0, String(Math.round(b.h)))); var ob = el("span", "lr-occ"); var bar = el("i"); bar.style.width = Math.min(100, o) + "%"; ob.appendChild(bar); ob.appendChild(el("em", 0, o + " %")); tb.appendChild(ob); tb.appendChild(el("span", 0, b.ca ? Math.round(b.ca).toLocaleString("fr-CH") : "—"));
      });
      box.appendChild(tb);
      box.appendChild(el("div", "mu lr-stn", "Occupation calculée sur 10 h par jour et par bateau. Chiffre d'affaires : prix saisis à la création des locations."));
    }
    var ex = el("button", "btn g", "Exporter pour la comptabilité (Excel)"); ex.type = "button"; ex.style.marginTop = "10px"; ex.onclick = function () { lrExport(L, since); }; box.appendChild(ex);
  });
}
function lrExport(L, since) {
  if (!L.length) { toast("Aucune location à exporter sur cette période."); return; }
  var ids = L.map(function (l) { return l.id; }), E = {};
  var parts = []; for (var i = 0; i < ids.length; i += 150) parts.push(ids.slice(i, i + 150));
  Promise.all(parts.map(function (p) { return sb.from("suivi_edl").select("loc,sens,carburant,heures,caution").in("loc", p); })).then(function (rs) {
    rs.forEach(function (r) { (r.data || []).forEach(function (e) { (E[e.loc] = E[e.loc] || {})[e.sens] = e; }); });
    var q = function (v) { v = v == null ? "" : String(v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var d2 = function (t) { var d = new Date(t); return d.toLocaleDateString("fr-CH") + " " + d.toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" }); };
    var rows = [["Date début", "Date fin", "Bateau", "Locataire", "Durée (h)", "Prix (CHF)", "Statut", "Caution (CHF)", "Carburant départ", "Carburant retour", "Moteur départ (h)", "Moteur retour (h)"]];
    L.forEach(function (l) { var e = E[l.id] || {}, dp = e.depart || {}, rt = e.retour || {};
      rows.push([d2(l.debut), d2(l.fin), l.bateau, l.locataire_nom || "", (Math.round((ts(l.fin) - ts(l.debut)) / 36e5 * 10) / 10).toString().replace(".", ","), l.prix != null ? String(l.prix).replace(".", ",") : "", LRST[l.statut] || l.statut, dp.caution != null ? String(dp.caution).replace(".", ",") : "", dp.carburant != null ? LR_FUEL[dp.carburant] : "", rt.carburant != null ? LR_FUEL[rt.carburant] : "", dp.heures != null ? String(dp.heures).replace(".", ",") : "", rt.heures != null ? String(rt.heures).replace(".", ",") : ""]); });
    var csv = "﻿" + rows.map(function (r) { return r.map(q).join(";"); }).join("\r\n");
    var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = "nauticonnect-locations-" + since.toISOString().slice(0, 10) + "-au-" + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); setTimeout(function () { a.remove(); }, 1000);
    toast("Fichier téléchargé : il s'ouvre dans Excel.");
  });
}
/* --- avis clients (côté loueur) --- */
function lrAvisLoad(cb) { sb.from("loc_avis").select("loc,nom,note,texte,t").eq("loueur", LRUID).order("t", { ascending: false }).limit(100).then(function (r) { LRAV = r.data || []; if (cb) cb(); }); }
function lrAvisDraw() {
  var W = $("lrAvisB"), S = $("lrAvisSum"); if (!W) return; W.textContent = "";
  if (!LRAV.length) { if (S) S.textContent = "Pas encore d'avis"; W.appendChild(el("p", "mu", "À la fin de chaque location, vos clients peuvent vous noter. La note moyenne s'affiche sur vos annonces dans Location.")); return; }
  var m = Math.round(LRAV.reduce(function (s, a) { return s + a.note; }, 0) / LRAV.length * 10) / 10; if (S) S.textContent = m + "/5 · " + LRAV.length + " avis";
  LRAV.slice(0, 20).forEach(function (a) { var c = el("div", "lr-av"); var h = el("div", "lr-avh"); h.appendChild(lrStars(a.note)); h.appendChild(el("b", 0, (a.nom || "Client").split(" ")[0])); h.appendChild(el("span", "mu", ago(a.t))); c.appendChild(h); if (a.texte) c.appendChild(el("p", 0, a.texte)); W.appendChild(c); });
}
function lrStars(n) { var w = el("span", "stars"); w.setAttribute("aria-label", n + " sur 5"); for (var i = 1; i <= 5; i++) w.appendChild(el("i", i <= n ? "on" : "")); return w; }
/* --- équipe --- */
function lrTeamDraw() {
  var W = $("lrTeamB"); if (!W) return; W.textContent = "";
  if (lrIsTeam()) {
    W.appendChild(el("p", "mu", "Vous faites partie de l'équipe de " + (LOUEUR.nom || "ce loueur") + ". Vous voyez et gérez sa flotte, et recevez ses alertes."));
    var q = el("button", "btn g", "Quitter l'équipe"); q.type = "button"; q.onclick = function () { if (!confirm("Quitter cette équipe ? Vous n'aurez plus accès à la flotte.")) return; sb.from("loueur_equipe").delete().eq("loueur", LRUID).eq("membre", uid).then(function () { toast("Vous avez quitté l'équipe"); LRUID = null; LOUEUR = null; lrLoad(); location.hash = "profil"; }); };
    W.appendChild(q); return;
  }
  W.appendChild(el("p", "mu", "Vos employés voient la flotte, créent les locations, font les états des lieux et reçoivent les alertes. Chacun utilise son propre compte Nauticonnect."));
  var li = el("div"); W.appendChild(li);
  sb.from("loueur_equipe").select("membre,nom,t").eq("loueur", LRUID).then(function (r) {
    var M = r.data || []; if (!M.length) li.appendChild(el("p", "mu", "Personne dans l'équipe pour l'instant."));
    M.forEach(function (m) { var row = el("div", "lr-fl lr-tm1"); var t = el("div", "lr-flt"); t.appendChild(el("b", 0, m.nom || "Membre")); var x = el("button", "linkb", "Retirer"); x.type = "button"; x.onclick = function () { if (!confirm("Retirer " + (m.nom || "ce membre") + " de l'équipe ?")) return; sb.from("loueur_equipe").delete().eq("loueur", LRUID).eq("membre", m.membre).then(function () { lrTeamDraw(); }); }; t.appendChild(x); row.appendChild(t); row.appendChild(el("div", "mu", "Depuis le " + new Date(m.t).toLocaleDateString("fr-CH"))); li.appendChild(row); });
  });
  var cb = el("div"); W.appendChild(cb);
  var inv = el("button", "btn", "Inviter un employé"); inv.type = "button"; inv.style.marginTop = "10px"; W.appendChild(inv);
  inv.onclick = function () { inv.disabled = true; sb.rpc("equipe_code").then(function (r) { inv.disabled = false; if (r.error) { toast("Invitation impossible."); return; }
    cb.textContent = ""; var c = el("div", "card lr-inv"); c.appendChild(el("div", "mu", "Code d'invitation, valable 7 jours :")); c.appendChild(el("div", "lr-code", r.data));
    c.appendChild(el("div", "mu", "Votre employé ouvre Nauticonnect avec son compte, va dans Profil › « J'ai un code d'équipe loueur », puis tape ce code."));
    var t = "Rejoins l'équipe " + (LOUEUR.nom || "") + " sur Nauticonnect : ouvre https://nauticonnect.ch/#loueur avec ton compte (ou Profil › J'ai un code d'équipe loueur) et entre le code " + r.data;
    var sh = el("button", "btn g", "Envoyer le code"); sh.type = "button"; sh.onclick = function () { if (navigator.share) navigator.share({ text: t }).catch(function () {}); else { try { navigator.clipboard.writeText(t); toast("Message copié"); } catch (e) {} } }; c.appendChild(sh);
    cb.appendChild(c); }); };
}
/* rejoindre une équipe (depuis l'Espace loueur quand on n'est pas loueur) */
function lrJoinUI() {
  var no = $("lrNo"); if (!no || $("lrJoin")) return;
  var w = el("div", "lr-join"); w.id = "lrJoin"; w.appendChild(el("b", 0, "Vous avez un code d'équipe ?"));
  var i = el("input", "f"); i.maxLength = 6; i.placeholder = "Code à 6 caractères"; i.style.textTransform = "uppercase"; w.appendChild(i);
  var b = el("button", "btn", "Rejoindre l'équipe"); b.type = "button"; w.appendChild(b);
  b.onclick = function () { if (!requireProfile(null, "Pour rejoindre une équipe de loueur, créez votre compte gratuit.")) return; var v = i.value.trim().toUpperCase(); if (v.length !== 6) { toast("Le code fait 6 caractères."); return; }
    b.disabled = true; sb.rpc("equipe_rejoindre", { c: v }).then(function (r) { b.disabled = false; if (r.error) { toast(/soi/.test(r.error.message) ? "C'est votre propre code." : "Code inconnu ou expiré."); return; } toast("Bienvenue dans l'équipe " + (r.data || "")); lrLoad(); }); };
  no.appendChild(w);
}
var LROPEN = {}, LRPB = {};
/* ===== liste des locations : En cours · Aujourd'hui · Programmées (constats, signature, paiement) ===== */
var LRROWT = "";
function lrDayLbl(t) { var d0 = lrDay0(Date.now()).getTime(), d = lrDay0(t).getTime(); if (d === d0) return "Aujourd'hui"; if (d === d0 + 864e5) return "Demain"; var s2 = new Date(t).toLocaleDateString("fr-CH", { weekday: "long", day: "numeric", month: "long" }); return s2.charAt(0).toUpperCase() + s2.slice(1); }
var LRROWMD = null, LRROWID = null;
function lrRowOpen(id) {
  var c = $("lrc-" + id); if (!c) return; c.open = true; LROPEN[id] = true;
  if (LRROWMD) LRROWMD.close();
  var l = LRL.filter(function (x) { return x.id === id; })[0];
  LRROWID = id; LRROWMD = modal(l ? (l.locataire_nom ? l.locataire_nom + " · " : "") + l.bateau : "Location", function () { LRROWMD = null; LRROWID = null; lrRender(); });
  LRROWMD.bx.appendChild(c);
}
/* après une action (terminer, annuler, horaires…), la fenêtre ouverte se met à jour ou se ferme */
function lrRowSync() {
  if (!LRROWMD || !LRROWID) return;
  var l = LRL.filter(function (x) { return x.id === LRROWID; })[0], c = $("lrc-" + LRROWID);
  if (!l || !c || l.statut === "terminee" || l.statut === "annulee") { var m = LRROWMD; LRROWMD = null; LRROWID = null; m.close(); if (l) toast(l.statut === "annulee" ? "Location annulée" : "Location terminée"); return; }
  var old = LRROWMD.bx.querySelector("details.lrit"); c.open = true; if (old) old.replaceWith(c); else LRROWMD.bx.appendChild(c);
}
function lrRowsDraw() {
  var W = $("lrRows"); if (!W) return; W.textContent = "";
  var now = Date.now(), end0 = lrDay0(now).getTime() + 864e5;
  var G = { cours: LRL.filter(function (l) { return l.statut === "en_cours" || l.statut === "stoppee"; }).sort(function (a, b) { return ts(a.fin) - ts(b.fin); }),
    jour: LRL.filter(function (l) { return l.statut === "attente" && ts(l.debut) < end0; }).sort(function (a, b) { return ts(a.debut) - ts(b.debut); }),
    prog: LRL.filter(function (l) { return l.statut === "attente" && ts(l.debut) >= end0; }).sort(function (a, b) { return ts(a.debut) - ts(b.debut); }) };
  if (!LRROWT || (!G[LRROWT].length && LRROWT !== "prog")) LRROWT = G.cours.length ? "cours" : G.jour.length ? "jour" : "prog";
  var h = el("div", "lr-rhd"); h.appendChild(el("h2", 0, "Locations")); W.appendChild(h);
  var tb = el("div", "lr-rtabs");
  [["cours", "En cours"], ["jour", "Aujourd'hui"], ["prog", "Programmées"]].forEach(function (t) { var b = el("button", t[0] === LRROWT ? "on" : ""); b.type = "button"; b.appendChild(document.createTextNode(t[1])); if (G[t[0]].length) b.appendChild(el("i", 0, String(G[t[0]].length))); b.onclick = function () { LRROWT = t[0]; lrRowsDraw(); }; tb.appendChild(b); });
  W.appendChild(tb);
  var R = G[LRROWT];
  if (!R.length) W.appendChild(el("p", "mu lr-r0", LRROWT === "cours" ? "Aucun bateau en mer." : LRROWT === "jour" ? "Plus de départ prévu aujourd'hui." : "Aucune location programmée. Créez-en une avec « + Nouvelle location »."));
  R.forEach(function (l) {
    var c = el("div", "lr-row"), ed = LREDL[l.id] || {}, live = l.statut !== "attente", st = live ? lrPlState(l) : null;
    var t = el("div", "lr-rt"), nm = el("b"); nm.appendChild(document.createTextNode(l.locataire_nom || "Client")); nm.appendChild(el("span", 0, " · " + l.bateau)); t.appendChild(nm);
    var pill;
    if (live) { if (st[0] === "pb") pill = el("span", "lr-rp no", st[1].charAt(0).toUpperCase() + st[1].slice(1)); else { var r = ts(l.fin) - now; pill = el("span", "lr-rp", lrDurTxt(Math.max(0, r))); } }
    else pill = el("span", "lr-rp g", LRROWT === "jour" ? "à " + hhmm(l.debut) : new Date(ts(l.debut)).toLocaleDateString("fr-CH", { weekday: "short", day: "numeric" }));
    t.appendChild(pill); c.appendChild(t);
    var ex = []; if (accList(l.acc).length) ex.push("+ " + accShort(l.acc)); if (l.sans_suivi) ex.push("sans suivi GPS");
    c.appendChild(el("div", "lr-rw", lrDayLbl(ts(l.debut)) + " · " + hhmm(l.debut) + " → " + hhmm(l.fin) + (ex.length ? " · " + ex.join(" · ") : "")));
    var A = el("div", "lr-ra");
    function act(cls, a, b2, fn) { var x = el("button", "lr-rb " + cls); x.type = "button"; x.appendChild(el("b", 0, a)); x.appendChild(el("small", 0, b2)); if (fn) x.onclick = function (e) { e.stopPropagation(); fn(); }; else x.disabled = true; A.appendChild(x); return x; }
    if (!live) act("todo", "Faire partir", ed.depart ? "✓ constat signé" : "constat + départ", function () { lrPartir(l); });
    else if (ed.depart) act("ok", "✓ Départ", "signé " + hhmm(ed.depart.t), function () { lrEdlView(l); });
    else act("off", "Parti", "sans constat", null);
    if (live) act("todo", "Faire rentrer", ed.retour ? "✓ constat signé" : "constat + fin", function () { lrRentrer(l); });
    else act("off", "Rentrer", "après départ", null);
    var pz = l.prix != null ? chf(l.prix) : "montant ?";
    var pb2 = act(l.paye ? "paid" : "pay", l.paye ? "✓ Payé" : "Non payé", pz, function () {
      pb2.disabled = true; var v = !l.paye;
      sb.from("suivi_loc").update({ paye: v, paye_t: v ? new Date().toISOString() : null }).eq("id", l.id).then(function (q) { pb2.disabled = false; if (q.error) { toast("Action impossible."); return; } l.paye = v; l.paye_t = v ? new Date().toISOString() : null; toast(v ? "Marqué payé" : "Marqué non payé"); lrRowsDraw(); });
    });
    c.appendChild(A);
    c.onclick = function () { lrRowOpen(l.id); };
    W.appendChild(c);
  });
  var td = LRL.filter(function (l) { return l.statut !== "annulee" && lrDay0(ts(l.debut)).getTime() === lrDay0(now).getTime(); });
  if (td.length) {
    var pd = td.filter(function (l) { return l.paye; }).length, du = td.filter(function (l) { return !l.paye; }), sm = du.reduce(function (a2, l) { return a2 + (+l.prix || 0); }, 0);
    var f = el("div", "lr-rsum"); f.appendChild(el("b", 0, "Aujourd'hui : ")); f.appendChild(document.createTextNode(pd + " payée" + (pd > 1 ? "s" : "") + " · " + du.length + " à encaisser")); if (sm) { f.appendChild(document.createTextNode(" (")); f.appendChild(el("b", 0, chf(sm))); f.appendChild(document.createTextNode(")")); } W.appendChild(f);
  }
  var hist = LRL.filter(function (l) { return l.statut === "terminee" || l.statut === "annulee"; });
  if (hist.length) { var hb = el("button", "linkb lr-rhist", "Historique · " + hist.length + " location" + (hist.length > 1 ? "s" : "") + " terminée" + (hist.length > 1 ? "s" : "")); hb.type = "button"; hb.onclick = function () { lrTab("hist"); var w = $("lrTabs"); setTimeout(function () { try { window.scrollTo({ top: w.getBoundingClientRect().bottom + window.pageYOffset - 60, behavior: "smooth" }); } catch (e) {} }, 40); }; W.appendChild(hb); }
}
function lrRender() {
  var L = $("lrList"); if (!L) return; L.textContent = ""; lrObDraw(); lrHero(); lrResaDraw(); lrBoard(); lrWx(); lrPlanDraw(); lrAvisDraw(); if ($("lrStats").open) lrStatsDraw(); lrTeamBanner();
  var act = LRL.filter(function (l) { return LRP[l.id] && LRP[l.id].length; });
  $("lrMapBox").hidden = !act.length;
  if (act.length) leafLoad(function () {
    var LF = window.L; LRMAP = leafMap("lrMapL", LRMAP); if (!LRMAP) return; var B = [], ports = {};
    act.forEach(function (l) {
      var P = LRP[l.id], ll = P.map(function (p) { return [p.la, p.lo]; }), p = P[P.length - 1], old = Date.now() - ts(p.t) > 18e5;
      LF.polyline(ll, { color: "#1F6F78", weight: 3, opacity: .6 }).addTo(LRMAP);
      LF.circleMarker([p.la, p.lo], { radius: 9, color: "#fff", weight: 2, fillColor: l.hors_zone || old || Date.now() > ts(l.fin) || l.statut === "stoppee" ? "#C0392B" : "#1F8A4C", fillOpacity: 1 }).addTo(LRMAP).bindTooltip(l.bateau + " · " + (l.hors_zone ? "hors zone" : Date.now() > ts(l.fin) ? "en retard" : old ? "sans nouvelles" : ago(p.t).replace("il y a ", "")), { permanent: true, direction: "top", offset: [0, -8], className: "lr-tip" + (l.hors_zone || old || Date.now() > ts(l.fin) ? " no" : "") });
      B = B.concat(ll);
      if (l.port_la != null) { if (!ports[l.port_nom]) { ports[l.port_nom] = 1; LF.marker([l.port_la, l.port_lo]).addTo(LRMAP).bindTooltip("Port de retour : " + l.port_nom); B.push([l.port_la, l.port_lo]); } var zk = l.port_nom + "|" + l.zone_km; if (l.zone_km && !ports[zk]) { ports[zk] = 1; LF.circle([l.port_la, l.port_lo], { radius: l.zone_km * 1000, color: "#E0A100", weight: 2, fill: false, dashArray: "6 6" }).addTo(LRMAP); } }
    });
    if (B.length) LRMAP.fitBounds(B, { padding: [30, 30], maxZoom: 15 });
  });
  if (!LRL.length) { L.appendChild(el("p", "mu", "Aucune location pour l'instant. Touchez « Nouvelle location » en bas de l'écran.")); var HB1 = $("lrHistB"); if (HB1) { HB1.textContent = ""; HB1.appendChild(el("p", "mu", "Aucune location terminée pour l'instant.")); } lrRowsDraw(); return; }
  var HD = el("details", "card acc lr-hist"), HB = el("div"); HD.open = !!LROPEN.hist; HD.addEventListener("toggle", function () { LROPEN.hist = HD.open; });
  var hs = el("summary"); hs.appendChild(el("b", 0, "Historique")); hs.appendChild(el("span", "mu", "Locations terminées ou annulées")); HD.appendChild(hs); HD.appendChild(HB);
  var hist = LRL.filter(function (l) { return l.statut === "terminee" || l.statut === "annulee"; });
  LRL.forEach(function (l) {
    var ended = l.statut === "terminee" || l.statut === "annulee", live = l.statut === "en_cours" || l.statut === "stoppee";
    var P = LRP[l.id] || [], p = P[P.length - 1];
    var lE = l.statut === "en_cours" ? lrEta(l) : null, lb = lrBat(l), pb = live && ((lE && lE.late > 10 && ts(l.fin) - Date.now() < 60 * 6e4) || Date.now() > ts(l.fin) || l.hors_zone || (!l.sans_suivi && (!p || Date.now() - ts(p.t) > 18e5)) || (l.rappel_t && !l.rappel_vu) || (lb != null && lb <= 15));
    if (pb && !LRPB[l.id]) delete LROPEN[l.id]; LRPB[l.id] = !!pb; /* nouveau problème : le volet se rouvre */
    var c = el("details", "card acc lrit lr-" + l.statut); c.id = "lrc-" + l.id;
    c.open = LROPEN[l.id] != null ? LROPEN[l.id] : !!pb;
    c.addEventListener("toggle", function () { LROPEN[l.id] = c.open; });
    var sm = el("summary"), st = el("span", "lr-sm"), tx = el("span", "lr-bt");
    st.appendChild(el("span", "lr-dot " + (ended ? "" : l.statut === "attente" ? "wait" : pb ? "no" : "ok")));
    tx.appendChild(el("b", 0, l.bateau)); tx.appendChild(el("small", 0, l.statut === "attente" ? "Départ à " + hhmm(l.debut) + " · en attente" : ended ? dtTxt(l.debut) + (l.locataire_nom ? " · " + l.locataire_nom : "") : (l.locataire_nom || "Locataire") + (l.statut === "stoppee" ? " · partage arrêté" : "")));
    if (accList(l.acc).length) tx.appendChild(el("small", "lr-accl", "+ " + accShort(l.acc)));
    st.appendChild(tx);
    var pbTxt = !live ? "" : l.hors_zone ? "Hors zone" : l.statut === "stoppee" ? "Partage arrêté" : Date.now() > ts(l.fin) ? "" : !l.sans_suivi && (!p || Date.now() - ts(p.t) > 18e5) ? "Sans nouvelles" : "";
    if (live && l.sans_suivi) tx.appendChild(el("small", "lr-ss", "sans suivi GPS"));
    if (pbTxt) st.appendChild(el("span", "lr-pill no", pbTxt));
    else if (live) { var lx = lrLeft(l.fin), lt = el("span", "lr-left " + lx.c, lx.t); lt.dataset.fin = l.fin; st.appendChild(lt); }
    else st.appendChild(el("span", "lr-left" + (l.statut === "attente" ? " wait" : ""), l.statut === "attente" ? "Retour " + hhmm(l.fin) : LRST[l.statut] || l.statut));
    sm.appendChild(st); c.appendChild(sm);
    var bd = el("div", "lr-body");
    var hd = el("div", "lr-hd"); hd.appendChild(el("span", "mu", dtTxt(l.debut) + " → " + hhmm(l.fin) + (l.locataire_nom ? " · " + l.locataire_nom : ""))); hd.appendChild(el("span", "lr-st", l.sans_suivi && l.statut === "en_cours" ? "En mer · sans suivi" : LRST[l.statut] || l.statut)); bd.appendChild(hd);
    if (live) {
      var lx2 = lrLeft(l.fin), lt2 = el("div", "sv-tm lr-tm " + lx2.c, lx2.t); lt2.dataset.fin = l.fin; bd.appendChild(lt2);
      if (p) { var late = Date.now() - ts(p.t) > 18e5; bd.appendChild(el("div", late ? "err" : "okm", "Dernière position " + ago(p.t) + (p.acc ? " · précision " + Math.round(p.acc) + " m" : "") + (p.bat != null ? " · batterie " + p.bat + " %" : ""))); }
      else if (l.sans_suivi) bd.appendChild(el("div", "mu", "Départ sans suivi GPS : pas de position, l'alerte de retard reste active."));
      else bd.appendChild(el("div", "err", "Pas encore de position reçue."));
      if (lb != null && lb <= 15) bd.appendChild(el("div", "err", "Batterie faible : appelez le locataire avant de perdre le contact."));
      if (l.hors_zone) bd.appendChild(el("div", "err", "Hors de la zone autorisée (" + l.zone_km + " km autour de " + l.port_nom + ")."));
      if (l.port_nom) bd.appendChild(el("div", "mu", "Retour : " + l.port_nom + (l.zone_km ? " · zone " + l.zone_km + " km" : "")));
      var et = l.statut === "en_cours" ? lrEta(l) : null;
      if (et && (et.late > 0 || ts(l.fin) - Date.now() < 90 * 6e4)) bd.appendChild(el("div", et.late > 5 ? "err" : "okm", "Retour estimé vers " + hhmm(et.at) + (et.late > 5 ? " (" + et.late + " min de retard au rythme actuel)" : ", à l'heure") + " · " + (et.d < 1 ? Math.round(et.d * 1000) + " m" : et.d.toFixed(1) + " km") + " du port"));
      if (l.rappel_t) bd.appendChild(el("div", l.rappel_vu ? "okm" : "err", "Rappel envoyé à " + hhmm(l.rappel_t) + (l.rappel_vu ? " · vu par le locataire à " + hhmm(l.rappel_vu) : " · pas encore vu par le locataire")));
      if (l.statut === "en_cours") lrRapUI(bd, l);
      lrAideUI(bd, l);
    }
    var ed = LREDL[l.id] || {};
    if (l.prix != null || l.briefing_t) bd.appendChild(el("div", "mu", [l.prix != null ? "Prix : " + chf(l.prix) : "", l.briefing_t ? "Consignes lues à " + hhmm(l.briefing_t) : ""].filter(Boolean).join(" · ")));
    if (l.statut === "terminee" && !ed.depart && !ed.retour) bd.appendChild(el("div", "mu lr-edls", "État des lieux : non fait"));
    else if (l.statut !== "annulee") bd.appendChild(el("div", "mu lr-edls", "État des lieux : départ " + (ed.depart ? "fait à " + hhmm(ed.depart.t) : l.statut === "terminee" ? "non fait" : "à faire") + " · retour " + (ed.retour ? "fait à " + hhmm(ed.retour.t) : l.statut === "attente" ? "après la sortie" : l.statut === "terminee" ? "non fait" : "à faire")));
    var row = el("div", "lr-acts"), more = el("div", "lr-acts lr-more"), tgt = row; more.hidden = true;
    function bt(txt, cls, fn) { var b = el("button", "btn sm" + (cls ? " " + cls : ""), txt); b.type = "button"; b.onclick = fn; tgt.appendChild(b); return b; }
    /* l'action de l'étape en cours, bien visible */
    if (l.statut === "attente") bt("Faire partir", "main", function () { lrPartir(l); });
    else if (live) bt("Faire rentrer", "main", function () { lrRentrer(l); });
    if (ed.depart || ed.retour) bt("Voir l'état des lieux", "g", function () { lrEdlView(l); });
    if (ended) { if (p || ended) bt("Trajet", "g", function () { lrTrajet(l); }); var sup = bt("Supprimer", "g", function () { sup.disabled = true; sup.textContent = "Suppression…"; edlPurge(l.id).then(function () { return sb.from("suivi_loc").delete().eq("id", l.id); }).then(function (r) { if (r && r.error) { sup.disabled = false; sup.textContent = "Supprimer"; toast("Suppression impossible, réessayez."); return; } LRL = LRL.filter(function (x) { return x.id !== l.id; }); var cc = $("lrc-" + l.id); if (cc) cc.remove(); toast("Location supprimée"); lrRefresh(); }); }); }
    /* le reste dans « Plus » */
    if (!ended) {
      tgt = more;
      bt("QR code", "g", function () { lrQr(l); });
      bt("Modifier les horaires", "g", function () { lrHoraire(l); });
      if (l.client_tel) { var tc = el("a", "btn g sm", "Appeler le client"); tc.href = "tel:" + l.client_tel.replace(/[^0-9+]/g, ""); more.appendChild(tc); }
      if (p) { bt("Trajet", "g", function () { lrTrajet(l); }); var a = el("a", "btn g sm", "Ouvrir dans Maps"); a.href = "https://www.google.com/maps/search/?api=1&query=" + p.la + "," + p.lo; a.target = "_blank"; a.rel = "noopener"; more.appendChild(a); }
      bt(l.statut === "attente" ? "Annuler la location" : "Terminer sans constat", "g", function () {
        sb.from("suivi_loc").update({ statut: l.statut === "attente" ? "annulee" : "terminee" }).eq("id", l.id).then(function (r) { if (r.error) toast("Action impossible."); lrRefresh(); });
      });
      tgt = row; var mb = bt("Plus ▾", "g", function () { more.hidden = !more.hidden; mb.textContent = more.hidden ? "Plus ▾" : "Moins ▴"; });
    }
    bd.appendChild(row); bd.appendChild(more); c.appendChild(bd);
    if (ended) HB.appendChild(c); else L.appendChild(c);
  });
  var HB0 = $("lrHistB"); if (HB0) { HB0.textContent = ""; if (hist.length) { HD.open = true; HB0.appendChild(HD); } else HB0.appendChild(el("p", "mu", "Aucune location terminée pour l'instant.")); }
  lrRowsDraw(); lrRowSync();
}
$("lrAdd").onclick = function () {
  var m = $("lrMsg"); m.className = "err"; m.textContent = "";
  var b = ($("lrBatSel").value || $("lrBat").value).trim(), d = new Date($("lrDeb").value), f = new Date($("lrFin").value);
  if (!b) { m.textContent = "Indiquez le nom du bateau."; return; }
  if (isNaN(d) || isNaN(f) || f <= d) { m.textContent = "Vérifiez les heures : le retour doit être après le départ."; return; }
  if (lrFleet().indexOf(b) >= 0 && lrMaint(b).rep) { m.textContent = "Ce bateau est en réparation. Retirez ce statut dans Ma flotte › Entretien pour le louer."; return; }
  var cf = lrConflict(b, d.getTime(), f.getTime()); if (cf) { m.textContent = "Ce bateau est déjà réservé " + dtTxt(cf.debut) + " → " + hhmm(cf.fin) + (cf.locataire_nom ? " (" + cf.locataire_nom + ")" : "") + ". Choisissez d'autres heures."; return; }
  var btn = $("lrAdd"); btn.disabled = true;
  (function go(n) {
    var ach = LRACCP ? LRACCP.get() : [], row = { client_tel: $("lrCliT").value.trim().slice(0, 25) || null, locataire_nom: $("lrCli").value.trim().slice(0, 40) || null, loueur: LRUID, bateau: b, debut: d.toISOString(), fin: f.toISOString(), code: lrCode(), port_nom: "", prix: $("lrPrix").value === "" ? null : Math.max(0, +$("lrPrix").value), acc: ach.length ? ach : null };
    Object.assign(row, lrLocPZ(b));
    sb.from("suivi_loc").insert(row).select().single().then(function (r) {
      if (r.error && n < 3) return go(n + 1);
      btn.disabled = false; if (r.error) { m.textContent = "Création impossible, réessayez."; return; }
      $("lrBat").value = ""; $("lrPrix").value = ""; $("lrCli").value = ""; $("lrCliT").value = ""; if (LRNEWMD) LRNEWMD.close(); lrRefresh(); lrQr(r.data);
      if (!$("lrBatSel").value && b && lrFleet().indexOf(b) < 0 && lrFleet().length < 40) lrFleetSave(lrFleet().concat([b])); /* un nouveau nom tapé rejoint la flotte */
    });
  })(0);
};

/* ----- côté locataire ----- */
/* lecteur de QR code intégré : la caméra du téléphone, sans passer par Chrome */
function qrParse(t) { t = String(t || "").trim(); var m = t.match(/suivi=([A-Za-z0-9]{6})/); if (m) return m[1].toUpperCase(); return /^[A-Za-z0-9]{6}$/.test(t) ? t.toUpperCase() : ""; }
function qrScan(done) {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { toast("Caméra indisponible sur ce téléphone : tapez le code."); return; }
  var md = modal("Scanner le QR code"), bx = md.bx, stream = null, stop = false, det = null, cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
  bx.appendChild(el("p", "mu", "Visez le QR code que vous montre le loueur."));
  var v = document.createElement("video"); v.setAttribute("playsinline", ""); v.muted = true; v.className = "qr-vid"; bx.appendChild(v);
  var st = el("div", "mu", "Ouverture de la caméra…"); bx.appendChild(st);
  var oldClose = md.close; md.close = function () { stop = true; if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); oldClose(); };
  bx.parentNode.onclick = function (e) { if (e.target === bx.parentNode) md.close(); }; bx.querySelector(".ph-x").onclick = md.close;
  function found(t) { var c = qrParse(t); if (!c) { st.textContent = "Ce QR code n'est pas un code de location Nauticonnect."; return false; } try { navigator.vibrate && navigator.vibrate(120); } catch (e) {} md.close(); done(c); return true; }
  function loop() {
    if (!stop && !document.body.contains(v)) { stop = true; if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); }
    if (stop) return;
    if (v.readyState >= 2) {
      if (det) { det.detect(v).then(function (r) { if (r && r[0] && found(r[0].rawValue)) return; requestAnimationFrame(loop); }).catch(function () { requestAnimationFrame(loop); }); return; }
      if (window.jsQR) { var w = v.videoWidth, h = v.videoHeight, k = Math.min(1, 640 / w); cv.width = w * k; cv.height = h * k; cx.drawImage(v, 0, 0, cv.width, cv.height); var q = jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height); if (q && found(q.data)) return; }
    }
    setTimeout(function () { requestAnimationFrame(loop); }, 120);
  }
  function start() {
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }).then(function (s2) {
      if (stop) { s2.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = s2; v.srcObject = s2; v.play(); st.textContent = "Recherche du QR code…"; loop();
    }).catch(function () { st.textContent = "Accès à la caméra refusé : autorisez la caméra pour Nauticonnect, ou tapez le code."; });
  }
  if ("BarcodeDetector" in window) { try { det = new BarcodeDetector({ formats: ["qr_code"] }); } catch (e) { det = null; } }
  if (det) start();
  else { var sc = document.createElement("script"); sc.src = "https://unpkg.com/jsqr@1.4.0/dist/jsQR.js"; sc.onload = start; sc.onerror = function () { st.textContent = "Lecteur indisponible (pas de connexion ?). Tapez le code."; }; document.head.appendChild(sc); }
}
/* menu › Louer un bateau : volet avec « Voir les bateaux » et le lecteur de QR du suivi de sécurité */
$("mnLoc").onclick = function () { var sub = $("mnLocSub"), op = sub.hidden; sub.hidden = !op; this.setAttribute("aria-expanded", op ? "true" : "false"); this.classList.toggle("open", op); $("mnSv").textContent = ls("nc-sv-id") ? "Ma location en cours : partage actif" : "J'ai loué un bateau : scanner le QR"; };
$("mnSv").addEventListener("click", function (e) { e.preventDefault(); mnShow(false); if (ls("nc-sv-id")) { location.hash = "suivi"; return; } qrScan(function (v) { SVCODE = v; location.hash = "suivi"; svEnter(); }); });
function svEnter() {
  var B = $("svBox"); if (!B) return; B.textContent = "";
  var code = (SVCODE || ls("nc-sv-code") || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!code) {
    B.appendChild(el("p", "lead", "Vous louez un bateau ? Scannez le QR code du loueur, ou tapez son code, pour activer le suivi de sécurité pendant votre sortie."));
    var qs = el("button", "btn sv-scan", "Scanner le QR code du loueur"); qs.type = "button"; qs.onclick = function () { qrScan(function (v) { SVCODE = v; svEnter(); }); }; B.appendChild(qs);
    var c = el("div", "card"), i = el("input", "f"); i.placeholder = "Code à 6 caractères"; i.maxLength = 6; i.style.textTransform = "uppercase"; c.appendChild(i);
    var ok = el("button", "btn", "Continuer"); ok.type = "button"; ok.style.marginTop = "8px"; ok.onclick = function () { var v = i.value.trim().toUpperCase(); if (v.length === 6) { SVCODE = v; svEnter(); } else toast("Le code fait 6 caractères."); }; c.appendChild(ok); B.appendChild(c); return;
  }
  if (!uid) { B.appendChild(el("p", "mu", "Chargement…")); guestOk(svEnter); return; }
  B.appendChild(skel(3));
  sb.rpc("suivi_apercu", { c: code }).then(function (r) {
    B.textContent = ""; var a = r.data;
    if (r.error || !a) { B.appendChild(el("div", "card err", "Code inconnu. Vérifiez-le auprès du loueur.")); SVCODE = ""; ls("nc-sv-code", ""); return; }
    if (a.statut === "terminee" || a.statut === "annulee") { svStop(); B.appendChild(el("div", "card", "Cette location est terminée. Merci et bon vent !")); if (a.moi && a.statut === "terminee" && !a.avis) svAvisForm(B, code, a); return; }
    if (a.pris) {
      var pc = el("div", "card"); pc.appendChild(el("b", 0, "Ce suivi est ouvert sur un autre téléphone ou dans le navigateur."));
      pc.appendChild(el("div", "mu", "C'est vous ? Reprenez le suivi ici. Il faut que l'autre écran n'envoie plus de position depuis 3 minutes."));
      var rp = el("button", "btn", "C'est moi : reprendre le suivi ici"); rp.type = "button"; rp.style.marginTop = "10px";
      rp.onclick = function () { rp.disabled = true; sb.rpc("suivi_accepter", { c: code, nom: (me() && me().pseudo) || "", reprendre: true }).then(function (q) {
        rp.disabled = false;
        if (q.error) { toast(/actif/.test(q.error.message) ? "Le suivi est encore actif sur l'autre écran. Fermez-le ou attendez 3 minutes." : /finie/.test(q.error.message) ? "Cette location est terminée." : "Reprise impossible, réessayez."); return; }
        ls("nc-sv-code", code); ls("nc-sv-id", q.data.id); svStart(q.data.id); svEnter();
      }); };
      pc.appendChild(rp); B.appendChild(pc); return;
    }
    SVA = a;
    var hd = el("div", "card"); hd.appendChild(el("b", 0, a.bateau + " · " + a.loueur)); hd.appendChild(el("div", "mu", dtTxt(a.debut) + " → retour prévu " + dtTxt(a.fin) + (a.port_nom ? " · " + a.port_nom : "")));
    var hr = el("div", "row"); hr.style.cssText = "margin-top:8px;flex-wrap:wrap;gap:6px";
    if (a.tel) { var tl = el("a", "btn g sm", "Appeler le loueur"); tl.href = "tel:" + a.tel.replace(/[^0-9+]/g, ""); hr.appendChild(tl); }
    if (a.port_la != null) { var gp = el("button", "btn g sm", "Me guider au port"); gp.type = "button"; gp.onclick = function () { bsGuide(a.port_nom, a.port_la, a.port_lo); }; hr.appendChild(gp); }
    if (hr.firstChild) hd.appendChild(hr); B.appendChild(hd);
    if (a.moi && a.statut === "en_cours") { ls("nc-sv-code", code); ls("nc-sv-id", a.id); svStart(a.id); svActive(B); if (a.rappel != null) svRappel(a.rappel, a.id); return; }
    if (a.moi && a.statut === "stoppee") { B.appendChild(el("div", "card", "Vous avez arrêté le partage de votre position pour cette location.")); return; }
    var c = el("div", "card sv-ok");
    c.appendChild(el("b", 0, "Suivi de sécurité pendant votre location"));
    var ul = el("ul", "sv-ul");
    ["Votre position est envoyée au loueur uniquement pendant la location, quand l'appli est ouverte.", "Elle sert à vous retrouver en cas de panne, de retard ou de problème sur l'eau.", "Seul le loueur la voit. Elle est effacée 48 h après la fin de la location.", "Vous pouvez arrêter le partage à tout moment."].forEach(function (t) { ul.appendChild(el("li", 0, t)); });
    c.appendChild(ul);
    c.appendChild(el("label", "l", "Votre prénom (pour le loueur)")); var nm = el("input", "f"); nm.maxLength = 30; nm.value = (me() && me().pseudo) || ""; c.appendChild(nm);
    var bf = el("div", "sv-brief"); bf.appendChild(el("b", 0, "Consignes de " + a.loueur));
    var ol = el("ol"); lrConsList(a.consignes).forEach(function (t) { ol.appendChild(el("li", 0, t)); }); bf.appendChild(ol);
    if (a.zone_km && a.port_nom) bf.appendChild(el("div", 0, "Zone autorisée : " + a.zone_km + " km autour de " + a.port_nom + "."));
    bf.appendChild(el("div", 0, "En cas d'urgence : bouton SOS de l'appli (le loueur et les plaisanciers Nauticonnect proches sont prévenus)" + (a.tel ? ", le loueur au " + a.tel : "") + ", ou le 112."));
    var okl = el("label", "chk"), okc = el("input"); okc.type = "checkbox"; okl.appendChild(okc); okl.appendChild(document.createTextNode(" J'ai lu et je respecterai ces consignes")); bf.appendChild(okl);
    c.appendChild(bf);
    var go = el("button", "btn", "J'accepte et je démarre le partage"); go.type = "button"; go.style.marginTop = "10px";
    go.onclick = function () {
      if (!okc.checked) { toast("Lisez les consignes et cochez la case pour continuer."); okl.classList.add("need"); return; }
      go.disabled = true;
      sb.rpc("suivi_accepter", { c: code, nom: nm.value.trim() }).then(function (q) {
        go.disabled = false;
        if (q.error) { if (/tot/.test(q.error.message)) { sb.rpc("suivi_attendre", { c: code }).then(function () {}); toast("Le suivi s'active 30 minutes avant le départ (" + dtTxt(ts(a.debut) - 18e5) + "). Nauticonnect vous enverra une notification 15 min avant le départ, ou revenez avec ce même lien.", 8000); return; }
        toast( /pris/.test(q.error.message) ? "Code déjà utilisé sur un autre téléphone." : /finie/.test(q.error.message) ? "Cette location est terminée." : "Activation impossible, réessayez.", 6000); return; }
        ls("nc-sv-code", code); ls("nc-sv-id", q.data.id); svStart(q.data.id); svEnter();
      });
    };
    c.appendChild(go); B.appendChild(c);
  });
}
/* avis du locataire à la fin de la location */
function svAvisForm(B, code, a) {
  var c = el("div", "card sv-avis"); c.appendChild(el("b", 0, "Comment s'est passée votre location ?")); c.appendChild(el("div", "mu", a.bateau + " · " + a.loueur));
  var n = 0, st = el("div", "stars big"), bs = [];
  for (var i = 1; i <= 5; i++) (function (k) { var b = el("button"); b.type = "button"; b.setAttribute("aria-label", k + " sur 5"); b.onclick = function () { n = k; bs.forEach(function (x, j) { x.className = j < k ? "on" : ""; }); }; bs.push(b); st.appendChild(b); })(i);
  c.appendChild(st);
  var t = el("textarea", "f"); t.rows = 3; t.maxLength = 400; t.placeholder = "Un mot sur le bateau, l'accueil… (facultatif, visible par les autres membres)"; c.appendChild(t);
  var go = el("button", "btn", "Envoyer mon avis"); go.type = "button"; go.style.marginTop = "8px"; c.appendChild(go);
  go.onclick = function () { if (!n) { toast("Choisissez une note de 1 à 5."); return; } go.disabled = true;
    sb.rpc("avis_laisser", { c: code, note: n, texte: t.value.trim() }).then(function (r) { go.disabled = false; if (r.error) { toast("Envoi impossible, réessayez."); return; } c.textContent = ""; c.appendChild(el("b", 0, "Merci pour votre avis !")); }); };
  B.appendChild(c);
}
function svActive(B) {
  var tm = el("div", "sv-tm"); tm.id = "svTm"; B.appendChild(tm);
  var bn = el("div", "sv-ban"); bn.id = "svBan"; bn.hidden = true; B.appendChild(bn);
  var c = el("div", "card sv-live"); c.appendChild(el("b", 0, "Partage de position actif"));
  var st = el("div", "mu"); st.id = "svSt"; st.textContent = svInfo || "Recherche de votre position…"; c.appendChild(st);
  c.appendChild(el("p", 0, "Gardez l'appli Nauticonnect ouverte pendant votre sortie : l'écran reste allumé tant que vous êtes sur cette page. Si vous la fermez, le loueur voit votre dernière position."));
  var row = el("div", "row"), s = el("a", "btn", "SOS"); s.href = "#panne"; s.style.background = "#E23B22"; row.appendChild(s);
  var x = el("button", "btn g", "Arrêter le partage"); x.type = "button";
  x.onclick = function () { if (!x.dataset.ok) { x.dataset.ok = "1"; x.textContent = "Toucher encore pour confirmer"; setTimeout(function () { delete x.dataset.ok; x.textContent = "Arrêter le partage"; }, 4000); return; } sb.rpc("suivi_arreter", { l: ls("nc-sv-id") }).then(function () { svStop(); toast("Partage arrêté"); svEnter(); }); };
  row.appendChild(x); c.appendChild(row); B.appendChild(c);
  var mb = el("div", "card"); mb.appendChild(el("div", "mu", "")).id = "svDist"; var mp = el("div", "lfmap"); mp.id = "svMapL"; mb.appendChild(mp); B.appendChild(mb);
  svMapDraw(); svBanner(); svTimer();
}
function svMapDraw() {
  if (!$("svMapL") || !SVPOS) { var dd = $("svDist"); if (dd) dd.textContent = "La carte s'affiche dès que votre position est trouvée."; return; }
  var a = SVA || {}, d = a.port_la != null ? km(SVPOS[0], SVPOS[1], a.port_la, a.port_lo) : null, dd = $("svDist");
  if (dd) dd.textContent = d != null ? "Vous êtes à " + (d < 1 ? Math.round(d * 1000) + " m" : d.toFixed(1) + " km") + " de " + a.port_nom + (a.zone_km ? " (zone autorisée : " + a.zone_km + " km)" : "") : "Votre position";
  leafLoad(function () {
    SVMAP = leafMap("svMapL", SVMAP); if (!SVMAP) return; var B = [[SVPOS[0], SVPOS[1]]];
    L.circleMarker(B[0], { radius: 9, color: "#fff", weight: 2, fillColor: "#1F6F78", fillOpacity: 1 }).addTo(SVMAP).bindTooltip("Vous", { permanent: true, direction: "top", offset: [0, -8] });
    if (a.port_la != null) { L.marker([a.port_la, a.port_lo]).addTo(SVMAP).bindTooltip("Retour : " + a.port_nom); B.push([a.port_la, a.port_lo]); if (a.zone_km) L.circle([a.port_la, a.port_lo], { radius: a.zone_km * 1000, color: "#E0A100", weight: 2, fill: false, dashArray: "6 6" }).addTo(SVMAP); }
    if (B.length > 1) SVMAP.fitBounds(B, { padding: [30, 30], maxZoom: 15 }); else SVMAP.setView(B[0], 13);
  });
}
/* rappels au locataire : retour dans 15 min, heure dépassée, sortie de zone */
var SVTR = [];
function svBanner() {
  var b = $("svBan"), a = SVA; if (!b || !a) return; var f = ts(a.fin), now = Date.now(), t = "", cls = "", key = "";
  var hm = new Date(f).toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" });
  if (SVZONE) { t = "Vous êtes sorti de la zone autorisée par le loueur. Merci de vous rapprocher de " + (a.port_nom || "votre port") + "."; cls = "no"; key = "z"; }
  else if (now > f) { t = "Heure de retour dépassée (" + hm + "). Rentrez au port ou appelez le loueur."; cls = "no"; key = "f"; }
  else if (now > f - 15 * 6e4) { t = "Retour prévu à " + hm + " : il est temps de rentrer."; cls = "mid"; key = "r"; }
  else { var e = etaCalc(SVTR, a.port_la, a.port_lo); if (e && e.d > 0.5) { var need = Math.round((e.at - now) / 6e4);
    if (e.at > f) { t = "Au rythme actuel, vous arriverez vers " + hhmm(e.at) + ", après l'heure prévue (" + hm + "). Prenez le chemin du retour maintenant."; cls = "no"; key = "e"; }
    else if (f - e.at < 10 * 6e4) { t = "Pour être à l'heure à " + (a.port_nom || "votre port") + " (" + hm + "), faites demi-tour maintenant : il faut environ " + need + " min."; cls = "mid"; key = "e"; } } }
  b.hidden = !t; b.className = "sv-ban " + cls; b.textContent = t;
  if (key && ls("nc-sv-vib") !== a.id + key) { ls("nc-sv-vib", a.id + key); try { navigator.vibrate && navigator.vibrate([400, 200, 400, 200, 400]); } catch (e) {} }
}
function svLock() { try { if (navigator.wakeLock && !svWake && !document.hidden && svWatch != null) navigator.wakeLock.request("screen").then(function (w) { svWake = w; w.addEventListener("release", function () { svWake = null; }); }).catch(function () {}); } catch (e) {} }
var svChan = null;
function svListen(id) {
  if (svChan || !sb) return;
  svChan = sb.channel("sv-" + id).on("postgres_changes", { event: "UPDATE", schema: "public", table: "suivi_loc", filter: "id=eq." + id }, function (pl) {
    var n = pl.new || {};
    if (n.statut && n.statut !== "en_cours") { svStop(); if (cur() === "suivi") svEnter(); return; }
    if (n.rappel_t && !n.rappel_vu) svRappel(n.rappel_motif || "", id); else if (SVRAP != null && n.rappel_vu) svRapHide();
  }).subscribe();
}
function svStart(id) {
  svListen(id);
  if (svWatch != null || !navigator.geolocation) { svLock(); return; }
  var last = 0, lp = null;
  var onPos = function (pos) {
    var c = pos.coords, now = Date.now(), mv = lp ? km(lp[0], lp[1], c.latitude, c.longitude) * 1000 : 1e9;
    if (now - last < 30000 && mv < 50) return; last = now; lp = [c.latitude, c.longitude];
    var send = function (bat) {
      sb.rpc("suivi_position", { l: id, la: c.latitude, lo: c.longitude, acc: c.accuracy || null, bat: bat }).then(function (r) {
        if (r.data === "stop" || r.data === "non") { svStop(); if (cur() === "suivi") svEnter(); return; }
        var rp = typeof r.data === "string" && r.data.indexOf("rappel:") === 0;
        SVTR.push({ la: c.latitude, lo: c.longitude, t: Date.now() }); if (SVTR.length > 400) SVTR.shift();
        SVPOS = [c.latitude, c.longitude]; SVZONE = r.data === "zone" || (rp && /:z$/.test(r.data)); if (cur() === "suivi") { svMapDraw(); svBanner(); }
        if (rp) svRappel(r.data.slice(7).replace(/:z$/, ""), id); else if (SVRAP != null) svRapHide();
        svInfo = "Position envoyée à " + new Date().toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" }) + (c.accuracy ? " · précision " + Math.round(c.accuracy) + " m" : "") + (r.data === "hors" ? " · hors de la région" : r.data === "zone" ? " · hors zone" : "");
        var e = $("svSt"); if (e) e.textContent = svInfo;
      });
    };
    if (navigator.getBattery) navigator.getBattery().then(function (b) { send(Math.round(b.level * 100)); }).catch(function () { send(null); }); else send(null);
  };
  var onErr = function (e) { svInfo = e.code === 1 ? "Localisation refusée : autorisez la position pour Nauticonnect dans les réglages du téléphone." : "Position introuvable pour le moment…"; var x = $("svSt"); if (x) x.textContent = svInfo; };
  var opt = { enableHighAccuracy: true, maximumAge: 15000, timeout: 60000 };
  svWatch = navigator.geolocation.watchPosition(onPos, onErr, opt);
  /* téléphone immobile : le GPS ne signale rien, on redemande la position chaque minute */
  svTick = setInterval(function () { if (svWatch != null) navigator.geolocation.getCurrentPosition(function (p) { last = 0; onPos(p); }, onErr, opt); }, 60000);
  svLock();
}
/* rappel du loueur côté locataire : plein écran rouge, corne et vibration, répété toutes les 2 min */
var SVRAP = null, svRapLast = 0, SV_MOTIFS = { meteo: "Raison : la météo change, le vent se lève.", zone: "Raison : vous êtes sorti de la zone autorisée.", heure: "Raison : l'heure de retour est dépassée." };
function svRappel(m, id) {
  SVRAP = m; var a = SVA || {}, o = $("svRap");
  if (!o) {
    o = el("div", "sv-rap"); o.id = "svRap"; o.setAttribute("role", "alertdialog");
    var bx = el("div", "sv-rapb"); o.appendChild(bx);
    bx.appendChild(el("div", "sv-rapt", "Le loueur vous demande de rentrer au port"));
    var mo = el("div", "sv-rapm"); mo.id = "svRapM"; bx.appendChild(mo);
    var po = el("div", "sv-rapm"); po.id = "svRapP"; bx.appendChild(po);
    var ok = el("button", "btn sv-rapok", "J'ai compris, je rentre"); ok.type = "button"; bx.appendChild(ok);
    ok.onclick = function () { svRapAck(id); };
    if (a.port_la != null) { var gd = el("button", "btn sv-rapg", "Me guider au port"); gd.type = "button"; gd.onclick = function () { svRapAck(id); bsGuide(a.port_nom, a.port_la, a.port_lo); }; bx.appendChild(gd); }
    if (a.tel) { var tl = el("a", "btn sv-rapg", "Appeler le loueur"); tl.href = "tel:" + a.tel.replace(/[^0-9+]/g, ""); bx.appendChild(tl); }
    document.body.appendChild(o);
  }
  $("svRapM").textContent = SV_MOTIFS[m] || "";
  $("svRapP").textContent = a.port_nom ? "Port de retour : " + a.port_nom + "." : "";
  o.hidden = false;
  if (Date.now() - svRapLast > 115000) { svRapLast = Date.now(); horn(); try { navigator.vibrate && navigator.vibrate([800, 300, 800, 300, 800]); } catch (e) {} }
}
function svRapAck(id) {
  svRapHide(); sb.rpc("suivi_rappel_vu", { l: id || ls("nc-sv-id") }).then(function (r) { toast(r.error ? "Confirmation non envoyée, réessayez." : "Le loueur est prévenu que vous rentrez."); });
}
function svRapHide() { SVRAP = null; svRapLast = 0; var o = $("svRap"); if (o) o.hidden = true; }
function svStop() { svRapHide(); if (svChan) { try { sb.removeChannel(svChan); } catch (e) {} svChan = null; } clearInterval(svTick); if (svWatch != null) { try { navigator.geolocation.clearWatch(svWatch); } catch (e) {} } svWatch = null; if (svWake) { try { svWake.release(); } catch (e) {} } svWake = null; ls("nc-sv-id", ""); ls("nc-sv-code", ""); SVCODE = ""; svInfo = ""; }
document.addEventListener("visibilitychange", function () { if (!document.hidden) { svLock(); var sid = ls("nc-sv-id"); if (sid && sb) sb.from("suivi_loc").select("statut,rappel_t,rappel_vu,rappel_motif").eq("id", sid).maybeSingle().then(function (r) { var n = r.data; if (n && n.statut === "en_cours" && n.rappel_t && !n.rappel_vu) svRappel(n.rappel_motif || "", sid); }); } });
setInterval(function () { if (cur() === "suivi") svBanner(); }, 30000);
/* le loueur a peut-être modifié les horaires : on revérifie chaque minute */
setInterval(function () {
  var c = ls("nc-sv-code"); if (!sb || !SVA || !c || cur() !== "suivi") return;
  sb.rpc("suivi_apercu", { c: c }).then(function (r) {
    var a = r.data; if (!a || !SVA) return;
    if (ts(a.fin) !== ts(SVA.fin) || ts(a.debut) !== ts(SVA.debut)) { SVA = a; toast("Votre heure de retour a été modifiée : " + hhmm(a.fin), 6000); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) {} svEnter(); }
    else if (a.statut === "terminee" || a.statut === "annulee") svEnter();
  });
}, 60000);
/* chronomètre du locataire : temps restant avant l'heure de retour */
function svTimer() {
  var e = $("svTm"), a = SVA; if (!e || !a) return;
  var r = ts(a.fin) - Date.now(), late = r < 0, m = Math.floor(Math.abs(r) / 6e4), h = Math.floor(m / 60), sec = Math.floor(Math.abs(r) / 1000) % 60;
  var t = (h ? h + " h " + String(m % 60).padStart(2, "0") + " min" : (m % 60) + " min " + String(sec).padStart(2, "0") + " s");
  e.className = "sv-tm " + (late ? "no" : r < 15 * 6e4 ? "mid" : "ok");
  e.textContent = ""; e.appendChild(el("small", 0, late ? "Retard" : "Temps restant")); e.appendChild(el("b", 0, t));
  e.appendChild(el("small", 0, "Retour prévu à " + new Date(ts(a.fin)).toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" })));
}
setInterval(function () { if (cur() === "suivi") svTimer(); }, 1000);
/* un locataire qui rouvre l'appli retrouve directement son suivi */
if (ls("nc-sv-id") && !location.hash) { location.hash = "suivi"; }

/* ================= GESTION DES MEMBRES (admin) ================= */
var MB = null, mbOpen = null, mbDel = null;
$("mbBox").addEventListener("toggle", function () { if (this.open) loadMb(); });
$("admQ").oninput = function () { renderMb(); };
function loadMb() {
  var L = $("admList"); L.textContent = ""; L.appendChild(el("p", "mu", "Chargement…"));
  sb.rpc("admin_membres").then(function (r) {
    if (r.error) { L.textContent = ""; L.appendChild(el("p", "err", "Liste indisponible : " + r.error.message)); return; }
    MB = r.data || []; sb.from("loueurs").select("uid").then(function (q) { LRS = {}; (q.data || []).forEach(function (x) { LRS[x.uid] = 1; }); renderMb(); });
  });
}
function mbDate(t) { if (!t) return "jamais"; var d = new Date(t); return d.toLocaleDateString("fr-CH", { day: "numeric", month: "short", year: "numeric" }); }
function renderMb() {
  var L = $("admList"); if (!L || !MB) return; L.textContent = "";
  var q = norm($("admQ").value || "");
  var list = MB.filter(function (m) { return !q || norm([m.pseudo, m.bateau, m.email, m.port, m.immat].join(" ")).indexOf(q) >= 0; });
  L.appendChild(el("p", "mu", list.length + " compte" + (list.length > 1 ? "s" : "") + (q ? " trouvé" + (list.length > 1 ? "s" : "") : " au total")));
  list.forEach(function (m) {
    var c = el("div", "mbit"); c.style.cssText = "border:1px solid var(--line, #ccd);border-radius:12px;padding:10px 12px;margin:8px 0";
    var t = el("div"); t.appendChild(el("b", 0, m.pseudo || "(sans profil)"));
    if (m.admin) t.appendChild(el("span", "mu", "  · admin"));
    c.appendChild(t);
    c.appendChild(el("div", "mu", [m.bateau, m.type, m.port].filter(Boolean).join(" · ") || "Profil pas encore créé"));
    c.appendChild(el("div", "mu", (m.email || "") + " · inscrit le " + mbDate(m.inscrit) + " · vu le " + mbDate(m.vu)));
    var ORI = { invitation: "lien d'invitation", qr: "QR code", partage: "lien partagé", "play-store": "Play Store", facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", groupe: "Groupe Facebook", whatsapp: "WhatsApp", direct: "visite directe" };
    c.appendChild(el("div", "mu", "Arrivé par : " + (m.origine ? (ORI[m.origine] || m.origine) : "inconnu (avant le 8 déc.)")));
    var row = el("div", "row"); row.style.marginTop = "8px";
    var be = el("button", "btn g sm", mbOpen === m.id ? "Fermer" : "Modifier");
    be.onclick = function () { mbOpen = mbOpen === m.id ? null : m.id; mbDel = null; renderMb(); };
    row.appendChild(be);
    if (m.pseudo) { var bl = el("button", "btn g sm", LRS[m.id] ? "Retirer l'Espace loueur" : "Activer l'Espace loueur"); bl.onclick = function () { bl.disabled = true; sb.rpc("admin_loueur", { u: m.id, actif: !LRS[m.id], nom: m.pseudo }).then(function (r) { bl.disabled = false; if (r.error) { toast("Action impossible."); return; } if (LRS[m.id]) delete LRS[m.id]; else LRS[m.id] = 1; toast(LRS[m.id] ? "Espace loueur activé pour " + m.pseudo : "Espace loueur retiré"); renderMb(); }); }; row.appendChild(bl); }
    if (!m.pseudo && m.email) {
      var bm = el("button", "btn g sm", "Envoyer un e-mail");
      bm.onclick = function () {
        var sub = "Ton inscription sur Nauticonnect ⛵";
        var body = "Salut !\n\nMerci de t'être inscrit sur Nauticonnect, l'appli des plaisanciers du Léman.\n\nIl ne te manque qu'une étape : ouvre l'appli, va dans Chat et choisis ton prénom (ou un pseudo). Ça prend 10 secondes, et tu pourras ensuite discuter sur le Ponton, écrire en privé aux autres membres et recevoir les alertes (panne, vaudaire).\n\nLien de l'appli : " + location.origin + location.pathname + "\n\nÀ bientôt sur l'eau !\nManu – Nauticonnect";
        location.href = "mailto:" + encodeURIComponent(m.email) + "?subject=" + encodeURIComponent(sub) + "&body=" + encodeURIComponent(body);
      };
      row.appendChild(bm);
    }
    if (!m.admin && m.id !== uid) {
      var bd = el("button", "btn g sm", mbDel === m.id ? "Confirmer la suppression" : "Supprimer"); bd.style.color = "var(--red)";
      bd.onclick = function () { if (mbDel !== m.id) { mbDel = m.id; mbOpen = null; renderMb(); return; } mbDelete(m, bd); };
      row.appendChild(bd);
    }
    c.appendChild(row);
    if (mbDel === m.id) c.appendChild(el("p", "err", "Le compte, la fiche, les messages, annonces, avis et photos de ce membre seront effacés définitivement. Touchez encore « Confirmer » pour valider."));
    if (mbOpen === m.id) c.appendChild(mbForm(m));
    L.appendChild(c);
  });
}
function mbForm(m) {
  var F = el("div"); F.style.marginTop = "10px";
  function fld(lab, val, max) { F.appendChild(el("label", "l", lab)); var i = el("input", "f"); i.value = val || ""; if (max) i.maxLength = max; F.appendChild(i); return i; }
  var ps = fld("Pseudo *", m.pseudo, 24), bt = fld("Nom du bateau", m.bateau, 30);
  F.appendChild(el("label", "l", "Type")); var ty = el("select", "f");
  ["", "Sans bateau (équipier, passager)", "Je loue des bateaux", "Voilier", "Bateau à moteur", "Jet / semi-rigide", "Voile légère (dériveur, catamaran)", "Planche / paddle", "Kayak / canoë", "Kite / wing / planche à voile", "Aviron", "Autre"].forEach(function (x) { var o = el("option", 0, x || "— Non précisé —"); o.value = x; ty.appendChild(o); }); ty.value = m.type || ""; F.appendChild(ty);
  F.appendChild(el("label", "l", "Port")); var po = el("select", "f"); var o0 = el("option", 0, "— aucun —"); o0.value = ""; po.appendChild(o0);
  ZA().forEach(function (z) { var o = el("option", 0, z[0]); o.value = z[0]; po.appendChild(o); }); if (m.port && !Z.some(function (z) { return z[0] === m.port; })) { var ox = el("option", 0, m.port); ox.value = m.port; po.appendChild(ox); } po.value = m.port || ""; F.appendChild(po);
  var im = fld("Immatriculation", m.immat, 16);
  var ph = null;
  if (m.photo) { var lb = el("label"); lb.style.cssText = "display:flex;gap:8px;align-items:center;margin-top:10px"; ph = el("input"); ph.type = "checkbox"; lb.appendChild(ph); lb.appendChild(el("span", 0, "Retirer sa photo de profil")); F.appendChild(lb); }
  var msg = el("div", "err"), sv = el("button", "btn sm", "Enregistrer"); sv.style.marginTop = "10px";
  sv.onclick = function () {
    var p = ps.value.trim(); if (p.length < 2) { msg.textContent = "Pseudo trop court (2 caractères min.)."; return; }
    sv.disabled = true; msg.className = "err"; msg.textContent = "";
    var sans = !!(ph && ph.checked), old = m.photo;
    sb.rpc("admin_modifier_membre", { m: m.id, p_pseudo: p, p_bateau: bt.value.trim(), p_type: ty.value, p_port: po.value, p_immat: im.value.trim().toUpperCase(), p_sans_photo: sans }).then(function (r) {
      sv.disabled = false;
      if (r.error) { msg.textContent = "Enregistrement impossible : " + r.error.message; return; }
      if (sans && old) sb.storage.from("photos").remove([old]).then(function () {});
      toast("Membre mis à jour."); mbOpen = null; load("profils"); loadMb();
    });
  };
  F.appendChild(sv); F.appendChild(msg);
  return F;
}
function mbDelete(m, b) {
  b.disabled = true; b.textContent = "Suppression…";
  sb.storage.from("photos").list(m.id, { limit: 1000 }).then(function (r) {
    var files = (r.data || []).map(function (f) { return m.id + "/" + f.name; });
    return files.length ? sb.storage.from("photos").remove(files) : null;
  }).catch(function () {}).then(function () { return sb.rpc("admin_supprimer_membre", { m: m.id }); }).then(function (r) {
    if (r && r.error) { b.disabled = false; b.textContent = "Confirmer la suppression"; toast("Suppression impossible : " + r.error.message, 4000); return; }
    toast("Membre supprimé."); mbDel = null; load("profils"); loadMb();
  });
}

/* ================= APERÇU ADMIN ================= */
var VIEWN = { admin: "Admin (modérateur)", membre: "Membre", invite: "Invité sans compte" }, VIEWS2 = { membre: "membre", invite: "invité" };
function applyView() {
  if (!realAdmin) viewAs = "admin";
  isAdmin = realAdmin && viewAs === "admin"; if ($("slIn")) $("slIn").maxLength = slMax();
  var bar = $("vwBar");
  if (bar) { bar.hidden = !preview(); $("pvTxt").textContent = "Aperçu " + (VIEWS2[viewAs] || ""); }
  document.documentElement.classList.toggle("previewing", preview());
  var B = $("pvBox"); if (B) { B.hidden = !realAdmin; Array.prototype.forEach.call(B.querySelectorAll("[data-view]"), function (b) { b.classList.toggle("g", b.dataset.view !== viewAs); }); }
}
function setView(v) {
  viewAs = v; try { sessionStorage.setItem("nc-view", v); } catch (e) {}
  applyView(); toast(v === "admin" ? "Retour en mode admin" : "Vous voyez l'appli comme : " + VIEWN[v]);
  if (v === "admin") location.hash = "profil"; else location.hash = ""; renderAll();
}
Array.prototype.forEach.call(document.querySelectorAll("[data-view]"), function (b) { b.onclick = function () { setView(b.dataset.view); }; });
$("pvExit").onclick = function () { setView("admin"); };
applyView();

/* ================= ALERTE VAUDAIRE : s'abonner ================= */
function vdOn() { return !!(mySub && myAbo && myAbo.vent) && real(); }
function vaudaireOn() {
  if (!requireProfile(null, "Pour recevoir l'alerte vaudaire sur votre téléphone, créez votre compte gratuit. Vous serez prévenu avant que le foehn se lève sur le Haut-Lac.")) return;
  if (!pushOk) { toast("Installez d'abord l'appli sur l'écran d'accueil de votre téléphone (menu de Chrome › Ajouter à l'écran d'accueil)."); return; }
  if (Notification.permission === "denied") { toast("Notifications bloquées. " + notifHelp()); return; }
  if (mySub && myAbo) { pushSave(mySub, { vent: true }).then(function () { toast("Alerte vaudaire activée sur ce téléphone !"); renderVd(); }); return; }
  pushEnable({ vent: true });
}
function renderVd() {
  /* tant que l'état des notifications n'est pas connu, on garde le dernier affichage : pas de clignotement */
  var on = pushKnown || preview() ? vdOn() : ls("nc-vdon") === "1";
  if (pushKnown && !preview()) ls("nc-vdon", on ? "1" : "");
  ["vdHome", "vdMeteo"].forEach(function (id) { var c = $(id); if (!c) return; c.classList.toggle("on", on); c.hidden = on && id === "vdHome"; });
}
Array.prototype.forEach.call(document.querySelectorAll(".vdGo"), function (b) { b.onclick = vaudaireOn; });

/* ================= MODÉRATION : vider le chat principal ================= */
$("modClear").onclick = function () {
  var b = this, m = $("modMsg"); m.textContent = "";
  if (!isAdmin) return;
  if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Confirmer : tout effacer (" + SL.length + " message" + (SL.length > 1 ? "s" : "") + ")"; b.classList.add("danger"); setTimeout(function () { if (b.dataset.ok === "1") { b.dataset.ok = ""; b.textContent = "Vider le chat principal"; b.classList.remove("danger"); } }, 6000); return; }
  b.dataset.ok = ""; b.disabled = true;
  sb.rpc("vider_salon", { p_lac: LAC_ID }).then(function (r) {
    b.disabled = false; b.textContent = "Vider le chat principal"; b.classList.remove("danger");
    if (r.error) { m.className = "err"; m.textContent = "Impossible de vider le chat : " + r.error.message; return; }
    SL = []; LK = []; m.className = "okm"; m.textContent = r.data + " message" + (r.data > 1 ? "s" : "") + " effacé" + (r.data > 1 ? "s" : "") + ". Le salon est vide.";
    load("salon"); load("likes"); renderAll();
  });
};

/* ================= SÉLECTION DE MESSAGES (façon WhatsApp) ================= */
var SEL = null; /* { group: bool, ids: {id: message} } */
function canSel(m, group) { return !!me() && (m.de === uid || (group && isAdmin)); }
function isSel(m, group) { return !!(SEL && SEL.group === !!group && SEL.ids[m.id]); }
function bindBubble(b, row, m, group, mine) {
  var t = null, lp = false;
  function cancel() { clearTimeout(t); t = null; }
  b.addEventListener("pointerdown", function (e) {
    lp = false; cancel();
    if (canSel(m, group) || !me() || SEL || (e.target.closest && e.target.closest(".wa-menu, a"))) return;
    /* message d'un autre : l'appui long ouvre le même menu que le toucher simple (2 janv. 2027) */
    t = setTimeout(function () { lp = true; if (b.querySelector(".wa-menu")) return; if (navigator.vibrate) navigator.vibrate(30); bubbleMenu(b, m, group, mine); }, 480);
  });
  b.addEventListener("pointerdown", function () { if (!canSel(m, group)) return; t = setTimeout(function () { lp = true; if (navigator.vibrate) navigator.vibrate(30); if (SEL && SEL.group === !!group) selToggle(m); else selStart(m, group); }, 480); });
  ["pointerup", "pointerleave", "pointercancel", "pointermove"].forEach(function (ev) { b.addEventListener(ev, function (e) { if (ev === "pointermove" && e.pointerType === "mouse") return; if (ev !== "pointerup" || !lp) cancel(); }); });
  b.addEventListener("contextmenu", function (e) { if (canSel(m, group) || (me() && !(e.target.closest && e.target.closest("a")))) e.preventDefault(); });
  /* après un appui long ou en mode sélection, on bloque les clics sur le nom, la photo, etc. */
  b.addEventListener("click", function (e) { if ((lp || (SEL && SEL.group === !!group)) && e.target !== b) { e.stopPropagation(); e.preventDefault(); b.onclick(e); } }, true);
  b.onclick = function (e) {
    if (lp) { lp = false; return; }
    if (e.target.closest && e.target.closest(".wa-menu")) return;
    if (SEL && SEL.group === !!group) { if (canSel(m, group)) selToggle(m); else toast(group ? "Vous ne pouvez supprimer que vos messages." : "Seuls vos propres messages peuvent être supprimés."); return; }
    bubbleMenu(b, m, group, mine);
  };
}
function selStart(m, group) { var old = document.querySelector(".wa-menu"); if (old) old.remove(); SEL = { group: !!group, ids: {} }; SEL.ids[m.id] = m; selUI(); }
function selToggle(m) { if (SEL.ids[m.id]) delete SEL.ids[m.id]; else SEL.ids[m.id] = m; if (!Object.keys(SEL.ids).length) { selEnd(); return; } selUI(); }
function selEnd(quiet) { SEL = null; $("selBar").hidden = true; document.documentElement.classList.remove("selecting"); if (!quiet && cur() === "ponton") renderPonton(); }
function selUI() {
  var n = Object.keys(SEL.ids).length;
  $("selN").textContent = n + " sélectionné" + (n > 1 ? "s" : "");
  $("selBar").hidden = false; document.documentElement.classList.add("selecting");
  Array.prototype.forEach.call(document.querySelectorAll(".wa-row"), function (r) { var id = r.id.replace(/^(sl|pm)-/, ""); var on = !!SEL.ids[id] && r.id.indexOf(SEL.group ? "sl-" : "pm-") === 0; r.classList.toggle("sel", on); });
}
$("selX").onclick = function () { selEnd(); };
$("selDel").onclick = function () {
  if (!SEL) return; var ids = Object.keys(SEL.ids), n = ids.length;
  if (!confirm("Supprimer " + n + " message" + (n > 1 ? "s" : "") + " pour tout le monde ?")) return;
  delMsgs(ids.map(Number), SEL.group, ids.map(function (k) { return SEL.ids[k]; }));
};
function delMsgs(ids, group, list) {
  if (!ids.length) return;
  list = list || (group ? SL : M).filter(function (m) { return ids.indexOf(m.id) >= 0; });
  var voc = list.filter(function (m) { return m.audio; }).map(function (m) { return m.audio; });
  if (voc.indexOf(VOC.p) >= 0) vocStop();
  (voc.length ? sb.storage.from("vocaux").remove(voc).catch(function () {}) : Promise.resolve()).then(function () { return sb.from(group ? "salon" : "messages").delete().in("id", ids); }).then(function (r) {
    if (r.error) { toast("Suppression impossible."); return; }
    if (group) { var ph = list.filter(function (m) { return m.photo; }).map(function (m) { return m.photo; }); if (ph.length) sb.storage.from("photos").remove(ph); SL = SL.filter(function (m) { return ids.indexOf(m.id) < 0; }); }
    else M = M.filter(function (m) { return ids.indexOf(m.id) < 0; });
    toast(ids.length > 1 ? ids.length + " messages supprimés" : "Message supprimé");
    selEnd(); load(group ? "salon" : "messages");
  });
}
/* menu ⋮ de la discussion privée : ami, bloquer, effacer */
function pvMenuClose() { var m = document.querySelector(".wa-dd"); if (m) m.remove(); document.removeEventListener("click", pvMenuOut, true); }
function pvMenuOut(e) { var m = document.querySelector(".wa-dd"); if (m && !m.contains(e.target) && e.target !== $("pvMore")) pvMenuClose(); }
$("pvMore").onclick = function (e) {
  e.stopPropagation(); if (document.querySelector(".wa-dd")) { pvMenuClose(); return; }
  var k = openWith; if (!k) return;
  var M = el("div", "wa-dd"); M.setAttribute("role", "menu");
  var add = function (t, f, cls, off) { var b = el("button", cls || 0, t); b.type = "button"; b.setAttribute("role", "menuitem"); if (off) b.disabled = true; b.onclick = function () { pvMenuClose(); f(); }; M.appendChild(b); };
  var r = rel(k);
  if (r === "ami") add("✓ Vous êtes amis", function () {}, 0, true);
  else if (r === "envoye") add("Demande d'ami envoyée", function () {}, 0, true);
  else add(r === "recu" ? "Accepter en ami" : "Ajouter en ami", function () { befriend(k); });
  if ((threads()[k] || []).length) add("Effacer la discussion", clearConv);
  add(isBl(k) ? "Débloquer ce membre" : "Bloquer ce membre", function () { toggleBlock(k); }, "red");
  $("pvMore").parentNode.appendChild(M);
  setTimeout(function () { document.addEventListener("click", pvMenuOut, true); }, 0);
};
function clearConv() {
  var k = openWith; if (!k) return;
  if (!confirm("Effacer cette discussion de votre téléphone ? L'autre personne la garde. Vos propres messages restent visibles chez elle.")) return;
  ls("nc-clr-" + k, String(clrStamp(k))); toast("Discussion effacée"); renderPonton();
};

/* ================= MESSAGE DE BIENVENUE ÉPINGLÉ (salon) ================= */
var WEL_DEF = "Bienvenue sur Le Ponton, le chat de tous ceux qui vont sur le Léman : bateau, voile, paddle, kayak…\n\n" +
  "• Écrivez ici pour discuter avec tous les membres : météo, bons plans, rendez-vous au port ou sur l'eau.\n" +
  "• Touchez un message pour y répondre, écrire en privé à son auteur ou le signaler.\n" +
  "• Appui long sur un de vos messages pour le sélectionner et le supprimer.\n" +
  "• Tapez @ suivi d'un prénom pour interpeller un membre : il reçoit une notification.\n" +
  "• L'appareil photo à gauche permet de partager une photo du lac.\n" +
  "• Onglet Privé : vos discussions personnelles. Onglet Amis : cherchez un plaisancier, ajoutez-le en ami et retrouvez vos amis. Onglet Sur l'eau : touchez « Rencontrer des amis » pour montrer que vous naviguez.\n" +
  "• En panne ou en difficulté sur le lac, en bateau comme en paddle ? Bouton rouge SOS : les membres proches sont alertés. En cas de danger, appelez d'abord le 117.\n\n" +
  "Restons courtois et bienveillants : les messages déplacés sont supprimés.\n\nBon vent ! L'équipe Nauticonnect";
function welText() { return (REG.salon_bienvenue || "").trim() || WEL_DEF; }
function welKey(t) { var h = 0; for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; return String(h); }
function pinBlock() {
  var t = welText(), k = welKey(t), small = ls("nc-pin-min") === k;
  var c = el("div", "wa-pin" + (small ? " min" : ""));
  var hd = el("button", "wa-pin-h"); hd.type = "button";
  hd.appendChild(el("span", "wa-pin-ic", "N")); var tt = el("span", "wa-pin-t"); tt.appendChild(el("b", 0, "Nauticonnect")); tt.appendChild(el("small", 0, "Message épinglé · comment ça marche")); hd.appendChild(tt);
  hd.appendChild(el("span", "wa-pin-tg", small ? "Afficher" : "Réduire"));
  hd.onclick = function () { ls("nc-pin-min", small ? "" : k); renderPonton(); };
  c.appendChild(hd);
  if (!small) { var b = el("div", "wa-pin-b"); b.textContent = t; c.appendChild(b); }
  return c;
}
$("modWelSave").onclick = function () {
  if (!isAdmin) return; var v = $("modWel").value.trim();
  sb.from("reglages").upsert({ k: "salon_bienvenue", v: v === WEL_DEF ? "" : v }).then(function (r) { toast(r.error ? "Enregistrement impossible" : "Message de bienvenue mis à jour"); load("reglages"); });
};
$("modWelReset").onclick = function () { $("modWel").value = WEL_DEF; };
$("modWel").value = welText();

/* ================= BOUSSOLE (capteur du téléphone) + repère vers le port d'attache ================= */
var BS = { on: false, cap: null, shown: null, pos: null, wid: null, raf: 0, abs: false, last: 0 };
var BSDIR = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSO", "SO", "OSO", "O", "ONO", "NO", "NNO"];
(function () {
  var T = $("bsTicks"); if (!T) return; var ns = "http://www.w3.org/2000/svg", out = "";
  for (var d = 0; d < 360; d += 5) { var big = d % 30 === 0, r1 = 138, r2 = big ? 120 : 129, a = d * Math.PI / 180;
    out += '<line x1="' + (150 + r1 * Math.sin(a)).toFixed(1) + '" y1="' + (150 - r1 * Math.cos(a)).toFixed(1) + '" x2="' + (150 + r2 * Math.sin(a)).toFixed(1) + '" y2="' + (150 - r2 * Math.cos(a)).toFixed(1) + '" stroke="#F4F1EA" stroke-width="' + (big ? 2.2 : 1) + '" opacity="' + (big ? 0.95 : 0.55) + '"/>';
    if (big && d % 90) out += '<text x="' + (150 + 104 * Math.sin(a)).toFixed(1) + '" y="' + (155 - 104 * Math.cos(a)).toFixed(1) + '" font-size="12" text-anchor="middle" fill="#B9C7CF" font-family="IBM Plex Mono,monospace">' + d + '</text>'; }
  T.innerHTML = out;
})();
function bsMsg(t) { var m = $("bsMsg"); if (m) m.textContent = t || ""; }
function bsSensor(e) {
  var c = null;
  if (typeof e.webkitCompassHeading === "number") c = e.webkitCompassHeading; /* iPhone */
  else if (e.alpha != null && (e.absolute || e.type === "deviceorientationabsolute")) { c = 360 - e.alpha; BS.abs = true; }
  if (c == null) return;
  var sa = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  c = ((c + sa) % 360 + 360) % 360;
  BS.cap = BS.cap == null ? c : (function (o, n) { var d = ((n - o + 540) % 360) - 180; return (o + d * 0.25 + 360) % 360; })(BS.cap, c); /* lissage */
  BS.last = Date.now();
  if (!BS.raf) BS.raf = requestAnimationFrame(bsDraw);
}
function bsDraw() {
  BS.raf = 0; var r = $("bsRose"); if (!r || BS.cap == null) return;
  r.setAttribute("transform", "rotate(" + (-BS.cap).toFixed(1) + " 150 150)");
  var c = Math.round(BS.cap) % 360; $("bsDeg").textContent = c + "°"; $("bsDir").textContent = BSDIR[Math.round(c / 22.5) % 16] + (BS.abs || typeof window.DeviceOrientationEvent === "undefined" ? "" : "");
}
function bsStart() {
  if (BS.on) return; BS.on = true; bsMsg("");
  if ("ondeviceorientationabsolute" in window) window.addEventListener("deviceorientationabsolute", bsSensor);
  else window.addEventListener("deviceorientation", bsSensor);
  $("bsGo").textContent = "Boussole active"; $("bsGo").disabled = true;
  setTimeout(function () { if (BS.on && BS.cap == null) bsMsg("Pas de cap reçu : ce téléphone n'a peut-être pas de boussole, ou le capteur est bloqué. Essayez de bouger un peu le téléphone."); }, 3000);
}
function bsLeave() {
  if (!BS || (!BS.on && BS.wid == null)) return; /* au démarrage, BS n'existe pas encore */
  window.removeEventListener("deviceorientationabsolute", bsSensor); window.removeEventListener("deviceorientation", bsSensor); BS.on = false;
  if (BS.wid != null && navigator.geolocation) { navigator.geolocation.clearWatch(BS.wid); BS.wid = null; }
  var g = $("bsGo"); if (g) { g.disabled = false; g.textContent = "Activer la boussole"; }
}
function bsEnter() {
  if (!BS) { setTimeout(bsEnter, 0); return; }
  bsPort(); if (BS.target && BS.target.sp && BS.wid == null) $("bsGps").onclick(); /* retour sur la boussole : on continue vers le spot */
  /* Android : démarre tout seul ; iPhone : il faut toucher le bouton (autorisation) */
  if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission !== "function") bsStart();
}
/* « Me guider » : la boussole pointe vers un lieu choisi (escale…) */
function bsGuide(n, la, lo) { if (!BS) return; BS.target = { n: n, la: la, lo: lo }; location.hash = "boussole"; setTimeout(function () { bsPort(); var gp = $("bsGps"); if (gp && BS.wid == null) gp.onclick(); }, 50); }
function bsBearing(a, b, c, d) { var r = Math.PI / 180, y = Math.sin((d - b) * r) * Math.cos(c * r), x = Math.cos(a * r) * Math.sin(c * r) - Math.sin(a * r) * Math.cos(c * r) * Math.cos((d - b) * r); return (Math.atan2(y, x) / r + 360) % 360; }
function bsPort() {
  var t = $("bsPortTxt"), g = $("bsPort"); if (!t || !g) return;
  var p = me(), z = p && p.port ? Z.filter(function (x) { return x[0] === p.port; })[0] : null;
  var T = BS.target; if ($("bsTgt")) { $("bsTgt").hidden = !T; if (T) $("bsTgtN").textContent = T.n; }
  if (T) z = [T.n, T.la, T.lo]; var S = !!(T && T.sp); if ($("bsWarn")) $("bsWarn").hidden = !S; $("bsGps").hidden = S;
  if (!z) { g.style.display = "none"; t.textContent = real() ? "Choisissez votre port d'attache dans Mon profil pour avoir le repère jaune vers votre port." : "Avec un compte, le repère jaune vous indique la direction de votre port d'attache."; return; }
  var nom = z[0].replace(/\s*\((F|CH)\)\s*$/, "");
  if (!BS.pos) { g.style.display = "none"; t.textContent = S ? L2("Recherche de votre position…", "Ihre Position wird gesucht…") : "Touchez « Repère vers mon port » pour voir la direction et la distance de " + nom + "."; return; }
  var b = bsBearing(BS.pos.lat, BS.pos.lon, z[1], z[2]), dk = km(BS.pos.lat, BS.pos.lon, z[1], z[2]);
  g.style.display = ""; g.setAttribute("transform", "rotate(" + b.toFixed(1) + " 150 150)");
  if (S) { t.textContent = ""; t.appendChild(el("b", "bs-d", dk < 0.03 ? L2("Vous y êtes !", "Sie sind da!") : spDist(dk) + " · " + spCap({ la: BS.pos.lat, lo: BS.pos.lon }, T))); return; }
  if (T) { t.textContent = dk < 0.2 ? "Vous y êtes, bon appétit !" : "Repère jaune : " + nom + " · " + (dk < 10 ? dk.toFixed(1).replace(".", ",") : Math.round(dk)) + " km (" + (dk / 1.852).toFixed(1).replace(".", ",") + " NM) · cap " + Math.round(b) + "° " + BSDIR[Math.round(b / 22.5) % 16]; return; }
  t.textContent = (dk < 0.15 ? "Vous êtes à " + nom + "." : "Repère jaune : " + nom + " · " + (dk < 10 ? dk.toFixed(1).replace(".", ",") : Math.round(dk)) + " km · cap " + Math.round(b) + "° " + BSDIR[Math.round(b / 22.5) % 16]);
}
(function () {
  var go = $("bsGo"), gp = $("bsGps"); if (!go || !gp) return;
  go.onclick = function () {
    if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === "function") {
      DeviceOrientationEvent.requestPermission().then(function (r) { if (r === "granted") bsStart(); else bsMsg("Accès au capteur refusé. Autorisez « Mouvement et orientation » dans les réglages."); }).catch(function () { bsMsg("Impossible d'activer le capteur."); });
    } else if (window.DeviceOrientationEvent) bsStart();
    else bsMsg("Ce téléphone ou ce navigateur ne fournit pas de boussole.");
  };
  $("bsTgtX").onclick = function () { BS.target = null; bsPort(); };
  gp.onclick = function () {
    if (!navigator.geolocation) { bsMsg("GPS indisponible."); return; }
    if (BS.wid != null) return; $("bsPortTxt").textContent = "Recherche de votre position…";
    BS.wid = navigator.geolocation.watchPosition(function (p) { BS.pos = { lat: p.coords.latitude, lon: p.coords.longitude }; bsPort(); },
      function (e) { BS.wid = null; bsMsg(e.code === 1 ? "GPS refusé : autorisez la position pour Nauticonnect." : "Position indisponible, réessayez en extérieur."); }, { enableHighAccuracy: true, maximumAge: 10000 });
  };
})();

/* ================= CARNET DE BORD : enregistrement des sorties par GPS ================= */
var TR = null, trWid = null, trLock = null, trTick = null, ckEnd = null; /* CK est déclaré en haut du fichier (utilisé dès le démarrage) */
try { TR = JSON.parse(ls("nc-trip") || "null"); if (TR && (!TR.on || Date.now() - TR.start > 24 * 36e5)) { if (!TR.on) TR = null; } } catch (e) { TR = null; }
function trSave() { try { ls("nc-trip", TR ? JSON.stringify(TR) : ""); } catch (e) {} }
function fKm(k) { return (k < 10 ? (+k).toFixed(1) : String(Math.round(k))).replace(".", ","); }
function fKn(v) { return (+v || 0).toFixed(1).replace(".", ","); }
function fDur(ms) { var m = Math.max(0, Math.round(ms / 60000)), hh = Math.floor(m / 60), mm = m % 60; return hh + ":" + ("0" + mm).slice(-2); }
function fDurTxt(ms) { var m = Math.max(1, Math.round(ms / 60000)), hh = Math.floor(m / 60), mm = m % 60; return hh ? hh + " h " + ("0" + mm).slice(-2) : mm + " min"; }
/* dessine un trajet sur un petit plan du lac, cadré sur la sortie */
function drawTrip(svg, pts, hideEnds) {
  svg.textContent = "";
  if (svg.id === "cbMap") { if (!pts || pts.length < 2) baseMap(svg, true); realMap(svg, function (m, LF) {
    if (!pts || pts.length < 2) return null; var ll = pts.map(function (p) { return [p[0], p[1]]; });
    LF.polyline(ll, { color: "#0E2A3B", weight: 4, lineJoin: "round" }).addTo(m);
    rmPin(m, LF, ll[0][0], ll[0][1], "rm-dot", '<i style="background:#1f8a5b"></i>', 18); rmPin(m, LF, ll[ll.length - 1][0], ll[ll.length - 1][1], "rm-dot", '<i style="background:#d62f2f"></i>', 18);
    return LF.latLngBounds(ll);
  }); if (!pts || pts.length < 2) return; }
  if (!pts || pts.length < 2) return;
  var P2 = pts;
  if (hideEnds) { /* vie privée : on masque les 500 premiers et derniers mètres */
    var acc = 0, a = 0, b = pts.length - 1;
    for (a = 1; a < pts.length && acc < 0.5; a++) acc += km(pts[a - 1][0], pts[a - 1][1], pts[a][0], pts[a][1]);
    acc = 0; for (b = pts.length - 2; b > a && acc < 0.5; b--) acc += km(pts[b + 1][0], pts[b + 1][1], pts[b][0], pts[b][1]);
    P2 = pts.slice(a, b + 1); if (P2.length < 2) return;
  }
  var la0 = 1e9, la1 = -1e9, lo0 = 1e9, lo1 = -1e9;
  P2.forEach(function (p) { la0 = Math.min(la0, p[0]); la1 = Math.max(la1, p[0]); lo0 = Math.min(lo0, p[1]); lo1 = Math.max(lo1, p[1]); });
  var kx = Math.cos((la0 + la1) / 2 * Math.PI / 180), W = 680, H = +svg.getAttribute("viewBox").split(" ")[3] || 410;
  var dLo = Math.max((lo1 - lo0) * kx, 0.03), dLa = Math.max(la1 - la0, 0.03), sc = Math.min(W / dLo, H / dLa) * 0.82;
  var cx = (lo0 + lo1) / 2, cy = (la0 + la1) / 2;
  function px(lo) { return (W / 2 + (lo - cx) * kx * sc).toFixed(1); } function py(la) { return (H / 2 - (la - cy) * sc).toFixed(1); }
  function mk(t, at) { var e = document.createElementNS(NS, t); for (var k in at) e.setAttribute(k, at[k]); svg.appendChild(e); return e; }
  mk("rect", { x: 0, y: 0, width: W, height: H, fill: "#e6efe4" });
  mk("polygon", { points: OUT.map(function (q) { return px(q[0]) + "," + py(q[1]); }).join(" "), fill: "#bfe0f2", stroke: "#7fb6d6", "stroke-width": 2 });
  mk("polyline", { points: P2.map(function (p) { return px(p[1]) + "," + py(p[0]); }).join(" "), fill: "none", stroke: "#0E2A3B", "stroke-width": 4, "stroke-linejoin": "round", "stroke-linecap": "round" });
  var f = P2[0], l = P2[P2.length - 1];
  mk("circle", { cx: px(f[1]), cy: py(f[0]), r: 8, fill: "#1f8a5b", stroke: "#fff", "stroke-width": 3 });
  mk("circle", { cx: px(l[1]), cy: py(l[0]), r: 8, fill: "#d62f2f", stroke: "#fff", "stroke-width": 3 });
}
function trLive() {
  if (!$("cbKm")) return; var on = !!(TR && TR.on);
  $("cbStart").hidden = on; $("cbStop").hidden = !on; if ($("cbSpot")) $("cbSpot").hidden = !on; if ($("cbPh")) { $("cbPh").hidden = !on; trPhList($("cbPhL"), on ? TR.photos : null); }
  $("cbKm").textContent = fKm(on ? TR.km : 0); $("cbDur").textContent = fDur(on ? Date.now() - TR.start : 0);
  $("cbV").textContent = fKn(on ? TR.v : 0); $("cbVx").textContent = fKn(on ? TR.vmax : 0);
  $("cbSt").textContent = on ? (trWid != null ? (TR.k ? "Enregistrement en cours : l'appli suit le GPS, vous pouvez éteindre l'écran" : "Enregistrement en cours · " + TR.pts.length + " points" + (trLock ? " · écran maintenu allumé" : "")) : "En pause : revenez dans l'appli pour reprendre") : "";
  if (cur() === "carnet") drawTrip($("cbMap"), on ? TR.pts : null);
}
function trWake() { if (NATIF && TR && TR.k) return; try { if (navigator.wakeLock && TR && TR.on && !document.hidden) navigator.wakeLock.request("screen").then(function (l) { trLock = l; l.addEventListener("release", function () { trLock = null; }); }, function () {}); } catch (e) {} }
function trPoint(p) {
  if (!TR || !TR.on) return; var c = p.coords; if (c.accuracy > 60) return;
  var pt = [Math.round(c.latitude * 1e5) / 1e5, Math.round(c.longitude * 1e5) / 1e5, p.timestamp || Date.now()], L = TR.pts[TR.pts.length - 1];
  var v = c.speed != null && c.speed >= 0 ? c.speed * 1.94384 : 0;
  if (L) {
    var d = km(L[0], L[1], pt[0], pt[1]), dt = (pt[2] - L[2]) / 36e5;
    if (d < 0.015 && pt[2] - L[2] < 60000) { TR.v = v; trLive(); return; }
    if (d > 3 && dt > 0 && d / dt > 110) return; /* saut GPS improbable */
    TR.km += d; if (c.speed == null && dt > 0) v = d / dt / 1.852;
  }
  TR.v = v; if (c.accuracy <= 30 && v < 60) TR.vmax = Math.max(TR.vmax, v);
  TR.pts.push(pt); if (TR.pts.length > 5000) TR.pts = TR.pts.filter(function (x, i) { return i % 2 === 0 || i === TR.pts.length - 1; });
  trSave(); trLive();
}
function trWatch() {
  if (trWid != null || !TR || !TR.on || !navigator.geolocation) return;
  trWid = navigator.geolocation.watchPosition(function (p) { posNote(p); trPoint(p); }, function (e) { if (e.code === 1) { $("cbErr").textContent = "GPS refusé : autorisez la position pour Nauticonnect."; } }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
  trWake(); clearInterval(trTick); trTick = setInterval(trLive, 15000); trLive();
}
function trUnwatch() { if (trWid != null && navigator.geolocation) navigator.geolocation.clearWatch(trWid); trWid = null; try { if (trLock) trLock.release(); } catch (e) {} trLock = null; clearInterval(trTick); }
document.addEventListener("visibilitychange", function () { if (TR && TR.on && !document.hidden) { trWatch(); trWake(); trLive(); } });
if (TR && TR.on) setTimeout(trWatch, 1500); /* une sortie était en cours : on reprend */
/* appli Android d'essai (30 déc. 2026) : elle suit le GPS écran éteint et rend le trajet après le « # ». « essai » : appli à part ; « app » : appli du Play Store dès la 1.1.0. Inactif partout ailleurs. */
var NATIF = false, ntTmr = null;
try { if ((/[?&]natif=(essai|app)(&|$)/.exec(location.search) || [])[1]) sessionStorage.setItem("nc-natif", RegExp.$1); NATIF = /^(essai|app)$/.test(sessionStorage.getItem("nc-natif") || "") && sessionStorage.getItem("nc-natif"); } catch (e) {}
/*NT-POS*/
/* appli Android 1.1.1 et plus : la position vient du GPS de l'appli. Si elle n'est pas encore autorisée, la page ouvre la question d'Android, puis recommence toute seule. */
var NTV = 0; try { if ((/[?&]vn=(\d{1,4})(&|$)/.exec(location.search) || [])[1]) sessionStorage.setItem("nc-vn", RegExp.$1); NTV = NATIF === "app" ? +sessionStorage.getItem("nc-vn") || 6 : 0; } catch (e) {}
(function () {
  var G = navigator.geolocation, q = [], dem = 0, act = false; if (!G || NTV < 7) return;
  var W = G.watchPosition.bind(G), C = G.getCurrentPosition.bind(G), X = G.clearWatch.bind(G), ids = {}, n = 5e6;
  function retour() { act = false; var l = q; q = []; setTimeout(function () { l.forEach(function (f) { f(); }); }, 400); }
  function demande(f, refus) {
    if (act) { q.push(f); return; }
    if (+(/Chrome\/(\d+)/.exec(navigator.userAgent) || [0, 0])[1] < 113 || Date.now() - dem < 60000 || document.hidden || !(navigator.userActivation && navigator.userActivation.isActive)) { refus(); return; } /* seulement après un appui, une fois par minute ; un très vieux Chrome (91) fermerait la page */
    dem = Date.now(); act = true; q.push(f); var parti = false, t = setTimeout(function () { if (!parti) fin(); }, 2500);
    function vu() { if (document.hidden || !document.hasFocus()) parti = true; else if (parti) fin(); }
    function fin() { clearTimeout(t); ["visibilitychange", "focus", "blur"].forEach(function (e) { (e === "visibilitychange" ? document : window).removeEventListener(e, vu); }); retour(); }
    ["visibilitychange", "focus", "blur"].forEach(function (e) { (e === "visibilitychange" ? document : window).addEventListener(e, vu); });
    location.href = "intent://sortie/position?k=positionduSOS#Intent;scheme=nauticonnect;package=ch.nauticonnect.app;end";
  }
  function ko(k, f) { return function (e) { if (e.code === 1) demande(f, function () { if (k) k(e); }); else if (k) k(e); }; }
  G.getCurrentPosition = function (o, k, x) { C(o, ko(k, function () { C(o, k, x); }), x); };
  G.watchPosition = function (o, k, x) { var id = ++n; ids[id] = W(o, ko(k, function () { if (id in ids) { X(ids[id]); ids[id] = W(o, k, x); } }), x); return id; };
  G.clearWatch = function (id) { if (id in ids) { X(ids[id]); delete ids[id]; } else X(id); };
})();
/*NT-FIN*/
function ntVa(act) { location.href = "intent://sortie/" + act + "?k=" + TR.k + "#Intent;scheme=nauticonnect;package=ch.nauticonnect." + NATIF + ";end"; }
function ntCle() { var a = new Uint8Array(12), s = ""; crypto.getRandomValues(a); for (var i = 0; i < 12; i++) s += "ABCDEFGHJKLMNPQRSTUVWXYZabcdefgh"[a[i] & 31]; return s; }
function ntLire(base, d) {
  var A = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_", v = [], o = [], i = 0, t = 0, la = 0, lo = 0;
  while (i < d.length) { var n = 0, m = 1, c; do { c = A.indexOf(d[i++]); if (c < 0) return []; n += (c & 31) * m; m *= 32; } while (c & 32 && i < d.length); v.push(n % 2 ? -(n + 1) / 2 : n / 2); }
  for (i = 0; i + 2 < v.length; i += 3) { t += v[i]; la += v[i + 1]; lo += v[i + 2]; if (Math.abs(la) <= 9e6 && Math.abs(lo) <= 18e6) o.push([la / 1e5, lo / 1e5, base + t * 1000]); }
  return o;
}
function ntRecu() {
  var q = /^#sortie=([A-Za-z0-9]{8,32})\.(\d{1,4})\.(\d{13})\.([\w-]*)$/.exec(location.hash); if (!q) return;
  if (TR && TR.k === q[1]) {
    var P = ntLire(+q[3], q[4]), T = TR, kmn = 0, ok = [], L = null;
    P.forEach(function (p) { if (L) { var d = km(L[0], L[1], p[0], p[1]), h = (p[2] - L[2]) / 36e5; if (d > 3 && h > 0 && d / h > 110) return; kmn += d; } ok.push(p); L = p; });
    if (ok.length >= 2 && (kmn >= T.km * 0.8 || ok.length >= T.pts.length)) { T.pts = ok; T.km = kmn; T.vmax = Math.min(60, Math.max(+q[2] / 10, 0)); }
    ntFin(T);
  }
  location.hash = "carnet";
}
function ntFin(T) { clearTimeout(ntTmr); trUnwatch(); TR = null; trSave(); ckEnd = T && T.pts.length >= 2 && T.km >= 0.05 ? T : { trop: true }; renderCarnet(); }
if (NATIF && $("cbGarde")) $("cbGarde").hidden = true;
window.addEventListener("hashchange", ntRecu);
window.addEventListener("storage", function (e) { if (NATIF && e.key === "nc-trip" && !e.newValue && TR && TR.k) { trUnwatch(); TR = null; trLive(); } }); /* terminée dans une autre fenêtre */
if (/^#sortie=/.test(location.hash)) setTimeout(ntRecu, 0);
function trSimplify(pts) { var n = pts.length, st = Math.max(1, Math.ceil(n / 400)), o = []; for (var i = 0; i < n; i += st) o.push([pts[i][0], pts[i][1]]); var l = pts[n - 1]; if (o[o.length - 1][0] !== l[0] || o[o.length - 1][1] !== l[1]) o.push([l[0], l[1]]); return o; }
(function () {
  var a = $("cbStart"), b = $("cbStop"); if (!a || !b) return;
  a.onclick = function () {
    $("cbErr").textContent = ""; if (!requireProfile($("cbErr"), "Pour enregistrer vos sorties, créez votre compte gratuit.")) return;
    if (!navigator.geolocation) { $("cbErr").textContent = "GPS indisponible sur ce téléphone."; return; }
    TR = { on: true, start: Date.now(), pts: [], km: 0, vmax: 0, v: 0 }; ckEnd = null; if (NATIF) TR.k = ntCle(); trSave(); trWatch(); renderCarnet(); if (NATIF) ntVa("demarrer");
  };
  b.onclick = function () {
    if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Confirmer : terminer la sortie"; setTimeout(function () { b.dataset.ok = ""; b.textContent = "Terminer la sortie"; }, 4000); return; }
    b.dataset.ok = ""; b.textContent = "Terminer la sortie";
    if (NATIF && TR && TR.k) { trUnwatch(); clearTimeout(ntTmr); ntTmr = setTimeout(function () { if (TR) ntFin(TR); }, 6000); ntVa("terminer"); return; } /* sans réponse de l'appli : on garde le trajet de la page */
    trUnwatch(); var T = TR; TR = null; trSave();
    ckEnd = T && T.pts.length >= 2 && T.km >= 0.05 ? T : { trop: true }; renderCarnet();
  };
})();
function ckEndForm() {
  var E = $("cbEnd"); if (!E) return; E.textContent = ""; if (!ckEnd) return;
  var c = el("div", "card"); E.appendChild(c);
  if (ckEnd.trop) { c.appendChild(el("b", 0, "Sortie trop courte")); c.appendChild(el("div", "mu", "Moins de 50 mètres enregistrés : elle n'est pas sauvegardée.")); var ok0 = el("button", "btn g sm", "OK"); ok0.onclick = function () { ckEnd = null; renderCarnet(); }; c.appendChild(ok0); return; }
  var T = ckEnd, dur = (T.pts[T.pts.length - 1][2] || Date.now()) - T.start, f = T.pts[0], l = T.pts[T.pts.length - 1];
  var dep = nearPort(f[0], f[1]), arr = nearPort(l[0], l[1]), vm = dur > 0 ? T.km / (dur / 36e5) / 1.852 : 0;
  c.appendChild(el("b", 0, "Bravo ! Sortie terminée"));
  c.appendChild(el("div", "mu", fKm(T.km) + " km · " + fDurTxt(dur) + " · max " + fKn(T.vmax) + " nœuds · moyenne " + fKn(vm) + " nœuds"));
  c.appendChild(el("div", "mu", dep === arr ? "Autour de " + dep : dep + " → " + arr));
  var ti = el("input", "f"); ti.maxLength = 80; ti.value = "Sortie du " + dFr(new Date(T.start).toISOString().slice(0, 10)); ti.setAttribute("aria-label", "Titre de la sortie");
  var no = el("textarea", "f"); no.rows = 2; no.maxLength = 500; no.placeholder = "Un mot sur la sortie (facultatif)"; no.setAttribute("aria-label", "Note");
  var ph = el("input"); ph.type = "file"; ph.accept = "image/*"; ph.multiple = true; ph.setAttribute("aria-label", "Photos");
  var LP = T.photos || [], room = Math.min(3, 12 - LP.length);
  if (LP.length) { c.appendChild(el("div", "mu", "📷 " + LP.length + " photo" + (LP.length > 1 ? "s" : "") + " prise" + (LP.length > 1 ? "s" : "") + " pendant la sortie, placée" + (LP.length > 1 ? "s" : "") + " sur le trajet")); var lg = el("div", "ck-ph"); trPhList(lg, LP); c.appendChild(lg); }
  var pl = el("label", "l", "Autres photos (jusqu'à " + room + ", facultatif)"); var pu = el("label", "chk"), pc = el("input"); pc.type = "checkbox"; pu.appendChild(pc); pu.appendChild(document.createTextNode(" Partager avec les membres (le début et la fin du trajet sont masqués)"));
  c.appendChild(ti); c.appendChild(no); c.appendChild(pl); c.appendChild(ph); c.appendChild(pu);
  var m = el("div", "err"), sv = el("button", "btn", "Enregistrer dans mon carnet"), dl = el("button", "btn g", "Ne pas enregistrer");
  var r = el("div", "row"); r.style.marginTop = "8px"; r.appendChild(dl); r.appendChild(sv); c.appendChild(r); c.appendChild(m);
  dl.onclick = function () { if (dl.dataset.ok !== "1") { dl.dataset.ok = "1"; dl.textContent = "Confirmer : effacer"; return; } if (LP.length) sb.storage.from("photos").remove(LP.map(function (q) { return q.p; })); ckEnd = null; renderCarnet(); };
  sv.onclick = function () {
    if (!real()) { m.textContent = "Connectez-vous pour enregistrer."; return; }
    sv.disabled = true; m.className = "mu"; m.textContent = "Enregistrement…";
    var files = Array.prototype.slice.call(ph.files || [], 0, Math.max(0, room)), paths = [];
    var chain = Promise.resolve();
    files.forEach(function (fi, i) { chain = chain.then(function () { var path = uid + "/carnet-" + Date.now() + "-" + i + ".jpg"; return shrink(fi, 1400).then(function (blob) { return sb.storage.from("photos").upload(path, blob, { contentType: "image/jpeg" }); }).then(function (q) { if (!q.error) paths.push(path); }); }); });
    chain.then(function () {
      return sb.from("carnet").insert({ lac: LAC_ID, titre: ti.value.trim().slice(0, 80) || "Sortie", note: no.value.trim().slice(0, 500), debut: new Date(T.start).toISOString(), fin: new Date(T.start + dur).toISOString(),
        km: Math.round(T.km * 100) / 100, vmax: Math.round(T.vmax * 10) / 10, vmoy: Math.round(vm * 10) / 10, depart: dep, arrivee: arr, trace: trSimplify(T.pts),
        photos: LP.map(function (q) { return q.p; }).concat(paths), photos_pos: LP.map(function (q) { return q.la != null ? [q.la, q.lo] : null; }).concat(paths.map(function () { return null; })), public: pc.checked });
    }).then(function (q) {
      sv.disabled = false; if (q && q.error) { m.className = "err"; m.textContent = "Enregistrement impossible, réessayez."; return; }
      ckEnd = null; toast(pc.checked ? "Sortie enregistrée et partagée !" : "Sortie enregistrée dans votre carnet"); load("carnet");
    }, function () { sv.disabled = false; m.className = "err"; m.textContent = "Enregistrement impossible, réessayez."; });
  };
}
var CKGO = null;
/* déc. 2026 (idée de Bastien) : photos prises pendant la sortie, placées sur le trajet ; carte détaillée d'une sortie */
function trPhList(box, L) { if (!box) return; box.textContent = ""; (L || []).forEach(function (q) { var im = el("img"); im.src = photoUrl(q.p); im.alt = "Photo de la sortie"; im.onclick = function () { viewPhoto(im.src); }; box.appendChild(im); }); }
function trPhoto(f) {
  if (!f || !TR || !TR.on) return; var L0 = TR.pts[TR.pts.length - 1];
  var pos = new Promise(function (ok) { if (L0 && Date.now() - L0[2] < 120000) { ok([L0[0], L0[1]]); return; }
    try { navigator.geolocation.getCurrentPosition(function (p) { ok([Math.round(p.coords.latitude * 1e5) / 1e5, Math.round(p.coords.longitude * 1e5) / 1e5]); }, function () { ok(L0 ? [L0[0], L0[1]] : null); }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }); } catch (e) { ok(L0 ? [L0[0], L0[1]] : null); } });
  $("cbPh").disabled = true; $("cbPh").textContent = "Envoi de la photo…";
  var path = uid + "/carnet-" + Date.now() + "-live.jpg";
  Promise.all([pos, shrink(f, 1400).then(function (bl) { return sb.storage.from("photos").upload(path, bl, { contentType: "image/jpeg" }); })]).then(function (r) {
    $("cbPh").disabled = false; $("cbPh").textContent = "📷 Photo à cet endroit";
    if (r[1].error) throw r[1].error; if (!TR || !TR.on) return;
    (TR.photos = TR.photos || []).push({ p: path, la: r[0] ? r[0][0] : null, lo: r[0] ? r[0][1] : null }); trSave(); trLive();
    toast(r[0] ? "Photo placée sur votre trajet" : "Photo gardée (position GPS introuvable)");
  }).catch(function () { $("cbPh").disabled = false; $("cbPh").textContent = "📷 Photo à cet endroit"; toast("Envoi impossible (pas de réseau ?). Réessayez un peu plus loin."); });
}
if ($("cbPh")) {
  $("cbPh").onclick = function () { if (TR && TR.photos && TR.photos.length >= 10) { toast("10 photos au maximum par sortie."); return; } $("cbPhIn").value = ""; $("cbPhIn").click(); };
  $("cbPhIn").onchange = function () { trPhoto(this.files && this.files[0]); };
}
/* vie privée : pour les sorties des autres, on masque les 500 premiers et derniers mètres (comme le petit plan) */
function trEnds(pts) { var acc = 0, a, b; for (a = 1; a < pts.length && acc < 0.5; a++) acc += km(pts[a - 1][0], pts[a - 1][1], pts[a][0], pts[a][1]); acc = 0; for (b = pts.length - 2; b > a && acc < 0.5; b--) acc += km(pts[b + 1][0], pts[b + 1][1], pts[b][0], pts[b][1]); return pts.slice(a, b + 1); }
function ckBig(x, mine) {
  var md = modal(x.titre || "Sortie"), bx = md.bx; bx.classList.add("ck-big");
  bx.appendChild(el("div", "mu", fKm(+x.km) + " km · " + fDurTxt(ts(x.fin) - ts(x.debut)) + " · max " + fKn(x.vmax) + " nd · " + (x.depart === x.arrivee ? "autour de " + x.depart : x.depart + " → " + x.arrivee)));
  var sv = document.createElementNS(NS, "svg"); sv.id = "ckBigMap"; sv.setAttribute("viewBox", "0 0 680 410"); sv.setAttribute("class", "cb-map"); bx.appendChild(sv); var pan = el("div", "sp-pan"); pan.hidden = true; bx.appendChild(pan);
  var raw = (x.trace || []).filter(function (p) { return p && p.length >= 2; }), pts = mine || x.coupe || raw.length < 3 ? raw : trEnds(raw);
  drawTrip(sv, raw, !mine && !x.coupe);
  realMap(sv, function (m, LF) {
    if (pts.length < 2) return null; var ll = pts.map(function (p) { return [p[0], p[1]]; }), bnd = LF.latLngBounds(ll);
    LF.polyline(ll, { color: "#0E2A3B", weight: 4, lineJoin: "round" }).addTo(m);
    if (mine) { rmPin(m, LF, ll[0][0], ll[0][1], "rm-dot", '<i style="background:#1f8a5b"></i>', 18); rmPin(m, LF, ll[ll.length - 1][0], ll[ll.length - 1][1], "rm-dot", '<i style="background:#d62f2f"></i>', 18); }
    var f0 = raw[0], l0 = raw[raw.length - 1];
    (x.photos || []).forEach(function (p, i) { var q = (x.photos_pos || [])[i]; if (!q || q[0] == null) return;
      if (!mine && !x.coupe && (km(q[0], q[1], f0[0], f0[1]) < 0.5 || km(q[0], q[1], l0[0], l0[1]) < 0.5)) return; /* pas de photo qui trahirait le port d'attache */
      var u = photoUrl(p); rmPin(m, LF, q[0], q[1], "rm-ph", '<img src="' + u + '" alt="">', 44, function () { if (mine) spPhoto(pan, p, q, md); else viewPhoto(u); }, "Photo de la sortie"); bnd.extend([q[0], q[1]]); });
    return bnd;
  });
  var np = (x.photos_pos || []).filter(Boolean).length;
  bx.appendChild(el("div", "mu", np ? (mine ? L2("Touchez une photo sur la carte pour la voir ou y retourner.", "Tippen Sie auf ein Foto auf der Karte, um es zu sehen oder dorthin zurückzukehren.") : "Touchez une photo sur la carte pour l'agrandir.") : "Les photos prises avec le bouton « 📷 Photo à cet endroit » pendant la sortie apparaissent sur la carte."));
}
function ckCard(x) {
  var c = el("div", "card ck"), mine = x.auteur === uid, dur = ts(x.fin) - ts(x.debut); c.id = "ck-" + x.id;
  if (!mine) { var w = el("div"); w.appendChild(badge(x.auteur)); c.appendChild(w); }
  c.appendChild(el("b", "ck-t", x.titre || "Sortie"));
  c.appendChild(el("div", "mu", dFr(String(x.debut).slice(0, 10)) + " · " + (x.depart === x.arrivee ? "autour de " + x.depart : x.depart + " → " + x.arrivee)));
  c.appendChild(el("div", "ck-s", fKm(+x.km) + " km · " + fDurTxt(dur) + " · max " + fKn(x.vmax) + " nd · moy " + fKn(x.vmoy) + " nd"));
  var sv = document.createElementNS(NS, "svg"); sv.setAttribute("viewBox", "0 0 680 300"); sv.setAttribute("class", "cb-map"); sv.setAttribute("role", "img"); sv.setAttribute("aria-label", "Trajet"); var mw = el("div", "ck-mapw"); mw.appendChild(sv); var npp = (x.photos_pos || []).filter(Boolean).length; mw.appendChild(el("span", "ck-big-b", "⤢ Carte détaillée" + (npp ? " · 📷 " + npp : ""))); mw.onclick = function () { ckBig(x, mine); }; c.appendChild(mw); drawTrip(sv, x.trace, !mine && !x.coupe);
  if (x.note) c.appendChild(el("div", 0, x.note));
  if (mine) { var fr = friendIds(), a0 = ts(x.debut), b0 = ts(x.fin), w2 = {};
    CK.forEach(function (y) { if (y.auteur !== uid && y.public && fr.indexOf(y.auteur) >= 0 && ts(y.debut) < b0 && ts(y.fin) > a0 && P[y.auteur]) w2[P[y.auteur].pseudo] = 1; });
    var nm2 = Object.keys(w2); if (nm2.length) c.appendChild(el("div", "ck-fr", "Sur l'eau en même temps : " + nm2.join(", "))); }
  if (x.photos && x.photos.length) { var g = el("div", "ck-ph"); x.photos.forEach(function (p) { var im = el("img"); im.src = photoUrl(p); im.alt = "Photo de la sortie"; im.loading = "lazy"; im.onclick = function () { viewPhoto(im.src); }; g.appendChild(im); }); c.appendChild(g); }
  var A = el("div", "row"); A.style.marginTop = "8px";
  if (mine) {
    var sh = el("button", "btn g sm", x.public ? "Ne plus partager" : "Partager avec les membres");
    sh.onclick = function () { sh.disabled = true; sb.from("carnet").update({ public: !x.public }).eq("id", x.id).then(function (q) { if (q.error) toast("Action impossible."); else toast(x.public ? "Sortie redevenue privée" : "Sortie partagée avec les membres"); load("carnet"); }); };
    var de = el("button", "btn g sm", "Supprimer"); de.style.color = "var(--red)";
    de.onclick = function () { if (de.dataset.ok !== "1") { de.dataset.ok = "1"; de.textContent = "Confirmer"; return; } sb.from("carnet").delete().eq("id", x.id).then(function () { if (x.photos && x.photos.length) sb.storage.from("photos").remove(x.photos); load("carnet"); }); };
    var gx = el("button", "btn g sm", "Exporter (GPX)"); gx.onclick = function () { ckGpx(x); };
    A.appendChild(sh); A.appendChild(gx); A.appendChild(de); if (x.public) c.insertBefore(el("span", "ck-pub", "Partagée"), c.firstChild);
  } else {
    if (P[x.auteur]) { var wr = el("button", "btn g sm", "Écrire"); wr.onclick = function () { openThread(x.auteur, "Belle sortie « " + (x.titre || "") + " » ! "); }; A.appendChild(wr); }
    if (isAdmin) { var ad = el("button", "btn g sm", "Retirer (admin)"); ad.onclick = function () { if (confirm("Retirer cette sortie ?")) sb.from("carnet").delete().eq("id", x.id).then(function () { load("carnet"); }); }; A.appendChild(ad); }
  }
  if (x.public) c.appendChild(ckLikes(x, mine));
  if (A.firstChild) c.appendChild(A);
  return c;
}
/* j'aime sur les sorties partagées (déc. 2026) : un cœur, le nombre et qui a aimé ; l'auteur reçoit une notification groupée */
var CK_HEART = "M12 21s-7.5-4.6-9.6-9.2C1 8.6 2.9 5 6.4 5c2.1 0 3.6 1.2 4.6 2.7C12 6.2 13.5 5 15.6 5 19.1 5 21 8.6 19.6 11.8 17.5 16.4 12 21 12 21z";
function ckLikes(x, mine) {
  var R = el("div", "ck-like"), L = SLK.filter(function (l) { return l.sortie_id === x.id && !isBl(l.uid); });
  var moi = L.some(function (l) { return l.uid === uid; }), names = L.filter(function (l) { return l.uid !== uid && P[l.uid]; }).map(function (l) { return P[l.uid].pseudo; });
  if (!mine) {
    var b = el("button", "ck-lb" + (moi ? " on" : "")); b.type = "button"; b.setAttribute("aria-pressed", moi ? "true" : "false");
    var sv = document.createElementNS(NS, "svg"); sv.setAttribute("viewBox", "0 0 24 24"); var pa = document.createElementNS(NS, "path"); pa.setAttribute("d", CK_HEART); sv.appendChild(pa); b.appendChild(sv);
    b.appendChild(el("span", 0, "J'aime"));
    b.onclick = function () {
      if (!real()) { toast("Créez votre compte gratuit pour aimer les sorties."); return; }
      b.disabled = true;
      var q = moi ? sb.from("sortie_likes").delete().eq("sortie_id", x.id).eq("uid", uid) : sb.from("sortie_likes").insert({ sortie_id: x.id });
      q.then(function (r) {
        b.disabled = false; if (r.error) { toast("Action impossible. Réessayez."); return; }
        if (moi) SLK = SLK.filter(function (l) { return !(l.sortie_id === x.id && l.uid === uid); }); else SLK.push({ sortie_id: x.id, uid: uid });
        R.replaceWith(ckLikes(x, mine));
      });
    };
    R.appendChild(b);
  }
  var n = L.length;
  if (n) {
    var who = moi ? ["vous"].concat(names) : names, txt;
    if (mine) txt = n + " j'aime · " + (who.length <= 3 ? who.join(", ") : who.slice(0, 3).join(", ") + " et " + (who.length - 3) + " autre" + (who.length - 3 > 1 ? "s" : ""));
    else txt = n === 1 ? (moi ? "Vous aimez cette sortie" : "1 j'aime") : n + " j'aime";
    R.appendChild(el("span", "ck-ln", txt));
  } else if (mine) R.appendChild(el("span", "ck-ln", "Pas encore de j'aime"));
  return R;
}
function renderCarnet() {
  if (!$("cbMine")) return; spRendu(); trLive(); ckEndForm();
  var M = $("cbMine"), U = $("cbPub"); M.textContent = ""; U.textContent = "";
  if (!real()) { M.appendChild(el("p", "mu", "Créez votre compte gratuit pour garder vos sorties.")); return; }
  var mine = CK.filter(function (x) { return x.auteur === uid; }), pub = CK.filter(function (x) { return x.auteur !== uid && x.public && !isBl(x.auteur); });
  if (mine.length) M.appendChild(ckSeason(mine));
  var shown = isPremium() ? mine : mine.slice(0, 5);
  shown.forEach(function (x) { M.appendChild(ckCard(x)); });
  if (shown.length < mine.length) M.appendChild(el("div", "note", "Vos " + (mine.length - shown.length) + " sorties plus anciennes sont gardées : elles sont visibles avec Nauticonnect+."));
  if (!mine.length) M.appendChild(el("p", "mu vide", "Ton carnet est encore vierge. Touche « Démarrer ma sortie » en larguant les amarres !"));
  pub.slice(0, 20).forEach(function (x) { U.appendChild(ckCard(x)); });
  if (!pub.length) U.appendChild(el("p", "mu vide", "Personne n'a encore partagé de sortie. Montre la tienne aux autres !"));
  /* arrivé depuis le bandeau du salon : on descend jusqu'à cette sortie et on l'encadre */
  if (CKGO && Date.now() - CKGO.t < 15000) { var g = $("ck-" + CKGO.id); if (!g) { var hit = pub.filter(function (x) { return String(x.id) === CKGO.id; })[0]; if (hit) { g = ckCard(hit); U.insertBefore(g, U.firstChild); } } if (g) { g.classList.add("al-go"); CKGO = null; setTimeout(function () { try { g.scrollIntoView({ behavior: "smooth", block: "center" }); } catch (e) {} }, 150); } }
}
/* bandeau vert dans le salon : sorties partagées dans les dernières 24 h */
function ckBanners(box) {
  var lim = Date.now() - 864e5;
  CK.filter(function (x) { return x.public && x.auteur !== uid && P[x.auteur] && !isBl(x.auteur) && ts(x.t) > lim; }).slice(0, 2).forEach(function (x) {
    var b = el("button", "wa-pav wa-ck"); b.type = "button"; b.appendChild(el("i", 0, ""));
    var t = el("span"); t.appendChild(el("b", 0, P[x.auteur].pseudo)); t.appendChild(document.createTextNode(" a partagé sa sortie : " + fKm(+x.km) + " km · " + (x.depart === x.arrivee ? "autour de " + x.depart : x.depart + " → " + x.arrivee)));
    t.appendChild(el("small", 0, "Touchez pour voir le trajet")); b.appendChild(t); b.onclick = function () { CKGO = { id: String(x.id), t: Date.now() }; location.hash = "carnet"; }; box.appendChild(b); /* ouvre directement la sortie partagée (déc. 2026) */
  });
}

/* ---- Ma saison : statistiques de l'année ---- */
function ckSeason(mine) {
  var y = new Date().getFullYear(), L = mine.filter(function (x) { return new Date(x.debut).getFullYear() === y; });
  var c = el("div", "card ck-season"); c.appendChild(el("b", "ck-t", "Ma saison " + y));
  if (!L.length) { c.appendChild(el("div", "mu", "Pas encore de sortie cette année.")); return c; }
  var km0 = 0, ms = 0, rec = L[0], lon = L[0], ports = {};
  L.forEach(function (x) { km0 += +x.km || 0; ms += Math.max(0, ts(x.fin) - ts(x.debut)); if (+x.vmax > +rec.vmax) rec = x; if (+x.km > +lon.km) lon = x; [x.depart, x.arrivee].forEach(function (p) { if (p) ports[p] = (ports[p] || 0) + 1; }); });
  var fav = Object.keys(ports).sort(function (a, b) { return ports[b] - ports[a]; })[0];
  var g = el("div", "cb-stats");
  [[String(L.length), "sortie" + (L.length > 1 ? "s" : "")], [fKm(km0), "km"], [fDurTxt(ms).replace(" min", " m"), "sur l'eau"], [fKn(rec.vmax), "record (nd)"]].forEach(function (v) { var d = el("div"); d.appendChild(el("b", 0, v[0])); d.appendChild(el("span", 0, v[1])); g.appendChild(d); });
  c.appendChild(g);
  c.appendChild(el("div", "mu", "Plus longue sortie : " + (lon.titre || "Sortie") + " · " + fKm(+lon.km) + " km"));
  if (fav) c.appendChild(el("div", "mu", "Port le plus fréquenté : " + fav));
  return c;
}
/* ---- export GPX (Google Earth, Navionics, etc.) ---- */
/* ================= MES SPOTS (29 déc. 2026) : points GPS privés, gardés dans « Mes sorties », avec retour à la boussole =================
   Le spot est d'abord gardé sur le téléphone, puis envoyé dès qu'il y a du réseau : rien ne se perd au milieu du lac.
   m = à envoyer, x = à effacer, f = photo pas encore envoyée. */
var SP = [], SPU = null, SPL = null, SPB = false, SPN = 0, SPTAB = 0, SPPOS = null, SPURL = {}, SPMAX = 200;
var SP_PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.4"/></svg>';
function spGarde() {
  if (!SPU) return true; var k = "nc-spots-" + SPU, j = JSON.stringify(SP); ls(k, j);
  return ls(k) === j;
}
function spPose() {
  if (!real()) { SP = []; SPU = null; SPL = null; return; }
  if (SPU === uid) return; SPU = uid; SPL = null; SPN = 0; SPURL = {};
  try { SP = JSON.parse(ls("nc-spots-" + uid) || "[]"); } catch (e) { SP = []; } if (!Array.isArray(SP)) SP = [];
}
/* déconnexion : on ne laisse sur le téléphone que ce qui n'est pas encore envoyé */
function spOubli(id, tout) {
  var k = "nc-spots-" + id, L = []; try { L = JSON.parse(ls(k) || "[]"); } catch (e) {}
  L = tout || !Array.isArray(L) ? [] : L.filter(function (x) { return x.m || x.x; });
  try { if (L.length) localStorage.setItem(k, JSON.stringify(L)); else localStorage.removeItem(k); } catch (e) {}
  SP = []; SPU = null; SPL = null;
}
function spVus() { return SP.filter(function (x) { return !x.x; }); }
function spId() { var a = new Uint8Array(16), h; crypto.getRandomValues(a); a[6] = a[6] & 15 | 64; a[8] = a[8] & 63 | 128; h = Array.prototype.map.call(a, function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); return h.slice(0, 8) + "-" + h.slice(8, 12) + "-" + h.slice(12, 16) + "-" + h.slice(16, 20) + "-" + h.slice(20); }
function spEnvoi(x) {
  var m = x.m;
  if (x.x) return sb.from("spots").delete().eq("id", x.id).then(function (r) {
    if (r.error) throw r.error; SP = SP.filter(function (y) { return y !== x; }); spGarde();
    if (x.photo && x.photo.indexOf("prives/") === 0) return sb.storage.from("prives").remove([x.photo.slice(7)]).catch(function () {});
  });
  var avant = Promise.resolve();
  if (x.f) { var p = uid + "/spots/" + x.id + ".jpg";
    avant = fetch(x.f).then(function (r) { return r.blob(); }).then(function (b) { return sb.storage.from("prives").upload(p, b, { contentType: "image/jpeg" }); })
      .then(function (r) { if (r.error && !/exist|duplicate/i.test(r.error.message || "")) throw r.error; x.photo = "prives/" + p; delete x.f; spGarde(); }); }
  return avant.then(function () { return sb.from("spots").upsert({ id: x.id, lac: x.lac, nom: x.nom, la: x.la, lo: x.lo, photo: x.photo || null, t: x.t }); })
    .then(function (r) { if (r.error) throw r.error; if (x.m === m) delete x.m; spGarde(); });
}
function spSync(force) {
  spPose(); if (!sb || !SPU || SPB || navigator.onLine === false || (!force && Date.now() < SPN)) return;
  SPB = true; var qui = uid, ch = Promise.resolve();
  SP.filter(function (x) { return x.m || x.x; }).forEach(function (x) { ch = ch.then(function () { if (uid !== qui) throw new Error("compte"); return spEnvoi(x); }); });
  ch.then(function () { return sb.from("spots").select("id,lac,nom,la,lo,photo,t").order("t", { ascending: false }).limit(500); }).then(function (r) {
    if (r.error) throw r.error; if (uid !== qui || SPU !== qui) return;
    var ici = SP.filter(function (x) { return x.m || x.x; }), ids = {}; ici.forEach(function (x) { ids[x.id] = 1; });
    SP = ici.concat((r.data || []).filter(function (x) { return !ids[x.id]; })); SPL = qui; SPN = 0; spGarde();
  }).catch(function () { SPN = Date.now() + 45000; }).then(function () { SPB = false; if (cur() === "carnet") spRendu(); });
}
/* reprise automatique : toutes les 15 s s'il reste quelque chose à envoyer, et au retour du réseau */
setInterval(function () { if (document.hidden) return; spPose(); if (SP.some(function (x) { return x.m || x.x; })) spSync(); }, 15000);
window.addEventListener("online", function () { SPN = 0; setTimeout(function () { spPose(); if (SP.some(function (x) { return x.m || x.x; })) spSync(true); }, 1500); });

/* où suis-je ? (sortie en cours, boussole ou dernière position lue), 5 minutes au plus */
function spIci() {
  var L = TR && TR.on && TR.pts[TR.pts.length - 1];
  if (L && Date.now() - L[2] < 3e5) return { la: L[0], lo: L[1] };
  return SPPOS && Date.now() - SPPOS.t < 3e5 ? SPPOS : null;
}
function spLire(ok, ko) {
  if (!navigator.geolocation) { if (ko) ko({ code: 2 }); return; }
  navigator.geolocation.getCurrentPosition(function (p) { SPPOS = { la: Math.round(p.coords.latitude * 1e5) / 1e5, lo: Math.round(p.coords.longitude * 1e5) / 1e5, p: Math.round(p.coords.accuracy || 0), t: Date.now() }; ok(SPPOS); }, ko || function () {}, { enableHighAccuracy: true, timeout: 12000, maximumAge: 2000 });
}
/* distances de la liste : seulement si le GPS est déjà autorisé, jamais de demande surprise */
var spLu = 0;
function spLoc() {
  if (spIci() || Date.now() - spLu < 60000 || !navigator.permissions || !navigator.permissions.query) return; spLu = Date.now();
  navigator.permissions.query({ name: "geolocation" }).then(function (r) { if (r.state === "granted") spLire(function () { if (cur() === "carnet") spRendu(); }); }, function () {});
}
function spDist(d) { return d < 1 ? Math.max(10, Math.round(d * 100) * 10) + " m" : fKm(d) + " km"; }
function spCap(a, x) { var b = bsBearing(a.la, a.lo, x.la, x.lo); return L2("cap ", "Kurs ") + Math.round(b) % 360 + "° " + BSDIR[Math.round(b / 22.5) % 16]; }
function spOu(x) {
  var a = spIci(), t = a ? (function (d) { return d < .05 ? L2("Vous y êtes", "Sie sind da") : spDist(d) + " · " + spCap(a, x); })(km(a.la, a.lo, x.la, x.lo)) : x.t ? L2("Gardé le ", "Gespeichert am ") + new Date(x.t).toLocaleDateString("fr-CH", { day: "numeric", month: "long", year: "numeric" }) : "";
  return t + (x.m ? L2(" · envoyé dès qu'il y a du réseau", " · wird gesendet, sobald Netz da ist") : "");
}
function spVignette(x, cls) {
  var w = el("div", cls || "sp-pin"); w.innerHTML = SP_PIN; if (!x.f && !x.photo) return w;
  var im = el("img"); im.alt = ""; im.onload = function () { w.textContent = ""; w.classList.add("ph"); w.appendChild(im); };
  if (x.f) im.src = x.f;
  else if (x.photo.indexOf("photos/") === 0) im.src = photoUrl(x.photo.slice(7));
  else { var p = x.photo.slice(7), c = SPURL[p]; if (c && c.t > Date.now()) im.src = c.u; else if (sb) sb.storage.from("prives").createSignedUrl(p, 3600).then(function (r) { if (r.data && r.data.signedUrl) { SPURL[p] = { u: r.data.signedUrl, t: Date.now() + 3e6 }; im.src = r.data.signedUrl; } }, function () {}); }
  return w;
}
function spGuide(n, la, lo, md) { if (md) md.close(); setTimeout(function () { bsGuide(n, la, lo); if (BS.target) BS.target.sp = 1; }, md ? 150 : 0); }
/* garder un spot : ici et maintenant, ou à l'endroit d'une photo (pos + photo) */
function spForm(pos, photo, nom0) {
  if (!requireProfile(null, L2("Pour garder vos spots, créez votre compte gratuit.", "Um Ihre Spots zu speichern, erstellen Sie Ihr kostenloses Konto."))) return;
  spPose(); if (spVus().length >= SPMAX) { toast(L2("200 spots au maximum. Supprimez-en un d'abord.", "Höchstens 200 Spots. Löschen Sie zuerst einen.")); return; }
  var md = modal(L2("Garder ce spot", "Diesen Spot speichern"), null, true), bx = md.bx, la = pos ? pos[0] : null, lo = pos ? pos[1] : null, f = null;
  var st = el("div", "mu"), re = el("button", "btn g sm", L2("Réessayer", "Nochmals")); re.type = "button"; re.hidden = true; bx.appendChild(st); bx.appendChild(re);
  bx.appendChild(el("label", "l", L2("Nom du spot", "Name des Spots"))); var nm = el("input", "f"); nm.maxLength = 40; nm.value = nom0 || ""; nm.placeholder = L2("Mouillage du soir, coin aux perches…", "Abendbucht, Egli-Platz…"); nm.setAttribute("aria-label", L2("Nom du spot", "Name des Spots")); bx.appendChild(nm);
  if (!photo) {
    var fi = el("input"); fi.type = "file"; fi.accept = "image/*"; fi.hidden = true; var fb = el("button", "btn g", L2("Ajouter une photo (facultatif)", "Foto hinzufügen (freiwillig)")), pv = el("img", "ph-prev"); fb.type = "button"; pv.hidden = true; pv.alt = ""; fb.style.marginTop = "8px"; bx.appendChild(pv); bx.appendChild(fb); bx.appendChild(fi);
    fb.onclick = function () { fi.click(); };
    fi.onchange = function () { var g = fi.files && fi.files[0]; if (!g) return; fb.disabled = true;
      shrink(g, 1000).then(function (b) { return new Promise(function (ok, ko) { var r = new FileReader(); r.onload = function () { ok(r.result); }; r.onerror = ko; r.readAsDataURL(b); }); }).then(function (u) { f = u; pv.src = u; pv.hidden = false; fb.textContent = L2("Changer la photo", "Foto ändern"); }).catch(function () { toast(L2("Photo illisible, essayez-en une autre.", "Foto nicht lesbar, versuchen Sie ein anderes.")); }).then(function () { fb.disabled = false; }); };
  }
  bx.appendChild(el("p", "mu sp-pv", L2("Vous seul voyez vos spots.", "Nur Sie sehen Ihre Spots.")));
  var sv = el("button", "btn", L2("Enregistrer", "Speichern")); sv.type = "button"; bx.appendChild(sv);
  function pret(t, bon) { st.textContent = t; sv.disabled = !bon; re.hidden = bon && !/±/.test(t); }
  function cherche() {
    pret(L2("Recherche de votre position…", "Ihre Position wird gesucht…"), false); re.hidden = true;
    spLire(function (p) { la = p.la; lo = p.lo;
      if (p.p > 200) pret(L2("Position trop imprécise (± " + p.p + " m). Restez à l'air libre et réessayez.", "Position zu ungenau (± " + p.p + " m). Bleiben Sie im Freien und versuchen Sie es nochmals."), false);
      else pret(p.p > 40 ? L2("Position peu précise (± " + p.p + " m).", "Position wenig genau (± " + p.p + " m).") : L2("Position trouvée. Donnez-lui un nom pour la retrouver.", "Position gefunden. Geben Sie ihr einen Namen."), true);
    }, function (e) {
      var L = TR && TR.on && TR.pts[TR.pts.length - 1]; /* GPS muet : on prend le dernier point de la sortie, s'il est tout frais */
      if (L && Date.now() - L[2] < 120000) { la = L[0]; lo = L[1]; pret(L2("Dernière position de votre sortie. Donnez-lui un nom pour la retrouver.", "Letzte Position Ihrer Ausfahrt. Geben Sie ihr einen Namen."), true); return; }
      pret(e && e.code === 1 ? L2("GPS refusé : autorisez la position pour Nauticonnect.", "GPS verweigert: Erlauben Sie den Standort für Nauticonnect.") : L2("Position introuvable. Restez à l'air libre et réessayez.", "Position nicht gefunden. Bleiben Sie im Freien und versuchen Sie es nochmals."), false); });
  }
  re.onclick = cherche;
  if (pos) pret(L2("À l'endroit de la photo. Donnez-lui un nom pour le retrouver.", "Am Ort des Fotos. Geben Sie ihm einen Namen."), true); else cherche();
  sv.onclick = function () {
    if (la == null || SPU !== uid) return;
    var x = { id: spId(), lac: LAC_ID, nom: nm.value.trim().slice(0, 40) || L2("Spot du ", "Spot vom ") + new Date().toLocaleDateString("fr-CH", { day: "numeric", month: "long" }), la: la, lo: lo, photo: photo || null, t: new Date().toISOString(), m: Date.now() };
    if (f) x.f = f; SP.unshift(x);
    if (!spGarde() && x.f) { delete x.f; if (spGarde()) toast(L2("Spot gardé, mais sans la photo : mémoire du téléphone pleine.", "Spot gespeichert, aber ohne Foto: Telefonspeicher voll."), 5000); }
    else toast(L2("Spot gardé dans « Mes spots »", "Spot in « Meine Spots » gespeichert"));
    md.close(); if (cur() === "carnet") spRendu(); spSync(true);
  };
}
function spFiche(x) {
  var md = modal(x.nom, null, true), bx = md.bx; md.bx.querySelector(".ph-hd b").setAttribute("data-nt", "");
  bx.appendChild(el("div", "mu", spOu(x)));
  if (x.f || x.photo) { var v = spVignette(x, "sp-gd"); v.onclick = function () { var i = v.querySelector("img"); if (i) viewPhoto(i.src); }; bx.appendChild(v); }
  var sv = document.createElementNS(NS, "svg"); sv.id = "spMap"; sv.setAttribute("viewBox", "0 0 680 300"); sv.setAttribute("class", "cb-map"); bx.appendChild(sv); drawTrip(sv, [[x.la, x.lo], [x.la, x.lo]]);
  realMap(sv, function (m, LF) { rmPin(m, LF, x.la, x.lo, "rm-dot", '<i style="background:#e0a82b"></i>', 22); return LF.latLngBounds([[x.la, x.lo], [x.la, x.lo]]); });
  var go = el("button", "btn", L2("Me guider", "Führen")); go.type = "button"; go.onclick = function () { spGuide(x.nom, x.la, x.lo, md); }; bx.appendChild(go);
  var r = el("div", "row"), nm = el("input", "f"), ok = el("button", "btn g", L2("Renommer", "Umbenennen")), de = el("button", "btn g", L2("Supprimer ce spot", "Diesen Spot löschen")); r.style.marginTop = "12px"; ok.type = de.type = "button"; nm.maxLength = 40; nm.value = x.nom; nm.style.margin = "0"; de.style.marginTop = "8px"; nm.setAttribute("aria-label", L2("Nom du spot", "Name des Spots")); r.appendChild(nm); r.appendChild(ok); bx.appendChild(r); de.style.color = "var(--red)"; bx.appendChild(de);
  function lui() { return SP.filter(function (y) { return y.id === x.id; })[0]; }
  ok.onclick = function () { var y = lui(), n = nm.value.trim().slice(0, 40); if (!y || !n) return; y.nom = n; y.m = Date.now(); spGarde(); md.close(); toast(L2("Spot renommé", "Spot umbenannt")); spRendu(); spSync(true); };
  de.onclick = function () { if (de.dataset.ok !== "1") { de.dataset.ok = "1"; de.textContent = L2("Confirmer : supprimer", "Bestätigen: löschen"); return; }
    var y = lui(); if (y) { y.x = 1; delete y.f; spGarde(); } md.close(); toast(L2("Spot supprimé", "Spot gelöscht")); spRendu(); spSync(true); };
}
function spOnglet(n) { SPTAB = n; if (n) { spLoc(); spSync(); } spRendu(); }
function spRendu() {
  var A = $("cbT1"), B = $("cbT2"); if (!A || !B) return; spPose();
  var L = spVus(); A.hidden = !!SPTAB; B.hidden = !SPTAB;
  $("cbO1").className = "btn" + (SPTAB ? " g" : ""); $("cbO2").className = "btn" + (SPTAB ? "" : " g"); $("cbO1").setAttribute("aria-pressed", SPTAB ? "false" : "true"); $("cbO2").setAttribute("aria-pressed", SPTAB ? "true" : "false");
  $("cbO2").textContent = L2("Mes spots", "Meine Spots") + (L.length ? " (" + L.length + ")" : "");
  if (SPU && SPL !== SPU && !SPB) spSync();
  if (!SPTAB) return;
  B.textContent = "";
  B.appendChild(el("p", "lead", L2("Vos coins à vous : personne d'autre ne les voit. La boussole vous y ramène.", "Ihre eigenen Plätze: Niemand sonst sieht sie. Der Kompass führt Sie zurück.")));
  var a = spIci(); if (a) L.sort(function (p, q) { return km(a.la, a.lo, p.la, p.lo) - km(a.la, a.lo, q.la, q.lo); }); else L.sort(function (p, q) { return ts(q.t) - ts(p.t); });
  L.forEach(function (x) {
    var c = el("div", "card sp-l"), t = el("button", "sp-t"), n = el("b", 0, x.nom); t.type = "button"; n.setAttribute("data-nt", "");
    t.appendChild(spVignette(x)); var d = el("span"); d.appendChild(n); d.appendChild(el("span", "mu", spOu(x))); t.appendChild(d); t.onclick = function () { spFiche(x); };
    var g = el("button", "btn", L2("Me guider", "Führen")); g.type = "button"; g.onclick = function () { spGuide(x.nom, x.la, x.lo); }; c.appendChild(t); c.appendChild(g); B.appendChild(c);
  });
  if (!L.length) B.appendChild(el("p", "mu vide", real() ? L2("Pas encore de spot. Quand vous êtes bien quelque part, touchez le bouton ci-dessous.", "Noch kein Spot. Wenn es Ihnen irgendwo gefällt, tippen Sie auf den Knopf unten.") : L2("Créez votre compte gratuit pour garder vos spots.", "Erstellen Sie Ihr kostenloses Konto, um Ihre Spots zu speichern.")));
  var k = el("button", "btn sp-go"); k.type = "button"; k.innerHTML = SP_PIN; k.appendChild(document.createTextNode(L2("Garder l'endroit où je suis", "Meinen Standort speichern"))); k.onclick = function () { spForm(); }; B.appendChild(k);
  B.appendChild(el("p", "mu sp-pv", L2("Une photo prise pendant une sortie peut aussi devenir un spot : ouvrez la carte de la sortie et touchez la photo.", "Auch ein Foto von einer Ausfahrt kann ein Spot werden: Öffnen Sie die Karte der Ausfahrt und tippen Sie auf das Foto.")));
}
if ($("cbO1")) { $("cbO1").onclick = function () { spOnglet(0); }; $("cbO2").onclick = function () { spOnglet(1); }; $("cbSpot").onclick = function () { spForm(); }; }
/* carte d'une de mes sorties : la photo touchée s'ouvre sous la carte, avec « Me guider » et « Garder comme spot » */
function spPhoto(box, p, q, md) {
  box.textContent = ""; box.hidden = false; var u = photoUrl(p), h = /carnet-(\d{13})-live/.exec(p), a = spIci(), l = el("div", "sp-ph"), im = el("img"), d = el("div"); im.src = u; im.alt = L2("Photo de la sortie", "Foto der Ausfahrt"); im.onclick = function () { viewPhoto(u); };
  d.appendChild(el("b", 0, h ? L2("Photo de ", "Foto von ") + new Date(+h[1]).toLocaleTimeString("fr-CH", { hour: "2-digit", minute: "2-digit" }) : L2("Photo de la sortie", "Foto der Ausfahrt")));
  d.appendChild(el("div", "mu", a ? spDist(km(a.la, a.lo, q[0], q[1])) + " · " + spCap(a, { la: q[0], lo: q[1] }) : L2("Touchez la photo pour l'agrandir.", "Tippen Sie auf das Foto, um es zu vergrössern."))); l.appendChild(im); l.appendChild(d); box.appendChild(l);
  spPose(); var deja = spVus().some(function (x) { return x.photo === "photos/" + p; }), g = el("button", "btn", L2("Me guider", "Führen")), k = el("button", "btn g", deja ? L2("Déjà dans vos spots", "Bereits in Ihren Spots") : L2("Garder comme spot", "Als Spot speichern")); g.type = k.type = "button"; k.disabled = deja; k.style.marginTop = "8px";
  g.onclick = function () { spGuide(L2("Photo de la sortie", "Foto der Ausfahrt"), q[0], q[1], md); };
  k.onclick = function () { md.close(); spForm(q, "photos/" + p); }; box.appendChild(g); box.appendChild(k);
  try { box.scrollIntoView({ behavior: "smooth", block: "end" }); } catch (e) {}
}

function ckGpx(x) {
  var esc = function (t) { return String(t || "").replace(/[<>&"']/g, function (ch) { return { "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[ch]; }); };
  var pts = (x.trace || []).map(function (p) { return '<trkpt lat="' + p[0] + '" lon="' + p[1] + '"></trkpt>'; }).join("\n");
  var gpx = '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Nauticonnect" xmlns="http://www.topografix.com/GPX/1/1">\n<metadata><name>' + esc(x.titre) + '</name><time>' + new Date(x.debut).toISOString() + '</time></metadata>\n<trk><name>' + esc(x.titre) + '</name><desc>' + esc(fKm(+x.km) + " km · " + x.depart + " → " + x.arrivee) + '</desc><trkseg>\n' + pts + '\n</trkseg></trk>\n</gpx>\n';
  var name = "nauticonnect-" + String(x.debut).slice(0, 10) + ".gpx", blob = new Blob([gpx], { type: "application/gpx+xml" });
  try {
    var file = new File([blob], name, { type: "application/gpx+xml" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: x.titre || "Sortie" }).catch(function () {}); return; }
  } catch (e) {}
  var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast("Fichier GPX téléchargé");
}

/* ================= PRÉVISIONS DÉTAILLÉES : mes ports, 3 jours, toutes les 3 heures ================= */
var FC = null, fcBusy = false;
function fcPorts() {
  var L = [], p = me(), seen = {};
  if (p && p.port) { var z = Z.filter(function (x) { return x[0] === p.port; })[0]; if (z) { L.push({ k: "home", n: z[0].replace(/\s*\((F|CH)\)\s*$/, ""), la: z[1], lo: z[2] }); seen[L[0].n] = 1; } }
  Object.keys(favs || {}).forEach(function (id) { var g = PGPS[id], po = PORTS.filter(function (x) { return x.id === id; })[0]; if (g && po && !seen[po.n]) { L.push({ k: id, n: po.n, la: g[0], lo: g[1] }); seen[po.n] = 1; } });
  return L.slice(0, 4);
}
function fcLoad() {
  var box = $("fcBox"); if (!box) return;
  var L = fcPorts(), key = L.map(function (x) { return x.k; }).join(",");
  if (!L.length) { box.textContent = ""; box.appendChild(el("p", "mu", "Choisissez votre port d'attache dans Mon profil, ou touchez ★ sur des ports dans « Ports » : leurs prévisions s'afficheront ici.")); return; }
  if (!FC) { try { var c = JSON.parse(ls("nc-fc") || "null"); if (c && c.key === key && Date.now() - c.at < 30 * 6e4) FC = c; } catch (e) {} }
  if (FC && FC.key === key && Date.now() - FC.at < 30 * 6e4) { fcRender(); return; }
  if (fcBusy) return; fcBusy = true; if (!FC) { box.textContent = ""; box.appendChild(skel(4, "Chargement des prévisions")); }
  var u = "https://api.open-meteo.com/v1/forecast?latitude=" + L.map(function (x) { return x.la; }).join(",") + "&longitude=" + L.map(function (x) { return x.lo; }).join(",") +
    "&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m&forecast_days=3&wind_speed_unit=kn&timezone=Europe%2FZurich";
  fetch(u).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (j) {
    if (!Array.isArray(j)) j = [j];
    FC = { at: Date.now(), key: key, ports: L.map(function (p, i) { var h = (j[i] && j[i].hourly) || {}; return { n: p.n, home: p.k === "home", t: h.time || [], s: h.wind_speed_10m || [], d: h.wind_direction_10m || [], g: h.wind_gusts_10m || [] }; }) };
    ls("nc-fc", JSON.stringify(FC));
  }).catch(function () { if (!FC) { box.textContent = ""; box.appendChild(el("p", "mu", "Prévisions indisponibles pour le moment. Réessayez plus tard.")); } }).then(function () { fcBusy = false; if (FC) fcRender(); });
}
function fcCat(s, g) { return g >= 25 || s >= 20 ? ["eviter", "À éviter"] : s >= 12 ? ["sport", "Sportif"] : s >= 5 ? ["bon", "Agréable"] : ["calme", "Calme"]; }
function fcRender() {
  var box = $("fcBox"); if (!box || !FC) return; box.textContent = "";
  var now = Date.now() - 18e5, J = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
  var ports = isPremium() ? FC.ports : FC.ports.slice(0, 1);
  ports.forEach(function (p) {
    var c = el("div", "card fc"), h = el("div", "fc-h"); h.appendChild(el("b", 0, p.n)); if (p.home) h.appendChild(el("span", "fc-tag", "Mon port")); c.appendChild(h);
    var strip = el("div", "fc-strip"), lastDay = "";
    for (var i = 0; i < p.t.length; i++) {
      var tt = new Date(p.t[i]).getTime(), hr = new Date(p.t[i]).getHours(); if (tt < now || hr % 3) continue;
      var dd = new Date(p.t[i]), dk = dd.toDateString();
      if (dk !== lastDay) { lastDay = dk; var isToday = dk === new Date().toDateString(); strip.appendChild(el("div", "fc-day", isToday ? "Auj." : J[dd.getDay()] + " " + dd.getDate())); }
      var cat = fcCat(p.s[i], p.g[i]), cell = el("div", "fc-c " + cat[0]); cell.title = cat[1];
      cell.appendChild(el("small", 0, hr + "h"));
      var ar = el("span", "fc-ar", "↓"); ar.style.transform = "rotate(" + Math.round(p.d[i] || 0) + "deg)"; ar.setAttribute("aria-label", "vent du " + (BSDIR ? BSDIR[Math.round((p.d[i] || 0) / 22.5) % 16] : "")); cell.appendChild(ar);
      cell.appendChild(el("b", 0, String(Math.round(p.s[i] || 0)))); cell.appendChild(el("small", 0, "raf. " + Math.round(p.g[i] || 0)));
      strip.appendChild(cell);
    }
    c.appendChild(strip); box.appendChild(c);
  });
  if (ports.length < FC.ports.length) box.appendChild(el("div", "note", "Les prévisions de vos autres ports sont disponibles avec Nauticonnect+."));
  var lg = el("div", "leg fc-leg"); [["calme", "Calme < 5 nd"], ["bon", "Agréable 5–12"], ["sport", "Sportif 12–20"], ["eviter", "À éviter 20+ ou rafales 25+"]].forEach(function (x) { var sp = el("span"); sp.appendChild(el("i", "fc-c " + x[0], "")); sp.appendChild(document.createTextNode(x[1])); lg.appendChild(sp); });
  box.appendChild(lg);
  box.appendChild(el("p", "mu", "Vent moyen et rafales en nœuds, toutes les 3 heures. La flèche montre où va le vent. Prévisions du modèle MétéoSuisse (via Open-Meteo), mises à jour toutes les 30 minutes."));
}

/* ================= ALERTES VENT SUR MESURE (profil) ================= */
var VP = null, vpSel = [];
/* ports rangés par lac (27 déc. 2026) : Léman, puis Neuchâtel, Bienne et Morat ; 4 ports au plus par région */
var VPL = ["Léman", "Lac de Neuchâtel", "Lac de Bienne", "Lac de Morat"];
function vpLacDe(la, lo) { return !(la > 46.7) ? 0 : la < 46.98 && lo > 7.03 ? 3 : la > 47.03 && lo > 7.05 ? 2 : 1; }
function vpGeo(n) { var z = Z.filter(function (x) { return x[0] === n; })[0]; if (z) return [z[1], z[2]]; var v = ((VP && VP.ports) || []).filter(function (x) { return x.n === n; })[0]; return v ? [v.la, v.lo] : null; }
function vpLac(n) { var g = vpGeo(n); return g ? vpLacDe(g[0], g[1]) : 0; }
function vpTri(L) { return L.map(function (n, i) { return [vpLac(n), i, n]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; }); }
function vpPlein() { var ici = LAC_ID !== "leman"; return vpSel.filter(function (n) { return (vpLac(n) > 0) === ici; }).length >= 4; }
function vpDraw() {
  var B = $("vpPorts"); if (!B) return; B.textContent = "";
  if (!vpSel.length) B.appendChild(el("div", "mu", "Aucun port choisi."));
  vpSel = vpTri(vpSel); var tit = LAC_ID !== "leman" || vpSel.some(function (n) { return vpLac(n) > 0; }), avant = -1;
  vpSel.forEach(function (n, i) { var k = vpLac(n); if (tit && k !== avant) { avant = k; B.appendChild(el("div", "vp-lac", VPL[k])); } var r = el("div", "vp-p"); r.appendChild(el("b", 0, n)); var x = el("button", "btn g sm", "Retirer"); x.type = "button"; x.onclick = function () { vpSel.splice(i, 1); vpDraw(); }; r.appendChild(x); B.appendChild(r); });
  if (tit) B.appendChild(el("div", "mu vp-aide", "La liste montre les ports de la région choisie. Pour les autres, changez de lac en haut de l'accueil. 4 ports au plus par région."));
  $("vpAdd").disabled = vpPlein();
}
function vpOpen(keep) {
  if (!real()) return; if (!keep) $("vpMsg").textContent = "";
  sb.from("alertes_vent").select("*").eq("uid", uid).maybeSingle().then(function (r) {
    VP = r.data || null; var p = me();
    vpSel = VP ? (VP.ports || []).map(function (x) { return x.n; }) : (p && p.port && vpGeo(p.port) ? [p.port] : []);
    $("vpOn").checked = VP ? !!VP.actif : true; $("vpSeuil").value = String(VP ? VP.seuil : (p && actsOf(p).some(function (t) { return SPORTS.indexOf(t) >= 0; }) ? 8 : 15));
    $("vpMatin").checked = VP ? !!VP.matin : false; $("vpHeure").value = String(VP ? VP.heure : 7);
    $("vpSum").textContent = VP && VP.actif ? "Activées · dès " + VP.seuil + " nœuds" : "Vos ports, votre seuil, bulletin du matin";
    vpDraw();
  });
}
(function () {
  var box = $("vpBox"); if (!box) return;
  var o0 = el("option", 0, "+ Ajouter un port"); o0.value = ""; $("vpAdd").appendChild(o0);
  var vpG = {}; ZA().forEach(function (z) {
    var o = el("option", 0, z[0]), k = vpLacDe(z[1], z[2]), G = $("vpAdd"); o.value = z[0];
    if (LAC_ID !== "leman") { if (!vpG[k]) { vpG[k] = document.createElement("optgroup"); vpG[k].label = VPL[k]; } G = vpG[k]; }
    G.appendChild(o);
  });
  VPL.forEach(function (n, k) { if (vpG[k]) $("vpAdd").appendChild(vpG[k]); });
  [8, 10, 12, 15, 18, 20, 25].forEach(function (k) { var o = el("option", 0, k + " nœuds" + (k === 8 ? " (paddle, kayak)" : k === 15 ? " (conseillé en bateau)" : "")); o.value = String(k); $("vpSeuil").appendChild(o); });
  [6, 7, 8, 9, 10].forEach(function (k) { var o = el("option", 0, "à " + k + "h00"); o.value = String(k); $("vpHeure").appendChild(o); });
  $("vpAdd").onchange = function () { var v = this.value; this.value = ""; if (v && vpSel.indexOf(v) < 0 && !vpPlein()) { vpSel.push(v); vpDraw(); } };
  $("notifCard").addEventListener("toggle", function () { if (this.open && !box.hidden) vpOpen(); });
  $("vpSave").onclick = function () {
    var m = $("vpMsg"); m.className = "err"; m.textContent = "";
    if (!real()) { m.textContent = "Connectez-vous d'abord."; return; }
    var ports = vpSel.map(function (n) { var z = Z.filter(function (x) { return x[0] === n; })[0]; return z ? { n: n.replace(/\s*\((F|CH)\)\s*$/, ""), la: z[1], lo: z[2] } : ((VP && VP.ports) || []).filter(function (x) { return x.n === n; })[0] || null; /* port déjà enregistré (autre région, ou nom sans « (F) ») : gardé */ }).filter(Boolean);
    if (($("vpOn").checked || $("vpMatin").checked) && !ports.length) { m.textContent = "Choisissez au moins un port."; return; }
    $("vpSave").disabled = true;
    sb.from("alertes_vent").upsert({ uid: uid, ports: ports, seuil: +$("vpSeuil").value, actif: $("vpOn").checked, matin: $("vpMatin").checked, heure: +$("vpHeure").value, maj: nowIso() }).then(function (r) {
      $("vpSave").disabled = false; if (r.error) { m.textContent = "Enregistrement impossible, réessayez."; return; }
      var on = $("vpOn").checked, mt = $("vpMatin").checked;
      var txt = !on && !mt ? "Alertes vent désactivées." : "Alertes vent enregistrées" + (on ? " : dès " + $("vpSeuil").value + " nœuds" : "") + (mt ? (on ? ", " : " : ") + "bulletin à " + $("vpHeure").value + "h00" : "") + ".";
      toast(txt); vpCacheAt = 0;
      m.className = "okm"; m.textContent = !(mySub && myAbo) ? txt + " Pensez à activer les notifications juste au-dessus, sinon vous ne recevrez rien." : txt + " Vous serez prévenu sur ce téléphone.";
      try { m.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (e) {}
      vpOpen(true);
    });
  };
})();

/* raccourci « Mes alertes vent » dans la page Météo */
var vpGo = false, vpCache = null, vpCacheAt = 0;
/* une notification d'alerte vent ouvre Profil › Notifications et alertes vent (13 déc. 2026) ; replace : le bouton retour ne revient pas ici */
function vpFromNotif() { if (location.hash !== "#alertesvent") return; vpGo = true; location.replace("#profil"); }
window.addEventListener("hashchange", vpFromNotif); setTimeout(vpFromNotif, 0);
function vpGoTo() { if (!real()) { location.hash = "compte"; return; } vpGo = true; if (cur() === "profil") fillProfile(); else location.hash = "profil"; }
function vpParLac(P) {
  var G = VPL.map(function (n, k) { return P.filter(function (p) { return vpLacDe(p.la, p.lo) === k; }).map(function (p) { return p.n; }).join(", "); });
  return !G[1] && !G[2] && !G[3] ? G[0] : G.map(function (t, k) { return t ? VPL[k] + " : " + t : ""; }).filter(Boolean).join(" · ");
}
function renderVpMeteo() {
  var B = $("vpMeteo"); if (!B) return;
  function draw() {
    B.textContent = ""; var v = vpCache, on = v && (v.actif || v.matin) && (v.ports || []).length;
    B.appendChild(el("b", 0, "Mes alertes vent"));
    if (!real()) B.appendChild(el("div", "mu", "Avec un compte gratuit, soyez prévenu quand le vent dépasse votre seuil sur vos ports, et recevez un bulletin chaque matin."));
    else if (on) B.appendChild(el("div", "okm", "Activées" + (v.actif ? " · dès " + v.seuil + " nœuds" : "") + " · " + vpParLac(v.ports) + (v.matin ? " · bulletin à " + v.heure + "h00" : "")));
    else B.appendChild(el("div", "mu", "Soyez prévenu quand le vent dépasse votre seuil sur vos ports, et recevez un bulletin chaque matin."));
    var b = el("button", "btn sm" + (on ? " g" : ""), !real() ? "Créer mon compte" : on ? "Modifier" : "Régler mes alertes"); b.type = "button"; b.onclick = vpGoTo; B.appendChild(b);
  }
  draw();
  if (real() && Date.now() - vpCacheAt > 6e4) { vpCacheAt = Date.now(); sb.from("alertes_vent").select("*").eq("uid", uid).maybeSingle().then(function (r) { vpCache = r.data || null; draw(); }); }
}

/* ================= MODE D'EMPLOI ================= */
/* [titre, mots-clés, étapes, lien vers la fonction] */
var AIDE = [
["En cas de problème", [
 ["Je suis en panne (SOS)", "panne sos aide urgence moteur batterie alerte", ["Touchez le bouton rouge SOS en bas de l'écran, ou « Je suis en panne » sur l'accueil.", "Touchez le problème (moteur, batterie, carburant, échouement…). Le GPS cherche votre position tout seul ; s'il ne trouve rien, touchez le port le plus proche.", "L'alerte part toute seule après 5 secondes. « Annuler » si c'est une erreur.", "Les membres qui ont activé les notifications SOS sont prévenus. Vous pouvez ensuite ajouter votre numéro et un détail.", "Danger pour des personnes ? Appelez d'abord le 117 ou le 144, ou la VHF canal 16. Nauticonnect est un complément, pas un service de secours."], "panne"],
 ["Aider un bateau en panne", "aider secours alerte entraide", ["Quand un bateau est en panne, vous recevez une notification (si elle est activée) et l'alerte s'affiche sur l'accueil.", "Ouvrez l'alerte pour voir où il se trouve et le problème.", "Touchez « Itinéraire » pour vous y rendre, ou appelez le numéro indiqué.", "La page indique aussi la section de sauvetage (SISL) la plus proche."], "panne"]
]],
["Sur l'eau", [
 ["Paddle, kayak, kite : l'appli est aussi pour vous", "paddle kayak canoe kite wing planche voile legere deriveur aviron sport", ["Nauticonnect n'est pas réservée aux bateaux : paddle, kayak, kite, wing, aviron, dériveur… tout le monde est bienvenu.", "Dans Mon profil, choisissez votre activité dans « Type ». Le nom du bateau est facultatif.", "Météo, balises vent, webcams, alertes vent, chat, amis et position partagée fonctionnent pareil pour vous.", "Dans Météo, chaque balise affiche un verdict paddle : idéal, prudence ou déconseillé, selon le vent et les rafales.", "Alertes vent sur mesure (Mon profil) : choisissez 8 nœuds pour être prévenu avant que le vent se lève.", "Le SOS aussi : emporté par le vent, matériel cassé ou fatigué loin du bord ? Touchez le bouton rouge, les membres proches sont alertés. En cas de danger, appelez d'abord le 117."], "profil"],
 ["Météo et balises vent", "meteo vent balises rafales feux tempete", ["Ouvrez Météo (en bas de l'écran).", "En haut : le ciel, le vent, le baromètre, l'air et l'eau à votre port d'attache ; le carré « Balises vent » montre le vent en direct sur la carte, et pour les 12 prochaines heures.", "Les couleurs : vert calme, bleu modéré, orange fort, rouge très fort.", "Fiez-vous toujours aux feux d'avis de tempête sur les rives."], "meteo"],
 ["Alerte vaudaire et coups de vent", "vaudaire foehn coup de vent alerte notification", ["Dans Météo, carré « Mes alertes », touchez « Recevoir l'alerte vaudaire » et acceptez les notifications.", "Vous êtes prévenu quand le foehn se lève sur le Haut-Lac, ou en cas de coup de vent sur le Léman, même appli fermée."], "meteo"],
 ["Alertes vent sur mesure et bulletin du matin", "alertes vent seuil bulletin matin ports", ["Dans Météo, carré « Mes alertes », touchez « Régler mes alertes » (ou Profil › Alertes vent sur mesure).", "Choisissez jusqu'à 4 ports et votre seuil (par exemple 15 nœuds).", "Cochez « Bulletin du matin » et l'heure si vous voulez le vent prévu chaque matin.", "Touchez « Enregistrer » : un message confirme le réglage."], "meteo"],
 ["Prévisions de mes ports (3 jours)", "previsions 3 jours ports favoris", ["Dans Météo, touchez le carré « Mes ports ».", "Vous voyez votre port d'attache et vos ports favoris (étoile dans Ports), toutes les 3 heures.", "Flèche = direction où va le vent ; couleur : gris calme, vert agréable, orange sportif, rouge à éviter."], "meteo"],
 ["État du lac en photos", "photo lac etat partager", ["Dans Météo, touchez le carré « Le lac en photos ».", "Choisissez votre zone et partagez une photo du lac là où vous êtes.", "Les photos des dernières 48 heures aident les autres à voir les conditions."], "meteo"],
 ["Ports, places libres et carburant", "ports places visiteurs favoris carburant essence diesel prix avis note itinéraire", ["Ouvrez Ports. Filtrez par zone, « Près de moi », « Favoris » ou « Carburant ».", "La carte en haut montre les ports affichés : zoomez avec deux doigts, touchez un point pour ouvrir la fiche du port. Les prix du carburant y sont écrits.", "Touchez un port pour voir sa fiche : photo, itinéraire, places visiteurs et avis des membres. L'étoile l'ajoute à vos favoris.", "Indiquez si le ponton visiteurs est « Libre », « Peu » ou « Complet » pour aider les autres.", "Après un plein, touchez « J'ai fait le plein : signaler le prix ». Le filtre Carburant classe les ports du moins cher au plus cher.", "Donnez votre avis sur un port (accueil, propreté, facilité pour amarrer) : touchez « Donner mon avis » en bas de sa fiche."], "ports"],
 ["Webcams du Léman", "webcam camera lac", ["Ouvrez Webcams (menu).", "Touchez une caméra sur la carte pour voir l'état du lac avant de partir."], "webcams"],
 ["Compteur de vitesse", "vitesse noeuds gps compteur", ["Ouvrez Vitesse (menu) et autorisez le GPS.", "Vous voyez votre vitesse en nœuds et en km/h, la vitesse max et la moyenne."], "vitesse"],
 ["Boussole", "boussole cap compas nord port", ["Ouvrez Boussole (menu, ou depuis Météo) et tenez le téléphone à plat.", "Le cap s'affiche en grand ; touchez « Repère vers mon port » pour voir la direction et la distance de votre port d'attache.", "Si le cap semble faux, éloignez-vous du moteur et dessinez quelques 8 avec le téléphone. Indicatif seulement."], "boussole"],
 ["Mes sorties", "carnet sortie trajet gps distance saison gpx", ["Ouvrez Mes sorties (accueil ou menu) et touchez « Démarrer ma sortie » en partant.", "Avec l'appli Android à jour, vous pouvez éteindre l'écran. Sur iPhone, gardez l'appli ouverte : si vous la quittez, l'enregistrement reprend à votre retour.", "Au retour, « Terminer la sortie » (deux fois), ajoutez un titre et des photos, puis enregistrez.", "La sortie est privée ; cochez « Partager avec les membres » pour la montrer (début et fin masqués).", "« Ma saison » résume votre année ; « Exporter (GPX) » envoie le trajet vers Google Earth ou Navionics."], "carnet"],
 ["Mes spots", "spot coin mouillage peche point gps garder retour guider", ["Pendant une sortie, touchez « Garder ce spot » et donnez-lui un nom. Hors sortie : Mes sorties › Mes spots.", "« Me guider » ouvre la boussole : le repère jaune montre la direction du spot, avec la distance.", "Vous seul voyez vos spots. Sans réseau, le spot est gardé sur le téléphone et envoyé plus tard.", "La boussole montre la ligne droite : elle ne connaît ni les hauts-fonds, ni la rive, ni les zones interdites."], "carnet"],
 ["Rencontrer des amis et partager sa position", "pavillon position amis partager sur l'eau carte", ["Dans Chat, onglet « Sur l'eau ».", "« Rencontrer des amis » : vous apparaissez pour tous les membres pendant 2 h (position arrondie), ouvert à la rencontre. De retour à terre, votre drapeau s'enlève tout seul si l'appli est ouverte et le GPS actif ; sinon, un rappel arrive après une heure.", "« Partager avec mes amis » : position exacte, seulement pour les amis cochés, pendant la durée choisie (2 h, 4 h ou sans limite).", "Activez le GPS ou touchez la carte pour indiquer où vous êtes. Fonctionne seulement sur le Léman."], "ponton"]
]],
["Entre membres", [
 ["Espace loueur : suivre ses bateaux loués", "loueur location suivi locataire position qr code", ["Réservé aux loueurs de bateaux, activé sur demande : écrivez à info@nauticonnect.ch.", "Mon profil › Espace loueur : créez une location (bateau, départ, retour prévu) et montrez le QR code au locataire.", "Le locataire le scanne et accepte le partage de sa position. Il peut l'arrêter à tout moment.", "Vous voyez vos bateaux sur la carte, avec la dernière position, l'heure et la batterie. Vous êtes prévenu en cas de SOS, de retard ou si plus aucune position n'arrive.", "La position vient du téléphone du locataire quand l'appli est ouverte : ce n'est pas une balise antivol. Tout est effacé 48 h après la location."], "loueur"],
 ["Suivi de location (locataire)", "location suivi code qr loueur partage position", ["Scannez le QR code du loueur, ou ouvrez le menu › Suivi de location et tapez le code.", "Acceptez le partage : votre position est envoyée au loueur pendant la location, tant que l'appli est ouverte.", "En cas de problème, touchez SOS : le loueur et les membres proches sont prévenus.", "Vous pouvez arrêter le partage à tout moment."], "suivi"],
 ["Le salon (chat de tous les membres)", "chat salon ponton message photo mention vocal micro voix", ["Ouvrez Chat, onglet « Salon ».", "Écrivez en bas ; ajoutez une photo avec l'appareil photo.", "Pour un message vocal, gardez le doigt sur le micro, parlez (1 minute au maximum), puis lâchez : il part. Glissez à gauche pour annuler, vers le haut pour parler les mains libres. Il s'efface après 7 jours.", "Tapez @ et un prénom pour citer quelqu'un : il reçoit une notification.", "Les bandeaux en bas du salon montrent qui est sur l'eau, les places à bord et les sorties partagées."], "ponton"],
 ["Réagir, répondre, supprimer, signaler", "reaction smiley repondre supprimer signaler appui long", ["Faites un appui long sur un message.", "Touchez un smiley pour réagir (un seul par personne, retouchez pour l'enlever).", "« Répondre » cite le message ; « Sélectionner » permet d'en effacer plusieurs.", "« Signaler » prévient la modération ; « Bloquer ce membre » cache ses messages."], "ponton"],
 ["Messages privés", "prive message ecrire nouveau message", ["Chat › onglet « Privé » › « Nouveau message ».", "Cherchez un prénom, un bateau ou un port, puis touchez le membre.", "Dans une discussion, le bouton ⋮ en haut à droite permet d'ajouter en ami, d'effacer la discussion ou de bloquer."], "ponton"],
 ["Effacer une discussion de ma liste", "effacer supprimer balayer glisser discussion liste", ["Dans Chat, faites glisser une discussion vers la gauche (ou gardez le doigt appuyé dessus).", "Touchez « Effacer » : elle disparaît de votre liste seulement, l'autre personne la garde.", "Si cette personne vous réécrit, la discussion revient."], "ponton"],
 ["Qui est en ligne ?", "en ligne point vert actifs connecte", ["Un point vert sur la photo d'un membre veut dire qu'il a l'appli ouverte en ce moment.", "En haut du chat, vous voyez combien de membres sont en ligne ou actifs aujourd'hui.", "Sur la fiche d'un membre : « En ligne » ou « Sur l'eau en ce moment »."], "ponton"],
 ["Amis", "amis ajouter ami demande", ["Chat › onglet « Amis » : cherchez un membre et touchez « Ajouter en ami ».", "Il reçoit une demande ; une fois acceptée, vous saurez quand il est sur l'eau."], "ponton"],
 ["Places à bord", "places bord sortie equipier sans bateau frais", ["Ouvrez Places à bord (menu ou accueil).", "Vous avez de la place ? « Proposer des places à bord » : date, départ, nombre de places, participation aux frais.", "Pas de bateau ? Touchez « Je demande une place » : l'organisateur accepte ou refuse, et vous êtes prévenu.", "Les frais se règlent entre vous, pas dans l'appli."], "sorties"],
 ["Louer un bateau", "location louer bateau réserver réservation loueur skipper permis", ["Ouvrez Louer un bateau (accueil ou menu).", "Choisissez un bateau, puis Réserver : jour, heure, durée et votre téléphone.", "Le loueur accepte ou refuse : vous recevez une notification. Vos demandes sont en haut de la rubrique, vous pouvez les annuler."], "location"],
 ["À vendre, je recherche, troc, don", "annonce vendre acheter recherche troc don", ["Ouvrez À vendre (menu).", "Publiez une annonce (vente, recherche, troc ou don) avec photo et prix.", "Voyez l'objet avant de payer et ne versez jamais d'avance."], "annonces"],
 ["Événements au bord du lac", "evenement fete regate concert proposer photo marche noel", ["Ouvrez Événements (menu) pour voir les rendez-vous autour du Léman ; touchez la photo pour l'agrandir.", "« Infos » ouvre le site de l'organisateur, « Y aller » l'itinéraire, « Partager » l'envoie à vos amis.", "Vous organisez quelque chose ? « Proposer un événement » : c'est gratuit, publié après vérification. Vous pouvez ajouter une photo.", "Un événement disparaît tout seul le lendemain de son dernier jour."], "evenements"],
 ["Escales gourmandes", "escale restaurant resto manger bord du lac", ["Ouvrez Escales (menu) : restaurants au bord de l'eau, accessibles en bateau.", "Certains partenaires proposent des offres aux membres."], "restos"]
]],
["Découvrir", [
 ["Prix du lac", "prix hivernage chantier naval antifouling grutage service moteur place port devis", ["Ouvrez Prix du lac (accueil › Plus de rubriques, ou menu).", "Chaque prestation affiche le prix médian payé par les membres, et le prix au mètre quand la longueur du bateau est connue.", "Touchez une prestation pour voir chaque prix, le chantier et ce qui était compris.", "Touchez « + Partager un prix » pour ajouter le vôtre. Personne ne voit qui l'a publié."], "prix"],
 ["Question du jour", "question quiz permis bateau reviser regles", ["Une nouvelle question sur les règles de navigation et le Léman chaque jour, sur l'accueil.", "Touchez une réponse pour voir l'explication. Pour continuer, ouvrez Quiz du lac et touchez « Une autre question ».", "Retrouvez toutes vos questions dans Quiz du lac (menu › Découvrir) et touchez « Revoir mes erreurs » pour réviser.", "Votre score et votre série de jours restent sur votre téléphone."], "quiz"],
 ["Nœuds marins", "noeuds apprendre", ["Ouvrez Nœuds (menu) et apprenez les 12 nœuds essentiels pas à pas.", "Cochez ceux que vous maîtrisez pour suivre vos progrès."], "noeuds"],
 ["Épaves du Léman", "epaves carte histoire", ["Ouvrez Épaves (menu, membres) pour découvrir les épaves du lac sur la carte."], "epaves"]
]],
["Mon compte", [
 ["Mon profil et ma photo", "profil photo prenom bateau port sans bateau", ["Ouvrez Profil (en bas à droite).", "Seul le prénom est obligatoire ; bateau et port sont facultatifs (« Sans bateau » ou « Je loue des bateaux » si besoin).", "Ajoutez une photo depuis la galerie ou l'appareil ; touchez-la pour l'agrandir."], "profil"],
 ["Mot de passe oublié ou à changer", "mot de passe oublie code email reinitialiser changer connexion", ["Sur la page de connexion, touchez « Mot de passe oublié ? » et indiquez votre e-mail.", "Vous recevez un e-mail avec un code à 6 chiffres : tapez-le dans l'appli avec votre nouveau mot de passe (8 caractères min.). Pas besoin de toucher le lien.", "Pas d'e-mail ? Regardez dans les indésirables, attendez une minute puis réessayez.", "Déjà connecté ? Profil › Mon compte › « Changer mon mot de passe »."], "compte"],
 ["Notifications", "notifications activer bloquees reparer", ["Profil › Notifications › « Activer les notifications » et acceptez.", "Choisissez ce que vous recevez : messages, SOS, vaudaire.", "Bloquées ? Réglages du téléphone › Applications › Nauticonnect Léman (ou Chrome) › Notifications, puis « Réparer les notifications ».", "Relire une notification : touchez la cloche en haut de l'accueil, elle les garde 7 jours sur votre téléphone."], "profil"],
 ["Inviter un ami et affiche QR", "inviter ami qr affiche partager", ["Profil › « Inviter des amis » : choisissez vos contacts, envoyez le lien ou montrez le QR code.", "« Affiche pour votre port », au même endroit, crée une affiche avec QR code à poser à la capitainerie."], "profil"],
 ["Boîte à idées", "idee avis suggestion voter ameliorer", ["Ouvrez la Boîte à idées pour dire ce qui vous plaît ou proposer une amélioration.", "Votez pour les idées des autres : les plus soutenues passent en priorité."], "avis"]
]],
["Questions fréquentes", [
 ["Je ne reçois pas les notifications", "notification probleme recois pas", ["Vérifiez Profil › Notifications : elles doivent être « activées ».", "Réglages du téléphone › Applications › Nauticonnect Léman › Notifications › Activer.", "Revenez dans l'appli et touchez « Réparer les notifications »."], "profil"],
 ["Une barre d'adresse s'affiche en haut", "barre adresse url haut", ["Désinstallez puis réinstallez l'appli depuis le Play Store : la vérification se refait à l'installation."], ""],
 ["Ma position n'apparaît pas", "position gps apparait pas", ["Autorisez la position pour Nauticonnect dans les réglages du téléphone.", "Le partage fonctionne seulement sur le Léman et ses rives, et quand l'appli est ouverte."], "ponton"],
 ["Un cadre rouge « Erreur » s'affiche", "erreur cadre rouge bug", ["Faites une capture d'écran et envoyez-la à info@nauticonnect.ch, puis touchez le cadre pour le fermer.", "Fermez complètement l'appli et rouvrez-la : souvent, c'est une mise à jour en cours."], ""]
]]
];
function renderAide() {
  if (!AIDE) { setTimeout(renderAide, 0); return; } /* au démarrage, AIDE n'est pas encore chargé */
  var L = $("aiList"); if (!L) return; L.textContent = "";
  var q = norm(($("aiQ").value || "").trim()), words = q ? q.split(/\s+/) : [], n = 0;
  AIDE.forEach(function (sec) {
    var items = sec[1].filter(function (f) { if (!SORTIES_ON && f[0] === "Places à bord") return false; if (!PRIX_ON && f[0] === "Prix du lac") return false; if (!words.length) return true; var hay = norm(f[0] + " " + f[1] + " " + f[2].join(" ")); return words.every(function (w) { return hay.indexOf(w) >= 0; }); });
    if (!items.length) return;
    L.appendChild(el("h2", 0, sec[0]));
    items.forEach(function (f) {
      n++; var d = el("details", "card acc ai"); if (words.length && items.length <= 3) d.open = true;
      var sm = el("summary"); sm.appendChild(el("b", 0, f[0])); d.appendChild(sm);
      var ol = el("ol", "ai-st"); f[2].forEach(function (t) { ol.appendChild(el("li", 0, t)); }); d.appendChild(ol);
      if (f[3]) { var a = el("a", "btn g sm", "Ouvrir"); a.href = "#" + f[3]; d.appendChild(a); }
      L.appendChild(d);
    });
  });
  if (!n) L.appendChild(el("p", "mu", "Rien trouvé. Essayez un autre mot, ou écrivez-nous à info@nauticonnect.ch."));
}
(function () { var q = $("aiQ"); if (q) q.oninput = renderAide; })();

/* Garde-fou : téléphone affiché en «&nbsp;Version pour ordinateur&nbsp;» (page réduite) */
(function () {
  function chk() {
    var sw = Math.min(screen.width || 0, screen.height || 0), iw = window.innerWidth || 0;
    var tactile = window.matchMedia && matchMedia("(pointer:coarse)").matches;
    var b = document.getElementById("ncDesk");
    var bad = tactile && sw > 0 && sw <= 600 && iw >= sw * 1.6;
    try { if (sessionStorage.getItem("nc-desk-ok")) bad = false; } catch (e) {}
    if (!bad) { if (b) b.remove(); return; }
    var k = iw / sw;
    if (!b) {
      b = document.createElement("div"); b.id = "ncDesk"; b.setAttribute("role", "alert");
      b.innerHTML = '<b>Affichage réduit ?</b> <span>Votre navigateur est en «&nbsp;Version pour ordinateur&nbsp;». Ouvrez le menu&nbsp;⋮ et décochez «&nbsp;Version pour ordinateur&nbsp;», ou fermez et rouvrez l’appli.</span><button type="button" aria-label="Fermer">✕</button>';
      b.querySelector("button").onclick = function () { try { sessionStorage.setItem("nc-desk-ok", "1"); } catch (e) {} b.remove(); };
      document.body.appendChild(b);
    }
    b.style.fontSize = Math.round(15 * k) + "px";
    b.style.padding = Math.round(12 * k) + "px " + Math.round(44 * k) + "px " + Math.round(12 * k) + "px " + Math.round(14 * k) + "px";
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", chk); else chk();
  window.addEventListener("resize", chk);
})();
/* déc. 2026 : quand on touche une notification d'information (bulletin du matin, alerte vent, vaudaire, astuce…),
   l'appli s'ouvre avec une fenêtre qui reprend son texte ; on la ferme en la touchant */
(function () {
  var m = /[?&]nf=([^&#]*)/.exec(location.search), o; if (!m) return;
  try { o = JSON.parse(decodeURIComponent(m[1])); } catch (e) { return; }
  try { history.replaceState(history.state, "", location.pathname + location.hash); } catch (e) {}
  function show() {
    var it = $("ncIntro"); if (it && !it.hidden) { setTimeout(show, 400); return; }
    if (o.m) { var lo = lkFromSrv("", o.t, o.b); if (lo.pts.length || lo.z) { lkInline([lo], 0); return; } } /* alerte avec un lieu : carte du lac (20 déc. 2026) */
    var md = modal(o.t || "Nauticonnect"), bx = md.bx; bx.classList.add("nf-pop");
    var L = String(o.b || "").split(" · ").filter(Boolean);
    if (L.length > 1) { var W = el("div", "nf-lines"); L.forEach(function (x) { var d = el("div", "nf-l"), k = x.indexOf(" : "); if (k > 0) { d.appendChild(el("b", 0, x.slice(0, k))); d.appendChild(el("span", 0, x.slice(k + 3))); } else d.appendChild(el("span", 0, x)); W.appendChild(d); }); bx.appendChild(W); }
    else bx.appendChild(el("p", "nf-one", o.b || ""));
    if (o.m) {
      var a = el("button", "btn", "Voir la météo détaillée"); a.type = "button"; a.onclick = function () { md.close(); location.hash = "#meteo"; }; bx.appendChild(a);
      var b = el("button", "btn g", "Régler mes alertes vent"); b.type = "button"; b.style.marginTop = "8px"; b.onclick = function () { md.close(); location.hash = "#alertesvent"; }; bx.appendChild(b);
    } else { var c = el("button", "btn", "OK"); c.type = "button"; c.onclick = md.close; bx.appendChild(c); }
    bx.appendChild(el("div", "mu nf-tap", "Touchez la fenêtre pour la fermer."));
    bx.addEventListener("click", function (e) { if (!e.target.closest("button")) md.close(); });
  }
  setTimeout(show, 500);
})();

/* accueil simplifié : « Découvrir tout » passe à l'accueil complet pour de bon (déc. 2026) */
(function () {
  var b = document.getElementById("simpleMore"); if (!b) return;
  b.addEventListener("click", function () {
    try { localStorage.setItem("nc-simple", "0"); } catch (e) {}
    document.documentElement.classList.remove("simple");
    var d = document.querySelector("details.more-rub");
    if (d && !d.hidden) { d.open = true; setTimeout(function () { d.scrollIntoView({ behavior: "smooth", block: "start" }); }, 60); }
  });
})();

/* « Demain sur le lac » : carte météo automatique sous le message épinglé du salon (déc. 2026).
   Écrite deux fois par jour par la fonction serveur « demain » (Open-Meteo), sans validation humaine. */
function demainBlock() {
  var v = null; try { v = JSON.parse(REG[LAC_ID === "leman" ? "demain_lac" : "demain_" + LAC_ID] || "null"); } catch (e) {} if (!v || !v.d) return null;
  var de = window.NC_LANG === "de", t = v[de ? "de" : "fr"] || v.fr; if (!t) return null;
  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  var now = new Date(), auj = ymd(now), dem = ymd(new Date(now.getTime() + 864e5)), quand = v.d === auj ? 0 : v.d === dem ? 1 : -1;
  if (quand < 0) return null;
  var c = el("div", "wa-pin dm-lac"), hd = el("button", "wa-pin-h"); hd.type = "button";
  var mic = el("span", "wa-pin-ic dm-ic"), mim = el("img"); mim.src = "marin-face-300.png?v=2"; mim.alt = ""; mic.appendChild(mim); hd.appendChild(mic); /* la tête du marin, pas d'emoji */
  var tt = el("span", "wa-pin-t"); tt.appendChild(el("b", 0, de ? (quand ? "Morgen auf dem See" : "Heute auf dem See") : (quand ? "Demain sur le lac" : "Aujourd'hui sur le lac")));
  tt.appendChild(el("small", 0, "NautiMétéo · " + (de ? "Daten " : "données ") + (v.src || "Open-Meteo"))); hd.appendChild(tt);
  hd.appendChild(el("span", "wa-pin-tg", de ? "Details ›" : "Détails ›")); hd.onclick = function () { location.hash = "meteo"; }; c.appendChild(hd);
  var b = el("div", "wa-pin-b dm-b"); b.appendChild(el("b", 0, t.r)); b.appendChild(el("div", 0, t.c));
  var ul = el("div", "dm-l"); (t.l || []).forEach(function (x) { ul.appendChild(el("div", 0, x)); }); b.appendChild(ul);
  if (t.x) b.appendChild(el("div", "dm-x", t.x));
  if (v.sem && v.sem.act) b.appendChild(el("div", "dm-sem", de ? "Diese Woche auf Nauticonnect: " + v.sem.act + " aktive Bootsfahrer, " + v.sem.msg + " Nachrichten im Salon." : "Cette semaine sur Nauticonnect : " + v.sem.act + " plaisanciers actifs, " + v.sem.msg + " messages dans le salon."));
  c.appendChild(b); return c;
}

/* « Écouter la météo » (22 déc. 2026) : bulletin vocal du jour, réservé aux membres.
   Le texte vient de reglages.demain_lac (fonction serveur « demain », 6 h et 19 h). Les phrases sont enregistrées d'avance
   (dossier voix/, m_ = le marin : bonjour, mot sur le temps et fin ; a_ = Ariane : chiffres et alertes) et mises bout à bout : rien à fabriquer chaque jour. */
/* Trois-Lacs (déc. 2026) : même bulletin avec demain_troislacs ; les phrases qui nomment le Léman ont leur version a3_ / m3_ */
var BUL3 = { a_z0: 1, a_z1: 1, a_z2: 1, a_a_bise: 1, a_a_vent: 1, a_a_fort: 1, m_j0: 1, m_j2: 1 };
function bulClips() {
  var T3 = LAC_ID === "troislacs"; if (!T3 && LAC_ID !== "leman") return null;
  var v = null; try { v = JSON.parse((T3 ? REG.demain_troislacs : REG.demain_lac) || "null"); } catch (e) {} if (!v || !v.d || !v.fr) return null;
  function ymd(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  var now = new Date(), q = v.d === ymd(now) ? "j" : v.d === ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)) ? "d" : ""; if (!q) return null;
  function lim(n, a, b) { return Math.max(a, Math.min(b, n)); }
  var f = v.fr, L = ["m_" + q + new Date(v.d + "T12:00:00").getDay()], r = String(f.r || "").toLowerCase(), c = String(f.c || "").toLowerCase();
  /* vents du lac (vaudaire, bise, joran, sud-ouest, coup de vent) : nommés tout de suite après le bonjour */
  var al = {}, W = [["vaudaire", "a_vaudaire"], ["bise", "a_bise"], ["joran", "a_joran"], ["vent", "a_vent"], ["fort", "a_fort"]];
  /* 1) alertes des 12 prochaines heures, avec l'heure et les rafales */
  if (WX && WX.st) wxAlertsCalc().forEach(function (x) {
    if (x.k === "pression") return; var h = x.t.match(/vers (\d+)h/), g = x.d.match(/jusqu'à (\d+) nœuds/i);
    al[x.k] = [/en ce moment/.test(x.t) ? "hn" : h ? "h" + (+h[1] % 24) : ""].concat(g ? ["r" + lim(+g[1], 0, 70)] : []).filter(Boolean);
  });
  else (WXAL || []).forEach(function (x) { var t = x.k + " " + x.titre, k = /vaudaire|foehn/i.test(t) ? "vaudaire" : /bise/i.test(t) ? "bise" : /joran/i.test(t) ? "joran" : /coup de vent|tempête/i.test(t) ? "fort" : ""; if (k) al[k] = []; });
  /* 2) prévision de toute la journée (utile le soir pour le lendemain) : mêmes seuils que les alertes de l'appli */
  var P = (f.l || []).map(function (x) { var m = String(x).match(/(\d+)–(\d+) nd (NE|NO|SE|SO|N|E|S|O), rafales (\d+)/); return m ? { s: +m[2], d: m[3], g: +m[4] } : null; });
  function pr(k, t) { if (al[k]) return; var q2 = P.filter(function (x, i) { return x && t(x, i); }); if (q2.length >= (k === "bise" ? 2 : 1)) al[k] = []; }
  if (!T3) pr("vaudaire", function (x, i) { return i === 0 && (x.d === "SE" || x.d === "S") && (x.g >= 18 || x.s >= 12); });
  pr("bise", function (x) { return (x.d === "NE" || x.d === "E") && x.s >= 12; });
  pr("joran", function (x, i) { return (T3 || i > 0) && x.d === "NO" && x.g >= 20; });
  pr("vent", function (x, i) { return (T3 || i > 0) && x.d === "SO" && x.s >= 15; });
  if (!Object.keys(al).length) pr("fort", function (x) { return x.g >= 25; });
  if (T3) delete al.vaudaire; /* vent du Léman seulement */
  W.forEach(function (w) { if (al[w[0]]) L.push.apply(L, [w[1]].concat(al[w[0]])); });
  al = Object.keys(al);
  var S = [["clair", "ciel clair"], ["soleil", "ensoleillé"], ["couvert", "couvert"], ["brouillard", "brouillard"], ["bruine", "bruine"], ["pluie", "pluie"], ["neige", "neige"], ["orages", "orages"], ["nuageux", "nuageux"]].filter(function (x) { return c.indexOf(x[1]) >= 0; })[0];
  if (S) L.push("s_" + S[0] + (c.indexOf("averses") >= 0 ? "_a" : ""));
  var t = c.match(/(-?\d+) à (-?\d+) °c/); if (t) L.push("tn" + lim(+t[1], -12, 25), "tx" + lim(+t[2], -8, 38));
  var E = ["lac plat", "petit clapot", "lac agité", "lac fort, prudence"], b = r.indexOf("bise") >= 0 ? 1 : 0, r0 = r.replace(/, bise$/, ""), k = "";
  E.forEach(function (x, i) { E.forEach(function (y, j) { if (r0 === (i === j ? x + " toute la journée" : x + " le matin, " + y + " l'après-midi")) k = "e" + i + j + b; }); });
  if (k) L.push(k);
  var D = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"], eau = [], ok = 0;
  (f.l || []).forEach(function (x, i) {
    var m = String(x).match(/(\d+)–(\d+) nd (NE|NO|SE|SO|N|E|S|O), rafales (\d+)/); if (!m || i > 2) return; ok++;
    L.push("z" + i); if (+m[2] <= 3) L.push("vf"); else L.push("v" + D.indexOf(m[3]), "k" + lim(+m[2], 0, 45)); L.push("r" + lim(+m[4], 0, 70));
    var o = String(x).match(/eau (\d+(?:,\d+)?)/); if (o && T3) L.push("o" + lim(Math.round(+o[1].replace(",", ".")), 3, 27)); /* trois lacs différents : l'eau de chacun */ else if (o) eau.push(+o[1].replace(",", "."));
  });
  if (ok < 3) return null; /* prévision incomplète : mieux vaut pas de bulletin */
  if (eau.length) L.push("o" + lim(Math.round(eau.reduce(function (a, z) { return a + z; }, 0) / eau.length), 3, 27));
  var X = String(f.x || ""), cx = /^Brouillard/.test(X) ? "c_brouillard" : /^Vent fort/.test(X) ? "c_vent" : /^Froid/.test(X) ? "c_froid" : /^Belle/.test(X) ? "c_beau" : "";
  /* le mot du marin : un seul, le plus important ; il remplace la phrase d'Ariane quand il dit la même chose */
  var calme = r0 === "lac plat toute la journée" && !al.length && !cx.replace("c_beau", "") && P.every(function (x) { return !x || x.g < 15; });
  var A = function (k) { return al.indexOf(k) >= 0; };
  var mot = A("vaudaire") ? "vaudaire" : S && S[0] === "orages" ? "orages" : A("fort") ? "fort" : A("joran") ? "joran" : A("vent") ? "vent" : A("bise") ? "bise" : cx === "c_vent" ? "fort" : cx === "c_brouillard" ? "brouillard" : cx === "c_froid" ? "froid" : calme ? "calme" : "";
  var memes = { fort: "c_vent", vent: "c_vent", brouillard: "c_brouillard", froid: "c_froid", calme: "c_beau" };
  if (cx && !(cx === "c_beau" && al.length) && memes[mot] !== cx) L.push(cx);
  if (mot) L.push("m_" + mot);
  L.push("m_fin");
  L.splice(1, 0, "pause"); /* court silence entre le bonjour du marin et Ariane : au changement de voix, le téléphone avalait le début de sa phrase */
  return L.map(function (n) { n = (n.slice(0, 2) === "m_" ? "" : "a_") + n; return "voix/" + (T3 && BUL3[n] ? n.charAt(0) + "3" + n.slice(1) : n) + ".mp3?v=5"; });
}
var bulA = null, bulN = 0;
function bulUi(on) { var b = $("bulBtn"); if (!b) return; b.classList.toggle("on", on); b.querySelector("b").textContent = on ? "Le marin parle…" : "Écouter la météo"; b.querySelector("small").textContent = on ? "Touchez pour arrêter" : "Le marin vous raconte le lac"; $("bulPr").style.width = "0"; b.querySelector("path").setAttribute("d", on ? "M7 6h4v12H7zM13 6h4v12h-4z" : "M8 5v14l11-7z"); }
function bulStop() { bulN++; if (bulA) { bulA.onended = bulA.onerror = null; try { bulA.pause(); } catch (e) {} } bulUi(false); }
function bulShow() { var b = $("bulBtn"); if (b) b.hidden = DE_ || !bulClips(); }
function bulPlay() {
  if (!real()) { goAuth("meteo", "Le bulletin météo vocal est réservé aux membres. Créez votre compte gratuit pour l'écouter."); return; }
  if ($("bulBtn").classList.contains("on")) { bulStop(); return; }
  var L = bulClips(); if (!L) { toast("Le bulletin du jour n'est pas encore prêt."); bulShow(); return; }
  var me_ = ++bulN; if (!bulA) bulA = new Audio(); bulUi(true); vue("bulletin");
  function rate() { if (me_ !== bulN) return; bulStop(); toast("Lecture impossible. Vérifiez votre connexion."); }
  /* le bonjour part tout de suite (geste du doigt), la suite se charge pendant ce temps en un seul morceau */
  var suite = Promise.all(L.slice(1).map(function (u) { return fetch(u).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }); })).then(function (B) { return URL.createObjectURL(new Blob(B, { type: "audio/mpeg" })); });
  suite.catch(function () {});
  var pt = 0; bulA.ontimeupdate = function () { if (me_ === bulN && isFinite(bulA.duration) && bulA.duration) $("bulPr").style.width = (pt ? 8 + 92 * bulA.currentTime / bulA.duration : 8 * bulA.currentTime / bulA.duration) + "%"; };
  bulA.onerror = rate; bulA.src = L[0];
  bulA.onended = function () {
    suite.then(function (u) {
      if (me_ !== bulN) { URL.revokeObjectURL(u); return; }
      bulA.onended = function () { URL.revokeObjectURL(u); if (me_ === bulN) bulStop(); };
      pt = 1; bulA.src = u; var p = bulA.play(); if (p && p.catch) p.catch(rate);
    }, rate);
  };
  var p0 = bulA.play(); if (p0 && p0.catch) p0.catch(rate);
}
if ($("bulBtn")) $("bulBtn").onclick = bulPlay;
window.addEventListener("hashchange", function () { if (cur() !== "meteo" && $("bulBtn") && $("bulBtn").classList.contains("on")) bulStop(); if (cur() === "meteo") bulShow(); });
bulShow();

/* accueil : toucher l'image de la webcam du Bouveret ouvre la vraie vidéo en direct, en plein écran (15 déc. 2026).
   Son coupé au départ (obligatoire pour le lancement automatique), le membre peut le remettre dans le lecteur. */
(function () {
  var I = $("camIm"); if (!I) return;
  function fermer() { var o = $("camLiveV"); if (o) o.remove(); window.removeEventListener("hashchange", fermer); }
  I.addEventListener("click", function (e) {
    if (!$("camHome").classList.contains("yt")) return; var yt = camYt(); if (!yt) return;
    e.preventDefault(); e.stopPropagation(); fermer();
    var de = DE_, o = el("div", "camv"); o.id = "camLiveV";
    var hd = el("div", "camv-h"); hd.appendChild(el("b", 0, "Le Bouveret · Port-Valais")); hd.appendChild(el("small", 0, de ? "Live-Video · YouTube Port-Valais" : "Vidéo en direct · YouTube Port-Valais"));
    var x = el("button", "camv-x", "✕"); x.type = "button"; x.setAttribute("aria-label", de ? "Schliessen" : "Fermer"); x.onclick = fermer; hd.appendChild(x); o.appendChild(hd);
    var f = document.createElement("iframe"); f.className = "camv-f"; f.allow = "autoplay; fullscreen; picture-in-picture"; f.allowFullscreen = true; f.title = "Webcam Le Bouveret";
    f.src = "https://www.youtube-nocookie.com/embed/" + yt.id + "?autoplay=1&mute=1&playsinline=1&rel=0&modestbranding=1"; o.appendChild(f);
    o.appendChild(el("p", "camv-n", de ? "Kein Bild? Die Live-Übertragung des Hafens ist vielleicht unterbrochen." : "Pas d'image ? Le direct du port est peut-être interrompu par son propriétaire."));
    var all = el("a", "camv-a", de ? "Alle Webcams ›" : "Voir toutes les webcams ›"); all.href = "#webcams"; all.onclick = fermer; o.appendChild(all);
    o.addEventListener("click", function (ev) { if (ev.target === o) fermer(); });
    document.body.appendChild(o); setTimeout(function () { window.addEventListener("hashchange", fermer); }, 0);
  });
})();

/* déc. 2026 : alertes météo visibles dans l'appli (vaudaire, coup de vent, baromètre, vent au-dessus de mon seuil).
   Gardées 24 h par le serveur (table alertes_meteo) ; on montre celles des 12 dernières heures :
   ligne encadrée sous le bandeau météo de l'accueil, chiffre rouge sur Météo tant qu'on ne les a pas vues, liste en haut de Météo. */
var WXAL = WXAL || []; /* peut déjà être rempli : la page Météo peut s'afficher avant la fin du chargement de ce fichier */
function wxAlTitre(a) { return String(a.titre || "").replace(/ vers \d+h00$/, ""); }
function wxAlLoad() {
  if (!sb) return;
  sb.from("alertes_meteo").select("k,titre,corps,t").gte("t", new Date(Date.now() - 12 * 36e5).toISOString()).order("t", { ascending: false }).limit(30).then(function (r) {
    var vu = {}; WXAL = (r.data || []).filter(function (a) { if (vu[a.k]) return false; vu[a.k] = 1; return true; }); wxAlShow();
  }, function () {});
}
function wxAlShow() {
  if (!WXAL) WXAL = [];
  var de = DE_, h = $("wxAlHome"), n = 0, vu = +ls("nc-wxal-vu") || 0;
  WXAL.forEach(function (a) { if (ts(a.t) > vu) n++; });
  if (h) { h.hidden = !WXAL.length; $("wxAlHomeK").textContent = de ? (WXAL.length > 1 ? "Aktive Wetterwarnungen" : "Aktive Wetterwarnung") : (WXAL.length > 1 ? "Alertes météo en cours" : "Alerte météo en cours"); $("wxAlHomeT").textContent = WXAL.map(wxAlTitre).join(" · "); }
  var d = $("wxNav"); if (d) { d.hidden = !n; d.textContent = n || ""; }
  var L = $("wxAlList"); if (!L) return;
  L.innerHTML = ""; L.hidden = !WXAL.length; if (!WXAL.length) return;
  L.appendChild(el("h2", 0, de ? "Aktive Warnungen" : "Alertes en cours"));
  WXAL.forEach(function (a, j) { var c = el("div", "wxal-it"); c.appendChild(el("b", 0, a.titre)); if (a.corps) c.appendChild(el("span", 0, a.corps)); c.appendChild(el("small", 0, ago(a.t)));
    var mb = el("button", "btn sm g lk-go", de ? "Auf der Karte zeigen" : "Voir sur la carte"); mb.type = "button"; mb.onclick = function () { lkInline(wxAlLk(), j); }; c.appendChild(mb); L.appendChild(c); });
  L.appendChild(el("p", "wxal-n", de ? "Prognose Nauticonnect. Massgebend sind die offiziellen Sturmwarnleuchten." : "Prévision Nauticonnect. Les feux d'avis de tempête officiels font foi."));
}
function wxAlLk() { return WXAL.map(function (a) { return lkFromSrv(a.k, a.titre, a.corps); }); }
/* « Alertes météo en cours » de l'accueil : ouvre la carte sur l'alerte (20 déc. 2026) */
if ($("wxAlHome")) $("wxAlHome").addEventListener("click", function (e) { if (!WXAL.length) return; e.preventDefault(); wxAlVu(); lkInline(wxAlLk(), 0); });
/* petite carte du bandeau météo de l'accueil : elle s'ouvre en grand (le reste du bandeau mène toujours à Météo) */
if ($("condMap")) $("condMap").addEventListener("click", function (e) { e.preventDefault(); e.stopPropagation(); lkOpen(); });
function wxAlVu() { ls("nc-wxal-vu", String(Date.now())); wxAlShow(); }
wxAlLoad();
document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") wxAlLoad(); });
setInterval(function () { if (document.visibilityState === "visible") wxAlLoad(); }, 10 * 60000);

/* ---------------- clubs nautiques (27 déc. 2026) ----------------
   Fermé au public tant que le réglage « clubs » n'est pas à 1 : seul l'admin voit la rubrique.
   Liens : #clubs (liste), #club=ID (page), #club=ID/gerer, #club=nouveau */
var CL = null, CLD = [], CLA = [], CLR = [], clVu = null, clLogo = null, CLZ = { haut: "Haut-Lac", grand: "Grand-Lac", petit: "Petit-Lac" }, clZ = "";
var CLC = "id,nom,lieu,zone,activites,descr,tel,mail,site,logo,statut,t";
function clOn() { return isAdmin || REG.clubs === "1"; }
function clSync() {
  var b = $("poClubs"); if (b) b.hidden = !clOn();
  var k = clOn() + "|" + (uid || "") + "|" + isAdmin; if (cur() === "clubs" && k !== clVu) { clVu = k; clLoad(); }
}
function clLoad() {
  if (!sb || !clOn()) { clRender(); return Promise.resolve(); }
  return Promise.all([
    sb.from("clubs").select(CLC).order("nom").limit(200),
    sb.from("club_dates").select("*").gte("jour", clJour()).order("jour").limit(500),
    sb.from("club_annonces").select("*").order("t", { ascending: false }).limit(200),
    real() ? sb.from("club_resp").select("*").limit(500) : { data: [] }
  ]).then(function (r) {
    if (r[0].error) { CL = CL || []; toast("Chargement impossible. Réessayez."); } else CL = r[0].data || [];
    CLD = r[1].data || []; CLA = r[2].data || []; CLR = r[3].data || []; clRender();
  }, function () { CL = CL || []; clRender(); });
}
function clGere(c) { return isAdmin || CLR.some(function (r) { return r.club_id === c.id && r.uid === uid; }); }
function clSigle(n) { var w = n.split(/[\s'’-]+/).filter(function (x) { return x.length > 2 || /^[A-Z]/.test(x); }).map(function (x) { return x.charAt(0).toUpperCase(); }).join(""); return w.slice(0, 4) || "?"; }
function clRond(c, g) { var d = el("span", "cl-lg" + (g ? " g" : ""), c.logo ? null : clSigle(c.nom)); if (c.logo) { d.style.backgroundImage = "url(\"" + photoUrl(c.logo) + "\")"; d.classList.add("ph"); } return d; }
function clBack(B, h, t) { var d = el("div", "hd"), a = el("a", "back", "← " + t); a.href = h; d.appendChild(a); B.appendChild(d); }
function clRender() {
  var B = $("clMain"); if (!B || cur() !== "clubs") return; B.textContent = "";
  if (!clOn()) { clBack(B, "#ports", "Ports"); B.appendChild(el("h1", "ph1", "Les clubs du Léman")); B.appendChild(el("p", "lead", "Cette rubrique arrive bientôt.")); return; }
  if (!CL) { B.appendChild(el("p", "lead", "Chargement…")); return; }
  var h = location.hash.slice(1), q = h.indexOf("club=") === 0 ? h.slice(5).split("/") : null;
  if (!q) return clListe(B);
  if (q[0] === "nouveau") return clForm(B, null);
  var c = CL.filter(function (x) { return String(x.id) === q[0]; })[0];
  if (!c) { clBack(B, "#clubs", "Clubs"); B.appendChild(el("p", "lead", "Ce club n'est plus dans la liste.")); return; }
  if (q[1] === "infos" && clGere(c)) return clForm(B, c);
  if (q[1] === "gerer" && clGere(c)) return clGerer(B, c);
  clPage(B, c);
}
function clListe(B) {
  clBack(B, "#ports", "Ports"); B.appendChild(el("h1", "ph1", "Les clubs du Léman")); B.appendChild(el("p", "lead", "Régates, sorties et vie des clubs."));
  if (isAdmin && REG.clubs !== "1") B.appendChild(el("div", "card mu", "En préparation : vous seul voyez cette rubrique."));
  var Z = el("div", "chips"); [""].concat(Object.keys(CLZ)).forEach(function (z) { var b = el("button", clZ === z ? "on" : "", CLZ[z] || "Tous"); b.type = "button"; b.onclick = function () { clZ = z; clRender(); }; Z.appendChild(b); }); B.appendChild(Z);
  var L = CL.filter(function (c) { return !clZ || c.zone === clZ; });
  L.forEach(function (c) {
    var a = el("a", "card cl-c"), t = el("span", "cl-t"); a.href = "#club=" + c.id; a.appendChild(clRond(c));
    t.appendChild(el("b", 0, c.nom)); t.appendChild(el("span", "mu", c.lieu + (c.activites ? " · " + c.activites : "")));
    if (c.statut !== "publie") t.appendChild(el("span", "cl-st", c.statut === "attente" ? "En attente de validation" : "Masqué"));
    a.appendChild(t); a.appendChild(el("i", 0, "›")); B.appendChild(a);
  });
  if (!L.length) B.appendChild(el("p", "mu", "Pas encore de club dans cette partie du lac."));
  var n = el("div", "card cl-new"), t2 = el("span", "cl-t"), r = el("div", "cl-r"); r.appendChild(el("span", "cl-lg plus", "+"));
  t2.appendChild(el("b", 0, "Votre club ici")); t2.appendChild(el("span", "mu", "Gratuit. La page est gérée par une personne du club.")); r.appendChild(t2); n.appendChild(r);
  var bt = el("button", "btn", "Inscrire mon club"); bt.type = "button"; bt.onclick = function () { if (requireProfile(null, "Créez votre compte gratuit pour inscrire votre club.")) location.hash = "club=nouveau"; }; n.appendChild(bt); B.appendChild(n);
}
function clDates(K, c, suppr) {
  CLD.filter(function (d) { return d.club_id === c.id; }).slice(0, suppr ? 100 : 8).forEach(function (d) {
    var x = new Date(d.jour + "T12:00:00"), r = el("div", "cl-d"), j = el("span", "cl-j", String(x.getDate())), t = el("span", "cl-t"); j.appendChild(el("small", 0, MOIS[x.getMonth()]));
    t.appendChild(el("b", 0, d.titre)); var s = [d.heure, d.info].filter(Boolean).join(" · "); if (s) t.appendChild(el("span", "mu", s)); r.appendChild(j); r.appendChild(t);
    if (suppr) r.appendChild(clSuppr("club_dates", d.id)); K.appendChild(r);
  });
}
function clSuppr(tb, id) {
  var b = el("button", "linkb", "Supprimer"); b.type = "button";
  b.onclick = function () { if (b.dataset.ok !== "1") { b.dataset.ok = "1"; b.textContent = "Confirmer"; return; } b.disabled = true; sb.from(tb).delete().eq("id", id).then(function (r) { if (r.error) { toast("Action impossible. Réessayez."); b.disabled = false; return; } clLoad(); }); };
  return b;
}
function clPage(B, c) {
  var T = el("div", "cl-top"), a = el("a", "back", "← Clubs"), r = el("div", "cl-r"), t = el("div", "cl-t"); a.href = "#clubs"; T.appendChild(a);
  r.appendChild(clRond(c, true)); t.appendChild(el("b", 0, c.nom)); t.appendChild(el("span", 0, c.lieu)); r.appendChild(t); T.appendChild(r); B.appendChild(T);
  if (c.statut !== "publie") B.appendChild(el("div", "card mu", c.statut === "attente" ? "Page en attente de validation. Elle n'est pas encore visible par les autres." : "Page masquée."));
  if (clGere(c)) { var g = el("a", "btn", "Gérer la page"); g.href = "#club=" + c.id + "/gerer"; g.style.marginBottom = "10px"; B.appendChild(g); }
  var G = el("div", "cl-g"), lien = function (tx, u, ext) { var l = el("a", 0, tx); l.href = u; if (ext) { l.target = "_blank"; l.rel = "noopener"; } G.appendChild(l); };
  if (c.tel) lien("Appeler", "tel:" + c.tel.replace(/[^0-9+]/g, "")); if (/@/.test(c.mail)) lien("Écrire", "mailto:" + c.mail); if (/^https?:\/\//.test(c.site)) lien("Site web", c.site, true); lien("Y aller", mapsSearch(c.nom + " " + c.lieu), true); B.appendChild(G);
  var K = el("div", "card"); K.appendChild(el("h3", "cl-h", "Prochaines dates")); if (CLD.some(function (d) { return d.club_id === c.id; })) clDates(K, c); else K.appendChild(el("p", "mu", "Aucune date annoncée pour l'instant.")); B.appendChild(K);
  var N = CLA.filter(function (x) { return x.club_id === c.id; }).slice(0, 3);
  if (N.length) { var W = el("div", "card"); W.appendChild(el("h3", "cl-h", "Le mot du club")); N.forEach(function (x) { W.appendChild(el("div", "cl-a", x.txt)); W.appendChild(el("div", "mu", ago(x.t))); }); B.appendChild(W); }
  if (c.descr || c.activites) { var D = el("div", "card"); D.appendChild(el("h3", "cl-h", "Le club")); if (c.activites) D.appendChild(el("div", "mu", c.activites)); if (c.descr) D.appendChild(el("div", "cl-a", c.descr)); B.appendChild(D); }
}
function clChamp(K, lb, tag, o) { var l = el("label", "l", lb), i = el(tag, "f"); i.id = "clF" + clChamp.n++; l.htmlFor = i.id; Object.keys(o || {}).forEach(function (k) { i[k] = o[k]; }); K.appendChild(l); K.appendChild(i); return i; }
clChamp.n = 0;
function clJour() { var d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
function clForm(B, c) {
  clBack(B, c ? "#club=" + c.id + "/gerer" : "#clubs", c ? "Gérer la page" : "Clubs"); B.appendChild(el("h1", "ph1", c ? "Infos du club" : "Inscrire mon club"));
  if (!c) B.appendChild(el("p", "lead", "Votre demande est vérifiée avant publication. Vous gérez ensuite la page vous-même."));
  if (!real()) { B.appendChild(el("p", "err", "Un compte gratuit est nécessaire.")); return; }
  var K = el("div", "card"), v = c || {}; B.appendChild(K); clLogo = null;
  var nom = clChamp(K, "Nom du club", "input", { maxLength: 60, value: v.nom || "" }), lieu = clChamp(K, "Port ou commune", "input", { maxLength: 50, value: v.lieu || "" }), zo = clChamp(K, "Partie du lac", "select");
  [["", "Choisir…"]].concat(Object.keys(CLZ).map(function (z) { return [z, CLZ[z]]; })).forEach(function (z) { var p = el("option", 0, z[1]); p.value = z[0]; zo.appendChild(p); }); zo.value = v.zone || "";
  var ac = clChamp(K, "Activités", "input", { maxLength: 60, value: v.activites || "", placeholder: "Ex. voile, régates, école" }), de = clChamp(K, "Présentation", "textarea", { maxLength: 600, rows: 4, value: v.descr || "" });
  var te = clChamp(K, "Téléphone (facultatif)", "input", { type: "tel", maxLength: 25, value: v.tel || "" }), ma = clChamp(K, "E-mail (facultatif)", "input", { type: "email", maxLength: 100, value: v.mail || "" }), si = clChamp(K, "Site web (facultatif)", "input", { type: "url", maxLength: 200, value: v.site || "", placeholder: "https://…" });
  K.appendChild(el("div", "mu", "Le téléphone et l'e-mail sont visibles par tous."));
  var lb = el("label", "btn g sm", v.logo ? "Changer le logo" : "Ajouter le logo"), fi = el("input"), ap = el("span", "cl-lg"); fi.type = "file"; fi.accept = "image/*"; fi.hidden = true; lb.appendChild(fi); ap.hidden = !v.logo; if (v.logo) { ap.classList.add("ph"); ap.style.backgroundImage = "url(\"" + photoUrl(v.logo) + "\")"; }
  fi.onchange = function () { var f = fi.files && fi.files[0]; if (!f) return; squareJpeg(f, 400).then(function (b) { clLogo = b; ap.hidden = false; ap.classList.add("ph"); ap.style.backgroundImage = "url(\"" + URL.createObjectURL(b) + "\")"; }).catch(function () { toast("Image illisible."); }); };
  var Lr = el("div", "cl-r"); Lr.style.margin = "10px 0"; Lr.appendChild(ap); Lr.appendChild(lb); K.appendChild(Lr);
  var er = el("div", "err"), ok = el("button", "btn", c ? "Enregistrer" : "Envoyer la demande"); ok.type = "button"; K.appendChild(er); K.appendChild(ok);
  ok.onclick = function () {
    var s = si.value.trim(); if (s && !/^https?:\/\//i.test(s)) s = "https://" + s;
    var d = { nom: nom.value.trim(), lieu: lieu.value.trim(), zone: zo.value, activites: ac.value.trim(), descr: de.value.trim(), tel: te.value.trim(), mail: ma.value.trim(), site: s };
    if (d.nom.length < 3 || d.lieu.length < 2 || !d.zone) { er.textContent = "Indiquez le nom, le port et la partie du lac."; return; }
    ok.disabled = true; er.textContent = ""; var np = clLogo ? uid + "/club-" + Date.now() + ".jpg" : "";
    (np ? sb.storage.from("photos").upload(np, clLogo, { contentType: "image/jpeg" }).then(function (u) { if (u.error) throw u.error; d.logo = np; }) : Promise.resolve())
      .then(function () { return c ? sb.from("clubs").update(d).eq("id", c.id) : sb.from("clubs").insert(d); })
      .then(function (r) { if (r.error) throw r.error; toast(c ? "Infos enregistrées" : "Demande envoyée"); clLogo = null; CL = null; location.hash = c ? "club=" + c.id : "clubs"; return clLoad(); })
      .catch(function () { ok.disabled = false; er.textContent = "Envoi impossible. Vérifiez votre connexion et réessayez."; });
  };
}
function clGerer(B, c) {
  clBack(B, "#club=" + c.id, c.nom); B.appendChild(el("h1", "ph1", "Gérer la page")); B.appendChild(el("p", "lead", "Visible seulement par les responsables du club."));
  if (isAdmin) { var S = el("div", "card"); S.appendChild(el("h3", "cl-h", "Validation (admin)")); S.appendChild(el("div", "mu", c.statut === "publie" ? "Page publiée." : c.statut === "attente" ? "En attente de validation." : "Page masquée."));
    var sb1 = el("button", "btn" + (c.statut === "publie" ? " g" : ""), c.statut === "publie" ? "Masquer la page" : "Publier la page"); sb1.type = "button"; sb1.style.marginTop = "8px"; sb1.onclick = function () { sb1.disabled = true; sb.rpc("club_statut", { c: c.id, s: c.statut === "publie" ? "cache" : "publie" }).then(function (r) { if (r.error) { toast("Action impossible. Réessayez."); sb1.disabled = false; } else clLoad(); }); }; S.appendChild(sb1); B.appendChild(S); }
  var A = el("div", "card"); A.appendChild(el("h3", "cl-h", "Publier une annonce")); var tx = clChamp(A, "Votre message", "textarea", { rows: 3, maxLength: 600 }), pb = el("button", "btn", "Publier"); pb.type = "button";
  pb.onclick = function () { var t = tx.value.trim(); if (!t) return; pb.disabled = true; sb.from("club_annonces").insert({ club_id: c.id, txt: t }).then(function (r) { if (r.error) { toast("Envoi impossible. Réessayez."); pb.disabled = false; } else { toast("Annonce publiée"); clLoad(); } }); }; A.appendChild(pb);
  CLA.filter(function (x) { return x.club_id === c.id; }).forEach(function (x) { var r = el("div", "cl-d"), t = el("span", "cl-t"); t.appendChild(el("span", 0, x.txt)); t.appendChild(el("span", "mu", ago(x.t))); r.appendChild(t); r.appendChild(clSuppr("club_annonces", x.id)); A.appendChild(r); }); B.appendChild(A);
  var D = el("div", "card"); D.appendChild(el("h3", "cl-h", "Régates et sorties")); clDates(D, c, true);
  var ti = clChamp(D, "Titre", "input", { maxLength: 80, placeholder: "Ex. Régate du club" }), jo = clChamp(D, "Date", "input", { type: "date", min: clJour() }), he = clChamp(D, "Heure (facultatif)", "input", { maxLength: 40, placeholder: "Ex. dès 10h" }), inf = clChamp(D, "Précision (facultatif)", "input", { maxLength: 200, placeholder: "Ex. ouverte à tous" }), ad = el("button", "btn", "Ajouter la date"); ad.type = "button";
  ad.onclick = function () { if (ti.value.trim().length < 3 || !jo.value) { toast("Indiquez un titre et une date."); return; } ad.disabled = true; sb.from("club_dates").insert({ club_id: c.id, titre: ti.value.trim(), jour: jo.value, heure: he.value.trim(), info: inf.value.trim() }).then(function (r) { if (r.error) { toast("Envoi impossible. Réessayez."); ad.disabled = false; } else { toast("Date ajoutée"); clLoad(); } }); }; D.appendChild(ad); B.appendChild(D);
  var R = el("div", "card"); R.appendChild(el("h3", "cl-h", "Responsables")); CLR.filter(function (r) { return r.club_id === c.id; }).forEach(function (r) { var l = el("div", "cl-d"), t = el("span", "cl-t"); t.appendChild(badge(r.uid)); l.appendChild(t); var x = el("button", "linkb", "Retirer"); x.type = "button"; x.onclick = function () { if (x.dataset.ok !== "1") { x.dataset.ok = "1"; x.textContent = "Confirmer"; return; } clResp(c, r.uid, false); }; l.appendChild(x); R.appendChild(l); });
  var ps = clChamp(R, "Ajouter un responsable (son nom dans l'appli)", "input", { maxLength: 24 }), re = el("button", "btn g", "Ajouter"); re.type = "button"; re.onclick = function () { var n = norm(ps.value.trim()), m = Object.keys(P).filter(function (k) { return norm(P[k].pseudo || "") === n; }); if (!n || m.length !== 1) { toast(m.length > 1 ? "Plusieurs membres portent ce nom." : "Membre introuvable."); return; } clResp(c, m[0], true); }; R.appendChild(re); B.appendChild(R);
  var I = el("a", "btn g", "Modifier les infos et le logo"); I.href = "#club=" + c.id + "/infos"; B.appendChild(I);
}
function clResp(c, m, on) { sb.rpc("club_responsable", { c: c.id, membre: m, actif: on }).then(function (r) { if (r.error) toast(/au moins un/.test(r.error.message || "") ? "Il faut au moins un responsable." : "Action impossible. Réessayez."); else { toast(on ? "Responsable ajouté" : "Responsable retiré"); clLoad(); } }); }
(function () { var b = el("a", "pzone", null), t = el("span"); b.id = "poClubs"; b.hidden = true; b.href = "#clubs"; t.appendChild(el("b", 0, "Clubs nautiques")); t.appendChild(el("small", 0, "Régates, sorties et vie des clubs")); b.appendChild(t); b.appendChild(el("i", 0, "›")); $("poChips").parentNode.insertBefore(b, $("poChips").nextSibling); })();
window.addEventListener("hashchange", function () { if (cur() !== "clubs") { clVu = null; return; } clRender(); window.scrollTo(0, 0); clSync(); });
clSync();

/* ---------------- passer d'un compte à l'autre (27 déc. 2026) ----------------
   Réservé à l'admin et au compte officiel « Nauticonnect » (nom réservé), sur un appareil où l'admin s'est déjà connecté.
   Les deux connexions restent sur le téléphone, comme la connexion normale. L'abonnement aux notifications n'est pas touché. */
function cptNC() { return real() && !!P[uid] && P[uid].pseudo === "Nauticonnect"; }
function cptLire() { try { return JSON.parse(ls("nc-cpt") || "{}") || {}; } catch (e) { return {}; } }
function cptEcrire(o) { ls("nc-cpt", JSON.stringify(o)); }
function cptOubli(id) {
  var o = cptLire(); if (id && o[id]) { delete o[id]; cptEcrire(o); if (sb && id === uid && mySub) sb.from("push_double").delete().eq("endpoint", mySub.endpoint).eq("uid", id).then(function () {}, function () {}); }
  if (cptP().uid === id || !cptDeux()) cptPoser(null);
}
/* notifications des deux comptes : l'abonnement du téléphone reste au compte principal (SOS, météo) ; chacun s'inscrit en plus pour ses messages */
function cptDeux() { return Object.keys(cptLire()).length > 1; }
function cptP() { try { return JSON.parse(ls("nc-cpt-p") || "{}") || {}; } catch (e) { return {}; } }
function cptPoser(p) {
  ls("nc-cpt-p", p ? JSON.stringify(p) : ""); if (!("caches" in window)) return;
  caches.open("nc-cpt").then(function (c) { return p ? c.put("principal", new Response(JSON.stringify({ uid: p.uid, n: p.n }), { headers: { "Content-Type": "application/json" } })) : c.delete("principal"); }).catch(function () {});
}
/* myAbo.uid : pendant le passage d'un compte à l'autre, myAbo est encore celui de l'ancien compte */
function cptPrincipal(s) { if (!s || !myAbo || myAbo.uid !== uid || !P[uid] || !cptDeux() || !cptLire()[uid]) return; var p = cptP(); if (p.uid !== uid || p.ep !== s.endpoint || p.n !== P[uid].pseudo) cptPoser({ uid: uid, n: P[uid].pseudo, ep: s.endpoint }); }
function cptRelai() { var p = cptP(); return !!(p.uid && real() && p.uid !== uid && mySub && !myAbo && p.ep === mySub.endpoint && cptLire()[uid] && cptLire()[p.uid]); }
/* la base refuse : l'abonnement de ce téléphone est à l'autre compte, on le note comme principal */
function cptRepare(s) {
  var o = cptLire(), au = Object.keys(o).filter(function (k) { return k !== uid; }); if (!real() || !o[uid] || au.length !== 1) return false;
  cptPoser({ uid: au[0], n: o[au[0]].n, ep: s.endpoint }); mySub = s; myAbo = null; pushKnown = true; notifUI(); return true;
}
var cptAboK = "";
function cptAbo(s) {
  if (!s || !real() || !cptDeux() || !cptLire()[uid] || cptAboK === uid + s.endpoint) return; var k = uid + s.endpoint, j = s.toJSON(); cptAboK = k; notifsClear();
  sb.from("push_double").upsert({ endpoint: s.endpoint, uid: uid, p256dh: j.keys.p256dh, auth: j.keys.auth, maj: nowIso() }, { onConflict: "endpoint,uid" }).then(function (r) { if (r.error) cptAboK = ""; }, function () { cptAboK = ""; });
}
/* notification touchée : « ?cpt=COMPTE#pv=… » passe d'abord sur le bon compte, puis ouvre la discussion */
function cptArrive() {
  if (!CPTGO || !uid || !P[uid]) return; var g = CPTGO; CPTGO = null;
  if (g.id === uid || !cptLire()[g.id]) { if (g.id === uid) location.hash = g.h.slice(1); return; }
  cptPasser(g.id, null, g.h);
}
function cptGarde(s) {
  if (!s || !s.user || !s.refresh_token || s.user.id !== uid || !P[uid]) return;
  var o = cptLire(); if (o[uid] && o[uid].r === s.refresh_token && o[uid].n === P[uid].pseudo) return;
  o[uid] = { n: P[uid].pseudo, a: s.access_token, r: s.refresh_token }; cptEcrire(o);
}
function cptSync() {
  var W = $("cptBox"); if (!W) return;
  var ok = !!uid && !guest && !!P[uid] && !!ls("nc-adm") && (realAdmin || cptNC());
  document.documentElement.classList.toggle("est-nc", cptNC()); W.hidden = !ok || preview(); if (!ok) return;
  cptGarde(session); cptArrive(); if (mySub) { cptAbo(mySub); cptPrincipal(mySub); }
  var o = cptLire(), au = Object.keys(o).filter(function (k) { return k !== uid; })[0], k = uid + "|" + (au ? au + o[au].n : ""); if (W.dataset.k === k) return;
  W.dataset.k = k; W.textContent = "";
  var b = el("button", "btn"); b.type = "button"; b.textContent = au ? "Passer à " + o[au].n : "Ajouter mon autre compte";
  b.onclick = function () { b.disabled = true; if (au) cptPasser(au, b); else ncGoogle(b); }; W.appendChild(b);
  if (!au) W.appendChild(el("div", "mu", "Une seule fois : choisissez l'autre adresse Google. Ensuite, un toucher suffira."));
}
function cptPasser(id, b, h) {
  var c = cptLire()[id], moi = null; if (!c) { if (b) b.disabled = false; return; }
  sb.auth.getSession().then(function (r) { moi = r.data && r.data.session; cptGarde(moi); return sb.auth.setSession({ access_token: c.a, refresh_token: c.r }); }).then(function (r) {
    if (r.error || !r.data || !r.data.session) throw r.error || new Error("session");
    var o = cptLire(); o[id] = { n: c.n, a: r.data.session.access_token, r: r.data.session.refresh_token }; cptEcrire(o);
    ls("nc-open", ""); ls("nc-watab", "salon"); try { history.replaceState(null, "", location.pathname + (h || "")); } catch (e) {} location.reload();
  }).catch(function (e) {
    if (b) b.disabled = false;
    if (e && (e.status === 400 || e.status === 401 || e.status === 403)) { cptOubli(id); toast("La connexion à " + c.n + " a expiré. Ajoutez-le de nouveau.", 5000); } else toast("Changement impossible. Vérifiez votre connexion.");
    if (moi) sb.auth.setSession({ access_token: moi.access_token, refresh_token: moi.refresh_token }).then(cptSync, function () {});
  });
}
(function () { var w = el("div", "cpt-box"); w.id = "cptBox"; w.hidden = true; var f = document.querySelector("#v-profil .pfid"); f.parentNode.insertBefore(w, f.nextSibling); })();
cptSync();

/* ---------------- cloche : relire ses notifications (28 déc. 2026) ----------------
   Les fiches sont écrites par sw.js au moment où la notification arrive (cache « nc-cloche »). Rien n'est envoyé au serveur. */
var CLO = [], CLOJ = 7 * 864e5, CLOI = {
  vent: '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 12h16a3 3 0 1 1-3 3"/><path d="M3 16h8"/>',
  msg: '<path d="M4 5h16v11H9l-5 4z"/>',
  ami: '<circle cx="9" cy="8" r="3.4"/><path d="M2.500 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6"/><path d="M16 5a3.200 3.200 0 0 1 0 6.200M18 14.400c2.200.8 3.500 2.800 3.500 5.600"/>',
  eau: '<path d="M12 3v11M12 4l6 9h-6M10 7l-4 6h4"/><path d="M3 17c1.500 1.500 3 1.500 4.500 0s3-1.500 4.500 0 3 1.500 4.500 0 3-1.500 4.500 0"/><path d="M5 21h14"/>',
  bord: '<path d="M12 21s-6.500-6.200-6.500-11a6.500 6.500 0 0 1 13 0c0 4.800-6.500 11-6.500 11z"/><circle cx="12" cy="10" r="2.400"/>',
  sos: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3.8"/><path d="M5.6 5.6l3.7 3.7M14.7 14.7l3.7 3.7M18.4 5.6l-3.7 3.7M9.3 14.7l-3.7 3.7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 7.500v.1"/>'
};
function cloVider() { CLO = []; cloBadge(); return "caches" in window ? caches.delete("nc-cloche").catch(function () {}) : Promise.resolve(); }
function cloLire() {
  if (!("caches" in window)) return Promise.resolve([]);
  return caches.open("nc-cloche").then(function (c) { return c.keys().then(function (ks) { return Promise.all(ks.map(function (k) { return c.match(k).then(function (r) { return r && r.json(); }).catch(function () { return null; }); })); }); })
    .then(function (L) { return L.filter(function (n) { return n && Date.now() - n.t < CLOJ; }).sort(function (a, b) { return b.t - a.t; }).slice(0, 100); }).catch(function () { return []; });
}
function cloNeuf(n, vu) { return !n.lu && n.t > vu; }
function cloSync() { return cloLire().then(function (L) { CLO = L; cloBadge(); return L; }); }
function cloBadge() {
  var H = document.querySelector("#hero .hero-top"), b = $("cloBt"); if (!H) return;
  if (!real()) { if (b) b.remove(); return; }
  if (!b) {
    b = el("button", "clo"); b.id = "cloBt"; b.type = "button";
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.500 2 6.500H4S6 15 6 10z"/><path d="M10 20a2.200 2.200 0 0 0 4 0"/></svg>';
    b.appendChild(el("b")); b.onclick = cloOuvrir; H.insertBefore(b, $("meChip"));
  }
  var vu = +ls("nc-clo-vu") || 0, n = CLO.filter(function (x) { return cloNeuf(x, vu); }).length, t = b.querySelector("b"); t.hidden = !n; t.textContent = n > 9 ? "9+" : n;
  b.setAttribute("aria-label", n ? L2("Notifications, nouvelles : ", "Mitteilungen, neue: ") + n : "Notifications");
}
function cloGenre(n) {
  var g = n.g || "";
  if (/^(sos|sig|exo)-/.test(g)) return ["sos", "r"];
  if (/^(msg|sl)-/.test(g)) return ["msg", "v"];
  if (/^pav-/.test(g)) return n.url === "#bord" ? ["bord", "o"] : ["eau", "v"]; /* au bord de l'eau : un repère, sur l'eau : un voilier */
  if (/^(ami|lk)-/.test(g)) return ["ami", "d"];
  if (n.url === "#meteo" && g !== "astuce") return ["vent", ""];
  return ["info", "o"];
}
/* même destination que la notification elle-même (voir notificationclick dans sw.js) */
function cloLien(n) {
  var g = n.g || "", r = function (p) { return g.slice(p.length); };
  if (/^sl-/.test(g)) return "#salon"; if (/^msg-/.test(g)) return "#pv=" + r("msg-"); if (/^pav-/.test(g)) return "#eau"; if (/^ami-/.test(g)) return "#amis";
  if (/^(sos|sig)-/.test(g)) return "#alerte=" + g.slice(4);
  if (g === "astuce" && n.url === "#profil") return "#alertesvent";
  if (g === "relance" && n.url === "#ponton") return "#salon";
  return /^#./.test(n.url || "") ? n.url : "";
}
function cloJour(t) {
  var d = new Date(t), a = new Date(), h = new Date(); h.setDate(h.getDate() - 1);
  if (d.toDateString() === a.toDateString()) return L2("Aujourd'hui", "Heute"); if (d.toDateString() === h.toDateString()) return L2("Hier", "Gestern");
  var s = d.toLocaleDateString("fr-CH", { weekday: "long", day: "numeric", month: "long" }); return s.charAt(0).toUpperCase() + s.slice(1);
}
function cloOuvrir() {
  cloSync().then(function (L) {
    if (document.querySelector(".clo-box")) return;
    var vu = +ls("nc-clo-vu") || 0, md = modal("Notifications", null, true), bx = md.bx, jour = ""; bx.classList.add("clo-box");
    if (!L.length) {
      bx.appendChild(el("p", "clo-vide", L2("Rien pour l'instant. Vos prochaines notifications resteront ici 7 jours, pour les relire tranquillement.", "Noch nichts da. Ihre nächsten Mitteilungen bleiben 7 Tage hier, damit Sie sie in Ruhe nachlesen können.")));
      if (pushOk && !(mySub && myAbo) && !cptRelai()) { var ac = el("button", "btn", L2("Activer les notifications", "Mitteilungen aktivieren")); ac.type = "button"; ac.onclick = function () { md.close(); if (Notification.permission === "denied") toast(notifHelp(), 12000); else pushEnable(); }; bx.appendChild(ac); }
    }
    L.forEach(function (n) {
      var j = cloJour(n.t); if (j !== jour) { jour = j; bx.appendChild(el("div", "clo-j", j)); }
      var g = cloGenre(n), r = el("button", "clo-l" + (cloNeuf(n, vu) ? " neuf" : "")), i = el("i", g[1]), t = el("span", "clo-t"), h = el("span", "clo-h"), d = new Date(n.t); r.type = "button";
      i.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + CLOI[g[0]] + "</svg>"; r.appendChild(i);
      h.appendChild(el("b", 0, /^msg-/.test(n.g) ? L2("Message de ", "Nachricht von ") + n.ti.replace(/ (sur Le|auf dem) Ponton$/, "") : n.ti)); h.appendChild(el("small", 0, d.getHours() + "h" + String(d.getMinutes()).padStart(2, "0"))); t.appendChild(h);
      var b = n.b || (/^msg-/.test(n.g) ? L2("Touchez pour ouvrir la conversation.", "Tippen, um die Unterhaltung zu öffnen.") : /^sl-/.test(n.g) ? L2("Touchez pour ouvrir le salon.", "Tippen, um den Salon zu öffnen.") : "");
      if (b) t.appendChild(el("span", "clo-b", b));
      var o = cptLire()[n.u]; if (n.u && n.u !== uid && o) t.appendChild(el("em", 0, L2("Pour ", "Für ") + o.n));
      r.appendChild(t); r.onclick = function () {
        var u = cloLien(n); if (n.u && n.u !== uid && o) { r.disabled = true; cptPasser(n.u, null, u); return; }
        if (!u || u === location.hash) md.close(); else location.hash = u;
      }; bx.appendChild(r);
    });
    if (L.length) { var x = el("button", "btn g", L2("Tout effacer", "Alles löschen")); x.type = "button"; x.onclick = function () { cloVider(); md.close(); }; bx.appendChild(x);
      bx.appendChild(el("p", "clo-n", L2("Gardées 7 jours, sur ce téléphone seulement.", "7 Tage gespeichert, nur auf diesem Handy."))); }
    ls("nc-clo-vu", String(Date.now())); cloBadge();
  });
}
if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", function (e) { if (e.data && e.data.nc === "cloche") cloSync(); });
document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") cloSync(); });
(function () { var f = renderChip; renderChip = function () { f(); cloBadge(); }; })();
cloSync();
