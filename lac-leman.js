/* Données du Léman : ports, balises, webcams, restos, sauvetages, contours. Rangées à part pour alléger app.js. (27 déc. 2026) */
var LACS = window.LACS || {};
LACS.leman = {
  nom: "Léman",
  /* lieux de la carte */
  Z: [["Hermance",46.301,6.243],["Corsier-Port",46.268,6.226],["Genève – Port-Noir / Eaux-Vives",46.222,6.168],["Genève – Pâquis",46.213,6.155],["Genthod",46.257,6.158],["Versoix",46.280,6.165],["Coppet",46.316,6.191],["Nyon",46.381,6.240],["Gland",46.415,6.267],["Yvoire (F)",46.371,6.329],["Rolle",46.454,6.337],["Sciez (F)",46.386,6.371],["Saint-Prex",46.483,6.455],["Thonon (F)",46.409,6.489],["Morges",46.506,6.495],["Préverenges",46.512,6.528],["Saint-Sulpice – Les Pierrettes",46.512,6.560],["Lausanne – Vidy",46.515,6.590],["Évian (F)",46.401,6.589],["Lausanne – Ouchy",46.508,6.627],["Pully",46.507,6.660],["Lutry",46.503,6.687],["Cully",46.488,6.729],["Saint-Saphorin",46.471,6.795],["Saint-Gingolph",46.399,6.806],["Corseaux – La Pichette",46.468,6.808],["Vevey",46.459,6.840],["Le Bouveret",46.392,6.857],["La Tour-de-Peilz",46.453,6.859],["Clarens / Montreux",46.432,6.911],["Territet",46.433,6.925],["Villeneuve",46.399,6.926],["Bellevue – Vengeron",46.249,6.152],["Anières",46.281,6.229],["Collonge-Bellerive",46.252,6.199],["Mies",46.300,6.174],["Céligny",46.351,6.214],["Prangins – Promenthoux",46.394,6.262],["Buchillon",46.460,6.402],["Paudex",46.504,6.671],["Noville – Vieux-Rhône",46.389,6.878],["Chens (F)",46.324,6.258],["Messery (F)",46.354,6.292],["Nernier (F)",46.364,6.304],["Excenevex (F)",46.350,6.358],["Margencel – Séchex (F)",46.367,6.427],["Thonon – Ripaille (F)",46.399,6.496],["Publier – Amphion (F)",46.399,6.534],["Lugrin (F)",46.405,6.655],["Meillerie (F)",46.408,6.723]],
  /* décalage des étiquettes */
  OUT: [[6.155,46.213],[6.158,46.257],[6.165,46.28],[6.191,46.316],[6.24,46.381],[6.267,46.415],[6.337,46.454],[6.455,46.483],[6.495,46.506],[6.627,46.508],[6.687,46.503],[6.729,46.488],[6.84,46.459],[6.911,46.432],[6.926,46.399],[6.857,46.392],[6.806,46.399],[6.71,46.4],[6.59,46.401],[6.489,46.409],[6.371,46.386],[6.329,46.371],[6.243,46.301],[6.226,46.268],[6.168,46.222]],
  /* villes de la carte */
  TOWNS: [["Genève",6.155,46.213,16,"start"],["Nyon",6.24,46.381,-9,"middle"],["Lausanne",6.627,46.508,-9,"middle"],["Vevey",6.84,46.459,-9,"middle"],["Montreux",6.911,46.432,18,"middle"],["Évian",6.589,46.401,18,"middle"],["Thonon",6.489,46.409,18,"middle"]],
  /* contour simple */
  SHORE: [[46.208,6.145],[46.255,6.155],[46.283,6.168],[46.315,6.192],[46.382,6.240],[46.405,6.262],[46.458,6.337],[46.478,6.455],[46.505,6.497],[46.508,6.560],[46.517,6.597],[46.505,6.627],[46.507,6.660],[46.502,6.685],[46.488,6.730],[46.461,6.842],[46.453,6.858],[46.440,6.893],[46.432,6.910],[46.400,6.925],[46.383,6.857],[46.390,6.803],[46.408,6.722],[46.402,6.590],[46.393,6.530],[46.375,6.480],[46.358,6.425],[46.347,6.358],[46.372,6.327],[46.360,6.300],[46.325,6.268],[46.302,6.243],[46.276,6.223],[46.218,6.180],[46.203,6.150]],
  /* sauvetages */
  SISL: [
  { n: "Genève", la: 46.2105, lo: 6.1530, pays: "CH", tel: "022 731 11 82", lieu: "Bains des Pâquis" },
  { n: "Bellevue-Genthod", la: 46.2550, lo: 6.1555, pays: "CH", tel: "022 774 23 28", mail: "bellevue-genthod@sisl.ch", lieu: "Port Gitana", h24: true },
  { n: "Versoix", la: 46.2830, lo: 6.1680, pays: "CH", tel: "022 755 20 20", lieu: "Port du Bourg", h24: true },
  { n: "La Belotte-Bellerive", la: 46.2340, lo: 6.1960, pays: "CH", tel: "022 752 31 00", lieu: "Vésenaz" },
  { n: "Hermance", la: 46.3020, lo: 6.2430, pays: "CH", tel: "022 751 10 08", lieu: "Port d'Hermance" },
  { n: "Coppet", la: 46.3150, lo: 6.1940, pays: "CH" },
  { n: "Nyon", la: 46.3820, lo: 6.2420, pays: "CH", mail: "info@sauvetage-nyon.ch", web: "https://sauvetage-nyon.ch", lieu: "Quai Louis-Bonnard" },
  { n: "Rolle", la: 46.4580, lo: 6.3370, pays: "CH", mail: "rolle@sisl.ch", web: "https://www.sauvetage-rolle.ch" },
  { n: "St-Prex", la: 46.4790, lo: 6.4600, pays: "CH" },
  { n: "Morges", la: 46.5080, lo: 6.4970, pays: "CH", tel: "021 801 43 50", mail: "morges@sisl.ch", web: "https://www.sauvetage-morges.ch", lieu: "Place de la Navigation" },
  { n: "Ouchy", la: 46.5050, lo: 6.6280, pays: "CH", mail: "comite@sauvetage-ouchy.ch", web: "https://sauvetage-ouchy.ch", lieu: "Chemin des Pêcheurs" },
  { n: "Pully", la: 46.5070, lo: 6.6600, pays: "CH" },
  { n: "Lutry", la: 46.5010, lo: 6.6850, pays: "CH", tel: "021 791 44 77", web: "http://sauvetage-lutry.ch" },
  { n: "Villette", la: 46.4970, lo: 6.7090, pays: "CH", mail: "villette@sisl.ch", web: "https://villette.clubdesk.com/sauvetage-villette-sisl/bienvenue/" },
  { n: "Cully", la: 46.4880, lo: 6.7300, pays: "CH", mail: "cully@sisl.ch" },
  { n: "Rivaz", la: 46.4760, lo: 6.7790, pays: "CH" },
  { n: "St-Saphorin", la: 46.4730, lo: 6.7960, pays: "CH" },
  { n: "Vevey-Sentinelle", la: 46.4600, lo: 6.8400, pays: "CH", mail: "vevey-sentinelle@sisl.ch", web: "https://www.sauvetage-vevey-sentinelle.ch", lieu: "Quai Ansermet" },
  { n: "Vevey-Vétéran", la: 46.4620, lo: 6.8470, pays: "CH" },
  { n: "La Tour-de-Peilz", la: 46.4520, lo: 6.8580, pays: "CH" },
  { n: "Clarens", la: 46.4380, lo: 6.8930, pays: "CH" },
  { n: "Montreux", la: 46.4330, lo: 6.9100, pays: "CH", tel: "021 963 75 30", mail: "montreux032@gmail.com", web: "https://www.sauvetage-montreux.ch", lieu: "Quai de Vernex" },
  { n: "Territet", la: 46.4220, lo: 6.9220, pays: "CH" },
  { n: "Villeneuve", la: 46.3970, lo: 6.9270, pays: "CH", web: "https://www.sauvetage-villeneuve.ch" },
  { n: "Le Bouveret", la: 46.3860, lo: 6.8560, pays: "CH" },
  { n: "St-Gingolph", la: 46.3930, lo: 6.8050, pays: "CH", mail: "info@st-gingolph-sisl.com" },
  { n: "Bret-Locum", la: 46.3980, lo: 6.7800, pays: "FR" },
  { n: "Meillerie", la: 46.4070, lo: 6.7230, pays: "FR" },
  { n: "Lugrin-Tourronde", la: 46.4040, lo: 6.6550, pays: "FR" },
  { n: "Évian", la: 46.4020, lo: 6.5900, pays: "FR", tel: "+33 4 50 75 27 09", mail: "evian@sisl.ch", lieu: "Quai Paul-Léger" },
  { n: "Amphion-Publier", la: 46.3990, lo: 6.5280, pays: "FR" },
  { n: "Thonon", la: 46.3760, lo: 6.4800, pays: "FR", mail: "sauvetage.thonon@wanadoo.fr", lieu: "Port de Rives" },
  { n: "Sciez", la: 46.3420, lo: 6.3880, pays: "FR" },
  { n: "Yvoire", la: 46.3720, lo: 6.3260, pays: "FR", tel: "+33 4 50 72 84 86", mail: "secretariat.sauvetage.yvoire@gmail.com", lieu: "Quai Léopold-Thorens" }
],
  /* contour précis */
  LAC_C: [5180,5914,5120,6011,5123,6078,5047,6281,5061,6282,5065,6324,5045,6426,5052,6651,5039,6678,5034,6759,4957,7021,4854,7219,4889,7383,4861,7503,4792,7604,4734,7779,4731,7864,4709,7987,4684,8082,4690,8131,4668,8317,4601,8355,4562,8518,4465,8596,4476,8662,4451,8770,4411,8803,4388,8917,4395,9005,4379,9042,4297,9092,4283,9123,4288,9175,4209,9232,4084,9298,3983,9235,3957,9194,3962,9000,3941,8950,3957,8878,3953,8769,3929,8667,3953,8601,3943,8588,3858,8579,3885,8483,3865,8290,3941,8052,3934,7910,4044,7525,4053,7361,4087,7178,4078,6775,4053,6677,4068,6362,4038,6185,4028,5884,3952,5447,4047,5140,3982,4917,3942,4850,3906,4821,3822,4822,3757,4767,3606,4329,3597,4126,3510,4042,3499,4001,3403,3899,3472,3627,3588,3521,3675,3492,3700,3437,3696,3304,3717,3264,3686,3160,3663,3035,3638,3018,3590,2914,3498,2768,3454,2770,3365,2695,3250,2571,3200,2582,3071,2496,3046,2414,2980,2422,2902,2361,2854,2281,2718,2164,2658,2093,2638,1987,2575,1942,2378,1929,2121,1720,2045,1537,2049,1430,2113,1539,2212,1538,2258,1498,2280,1503,2457,1531,2509,1531,2551,1578,2628,1646,2627,1667,2703,1696,2759,1715,2825,1679,2887,1710,2943,1705,3044,1822,3102,1877,3169,1958,3253,2008,3357,2040,3385,2071,3480,2087,3631,2215,3664,2269,3832,2471,3863,2485,3927,2590,3904,2742,3953,2780,3977,2824,4056,2818,4141,2904,4224,2912,4245,2971,4321,3097,4434,3202,4492,3319,4604,3453,4609,3517,4644,3795,4637,3854,4601,3918,4593,4050,4673,4184,4705,4361,4737,4487,4786,4550,4780,4613,4859,4634,4907,4711,4909,4796,5013,4873,5048,4969,5145,5062,5158,5112,5148,5132,5145,5224,5074,5396,5074,5584,5117,5648,5135,5736,5175,5802,5171,5866],
  /* liste des ports */
  PORTS: [["gen","Genève – Port Noir","Genève","Petit-Lac"],["her","Hermance","Genève","Petit-Lac"],["ver","Versoix – Port Choiseul","Genève","Petit-Lac"],["cop","Coppet","Vaud","Petit-Lac"],["nyo","Nyon","Vaud","Petit-Lac"],
["rol","Rolle","Vaud","Côte vaudoise"],["spx","Saint-Prex","Vaud","Côte vaudoise"],["mor","Morges","Vaud","Côte vaudoise"],["ssu","Saint-Sulpice – Les Pierrettes","Vaud","Côte vaudoise"],["vid","Lausanne – Vidy","Vaud","Côte vaudoise"],["ouc","Lausanne – Ouchy","Vaud","Côte vaudoise"],["pul","Pully","Vaud","Côte vaudoise"],["lut","Lutry","Vaud","Côte vaudoise"],["cul","Cully","Vaud","Côte vaudoise"],
["pic","Corseaux – La Pichette","Vaud","Haut-Lac"],["vev","Vevey","Vaud","Haut-Lac"],["ltp","La Tour-de-Peilz","Vaud","Haut-Lac"],["cla","Montreux – Clarens","Vaud","Haut-Lac"],["vil","Villeneuve","Vaud","Haut-Lac"],["vrh","Noville – Port du Vieux-Rhône","Vaud","Haut-Lac"],["nov","Noville – Chantier naval du Vieux-Rhône","Vaud","Haut-Lac"],["bou","Le Bouveret","Valais","Haut-Lac"],["sgi","Saint-Gingolph","Valais","Haut-Lac"],
["evi","Évian-les-Bains","Haute-Savoie","Rive française"],["tho","Thonon – Port de Rives","Haute-Savoie","Rive française"],["rip","Thonon – Port Ripaille","Haute-Savoie","Rive française"],["yvo","Yvoire","Haute-Savoie","Rive française"],
["gpa","Genève – Pâquis","Genève","Petit-Lac"],["ven","Bellevue – Port du Vengeron","Genève","Petit-Lac"],["gth","Genthod","Genève","Petit-Lac"],["mie","Mies","Vaud","Petit-Lac"],["cel","Céligny","Genève","Petit-Lac"],["pra","Prangins – Promenthoux","Vaud","Petit-Lac"],["ani","Anières","Genève","Petit-Lac"],["cbe","Collonge-Bellerive","Genève","Petit-Lac"],["gla","Gland – La Dullive","Vaud","Côte vaudoise"],["aub","Buchillon – Port de l'Aubonne","Vaud","Côte vaudoise"],["pre","Préverenges","Vaud","Côte vaudoise"],["pau","Paudex","Vaud","Côte vaudoise"],["chn","Chens – Port de Tougues","Haute-Savoie","Rive française"],["mes","Messery","Haute-Savoie","Rive française"],["ner","Nernier","Haute-Savoie","Rive française"],["exc","Excenevex","Haute-Savoie","Rive française"],["sci","Sciez – Port de Sciez","Haute-Savoie","Rive française"],["cou","Sciez – Château de Coudrée","Haute-Savoie","Rive française"],["sec","Margencel – Port de Séchex","Haute-Savoie","Rive française"],["amp","Publier – Amphion","Haute-Savoie","Rive française"],["lug","Lugrin – Tourronde","Haute-Savoie","Rive française"],["mei","Meillerie","Haute-Savoie","Rive française"]],
  /* pompes à eaux noires */
  POMPE: {
  nyo: { ok: 1, t: "à l'entrée nord de la digue centrale" },
  pra: { ok: 1, t: "en libre-service au port des Abériaux, côté intérieur de la digue d'entrée (eaux noires et fond de cale)" },
  ver: { ok: 1, t: "à Port Choiseul, usage offert par le canton (eaux usées et fond de cale)" },
  vid: { ok: 1, t: "gratuite, à côté de la grue" },
  ouc: { ok: 1, t: "gratuite, à côté de la grue" },
  mor: { t: "à l'entrée du port du Petit-Bois, arrêtée de fin novembre à mi-mars" },
  evi: { ok: 1, t: "à côté de la station de carburant, arrêtée de fin octobre à fin mars, embout à prévoir (eaux noires et grises)" },
  rol: { ok: 1, m: 1, t: "en libre-service, avec un ponton dédié" },
  tho: { ok: 1, m: 1, t: "à voir avec le garde-port" }, sci: { ok: 1, m: 1, t: "à voir avec le garde-port" }, yvo: { ok: 1, m: 1, t: "à voir avec le garde-port" }, /* m = signalé par un membre dans le Salon, 27 déc. 2026 */
  bou: { ok: 1, t: "au port" }, ltp: { t: "au port" }, cla: { t: "au port du Basset" }, pic: { t: "au port est" }, gen: { t: "côté Eaux-Vives" }
},
  /* position des ports */
  PGPS: { gen: [46.211, 6.163], her: [46.301, 6.243], ver: [46.283, 6.167], cop: [46.316, 6.193], nyo: [46.381, 6.241], rol: [46.459, 6.339], spx: [46.479, 6.457],
  mor: [46.507, 6.497], ssu: [46.512, 6.560], vid: [46.517, 6.596], ouc: [46.506, 6.627], pul: [46.508, 6.661], lut: [46.503, 6.686], cul: [46.488, 6.731],
  pic: [46.468, 6.808], vev: [46.459, 6.842], ltp: [46.452, 6.858], cla: [46.429, 6.910], vil: [46.398, 6.925], vrh: [46.389, 6.878], nov: [46.393, 6.893], bou: [46.389, 6.857], sgi: [46.398, 6.806],
  evi: [46.402, 6.590], tho: [46.377, 6.484], rip: [46.399, 6.496], yvo: [46.371, 6.327],
  gpa: [46.212, 6.152], ven: [46.249, 6.152], gth: [46.262, 6.159], mie: [46.300, 6.174], cel: [46.351, 6.214], pra: [46.394, 6.262], ani: [46.281, 6.229], cbe: [46.252, 6.199], gla: [46.411, 6.283], aub: [46.460, 6.402], pre: [46.511, 6.529], pau: [46.504, 6.671], chn: [46.324, 6.258], mes: [46.354, 6.292], ner: [46.364, 6.304], exc: [46.350, 6.358], sci: [46.342, 6.385], cou: [46.358, 6.383], sec: [46.367, 6.427], amp: [46.399, 6.534], lug: [46.405, 6.655], mei: [46.408, 6.723] },
  /* zones météo */
  MZC: [[46.25, 6.20], [46.34, 6.24], [46.47, 6.40], [46.50, 6.66], [46.47, 6.80], [46.42, 6.90], [46.39, 6.84], [46.40, 6.55], [46.36, 6.36], [46.44, 6.62]],
  /* balises vent */
  BAL: [
  { id: "gen", n: "Genève – rade", la: 46.212, lo: 6.165, z: "petit" },
  { id: "ver", n: "Versoix – Coppet", la: 46.300, lo: 6.185, z: "petit" },
  { id: "nyo", n: "Nyon", la: 46.380, lo: 6.245, z: "nord" },
  { id: "yvo", n: "Yvoire", la: 46.375, lo: 6.330, z: "sud" },
  { id: "rol", n: "Rolle", la: 46.455, lo: 6.345, z: "nord" },
  { id: "mor", n: "Morges", la: 46.500, lo: 6.500, z: "nord" },
  { id: "tho", n: "Thonon", la: 46.382, lo: 6.478, z: "sud" },
  { id: "lrg", n: "Grand-Lac (large)", la: 46.445, lo: 6.600, z: "large" },
  { id: "ouc", n: "Lausanne – Ouchy", la: 46.502, lo: 6.630, z: "nord" },
  { id: "evi", n: "Évian", la: 46.405, lo: 6.590, z: "sud" },
  { id: "cul", n: "Lutry – Cully", la: 46.488, lo: 6.715, z: "nord" },
  { id: "vev", n: "Vevey", la: 46.455, lo: 6.842, z: "haut" },
  { id: "sgi", n: "Saint-Gingolph", la: 46.398, lo: 6.785, z: "haut" },
  { id: "mon", n: "Montreux", la: 46.438, lo: 6.895, z: "haut" },
  { id: "bou", n: "Le Bouveret", la: 46.388, lo: 6.858, z: "haut" },
  { id: "vil", n: "Villeneuve", la: 46.398, lo: 6.918, z: "haut", hide: 1 }],
  /* lieux de la carte des alertes */
  LKPL: { "Le Bouveret": [46.388, 6.858], "Villeneuve": [46.398, 6.918], "Montreux": [46.438, 6.895], "Saint-Gingolph": [46.398, 6.785], "Vevey": [46.455, 6.842],
  "Genève": [46.212, 6.165], "Nyon": [46.38, 6.245], "Morges": [46.5, 6.5], "Lausanne": [46.502, 6.63], "Grand-Lac": [46.445, 6.6], "Thonon": [46.382, 6.478], "Évian": [46.405, 6.59] },
  /* webcams */
  CAMS: [
  { id: "cologny", n: "Genève – Cologny", d: "Vue sur la rade et le jet d'eau.", la: 46.218, lo: 6.180, u: "https://windy.com/webcams/1697037687", s: "Windy", k: "Vue directe" },
  { id: "geneve", n: "Genève – rade", d: "Panoramas 360° de la Société Nautique et de la plage du Vengeron.", la: 46.205, lo: 6.152, dx: -14, u: "https://www.windfinder.com/webcams/geneve", s: "Windfinder", k: "Page de webcams" },
  { id: "versoix", n: "Versoix", d: "Webcams autour de Versoix et du Petit-Lac.", la: 46.283, lo: 6.168, u: "https://en.windfinder.com/webcams/versoix_lac_leman", s: "Windfinder", k: "Page de webcams" },
  { id: "coppet", n: "Coppet & Nyon", d: "Panoramas 360° de Coppet et de Nyon.", la: 46.330, lo: 6.205, u: "https://en.windfinder.com/webcams/celigny_lac_leman", s: "Windfinder", k: "Page de webcams" },
  { id: "stcergue", n: "Saint-Cergue (hauteur)", d: "Vue en hauteur sur le lac, au-dessus de Nyon.", la: 46.446, lo: 6.158, u: "https://www.windy.com/webcams/1357314208", s: "Windy", k: "Vue directe" },
  { id: "stprex", n: "Saint-Prex", d: "Vue sud-est sur le lac et les Alpes françaises.", la: 46.478, lo: 6.455, u: "https://windy.com/webcams/1551967599", s: "Windy", k: "Vue directe" },
  { id: "lausanne", n: "Lausanne", d: "Vue sur la ville, la cathédrale et le lac.", la: 46.522, lo: 6.632, u: "https://www.snow-online.com/webcam/lausanne--lac-leman.htm", s: "Snow-Online", k: "Vue directe" },
  { id: "lutry", n: "Lutry", d: "Vue sur le lac depuis Lutry.", la: 46.502, lo: 6.685, u: "https://windy.com/webcams/1697035085", s: "Windy", k: "Vue directe" },
  { id: "cully", n: "Bourg-en-Lavaux (Cully)", d: "Vue plein sud sur le lac depuis Lavaux.", la: 46.488, lo: 6.732, u: "https://windy.com/webcams/1252954428", s: "Windy", k: "Vue directe" },
  { id: "vevey", n: "Vevey & La Tour-de-Peilz", d: "Panoramas 360° de Vevey, Chexbres et La Tour-de-Peilz.", la: 46.461, lo: 6.842, u: "https://www.windfinder.com/webcams/vevey", s: "Windfinder", k: "Page de webcams" },
  { id: "montreux", n: "Montreux", d: "Panoramas 360° de Montreux et des Rochers-de-Naye.", la: 46.432, lo: 6.910, u: "https://www.windfinder.com/webcams/montreux", s: "Windfinder", k: "Page de webcams" },
  { id: "thonon", n: "Thonon – Port de Rives", d: "Vue sur le port de Rives. Webcams d'Évian à proximité sur la même page.", la: 46.377, lo: 6.478, u: "https://www.windy.com/webcams/1759008664", s: "Windy", k: "Vue directe" },
  { id: "sciez", n: "Sciez & Excenevex", d: "Webcams autour de Sciez, dont la plage d'Excenevex.", la: 46.347, lo: 6.358, u: "https://www.windfinder.com/webcams/sciez", s: "Windfinder", k: "Page de webcams" }],
  /* position des ports sur la carte */
  PORTXY: { gen: [46.212, 6.165], her: [46.302, 6.243], ver: [46.283, 6.168], cop: [46.315, 6.192], nyo: [46.382, 6.240], rol: [46.458, 6.337], spx: [46.478, 6.455], mor: [46.505, 6.497], ssu: [46.508, 6.560], vid: [46.517, 6.597], ouc: [46.505, 6.627], pul: [46.507, 6.660], lut: [46.502, 6.685], cul: [46.488, 6.730], vev: [46.461, 6.842], ltp: [46.453, 6.858], cla: [46.440, 6.893], vil: [46.400, 6.925], nov: [46.390, 6.890], bou: [46.383, 6.857], sgi: [46.390, 6.803], evi: [46.402, 6.590], tho: [46.377, 6.478], yvo: [46.372, 6.327] },
  /* restos */
  RESTOS: [
  { id: "plage-ev", n: "Restaurant de la Plage & Buvette", l: "Genève – Eaux-Vives", r: "CH", a: "", la: 46.211, lo: 6.168, d: "Sur pilotis au bout de la plage des Eaux-Vives, avec vue sur le jet d'eau, la rade et le nouveau port." },
  { id: "belotte", n: "La Belotte", l: "Vésenaz (Genève)", r: "CH", a: "", la: 46.238, lo: 6.196, d: "Filets de perche du Léman à la minute selon arrivage, raclette au poêlon quand il fait frais." },
  { id: "gitana", n: "Auberge Port-Gitana", l: "Bellevue (Genève)", r: "CH", a: "", la: 46.255, lo: 6.157, d: "Hôtel-restaurant au calme sur la rive, avec accès direct à la plage." },
  { id: "petitlac", n: "Le Petit-Lac", l: "Corsier-Port (Genève)", r: "CH", a: "port", la: 46.268, lo: 6.226, d: "Sur le port de Corsier, pour l'un des plus beaux couchers de soleil de la région." },
  { id: "pavillon", n: "Le Pavillon", l: "Versoix", r: "CH", a: "ponton", la: 46.283, lo: 6.170, d: "Ambiance Riviera, avec un ponton qui accueille jusqu'à 6 bateaux." },
  { id: "3jetees", n: "Plage des Trois-Jetées", l: "Nyon", r: "CH", a: "ponton", la: 46.384, lo: 6.243, d: "Service à l'emporter pensé pour les navigateurs : on s'amarre, on commande, on repart." },
  { id: "sechex", n: "Le Léman", l: "Port de Séchex, Margencel", r: "FR", a: "ponton", la: 46.381, lo: 6.425, d: "Pêche du jour au gré des filets. Ponton privé pour les bateaux, débarcadère CGN à 300 m." },
  { id: "pecheurs", n: "Restaurant-Plage Les Pêcheurs", l: "Sciez", r: "FR", a: "ponton", la: 46.352, lo: 6.395, d: "Une institution depuis 1964, les pieds dans l'eau sous les platanes. Deux pontons privés ; réservation conseillée." },
  { id: "chaletport", n: "Le Chalet du Port", l: "Sciez", r: "FR", a: "port", la: 46.346, lo: 6.380, d: "Sur le port de Sciez : féra, perche et terrasse avec vue sur le lac. Aire de jeux pour les enfants." }],
  /* places visiteurs */
  PLACES: [["geneve",46.21,6.16,"CH"],["versoix",46.283,6.17,"CH"],["coppet",46.316,6.192,"CH"],["nyon",46.382,6.24,"CH"],["rolle",46.458,6.337,"CH"],["prex",46.48,6.455,"CH"],["morges",46.506,6.497,"CH"],["lausanne",46.507,6.627,"CH"],["ouchy",46.505,6.627,"CH"],["pully",46.507,6.66,"CH"],["lutry",46.502,6.685,"CH"],["cully",46.488,6.73,"CH"],["vevey",46.461,6.842,"CH"],["peilz",46.453,6.858,"CH"],["montreux",46.432,6.91,"CH"],["clarens",46.44,6.893,"CH"],["villeneuve",46.4,6.925,"CH"],["bouveret",46.386,6.856,"CH"],["gingolph",46.392,6.805,"CH"],["evian",46.402,6.59,"FR"],["thonon",46.376,6.48,"FR"],["yvoire",46.372,6.327,"FR"],["sciez",46.35,6.39,"FR"],["excenevex",46.347,6.358,"FR"],["hermance",46.302,6.243,"CH"],["meillerie",46.408,6.722,"FR"]],
  /* cadre de la carte */
  LEMAN_B: [[46.2, 6.14], [46.52, 6.94]],
  /* limites de la carte */
  LEMAN_MAX: [[46.05, 5.85], [46.68, 7.2]]
};
/* lac affiché : le Léman, sauf si un autre lac est choisi et chargé */
var LAC_ID = window.NC_LAC && LACS[window.NC_LAC] ? window.NC_LAC : "leman", LAC_BOITE = LACS[LAC_ID];
