// Livelli dei fiumi: lettura dei dati e calcoli. Stesse regole del gestionale originale.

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

async function diretta(s) {
  const r = await fetch(API + s.id, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error();
  const serie = serieDaApi(await r.json()).filter((p) => p[0] > Date.now() - 72 * 3600e3);
  if (!serie.length) throw new Error();
  s.serie = serie;
}

// Prima il file pubblicato con il sito (lo aggiorna GitHub ogni mezz'ora). Se è vecchio si prova
// a leggere ARPAV direttamente: riesce solo se ARPAV lo permette ai siti esterni.
export async function leggiFiumi(forza = false) {
  if (dati && !forza) return dati;
  const r = await fetch("dati/fiumi.json", { cache: "no-cache" });
  if (!r.ok) throw new Error("Non riesco a leggere i livelli dei fiumi.");
  const letto = await r.json();
  if (letto.stazioni.some((s) => vecchio(s, Date.now() + TRE_ORE - 45 * 60e3))) {
    try {
      await diretta(letto.stazioni[0]);
      await Promise.allSettled(letto.stazioni.slice(1).map(diretta));
    } catch { /* si resta sull'ultimo dato pubblicato, con la sua ora in vista */ }
  }
  // prima chi è più vicino a una soglia superata, poi in ordine alfabetico
  letto.stazioni.sort((a, b) => livello(b) - livello(a) || a.nome.localeCompare(b.nome, "it"));
  return (dati = letto);
}
