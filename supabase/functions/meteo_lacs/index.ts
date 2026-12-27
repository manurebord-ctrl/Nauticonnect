// Nauticonnect – alertes météo des autres lacs (27 déc. 2026) : joran, coup de vent ou bise, baromètre.
// Fonction à part : « notifier » (SOS, vaudaire, Léman) n'est pas touchée. Tant qu'un lac n'est pas ouvert (reglages.lacs), seuls les administrateurs reçoivent.
// Appel avec {"essai":true} : calcule et répond, sans rien envoyer ni enregistrer.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
let SEC: { priv: string; pub: string; hook: string } | null = null;
async function secrets() {
  if (!SEC) { const { data, error } = await sb.rpc("push_secrets"); if (error) throw error; SEC = data; webpush.setVapidDetails("mailto:info@nauticonnect.ch", SEC!.pub, SEC!.priv); }
  return SEC!;
}
const hZ = (d: Date) => +new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", hour: "2-digit", hourCycle: "h23" }).format(d);
const NUIT = () => { const h = hZ(new Date()); return h >= 22 || h < 6; };
const DIRS = ["nord", "nord-est", "est", "sud-est", "sud", "sud-ouest", "ouest", "nord-ouest"];
const DIRS_DE = ["Nord", "Nordost", "Ost", "Südost", "Süd", "Südwest", "West", "Nordwest"];
type Pt = [string, number, number];
// jura : points exposés au joran
const LAC: Record<string, { nom: string; de: string; jura: Pt[]; autres: Pt[]; centre: [number, number] }> = {
  troislacs: {
    nom: "Trois-Lacs", de: "Drei Seen", centre: [46.905, 6.86],
    jura: [["Neuchâtel", 46.98, 6.945], ["Saint-Blaise", 46.998, 7.0], ["Auvernier", 46.962, 6.885], ["Saint-Aubin", 46.885, 6.785], ["Grandson", 46.812, 6.665], ["Milieu du lac", 46.905, 6.86], ["Bienne", 47.12, 7.215], ["Douanne", 47.088, 7.153]],
    autres: [["Estavayer", 46.857, 6.83], ["Yverdon", 46.793, 6.652], ["Cudrefin", 46.965, 7.005], ["Morat", 46.937, 7.105]],
  },
};
type Al = { k: string; nuit?: boolean; seuil?: number; t: string; b: string; tde: string; bde: string };
async function recent(k: string, h: number) {
  const { data } = await sb.from("notif_etat").select("t").eq("k", k).maybeSingle();
  return !!data && Date.now() - new Date(data.t).getTime() < h * 36e5;
}
async function calcul(id: string): Promise<{ A: Al[]; note: Record<string, unknown> }> {
  const L = LAC[id], P = [...L.jura, ...L.autres], nj = L.jura.length, A: Al[] = [], note: Record<string, unknown> = {};
  // vent : 6 prochaines heures
  const u = "https://api.open-meteo.com/v1/forecast?latitude=" + P.map((p) => p[1]).join(",") + "&longitude=" + P.map((p) => p[2]).join(",") +
    "&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m&forecast_hours=6&wind_speed_unit=kn&timezone=Europe%2FZurich";
  let j = await (await fetch(u)).json(); if (!Array.isArray(j)) j = [j];
  if (j.length < P.length || j.some((x: { hourly?: unknown }) => !x || !x.hourly)) note.vent = "meteo indisponible";
  else {
    const heure = (h: number) => new Date(j[0].hourly.time[h]).getHours();
    const nordOuest = (d: number) => d >= 280 && d <= 350;
    const parcours = (f: (i: number, h: number, d: number, g: number) => void) => { for (let h = 0; h < 6; h++) for (let i = 0; i < P.length; i++) { const H = j[i].hourly, d = H.wind_direction_10m[h], g = H.wind_gusts_10m[h]; if (d != null && g != null) f(i, h, d, g); } };
    let jH = -1, jG = 0, mx = 0; const jW: string[] = [];
    parcours((i, h, d, g) => { mx = Math.max(mx, g); if (i < nj && nordOuest(d) && g >= 20) { if (jH < 0) jH = h; jG = Math.max(jG, g); if (!jW.includes(P[i][0])) jW.push(P[i][0]); } });
    // coup de vent : même vent que le joran déjà annoncé = une seule alerte
    let cH = -1, cG = 0, cW = "", cD = 0;
    parcours((i, h, d, g) => { if (g >= 28 && g > cG && !(jH >= 0 && nordOuest(d))) { cG = g; cW = P[i][0]; cH = h; cD = d; } });
    note.rafale_max = Math.round(mx);
    if (jH >= 0) {
      const q = jH ? " vers " + heure(jH) + "h00" : "", qd = jH ? " gegen " + heure(jH) + " Uhr" : "";
      A.push({ k: "joran", nuit: true, t: "Alerte joran" + q, b: "Le joran descend du Jura (" + jW.slice(0, 3).join(", ") + "), rafales jusqu'à " + Math.round(jG) + " nœuds. Il arrive d'un coup : rentrez au port et doublez les amarres.",
        tde: "Joran-Warnung" + qd, bde: "Der Joran fällt vom Jura (" + jW.slice(0, 3).join(", ") + "), Böen bis " + Math.round(jG) + " Knoten. Er kommt plötzlich: zurück in den Hafen, Festmacher verdoppeln." });
    }
    if (cH >= 0) {
      const bise = cD >= 20 && cD <= 95, s = Math.round(cD / 45) % 8, q = cH ? " vers " + heure(cH) + "h00" : "", qd = cH ? " gegen " + heure(cH) + " Uhr" : "";
      A.push({ k: bise ? "bise" : "coupdevent", t: bise ? "Forte bise prévue" : "Coup de vent prévu", b: "Rafales jusqu'à " + Math.round(cG) + " nœuds (" + DIRS[s] + "), " + cW + q + ". Petites embarcations : restez au port.",
        tde: bise ? "Starke Bise erwartet" : "Starkwind erwartet", bde: "Böen bis " + Math.round(cG) + " Knoten (" + DIRS_DE[s] + "), " + cW + qd + ". Kleine Boote: bleiben Sie im Hafen." });
    }
  }
  // baromètre : chute sur 3 h, en cours ou dans les 6 prochaines heures
  try {
    const pj = await (await fetch("https://api.open-meteo.com/v1/forecast?latitude=" + L.centre[0] + "&longitude=" + L.centre[1] + "&hourly=pressure_msl&past_hours=3&forecast_hours=7&timeformat=unixtime")).json();
    const T: number[] = pj.hourly.time, Pr: (number | null)[] = pj.hourly.pressure_msl; let pire = 0;
    for (const seuil of [5, 3]) {
      let a = -1, m = 0;
      for (let k = 3; k < Pr.length; k++) { const x = Pr[k - 3], y = Pr[k]; if (x == null || y == null) continue; const dr = x - y; pire = Math.max(pire, dr); if (dr >= seuil) { if (a < 0) a = k; m = Math.max(m, dr); } else if (a >= 0) break; }
      if (a < 0) continue;
      const t0 = T[a - 3] * 1000, fut = t0 > Date.now(), h = hZ(new Date(t0)), brut = m >= 5, v = (Math.round(m * 10) / 10).toFixed(1).replace(".", ",");
      A.push({ k: "pression", seuil, t: (brut ? "Chute brutale de la pression" : "Pression en baisse rapide") + (fut ? " vers " + h + "h00" : ""), b: "Le baromètre perd " + v + " hPa en 3 heures. " + (brut ? "Coup de vent ou orage possible : préparez le retour au port." : "Le temps se dégrade : surveillez le vent."),
        tde: (brut ? "Starker Druckabfall" : "Luftdruck fällt schnell") + (fut ? " gegen " + h + " Uhr" : ""), bde: "Das Barometer fällt um " + v + " hPa in 3 Stunden. " + (brut ? "Sturm oder Gewitter möglich: Rückkehr in den Hafen vorbereiten." : "Das Wetter verschlechtert sich: behalten Sie den Wind im Auge.") });
    }
    note.baisse_max_hpa = Math.round(pire * 10) / 10;
  } catch (_e) { note.pression = "meteo indisponible"; }
  return { A, note };
}
Deno.serve(async (req) => {
  try {
    const s = await secrets();
    if (req.headers.get("x-nc-key") !== s.hook) return new Response("non", { status: 401 });
    const b = await req.json().catch(() => ({})), essai = !!b.essai, R: Record<string, unknown> = {};
    const { data: rg } = await sb.from("reglages").select("v").eq("k", "lacs").maybeSingle();
    const ouverts = String((rg && rg.v) || "").split(",");
    const { data: ad, error: eA } = await sb.from("admins").select("uid"); if (eA) throw eA;
    const admins = (ad || []).map((x: { uid: string }) => x.uid);
    for (const id of Object.keys(LAC)) {
      let q = sb.from("push_abos").select("endpoint,uid,p256dh,auth,lang,vent,baro,baro_seuil").contains("lacs", [id]);
      if (!ouverts.includes(id)) q = q.in("uid", admins);
      const { data: D, error } = await q; if (error) throw error;
      const { A, note } = await calcul(id); let sent = 0, garde = false;
      if (!essai) for (const a of A) {
        if (NUIT() && !a.nuit) continue;
        const cle = id + "-" + a.k + (a.seuil || ""); if (await recent(cle, 8)) continue;
        // baromètre : chaque téléphone reçoit à son propre seuil ; le reste suit le réglage « vent »
        const X = (D || []).filter((d) => a.seuil ? d.baro !== false && (d.baro_seuil === 3 ? 3 : 5) === a.seuil : d.vent);
        await sb.from("notif_etat").upsert({ k: cle, t: new Date().toISOString() });
        if (!(a.seuil && garde)) { await sb.from("alertes_meteo_lacs").insert({ lac: id, k: a.k, titre: a.t, corps: "Prévision Nauticonnect · " + a.b }); if (a.seuil) garde = true; }
        for (const d of X) {
          const de = d.lang === "de", m = { title: (de ? LAC[id].de : LAC[id].nom) + " · " + (de ? a.tde : a.t), body: (de ? "Prognose Nauticonnect · " + a.bde : "Prévision Nauticonnect · " + a.b), url: "#meteo", tag: "vp-" + id + "-" + a.k };
          try { await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify(m), { TTL: 3600, urgency: "high" }); sent++; }
          catch (e) { console.log("push err", (e as { statusCode?: number }).statusCode); }
        }
      }
      R[id] = { alertes: essai ? A : A.map((a) => a.k + (a.seuil || "")), telephones: (D || []).length, sent, ...note };
    }
    if (!essai) await sb.from("alertes_meteo_lacs").delete().lt("t", new Date(Date.now() - 2 * 864e5).toISOString());
    return Response.json({ lacs: R, essai });
  } catch (e) { console.log(String(e)); return Response.json({ error: "meteo_lacs" }, { status: 500 }); }
});

