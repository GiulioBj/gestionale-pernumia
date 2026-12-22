// IdroMonitor, fiumi e pioggia: lettura dei dati e calcoli. Stesse regole del gestionale originale.

export const LIVELLI = {
  3: { nome: "Soglia elevata", classe: "l3" },
  2: { nome: "Soglia moderata", classe: "l2" },
  1: { nome: "Soglia ordinaria", classe: "l1" },
  0: { nome: "Nella norma", classe: "l0" },
  "-1": { nome: "Dato vecchio", classe: "ln" }
};

export const TRE_ORE = 3 * 3600e3;
const API = "https://api.arpa.veneto.it/REST/v1/meteo_meteogrammi_tabella?codseqst=";

let dati = null;

export const ultimo = (s) => s.serie[s.serie.length - 1] || null;

export const vecchio = (s, ora = Date.now()) => !ultimo(s) || ora - ultimo(s)[0] > TRE_ORE;

export function livello(s, ora = Date.now()) {
  if (vecchio(s, ora)) return -1;
  const v = ultimo(s)[1], { ordinaria: o, moderata: m, elevata: e } = s.soglie;
  if (e !== null && v > e) return 3;
  if (m !== null && v > m) return 2;
  if (o !== null && v >= o) return 1;
  return 0;
}

// metri in un'ora, rispetto alla misura di almeno un'ora prima
export function variazione(serie) {
  if (serie.length < 2) return null;
  const u = serie[serie.length - 1];
  const p = serie.findLast((x) => x[0] <= u[0] - 3600e3) || serie[0];
  const ore = (u[0] - p[0]) / 3600e3;
  return ore < 0.25 ? null : (u[1] - p[1]) / ore;
}

// Gli orari di ARPAV sono in ora italiana e senza fuso.
export function msItalia(testo) {
  if (/(Z|[+-]\d\d:?\d\d)$/.test(testo)) return Date.parse(testo);
  const finto = Date.parse(testo + "Z");
  const scarto = (t) => Date.parse(new Date(t).toLocaleString("sv-SE", { timeZone: "Europe/Rome" }).replace(" ", "T") + "Z") - t;
  return finto - scarto(finto - scarto(finto));
}

// Alcune stazioni hanno due idrometri con zeri diversi: si tiene quello con più misure,
// perché mescolarli darebbe salti di metri che non esistono.
export function serieDaApi(json) {
  const sensori = new Map();
  for (const x of Array.isArray(json?.data) ? json.data : []) {
    if (x?.tipo !== "LIDRO" || x.valore === null || x.valore === "") continue;
    const p = [msItalia(String(x.dataora)), Number(String(x.valore).replace(",", "."))];
    if (!p.every(Number.isFinite)) continue;
    const chiave = `${x.codice}|${x.nome_sensore}`;
    sensori.set(chiave, [...(sensori.get(chiave) || []), p]);
  }
  const serie = [...sensori.values()].reduce((a, b) => (b.length > a.length ? b : a), []).sort((a, b) => a[0] - b[0]);
  return new Set(serie.map((p) => p[0])).size === serie.length ? serie : [];
}

const ORA = 3600e3;

// Millimetri ora per ora nelle ultime 48 ore; ARPAV dà la pioggia caduta ogni 5 minuti.
export function pioggiaDaApi(json) {
  const punti = new Map();
  for (const x of Array.isArray(json?.data) ? json.data : []) {
    if (x?.tipo !== "PREC" || x.valore === null || x.valore === "") continue;
    const t = msItalia(String(x.dataora)), v = Number(String(x.valore).replace(",", "."));
    if (Number.isFinite(t) && Number.isFinite(v)) punti.set(t, v);
  }
  if (!punti.size) return null;
  const fine = Math.max(...punti.keys()), ore = Array(48).fill(0);
  punti.forEach((v, t) => { const i = Math.floor((fine - t) / ORA); if (i < 48) ore[47 - i] += v; });
  return { fine, ore: ore.map((v) => Math.round(v * 10) / 10) };
}

export const caduta = (p, ore) => Math.round(p.ore.slice(-ore).reduce((a, b) => a + b, 0) * 10) / 10;

export const PIOGGE = {
  3: { nome: "Molto forte", classe: "l3" }, 2: { nome: "Forte", classe: "l2" }, 1: { nome: "Moderata", classe: "l1" },
  0: { nome: "Debole o assente", classe: "l0" }, "-1": { nome: "Dato vecchio", classe: "ln" }
};

// intensità nell'ultima ora misurata
export function intensita(p, ora = Date.now()) {
  if (ora - p.fine > TRE_ORE) return -1;
  const mm = caduta(p, 1);
  return mm >= 30 ? 3 : mm >= 10 ? 2 : mm >= 2.5 ? 1 : 0;
}

const PERNUMIA = [45.2641, 11.7983];
const distanza = (s) => Math.hypot((s.lat - PERNUMIA[0]) * 111.2, (s.lon - PERNUMIA[1]) * 78.3);

async function chiedi(id) {
  const r = await fetch(API + id, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error("ARPAV non risponde.");
  return r.json();
}

async function aggiornaFiume(s) {
  const serie = serieDaApi(await chiedi(s.id)).filter((p) => p[0] > Date.now() - 72 * ORA);
  if (serie.length) s.serie = serie;
}

async function aggiornaPioggia(p) {
  Object.assign(p, pioggiaDaApi(await chiedi(p.id)) || {});
}

// Si parte dal file pubblicato con il sito. Se ha più di 20 minuti, o si preme Aggiorna, si leggono
// le misure direttamente da ARPAV (che lo permette ai siti esterni). Chi non risponde tiene il dato
// del file, con la sua ora in vista.
export async function leggiIdro(forza = false) {
  if (dati && !forza && Date.now() - dati.letto < 10 * 60e3) return dati;
  const r = await fetch("dati/idro.json", { cache: "no-cache" });
  if (!r.ok) throw new Error("Non riesco a leggere i dati di IdroMonitor.");
  const nuovi = await r.json();
  // un aggiornamento non riuscito non deve far tornare indietro a dati più vecchi di quelli già letti
  for (const s of nuovi.stazioni) {
    const prima = dati?.stazioni.find((x) => x.id === s.id);
    if (prima && ultimo(prima)?.[0] > (ultimo(s)?.[0] ?? 0)) s.serie = prima.serie;
  }
  for (const p of nuovi.piogge) {
    const prima = dati?.piogge.find((x) => x.id === p.id);
    if (prima?.fine > p.fine) Object.assign(p, { fine: prima.fine, ore: prima.ore });
  }
  const limite = Date.now() - 20 * 60e3;
  if (forza || nuovi.stazioni.some((s) => !ultimo(s) || ultimo(s)[0] < limite)) {
    await Promise.allSettled([...nuovi.stazioni.map(aggiornaFiume), ...nuovi.piogge.map(aggiornaPioggia)]);
  }
  // prima chi ha superato una soglia, poi i più vicini a Pernumia
  nuovi.stazioni.sort((a, b) => livello(b) - livello(a) || distanza(a) - distanza(b));
  nuovi.piogge.sort((a, b) => intensita(b) - intensita(a) || a.km - b.km);
  nuovi.stazioni.forEach((s) => (s.km = Math.round(distanza(s))));
  nuovi.letto = Date.now();
  return (dati = nuovi);
}
