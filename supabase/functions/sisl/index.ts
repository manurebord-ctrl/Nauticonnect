// Nauticonnect – flux des alertes SOS pour le sauvetage du Léman (SISL), déc. 2026
// GET .../functions/v1/sisl?key=CLE            → JSON
// GET .../functions/v1/sisl?key=CLE&format=geojson → GeoJSON (lisible directement par OpenLayers)
// Les vraies alertes ne sont incluses que si le réglage « sisl_live » vaut true (accord de la SISL).
// Une alerte « TEST » est toujours présente pour les essais.
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
let CLE = "";
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "x-cle, content-type", "Cache-Control": "no-store" };

function dmm(v: number, p: string, n: string) { const a = Math.abs(v); let d = Math.floor(a), m = (a - d) * 60; if (m >= 59.995) { d++; m = 0; } return d + "°" + (m < 10 ? "0" : "") + m.toFixed(2) + "′" + (v >= 0 ? p : n); }
function mn95(la: number, lo: number) {
  const p = (la * 3600 - 169028.66) / 10000, l = (lo * 3600 - 26782.5) / 10000;
  const E = 2600072.37 + 211455.93 * l - 10938.51 * l * p - 0.36 * l * p * p - 44.54 * l * l * l;
  const N = 1200147.07 + 308807.95 * p + 3745.25 * l * l + 76.63 * p * p - 194.56 * l * l * p + 119.79 * p * p * p;
  return { E: Math.round(E), N: Math.round(N) };
}
type Al = { id: string; test: boolean; type: string; urgent: boolean; probleme: string; details: string; bateau: string; immatriculation: string; embarcation: string; lat: number; lon: number; position_precise: boolean; zone: string; heure: string; telephone: string; signale_par: string; aides: number };
function enrich(a: Al) { return { ...a, position_marin: dmm(a.lat, "N", "S") + " " + dmm(a.lon, "E", "W"), mn95: mn95(a.lat, a.lon) }; }

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  try {
    if (!CLE) { const { data, error } = await sb.rpc("sisl_cle"); if (error) throw error; CLE = String(data || ""); }
    const u = new URL(req.url);
    const k = u.searchParams.get("key") || req.headers.get("x-cle") || "";
    if (!CLE || k !== CLE) return new Response(JSON.stringify({ erreur: "clé invalide" }), { status: 401, headers: { ...CORS, "Content-Type": "application/json" } });
    const { data: rg } = await sb.from("reglages").select("v").eq("k", "sisl_live").maybeSingle();
    const live = !!rg && String(rg.v) === "true";
    const now = new Date();
    const L: Al[] = [{
      id: "nc-test", test: true, type: "panne", urgent: false, probleme: "TEST – Panne moteur", details: "Alerte de test Nauticonnect, à ignorer. 2 personnes à bord.",
      bateau: "TEST Nauticonnect", immatriculation: "VS 0000", embarcation: "Bateau à moteur", lat: 46.445, lon: 6.6, position_precise: true, zone: "Grand-Lac",
      heure: new Date(now.getTime() - 5 * 60000).toISOString(), telephone: "", signale_par: "Nauticonnect", aides: 0,
    }];
    if (live) {
      const { data: A } = await sb.from("alertes").select("*").eq("etat", "ouverte").gte("maj", new Date(now.getTime() - 6 * 36e5).toISOString()).order("maj", { ascending: false });
      const ids = [...new Set((A || []).map((a: { auteur: string }) => a.auteur).filter(Boolean))];
      const P: Record<string, { bateau?: string; immat?: string; type?: string }> = {};
      if (ids.length) { const { data: pr } = await sb.from("profils").select("id,bateau,immat,type").in("id", ids); (pr || []).forEach((p: { id: string }) => { P[p.id] = p; }); }
      for (const a of A || []) {
        if (a.lat == null || a.lon == null) continue;
        const sig = a.genre === "signal", p = P[a.auteur] || {};
        L.push({
          id: "nc-" + a.id, test: false, type: sig ? "signalement" : "panne", urgent: sig ? !!a.urgent : true,
          probleme: a.probleme || "", details: a.detail || "",
          bateau: (a.bateau || (!sig ? p.bateau : "") || "").replace(/ \(bateau de location\)$/, ""),
          immatriculation: a.immat || (!sig ? p.immat || "" : ""), embarcation: !sig ? p.type || "" : "",
          lat: a.lat, lon: a.lon, position_precise: a.zone === "Position GPS", zone: a.zone || "",
          heure: new Date(a.maj).toISOString(), telephone: a.tel || "", signale_par: sig ? "témoin" : "le plaisancier lui-même", aides: (a.aides || []).length,
        });
      }
    }
    const out = L.map(enrich);
    if (u.searchParams.get("format") === "geojson") {
      return new Response(JSON.stringify({
        type: "FeatureCollection", source: "Nauticonnect", maj: now.toISOString(), live,
        features: out.map((a) => ({ type: "Feature", id: a.id, geometry: { type: "Point", coordinates: [a.lon, a.lat] }, properties: a })),
      }), { headers: { ...CORS, "Content-Type": "application/geo+json; charset=utf-8" } });
    }
    return new Response(JSON.stringify({ source: "Nauticonnect", maj: now.toISOString(), live, alertes: out }, null, 1), { headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" } });
  } catch (e) { console.log(String(e)); return new Response(JSON.stringify({ erreur: "indisponible" }), { status: 500, headers: { ...CORS, "Content-Type": "application/json" } }); }
});
