// Nauticonnect – « Toujours sur l'eau ? » : rappel au membre lui-même, une heure après avoir mis son drapeau (29 déc. 2026)
// Appelée par la base (nc_rappel_drapeau, toutes les 5 min) avec la clé x-nc-key. Corps { id } ; { id, essai: true } montre le texte sans rien envoyer.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
let SEC: { priv: string; pub: string; hook: string } | null = null;
async function secrets() {
  if (!SEC) { const { data, error } = await sb.rpc("push_secrets"); if (error) throw error; SEC = data; webpush.setVapidDetails("mailto:info@nauticonnect.ch", SEC!.pub, SEC!.priv); }
  return SEC!;
}
const base = { url: "#retour", tag: "rappel-drapeau" };
const FR = { ...base, title: "Toujours sur l'eau ?", body: "Si vous êtes rentré, touchez ici pour enlever votre drapeau de la carte." };
const DE = { ...base, title: "Noch auf dem Wasser?", body: "Wenn Sie zurück sind, tippen Sie hier, um Ihre Flagge von der Karte zu entfernen." };
Deno.serve(async (req) => {
  try {
    const s = await secrets();
    if (req.headers.get("x-nc-key") !== s.hook) return new Response("non", { status: 401 });
    const b = await req.json(), id = String(b.id || "");
    if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ skip: 1 });
    const { data: A } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").eq("uid", id);
    if (b.essai) return Response.json({ essai: true, appareils: (A || []).length, fr: FR, de: DE });
    // le drapeau a pu être enlevé entre-temps : on revérifie juste avant l'envoi
    const { data: o } = await sb.from("ouverts").select("lieu,maj").eq("id", id).maybeSingle();
    if (!o || o.lieu !== "eau" || Date.now() - new Date(o.maj).getTime() > 2 * 36e5) return Response.json({ skip: "plus de drapeau" });
    let ok = 0;
    await Promise.all((A || []).map(async (a) => {
      try { await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(a.lang === "de" ? DE : FR), { TTL: 3000, urgency: "high" }); ok++; }
      catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await sb.from("push_abos").delete().eq("endpoint", a.endpoint); else console.log("push err", c); }
    }));
    return Response.json({ sent: ok });
  } catch (e) { console.log(String(e)); return Response.json({ error: "envoi impossible" }, { status: 500 }); }
});
