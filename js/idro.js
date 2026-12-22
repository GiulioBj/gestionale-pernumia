// IdroMonitor, fiumi e pioggia: lettura dei dati e calcoli. Stesse regole del gestionale originale.

import * as D from "./dati.js";
import { calcolaPiene, superata } from "./piena.js";

export const LIVELLI = {
  3: { nome: "Soglia elevata", classe: "l3" },
  2: { nome: "Soglia moderata", classe: "l2" },
  1: { nome: "Soglia ordinaria", classe: "l1" },
  0: { nome: "Nella norma", classe: "l0" },
  "-1": { nome: "Dato vecchio", classe: "ln" }
};

export const TRE_ORE = 3 * 3600e3;
const API = "https://api.arpa.veneto.it/REST/v1/meteo_meteogrammi_tabella?codseqst=";


export const ultimo = (s) => s.serie[s.serie.length - 1] || null;

export const vecchio = (s, ora = Date.now()) => !ultimo(s) || ora - ultimo(s)[0] > TRE_ORE;

export const livello = (s, ora = Date.now()) => (vecchio(s, ora) ? -1 : superata(ultimo(s)[1], s.soglie));

export const conSoglie = (s) => Object.values(s.soglie).some((v) => v !== null);

// Senza soglie non si può dire che il fiume è nella norma.
export const statoFiume = (s) => {
  const l = livello(s);
  return l === 0 && !conSoglie(s) ? { nome: "Senza soglie", classe: "ln" } : LIVELLI[l];
};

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

// Le misure già lette restano in memoria: chi non risponde tiene l'ultima, con la sua ora in vista.
const misure = new Map();
let catalogo = null, inCorso = null;

const istante = (m) => (m ? m.fine ?? m.serie.at(-1)[0] : 0);
const tieni = (id, m) => { if (istante(m) > istante(misure.get(id))) misure.set(id, m); };

async function daFile(nome) {
  const r = await fetch(`dati/${nome}`, { cache: "no-cache" });
  if (!r.ok) throw new Error("Non riesco a leggere i dati di IdroMonitor.");
  return r.json();
}

export async function leggiCatalogo() {
  if (!catalogo) {
    catalogo = await daFile("catalogo.json");
    catalogo.fiumi.forEach((s) => (s.km = Math.round(distanza(s))));
  }
  return catalogo;
}

async function daArpav({ id, pioggia }) {
  const json = await chiedi(id);
  if (pioggia) return tieni(id, pioggiaDaApi(json));
  const serie = serieDaApi(json).filter((p) => p[0] > Date.now() - 72 * ORA);
  if (serie.length) tieni(id, { serie });
}

// Poche richieste alla volta. Se ARPAV non risponde alle prime non si aspettano tutte le altre.
async function insieme(lista, quante, fai) {
  const coda = [...lista];
  let riuscite = 0, fallite = 0;
  await Promise.all(Array.from({ length: quante }, async () => {
    while (coda.length && (riuscite || fallite < quante)) await fai(coda.shift()).then(() => riuscite++, () => fallite++);
  }));
}

const provate = new Map(); // quando si è chiesta l'ultima volta ogni stazione

async function aggiorna(richieste, forza) {
  if (![...misure.keys()].length || forza) {
    try {
      const file = await daFile("idro.json");
      file.stazioni.forEach((s) => s.serie.length && tieni(s.id, { serie: s.serie }));
      file.piogge.forEach((p) => p.fine && tieni(p.id, { fine: p.fine, ore: p.ore }));
    } catch (e) {
      if (!misure.size && !navigator.onLine) throw e;
    }
  }
  const ora = Date.now();
  const daLeggere = richieste.filter(({ id }) => forza || (istante(misure.get(id)) < ora - 20 * 60e3 && ora - (provate.get(id) || 0) > 5 * 60e3));
  daLeggere.forEach(({ id }) => provate.set(id, ora));
  await insieme(daLeggere, 8, daArpav);
}

// Prima si usa il file pubblicato con il sito. Le stazioni che non ci sono, o che hanno più di
// 20 minuti, si leggono da ARPAV, che lo permette ai siti esterni.
// Oltre alle stazioni seguite si leggono le altre dello stesso fiume: servono a stimare la piena.
// anche: id di una stazione, o nome di un fiume, da leggere pur senza seguirlo.
export async function leggiIdro({ forza = false, anche } = {}) {
  const cat = await leggiCatalogo(), scelte = D.idro();
  const seguite = new Set(scelte.fiumi), pioggeSeguite = new Set(scelte.piogge);
  const richiesta = (s) => seguite.has(s.id) || s.id === anche || (anche && s.fiume === anche);
  const fiumi = new Set(cat.fiumi.filter(richiesta).map((s) => s.fiume));
  const lette = cat.fiumi.filter((s) => (s.fiume ? fiumi.has(s.fiume) : richiesta(s)));
  const piogge = cat.piogge.filter((p) => pioggeSeguite.has(p.id));
  const richieste = [...lette.map(({ id }) => ({ id })), ...piogge.map(({ id }) => ({ id, pioggia: true }))];

  // due pagine aperte insieme non chiedono due volte le stesse misure
  await inCorso;
  inCorso = aggiorna(richieste, forza);
  try { await inCorso; } finally { inCorso = null; }

  const tutte = lette.map((s) => ({ ...s, serie: misure.get(s.id)?.serie || [], seguita: seguite.has(s.id), ore_monte: scelte.ritardi[s.id] ?? null, ritardo: scelte.stime[coppia(cat.fiumi.find((m) => s.fiume && m.fiume === s.fiume && m.ordine === s.ordine - 1), s)] ?? s.ritardo ?? null }));
  tutte.forEach((s) => (s.vecchia = vecchio(s)));
  const piene = calcolaPiene(tutte);
  ricorda(piene, scelte.stime);
  return {
    tutte, piene,
    // prima chi ha superato una soglia, poi i più vicini a Pernumia
    stazioni: tutte.filter((s) => s.seguita).sort((a, b) => livello(b) - livello(a) || a.km - b.km),
    piogge: piogge.map((p) => ({ ...p, ...(misure.get(p.id) || { fine: 0, ore: [] }) })).sort((a, b) => intensita(b) - intensita(a) || a.km - b.km)
  };
}

// Le ore calcolate durante una piena, se affidabili, restano buone per la prossima.
// Valgono fra due stazioni precise: se cambia quella a monte non si usano più.
const coppia = (monte, valle) => `${monte?.id}>${valle.id}`;
function ricorda(piene, stime) {
  const nuove = Object.entries(piene).filter(([, e]) => e.ritardo?.fonte === "calcolato" && e.ritardo.correlazione >= 0.7)
    .map(([id, e]) => [coppia(e.monte, { id }), e.ritardo.ore]).filter(([k, ore]) => stime[k] !== ore);
  if (nuove.length) D.scriviIdro({ stime: { ...stime, ...Object.fromEntries(nuove) } });
}

// Si parla di piena solo se a valle si prevede di superare una soglia, o se le soglie non ci sono
// e non lo si può escludere. Altrimenti è una salita del livello.
export const èPiena = (o, s) => o?.stato === "in_arrivo" && (o.allerta_prevista > 0 || !conSoglie(s));

export const classeOnda = (o, s) => (èPiena(o, s) ? `l${Math.max(1, o.allerta_prevista)}` : "salita");

// Le onde in arrivo o già arrivate, prima le piene, poi dalla più vicina nel tempo.
export const ondeInCorso = ({ tutte, piene }) => tutte
  .filter((s) => piene[s.id]?.onda).map((s) => ({ s, ...piene[s.id] }))
  .sort((a, b) => èPiena(b.onda, b.s) - èPiena(a.onda, a.s) || (a.onda.tra_ore ?? 0) - (b.onda.tra_ore ?? 0));
