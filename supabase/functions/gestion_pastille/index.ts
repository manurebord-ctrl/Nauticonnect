// Nauticonnect – pastille sur l'icône de Nauti Gestion (déc. 2026)
// Toutes les 10 min : compte ce qui attend une action (mêmes pastilles que l'accueil de Nauti Gestion)
// et tient à jour UNE notification silencieuse chez les administrateurs. Rien à traiter : la notification est retirée.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
let SEC: { priv: string; pub: string; hook: string } | null = null;
async function secrets() {
  if (!SEC) { const { data, error } = await sb.rpc("push_secrets"); if (error) throw error; SEC = data; webpush.setVapidDetails("mailto:manu.rebord@gmail.com", SEC!.pub, SEC!.priv); }
  return SEC!;
}
const nb = async (q: PromiseLike<{ count: number | null }>) => (await q).count || 0;
Deno.serve(async (req) => {
  try {
    const s = await secrets();
    if (req.headers.get("x-nc-key") !== s.hook) return new Response("non", { status: 401 });
    const ev = await nb(sb.from("evenements").select("id", { count: "exact", head: true }).eq("statut", "attente"));
    const sg = await nb(sb.from("signalements").select("id", { count: "exact", head: true }).is("traite", null));
    const ph = await nb(sb.from("photos").select("id", { count: "exact", head: true }).neq("statut", "publie"));
    // avis de la boîte à idées sans statut (déc. 2026)
    const av = await nb(sb.from("avis").select("id", { count: "exact", head: true }).or("statut.is.null,statut.eq."));
    const L: string[] = [];
    if (ev) L.push(ev + (ev > 1 ? " événements" : " événement"));
    if (sg) L.push(sg + (sg > 1 ? " signalements" : " signalement"));
    if (ph) L.push(ph + (ph > 1 ? " photos" : " photo"));
    if (av) L.push(av + (av > 1 ? " avis de membres" : " avis de membre"));
    const total = ev + sg + ph + av, resume = L.join(", ");
    // rien à traiter : on n'envoie rien (un push sans notification affichée est mal vu par Chrome) ; Nauti Gestion retire sa notification à l'ouverture
    const msg = { gp: 1, title: "À traiter dans Nauti Gestion", body: resume };
    const { data: abos } = await sb.from("gestion_abos").select("endpoint,p256dh,auth,dernier");
    let sent = 0;
    for (const a of abos || []) {
      if (a.dernier === resume) continue; // rien n'a changé : on ne renvoie pas
      if (!total) { await sb.from("gestion_abos").update({ dernier: "", maj: new Date().toISOString() }).eq("endpoint", a.endpoint); continue; }
      try {
        await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(msg), { TTL: 3600, urgency: "normal" });
        sent++; await sb.from("gestion_abos").update({ dernier: resume, maj: new Date().toISOString() }).eq("endpoint", a.endpoint);
      } catch (e) { const st = (e as { statusCode?: number }).statusCode; if (st === 404 || st === 410) await sb.from("gestion_abos").delete().eq("endpoint", a.endpoint); }
    }
    return Response.json({ total, resume, sent });
  } catch (e) { return new Response(String(e), { status: 500 }); }
});
