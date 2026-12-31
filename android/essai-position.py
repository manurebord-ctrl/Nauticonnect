# Demande la position à la page ouverte, comme le fait le SOS. Rien n'est envoyé.
import json, sys, urllib.request, websocket
s = float(sys.argv[1]) if len(sys.argv) > 1 else 8; precis = "false" if "large" in sys.argv else "true"
t = [x for x in json.load(urllib.request.urlopen("http://127.0.0.1:9222/json")) if x.get("type") == "page" and "nauticonnect.ch" in x["url"]]
w = websocket.create_connection(t[0]["webSocketDebuggerUrl"], suppress_origin=True, timeout=s + 40)
js = """new Promise(o=>{const r=[],t0=Date.now(),e=()=>((Date.now()-t0)/1000).toFixed(1);const w=navigator.geolocation.watchPosition(p=>r.push(e()+'s '+p.coords.latitude.toFixed(4)+','+p.coords.longitude.toFixed(4)+' +-'+Math.round(p.coords.accuracy)+' age '+Math.round((Date.now()-p.timestamp)/1000)),x=>r.push(e()+'s ERREUR '+x.code+' '+x.message),{enableHighAccuracy:%s,maximumAge:0});setTimeout(()=>{navigator.geolocation.clearWatch(w);o(location.search+' reseau='+navigator.onLine+' n='+r.length+' | '+r.slice(0,3).join(' | ')+' ... '+r.slice(-1))},%d)})""" % (precis, s * 1000)
if "page" in sys.argv:  # le vrai code de la page, avant sa mise en ligne
    a = open("app.js", encoding="utf-8").read(); a = a[a.index("/*NT-POS*/"):a.index("/*NT-FIN*/")]
    js = "(()=>{var NATIF='app';" + a + ";return " + js + "})()"
w.send(json.dumps({"id": 1, "method": "Runtime.evaluate", "params": {"expression": js, "awaitPromise": True, "returnByValue": True, "userGesture": True}}))
while True:
    m = json.loads(w.recv())
    if m.get("id") == 1: print("   ", m["result"]["result"].get("value", m)); break
