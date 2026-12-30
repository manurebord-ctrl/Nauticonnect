# Affiche trois notifications depuis la page ouverte dans le téléphone virtuel. Rien ne part vers le serveur ni vers un membre.
import json, urllib.request, websocket
t = [x for x in json.load(urllib.request.urlopen("http://127.0.0.1:9222/json")) if x.get("type") == "page" and "nauticonnect.ch" in x["url"]]
print("pages:", [x["url"] for x in t])
w = websocket.create_connection(t[0]["webSocketDebuggerUrl"], suppress_origin=True, timeout=60)
js = """(async()=>{const r=await navigator.serviceWorker.ready;const p0=Notification.permission;const p=p0+'>'+await Promise.race([Notification.requestPermission(),new Promise(o=>setTimeout(()=>o('attente'),15000))]);
for(const [a,b] of [['meteo','ESSAI METEO'],['sos-essai2','ESSAI SOS LOIN'],['corne:sos-essai1','ESSAI SOS PROCHE']]){await r.showNotification(b,{body:'Essai',tag:a});await new Promise(o=>setTimeout(o,3000))}
return p+' '+(await r.getNotifications()).length})()"""
w.send(json.dumps({"id": 1, "method": "Runtime.evaluate", "params": {"expression": js, "awaitPromise": True, "returnByValue": True, "userGesture": True}}))
while True:
    m = json.loads(w.recv())
    if m.get("id") == 1: print("page:", json.dumps(m.get("result"))[:400]); break
