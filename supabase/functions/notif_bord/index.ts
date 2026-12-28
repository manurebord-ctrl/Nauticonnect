// Nauticonnect – un ami se montre au bord de l'eau ou à son port (28 déc. 2026)
// « Sur l'eau » reste dans « notifier », comme les SOS : cette fonction n'envoie que le cas bord / port.
// Appelée par la base (trg_notif_pavillon) avec la clé x-nc-key. Corps { id, essai: "bord" | "port" } : montre le texte sans rien envoyer.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
let SEC: { priv: string; pub: string; hook: string } | null = null;
async function secrets() {
  if (!SEC) { const { data, error } = await sb.rpc("push_secrets"); if (error) throw error; SEC = data; webpush.setVapidDetails("mailto:info@nauticonnect.ch", SEC!.pub, SEC!.priv); }
  return SEC!;
}
Deno.serve(async (req) => {
  try {
    const s = await secrets();
    if (req.headers.get("x-nc-key") !== s.hook) return new Response("non", { status: 401 });
    const b = await req.json(), id = String(b.id || "");
    if (!/^[0-9a-f-]{36}$/.test(id)) return Response.json({ skip: 1 });
    const k = "pav-" + id; // même repère que « sur l'eau » : au plus une notification toutes les 4 h par ami
    let o: { lieu: string; msg: string | null } | null;
    if (b.essai) o = { lieu: b.essai, msg: null };
    else {
      const { data: e } = await sb.from("notif_etat").select("t").eq("k", k).maybeSingle();
      if (e && Date.now() - new Date(e.t).getTime() < 4 * 36e5) return Response.json({ skip: "recent" });
      o = (await sb.from("ouverts").select("lieu,msg").eq("id", id).maybeSingle()).data;
    }
    if (!o || (o.lieu !== "bord" && o.lieu !== "port")) return Response.json({ skip: 1 });
    const { data: p } = await sb.from("profils").select("pseudo,port").eq("id", id).maybeSingle();
    const port = o.lieu === "port" && p && p.port ? p.port : "", mot = o.msg ? "« " + String(o.msg).slice(0, 80) + " » · " : "";
    const base = { url: "#bord", tag: k };
    const fr = { ...base, title: ((p && p.pseudo) || "Un ami") + " est au bord de l'eau", body: mot + (port ? "Port affiché : " + port + ". " : "") + "On se rejoint ?" };
    const de = { ...base, title: ((p && p.pseudo) || "Ein Freund") + " ist am Ufer", body: mot + (port ? "Angezeigter Hafen: " + port + ". " : "") + "Treffen wir uns?" };
    const { data: f } = await sb.from("amities").select("de,a").eq("statut", "ok").or("de.eq." + id + ",a.eq." + id);
    const ids = (f || []).map((x: { de: string; a: string }) => x.de === id ? x.a : x.de);
    if (b.essai) return Response.json({ essai: true, amis: ids.length, fr, de });
    await sb.from("notif_etat").upsert({ k, t: new Date().toISOString() });
    if (!ids.length) return Response.json({ skip: "pas d'amis" });
    const { data: A } = await sb.from("push_abos").select("endpoint,p256dh,auth,lang").in("uid", ids).eq("msg", true);
    let ok = 0;
    await Promise.all((A || []).map(async (a) => {
      try { await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, JSON.stringify(a.lang === "de" ? de : fr), { TTL: 3600, urgency: "high" }); ok++; }
      catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await sb.from("push_abos").delete().eq("endpoint", a.endpoint); else console.log("push err", c); }
    }));
    return Response.json({ sent: ok });
  } catch (e) { console.log(String(e)); return Response.json({ error: "envoi impossible" }, { status: 500 }); }
});

