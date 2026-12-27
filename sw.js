/* Nauticonnect – service worker : l'appli s'ouvre même avec peu de réseau */
const CACHE = "nauticonnect-v523";
const SHELL = ["./", "index.html", "app.css", "app.js", "loueurs.js", "lac-leman.js", "config.js", "manifest.webmanifest", "confidentialite.html", "securite-enfants.html", "loc.html", "fond-aube.svg?v=2", "fond-jour.svg?v=2", "fond-accueil.svg?v=2", "fond-nuit.svg?v=2", "fond-accueil.svg", "filigrane-marin.png", "marin-360.png", "marin-face-300.png", "i18n.js", "noel.js", "nouvelan.js",
  "icon-192.png", "icon-512.png", "maskable-512.png", "apple-180.png", "favicon-64.png", "sc-sos.png", "sc-meteo.png", "sc-chat.png", "sc-ports.png", "corne-de-brume.mp3"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== "nc-cpt").map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || u.pathname.indexOf("/videos/") >= 0 || u.pathname.indexOf("/voix/") >= 0 || /^\/histoires\/.*\.mp3$/.test(u.pathname)) return; // Supabase & co : toujours en direct
  e.respondWith(fetch(e.request, { cache: "no-store" }).then(r => { const c = r.clone(); caches.open(CACHE).then(cc => cc.put(e.request, c)); return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
});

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
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data && e.data.text() }; }
  if (/^(msg|sl|ami|pav)-/.test(d.tag || "")) { e.waitUntil(pourQui(d).then(montrer)); return; }
  e.waitUntil(montrer(d));
});
function montrer(d) {
  return Promise.all([self.registration.showNotification(d.title || "Nauticonnect", {
    body: d.body || "", icon: "icon-192.png?v=3", badge: "badge-96.png?v=2", tag: d.tag || "nc", renotify: true,
    data: { url: d.url || "#", exo: d.exo || 0 }, vibrate: [120, 60, 120] }), d.exo ? exoRecu(d.exo, false) : null,
    /^(sos|sig|exo)-/.test(d.tag || "") ? clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => ws.forEach(w => w.postMessage({ nc: "sos" }))) : null]);
}
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const ex = e.notification.data && e.notification.data.exo; if (ex) e.waitUntil(exoRecu(ex, true));
  /* déc. 2026 : un message du salon ouvre le salon tout en bas, un message privé ouvre directement la conversation */
  const cp = /^cpt-([0-9a-f-]{36})-(.+)$/.exec(e.notification.tag || ""), tg = cp ? cp[2] : e.notification.tag || "";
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
