// Tutti i documenti PDF. Intestazione, piè di pagina e numeri di pagina sono in un posto solo:
// per cambiare la carta intestata basta modificare `carta()` e i dati in config.js.

import { COLORI, giorni, RISCHI } from "./allerte.js";
import { ENTE, TIPI, ZONA } from "./config.js";
import * as D from "./dati.js";
import { caduta, èPiena, intensita, livello, ondeInCorso, PIOGGE, statoFiume, ultimo, variazione } from "./idro.js";
import { capoversi, destinatari, nomeDestinatario, righe } from "./lettera.js";
import { testoOnda } from "./pagine-idro.js";
import { dataBreve, dataLunga, numero, oggiIso, oraMs, quando, quantita, semplice } from "./util.js";

const L = 210, H = 297, M = 20, ALTO = 43, BASSO = 32;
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
      const w = (p.width / p.height) * 18;
      doc.addImage(l, "PNG", x, 10, w, 18, `logo${k}`, "FAST");
      x += w + 3;
    });
    stile(doc, 13, VERDE, "bold").text(ENTE.riga1, x + 1, 14.5);
    stile(doc, 9, TENUE).text(ENTE.provincia, x + 1, 18.7);
    stile(doc, 10, TESTO, "bold").text(ENTE.riga2, x + 1, 23.2);
    stile(doc, 8.5, TENUE).text(ENTE.iscrizione, x + 1, 27.3);
    stile(doc, 9.5, TESTO, "bold").text(tipo, L - M, 14.5, { align: "right" });
    stile(doc, 9, TENUE).text([codice, `Pagina ${i} di ${pagine}`].filter(Boolean), L - M, 19, { align: "right", lineHeightFactor: 1.35 });
    doc.setDrawColor(...VERDE).setLineWidth(0.6).line(M, 32, L - M, 32);
    doc.setDrawColor(...LINEA).setLineWidth(0.25).line(M, H - 24, L - M, H - 24);
    ENTE.piede.forEach((colonna, c) => colonna.forEach((riga, k) =>
      stile(doc, 8.2, k ? TENUE : TESTO, k ? "normal" : "bold").text(riga, c ? L / 2 + 4 : M, H - 19 + k * 4)));
  }
}

const codice = (sigla, oggetto) =>
  [ENTE.sigla, sigla, semplice(oggetto).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 24), oggiIso().replace(/-/g, "").slice(2)].filter(Boolean).join("_");

function titolo(doc, testo, sotto) {
  stile(doc, 20, TESTO, "bold");
  const righe = doc.splitTextToSize(pulito(testo), L - 2 * M);
  doc.text(righe, M, ALTO + 1);
  const y = ALTO + 1 + (righe.length - 1) * 8 + 6;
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

// Va a capo tra le parole tenendo i grassetti. Restituisce righe di pezzi { t, b, w }.
function componi(doc, tratti, largo, corpo) {
  const misura = (t, b) => stile(doc, corpo, TESTO, b ? "bold" : "normal").getTextWidth(t);
  const parole = [[]]; // una parola può cambiare peso a metà: «**16 marzo**,»
  for (const { t, b } of tratti) {
    pulito(t).split(/( +)/).forEach((x) => { if (/^ +$/.test(x)) parole.push([]); else if (x) parole.at(-1).push({ t: x, b }); });
  }
  const fatte = [[]];
  let usato = 0;
  for (const parola of parole.filter((p) => p.length)) {
    const pezzi = parola.flatMap(({ t, b }) => {
      // un indirizzo più lungo della riga si spezza
      const parti = misura(t, b) > largo ? doc.splitTextToSize(t, largo - 1) : [t];
      return parti.map((x) => ({ t: x, b, w: misura(x, b) }));
    });
    const w = pezzi.reduce((a, x) => a + x.w, 0), spazio = usato ? misura(" ", false) : 0;
    if (usato && usato + spazio + w > largo) { fatte.push([]); usato = 0; }
    else if (spazio) { fatte.at(-1).push({ t: " ", b: false, w: spazio }); usato += spazio; }
    for (const x of pezzi) {
      if (usato && usato + x.w > largo) { fatte.push([]); usato = 0; }
      fatte.at(-1).push(x);
      usato += x.w;
    }
  }
  return fatte;
}

export async function pdfProtocollo(p) {
  const doc = await nuovo(p.oggetto);
  const corpo = 12, passo = 6, fondo = H - BASSO, largo = L - 2 * M, DX = 108;
  const normale = (t) => [{ t, b: false }];

  // Prima si compone tutta la lettera in righe, poi si dividono le pagine.
  const lettera = [];
  const blocco = (tratti, x, w, prima = 0, segno = "") => componi(doc, tratti, w, corpo)
    .forEach((pezzi, i) => lettera.push({ pezzi, x, prima: i ? 0 : prima, segno: i ? "" : segno, sotto: i > 0 }));
  blocco([{ t: "Oggetto: ", b: false }, { t: p.oggetto, b: true }], M, largo, 7);
  destinatari(p).forEach((d, i) => blocco(normale(nomeDestinatario(d)), DX + 5, L - M - DX - 5, i ? 0 : 5, "-"));
  if (p.sede) blocco(normale(p.sede), DX + 5, L - M - DX - 5);
  righe(p.conoscenza).forEach((r, i) => {
    if (!i) blocco([{ t: "Per conoscenza:", b: true }], DX, L - M - DX, 3);
    blocco(normale(r), DX + 5, L - M - DX - 5, 0, "-");
  });
  const testo = capoversi(p.testo);
  testo.forEach((c, i) => blocco(c.tratti, c.voce ? M + 9 : M, c.voce ? largo - 9 : largo, i ? (c.voce && testo[i - 1].voce ? 1 : 2.5) : 7, c.voce ? "-" : ""));

  // La firma non resta mai da sola in cima a una pagina: porta con sé la fine del testo.
  const allegati = righe(p.allegati).flatMap((r) => doc.splitTextToSize(`- ${pulito(r)}`, largo));
  const coda = 12 + 6 + 16;
  const divise = (taglio) => {
    let y = ALTO + 2, pagina = 1;
    const posti = lettera.map((r, i) => {
      y += passo + r.prima;
      // la prima e l'ultima riga di un capoverso non restano sole su una pagina
      let dopo = 0;
      while (lettera[i + dopo + 1]?.sotto) dopo++;
      const seguito = passo * (r.sotto ? Number(dopo === 1) : dopo < 3 ? dopo : 1);
      if (y + seguito > fondo || i === taglio) { pagina++; y = ALTO + 2; }
      return { ...r, y, pagina };
    });
    return { posti, y, pagina };
  };
  let esito = divise(-1);
  if (esito.y + coda > fondo) {
    let inizio = lettera.length - 1;
    while (lettera[inizio].sotto && lettera.length - inizio < 4) inizio--;
    esito = divise(inizio);
  }

  const vai = (n) => { while (doc.getNumberOfPages() < n) doc.addPage(); doc.setPage(n); };
  stile(doc, corpo, TESTO, "bold").text(`Prot. ${D.sigla(p)}`, M, ALTO + 2);
  stile(doc, corpo).text(pulito(`${p.luogo || ENTE.citta}, ${dataBreve(p.data)}`), L - M, ALTO + 2, { align: "right" });
  for (const { pezzi, x, y, pagina, segno } of esito.posti) {
    vai(pagina);
    if (segno) stile(doc, corpo).text(segno, x - 5, y);
    let dx = x;
    for (const { t, b, w } of pezzi) { stile(doc, corpo, TESTO, b ? "bold" : "normal").text(t, dx, y); dx += w; }
  }
  vai(esito.pagina);
  let y = esito.y + 14;
  stile(doc, corpo).text(pulito(p.ruoloFirma), 150, y, { align: "center", maxWidth: 80 });
  stile(doc, corpo, TESTO, "bold").text(pulito(p.firmatario), 150, y + 6, { align: "center", maxWidth: 80 });
  doc.setDrawColor(...LINEA).setLineWidth(0.25).line(122, y + 20, 178, y + 20);
  if (allegati.length) {
    y += 30;
    if (y + 5 > fondo) { doc.addPage(); y = ALTO + 2; }
    stile(doc, 10.5, TESTO, "bold").text("Allegati:", M, y);
    for (const r of allegati) {
      y += 5;
      if (y > fondo) { doc.addPage(); y = ALTO + 2; }
      stile(doc, 10.5).text(r, M, y);
    }
  }
  if (p.stato === "annullato") {
    for (let i = 1; i <= doc.getNumberOfPages(); i++) {
      doc.setPage(i);
      doc.saveGraphicsState();
      doc.setGState(new doc.GState({ opacity: 0.22 })); // il testo sotto resta leggibile
      stile(doc, 64, [196, 0, 23], "bold").text("ANNULLATO", L / 2 + 12, H / 2 + 40, { align: "center", angle: 35 });
      doc.restoreGraphicsState();
    }
  }
  const nome = `${ENTE.sigla}_PROT_${D.sigla(p).replace("/", "-")}`;
  await carta(doc, `Prot. ${D.sigla(p)}`, "");
  return { nome: `${nome}.pdf`, blob: doc.output("blob") };
}
