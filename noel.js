/* Nauticonnect – habillage de Noël : le phare devient sapin de lumière (jusqu'au 25 décembre compris).
   Aperçu hors période : ?noel=1 (et ?noel=0 pour annuler). */
(function () {
  var d = new Date(), force = null, de = false;
  try {
    var q = new URLSearchParams(location.search).get("noel");
    if (q === "1") localStorage.setItem("nc-noel", "1");
    if (q === "0") localStorage.removeItem("nc-noel");
    force = localStorage.getItem("nc-noel"); de = localStorage.getItem("nc-lang") === "de";
  } catch (e) {}
  if (!(d.getMonth() === 11 && d.getDate() <= 25) && force !== "1") return;
  var calme = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var MOT = de ? "Frohe Weihnachten" : "Joyeux Noël", R = document.documentElement;
  R.classList.add("noel");

  function ampoule(x, y, r, i) {
    return '<g class="nl" style="animation-delay:-' + (i * 0.37 % 2.6).toFixed(2) + 's"><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r * 3 + '" fill="#F6D58E" opacity=".18"/><circle cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="' + r + '" fill="#FFE9B0"/></g>';
  }
  /* neige fine en trois profondeurs, arrêtée dès qu'elle n'est plus visible */
  function neige(boite, avant, dens) {
    var c = document.createElement("canvas"), x = c.getContext("2d"), W, H, k = Math.min(devicePixelRatio || 1, 2), f = [], vu = true, on = false;
    c.className = "noel-neige"; c.setAttribute("aria-hidden", "true"); boite.insertBefore(c, avant);
    function neuf(p) { var z = Math.random(); z *= z; return { x: Math.random() * W, y: p ? Math.random() * H : -4, r: 0.6 + z * 2, v: 0.2 + z * 0.8, o: Math.random() * 6.28, a: 0.25 + z * 0.6 }; }
    function taille() { W = boite.clientWidth; H = boite.clientHeight; c.width = W * k; c.height = H * k; var n = Math.round(Math.min(80, W * H / dens)); while (f.length < n) f.push(neuf(true)); f.length = n; dessine(); }
    function dessine() { x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H); x.fillStyle = "#fff"; f.forEach(function (s) { x.globalAlpha = s.a; x.beginPath(); x.arc(s.x, s.y, s.r, 0, 6.283); x.fill(); }); }
    function tour() { if (!vu || document.hidden || !c.offsetParent && !c.getClientRects().length) { on = false; return; } f.forEach(function (s, i) { s.o += 0.01; s.y += s.v; s.x += Math.sin(s.o) * 0.25; if (s.y > H + 4) f[i] = neuf(false); }); dessine(); requestAnimationFrame(tour); }
    function go() { if (!on && !calme) { on = true; requestAnimationFrame(tour); } }
    if (window.ResizeObserver) new ResizeObserver(function () { taille(); go(); }).observe(boite); else taille();
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { vu = e[0].isIntersecting; if (vu) go(); }).observe(boite);
    document.addEventListener("visibilitychange", go); taille(); go();
  }

  /* 1. écran du phare : guirlandes tendues comme un grand pavois */
  var i = document.getElementById("ncIntro"), s = i && i.querySelector("svg");
  if (s) {
    var h = "", n = 0;
    [-104, -72, -42, 42, 72, 104].forEach(function (dx) {
      var x2 = 150 + dx, y2 = 176 - Math.abs(dx) * 0.06, mx = 150 + dx * 0.36, my = 120;
      h += '<path d="M150 30 Q' + mx + " " + my + " " + x2 + " " + y2 + '" fill="none" stroke="#F6D58E" stroke-opacity=".35" stroke-width=".8"/>';
      var N = 9;
      for (var j = 1; j <= N; j++) { var t = j / N, u = 1 - t; h += ampoule(u * u * 150 + 2 * u * t * mx + t * t * x2, u * u * 30 + 2 * u * t * my + t * t * y2, 1.7, n++ * 1.7); }
    });
    h += '<g class="nstar"><circle cx="150" cy="20" r="20" fill="#F6D58E" opacity=".16"/><path d="M150 2 L153 17 L166 20 L153 23 L150 38 L147 23 L134 20 L147 17 Z" fill="#FFE9B0"/></g>';
    var g = document.createElementNS("http://www.w3.org/2000/svg", "g"); g.innerHTML = h; s.appendChild(g);
    var m = document.createElement("div"); m.className = "noel-mot"; m.textContent = MOT; i.appendChild(m);
    neige(i, i.firstChild, 5200);
  }
  /* 2. écran d'entrée : neige discrète derrière le texte */
  var n2 = document.getElementById("ncEntry"); if (n2) neige(n2, n2.querySelector(".nce-in"), 6500);

  /* 3. accueil : bandeau de nuit, guirlande dorée et vœux */
  function accueil() {
    var a = document.getElementById("hero"); if (!a || a.querySelector(".noel-ligne")) return;
    var p = document.createElement("div"); p.className = "noel-ligne";
    p.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1 L13.8 10.2 L23 12 L13.8 13.8 L12 23 L10.2 13.8 L1 12 L10.2 10.2 Z"/></svg><span>' + MOT + (de ? " am Léman" : " sur le Léman") + "</span>";
    a.querySelector(".hero-in").appendChild(p);
    var w = 390, b = "", z = 0;
    for (var o = 0; o < 3; o++) for (var j = 0; j < 7; j++) { var t = (j + .5) / 7; b += ampoule(o * 130 + t * 130, 4 + 4 * 13 * t * (1 - t), 1.8, z++ * 1.7); }
    var e = document.createElement("div"); e.className = "noel-fil"; e.setAttribute("aria-hidden", "true");
    e.innerHTML = '<svg viewBox="0 0 ' + w + ' 24"><path d="M0 4 Q65 30 130 4 Q195 30 260 4 Q325 30 390 4" fill="none" stroke="#F6D58E" stroke-opacity=".45" stroke-width=".9"/>' + b + "</svg>";
    a.appendChild(e); neige(a, a.querySelector(".hero-in"), 1500);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", accueil); else accueil();
})();
