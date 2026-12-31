/* Nauticonnect – Nouvel An : feux d'artifice au phare, compte à rebours puis vœux sur l'accueil.
   Du 31 décembre au 2 janvier compris. Aperçu : ?an=1 (et ?an=0 pour annuler). */
(function () {
  var d = new Date(), m = d.getMonth(), j = d.getDate(), force = null, de = false;
  try {
    var q = new URLSearchParams(location.search).get("an");
    if (q === "1") localStorage.setItem("nc-an", "1");
    if (q === "0") localStorage.removeItem("nc-an");
    force = localStorage.getItem("nc-an"); de = localStorage.getItem("nc-lang") === "de";
  } catch (e) {}
  if (!((m === 11 && j === 31) || (m === 0 && j <= 2)) && force !== "1") return;
  var calme = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var AN = m === 0 ? d.getFullYear() : d.getFullYear() + 1, MINUIT = new Date(AN, 0, 1).getTime();
  var VOEU = de ? "Gutes neues Jahr " + AN : "Bonne année " + AN;
  document.documentElement.classList.add("nouvelan");

  /* feux d'artifice fins (or, argent) ; o.eau = hauteur du lac pour le reflet (en part de la boîte) */
  function feux(boite, avant, o) {
    var c = document.createElement("canvas"), x = c.getContext("2d"), k = Math.min(devicePixelRatio || 1, 2), W, H, F = [], on = false, vu = true, fin = o.duree ? Date.now() + o.duree : 0, prochain = 0;
    c.className = "an-feux"; c.setAttribute("aria-hidden", "true"); boite.insertBefore(c, avant);
    function taille() { W = boite.clientWidth; H = boite.clientHeight; c.width = W * k; c.height = H * k; }
    function tire(px, py, r, age) {
      var n = 34, t = [], g = Math.random() < .6 ? "255,226,160" : "226,236,248";
      for (var i = 0; i < n; i++) { var a = i / n * 6.283 + Math.random() * .1, v = r * (i % 2 ? 1 : .62) * (.9 + Math.random() * .15); t.push([Math.cos(a) * v, Math.sin(a) * v]); }
      F.push({ x: px, y: py, t: t, g: g, n: performance.now() - (age || 0) });
    }
    function hasard() { tire(W * (.12 + Math.random() * .76), H * (o.haut[0] + Math.random() * (o.haut[1] - o.haut[0])), o.r * (.7 + Math.random() * .5)); }
    function trace(f, p, miroir) {
      var e = 1 - Math.pow(1 - p, 3), e0 = 1 - Math.pow(1 - Math.max(0, p - .16), 3), al = (p < .55 ? 1 : (1 - p) / .45) * (miroir ? .16 : 1), eau = H * (o.eau || 1), ch = p * p * o.r * .3;
      x.strokeStyle = x.fillStyle = "rgba(" + f.g + "," + al.toFixed(3) + ")"; x.lineWidth = 1.1;
      f.t.forEach(function (v) {
        var y1 = f.y + v[1] * e0 + ch * .7, y2 = f.y + v[1] * e + ch;
        if (miroir) { y1 = eau + (eau - y1) * .13; y2 = eau + (eau - y2) * .13; }
        x.beginPath(); x.moveTo(f.x + v[0] * e0, y1); x.lineTo(f.x + v[0] * e, y2); x.stroke();
        if (!miroir) { x.beginPath(); x.arc(f.x + v[0] * e, y2, 1.3, 0, 6.283); x.fill(); }
      });
    }
    function dessine(t) {
      x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, W, H);
      F = F.filter(function (f) { return t - f.n < 1900; });
      F.forEach(function (f) { var p = Math.max(0, (t - f.n) / 1900); if (o.eau) trace(f, p, true); trace(f, p, false); });
    }
    function tour(t) {
      if (!vu || document.hidden || !c.getClientRects().length) { on = false; return; }
      if (fin && Date.now() > fin && !F.length) { c.remove(); on = false; return; }
      if (t > prochain && !(fin && Date.now() > fin)) { hasard(); prochain = t + o.pause * (.6 + Math.random() * .8); }
      dessine(t); requestAnimationFrame(tour);
    }
    function go() { if (!on && !calme && c.isConnected) { on = true; requestAnimationFrame(tour); } }
    function depart() { F = []; (o.debut || []).forEach(function (b) { tire(W * b[0], H * b[1], o.r * b[2], b[3]); }); dessine(performance.now()); }
    taille(); depart();
    if (window.ResizeObserver) new ResizeObserver(function () { if (boite.clientWidth !== W || boite.clientHeight !== H) { taille(); if (calme) depart(); } go(); }).observe(boite);
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { vu = e[0].isIntersecting; if (vu) go(); }).observe(boite);
    document.addEventListener("visibilitychange", go); go();
  }

  /* 1. écran du phare */
  var i = document.getElementById("ncIntro");
  if (i) {
    var mo = document.createElement("div"); mo.className = "an-mot"; mo.textContent = Date.now() >= MINUIT ? VOEU : de ? "Guten Rutsch" : "Bon réveillon"; i.appendChild(mo);
    feux(i, i.firstChild, { r: 78, pause: 480, haut: [.08, .3], eau: .53, debut: [[.24, .17, 1, 700], [.78, .13, .85, 420], [.56, .07, .55, 950]] });
  }
  /* 2. écran d'entrée : feux espacés, derrière le texte */
  var n = document.getElementById("ncEntry");
  if (n) feux(n, n.querySelector(".nce-in"), { r: 46, pause: 900, haut: [.6, .68], debut: [[.22, .62, .8, 700], [.5, .66, .7, 500]] });

  /* 3. accueil : compte à rebours, puis vœux à minuit pile */
  function accueil() {
    var a = document.getElementById("hero"); if (!a || a.querySelector(".an-ligne")) return;
    var p = document.createElement("div"), fete = null; p.className = "an-ligne"; p.setAttribute("data-nt", "");
    a.querySelector(".hero-in").appendChild(p);
    function bandeau(duree) { feux(a, a.querySelector(".hero-in"), { r: 34, pause: duree ? 260 : 1500, haut: [.2, .75], duree: duree, debut: [[.13, .68, .9, 600], [.88, .6, 1, 750]] }); }
    function deux(v) { return (v < 10 ? "0" : "") + v; }
    function maj() {
      var r = Math.ceil((MINUIT - Date.now()) / 1000), av = r > 0;
      if (av) {
        var h = Math.floor(r / 3600), mi = Math.floor(r % 3600 / 60), s = r % 60;
        p.innerHTML = "<span>" + AN + (de ? " in " : " dans ") + "</span><b>" + (h ? h + " h " : "") + (h || mi ? (h ? deux(mi) : mi) + " min " + deux(s) : s) + " s" + "</b>";
        setTimeout(maj, (MINUIT - Date.now()) % 1000 + 15); /* pile à chaque seconde */
      } else {
        p.innerHTML = "<b>" + VOEU + "</b><span>" + (de ? " am Léman" : " sur le Léman") + "</span>";
        if (fete === true) { bandeau(20000); if (mo) mo.textContent = VOEU; }
      }
      fete = av;
    }
    maj(); bandeau(0);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", accueil); else accueil();
})();
