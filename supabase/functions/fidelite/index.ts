// Nauticonnect – notifications pour garder les membres actifs (déc. 2026)
//  • relance : un membre qui n'a pas ouvert l'appli depuis 3 jours reçoit un petit mot du marin (au plus une fois tous les 3 jours)
//  • weekend : le vendredi à 17h, la météo du samedi et du dimanche sur le Léman
//  • noel : le 24 décembre à 10h, un mot du marin pour les fêtes (une seule fois par an)
//  • an : le 1er janvier à 11h, les vœux du marin (une seule fois par an)
// Fonction séparée de « notifier » pour ne jamais toucher aux SOS.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
let SEC: { priv: string; pub: string; hook: string } | null = null;
async function secrets() {
  if (!SEC) { const { data, error } = await sb.rpc("push_secrets"); if (error) throw error; SEC = data; webpush.setVapidDetails("mailto:manu.rebord@gmail.com", SEC!.pub, SEC!.priv); }
  return SEC!;
}
type Abo = { endpoint: string; p256dh: string; auth: string; lang?: string; uid?: string };
const DE: [string, string][] = [
  ["Ça fait un moment !", "Lange nicht gesehen!"], ["Viens voir l'état du lac et qui a écrit sur le Ponton.", "Schau dir den Zustand des Sees an und wer im Ponton geschrieben hat."],
  ["Le lac t'attend", "Der See wartet auf dich"], ["Vent, webcams, température de l'eau : jette un œil avant ta prochaine sortie.", "Wind, Webcams, Wassertemperatur: Wirf einen Blick darauf vor deiner nächsten Ausfahrt."],
  ["Quoi de neuf sur le Léman ?", "Was gibt's Neues auf dem Léman?"], ["Passe dire bonjour sur le Ponton, les plaisanciers y discutent.", "Sag hallo im Ponton, die Bootsfahrer plaudern dort."],
  ["Le Léman ce week-end", "Der Léman am Wochenende"], ["Samedi", "Samstag"], ["Dimanche", "Sonntag"],
  ["ensoleillé", "sonnig"], ["éclaircies", "aufgelockert"], ["couvert", "bedeckt"], ["brouillard", "Nebel"], ["bruine", "Niesel"], ["pluie", "Regen"], ["neige", "Schnee"], ["orages", "Gewitter"],
  ["vent faible", "schwacher Wind"], ["vent jusqu'à ", "Wind bis "], [" vers ", " bei "], ["rafales", "Böen"], [" nd", " kn"],
];
const deTxt = (t: string) => { let s = t; for (const [a, b] of DE) s = s.split(a).join(b); return s; };
async function send(abos: Abo[], msg: { title: string; body: string; url: string; tag: string }) {
  let ok = 0;
  const de = { ...msg, title: deTxt(msg.title), body: deTxt(msg.body) };
  await Promise.all(abos.map(async (a) => {
    try { await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(a.lang === "de" ? de : msg), { TTL: 6 * 3600, urgency: "normal" }); ok++; }
    catch (e) { const s = (e as { statusCode?: number }).statusCode; if (s === 404 || s === 410) await sb.from("push_abos").delete().eq("endpoint", a.endpoint); else console.log("push err", s, String(e).slice(0, 200)); }
  }));
  return ok;
}
const hZ = (d: Date) => +new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", hour: "2-digit", hourCycle: "h23" }).format(d);
const jourZ = (msAgo = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Zurich" }).format(new Date(Date.now() - msAgo));
async function recent(k: string, h: number) {
  const { data } = await sb.from("notif_etat").select("t").eq("k", k).maybeSingle();
  return data && Date.now() - new Date(data.t).getTime() < h * 36e5;
}

const RELANCE = [
  { title: "Ça fait un moment !", body: "Viens voir l'état du lac et qui a écrit sur le Ponton.", url: "#ponton" },
  { title: "Le lac t'attend", body: "Vent, webcams, température de l'eau : jette un œil avant ta prochaine sortie.", url: "#meteo" },
  { title: "Quoi de neuf sur le Léman ?", body: "Passe dire bonjour sur le Ponton, les plaisanciers y discutent.", url: "#ponton" },
];
async function relance(dry: boolean) {
  // membres vus aujourd'hui, hier ou avant-hier : on ne les dérange pas
  const { data: vus } = await sb.from("actifs").select("uid").gte("jour", jourZ(2 * 864e5));
  const actifs = new Set((vus || []).map((x: { uid: string }) => x.uid));
  const { data: abos } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang,uid").eq("astuce", true).not("uid", "is", null);
  const par: Record<string, Abo[]> = {};
  (abos || []).forEach((a: Abo) => { if (!actifs.has(a.uid!)) (par[a.uid!] = par[a.uid!] || []).push(a); });
  const { data: et } = await sb.from("notif_etat").select("k,t").in("k", Object.keys(par).map((u) => "rel-" + u));
  const deja = new Set((et || []).filter((x: { t: string }) => Date.now() - new Date(x.t).getTime() < 70 * 36e5).map((x: { k: string }) => x.k));
  const cibles = Object.keys(par).filter((u) => !deja.has("rel-" + u));
  const m = RELANCE[Math.floor(Date.now() / 864e5) % RELANCE.length];
  if (dry) return { absents: Object.keys(par).length, cibles: cibles.length, message: m };
  let sent = 0;
  for (const u of cibles) {
    sent += await send(par[u], { ...m, tag: "relance" });
    await sb.from("notif_etat").upsert({ k: "rel-" + u, t: new Date().toISOString() });
  }
  return { cibles: cibles.length, sent };
}

const P: [string, number, number][] = [["Le Bouveret", 46.388, 6.858], ["Lausanne", 46.502, 6.63], ["Grand-Lac", 46.445, 6.6], ["Nyon", 46.38, 6.245]];
function ciel(c: number) {
  if (c <= 1) return "ensoleillé"; if (c === 2) return "éclaircies"; if (c === 3) return "couvert"; if (c === 45 || c === 48) return "brouillard";
  if (c >= 51 && c <= 57) return "bruine"; if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return "pluie"; if ((c >= 71 && c <= 77) || c === 85 || c === 86) return "neige"; if (c >= 95) return "orages"; return "couvert";
}
async function meteoWeekend() {
  const u = "https://api.open-meteo.com/v1/forecast?latitude=" + P.map((p) => p[1]).join(",") + "&longitude=" + P.map((p) => p[2]).join(",") +
    "&hourly=wind_speed_10m,wind_gusts_10m&daily=weather_code,temperature_2m_max&forecast_days=3&wind_speed_unit=kn&timezone=Europe%2FZurich";
  let j = await (await fetch(u)).json(); if (!Array.isArray(j)) j = [j];
  if (j.length < P.length || j.some((x: { hourly?: unknown; daily?: unknown }) => !x || !x.hourly || !x.daily)) return null;
  const parts: string[] = [];
  ([["Samedi", 1], ["Dimanche", 2]] as [string, number][]).forEach(([nom, d]) => {
    const D = j[2].daily; const jour = D.time[d];
    let vx = 0, gx = 0, ou = "";
    P.forEach((p, i) => {
      const H = j[i].hourly;
      for (let h = 0; h < H.time.length; h++) {
        if (!String(H.time[h]).startsWith(jour)) continue; const hh = +String(H.time[h]).slice(11, 13); if (hh < 8 || hh > 20) continue;
        if (H.wind_speed_10m[h] > vx) { vx = H.wind_speed_10m[h]; ou = p[0]; } gx = Math.max(gx, H.wind_gusts_10m[h]);
      }
    });
    const vent = vx < 6 ? "vent faible" : "vent jusqu'à " + Math.round(vx) + " nd" + (ou && ou !== "Grand-Lac" ? " vers " + ou : "") + (gx >= vx + 6 ? ", rafales " + Math.round(gx) : "");
    parts.push(nom + " : " + ciel(D.weather_code[d]) + ", " + Math.round(D.temperature_2m_max[d]) + "°, " + vent);
  });
  return { title: "Le Léman ce week-end", body: parts.join(" · "), url: "#meteo", tag: "weekend" };
}
async function weekend(dry: boolean, force: boolean) {
  if (!dry && !force && hZ(new Date()) !== 17) return { skip: "pas 17h" };
  if (!dry && await recent("weekend", 100)) return { skip: "deja envoye" };
  const m = await meteoWeekend(); if (!m) return { skip: "meteo indisponible" };
  if (dry) return { message: m };
  await sb.from("notif_etat").upsert({ k: "weekend", t: new Date().toISOString() });
  const { data } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").or("astuce.eq.true,vent.eq.true");
  return { sent: await send(data || [], m) };
}

const NOEL = { title: "Joyeux Noël, moussaillon !", body: "Le marin et toute l'équipe Nauticonnect vous souhaitent de belles fêtes. Passez laisser un petit mot sur le Ponton !", url: "#salon", tag: "noel" };
const NOEL_DE = { ...NOEL, title: "Frohe Weihnachten, Matrose!", body: "Der Seemann und das ganze Nauticonnect-Team wünschen Ihnen schöne Festtage. Hinterlassen Sie ein kleines Wort im Ponton!" };
const AN = () => ({ title: "Bonne année, moussaillon !", body: `Que ${jourZ().slice(0, 4)} t'apporte du soleil, un bon petit vent et de belles rencontres sur le Léman. Passe faire un coucou sur le Ponton !`, url: "#salon", tag: "an" });
const AN_DE = () => ({ ...AN(), title: "Gutes neues Jahr, Matrose!", body: `Möge dir ${jourZ().slice(0, 4)} Sonne, eine gute Brise und schöne Begegnungen auf dem Léman bringen. Schau im Ponton vorbei und sag hallo!` });
const noel = (dry: boolean) => fete("noel", "-12-24", NOEL, NOEL_DE, dry);
const an = (dry: boolean) => fete("an", "-01-01", AN(), AN_DE(), dry);
async function fete(cle: string, jour: string, FR: typeof NOEL, ALL: typeof NOEL, dry: boolean) {
  if (dry) return { message: FR, de: ALL };
  if (!jourZ().endsWith(jour)) return { skip: "pas le bon jour" };
  if (await recent(cle, 24 * 300)) return { skip: "deja envoye" };
  await sb.from("notif_etat").upsert({ k: cle, t: new Date().toISOString() });
  const { data } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang");
  const vus = new Set<string>(); const abos = (data || []).filter((a: Abo) => !vus.has(a.endpoint) && vus.add(a.endpoint));
  const fr = abos.filter((a: Abo) => a.lang !== "de"), de = abos.filter((a: Abo) => a.lang === "de");
  let ok = 0; await secrets();
  await Promise.all([...fr.map((a: Abo) => [a, FR] as const), ...de.map((a: Abo) => [a, ALL] as const)].map(async ([a, m]) => {
    try { await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(m), { TTL: 12 * 3600, urgency: "normal" }); ok++; }
    catch (e) { const st = (e as { statusCode?: number }).statusCode; if (st === 404 || st === 410) await sb.from("push_abos").delete().eq("endpoint", a.endpoint); }
  }));
  return { sent: ok, cibles: abos.length };
}

Deno.serve(async (req) => {
  try {
    const s = await secrets();
    if (req.headers.get("x-nc-key") !== s.hook) return new Response("non", { status: 401 });
    const b = await req.json();
    if (b.type === "relance") return Response.json(await relance(!!b.dry));
    if (b.type === "noel") return Response.json(await noel(!!b.dry));
    if (b.type === "an") return Response.json(await an(!!b.dry));
    if (b.type === "weekend") return Response.json(await weekend(!!b.dry, !!b.force));
    return Response.json({ skip: 1 });
  } catch (e) { console.log(String(e)); return new Response(String(e), { status: 500 }); }
});
