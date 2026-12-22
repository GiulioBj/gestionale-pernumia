// Tutti i documenti PDF. Intestazione, piè di pagina e numeri di pagina sono in un posto solo:
// per cambiare la carta intestata basta modificare `carta()` e i dati in config.js.

import { COLORI, giorni, RISCHI } from "./allerte.js";
import { ENTE, TIPI, ZONA } from "./config.js";
import * as D from "./dati.js";
import { caduta, èPiena, intensita, livello, ondeInCorso, PIOGGE, statoFiume, ultimo, variazione } from "./idro.js";
import { testoOnda } from "./pagine-idro.js";
import { dataBreve, dataLunga, numero, oggiIso, oraMs, quando, quantita, semplice } from "./util.js";

const L = 210, H = 297, M = 20, ALTO = 40, BASSO = 32;
const VERDE = [48, 100, 18], TESTO = [28, 36, 24], TENUE = [85, 96, 78], LINEA = [205, 212, 200];

let pronto = null;

const script = (src) => new Promise((ok, ko) => {
  const s = document.createElement("script");
  s.src = src;
  s.onload = ok;
  s.onerror = () => ko(new Error("Non riesco a caricare la parte che crea i PDF. Controlla la connessione."));
  document.head.append(s);
});

async function base64(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`Manca il file ${url}.`);
  const b = await r.blob();
  return new Promise((ok) => {
    const f = new FileReader();
    f.onload = () => ok(f.result);
    f.readAsDataURL(b);
  });
}

export function prepara() {
  pronto ??= (async () => {
    await script("vendor/jspdf.umd.min.js");
    await script("vendor/jspdf.plugin.autotable.min.js");
    const [f4, f7, ...loghi] = await Promise.all(["font/titillium-400.ttf", "font/titillium-700.ttf", ...ENTE.loghi].map(base64));
    return { f4: f4.split(",")[1], f7: f7.split(",")[1], loghi };
  })().catch((e) => { pronto = null; throw e; });
  return pronto;
}

// Il carattere copre l'alfabeto latino: altri simboli (emoji) si tolgono invece di stampare quadratini.
const pulito = (t) => String(t ?? "").replace(/\r/g, "").replace(/\t/g, "  ").replace(/[^\n\u0020-\u00ff\u0131\u0152\u0153\u2013\u2014\u2018-\u201e\u2022\u2026\u20ac\u2122]/g, "");

async function nuovo(titolo) {
  const r = await prepara();
  const doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4", compress: true });
  doc.addFileToVFS("t4.ttf", r.f4); doc.addFont("t4.ttf", "Titillium", "normal");
  doc.addFileToVFS("t7.ttf", r.f7); doc.addFont("t7.ttf", "Titillium", "bold");
  doc.setProperties({ title: titolo, author: ENTE.riga2, creator: ENTE.nome });
  doc.setFont("Titillium", "normal");
  return doc;
}

const stile = (doc, corpo, colore = TESTO, peso = "normal") =>
  doc.setFont("Titillium", peso).setFontSize(corpo).setTextColor(...colore);

// Carta intestata, ripetuta su ogni pagina alla fine, quando si sa quante sono.
async function carta(doc, tipo, codice) {
  const { loghi } = await prepara();
  const pagine = doc.getNumberOfPages();
  for (let i = 1; i <= pagine; i++) {
    doc.setPage(i);
    let x = M;
    loghi.forEach((l, k) => {
      const p = doc.getImageProperties(l);
      const w = (p.width / p.height) * 15;
      doc.addImage(l, "PNG", x, 10, w, 15, `logo${k}`, "FAST");
      x += w + 3;
    });
    stile(doc, 12, VERDE, "bold").text(ENTE.riga1, x + 1, 17);
    stile(doc, 9.5, TENUE).text(ENTE.riga2, x + 1, 22);
    stile(doc, 9.5, TESTO, "bold").text(tipo, L - M, 14, { align: "right" });
    stile(doc, 9, TENUE).text([codice, `Pagina ${i} di ${pagine}`], L - M, 18.5, { align: "right", lineHeightFactor: 1.35 });
    doc.setDrawColor(...VERDE).setLineWidth(0.6).line(M, 29, L - M, 29);
    doc.setDrawColor(...LINEA).setLineWidth(0.25).line(M, H - 24, L - M, H - 24);
    ENTE.piede.forEach((riga, k) =>
      stile(doc, 8.2, k ? TENUE : TESTO, k ? "normal" : "bold").text(riga, M, H - 19 + k * 4));
  }
}

const codice = (sigla, oggetto) =>
  [ENTE.sigla, sigla, semplice(oggetto).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24), oggiIso().replace(/-/g, "").slice(2)].filter(Boolean).join("_");

function titolo(doc, testo, sotto) {
  stile(doc, 20, TESTO, "bold");
  const righe = doc.splitTextToSize(pulito(testo), L - 2 * M);
  doc.text(righe, M, 42);
  const y = 42 + (righe.length - 1) * 8 + 6;
  stile(doc, 10.5, TENUE).text(pulito(sotto), M, y);
  return y + 7;
}

function sezione(doc, y, testo) {
  if (y > H - BASSO - 25) { doc.addPage(); y = ALTO; }
  stile(doc, 13, VERDE, "bold").text(testo, M, y);
  return y + 3;
}

function tabella(doc, y, colonne, righe, opzioni = {}) {
  doc.autoTable({
    startY: y, margin: { left: M, right: M, top: ALTO - 4, bottom: BASSO },
    head: colonne ? [colonne] : undefined, body: righe.map((r) => r.map(pulito)), theme: "plain", rowPageBreak: "avoid",
    styles: { font: "Titillium", fontSize: 9.5, textColor: TESTO, cellPadding: { top: 1.7, bottom: 1.7, left: 0, right: 3 }, lineColor: LINEA, lineWidth: { bottom: 0.2 }, overflow: "linebreak" },
    headStyles: { fontStyle: "bold", textColor: TENUE, fontSize: 8.8, lineColor: VERDE, lineWidth: { bottom: 0.35 } },
    ...opzioni
  });
  return doc.lastAutoTable.finalY + 10;
}

const STATI = { scaduta: "Scaduta", vicina: "In scadenza", regolare: "Regolare" };
const righeScadenze = (lista, conSoggetto) => lista.map((s) =>
  [dataBreve(s.data), ...(conSoggetto ? [s.soggetto] : []), s.tipo, `${STATI[s.stato]}, ${quando(s.giorni)}`.replace(", scade ", ", ").replace("Scaduta, scaduta ", "Scaduta ")]);

const adesso = () => `Situazione al ${dataLunga(oggiIso())}`;
const finito = async (doc, tipo, cod) => {
  await carta(doc, tipo, cod);
  return { nome: `${cod}.pdf`, blob: doc.output("blob") };
};

export async function pdfScadenze() {
  const doc = await nuovo("Scadenzario");
  const tutte = D.tutteLeScadenze();
  const scadute = tutte.filter((s) => s.stato === "scaduta").length;
  const vicine = tutte.filter((s) => s.stato === "vicina").length;
  let y = titolo(doc, "Scadenzario", `${adesso()}: ${scadute} scadute, ${vicine} entro ${D.impostazioni().preavviso} giorni, ${tutte.length} in tutto`);
  for (const t of Object.keys(TIPI)) {
    const lista = tutte.filter((s) => s.area === t);
    if (!lista.length) continue;
    y = sezione(doc, y + 2, TIPI[t].plurale);
    y = tabella(doc, y, ["Data", "A chi o a cosa", "Scadenza", "Stato"], righeScadenze(lista, true), { columnStyles: { 0: { cellWidth: 23 }, 1: { cellWidth: 55 }, 3: { cellWidth: 42 } } });
  }
  return finito(doc, "Scadenzario", codice("SCA", ""));
}

export async function pdfInventario() {
  const doc = await nuovo("Inventario delle dotazioni");
  let y = titolo(doc, "Inventario delle dotazioni", adesso());
  for (const t of ["mezzi", "dpi", "attrezzature", "materiali"]) {
    const lista = D.elenco(t).slice().sort((a, b) => a.nome.localeCompare(b.nome, "it"));
    if (!lista.length) continue;
    y = sezione(doc, y + 2, `${TIPI[t].plurale} (${lista.length})`);
    y = tabella(doc, y, ["Nome", "Dettagli", t === "materiali" ? "Quantità" : "Matricola o targa", "Dove si trova"], lista.map((r) => [
      r.nome, r.categoria || "", t === "materiali" ? `${quantita(r.giacenza)} ${r.unita}${D.sottoScorta(r) ? ` (minimo ${quantita(r.minima)})` : ""}` : r.targa || r.matricola || "",
      (r.membroId && D.nomeMembro(r.membroId)) || r.luogo || ""
    ]), { columnStyles: { 0: { cellWidth: 52 }, 1: { cellWidth: 42 }, 2: { cellWidth: 38 } } });
  }
  return finito(doc, "Inventario", codice("INV", ""));
}

export async function pdfScheda(tipo, id) {
  const T = TIPI[tipo], r = D.trova(tipo, id), nome = T.titolo(r);
  const etichetta = `Scheda ${tipo === "dpi" ? T.singolare : T.singolare.toLowerCase()}`;
  const doc = await nuovo(`${etichetta}: ${nome}`);
  let y = titolo(doc, nome, `${etichetta}. ${adesso()}`);
  const righe = T.campi.map((c) => [c.l, c.tipo === "membro" ? D.nomeMembro(r[c.k]) : r[c.k]]).filter(([, v]) => v !== "" && v !== undefined && v !== null).map(([l, v]) => [l, String(v)]);
  y = tabella(doc, y - 2, null, righe, { columnStyles: { 0: { cellWidth: 50, textColor: TENUE } } });
  y = sezione(doc, y, "Scadenze");
  const sc = D.scadenzeDi(tipo, r);
  y = tabella(doc, y, ["Data", "Scadenza", "Stato"], sc.length ? righeScadenze(sc) : [["", "Nessuna scadenza registrata", ""]], { columnStyles: { 0: { cellWidth: 25 }, 2: { cellWidth: 50 } } });
  const dati = tipo === "membri" ? D.elenco("dpi").filter((d) => d.membroId === id) : [];
  if (dati.length) {
    y = sezione(doc, y, "D.P.I. assegnati");
    tabella(doc, y, ["Nome", "Taglia", "Numero di serie"], dati.map((d) => [d.nome, d.taglia || "", d.matricola || ""]));
  }
  return finito(doc, etichetta, codice("SCH", nome));
}

export async function pdfIdro(idro, allerte) {
  const { stazioni, piogge } = idro;
  const doc = await nuovo("Report IdroMonitor");
  let y = titolo(doc, "Report IdroMonitor", `Creato il ${oraMs(Date.now())}. Dati: ARPAV, da convalidare`);
  y = sezione(doc, y + 2, `Allerte per la zona ${ZONA}`);
  y = tabella(doc, y, ["Giorno", ...Object.values(RISCHI)], giorni(allerte).map(({ nome, data, giorno }) =>
    [`${nome}, ${dataLunga(data)}`, ...Object.keys(RISCHI).map((k) => COLORI[giorno?.rischi[k]]?.nome || "Non disponibile")]));
  const onde = ondeInCorso(idro).filter((e) => èPiena(e.onda, e.s));
  y = sezione(doc, y + 2, "Piene in arrivo (stima indicativa)");
  y = tabella(doc, y, ["Stazione", "Previsione"], onde.length ? onde.map(({ s, onda }) => [s.nome, testoOnda(onda, s)]) : [stazioni.some((s) => livello(s) < 0) ? ["Non calcolabile", "Alcune stazioni hanno misure vecchie o mancanti"] : ["Nessuna", "Con le misure disponibili non si prevede di superare le soglie"]], { columnStyles: { 0: { cellWidth: 46 } } });
  y = sezione(doc, y + 2, "Livelli dei fiumi");
  y = tabella(doc, y, ["Stazione", "Livello", "Rilevato", "In un'ora", "Soglie ord. / mod. / elev.", "Stato"], stazioni.map((s) => {
    const u = ultimo(s), v = livello(s) < 0 ? null : variazione(s.serie);
    return [s.nome, u ? `${numero(u[1])} m` : "–", u ? oraMs(u[0]) : "–", v === null ? "–" : `${v > 0 ? "+" : ""}${numero(v)} m`,
      ["ordinaria", "moderata", "elevata"].map((k) => numero(s.soglie[k], 1)).join(" / "), statoFiume(s).nome];
  }), { columnStyles: { 0: { cellWidth: 46 } } });
  y = sezione(doc, y + 2, "Pioggia in millimetri");
  tabella(doc, y, ["Pluviometro", "Rilevato", "1 ora", "3 ore", "6 ore", "24 ore", "48 ore", "Intensità"], piogge.map((p) =>
    [p.nome, p.fine ? oraMs(p.fine) : "–", ...[1, 3, 6, 24, 48].map((h) => (p.fine ? numero(caduta(p, h), 1) : "–")), PIOGGE[intensita(p)].nome]), { columnStyles: { 0: { cellWidth: 46 } } });
  stile(doc, 9, TENUE).text(doc.splitTextToSize("Il report non sostituisce i bollettini del Centro Funzionale Decentrato della Regione del Veneto. Un dato con più di 3 ore è segnato come «Dato vecchio».", L - 2 * M), M, doc.lastAutoTable.finalY + 8);
  return finito(doc, "Report IdroMonitor", codice("IDRO", ""));
}

export async function pdfProtocollo(p) {
  const doc = await nuovo(p.oggetto);
  const largo = L - 2 * M;
  const riga = 5.6;
  let y = 42;
  stile(doc, 11, TESTO, "bold").text(`Prot. n. ${D.sigla(p)}`, M, y);
  stile(doc, 11).text(`${ENTE.citta}, ${dataLunga(p.data)}`, L - M, y, { align: "right" });
  y += 14;
  const scrivi = (testo, x, w, peso = "normal") => {
    stile(doc, 11, TESTO, peso);
    for (const r of doc.splitTextToSize(pulito(testo), w)) {
      if (y > H - BASSO - 2) { doc.addPage(); y = ALTO + 2; stile(doc, 11, TESTO, peso); }
      doc.text(r, x, y);
      y += riga;
    }
  };
  scrivi(p.destinatari, 110, L - M - 110);
  y += 8;
  scrivi(`Oggetto: ${p.oggetto}`, M, largo, "bold");
  y += 5;
  scrivi(p.testo, M, largo);
  y += 12;
  // la firma non resta mai spezzata tra due pagine
  if (y + 24 > H - BASSO) { doc.addPage(); y = ALTO + 6; }
  stile(doc, 11).text(pulito(p.ruoloFirma), 150, y, { align: "center" });
  stile(doc, 11, TESTO, "bold").text(pulito(p.firmatario), 150, y + 6, { align: "center" });
  doc.setDrawColor(...LINEA).setLineWidth(0.25).line(122, y + 20, 178, y + 20);
  if (p.stato === "annullato") {
    for (let i = 1; i <= doc.getNumberOfPages(); i++) {
      doc.setPage(i);
      doc.saveGraphicsState();
      doc.setGState(new doc.GState({ opacity: 0.22 })); // il testo sotto resta leggibile
      stile(doc, 64, [196, 0, 23], "bold").text("ANNULLATO", L / 2 + 12, H / 2 + 40, { align: "center", angle: 35 });
      doc.restoreGraphicsState();
    }
  }
  const nome = `${ENTE.sigla}_PROT_${String(p.numero).padStart(3, "0")}-${p.anno}`;
  return finito(doc, "Protocollo", nome);
}
