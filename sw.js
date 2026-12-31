/* Nauticonnect – service worker : l'appli s'ouvre même avec peu de réseau */
const CACHE = "nauticonnect-v566";
const SHELL = ["./", "index.html", "app.css", "app.js", "loueurs.js", "bateau.js", "bateau.css", "lacs.js", "lac-leman.js", "config.js", "manifest.webmanifest", "confidentialite.html", "securite-enfants.html", "loc.html", "fond-aube.svg?v=2", "fond-jour.svg?v=2", "fond-accueil.svg?v=2", "fond-nuit.svg?v=2", "fond-accueil.svg", "filigrane-marin.png", "marin-360.png", "marin-face-300.png", "i18n.js", "noel.js", "nouvelan.js",
  "icon-192.png", "icon-512.png", "maskable-512.png", "apple-180.png", "favicon-64.png", "sc-sos.png", "sc-meteo.png", "sc-chat.png", "sc-ports.png", "corne-de-brume.mp3"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== "nc-cpt" && k !== "nc-cloche" && k !== "nc-bateau" && k !== "nc-lib" && k !== "nc-sos").map(k => caches.delete(k)))).then(() => self.clients.claim())); });
/* réseau faible au milieu du lac (29 déc. 2026) :
   - un fichier avec numéro de version (app.js?v=…) ne change jamais : on prend la copie du téléphone sans attendre le réseau ;
   - pour le reste, 3 secondes au plus, puis la copie du téléphone. Jamais de mélange entre deux versions de l'appli. */
const ATTENTE = 3000, LIB = "nc-lib", LIBS = /^https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@\d+\.\d+\.\d+$/;
function garder(req, r) { if (r.ok && r.status === 200) { const c = r.clone(); caches.open(CACHE).then(cc => cc.put(req, c)).catch(() => {}); } return r; }
function reseau(req) { return fetch(req, { cache: "no-store" }).then(r => garder(req, r)); }
/* réponse reçue en entier : un début de page qui n'avance plus compte comme « pas de réseau » */
function entier(r) { return r.type === "opaqueredirect" || !r.body ? r : r.clone().blob().then(() => r); }
/* copie rangée à l'installation : seulement si elle correspond à la version demandée par la page */
async function memeVersion(u) {
  const c = await caches.open(CACHE), nom = u.pathname.slice(1), co = await c.match("./" + nom), pg = co && await c.match("index.html");
  return pg && (await pg.text()).indexOf('"' + nom + u.search + '"') >= 0 ? co : null;
}
const delai = (p) => Promise.race([p.catch(() => null), new Promise(ok => setTimeout(ok, ATTENTE, null))]);
async function repondre(req, u) {
  const fige = /^\?v=\d+$/.test(u.search);
  if (fige) { const ex = await caches.open(CACHE).then(c => c.match(req)); if (ex) return ex; }
  const net = reseau(req).then(entier); net.catch(() => {});
  const vite = await delai(net); if (vite) return vite;
  const copie = fige ? await memeVersion(u) : await caches.open(CACHE).then(c => c.match(req, { ignoreSearch: true }));
  return copie || net.catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === "navigate" ? caches.match("index.html") : Response.error())));
}
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (LIBS.test(e.request.url)) { /* moteur de connexion : version figée, gardé sur le téléphone */
    e.respondWith(caches.open(LIB).then(c => c.match(u.href).then(r => r || fetch(u.href, { mode: "cors", credentials: "omit" }).then(n => { if (n.ok) c.put(u.href, n.clone()).catch(() => {}); return n; })))); return;
  }
  if (u.origin !== location.origin || u.pathname.indexOf("/videos/") >= 0 || u.pathname.indexOf("/voix/") >= 0 || /^\/histoires\/.*\.mp3$/.test(u.pathname)) return; // Supabase & co : toujours en direct
  e.respondWith(repondre(e.request, u));
});

/* SOS en attente (31 déc. 2026) : le téléphone réveille ce fichier quand le réseau revient, même appli fermée (Android/Chrome).
   Même numéro unique que dans l'appli : jamais deux alertes. Plus rien ne part tout seul après une heure. */
const SOSC = "nc-sos", SOSU = "/sos-attente";
async function sosRelais() {
  const c = await caches.open(SOSC), r = await c.match(SOSU); if (!r) return;
  const o = await r.json(), C = self.NC_CONFIG; if (!C || !o.row || Date.now() - Date.parse(o.row.lance_le) > 36e5) return c.delete(SOSU);
  const q = await fetch(C.url + "/rest/v1/alertes", { method: "POST", headers: { apikey: C.key, Authorization: "Bearer " + o.jeton, "Content-Type": "application/json", Prefer: "return=minimal" }, body: JSON.stringify(o.row) });
  if (q.status !== 409 && !q.ok) { if (q.status >= 500) throw new Error("serveur " + q.status); return; } /* jeton expiré, refus : l'appli s'en occupe à la réouverture */
  const n = await c.match(SOSU), encore = n && (await n.json()).row.cle === o.row.cle; if (encore) await c.delete(SOSU);
  const w = await self.clients.matchAll({ type: "window", includeUncontrolled: true }); w.forEach(x => x.postMessage({ nc: "sosparti", cle: o.row.cle }));
  if (encore && !w.some(x => x.visibilityState === "visible")) await self.registration.showNotification(o.de ? "Ihr Alarm ist gesendet" : "Votre alerte est partie", { body: o.de ? "Das Netz ist zurück, die Mitglieder werden benachrichtigt." : "Le réseau est revenu, les membres sont prévenus. En cas de danger, appelez le 117.", icon: "icon-192.png", badge: "badge-96.png?v=2", tag: "nc-sosparti", data: { url: "#panne" } });
}
self.addEventListener("sync", e => { if (e.tag === "sos") e.waitUntil(sosRelais()); });

/* notifications push */
/* exercice SOS : accusé de réception envoyé par le téléphone lui-même (réception, puis ouverture) */
try { self.window = self; importScripts("config.js"); } catch (x) {}
function exoRecu(exo, ouvert) {
  const C = self.NC_CONFIG; if (!C || !exo) return Promise.resolve();
  return self.registration.pushManager.getSubscription().then(s => s && fetch(C.url + "/rest/v1/rpc/push_recu", {
    method: "POST", headers: { "Content-Type": "application/json", apikey: C.key, Authorization: "Bearer " + C.key },
    body: JSON.stringify({ p_exo: exo, p_endpoint: s.endpoint, p_ua: navigator.userAgent, p_ouvert: !!ouvert }) })).catch(() => {});
}
/* deux comptes sur ce téléphone (27 déc. 2026) : les messages du compte principal disent aussi pour qui ils sont. SOS et météo : jamais concernés */
function pourQui(d) {
  if (!/^(msg|sl|ami|pav)-/.test(d.tag || "")) return Promise.resolve(d);
  return caches.open("nc-cpt").then(c => c.match("principal")).then(r => r ? r.json() : null).then(p => {
    if (p && p.uid && p.n) { d.title = "Pour " + p.n + " · " + (d.title || "Nauticonnect"); d.tag = "cpt-" + p.uid + "-" + d.tag; }
    return d;
  }).catch(() => d);
}
/* cloche (28 déc. 2026) : chaque notification reçue est gardée 7 jours sur ce téléphone, pour être relue dans l'appli.
   Une fiche par notification dans le cache « nc-cloche ». Le contenu des messages n'est jamais gardé. L'affichage de la notification passe toujours avant. */
const CLOCHE = "nc-cloche", CLOCHE_J = 7 * 864e5;
function clocheCle(d, t) { const g = d.tag || "nc"; return "./cloche/" + (/^(cpt-[0-9a-f-]{36}-)?msg-/.test(g) ? encodeURIComponent(g) : t + "-" + encodeURIComponent(g).slice(0, 80)); }
function clocheGarder(d, cle, t) {
  const cp = /^cpt-([0-9a-f-]{36})-(.+)$/.exec(d.tag || ""), g = cp ? cp[2] : d.tag || "";
  let titre = String(d.title || "Nauticonnect"); if (cp) titre = titre.replace(/^Pour .+? · /, "");
  const n = { t: t, g: g, u: cp ? cp[1] : "", ti: titre, b: /^(msg|sl)-/.test(g) ? "" : String(d.body || ""), url: d.url || "#" };
  return caches.open(CLOCHE).then(c => c.put(cle, new Response(JSON.stringify(n), { headers: { "Content-Type": "application/json" } }))
    .then(() => c.keys()).then(ks => Promise.all(ks.map(k => c.match(k).then(r => r && r.json()).then(o => { if (!o || t - o.t > CLOCHE_J) return c.delete(k); })))))
    .then(() => clients.matchAll({ type: "window", includeUncontrolled: true })).then(ws => ws.forEach(w => w.postMessage({ nc: "cloche" }))).catch(() => {});
}
/* notification touchée : elle ne compte plus comme nouvelle */
function clocheLu(cle) {
  if (!cle) return Promise.resolve();
  return caches.open(CLOCHE).then(c => c.match(cle).then(r => r && r.json()).then(o => { if (o) { o.lu = 1; return c.put(cle, new Response(JSON.stringify(o), { headers: { "Content-Type": "application/json" } })); } })).catch(() => {});
}
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data && e.data.text() }; }
  if (/^(msg|sl|ami|pav)-/.test(d.tag || "")) { e.waitUntil(pourQui(d).then(montrer)); return; }
  e.waitUntil(montrer(d));
});
function montrer(d) {
  const t = Date.now(), cle = clocheCle(d, t);
  return Promise.all([self.registration.showNotification(d.title || "Nauticonnect", {
    body: d.body || "", icon: "icon-192.png?v=3", badge: "badge-96.png?v=2", tag: (/^exo-/.test(d.tag || "") || (d.corne && /^sos-/.test(d.tag || "")) ? "corne:" : "") + (d.tag || "nc"), renotify: true,
    data: { url: d.url || "#", exo: d.exo || 0, cle: cle }, vibrate: [120, 60, 120] }), d.exo ? exoRecu(d.exo, false) : null,
    /^(sos|sig|exo)-/.test(d.tag || "") ? clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => ws.forEach(w => w.postMessage({ nc: "sos" }))) : null, clocheGarder(d, cle, t)]);
}
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(clocheLu(e.notification.data && e.notification.data.cle));
  const ex = e.notification.data && e.notification.data.exo; if (ex) e.waitUntil(exoRecu(ex, true));
  /* déc. 2026 : un message du salon ouvre le salon tout en bas, un message privé ouvre directement la conversation */
  /* « corne: » (SOS proche, locataire, exercice) ne sert qu'à l'appli Android : on l'enlève pour ouvrir la bonne alerte */
  const tag0 = (e.notification.tag || "").replace(/^corne:/, ""), cp = /^cpt-([0-9a-f-]{36})-(.+)$/.exec(tag0), tg = cp ? cp[2] : tag0;
  /* chaque notification ouvre l'endroit qu'elle signale */
  const pre = (p) => tg.indexOf(p) === 0, rest = (p) => tg.slice(p.length);
  const h = pre("sl-") ? "#salon"
    : pre("msg-") ? "#pv=" + rest("msg-")
    : pre("pav-") ? "#eau"
    : pre("ami-") ? "#amis"
    : pre("sos-") ? "#alerte=" + rest("sos-")
    : pre("sig-") ? "#alerte=" + rest("sig-")
    /* déc. 2026 : alertes vent, vaudaire, baromètre et bulletin du matin ouvrent directement leurs réglages */
    /* l'astuce « Créez votre alerte vent sur mesure » pointe vers #profil : on ouvre directement le réglage */
    : tg === "astuce" && (e.notification.data && e.notification.data.url) === "#profil" ? "#alertesvent"
    : (tg === "vaudaire" || tg === "coupdevent" || tg === "pression" || tg === "vm" || pre("vp-")) ? "#alertesvent"
    : tg === "relance" && (e.notification.data && e.notification.data.url) === "#ponton" ? "#salon"
    : (e.notification.data && e.notification.data.url || "#");
  /* déc. 2026 : les notifications d'information (bulletin du matin, alertes vent, vaudaire, astuces…) s'ouvrent avec une fenêtre qui reprend leur texte */
  const info = tg === "meteo" || tg === "vm" || pre("vp-") || tg === "vaudaire" || tg === "coupdevent" || tg === "pression" || tg === "astuce" || pre("saison-");
  const meteo = info && (tg === "meteo" || tg === "vm" || pre("vp-") || tg === "vaudaire" || tg === "coupdevent" || tg === "pression" || (e.notification.data && e.notification.data.url) === "#meteo");
  const hh = meteo ? "#meteo" : h;
  const q = info ? "?nf=" + encodeURIComponent(JSON.stringify({ t: e.notification.title || "", b: e.notification.body || "", m: meteo ? 1 : 0 })) : "";
  const url = new URL("./" + (cp ? "?cpt=" + cp[1] : q) + hh, self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    for (const w of ws) if (w.url.startsWith(self.registration.scope)) { w.focus(); return w.navigate(url); }
    return clients.openWindow(url);
  }));
});
