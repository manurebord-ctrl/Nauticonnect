// Nauticonnect – notifications du second compte sur un même téléphone (27 déc. 2026)
// Ne concerne que les messages privés, les mentions et les demandes d'ami. Les SOS et la météo restent dans « notifier ».
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
let SEC: { priv: string; pub: string; hook: string } | null = null;
async function secrets() {
  if (!SEC) { const { data, error } = await sb.rpc("push_secrets"); if (error) throw error; SEC = data; webpush.setVapidDetails("mailto:info@nauticonnect.ch", SEC!.pub, SEC!.priv); }
  return SEC!;
}
async function nom(id: string, def: string) {
  const { data } = await sb.from("profils").select("pseudo").eq("id", id).maybeSingle();
  return (data && data.pseudo) || def;
}
Deno.serve(async (req) => {
  try {
    const s = await secrets();
    if (req.headers.get("x-nc-key") !== s.hook) return new Response("non", { status: 401 });
    const b = await req.json();
    let a: string[] = [], titre = "", corps = "", url = "#ponton", tag = "";
    if (b.type === "message") {
      const { data: m } = await sb.from("messages").select("id,de,a,txt,audio").eq("id", b.id).maybeSingle();
      if (!m) return Response.json({ skip: 1 });
      a = [m.a]; titre = await nom(m.de, "Un plaisancier"); corps = m.txt || (m.audio ? "Message vocal" : "Photo"); tag = "msg-" + m.de;
    } else if (b.type === "mention") {
      const { data: m } = await sb.from("salon").select("id,de,cites,txt,tous").eq("id", b.id).maybeSingle();
      if (!m || m.tous) return Response.json({ skip: 1 });
      a = ((m.cites || []) as string[]).filter((x) => x !== m.de); titre = (await nom(m.de, "Un plaisancier")) + " vous a cité dans le salon"; corps = m.txt; tag = "sl-" + m.id;
    } else if (b.type === "ami" || b.type === "ami_ok") {
      const n = await nom(b.de, "Un plaisancier");
      a = [b.a]; tag = "ami-" + b.de;
      titre = b.type === "ami" ? "Demande d'ami" : n + " a accepté votre demande"; corps = b.type === "ami" ? n + " veut vous ajouter en ami." : "Vous êtes maintenant amis.";
    } else return Response.json({ skip: 1 });
    if (!a.length) return Response.json({ skip: 1 });
    const { data: D } = await sb.from("push_double").select("endpoint,uid,p256dh,auth").in("uid", a);
    let ok = 0;
    for (const d of D || []) {
      // ce téléphone reçoit déjà les messages de ce compte par l'envoi normal : rien à ajouter
      const { data: deja } = await sb.from("push_abos").select("uid").eq("endpoint", d.endpoint).maybeSingle();
      if (deja && deja.uid === d.uid) continue;
      const msg = { title: "Pour " + (await nom(d.uid, "votre compte")) + " · " + titre, body: corps, url, tag: "cpt-" + d.uid + "-" + tag };
      try { await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, JSON.stringify(msg), { TTL: 3600, urgency: "high" }); ok++; }
      catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await sb.from("push_double").delete().eq("endpoint", d.endpoint); else console.log("push err", c); }
    }
    return Response.json({ sent: ok });
  } catch (e) { console.log(String(e)); return Response.json({ error: "envoi impossible" }, { status: 500 }); }
});

