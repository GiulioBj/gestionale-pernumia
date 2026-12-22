// Archivio della versione di prova: tutto resta in questo browser (localStorage).
// Le pagine passano solo da qui, così un domani si può sostituire con un server
// ad accesso personale senza riscrivere le schermate.

import { IDRO_INIZIALE, PRIMO_PROTOCOLLO, TIPI } from "./config.js";
import { datiDemo } from "./demo.js";
import { giorniA, nuovoId, oggiIso, quantita as scritta, semplice } from "./util.js";

const CHIAVE = "gestionale-pernumia";
const VERSIONE = 1;

let stato = null;

function valido(d) {
  return d && d.versione === VERSIONE && d.impostazioni && Array.isArray(d.protocolli) &&
    Object.keys(TIPI).every((t) => Array.isArray(d[t]) &&
      d[t].every((r) => r && typeof r.id === "string" && Array.isArray(r.scadenze)));
}

export function carica() {
  try {
    const letto = JSON.parse(localStorage.getItem(CHIAVE));
    if (valido(letto)) return (stato = letto);
  } catch { /* archivio assente o illeggibile: si riparte dai dati di prova */ }
  stato = { versione: VERSIONE, ...datiDemo(oggiIso()) };
  salva();
  return stato;
}

export function salva() {
  try {
    localStorage.setItem(CHIAVE, JSON.stringify(stato));
  } catch {
    throw new Error("Il browser non permette di salvare: spazio pieno o navigazione privata.");
  }
}

export const elenco = (tipo) => stato[tipo];
export const trova = (tipo, id) => stato[tipo].find((r) => r.id === id);
export const impostazioni = () => stato.impostazioni;

export function scrivi(tipo, dati, id) {
  if (id) {
    const r = trova(tipo, id);
    Object.assign(r, dati);
    salva();
    return r;
  }
  const r = { scadenze: [], ...dati, id: nuovoId() };
  stato[tipo].push(r);
  salva();
  return r;
}

export function elimina(tipo, id) {
  const i = stato[tipo].findIndex((r) => r.id === id);
  const [tolto] = stato[tipo].splice(i, 1);
  const assegnati = tipo === "membri" ? stato.dpi.filter((d) => d.membroId === id) : [];
  assegnati.forEach((d) => (d.membroId = ""));
  salva();
  return () => {
    stato[tipo].splice(i, 0, tolto);
    assegnati.forEach((d) => (d.membroId = id));
    salva();
  };
}

export function scriviImpostazioni(dati) {
  Object.assign(stato.impostazioni, dati);
  salva();
}

// ---------- scelte di IdroMonitor ----------
// ritardi: ore di percorrenza scritte a mano; stime: quelle calcolate in una piena passata.

export const idro = () => ({ ...IDRO_INIZIALE, ritardi: {}, stime: {}, ...stato.impostazioni.idro });

export function scriviIdro(dati) {
  stato.impostazioni.idro = { ...idro(), ...dati };
  salva();
}

// tipo: "fiumi" o "piogge"
export function segui(tipo, ids, si) {
  const scelti = new Set(idro()[tipo]);
  ids.forEach((id) => (si ? scelti.add(id) : scelti.delete(id)));
  scriviIdro({ [tipo]: [...scelti] });
}

// ---------- scadenze ----------

export const statoDi = (giorni, preavviso = stato.impostazioni.preavviso) =>
  giorni < 0 ? "scaduta" : giorni <= preavviso ? "vicina" : "regolare";

export function scadenzeDi(tipo, r) {
  return r.scadenze.map((s) => {
    const giorni = giorniA(s.data);
    return { ...s, area: tipo, recordId: r.id, soggetto: TIPI[tipo].titolo(r), giorni, stato: statoDi(giorni) };
  }).sort((a, b) => a.giorni - b.giorni);
}

export const tutteLeScadenze = () =>
  Object.keys(TIPI).flatMap((t) => stato[t].flatMap((r) => scadenzeDi(t, r)))
    .sort((a, b) => a.giorni - b.giorni || a.soggetto.localeCompare(b.soggetto, "it"));

export function scriviScadenza(tipo, recordId, dati, id) {
  const r = trova(tipo, recordId);
  if (id) Object.assign(r.scadenze.find((s) => s.id === id), dati);
  else r.scadenze.push({ ...dati, id: nuovoId() });
  salva();
}

export function togliScadenza(tipo, recordId, id) {
  const r = trova(tipo, recordId);
  const prima = r.scadenze.slice();
  r.scadenze = r.scadenze.filter((s) => s.id !== id);
  salva();
  return () => { r.scadenze = prima; salva(); };
}

// ---------- documenti allegati ----------
// Nella scheda c'è solo la descrizione; il file sta in file.js, con chiave `file`.

export const documentiDi = (tipo, r) => (r.documenti || []).map((d) => ({ ...d, area: tipo, recordId: r.id, soggetto: TIPI[tipo].titolo(r) }));

export const tuttiIDocumenti = () => Object.keys(TIPI).flatMap((t) => stato[t].flatMap((r) => documentiDi(t, r)))
  .sort((a, b) => b.caricato.localeCompare(a.caricato) || a.nome.localeCompare(b.nome, "it"));

export function aggiungiDocumento(tipo, recordId, dati) {
  const r = trova(tipo, recordId);
  r.documenti = [...(r.documenti || []), { ...dati, id: nuovoId(), caricato: oggiIso() }];
  salva();
}

export function togliDocumento(tipo, recordId, id) {
  const r = trova(tipo, recordId), prima = r.documenti;
  r.documenti = prima.filter((d) => d.id !== id);
  salva();
  return () => { r.documenti = prima; salva(); };
}

// ---------- materiali ----------

export const sottoScorta = (r) => r.minima > 0 && r.giacenza < r.minima;

export function movimento(id, quantita, motivo) {
  const r = trova("materiali", id);
  const nuova = Math.round((r.giacenza + quantita) * 100) / 100;
  if (nuova < 0) throw new Error(`In magazzino ci sono solo ${scritta(r.giacenza)} ${r.unita}.`);
  r.giacenza = nuova;
  r.movimenti = [{ data: oggiIso(), quantita, motivo }, ...(r.movimenti || [])].slice(0, 50);
  salva();
}

// ---------- protocollo ----------

export const protocolli = () =>
  stato.protocolli.slice().sort((a, b) => b.anno - a.anno || b.numero - a.numero);

export const protocollo = (id) => stato.protocolli.find((p) => p.id === id);

// Il numero da cui si parte: quello delle Impostazioni, se è stato cambiato.
export function primoNumero(anno) {
  const { primoNumero: scelto, annoPrimo } = stato.impostazioni;
  if (anno === annoPrimo && scelto > 1) return scelto;
  return anno === PRIMO_PROTOCOLLO.anno ? PRIMO_PROTOCOLLO.numero : 1;
}

// L'ultimo usato nell'anno più uno; anche gli annullati tengono occupato il loro numero.
export const prossimoNumero = (anno) =>
  Math.max(primoNumero(anno), ...stato.protocolli.filter((p) => p.anno === anno).map((p) => p.numero + 1));

export const numeroOccupato = (anno, numero) =>
  stato.protocolli.some((p) => p.anno === anno && p.numero === numero);

export const sigla = (p) => `${String(p.numero).padStart(2, "0")}/${p.anno}`;

export function confermaProtocollo(dati) {
  if (!Number.isInteger(dati.numero) || dati.numero < 1) throw new Error("Il numero deve essere intero e maggiore di zero.");
  if (numeroOccupato(dati.anno, dati.numero)) throw new Error(`Il numero ${sigla(dati)} è già usato.`);
  const p = { ...dati, id: nuovoId(), stato: "confermato" };
  stato.protocolli.push(p);
  stato.bozza = null;
  salva();
  return p;
}

export function annullaProtocollo(id, motivo) {
  Object.assign(protocollo(id), { stato: "annullato", motivo, annullatoIl: oggiIso() });
  salva();
}

export const bozza = () => stato.bozza;
export function salvaBozza(b) { stato.bozza = b; salva(); }

// ---------- copia di sicurezza ----------

export const esporta = () => JSON.stringify(stato, null, 2);

export function importa(testo) {
  let d;
  try { d = JSON.parse(testo); } catch { throw new Error("Il file non è una copia di sicurezza leggibile."); }
  if (!valido(d)) throw new Error("Il file non è una copia di sicurezza di questo gestionale.");
  stato = d;
  salva();
}

export function ripristinaDemo() {
  localStorage.removeItem(CHIAVE);
  carica();
}

// ---------- ricerca ----------

export function cerca(testo) {
  const parole = semplice(testo).split(/\s+/).filter(Boolean);
  if (!parole.length) return [];
  return Object.keys(TIPI).flatMap((tipo) => stato[tipo]
    .filter((r) => {
      const dove = semplice(TIPI[tipo].campi.map((c) => c.k === "membroId" ? nomeMembro(r.membroId) : r[c.k]).join(" "));
      return parole.every((p) => dove.includes(p));
    })
    .map((r) => ({ tipo, r })));
}

export function nomeMembro(id) {
  const m = id && trova("membri", id);
  return m ? TIPI.membri.titolo(m) : "";
}
