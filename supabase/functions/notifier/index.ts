// Nauticonnect – envoi des notifications push (messages, mentions, SOS, alertes vent, baromètre réglable, alertes sur mesure, amis, places à bord, astuces, signalements, espace loueur)
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
let SEC: { priv: string; pub: string; hook: string } | null = null;
async function secrets() {
  if (!SEC) { const { data, error } = await sb.rpc("push_secrets"); if (error) throw error; SEC = data; webpush.setVapidDetails("mailto:info@nauticonnect.ch", SEC!.pub, SEC!.priv); }
  return SEC!;
}
const ERR: string[] = [];
type Abo = { endpoint: string; p256dh: string; auth: string; lang?: string };
// traduction allemande des notifications (membres qui ont choisi Deutsch dans l'appli)
const DE: [string, string][] = [
  ["Votre bateau a été signalé", "Ihr Boot wurde gemeldet"], ["Bateau en difficulté", "Boot in Not"], ["Bateau à surveiller", "Boot im Auge behalten"],
  ["Quelqu'un peut aller voir ?", "Kann jemand nachsehen?"], ["il coule / plein d'eau", "es sinkt / voll Wasser"], ["à la dérive", "treibt ab"],
  ["mal amarré / amarre cassée", "schlecht festgemacht / Leine gerissen"], ["abîmé (bâche, choc…)", "beschädigt (Plane, Stoss…)"],
  ["SOS de votre locataire", "SOS Ihres Mieters"], ["Ouvrez l'Espace loueur pour voir sa dernière position.", "Öffnen Sie den Vermieter-Bereich, um seine letzte Position zu sehen."], [" a arrêté le partage de sa position.", " hat die Standortfreigabe beendet."], ["Partage arrêté · ", "Freigabe beendet · "], ["Le locataire", "Der Mieter"], ["Retard · ", "Verspätung · "], ["Retour prévu à ", "Geplante Rückkehr um "], ["Plus de position · ", "Keine Position mehr · "], ["Aucune position reçue depuis ", "Keine Position empfangen seit "], [". Le téléphone du locataire est peut-être éteint ou l'appli fermée.", ". Das Handy des Mieters ist vielleicht aus oder die App geschlossen."], ["Hors zone · ", "Ausserhalb der Zone · "], [" (zone autorisée : ", " (erlaubte Zone: "], ["Distance du port de retour : ", "Entfernung vom Rückkehrhafen: "], ["Ouvrez l'Espace loueur pour voir sa position.", "Öffnen Sie den Vermieter-Bereich, um seine Position zu sehen."],
  ["Batterie faible · ", "Akku schwach · "], [" : téléphone à ", ": Handy bei "], ["Appelez-le avant de perdre le contact.", "Rufen Sie ihn an, bevor der Kontakt abbricht."],
  [" de vous : bateau de location en difficulté", " von Ihnen: Mietboot in Not"], [" de vous : bateau en difficulté", " von Ihnen: Boot in Not"], ["Vous êtes parmi les plus proches, pouvez-vous aller voir ?", "Sie sind unter den Nächsten, können Sie nachsehen?"], [" (bateau de location)", " (Mietboot)"],
  ["Retard probable · ", "Verspätung wahrscheinlich · "], ["Au rythme actuel, retour vers ", "Beim jetzigen Tempo Rückkehr gegen "], [" min après l'heure prévue (", " Min. nach der vereinbarten Zeit ("], ["). Distance du port : ", "). Entfernung zum Hafen: "], [", soit ", ", also "],
  ["Vent fort prévu", "Starker Wind erwartet"], [" bateaux en mer", " Boote auf dem See"], [" bateau en mer", " Boot auf dem See"], ["Ouvrez l'Espace loueur pour rappeler la flotte.", "Öffnen Sie den Vermieter-Bereich, um die Flotte zurückzurufen."],
  ["En difficulté sur l'eau", "In Not auf dem Wasser"], ["Bateau en panne", "Boot in Panne"], ["Vent ou courant trop fort", "Zu viel Wind oder Strömung"], ["Matériel cassé (pagaie, aileron, mât…)", "Material kaputt (Paddel, Finne, Mast…)"], ["Pouvez-vous aider ?", "Können Sie helfen?"], ["besoin d'aide", "braucht Hilfe"],
  ["Panne moteur", "Motorpanne"], ["Batterie / électricité", "Batterie / Elektrik"], ["Panne de carburant", "Kein Treibstoff mehr"], ["Échouement", "Auf Grund gelaufen"], ["Hélice / safran", "Propeller / Ruder"],
  [" Aussi en cours : ", " Ebenfalls aktiv: "],
  ["Alerte vaudaire", "Vaudaire-Warnung"], ["Foehn sur le Haut-Lac", "Föhn auf dem Haut-Lac"], ["Attention aux amarres et au retour au port.", "Achten Sie auf die Festmacher und die Rückkehr in den Hafen."],
  ["Prévision Nauticonnect · ", "Prognose Nauticonnect · "], ["Coup de vent prévu sur le Léman", "Starkwind erwartet auf dem Léman"],
  ["Coup de vent sur le Léman", "Sturm auf dem Léman"], ["Petites embarcations : restez au port.", "Kleine Boote: bleiben Sie im Hafen."], ["Rafales jusqu'à", "Böen bis"],
  ["Chute brutale de la pression", "Starker Druckabfall"], ["Pression en baisse rapide", "Luftdruck fällt schnell"], ["Le temps se dégrade : surveillez le vent.", "Das Wetter verschlechtert sich: behalten Sie den Wind im Auge."], ["Le baromètre perd ", "Das Barometer fällt um "], [" hPa en 3 heures", " hPa in 3 Stunden"], ["Coup de vent ou orage possible : préparez le retour au port.", "Sturmwind oder Gewitter möglich: bereiten Sie die Rückkehr in den Hafen vor."],
  ["Le saviez-vous ?", "Wussten Sie schon?"],
  ["En panne sur le lac ? Le bouton SOS prévient tout de suite les bateaux proches.", "Panne auf dem See? Die SOS-Taste warnt sofort die Boote in der Nähe."],
  ["Créez votre alerte vent sur mesure : votre port, la force et la direction qui vous intéressent.", "Erstellen Sie Ihre Windwarnung nach Mass: Ihr Hafen und die Windstärke, die Sie interessiert."],
  ["Lancez « Mes sorties » en quittant le port : trajet, distance et vitesse sont enregistrés.", "Starten Sie « Meine Ausfahrten » beim Ablegen: Strecke, Distanz und Geschwindigkeit werden aufgezeichnet."],
  ["Feux de tempête, vaudaire, priorités : de courtes vidéos expliquent tout dans Météo › Vidéos explicatives.", "Sturmwarnlichter, Vaudaire, Vortritt: Kurze Videos erklären alles unter Wetter › Erklärvideos."],
  ["Le baromètre de Météo vous prévient quand la pression chute d'un coup : souvent un coup de vent ou un orage qui arrive. Réglez l'alerte dans Profil › Notifications.", "Das Barometer unter Wetter warnt Sie, wenn der Luftdruck plötzlich fällt: oft kommt dann Sturmwind oder ein Gewitter. Stellen Sie die Warnung unter Profil › Benachrichtigungen ein."],
  ["Vous avez fait le plein ? Indiquez le prix dans Ports, ça aide tous les plaisanciers.", "Getankt? Geben Sie den Preis unter Häfen an, das hilft allen Bootsfahrern."],
  ["La boussole vous donne le cap et la direction du port le plus proche.", "Der Kompass zeigt Ihnen den Kurs und die Richtung zum nächsten Hafen."],
  ["14 webcams pour regarder le lac avant de partir.", "14 Webcams, um den See vor der Abfahrt anzusehen."],
  ["Envie d'une escale ? Les restos avec ponton sont dans Escales.", "Lust auf einen Halt? Die Restaurants mit Steg finden Sie unter Einkehr."],
  ["Touchez « Rencontrer des amis » sur l'accueil : les autres voient que vous êtes sur l'eau.", "Tippen Sie auf der Startseite auf « Freunde treffen »: Die anderen sehen, dass Sie auf dem Wasser sind."],
  ["Partagez votre position avec vos amis le temps d'une sortie, puis elle s'arrête toute seule.", "Teilen Sie Ihre Position während einer Ausfahrt mit Ihren Freunden, danach stoppt sie von selbst."],
  ["Ajoutez vos ports dans Météo pour voir les prévisions de vent des prochains jours.", "Fügen Sie Ihre Häfen unter Wetter hinzu, um die Windprognosen der nächsten Tage zu sehen."],
  ["Révisez les 12 nœuds marins essentiels, expliqués pas à pas.", "Üben Sie die 12 wichtigsten Seemannsknoten, Schritt für Schritt erklärt."],
  ["Une question sur une fonction ? Tout est expliqué dans le mode d'emploi de l'appli.", "Eine Frage zu einer Funktion? Alles ist in der Anleitung der App erklärt."],
  ["Vous voyez un bateau qui coule, abîmé ou mal amarré ? Signalez-le depuis le bouton SOS, le propriétaire est prévenu.", "Sie sehen ein Boot, das sinkt, beschädigt oder schlecht vertäut ist? Melden Sie es über den SOS-Knopf, der Eigentümer wird benachrichtigt."],
  ["Grue ou rampe de mise à l'eau ? Filtrez « Mise à l'eau » dans Ports pour trouver où sortir ou mettre votre bateau.", "Kran oder Slipanlage? Filtern Sie in Häfen nach « Einwassern », um zu sehen, wo Sie Ihr Boot ein- oder auswassern können."],
  ["Envoyez une photo dans vos messages privés : seuls vous et votre contact peuvent la voir.", "Senden Sie ein Foto in Ihren privaten Nachrichten: Nur Sie und Ihr Kontakt können es sehen."],
  ["Touchez « Boussole » sur un port ou une escale : l'appli vous guide jusqu'à lui, même sans réseau mobile.", "Tippen Sie bei einem Hafen oder einem Restaurant auf « Kompass »: Die App führt Sie dorthin, auch ohne Mobilfunknetz."],
  [" sur Le Ponton", " auf dem Ponton"], [" vous a cité dans le salon", " hat Sie im Salon erwähnt"], [" est sur l'eau", " ist auf dem Wasser"],
  [" a hissé le pavillon. ", " hat die Flagge gehisst. "], ["Pavillon hissé. ", "Flagge gehisst. "], ["On se rejoint ?", "Treffen wir uns?"],
  ["Demande d'ami", "Freundschaftsanfrage"], [" veut vous ajouter en ami sur Nauticonnect.", " möchte Sie auf Nauticonnect als Freund hinzufügen."],
  [" a accepté votre demande", " hat Ihre Anfrage angenommen"], ["Vous êtes maintenant amis. Vous saurez quand il ou elle sera sur l'eau.", "Sie sind jetzt Freunde. Sie sehen, wann er oder sie auf dem Wasser ist."],
  ["Les notifications fonctionnent. Bon vent !", "Die Benachrichtigungen funktionieren. Gute Fahrt!"],
  ["Un plaisancier", "Ein Bootsfahrer"], ["Un ami", "Ein Freund"], [" nœuds du ", " Knoten aus "],
  ["Le vent aujourd'hui", "Der Wind heute"], ["Vent sur ", "Wind in "], ["Votre seuil :", "Ihre Schwelle:"], ["en ce moment", "im Moment"], ["rafales", "Böen"], ["nœuds", "Knoten"], [" nd ", " kn "],
];
const DIR_DE: Record<string, string> = { SO: "SW", O: "W", NO: "NW" };
function deTxt(t: unknown) {
  let s = String(t || "");
  for (const [a, b] of DE) s = s.split(a).join(b);
  return s.replace(/^À /, "In ").replace(/ vers (\d+)h00/g, " gegen $1 Uhr").replace(/ vers /g, " bei ").replace(/\b(SO|NO|O)\b/g, (m) => DIR_DE[m] || m);
}
async function send(abos: Abo[], msg: Record<string, unknown>) {
  let ok = 0; ERR.length = 0;
  const de = { ...msg, title: deTxt(msg.title), body: msg.trb === false ? msg.body : deTxt(msg.body) };
  await Promise.all(abos.map(async (a) => {
    try { await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(a.lang === "de" ? de : msg), { TTL: 3600, urgency: "high" }); ok++; }
    catch (e) { const s = (e as { statusCode?: number }).statusCode; if (s === 404 || s === 410) await sb.from("push_abos").delete().eq("endpoint", a.endpoint); else { ERR.push(s + " " + String(e).slice(0, 160)); console.log("push err", s, String(e).slice(0, 200)); } }
  }));
  return ok;
}
// heure suisse en chiffre (0-23). Attention : en français, Intl renvoie « 8 h », ce qui donnait NaN (bulletin du matin jamais envoyé)
const hZ = (d: Date) => +new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", hour: "2-digit", hourCycle: "h23" }).format(d);
const DIRS = ["N", "NE", "E", "SE", "S", "SO", "O", "NO"];
const inDir = (d: number, a: number, b: number) => d >= a && d <= b;
// déc. 2026 : alertes météo gardées 24 h pour être affichées dans l'appli (bandeau de l'accueil, point sur Météo, liste dans Météo)
async function garder(k: string, titre: string, corps: string, uid: string | null = null) {
  try { await sb.from("alertes_meteo").insert({ k, titre, corps, uid }); await sb.from("alertes_meteo").delete().lt("t", new Date(Date.now() - 2 * 864e5).toISOString()); } catch (_e) { /* l'envoi passe avant l'affichage */ }
}
// alertes générales encore en cours (8 h), pour les rappeler dans la notification qui remplace les précédentes
async function aussi(sauf: string) {
  try {
    const { data } = await sb.from("alertes_meteo").select("k,titre,t").is("uid", null).gte("t", new Date(Date.now() - 8 * 36e5).toISOString()).order("t", { ascending: false });
    const vu: Record<string, boolean> = { [sauf]: true }, L: string[] = [];
    for (const a of data || []) { if (vu[a.k]) continue; vu[a.k] = true; L.push(String(a.titre).replace(/ vers \d+h00$/, "")); }
    return L.length ? " Aussi en cours : " + L.join(", ") + "." : "";
  } catch (_e) { return ""; }
}
// déc. 2026 : pas d'alerte météo la nuit (22h-6h), sauf la vaudaire ; l'alerte part à 6h si elle est toujours valable
const NUIT = () => { const h = hZ(new Date()); return h >= 22 || h < 6; };
async function recent(k: string, h: number) {
  const { data } = await sb.from("notif_etat").select("t").eq("k", k).maybeSingle();
  return data && Date.now() - new Date(data.t).getTime() < h * 36e5;
}
// abonnements du loueur et de son équipe (employés)
async function aboLoueur(lu: string) {
  const { data: eq } = await sb.from("loueur_equipe").select("membre").eq("loueur", lu);
  const ids = [lu].concat((eq || []).map((x: { membre: string }) => x.membre));
  const { data } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").in("uid", ids);
  return (data || []) as Abo[];
}
// plaisanciers sur l'eau près d'une position (pavillon hissé depuis moins de 2 h), du plus proche au plus loin
async function proches(la: number | null, lo: number | null, sauf: string[], rayon = 5) {
  if (la == null || lo == null) return [] as { uid: string; km: number }[];
  const { data } = await sb.from("ouverts").select("id,lat,lon,maj").gte("maj", new Date(Date.now() - 2 * 36e5).toISOString());
  const km = (a: number, b: number, c: number, d: number) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); };
  return (data || []).filter((o: { id: string; lat: number | null }) => o.lat != null && !sauf.includes(o.id))
    .map((o: { id: string; lat: number; lon: number }) => ({ uid: o.id, km: km(la, lo, o.lat, o.lon) })).filter((o) => o.km <= rayon).sort((a, b) => a.km - b.km);
}
async function pseudo(id: string) {
  const { data: p } = await sb.from("profils").select("pseudo,bateau").eq("id", id).maybeSingle();
  return p as { pseudo?: string; bateau?: string } | null;
}
// baromètre : chute de la pression au milieu du lac (en cours ou dans les 6 prochaines heures)
// chaque téléphone choisit son seuil : 5 hPa en 3 h (chute brutale, par défaut) ou 3 hPa (plus tôt)
let PERR = "";
async function pression(seuil: number) {
  try {
    const pj = await (await fetch("https://api.open-meteo.com/v1/forecast?latitude=46.445&longitude=6.6&hourly=pressure_msl&past_hours=3&forecast_hours=7&timeformat=unixtime")).json();
    const T: number[] = (pj.hourly && pj.hourly.time) || [], Pr: (number | null)[] = (pj.hourly && pj.hourly.pressure_msl) || [];
    if (!Pr.length) PERR = String(pj.reason || pj.error || "pas de données").slice(0, 160);
    let pJ = -1, pD = 0;
    for (let k = 3; k < Pr.length; k++) {
      const a = Pr[k - 3], b = Pr[k]; if (a == null || b == null) continue;
      const dr = a - b; if (dr >= seuil) { if (pJ < 0) pJ = k; pD = Math.max(pD, dr); } else if (pJ >= 0) break;
    }
    if (pJ < 0) return null;
    const t0 = T[pJ - 3] * 1000;
    const when = t0 <= Date.now() ? "" : " vers " + hZ(new Date(t0)) + "h00";
    const brut = pD >= 5;
    return { title: (brut ? "Chute brutale de la pression" : "Pression en baisse rapide") + when, body: "Prévision Nauticonnect · Le baromètre perd " + String(Math.round(pD * 10) / 10).replace(".", ",") + " hPa en 3 heures. " + (brut ? "Coup de vent ou orage possible : préparez le retour au port." : "Le temps se dégrade : surveillez le vent.") };
  } catch (_e) { return null; } // baromètre indisponible : on réessaiera au prochain passage
}
async function baro() {
  let sent = 0; const res: number[] = [];
  if (NUIT()) return { seuils: res, sent, nuit: true };
  let garde = false;
  for (const seuil of [5, 3]) {
    const k = "pression-" + seuil;
    if (await recent(k, 8)) continue;
    const m = await pression(seuil); if (!m) continue;
    res.push(seuil);
    const { data } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").eq("baro", true).eq("baro_seuil", seuil);
    const plus = await aussi("pression");
    sent += await send(data || [], { title: m.title, body: m.body + plus, url: "#meteo", tag: "meteo" });
    if (!garde) { garde = true; await garder("pression", m.title, m.body); }
    await sb.from("notif_etat").upsert({ k, t: new Date().toISOString() });
  }
  return { seuils: res, sent, raison: PERR || undefined };
}
async function vent() {
  const P = [["Le Bouveret", 46.388, 6.858], ["Villeneuve", 46.398, 6.918], ["Montreux", 46.438, 6.895], ["Saint-Gingolph", 46.398, 6.785], ["Vevey", 46.455, 6.842],
    ["Genève", 46.212, 6.165], ["Nyon", 46.38, 6.245], ["Morges", 46.5, 6.5], ["Lausanne", 46.502, 6.63], ["Grand-Lac", 46.445, 6.6], ["Thonon", 46.382, 6.478], ["Évian", 46.405, 6.59]];
  const u = "https://api.open-meteo.com/v1/forecast?latitude=" + P.map((p) => p[1]).join(",") + "&longitude=" + P.map((p) => p[2]).join(",") +
    "&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m&forecast_hours=6&wind_speed_unit=kn&timezone=Europe%2FZurich";
  // baromètre d'abord : il ne dépend pas de la réponse vent ci-dessous
  let br: unknown = null; try { br = await baro(); } catch (e) { br = { err: String(e).slice(0, 120) }; }
  const rp = await fetch(u); let j = await rp.json(); if (!Array.isArray(j)) j = [j];
  // réponse incomplète du service météo (limite, panne) : on réessaiera au prochain passage ; la raison est gardée pour le diagnostic
  if (j.length < P.length || j.some((x: { hourly?: unknown }) => !x || !x.hourly)) return { alertes: [], sent: 0, skip: "meteo indisponible", http: rp.status, raison: String((j[0] && (j[0].reason || j[0].error)) || "").slice(0, 160), baro: br };
  const out: { k: string; title: string; body: string }[] = [];
  // vaudaire : Haut-Lac (5 premiers points), sud-est, rafales >= 20 nd dans les 6 h
  let vH = -1, vG = 0;
  const vW: string[] = [];
  for (let h = 0; h < 6; h++) for (let i = 0; i < 5; i++) {
    const H = j[i].hourly, d = H.wind_direction_10m[h], g = H.wind_gusts_10m[h], s = H.wind_speed_10m[h];
    if (inDir(d, 100, 210) && (g >= 20 || s >= 14)) { if (vH < 0) vH = h; vG = Math.max(vG, g); if (!vW.includes(P[i][0] as string)) vW.push(P[i][0] as string); }
  }
  if (vH >= 0) {
    const t = new Date(j[0].hourly.time[vH]).getHours();
    out.push({ k: "vaudaire", title: "Alerte vaudaire" + (vH === 0 ? "" : " vers " + t + "h00"), body: "Prévision Nauticonnect · Foehn sur le Haut-Lac (" + vW.slice(0, 3).join(", ") + "), rafales jusqu'à " + Math.round(vG) + " nœuds. Attention aux amarres et au retour au port." });
  }
  // coup de vent ailleurs : rafales >= 28 nd
  let cG = 0, cW = "", cH = -1, cD = 0;
  for (let h = 0; h < 6; h++) for (let i = 5; i < P.length; i++) { const H = j[i].hourly; if (H.wind_gusts_10m[h] >= 28 && H.wind_gusts_10m[h] > cG) { cG = H.wind_gusts_10m[h]; cW = P[i][0] as string; cH = h; cD = H.wind_direction_10m[h]; } }
  if (cH >= 0) out.push({ k: "coupdevent", title: "Coup de vent prévu sur le Léman", body: "Prévision Nauticonnect · Rafales jusqu'à " + Math.round(cG) + " nœuds du " + DIRS[Math.round(cD / 45) % 8] + " vers " + cW + (cH ? " vers " + new Date(j[0].hourly.time[cH]).getHours() + "h00" : "") + ". Petites embarcations : restez au port." });
  let sent = 0;
  for (const a of out) {
    if (a.k !== "vaudaire" && NUIT()) continue;
    if (await recent(a.k, 8)) continue;
    const { data } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").eq("vent", true);
    const plus = await aussi(a.k);
    sent += await send(data || [], { title: a.title, body: a.body + plus, url: "#meteo", tag: "meteo" });
    await garder(a.k, a.title, a.body);
    await sb.from("notif_etat").upsert({ k: a.k, t: new Date().toISOString() });
  }
  return { alertes: out.map((a) => a.k), sent, baro: br };
}

// alertes vent sur mesure (seuil et ports choisis par chaque membre) + bulletin du matin
async function ventPerso() {
  const { data: R } = await sb.from("alertes_vent").select("*").or("actif.eq.true,matin.eq.true"); // le bulletin du matin marche aussi sans les alertes (1er janv. 2027)
  if (!R || !R.length) return { n: 0 };
  const key = (p: { la: number; lo: number }) => (+p.la).toFixed(3) + "," + (+p.lo).toFixed(3);
  const U: Record<string, { la: number; lo: number }> = {};
  R.forEach((r: { ports: { la: number; lo: number }[] }) => (r.ports || []).forEach((p) => { if (typeof p.la === "number" && typeof p.lo === "number") U[key(p)] = { la: p.la, lo: p.lo }; }));
  const ks = Object.keys(U).slice(0, 80); if (!ks.length) return { n: 0 };
  const u = "https://api.open-meteo.com/v1/forecast?latitude=" + ks.map((k) => U[k].la).join(",") + "&longitude=" + ks.map((k) => U[k].lo).join(",") +
    "&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m&forecast_hours=14&wind_speed_unit=kn&timezone=Europe%2FZurich";
  let j = await (await fetch(u)).json(); if (!Array.isArray(j)) j = [j];
  if (j.length < ks.length || j.some((x: { hourly?: unknown }) => !x || !x.hourly)) return { skip: "meteo indisponible" };
  const W: Record<string, { time: string[]; wind_speed_10m: number[]; wind_gusts_10m: number[]; wind_direction_10m: number[] }> = {};
  ks.forEach((k, i) => { W[k] = j[i].hourly; });
  const hz = hZ(new Date());
  let sent = 0;
  for (const r of R) {
    const { data: abos } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").eq("uid", r.uid);
    if (!abos || !abos.length) continue;
    // 1) seuil dépassé dans les 6 prochaines heures
    for (const p of (r.actif ? r.ports || [] : [])) {
      const H = W[key(p)]; if (!H) continue;
      let hit = -1, mx = 0, gx = 0, dx = 0;
      for (let h = 0; h < 6 && h < H.wind_speed_10m.length; h++) if (H.wind_speed_10m[h] >= r.seuil) { if (hit < 0) hit = h; if (H.wind_speed_10m[h] > mx) { mx = H.wind_speed_10m[h]; dx = H.wind_direction_10m[h]; } gx = Math.max(gx, H.wind_gusts_10m[h]); }
      if (hit < 0 || NUIT()) continue;
      const k = "vp-" + r.uid + "-" + key(p);
      if (await recent(k, 6)) continue;
      const when = hit === 0 ? "en ce moment" : "vers " + new Date(H.time[hit]).getHours() + "h00";
      const vt = "Vent sur " + p.n, vb = Math.round(mx) + " nœuds du " + DIRS[Math.round(dx / 45) % 8] + " " + when + ", rafales " + Math.round(gx) + ". Votre seuil : " + r.seuil + " nœuds.";
      sent += await send(abos, { title: vt, body: vb + (await aussi("vp")), url: "#meteo", tag: "meteo" });
      await garder("vp-" + key(p), vt, vb, r.uid);
      await sb.from("notif_etat").upsert({ k, t: new Date().toISOString() });
    }
    // 2) bulletin du matin à l'heure choisie
    if (r.matin && hz === r.heure) {
      const k = "vm-" + r.uid;
      if (await recent(k, 20)) continue;
      const lines: string[] = [];
      for (const p of (r.ports || [])) {
        const H = W[key(p)]; if (!H) continue;
        let mn = 99, mx = 0, gx = 0, dx = 0;
        for (let h = 0; h < H.time.length; h++) { const hh = new Date(H.time[h]).getHours(); if (hh < 8 || hh > 20) continue; mn = Math.min(mn, H.wind_speed_10m[h]); if (H.wind_speed_10m[h] > mx) { mx = H.wind_speed_10m[h]; dx = H.wind_direction_10m[h]; } gx = Math.max(gx, H.wind_gusts_10m[h]); }
        if (mx > 0) lines.push(p.n + " : " + Math.round(mn) + "–" + Math.round(mx) + " nd " + DIRS[Math.round(dx / 45) % 8] + ", rafales " + Math.round(gx));
      }
      if (!lines.length) continue;
      sent += await send(abos, { title: "Le vent aujourd'hui", body: lines.join(" · "), url: "#meteo", tag: "vm" });
      await sb.from("notif_etat").upsert({ k, t: new Date().toISOString() });
    }
  }
  return { n: R.length, sent };
}
const TIPS: { b: string; u: string }[] = [
  { b: "En panne sur le lac ? Le bouton SOS prévient tout de suite les bateaux proches.", u: "#panne" },
  { b: "Créez votre alerte vent sur mesure : votre port, la force et la direction qui vous intéressent.", u: "#profil" },
  { b: "Lancez « Mes sorties » en quittant le port : trajet, distance et vitesse sont enregistrés.", u: "#carnet" },
  { b: "Vous avez fait le plein ? Indiquez le prix dans Ports, ça aide tous les plaisanciers.", u: "#ports" },
  { b: "La boussole vous donne le cap et la direction du port le plus proche.", u: "#boussole" },
  { b: "14 webcams pour regarder le lac avant de partir.", u: "#webcams" },
  { b: "Envie d'une escale ? Les restos avec ponton sont dans Escales.", u: "#restos" },
  { b: "Touchez « Rencontrer des amis » sur l'accueil : les autres voient que vous êtes sur l'eau.", u: "#ponton" },
  { b: "Partagez votre position avec vos amis le temps d'une sortie, puis elle s'arrête toute seule.", u: "#ponton" },
  { b: "Ajoutez vos ports dans Météo pour voir les prévisions de vent des prochains jours.", u: "#meteo" },
  { b: "Révisez les 12 nœuds marins essentiels, expliqués pas à pas.", u: "#noeuds" },
  { b: "Une question sur une fonction ? Tout est expliqué dans le mode d'emploi de l'appli.", u: "#aide" },
  { b: "Vous voyez un bateau qui coule, abîmé ou mal amarré ? Signalez-le depuis le bouton SOS, le propriétaire est prévenu.", u: "#panne" },
  { b: "Grue ou rampe de mise à l'eau ? Filtrez « Mise à l'eau » dans Ports pour trouver où sortir ou mettre votre bateau.", u: "#ports" },
  { b: "Envoyez une photo dans vos messages privés : seuls vous et votre contact peuvent la voir.", u: "#ponton" },
  { b: "Touchez « Boussole » sur un port ou une escale : l'appli vous guide jusqu'à lui, même sans réseau mobile.", u: "#ports" },
  { b: "Feux de tempête, vaudaire, priorités : de courtes vidéos expliquent tout dans Météo › Vidéos explicatives.", u: "#meteo" },
  { b: "Le baromètre de Météo vous prévient quand la pression chute d'un coup : souvent un coup de vent ou un orage qui arrive. Réglez l'alerte dans Profil › Notifications.", u: "#meteo" },
];
async function astuce() {
  if (await recent("astuce", 100)) return { skip: "recent" };
  await sb.from("notif_etat").upsert({ k: "astuce", t: new Date().toISOString() });
  const t = TIPS[Math.floor(Date.now() / 6048e5) % TIPS.length];
  const { data } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").eq("astuce", true);
  return { sent: await send(data || [], { title: "Le saviez-vous ?", body: t.b, url: t.u, tag: "astuce" }) };
}
// espace loueur : retard, silence, partage arrêté, batterie faible, nettoyage des positions (toutes les 10 min)
const hhmm = (d: string) => new Date(d).toLocaleTimeString("fr-CH", { timeZone: "Europe/Zurich", hour: "2-digit", minute: "2-digit" });
async function suivi() {
  const now = Date.now();
  await sb.from("suivi_loc").update({ statut: "terminee" }).in("statut", ["en_cours", "attente", "stoppee"]).lt("fin", new Date(now - 3 * 36e5).toISOString());
  const { data: old } = await sb.from("suivi_loc").select("id").lt("fin", new Date(now - 48 * 36e5).toISOString());
  if (old && old.length) await sb.from("suivi_pos").delete().in("loc", old.map((x: { id: string }) => x.id));
  const { data: L } = await sb.from("suivi_loc").select("*").in("statut", ["en_cours", "stoppee"]);
  let sent = 0;
  for (const l of L || []) {
    const al = l.alerte || {}; const msgs: { k: string; title: string; body: string }[] = [];
    if (l.statut === "stoppee" && !al.stop) msgs.push({ k: "stop", title: "Partage arrêté · " + l.bateau, body: (l.locataire_nom || "Le locataire") + " a arrêté le partage de sa position." });
    if (l.statut === "en_cours") {
      const { data: p } = await sb.from("suivi_pos").select("t,bat,la,lo").eq("loc", l.id).order("t", { ascending: false }).limit(80);
      const last = p && p[0] ? new Date(p[0].t).getTime() : new Date(l.accepte || l.debut).getTime();
      if (now > new Date(l.fin).getTime() + 15 * 6e4 && !al.retard) msgs.push({ k: "retard", title: "Retard · " + l.bateau, body: "Retour prévu à " + hhmm(l.fin) + ". Ouvrez l'Espace loueur pour voir sa dernière position." });
      if (now - last > 30 * 6e4 && now > new Date(l.debut).getTime() && !al.silence) msgs.push({ k: "silence", title: "Plus de position · " + l.bateau, body: "Aucune position reçue depuis " + hhmm(new Date(last).toISOString()) + ". Le téléphone du locataire est peut-être éteint ou l'appli fermée." });
      // batterie du téléphone du locataire à 15 % ou moins
      const bat = p && p[0] && p[0].bat != null ? +p[0].bat : null;
      // retour prédit : au rythme actuel, le bateau arrivera-t-il à l'heure ? (prévenu une fois, dans la dernière heure)
      const fin = new Date(l.fin).getTime();
      if (p && p.length > 2 && l.port_la != null && now - last < 15 * 6e4 && fin - now < 60 * 6e4 && now < fin && !al.eta) {
        const km = (a: number, b: number, c: number, d: number) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2), y = Math.sin((d - b) * r / 2); return 12742 * Math.asin(Math.sqrt(x * x + Math.cos(a * r) * Math.cos(c * r) * y * y)); };
        const P = p.slice().reverse(); let sum = 0, tm = 0;
        for (let i = 1; i < P.length; i++) { const k = km(P[i - 1].la, P[i - 1].lo, P[i].la, P[i].lo), dt = (new Date(P[i].t).getTime() - new Date(P[i - 1].t).getTime()) / 36e5; if (dt > 0 && dt < 0.5) { const v = k / dt; if (v > 2 && v < 80) { sum += k; tm += dt; } } }
        const d = km(P[P.length - 1].la, P[P.length - 1].lo, l.port_la, l.port_lo), v = Math.max(4, tm > 0.05 ? sum / tm : 10), at = now + d / v * 36e5, late = Math.round((at - fin) / 6e4);
        if (d > 0.5 && late > 10) msgs.push({ k: "eta", title: "Retard probable · " + l.bateau, body: "Au rythme actuel, retour vers " + hhmm(new Date(at).toISOString()) + ", soit " + late + " min après l'heure prévue (" + hhmm(l.fin) + "). Distance du port : " + d.toFixed(1).replace(".", ",") + " km." });
      }
      if (bat != null && bat <= 15 && now - last < 30 * 6e4 && !al.batt) msgs.push({ k: "batt", title: "Batterie faible · " + l.bateau, body: (l.locataire_nom || "Le locataire") + " : téléphone à " + bat + " %. Appelez-le avant de perdre le contact." });
    }
    if (!msgs.length) continue;
    const abos = await aboLoueur(l.loueur);
    for (const m of msgs) { sent += await send(abos || [], { title: m.title, body: m.body, url: "#loueur", tag: "suivi-" + l.id + "-" + m.k }); al[m.k] = new Date().toISOString(); }
    await sb.from("suivi_loc").update({ alerte: al }).eq("id", l.id);
  }
  let fl: unknown = null;
  try { fl = await flotte((L || []).filter((l: { statut: string }) => l.statut === "en_cours")); } catch (e) { fl = { err: String(e).slice(0, 120) }; }
  return { n: (L || []).length, sent, flotte: fl };
}
// alerte météo de la flotte : vent fort prévu dans les 3 h sur le port de retour d'un bateau en mer (au plus une fois toutes les 3 h par loueur)
async function flotte(L: { loueur: string; port_nom: string; port_la: number | null; port_lo: number | null }[]) {
  const withPort = L.filter((l) => l.port_la != null && l.port_lo != null);
  if (!withPort.length) return { n: 0 };
  const key = (l: { port_la: number | null; port_lo: number | null }) => (+l.port_la!).toFixed(3) + "," + (+l.port_lo!).toFixed(3);
  const U: Record<string, { la: number; lo: number }> = {};
  withPort.forEach((l) => { U[key(l)] = { la: +l.port_la!, lo: +l.port_lo! }; });
  const ks = Object.keys(U).slice(0, 50);
  const u = "https://api.open-meteo.com/v1/forecast?latitude=" + ks.map((k) => U[k].la).join(",") + "&longitude=" + ks.map((k) => U[k].lo).join(",") +
    "&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m&forecast_hours=4&wind_speed_unit=kn&timezone=Europe%2FZurich";
  let j = await (await fetch(u)).json(); if (!Array.isArray(j)) j = [j];
  if (j.length < ks.length || j.some((x: { hourly?: unknown }) => !x || !x.hourly)) return { skip: "meteo indisponible" };
  const W: Record<string, { time: string[]; wind_speed_10m: number[]; wind_gusts_10m: number[]; wind_direction_10m: number[] }> = {};
  ks.forEach((k, i) => { W[k] = j[i].hourly; });
  const by: Record<string, typeof withPort> = {};
  withPort.forEach((l) => { (by[l.loueur] = by[l.loueur] || []).push(l); });
  let sent = 0;
  for (const lu of Object.keys(by)) {
    const B = by[lu]; let hit = -1, gx = 0, dx = 0, where = "";
    for (const l of B) {
      const H = W[key(l)]; if (!H) continue;
      for (let h = 0; h < 4 && h < H.wind_gusts_10m.length; h++) if (H.wind_gusts_10m[h] >= 20 || H.wind_speed_10m[h] >= 14) {
        if (hit < 0 || h < hit) hit = h; if (H.wind_gusts_10m[h] > gx) { gx = H.wind_gusts_10m[h]; dx = H.wind_direction_10m[h]; where = l.port_nom; }
      }
    }
    if (hit < 0) continue;
    const k = "flotte-" + lu;
    if (await recent(k, 3)) continue;
    const H0 = W[key(B[0])], when = hit === 0 ? "" : " vers " + new Date(H0.time[hit]).getHours() + "h00";
    const abos = await aboLoueur(lu);
    sent += await send(abos, { title: "Vent fort prévu" + when + " · " + B.length + (B.length > 1 ? " bateaux en mer" : " bateau en mer"), body: "Rafales jusqu'à " + Math.round(gx) + " nœuds du " + DIRS[Math.round(dx / 45) % 8] + (where ? " vers " + where : "") + ". Ouvrez l'Espace loueur pour rappeler la flotte.", url: "#loueur", tag: "flotte-" + lu });
    await sb.from("notif_etat").upsert({ k, t: new Date().toISOString() });
  }
  return { n: Object.keys(by).length, sent };
}
const jourFr = (d: string) => new Date(d + "T12:00:00").toLocaleDateString("fr-CH", { weekday: "long", day: "numeric", month: "long" });
Deno.serve(async (req) => {
  try {
    const s = await secrets();
    if (req.headers.get("x-nc-key") !== s.hook) return new Response("non", { status: 401 });
    const b = await req.json();
    if (b.type === "message") {
      const { data: m } = await sb.from("messages").select("*").eq("id", b.id).single();
      if (!m) return Response.json({ skip: 1 });
      const { data: p } = await sb.from("profils").select("pseudo").eq("id", m.de).maybeSingle();
      const { data: abos } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").eq("uid", m.a).eq("msg", true);
      return Response.json({ sent: await send(abos || [], { title: ((p && p.pseudo) || "Un plaisancier") + " sur Le Ponton", body: m.txt || "📷 Photo", trb: false, url: "#ponton", tag: "msg-" + m.de }) });
    }
    if (b.type === "mention") {
      const { data: m } = await sb.from("salon").select("*").eq("id", b.id).single();
      if (!m || !m.cites || !m.cites.length) return Response.json({ skip: 1 });
      const ids = (m.cites as string[]).filter((x) => x !== m.de);
      if (!ids.length) return Response.json({ skip: 1 });
      const { data: p } = await sb.from("profils").select("pseudo").eq("id", m.de).maybeSingle();
      const { data: abos } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").in("uid", ids).eq("msg", true);
      return Response.json({ sent: await send(abos || [], { title: ((p && p.pseudo) || "Un plaisancier") + " vous a cité dans le salon", body: m.txt, trb: false, url: "#ponton", tag: "sl-" + m.id }) });
    }
    if (b.type === "alerte") {
      const { data: a } = await sb.from("alertes").select("*").eq("id", b.id).single();
      if (!a) return Response.json({ skip: 1 });
      // signalement d'un bateau vu en difficulté (pas le sien)
      if (a.genre === "signal") {
        const lieu = a.zone ? " · " + a.zone : "";
        const qui = [a.bateau, a.immat].filter(Boolean).join(" ");
        const body = (qui ? qui + " : " : "") + String(a.probleme || "problème").toLowerCase() + (a.detail ? ". " + a.detail : "") + ". Quelqu'un peut aller voir ?";
        const clean = (v: string) => String(v).replace(/[,()%*\\]/g, "").trim();
        const ors: string[] = [];
        if (a.immat && clean(a.immat)) ors.push("immat.ilike." + clean(a.immat));
        if (a.bateau && clean(a.bateau).length >= 3) ors.push("bateau.ilike." + clean(a.bateau));
        let own: string[] = [], sent = 0;
        if (ors.length) { const { data: o } = await sb.from("profils").select("id").or(ors.join(",")); own = (o || []).map((x: { id: string }) => x.id).filter((id: string) => id !== a.auteur); }
        if (own.length) { const { data: ab } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").in("uid", own); sent += await send(ab || [], { title: "Votre bateau a été signalé" + lieu, body, url: "#panne", tag: "sig-" + a.id }); }
        let q = sb.from("push_abos").select("endpoint,p256dh,auth,uid,lang").eq("sos", true).neq("uid", a.auteur);
        if (!a.urgent) {
          const { data: pm } = await sb.from("profils").select("id").eq("port", a.zone || "");
          const pids = (pm || []).map((x: { id: string }) => x.id);
          if (!pids.length) return Response.json({ sent, port: 0 });
          q = q.in("uid", pids);
        }
        const { data: ab2 } = await q;
        const rest = (ab2 || []).filter((x: { uid: string }) => !own.includes(x.uid));
        sent += await send(rest, { title: (a.urgent ? "Bateau en difficulté" : "Bateau à surveiller") + lieu, body, url: "#panne", tag: "sig-" + a.id });
        return Response.json({ sent });
      }
      // locataire suivi par un loueur : le loueur est prévenu en priorité
      let ls = 0; const dejaL = new Set<string>(); // une seule notification par téléphone de loueur : la deuxième couperait la corne
      const { data: lc } = await sb.from("suivi_loc").select("loueur,bateau").eq("locataire", a.auteur).eq("statut", "en_cours");
      for (const x of lc || []) { const ab = await aboLoueur(x.loueur); ab.forEach((q) => dejaL.add(q.endpoint)); ls += await send(ab, { title: "SOS de votre locataire · " + x.bateau, body: (a.probleme || "besoin d'aide") + (a.zone ? " · " + a.zone : "") + ". Ouvrez l'Espace loueur pour voir sa position.", url: "#loueur", tag: "sos-" + a.id, corne: true }); }
      // filet de sécurité : les plaisanciers sur l'eau à moins de 5 km sont prévenus en premier, avec la distance
      const enLoc = (lc && lc.length > 0) || / \(bateau de location\)$/.test(a.bateau || "");
      const pr = await proches(a.lat, a.lon, [a.auteur].concat((lc || []).map((x: { loueur: string }) => x.loueur)));
      let ps = 0;
      for (const n of pr.slice(0, 15)) {
        const { data: ab } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").eq("uid", n.uid);
        ps += await send(ab || [], { title: "À " + (n.km < 1 ? Math.round(n.km * 1000) + " m" : n.km.toFixed(1).replace(".", ",") + " km") + " de vous : " + (enLoc ? "bateau de location en difficulté" : "bateau en difficulté"), body: (a.bateau ? a.bateau + " : " : "") + (a.probleme || "besoin d'aide") + ". Vous êtes parmi les plus proches, pouvez-vous aller voir ?", url: "#panne", tag: "sos-" + a.id, corne: true });
      }
      const near = pr.map((n) => n.uid);
      const { data: abosAll } = await sb.from("push_abos").select("endpoint,p256dh,auth,uid,lang").eq("sos", true).neq("uid", a.auteur);
      const abos = (abosAll || []).filter((x: { uid: string; endpoint: string }) => !near.includes(x.uid) && !dejaL.has(x.endpoint));
      return Response.json({ loueur: ls, proches: ps, sent: await send(abos, { title: "En difficulté sur l'eau" + (a.zone ? " · " + a.zone : ""), body: (a.bateau ? a.bateau + " : " : "") + (a.probleme || "besoin d'aide") + ". Pouvez-vous aider ?", url: "#panne", tag: "sos-" + a.id }) });
    }
    // un membre hisse le pavillon : on prévient ses amis (au plus une fois toutes les 4 h)
    if (b.type === "pavillon") {
      const k = "pav-" + b.id;
      if (await recent(k, 4)) return Response.json({ skip: "recent" });
      const { data: o } = await sb.from("ouverts").select("*").eq("id", b.id).maybeSingle();
      if (!o) return Response.json({ skip: 1 });
      const { data: f } = await sb.from("amities").select("de,a").eq("statut", "ok").or("de.eq." + b.id + ",a.eq." + b.id);
      const ids = (f || []).map((x: { de: string; a: string }) => x.de === b.id ? x.a : x.de);
      await sb.from("notif_etat").upsert({ k, t: new Date().toISOString() });
      if (!ids.length) return Response.json({ skip: "pas d'amis" });
      const p = await pseudo(b.id), nm = (p && p.pseudo) || "Un ami";
      const { data: abos } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").in("uid", ids).eq("msg", true);
      return Response.json({ sent: await send(abos || [], { title: nm + " est sur l'eau", body: (o.msg ? "« " + String(o.msg).slice(0, 80) + " » · " : "") + (p && p.bateau ? p.bateau + " a hissé le pavillon. " : "Pavillon hissé. ") + "On se rejoint ?", url: "#ponton", tag: "pav-" + b.id }) });
    }
    if (b.type === "ami" || b.type === "ami_ok") {
      const p = await pseudo(b.de), nm = (p && p.pseudo) || "Un plaisancier";
      const { data: abos } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").eq("uid", b.a).eq("msg", true);
      const m = b.type === "ami" ? { title: "Demande d'ami", body: nm + (p && p.bateau ? " (" + p.bateau + ")" : "") + " veut vous ajouter en ami sur Nauticonnect." }
        : { title: nm + " a accepté votre demande", body: "Vous êtes maintenant amis. Vous saurez quand il ou elle sera sur l'eau." };
      return Response.json({ sent: await send(abos || [], { ...m, url: "#ponton", tag: "ami-" + b.de }) });
    }
    // nouvelle « place à bord » : on prévient tous les membres qui reçoivent les notifications (sauf l'organisateur)
    if (b.type === "sortie") {
      const { data: so } = await sb.from("sorties").select("*").eq("id", b.id).maybeSingle();
      if (!so) return Response.json({ skip: 1 });
      const p = await pseudo(so.auteur), nm = (p && p.pseudo) || "Un plaisancier";
      const { data: abos } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").eq("msg", true).neq("uid", so.auteur);
      return Response.json({ sent: await send(abos || [], { title: nm + " propose des places à bord", body: so.titre + " · " + jourFr(so.jour) + (so.heure ? " à " + so.heure : "") + " · départ " + so.depart + (so.places ? " · " + so.places + " place" + (so.places > 1 ? "s" : "") : ""), url: "#sorties", tag: "so-" + so.id }) });
    }
    // quelqu'un demande une place : on prévient l'organisateur
    if (b.type === "sortie_inscrit") {
      const { data: so } = await sb.from("sorties").select("*").eq("id", b.id).maybeSingle();
      if (!so || so.auteur === b.uid) return Response.json({ skip: 1 });
      const p = await pseudo(b.uid), nm = (p && p.pseudo) || "Un plaisancier";
      const { data: abos } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").eq("uid", so.auteur).eq("msg", true);
      return Response.json({ sent: await send(abos || [], { title: nm + " demande une place à bord", body: so.titre + " · " + jourFr(so.jour) + ". Ouvrez Nauticonnect pour accepter ou refuser.", url: "#sorties", tag: "soi-" + so.id + "-" + b.uid }) });
    }
    // l'organisateur a répondu : on prévient l'équipier
    if (b.type === "place_reponse") {
      const { data: so } = await sb.from("sorties").select("*").eq("id", b.id).maybeSingle();
      if (!so) return Response.json({ skip: 1 });
      const p = await pseudo(so.auteur), nm = (p && p.pseudo) || "L'organisateur";
      const { data: abos } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").eq("uid", b.uid).eq("msg", true);
      const ok = b.statut === "ok";
      return Response.json({ sent: await send(abos || [], { title: ok ? "Bienvenue à bord !" : "Pas de place cette fois", body: ok ? nm + " a accepté votre demande : " + so.titre + ", " + jourFr(so.jour) + (so.heure ? " à " + so.heure : "") + ", départ " + so.depart + "." : nm + " ne peut pas vous prendre à bord pour « " + so.titre + " ». D'autres sorties suivront !", url: "#sorties", tag: "sor-" + so.id }) });
    }
    if (b.type === "vent") return Response.json(await vent());
    if (b.type === "vent_perso") return Response.json(await ventPerso());
    if (b.type === "astuce") return Response.json(await astuce());
    if (b.type === "suivi") return Response.json(await suivi());
    if (b.type === "suivi_zone") {
      const { data: l } = await sb.from("suivi_loc").select("loueur,bateau,locataire_nom,port_nom,zone_km").eq("id", b.id).maybeSingle();
      if (!l) return Response.json({ skip: 1 });
      const abos = await aboLoueur(l.loueur);
      return Response.json({ sent: await send(abos, { title: "Hors zone · " + l.bateau, body: "Distance du port de retour : " + b.km + " km (zone autorisée : " + l.zone_km + " km). Ouvrez l'Espace loueur pour voir sa position.", url: "#loueur", tag: "zone-" + b.id }) });
    }
    if (b.type === "test") {
      const { data: abos } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").eq("uid", b.uid);
      return Response.json({ n: (abos || []).length, err: ERR, sent: await send(abos || [], { title: "Nauticonnect", body: "Les notifications fonctionnent. Bon vent !", url: "#", tag: "test" }) });
    }
    return Response.json({ skip: 1 });
  } catch (e) { console.log(String(e)); return new Response(String(e), { status: 500 }); }
});

