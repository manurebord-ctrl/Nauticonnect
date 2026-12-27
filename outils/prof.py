# Profondeurs des Trois-Lacs : relevés swissBATHY3D (© swisstopo), réduits à une grille de 5 m
import urllib.request, json, zipfile, io, os, numpy as np
os.makedirs("sortie", exist_ok=True); os.makedirs("/tmp/z", exist_ok=True)
C = "https://data.geo.admin.ch/api/stac/v0.9/collections/ch.swisstopo.swissbathy3d"
def get(u): return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "nauticonnect.ch"}), timeout=300)
items, u = [], C + "/items?limit=100"
while u:
    j = json.load(get(u)); items += j["features"]; u = next((l["href"] for l in j.get("links", []) if l["rel"] == "next"), None)
print("lacs", [i["id"] for i in items])
print("conditions", json.load(get(C)).get("license"), json.load(get(C)).get("providers"))
P = 5
for it in items:
    n = it["id"].replace("swissbathy3d_", "")
    if not any(k in n for k in ("neuchatel", "biel", "murten", "morat")): continue
    a = next(v for k, v in it["assets"].items() if "esriasciigrid" in k)
    f = "/tmp/z/" + n + ".zip"
    with get(a["href"]) as r, open(f, "wb") as o:
        while (b := r.read(1 << 22)): o.write(b)
    print(n, it["properties"], os.path.getsize(f) // 1000000, "Mo", flush=True)
    T, vus = {}, 0
    with zipfile.ZipFile(f) as z:
        N = [x for x in z.namelist() if x.lower().endswith((".asc", ".txt", ".grd"))]; print(n, len(N), "tuiles", N[:3], [x for x in z.namelist() if x not in N][:5])
        for x in N:
            with z.open(x) as h:
                t = io.TextIOWrapper(h, "ascii", errors="ignore"); H = {}
                L = t.read().split("\n"); s = 0
                try:
                    while L[s].split() and L[s].split()[0][0].isalpha(): k, v = L[s].split()[:2]; H[k.lower()] = float(v); s += 1
                    g = np.array(" ".join(L[s:]).split(), dtype=np.float32); assert len(g) == int(H["ncols"] * H["nrows"])
                except Exception as err: print("IGNORÉ", x, z.getinfo(x).file_size, repr(err), [l[:120] for l in L[:4]]); continue
            nc, nr, cs = int(H["ncols"]), int(H["nrows"]), H["cellsize"]; g = g.reshape(nr, nc)[::-1]
            if vus < 2: print(H); vus += 1
            nd = H.get("nodata_value", -9999); g[(g == nd) | (g < 0) | (g > 2000)] = np.nan
            x0 = H.get("xllcorner", H.get("xllcenter", 0) - cs / 2); y0 = H.get("yllcorner", H.get("yllcenter", 0) - cs / 2)
            T[x] = (x0, y0, cs, g)
    X0 = min(t[0] for t in T.values()); Y0 = min(t[1] for t in T.values()); X0 -= X0 % P; Y0 -= Y0 % P
    X1 = max(t[0] + t[3].shape[1] * t[2] for t in T.values()); Y1 = max(t[1] + t[3].shape[0] * t[2] for t in T.values())
    w, h = int(np.ceil((X1 - X0) / P)), int(np.ceil((Y1 - Y0) / P))
    mx = np.full(h * w, -np.inf); so = np.zeros(h * w); ct = np.zeros(h * w)
    for x0, y0, cs, g in T.values():
        r, c = np.nonzero(~np.isnan(g)); v = g[r, c]
        i = ((y0 + (r + .5) * cs - Y0) // P).astype(int) * w + ((x0 + (c + .5) * cs - X0) // P).astype(int)
        np.maximum.at(mx, i, v); so += np.bincount(i, v, h * w); ct += np.bincount(i, minlength=h * w)
    ok = ct > 0; me = np.where(ok, so / np.maximum(ct, 1), 0)
    e = lambda a: np.where(ok, np.round(a * 100), 0).astype(np.uint16)
    np.savez_compressed("sortie/" + n + ".npz", haut=e(np.where(ok, mx, 0)).reshape(h, w), moy=e(me).reshape(h, w), info=np.array([X0, Y0, P]))
    q = np.percentile(me[ok], [0, 1, 10, 50, 90, 99, 100]); print(n, "grille", w, h, "km2 couverts", ok.sum() * P * P / 1e6, "altitudes", np.round(q, 2), flush=True)
    b = np.histogram(me[ok], bins=np.arange(424, 436, .5)); print([(float(x), int(k)) for k, x in zip(*b)])
