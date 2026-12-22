// Avvio, menu, indirizzi (#/...) e comandi. Le schermate sono in pagine.js.

import { COLORI, giorni, leggiAllerte } from "./allerte.js";
import * as D from "./dati.js";
import { DOTAZIONI, TIPI } from "./config.js";
import { leggiIdro, ultimo } from "./idro.js";
import * as F from "./file.js";
import * as P from "./pagine.js";
import * as M from "./moduli.js";
import { allerte } from "./pagine-allerte.js";
import * as I from "./pagine-idro.js";
import { nonTrovata } from "./parti.js";
import { sala } from "./sala.js";
import { esc, icona, oggiIso, oraMs, scaricaFile } from "./util.js";

const pagina = document.getElementById("pagina");
const finestra = document.getElementById("finestra");

const MENU = [
  ["", "Home", "house"], ["scadenze", "Scadenze", "calendar-check"], ["dotazioni", "Dotazioni", "package"],
  ["idromonitor", "IdroMonitor", "drop"], ["allerte", "Allerte", "warning"], ["documenti", "Documenti", "file-text"], ["membri", "Membri", "users", true]
];

// ---------- indirizzi ----------

function indirizzo() {
  const [via, coda = ""] = location.hash.replace(/^#\/?/, "").replace(/^idromonitor\/allerte/, "allerte").split("?");
  return { parti: via.split("/").filter(Boolean).map(decodeURIComponent), filtri: new URLSearchParams(coda) };
}

function scegli({ parti: [a, b, c], filtri }) {
  if (!a) return P.home();
  if (a === "scadenze") return P.scadenze(filtri);
  if (a === "membri") return b ? P.scheda("membri", b) : P.archivio("membri", filtri);
  if (a === "dotazioni") {
    if (b && !DOTAZIONI.includes(b)) return nonTrovata();
    return c ? P.scheda(b, c) : P.archivio(b || "tutte", filtri);
  }
  if (a === "idromonitor" || a === "fiumi") {
    const via = { undefined: I.fiumi, pioggia: I.pioggia, mappa: I.paginaMappa, sala, bacini: () => I.bacini(c), scegli: () => I.scegli(c === "pioggia") };
    return (via[b] || (() => I.fiume(b)))();
  }
  if (a === "allerte") return allerte();
  if (a === "documenti") return b === "nuovo" ? P.nuovoProtocollo(filtri) : b === "archivio" ? P.archivioDocumenti(filtri) : b ? P.protocollo(b) : P.documenti();
  if (a === "impostazioni") return P.impostazioni();
  return nonTrovata();
}

let giro = 0;
let esci = null; // ferma orologi e aggiornamenti della pagina che si lascia

async function mostra({ fermo = false } = {}) {
  const mio = ++giro;
  const dove = indirizzo();
  let v;
  const attesa = setTimeout(() => { if (mio === giro && !fermo) pagina.innerHTML = '<p class="tenue" role="status">Leggo i dati di ARPAV…</p>'; }, 300);
  try {
    v = await scegli(dove);
  } catch (e) {
    v = { titolo: "Qualcosa non va", html: `<h1 tabindex="-1">Qualcosa non va</h1><p class="errore">${esc(e.message)}</p><p><button class="btn" data-az="ricarica">Riprova</button></p>` };
  }
  clearTimeout(attesa);
  if (mio !== giro) return; // nel frattempo si è cambiata pagina
  menu((dove.parti[0] || "").replace("fiumi", "idromonitor"));
  document.title = `${v.titolo} - Protezione Civile Pernumia`;
  if (typeof esci === "function") esci();
  document.body.classList.toggle("in-sala", !!v.intera);
  if (!v.intera && document.fullscreenElement) document.exitFullscreen();
  pagina.innerHTML = v.html;
  esci = v.dopo?.(pagina, () => mostra({ fermo: true }));
  if (!fermo) {
    window.scrollTo(0, 0);
    if (giro > 1) pagina.querySelector("h1")?.focus({ preventScroll: true });
  }
}

function menu(attivo) {
  const scadute = D.tutteLeScadenze().filter((s) => s.stato === "scaduta").length;
  document.getElementById("menu").innerHTML = MENU.map(([via, nome, ico, largo]) =>
    `<a href="#/${via}"${largo ? ' class="solo-largo"' : ""}${via === attivo ? ' aria-current="page"' : ""}>${icona(ico)}<span>${nome}</span>${
      via === "scadenze" && scadute ? `<span class="conta">${scadute}<span class="solo-lettori"> scadute</span></span>` : ""}</a>`).join("");
  segnaAllerta();
  document.querySelector(".ingranaggio").toggleAttribute("aria-current", attivo === "impostazioni");
}

// Il bollino sulla voce Allerte: il colore più alto fra oggi e domani.
async function segnaAllerta() {
  const max = Math.max(...giorni(await leggiAllerte()).map((g) => g.max ?? 0));
  const voce = document.querySelector('#menu a[href="#/allerte"]');
  voce.querySelector(".conta")?.remove();
  if (max > 0) voce.insertAdjacentHTML("beforeend", `<span class="conta l${max}"><span aria-hidden="true">!</span><span class="solo-lettori"> ${COLORI[max].nome}</span></span>`);
}

// ---------- messaggi ----------

let orologio;

export function avvisa(testo, annulla) {
  const area = document.getElementById("messaggi");
  area.innerHTML = `<div class="messaggio"><span>${esc(testo)}</span>${annulla ? "<button>Annulla</button>" : ""}</div>`;
  area.querySelector("button")?.addEventListener("click", async () => { await annulla(); area.innerHTML = ""; mostra({ fermo: true }); });
  clearTimeout(orologio);
  orologio = setTimeout(() => (area.innerHTML = ""), annulla ? 9000 : 4500);
}

// ---------- finestra con modulo ----------

function apri({ titolo, corpo, conferma, salva, classe = "" }) {
  finestra.innerHTML = `<form class="${classe}">
    <div class="fin-testa"><h2 id="finestra-titolo">${esc(titolo)}</h2><button type="button" data-az="chiudi" aria-label="Chiudi">${icona("x")}</button></div>
    <div class="fin-corpo modulo doppio"><p class="errore" role="alert"></p>${corpo}</div>
    <div class="fin-piede"><button type="button" class="btn" data-az="chiudi">Lascia stare</button><button class="btn primo">${esc(conferma)}</button></div>
  </form>`;
  const form = finestra.querySelector("form");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const tasto = form.querySelector(".fin-piede .primo");
    if (tasto.disabled) return;
    tasto.disabled = true;
    try {
      const esito = await salva(M.leggi(form), form);
      if (!form.isConnected) return;
      finestra.close();
      if (esito?.vai && location.hash !== esito.vai) location.hash = esito.vai;
      else mostra({ fermo: true });
      if (esito?.testo) avvisa(esito.testo, esito.annulla);
    } catch (errore) {
      form.querySelector(".errore").textContent = errore.message;
      form.querySelector(".errore").scrollIntoView({ block: "nearest" });
    } finally {
      tasto.disabled = false;
    }
  });
  M.accendi(form);
  finestra.showModal();
  finestra.scrollTop = 0;
}

finestra.addEventListener("click", (e) => { if (e.target === finestra) finestra.close(); });

// ---------- PDF ----------

async function creaPdf(tasto, fai) {
  const prima = tasto.innerHTML;
  tasto.disabled = true;
  tasto.textContent = "Preparo il PDF…";
  try {
    const pdf = await import("./pdf.js");
    const { nome, blob } = await fai(pdf);
    return new File([blob], nome, { type: "application/pdf" });
  } catch (e) {
    avvisa(e.message);
  } finally {
    tasto.disabled = false;
    tasto.innerHTML = prima;
  }
}

async function scaricaPdf(tasto, fai) {
  const file = await creaPdf(tasto, fai);
  if (file) { scaricaFile(file.name, file); avvisa(`Scaricato ${file.name}`); }
}

const REPORT = {
  scadenze: (p) => p.pdfScadenze(),
  inventario: (p) => p.pdfInventario(),
  idro: async (p) => p.pdfIdro(await leggiIdro(), await leggiAllerte())
};

// ---------- comandi ----------

const AZIONI = {
  chiudi: () => finestra.close(),
  ricarica: () => mostra(),
  salta: () => pagina.focus(),
  "aggiorna-idro": async (_, tasto) => {
    tasto.disabled = true;
    try {
      const { stazioni } = await leggiIdro({ forza: true });
      await mostra({ fermo: true });
      const ultima = Math.max(0, ...stazioni.map((s) => ultimo(s)?.[0] || 0));
      avvisa(ultima ? `Ultima misura disponibile: ${oraMs(ultima)}` : "ARPAV non ha dato nessuna misura.");
    } finally {
      tasto.disabled = false;
    }
  },

  segui: async ({ id, si }) => {
    D.segui("fiumi", [id], !!si);
    await mostra({ fermo: true });
    avvisa(si ? "Ora segui questa stazione." : "Non segui più questa stazione.", () => D.segui("fiumi", [id], !si));
  },
  "ore-monte": ({ id }) => apri({
    titolo: "Ore di arrivo della piena", conferma: "Salva",
    corpo: M.campo({ k: "ore", l: "Ore dalla stazione a monte", tipo: "number", min: 0, max: 72, passo: 0.5, intero: true, aiuto: "Se lasci vuoto si torna al calcolo automatico." }, D.idro().ritardi[id]),
    salva: ({ ore }) => {
      const { [id]: _, ...altri } = D.idro().ritardi;
      D.scriviIdro({ ritardi: ore === "" ? altri : { ...altri, [id]: ore } });
      return { testo: ore === "" ? "Si torna al calcolo automatico." : "Ore salvate." };
    }
  }),
  "schermo-intero": () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()),

  nuovo: ({ tipo }) => apri(M.moduloRecord(tipo)),
  modifica: ({ tipo, id }) => apri(M.moduloRecord(tipo, id)),
  elimina: ({ tipo, id }) => {
    const nome = TIPI[tipo].titolo(D.trova(tipo, id));
    apri({
      titolo: `Eliminare ${nome}?`, conferma: "Elimina",
      corpo: `<p class="intero">Si toglie la scheda con tutte le sue scadenze. Subito dopo puoi ancora annullare.</p>`,
      salva: () => ({ annulla: D.elimina(tipo, id), testo: `${nome}: scheda eliminata.`, vai: tipo === "membri" ? "#/membri" : `#/dotazioni/${tipo}` })
    });
  },

  "nuova-scadenza": ({ tipo, id }) => apri(M.moduloScadenza(tipo, id)),
  "modifica-scadenza": ({ tipo, id, sid }) => apri(M.moduloScadenza(tipo, id, sid)),
  "togli-scadenza": ({ tipo, id, sid }) => {
    const annulla = D.togliScadenza(tipo, id, sid);
    mostra({ fermo: true });
    avvisa("Scadenza tolta.", annulla);
  },
  "nuovo-documento": ({ tipo, id }) => apri(M.moduloDocumento(tipo, id)),
  "togli-documento": async ({ tipo, id, did, file }) => {
    const copia = await F.prendi(file).catch(() => null);
    const rimetti = D.togliDocumento(tipo, id, did);
    await F.togli(file).catch(() => {});
    mostra({ fermo: true });
    avvisa("Documento eliminato.", async () => {
      if (copia) await F.rimetti(file, copia);
      rimetti();
    });
  },
  "scarica-documento": async ({ file, nome }) => {
    const f = await F.prendi(file);
    if (!f) throw new Error("Questo file non è sul dispositivo.");
    scaricaFile(nome, new Blob([f.byte], { type: f.tipo }));
  },
  rinnova: ({ tipo, id, sid }) => apri(M.moduloRinnovo(tipo, id, sid)),
  movimento: ({ id, segno }) => apri(M.moduloMovimento(id, Number(segno))),

  report: ({ quale }, tasto) => scaricaPdf(tasto, REPORT[quale]),
  "pdf-scheda": ({ tipo, id }, tasto) => scaricaPdf(tasto, (p) => p.pdfScheda(tipo, id)),
  "pdf-protocollo": ({ id }, tasto) => scaricaPdf(tasto, (p) => p.pdfProtocollo(D.protocollo(id))),
  "condividi-protocollo": async ({ id }, tasto) => {
    const file = await creaPdf(tasto, (p) => p.pdfProtocollo(D.protocollo(id)));
    if (!file) return;
    try {
      await navigator.share({ files: [file], title: D.protocollo(id).oggetto });
    } catch (e) {
      if (e.name !== "AbortError") { scaricaFile(file.name, file); avvisa(`Condivisione non riuscita: ho scaricato ${file.name}`); }
    }
  },

  "conferma-protocollo": async (_, tasto) => {
    const p = D.confermaProtocollo(D.bozza());
    await scaricaPdf(tasto, (pdf) => pdf.pdfProtocollo(p));
    location.hash = `#/documenti/${p.id}`;
  },
  "butta-bozza": () => { D.salvaBozza(null); location.hash = "#/documenti"; avvisa("Bozza eliminata."); },
  "annulla-protocollo": ({ id }) => apri(M.moduloAnnulla(id)),

  ingrandisci: (_, tasto) => {
    const grande = tasto.closest(".pagine-bollettino").classList.toggle("grandi");
    document.querySelectorAll('.pagine-bollettino button').forEach((b) => b.setAttribute("aria-pressed", grande));
    tasto.scrollIntoView({ block: "start" });
  },

  tema: ({ valore }) => {
    localStorage.setItem("tema", valore);
    document.documentElement.dataset.tema = valore;
    mostra({ fermo: true });
  },
  esporta: () => {
    scaricaFile(`gestionale-pernumia-${oggiIso()}.json`, D.esporta(), "application/json");
    avvisa("Copia di sicurezza scaricata.");
  },
  importa: () => {
    const f = document.createElement("input");
    f.type = "file";
    f.accept = ".json,application/json";
    f.onchange = async () => {
      if (!f.files[0]) return;
      const testo = await f.files[0].text();
      apri({
        titolo: "Caricare questa copia?", conferma: "Carica la copia",
        corpo: `<p class="intero">I dati della copia <strong>${esc(f.files[0].name)}</strong> prendono il posto di quelli che vedi ora.</p>`,
        salva: () => { D.importa(testo); return { testo: "Copia caricata." }; }
      });
    };
    f.click();
  },
  "ripristina-demo": () => apri({
    titolo: "Ripartire dai dati di prova?", conferma: "Riparti da capo",
    corpo: `<p class="intero">Tutto quello che hai scritto su questo dispositivo viene cancellato e tornano gli esempi inventati.</p>`,
    salva: async () => { await F.svuota().catch(() => {}); D.ripristinaDemo(); return { testo: "Dati di prova ripristinati.", vai: "#/" }; }
  })
};

document.addEventListener("click", async (e) => {
  const tasto = e.target.closest("[data-az]");
  if (!tasto) return;
  e.preventDefault();
  try {
    await AZIONI[tasto.dataset.az](tasto.dataset, tasto);
  } catch (errore) {
    avvisa(errore.message);
  }
});

document.addEventListener("submit", (e) => {
  const form = e.target.closest("form[data-modulo]");
  if (!form) return;
  e.preventDefault();
  try {
    if (form.dataset.modulo === "protocollo") {
      D.salvaBozza(M.leggiProtocollo(form));
      location.hash = "#/documenti/nuovo?passo=anteprima";
    } else if (form.dataset.modulo === "impostazioni") {
      const v = M.leggi(form);
      D.scriviImpostazioni({ ...v, annoPrimo: Number(oggiIso().slice(0, 4)) });
      mostra({ fermo: true });
      avvisa("Impostazioni salvate.");
    }
  } catch (errore) {
    form.querySelector(".errore").textContent = errore.message;
    form.querySelector(".errore").scrollIntoView({ block: "center" });
  }
});

window.addEventListener("hashchange", () => { if (finestra.open) finestra.close(); mostra(); });

// Un'altra scheda del browser ha modificato i dati: si rileggono.
window.addEventListener("storage", (e) => {
  if (e.key === "gestionale-pernumia" && !finestra.open) { D.carica(); if (!pagina.querySelector("form")) mostra({ fermo: true }); }
});

try { D.carica(); } catch (e) { avvisa(e.message); }
F.pulisci(new Set(D.tuttiIDocumenti().map((d) => d.file))).catch(() => {});
mostra();

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js");
