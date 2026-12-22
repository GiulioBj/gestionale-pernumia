// Stima dell'arrivo delle piene, riportata dal gestionale originale (stessi risultati sugli stessi dati).
// Le stazioni di un fiume sono in fila da monte a valle. Quando una sale, si stima quando e di
// quanto salirà quella dopo. Si lavora sulle variazioni, perché ogni idrometro ha il suo zero.
// È indicativa: non è un modello idraulico e non vede affluenti, manovre e rotture.
//
// Le serie sono liste di [istante in ms, metri].

const PASSO = 10 * 60e3, ORA = 3600e3;
const RITARDO_MAX = 24 * 6, CORRELAZIONE_MIN = 0.6, PUNTI_MIN = 60;
const VARIAZIONE_MIN = 0.01; // m: sotto, il fiume è fermo e la stima non è affidabile
const SALITA_MIN = 0.10;     // m: sotto, a monte non c'è un'onda
const FINESTRA_ORE = 12;

function campiona(serie, t0, t1) {
  const valori = [];
  let j = 0;
  for (let t = t0; t <= t1; t += PASSO) {
    while (j < serie.length - 2 && serie[j + 1][0] < t) j++;
    const a = serie[j], b = serie[j + 1];
    valori.push(!b || t < a[0] || t > b[0] || b[0] - a[0] > 2 * ORA ? null : a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0] || 1));
  }
  return valori;
}

const variazioni = (v) => v.map((x, i) => (i >= 6 && x !== null && v[i - 6] !== null ? x - v[i - 6] : null));

function correlazione(x, y) {
  let n = 0, sx = 0, sy = 0;
  for (let i = 0; i < x.length; i++) if (x[i] !== null && y[i] !== null) { n++; sx += x[i]; sy += y[i]; }
  if (n < PUNTI_MIN) return null;
  const mx = sx / n, my = sy / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < x.length; i++) {
    if (x[i] === null || y[i] === null) continue;
    sxy += (x[i] - mx) * (y[i] - my);
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
  }
  if (Math.sqrt(sxx / n) < VARIAZIONE_MIN || Math.sqrt(syy / n) < VARIAZIONE_MIN) return null;
  return sxy / Math.sqrt(sxx * syy);
}

const fine = (serie) => serie[serie.length - 1];

// Ore con cui le variazioni di monte si ritrovano a valle: il ritardo che le rende più simili.
export function stimaRitardo(monte, valle) {
  if (monte.length < 20 || valle.length < 20) return null;
  const t0 = Math.max(monte[0][0], valle[0][0]), t1 = Math.min(fine(monte)[0], fine(valle)[0]);
  if (t1 - t0 < 12 * ORA) return null;
  const m = variazioni(campiona(monte, t0, t1)), d = variazioni(campiona(valle, t0, t1));
  let migliore = null;
  for (let L = 0; L <= RITARDO_MAX; L += 3) {
    const r = correlazione(m.slice(0, m.length - L), d.slice(L));
    if (r !== null && (!migliore || r > migliore.r)) migliore = { L, r };
  }
  if (!migliore || migliore.r < CORRELAZIONE_MIN) return null;
  return { ore: Math.round(((migliore.L * PASSO) / ORA) * 2) / 2, correlazione: Math.round(migliore.r * 100) / 100 };
}

export function superata(v, s) {
  if (s.elevata !== null && v > s.elevata) return 3;
  if (s.moderata !== null && v > s.moderata) return 2;
  if (s.ordinaria !== null && v >= s.ordinaria) return 1;
  return 0;
}

function onda(monte, valle, ritardo, adesso) {
  const finestra = monte.serie.filter((p) => p[0] >= adesso - FINESTRA_ORE * ORA);
  if (finestra.length < 6 || valle.serie.length < 2) return null;
  // la salita parte dal minimo della finestra e arriva al massimo che lo segue
  let iMin = 0, iMax = 0;
  finestra.forEach((p, i) => { if (p[1] < finestra[iMin][1]) iMin = i; });
  const dopo = finestra.slice(iMin);
  dopo.forEach((p, i) => { if (p[1] >= dopo[iMax][1]) iMax = i; });
  const partenza = dopo[0], picco = dopo[iMax], salita = picco[1] - partenza[1];
  if (salita < SALITA_MIN) return null;

  const lag = ritardo.ore * ORA, u = fine(valle.serie);
  // livello di valle quando l'onda è partita, se è già passata di lì; altrimenti quello attuale
  const base = partenza[0] + lag <= u[0] ? campiona(valle.serie, partenza[0] + lag, partenza[0] + lag)[0] : u[1];
  const atteso = (base ?? u[1]) + salita, arrivo = picco[0] + lag;
  if (adesso > arrivo + Math.max(1, ritardo.ore * 0.5) * ORA) return null; // è già transitata
  const aumento = atteso - u[1];
  if (aumento < 0.05) return { stato: "arrivata", da: monte.nome, salita_monte: salita };
  return {
    stato: "in_arrivo", da: monte.nome, da_id: monte.id, salita_monte: salita,
    monte_in_salita: picco[0] >= fine(monte.serie)[0] - ORA / 2,
    tra_ore: Math.max(0, (arrivo - adesso) / ORA), arrivo, aumento_atteso: aumento, livello_previsto: atteso,
    allerta_prevista: superata(atteso, valle.soglie), scarto: ritardo.scarto || 0
  };
}

// Senza una misura, le ore si ricavano dalla distanza: linea d'aria più 40% per le curve, a 4,3 km/h.
// È un ordine di grandezza, quindi porta con sé uno scarto del 40%.
export function daDistanza(monte, valle) {
  const km = Math.hypot((monte.lat - valle.lat) * 111.2, (monte.lon - valle.lon) * 78.3);
  const ore = Math.max(0.5, Math.round(((km * 1.4) / 4.3) * 2) / 2);
  return { ore, fonte: "distanza", scarto: ore * 0.4 };
}

// stazioni: id, nome, fiume, ordine, serie, soglie, lat, lon, vecchia, e facoltative
// ore_monte (scritte a mano) e ritardo (calcolato in una piena passata).
export function calcolaPiene(stazioni, adesso = Date.now(), { distanza = true } = {}) {
  const fiumi = new Map(), esito = {};
  for (const s of stazioni) if (s.fiume) fiumi.set(s.fiume, [...(fiumi.get(s.fiume) || []), s]);
  for (const lista of fiumi.values()) {
    lista.sort((a, b) => (a.ordine ?? 0) - (b.ordine ?? 0));
    lista.forEach((valle, i) => {
      const monte = lista[i - 1] || null, e = (esito[valle.id] = { monte, valle: lista[i + 1] || null, ritardo: null, onda: null });
      if (!monte) return;
      if (valle.ore_monte != null) e.ritardo = { ore: valle.ore_monte, fonte: "manuale" };
      else {
        const stima = stimaRitardo(monte.serie, valle.serie);
        e.ritardo = stima ? { ...stima, fonte: "calcolato" }
          : valle.ritardo != null ? { ore: valle.ritardo, fonte: "storico" }
          : distanza ? daDistanza(monte, valle) : null;
      }
      if (!e.ritardo || monte.vecchia || valle.vecchia) return;
      e.onda = onda(monte, valle, e.ritardo, adesso);
      // l'onda attesa alla stazione sopra prosegue fin qui
      const sopra = esito[monte.id].onda;
      if (sopra?.stato === "in_arrivo" && e.onda?.stato !== "in_arrivo") {
        const atteso = fine(valle.serie)[1] + sopra.aumento_atteso;
        e.onda = {
          ...sopra, tra_ore: sopra.tra_ore + e.ritardo.ore, arrivo: sopra.arrivo + e.ritardo.ore * ORA, livello_previsto: atteso,
          allerta_prevista: superata(atteso, valle.soglie), scarto: sopra.scarto + (e.ritardo.scarto || 0), indiretta: true
        };
      }
    });
  }
  return esito;
}
