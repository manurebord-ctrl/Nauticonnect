/* « C'est quel port ? » : une vieille photo du Léman par jour. Aucun compte, aucune donnée personnelle. */
(function () {
  const RIVE=[[6.150,46.207],[6.152,46.225],[6.151,46.249],[6.157,46.262],[6.165,46.281],[6.174,46.300],[6.191,46.317],[6.206,46.337],[6.216,46.352],[6.240,46.381],[6.258,46.394],[6.272,46.396],[6.284,46.415],[6.310,46.438],[6.337,46.456],[6.370,46.461],[6.398,46.459],[6.425,46.468],[6.457,46.481],[6.478,46.494],[6.495,46.506],[6.528,46.512],[6.560,46.511],[6.592,46.515],[6.627,46.507],[6.660,46.506],[6.687,46.502],[6.708,46.494],[6.729,46.487],[6.762,46.477],[6.795,46.470],[6.840,46.459],[6.859,46.452],[6.883,46.443],[6.905,46.436],[6.922,46.427],[6.931,46.413],[6.926,46.400],[6.905,46.396],[6.886,46.397],[6.868,46.398],[6.857,46.392],[6.835,46.390],[6.806,46.397],[6.765,46.404],[6.723,46.408],[6.688,46.407],[6.655,46.405],[6.620,46.402],[6.589,46.402],[6.556,46.398],[6.534,46.400],[6.514,46.407],[6.496,46.403],[6.482,46.390],[6.481,46.377],[6.460,46.370],[6.427,46.366],[6.405,46.355],[6.385,46.346],[6.368,46.346],[6.352,46.354],[6.338,46.369],[6.327,46.373],[6.304,46.366],[6.288,46.352],[6.258,46.325],[6.244,46.303],[6.229,46.281],[6.217,46.265],[6.200,46.252],[6.190,46.236],[6.172,46.219],[6.160,46.209]];
  const PORTS=[["bou","Le Bouveret",46.392,6.857],["sgi","Saint-Gingolph",46.398,6.806],["nov","Noville",46.397,6.890],["vil","Villeneuve",46.399,6.926],["cla","Montreux – Clarens",46.438,6.900],["ltp","La Tour-de-Peilz",46.453,6.859],["vev","Vevey",46.459,6.840],["cul","Cully",46.488,6.729],["lut","Lutry",46.503,6.687],["pul","Pully",46.507,6.660],["ouc","Lausanne – Ouchy",46.506,6.627],["ssu","Saint-Sulpice",46.510,6.560],["mor","Morges",46.506,6.495],["spx","Saint-Prex",46.483,6.455],["rol","Rolle",46.456,6.337],["nyo","Nyon",46.381,6.240],["cop","Coppet",46.316,6.191],["ver","Versoix",46.280,6.167],["gen","Genève",46.213,6.158],["her","Hermance",46.301,6.243],["yvo","Yvoire",46.372,6.329],["tho","Thonon",46.378,6.481],["evi","Évian",46.402,6.589],["lug","Lugrin",46.405,6.655],["mei","Meillerie",46.408,6.723]];
  const $ = i => document.getElementById(i), NS = "http://www.w3.org/2000/svg", X = l => (l - 6.118) * 455, Y = l => (46.545 - l) * 660, MAX = 5;
  const PJ = window.NC_PHOTOS, J = PJ.d.map(s => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.split("").reverse().join("")), c => c.charCodeAt(0)))));
  const Q = new URLSearchParams(location.search), PROD = /(^|\.)nauticonnect\.ch$/.test(location.hostname);
  /* essai : toutes les photos à la suite, rien n'est compté ni gardé */
  const ESSAI = PROD ? Q.has("essai") : !Q.has("reel");
  const SITE = "https://nauticonnect.ch/port/";

  /* ---------- jour suisse ---------- */
  function jour() { if (!PROD && Q.get("jour")) return Q.get("jour"); const p = {}; new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date()).forEach(x => p[x.type] = x.value); return p.year + "-" + p.month + "-" + p.day; }
  const num = j => Math.round((Date.parse(j + "T00:00:00Z") - Date.parse(PJ.debut + "T00:00:00Z")) / 864e5) + 1;

  /* ---------- mémoire du téléphone ---------- */
  const CLE = "nc-port"; let mem = {};
  try { mem = JSON.parse(localStorage.getItem(CLE) || "{}") || {}; } catch (e) {}
  mem.p = mem.p || {}; mem.c = mem.c || {};
  function garde() { if (ESSAI) return; const k = Object.keys(mem.p).map(Number).sort((a, b) => b - a); k.slice(60).forEach(n => delete mem.p[n]); try { localStorage.setItem(CLE, JSON.stringify(mem)); } catch (e) {} }

  /* ---------- compteurs anonymes : une fois par téléphone, par jour et par photo ---------- */
  function compte(quoi, photo) {
    if (ESSAI) return; const j = jour(), c = j + quoi + photo; if (mem.c[c]) return;
    Object.keys(mem.c).forEach(k => { if (k.slice(0, 10) !== j) delete mem.c[k]; }); mem.c[c] = 1; garde();
    const C = window.NC_CONFIG; if (!C) return;
    try { fetch(C.url + "/rest/v1/rpc/jeu_compter", { method: "POST", keepalive: true, headers: { "Content-Type": "application/json", apikey: C.key, Authorization: "Bearer " + C.key }, body: JSON.stringify({ p_quoi: quoi, p_photo: photo }) }).catch(() => {}); } catch (e) {}
  }
  /* un joueur arrivé sans compte et revenu avec : on le compte une seule fois */
  function membre() { try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (/^sb-.+-auth-token$/.test(k)) { const u = (JSON.parse(localStorage.getItem(k)) || {}).user; return !!u && !u.is_anonymous; } } } catch (e) {} return false; }

  /* ---------- géographie ---------- */
  function lisse(P) { let d = "M" + P[0][0].toFixed(1) + " " + P[0][1].toFixed(1); const n = P.length; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], e = P[(i + 2) % n]; d += "C" + [b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6, c[0], c[1]].map(v => v.toFixed(1)).join(" "); } return d + "Z"; }
  const port = i => PORTS.find(p => p[0] === i);
  const km = (a, b) => { const r = Math.PI / 180, x = Math.sin((b[2] - a[2]) * r / 2), y = Math.sin((b[3] - a[3]) * r / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a[2] * r) * Math.cos(b[2] * r) * y * y)); };
  const vers = (a, b) => ["le nord", "le nord-est", "l'est", "le sud-est", "le sud", "le sud-ouest", "l'ouest", "le nord-ouest"][Math.round((Math.atan2((b[3] - a[3]) * .69, b[2] - a[2]) * 180 / Math.PI + 360) % 360 / 45) % 8];
  const zone = p => p[3] > 6.75 ? "dans le Haut-Lac, côté Valais et Riviera" : p[3] < 6.3 ? "dans le Petit-Lac" : p[2] < 46.43 ? "sur la rive sud du Grand-Lac" : "sur la rive nord du Grand-Lac";

  /* ---------- partie ---------- */
  let k = 0, n = 1, T = [], ch = null, fini = false;
  const bon = i => J[k].p.includes(i), an = g => (g.v ? "vers " : "") + g.a;
  const pris = i => T.includes(i);
  function mk(t, a, s) { const e = document.createElementNS(NS, t); for (const q in a) e.setAttribute(q, a[q]); if (s) e.textContent = s; $("ca").appendChild(e); return e; }
  function carte(focus) {
    $("ca").textContent = ""; mk("path", { d: lisse(RIVE.map(p => [X(p[0]), Y(p[1])])), fill: "#0f6f93", stroke: "#7fb6d6", "stroke-width": 1.5 });
    PORTS.forEach(p => { const u = pris(p[0]), c = ch === p[0], b = mk("circle", { cx: X(p[3]), cy: Y(p[2]), r: c ? 8 : u ? 6 : 4.5, fill: c ? "#ffb066" : u ? "#d0632a" : "#fff", stroke: "#0a2740", "stroke-width": 1.5, tabindex: u ? -1 : 0, role: "button", "aria-label": p[1] + (u ? ", déjà essayé" : "") }); b.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choisir(p[0], true); } }; if (focus && c) b.focus(); });
    if (ch) { const p = port(ch), x = X(p[3]), y = Y(p[2]), bas = p[2] < 46.42 && p[3] > 6.3; mk("text", { x: Math.min(322, Math.max(58, x)), y: bas ? y + 24 : y - 14, "text-anchor": "middle" }, p[1]); }
    const L = $("li"); L.textContent = ""; L.add(new Option("Ou choisir dans la liste", "")); PORTS.forEach(p => { if (!pris(p[0])) L.add(new Option(p[1], p[0], false, ch === p[0])); });
    $("go").disabled = !ch; $("go").textContent = ch ? "C'est " + port(ch)[1] : "Touchez la carte";
  }
  function choisir(i, focus) { if (fini || pris(i)) return; ch = i; carte(focus); }
  $("li").onchange = e => { if (e.target.value) choisir(e.target.value); };
  $("ca").onclick = e => { const r = $("ca").getBoundingClientRect(), x = (e.clientX - r.left) * 380 / r.width, y = (e.clientY - r.top) * 236 / r.height; let m = null, d = 45; PORTS.forEach(p => { if (pris(p[0])) return; const q = Math.hypot(X(p[3]) - x, Y(p[2]) - y); if (q < d) { d = q; m = p[0]; } }); if (m) choisir(m); };
  function essais() { $("es").innerHTML = [0, 1, 2, 3, 4].map(i => `<i class="${T[i] ? (bon(T[i]) ? "ok" : "ko") : ""}"></i>`).join(""); }
  function indice() {
    const e = $("in"); e.textContent = ""; if (!T.length) { e.textContent = "Où a été prise cette photo ? Cinq essais."; return; }
    const g = J[k], b = port(g.p[0]), t = T.length, a = port(T[t - 1]), s = document.createElement("b"); s.textContent = `Raté : ${Math.max(1, Math.round(km(a, b)))} km, vers ${vers(a, b)}.`;
    e.append(s, document.createElement("br"), "Indice : " + (t === 1 ? "photo prise " + (g.v ? "vers " : "en ") + g.a + "." : t === 2 ? g.i : t === 3 ? "c'est " + zone(b) + "." : "le nom commence par « " + b[1].replace("Lausanne – ", "")[0] + " »."));
  }
  $("go").onclick = () => { if (!ch || fini) return; if (!T.length) compte("joue", k + 1); T.push(ch); ch = null; mem.p[n] = T; garde(); essais(); if (bon(T[T.length - 1]) || T.length === MAX) return finir(true); indice(); carte(); };

  /* ---------- fin et partage ---------- */
  const lien = () => SITE + (k + 1) + "/";
  function score() { const ok = T.some(bon), t = T.length; return `C'est quel port ? n° ${n}\n${ok ? `Trouvé en ${t} essai${t > 1 ? "s" : ""} sur 5` : "Pas trouvé, elle était dure"}\nEt toi, tu connais le Léman ?`; }
  function finir(neuf) {
    fini = true; const g = J[k], ok = T.some(bon), t = T.length;
    $("jeu").hidden = true; $("fin").hidden = false; $("ti").textContent = `${port(g.p[0])[1]}, ${an(g)}`;
    $("hi").textContent = (ok ? (t === 1 ? "Du premier coup, bravo. " : `Trouvé en ${t} essais. `) : "Pas trouvé cette fois. ") + g.h;
    if (neuf && !ESSAI) {
      mem.j = (mem.j || 0) + 1; if (ok) mem.o = (mem.o || 0) + 1;
      if (n === num(jour())) { mem.s = mem.d === n - 1 ? (mem.s || 0) + 1 : 1; mem.d = n; }
      garde(); compte("fini", k + 1); if (ok) compte("trouve", k + 1);
    }
    const S = []; if (mem.j) S.push(`${mem.o || 0} port${(mem.o || 0) > 1 ? "s" : ""} trouvé${(mem.o || 0) > 1 ? "s" : ""} sur ${mem.j}`); if (mem.s > 1 && mem.d === n) S.push(`${mem.s} jours de suite`);
    $("st").textContent = ESSAI ? "" : S.concat("nouvelle photo chaque nuit à minuit").join(", ").replace(/^./, c => c.toUpperCase()) + "."; $("st").hidden = ESSAI;
    $("sc").textContent = score(); $("wa").href = "https://wa.me/?text=" + encodeURIComponent(score() + "\n" + lien());
    $("at").textContent = "Et aujourd'hui, il ressemble à quoi\u00a0?"; $("ap").href = PROD ? "../?src=jeu#ports" : "https://nauticonnect.ch/?src=jeu#ports";
    const c = $("cr"); c.textContent = "Photo : " + (g.c ? g.c + ", " : "") + g.b + ". "; const a = document.createElement("a"); a.href = g.u; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Original sur Wikimedia Commons"; c.append(a, ", ");
    if (g.l) { const l = document.createElement("a"); l.href = "https://creativecommons.org/licenses/by-sa/4.0/deed.fr"; l.target = "_blank"; l.rel = "noopener license"; l.textContent = "CC BY-SA 4.0"; c.append(l, ", photo recadrée" + (g.l ? " et contrastée." : ".")); } else c.append("domaine public, photo recadrée.");
    $("im").alt = "Vieille photo : " + port(g.p[0])[1] + ", " + an(g);
    if (neuf) { $("ti").focus({ preventScroll: true }); $("es").scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); }
  }
  $("wa").onclick = () => compte("partage", k + 1);
  $("ap").onclick = () => compte("appli", k + 1);
  const natif = !ESSAI && !!navigator.share; $("cp").textContent = natif ? "Partager autrement" : "Copier mon score et le lien";
  $("cp").onclick = () => {
    const t = score() + "\n" + lien(); compte("partage", k + 1);
    if (natif) { navigator.share({ text: t }).catch(() => {}); return; }
    const f = s => { $("cp").textContent = s; setTimeout(() => $("cp").textContent = "Copier mon score et le lien", 2200); };
    try { navigator.clipboard.writeText(t).then(() => f("Copié"), () => f("Copie refusée, sélectionnez le texte")); } catch (e) { f("Copie refusée, sélectionnez le texte"); }
  };
  $("ph").onclick = () => { const z = $("ph").classList.toggle("z"); $("ph").setAttribute("aria-label", z ? "Réduire la photo" : "Agrandir la photo"); if (z) $("ph").scrollLeft = $("ph").clientWidth * .6; };

  function charge(num1) {
    n = num1; k = (n - 1) % J.length; ch = null; fini = false; T = ESSAI ? [] : (mem.p[n] || []).slice(0, MAX);
    $("ph").classList.remove("z"); $("im").src = "img/" + J[k].f + ".jpg"; $("im").alt = "Vieille photo d'un port du Léman"; $("no").textContent = ESSAI ? `Photo ${n} sur ${J.length}` : "n° " + n;
    $("jeu").hidden = false; $("fin").hidden = true; essais();
    if (T.length && (T.some(bon) || T.length === MAX)) finir(false); else { indice(); carte(); }
    compte("vu", k + 1);
  }

  /* ---------- départ ---------- */
  const auj = num(jour()), p = parseInt(Q.get("p"), 10);
  if (ESSAI) { const b = $("su"); b.hidden = false; b.textContent = "Photo suivante"; b.onclick = () => { charge(n % J.length + 1); scrollTo(0, 0); }; charge(p >= 1 && p <= J.length ? p : 1); return; }
  if (auj < 1) { $("tout").hidden = true; $("ami").hidden = false; $("ami").textContent = "Première photo le " + new Date(PJ.debut + "T12:00:00Z").toLocaleDateString("fr-CH", { day: "numeric", month: "long" }) + ". À bientôt !"; return; }
  if (membre()) { if (mem.x === 1) { mem.x = 2; compte("inscrit", (auj - 1) % J.length + 1); } else if (!mem.x) mem.x = 2; } else if (!mem.x) mem.x = 1;
  garde();
  let de = auj;
  if (p >= 1 && p <= J.length) { const m = p + Math.floor((auj - p) / J.length) * J.length; if (m >= 1) de = m; compte("arrive", p); }
  try { if (Q.has("p")) history.replaceState(null, "", location.pathname + (PROD ? "" : "?reel&jour=" + jour())); } catch (e) {}
  if (de !== auj) { const b = $("su"); b.hidden = false; b.textContent = "Jouer la photo du jour"; const f = () => { $("ami").hidden = true; b.hidden = true; charge(num(jour())); scrollTo(0, 0); }; b.onclick = f; $("ami").hidden = false; $("ami").textContent = "Un ami vous défie sur une photo d'un autre jour. Celle du jour vous attend juste après."; }
  charge(de);
  document.addEventListener("visibilitychange", () => { if (!document.hidden && num(jour()) !== auj && (fini || !T.length)) location.reload(); });
})();
