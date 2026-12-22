// Le schermate di IdroMonitor: fiumi, bacini, pioggia, allerte, scelta delle stazioni.
// La sala operativa a schermo intero è in sala.js.

import * as D from "./dati.js";
import { COLORI, giorni, leggiAllerte, RISCHI } from "./allerte.js";
import { ZONA } from "./config.js";
import { caduta, classeOnda, conSoglie, èPiena, intensita, leggiCatalogo, leggiIdro, LIVELLI, livello, ondeInCorso, PIOGGE, statoFiume, ultimo, variazione } from "./idro.js";
import { capo, indietro, nonTrovata, PDF, vuoto } from "./parti.js";
import { dataBreve, dataLunga, esc, icona, numero, oggiIso, oraMs, piuGiorni, plurale, quantita, semplice } from "./util.js";

const CFD = "https://www.regione.veneto.it/avvisiCFD";

export const andamento = (v) => v === null ? "andamento non disponibile" : Math.abs(v) < 0.02 ? "stabile" : `${v > 0 ? "in salita, +" : "in calo, "}${numero(v)} m in un'ora`;

function estremi(s) {
  const valori = [...s.serie.map((p) => p[1]), ...Object.values(s.soglie).filter((v) => v !== null)];
  if (!valori.length) return [0, 1];
  const min = Math.min(...valori), max = Math.max(...valori), aria = (max - min || 1) * 0.08;
  return [min - aria, max + aria];
}

// L'asta graduata che si vede sugli argini: acqua fino al livello, tre tacche per le soglie.
function asta(s) {
  const [min, max] = estremi(s), u = ultimo(s);
  const y = (v) => 122 - ((v - min) / (max - min)) * 120;
  const passo = [0.5, 1, 2, 5].find((p) => (max - min) / p <= 9) || 10;
  let tacche = "";
  for (let v = Math.ceil(min / passo) * passo; v < max; v += passo) tacche += `<path class="tacca" d="M30 ${y(v).toFixed(1)}h8"/>`;
  return `<svg class="asta" viewBox="0 0 58 124" aria-hidden="true"><rect class="tubo" x="2" y="2" width="26" height="120" rx="4"/>${
    u ? `<rect class="acqua" x="2" y="${y(u[1]).toFixed(1)}" width="26" height="${(122 - y(u[1])).toFixed(1)}" rx="3"/>` : ""}${tacche}${
    ["ordinaria", "moderata", "elevata"].map((k, i) => s.soglie[k] === null ? "" : `<path class="soglia s${i + 1}" d="M2 ${y(s.soglie[k]).toFixed(1)}h48"/>`).join("")}</svg>`;
}

export function cartaFiume(s, piena) {
  const u = ultimo(s), l = statoFiume(s);
  return `<a class="fiume ${l.classe}" href="#/idromonitor/${s.id}">${asta(s)}<div><h3>${esc(s.nome)}</h3>
    <p class="livello">${u ? `${numero(u[1])} m` : "–"}</p><p class="stato">${l.nome}</p>${piena?.onda ? `<p class="onda ${classeOnda(piena.onda, s)}">${icona(èPiena(piena.onda, s) ? "warning" : "info")}<span>${testoOnda(piena.onda, s)}</span></p>` : ""}
    <small>${u ? `${livello(s) < 0 ? "" : `${andamento(variazione(s.serie))}<br>`}rilevato il ${oraMs(u[0])}, a ${s.km} km da Pernumia` : "nessun dato ricevuto da ARPAV"}</small></div></a>`;
}

const FONTE = `Dati ARPAV non convalidati, con soglie del Centro Funzionale o scelte dal gruppo. Non sostituiscono i <a href="${CFD}" target="_blank" rel="noopener">bollettini del Centro Funzionale Decentrato</a>.`;

function vecchi(n, tot) {
  return n ? `<p class="errore" style="margin-bottom:24px">${n === tot ? "I dati qui sotto sono vecchi" : `${plurale(n, "stazione ha un dato vecchio o mancante", "stazioni hanno dati vecchi o mancanti")}`}: guarda sempre l'ora di rilevazione prima di decidere.</p>` : "";
}

export const mm = (v) => `${numero(v, 1)} mm`;

export function rigaPioggia(piogge) {
  const buone = piogge.filter((p) => intensita(p) >= 0);
  if (!buone.length) return `<p class="tenue">Pioggia: nessun dato recente.</p>`;
  const max = (ore) => buone.reduce((a, b) => (caduta(b, ore) > caduta(a, ore) ? b : a));
  const giorno = max(24), ora = max(1);
  const testo = caduta(giorno, 24) === 0 ? "Nessuna pioggia nelle ultime 24 ore"
    : `${mm(caduta(giorno, 24))} in 24 ore a ${esc(giorno.nome)}${caduta(ora, 1) > 0 ? `<br>${mm(caduta(ora, 1))} nell'ultima ora a ${esc(ora.nome)}` : ""}`;
  return `<ul class="lista"><li><a class="voce" href="#/idromonitor/pioggia"><span><strong>Pioggia più intensa vicino a Pernumia</strong><small>${testo}</small></span>${icona("caret-right")}</a></li></ul>`;
}

function cartaPioggia(p) {
  if (!p.fine) return `<article class="fiume pioggia ln"><div><h3>${esc(p.nome)}</h3><p class="livello">–</p><p class="stato">Nessun dato ricevuto</p><small>a ${p.km} km</small></div></article>`;
  const l = PIOGGE[intensita(p)], ore = p.ore.slice(-24), cima = Math.max(2, ...ore);
  return `<article class="fiume pioggia ${l.classe}"><div><h3>${esc(p.nome)}</h3>
    <p class="livello">${mm(caduta(p, 1))} <span class="tenue">in un'ora</span></p><p class="stato">${l.nome}</p>
    <div class="barre" role="img" aria-label="Pioggia ora per ora nelle ultime 24 ore, massimo ${mm(Math.max(...ore))} in un'ora">${ore.map((v) => `<i style="height:${v ? Math.max(6, (v / cima) * 100).toFixed(0) : 0}%"></i>`).join("")}</div>
    <small class="estremi"><span>24 ore prima</span><span>ultima ora</span></small>
    <dl class="cumulate">${[3, 6, 24, 48].map((h) => `<div><dt>${h} ore</dt><dd>${numero(caduta(p, h), 1)}</dd></div>`).join("")}</dl>
    <small>millimetri, rilevati il ${oraMs(p.fine)}, a ${p.km} km da Pernumia</small></div></article>`;
}

// ---------- piena in arrivo ----------

const ore = (v) => (v < 0.75 ? "mezz'ora" : `${quantita(Math.round(v * 2) / 2)} ${Math.round(v * 2) / 2 === 1 ? "ora" : "ore"}`);
const giornoOra = (t) => new Date(t).toLocaleString("it-IT", { weekday: "short", hour: "2-digit", minute: "2-digit" });

// Con lo scarto si dà un intervallo, non un'ora precisa che non si può conoscere.
function tempi(o) {
  if (o.scarto < 0.75) return `${o.tra_ore < 0.75 ? "tra meno di un'ora" : `tra circa ${ore(o.tra_ore)}`}, ${giornoOra(o.arrivo)}`;
  return `tra ${quantita(Math.max(0, Math.floor(o.tra_ore - o.scarto)))} e ${quantita(Math.ceil(o.tra_ore + o.scarto))} ore`;
}

export function testoOnda(o, s) {
  if (o.stato === "arrivata") return `La salita vista a ${esc(luogo(o.da))} è già arrivata qui`;
  const soglia = o.allerta_prevista > livello(s) ? `, oltre la ${LIVELLI[o.allerta_prevista].nome.toLowerCase()}` : "";
  return `${èPiena(o, s) ? "Piena" : "Salita"} in arrivo ${tempi(o)}: +${numero(o.aumento_atteso)} m, fino a circa ${numero(o.livello_previsto)} m${soglia}`;
}

// Per i riquadri piccoli della sala operativa.
export const ondaBreve = (o, s) => (o.stato === "arrivata" ? "Salita già arrivata" : `${èPiena(o, s) ? "Piena" : "Salita"} ${tempi(o).split(",")[0]}: fino a ${numero(o.livello_previsto)} m`);

// «Adige a Verona» diventa «Verona»
export const luogo = (nome) => nome.replace(/^.*?\sa(?:d)?\s/, "");

const FONTI = {
  manuale: () => "scritto a mano",
  calcolato: (r) => `calcolato dalle misure degli ultimi giorni (somiglianza ${Math.round(r.correlazione * 100)}%)`,
  storico: () => "calcolato in una piena passata",
  distanza: () => "ricavato solo dalla distanza, molto approssimativo"
};

const percorrenza = (r) => (!r ? "tempo sconosciuto" : r.scarto ? `da ${quantita(Math.round((r.ore - r.scarto) * 2) / 2)} a ${quantita(Math.round((r.ore + r.scarto) * 2) / 2)} ore` : `circa ${ore(r.ore)}`);

const STIMA = "Stima indicativa: guarda la salita a monte e il tempo che impiega a scendere. Non vede affluenti, casse di espansione, manovre idrauliche e rotture.";

// Le cose da sapere subito, uguali in Home e in cima a IdroMonitor: allerte e piene in arrivo.
export function avvisi(idro, allerte) {
  const righe = [];
  for (const g of giorni(allerte)) if (g.max > 0) {
    const quali = Object.entries(RISCHI).filter(([k]) => g.giorno.rischi[k] > 0).map(([k, n]) => `${n.toLowerCase()} ${COLORI[g.giorno.rischi[k]].nome.toLowerCase().replace("allerta ", "")}`);
    righe.push([g.max, "#/idromonitor/allerte", `${COLORI[g.max].nome} ${g.nome.toLowerCase()} in zona ${ZONA}`, `Rischio ${quali.join(", ")}`]);
  }
  for (const { s, onda } of ondeInCorso(idro)) if (s.seguita && èPiena(onda, s)) righe.push([Math.max(1, onda.allerta_prevista), `#/idromonitor/${s.id}`, esc(s.nome), testoOnda(onda, s)]);
  return righe.map(([l, href, t, d]) => `<a class="avviso l${l}" href="${href}">${icona("warning")}<span><strong>${t}</strong><small>${d}</small></span></a>`).join("");
}

// ---------- pagine ----------

function testata(attiva, sotto) {
  const voce = (via, nome) => `<a href="#/idromonitor${via && `/${via}`}"${attiva === via ? ' aria-current="page"' : ""}>${nome}</a>`;
  return `${capo("IdroMonitor", sotto, `<a class="btn primo" href="#/idromonitor/sala">${icona("gauge")}Sala operativa</a><button class="btn" data-az="aggiorna-idro">${icona("arrows-clockwise")}Aggiorna</button>`)}
    <nav class="segmenti filtri-idro" aria-label="Sezioni di IdroMonitor">${voce("", "Fiumi")}${voce("bacini", "Bacini")}${voce("pioggia", "Pioggia")}${voce("allerte", "Allerte")}</nav>`;
}

const sceltaStazioni = (tipo) => `<a class="btn" href="#/idromonitor/scegli${tipo === "piogge" ? "/pioggia" : ""}">${icona("star")}Scegli ${tipo === "piogge" ? "i pluviometri" : "le stazioni"}</a>`;
const report = `<button class="btn" data-az="report" data-quale="idro">${PDF}Report PDF</button>`;

export async function fiumi() {
  const [idro, allerte] = await Promise.all([leggiIdro(), leggiAllerte()]);
  const { stazioni, piene } = idro;
  return {
    titolo: "IdroMonitor",
    html: `${testata("", "Le tacche colorate sull'asta sono le tre soglie: ordinaria, moderata, elevata.")}${avvisi(idro, allerte)}
      ${vecchi(stazioni.filter((s) => livello(s) < 0).length, stazioni.length)}
      ${stazioni.length ? `<div class="fiumi">${stazioni.map((s) => cartaFiume(s, piene[s.id])).join("")}</div>` : vuoto("Non segui nessuna stazione.")}
      <div class="tasti sotto">${sceltaStazioni("fiumi")}${report}</div><p class="tenue">${FONTE}</p>`
  };
}

export async function pioggia() {
  const { piogge } = await leggiIdro();
  return {
    titolo: "IdroMonitor, pioggia",
    html: `${testata("pioggia", "Pioggia ora per ora, dal pluviometro dove piove di più.")}
      ${vecchi(piogge.filter((p) => intensita(p) < 0).length, piogge.length)}
      ${piogge.length ? `<div class="fiumi">${piogge.map(cartaPioggia).join("")}</div>` : vuoto("Non segui nessun pluviometro.")}
      <div class="tasti sotto">${sceltaStazioni("piogge")}${report}</div><p class="tenue">${FONTE}</p>`
  };
}

function tratto(e, s) {
  const o = e.onda;
  return `<li class="tratto${o?.stato === "in_arrivo" ? ` piena ${classeOnda(o, s)}` : ""}">${icona("arrow-right")}<div><span>${percorrenza(e.ritardo)} <span class="tenue">${e.ritardo ? FONTI[e.ritardo.fonte](e.ritardo) : ""}</span></span>${o ? `<strong>${testoOnda(o, s)}</strong>` : ""}</div></li>`;
}

function filaFiume(nome, stazioni, piene) {
  return `<section class="blocco"><header><h2>${esc(nome)}</h2><span class="tenue">da monte a valle</span></header><ol class="corso">${stazioni.map((s) => {
    const u = ultimo(s), l = statoFiume(s), e = piene[s.id];
    return `${e?.monte ? tratto(e, s) : ""}<li class="${l.classe}"><a href="#/idromonitor/${s.id}"><i aria-hidden="true"></i><span><strong>${esc(luogo(s.nome))}${s.seguita ? "" : ' <small class="tenue">non seguita</small>'}</strong><small><span class="stato">${l.nome}</span>${livello(s) < 0 ? "" : `, ${andamento(variazione(s.serie))}`}</small></span><b>${u ? `${numero(u[1])} m` : "–"}</b></a></li>`;
  }).join("")}</ol></section>`;
}

export async function bacini(scelto) {
  const [idro, cat] = await Promise.all([leggiIdro({ anche: scelto }), leggiCatalogo()]);
  const nomi = [...new Set(cat.fiumi.map((s) => s.fiume).filter(Boolean))].sort((a, b) => a.localeCompare(b, "it"));
  const seguiti = [...new Set(idro.stazioni.map((s) => s.fiume).filter(Boolean))].sort((a, b) => a.localeCompare(b, "it"));
  const mostrati = scelto ? [scelto] : seguiti;
  if (scelto && !nomi.includes(scelto)) return nonTrovata();
  return {
    titolo: "Bacini",
    html: `${testata("bacini", "Le stazioni di ogni fiume in ordine, con il tempo che la piena impiega da una all'altra.")}
      <div class="campo scelta-fiume"><label for="fiume">Fiume</label><select id="fiume"><option value="">Quelli che seguo</option>${nomi.map((n) => `<option${n === scelto ? " selected" : ""}>${esc(n)}</option>`).join("")}</select></div>
      ${mostrati.length ? `<div class="corsi">${mostrati.map((f) => filaFiume(f, idro.tutte.filter((s) => s.fiume === f), idro.piene)).join("")}</div>` : vuoto("Non segui nessuna stazione.", sceltaStazioni("fiumi"))}
      <p class="tenue">${STIMA}</p><p class="tenue">${FONTE}</p>`,
    dopo: (el) => { el.querySelector("#fiume").addEventListener("change", (e) => (location.hash = `#/idromonitor/bacini${e.target.value && `/${encodeURIComponent(e.target.value)}`}`)); }
  };
}

export async function allerte() {
  const a = await leggiAllerte();
  const giorno = ({ nome, data, giorno: g, max }) => `<section class="allerta ${max === null ? "ln" : COLORI[max].classe}"><h2>${nome}, ${dataLunga(data)}</h2>${g
    ? `<p class="livello stato">${max === null ? "Non leggibile" : COLORI[max].nome}</p><dl>${Object.entries(RISCHI).map(([k, n]) => `<div class="l${g.rischi[k] ?? "n"}"><dt>${n}</dt><dd class="stato">${g.rischi[k] === null ? "non leggibile" : COLORI[g.rischi[k]].nome}</dd></div>`).join("")}</dl>`
    : `<p class="livello stato">Non disponibile</p><p>${nome === "Domani" ? "Il bollettino con la giornata di domani esce di solito tra le 14 e le 16." : "Non ho un bollettino che copra oggi: apri quello della Regione."}</p>`}</section>`;
  const emesso = a && `${dataBreve(a.emesso.slice(0, 10))} alle ${a.emesso.slice(11)}`;
  // Il sito della Regione a volte non risponde al gestionale: un elenco fermo farebbe credere
  // che non ci sia niente di nuovo, quindi dopo due giorni non si mostra più.
  const elenco = a?.bollettini || [], recenti = elenco[0]?.data >= piuGiorni(oggiIso(), -1) ? elenco : [];
  return {
    titolo: "Allerte",
    html: `${testata("allerte", `Pernumia è nella zona ${ZONA}${a ? `: ${esc(a.zona)}` : ""}.`)}
      <div class="allerte">${giorni(a).map(giorno).join("")}</div>
      <p class="tenue sotto">${a ? `Dal bollettino nazionale emesso il ${emesso}, che riporta le valutazioni della Regione. ` : ""}Vento, neve, ghiaccio e caldo non sono compresi: si leggono solo nel documento della Regione, che è quello che fa fede.</p>
      <section class="blocco"><header><h2>Bollettini del Centro Funzionale</h2></header>
        <p><a class="btn primo" href="${CFD}" target="_blank" rel="noopener">${icona("file-text")}Apri i bollettini della Regione</a></p>
        ${recenti.length ? `<ul class="lista sotto">${recenti.map((b) => `<li><a class="voce" href="${esc(b.url)}" target="_blank" rel="noopener"><span><strong>${esc(b.titolo)}</strong><small>${dataLunga(b.data)}, PDF</small></span>${icona("file-pdf")}</a></li>`).join("")}</ul>` : ""}</section>
      <p class="tenue">Allerte: Dipartimento della Protezione Civile, dati aperti CC-BY 4.0. Bollettini: Regione del Veneto.</p>`
  };
}

// ---------- scelta delle stazioni ----------

export async function scegli(piogge) {
  const cat = await leggiCatalogo();
  const tipo = piogge ? "piogge" : "fiumi";
  const casella = (s, nome, sotto, scelti) => `<label class="spunta"><input type="checkbox" value="${s.id}"${scelti.has(s.id) ? " checked" : ""}><span><strong>${esc(nome)}</strong><small>${sotto}</small></span></label>`;
  const gruppi = new Map();
  if (!piogge) for (const s of cat.fiumi) gruppi.set(s.fiume || "Altre stazioni", [...(gruppi.get(s.fiume || "Altre stazioni") || []), s]);
  const nomi = [...gruppi.keys()].sort((a, b) => (a === "Altre stazioni") - (b === "Altre stazioni") || a.localeCompare(b, "it"));

  const elenco = (testo) => {
    const scelti = new Set(D.idro()[tipo]), parole = semplice(testo).split(/\s+/).filter(Boolean);
    const trova = (s) => parole.every((p) => semplice(s.nome).includes(p));
    if (piogge) {
      const l = cat.piogge.filter(trova);
      return l.length ? `<div class="lista">${l.map((s) => casella(s, s.nome, `a ${s.km} km da Pernumia`, scelti)).join("")}</div>` : vuoto("Nessun pluviometro con questo nome.");
    }
    return nomi.map((n) => {
      const tutte = gruppi.get(n), l = tutte.filter(trova), si = tutte.filter((s) => scelti.has(s.id)).length;
      if (!l.length) return "";
      return `<details class="gruppo"${parole.length ? " open" : ""} data-gruppo="${esc(n)}"><summary><strong>${esc(n)}</strong><span class="tenue">${si ? `${si} di ${tutte.length} seguite` : plurale(tutte.length, "stazione", "stazioni")}</span></summary>
        ${tutte.length > 1 ? `<button class="btn piccolo quieto" data-tutte="${esc(n)}" data-si="${si < tutte.length ? 1 : ""}">${si < tutte.length ? "Segui tutte" : "Togli tutte"}</button>` : ""}
        ${l.map((s) => casella(s, s.nome, `a ${s.km} km da Pernumia${conSoglie(s) ? "" : ", senza soglie"}`, scelti)).join("")}</details>`;
    }).join("") || vuoto("Nessuna stazione con questo nome.");
  };
  const conto = () => { const n = D.idro()[tipo].length; return piogge ? plurale(n, "pluviometro seguito", "pluviometri seguiti") : plurale(n, "stazione seguita", "stazioni seguite"); };
  return {
    titolo: "Scegli le stazioni",
    html: `${indietro(piogge ? "#/idromonitor/pioggia" : "#/idromonitor", "IdroMonitor")}${capo("Scegli che cosa seguire", `<span id="conto" role="status">${conto()}</span>. La scelta si salva da sola su questo dispositivo.`)}
      <div class="filtri"><nav class="segmenti" aria-label="Fiumi o pioggia"><a href="#/idromonitor/scegli"${piogge ? "" : ' aria-current="page"'}>Fiumi</a><a href="#/idromonitor/scegli/pioggia"${piogge ? ' aria-current="page"' : ""}>Pluviometri</a></nav>
      <div class="cerca">${icona("magnifying-glass")}<input type="search" id="cerca" aria-label="Cerca una stazione" placeholder="${piogge ? "Nome del luogo" : "Fiume o luogo"}"></div></div><div id="righe">${elenco("")}</div>`,
    dopo: (el) => {
      const righe = el.querySelector("#righe"), cerca = el.querySelector("#cerca");
      // si ridisegna solo il conteggio del gruppo: le caselle non devono spostarsi sotto il dito
      const ridisegna = () => {
        const aperti = new Set([...righe.querySelectorAll("details[open]")].map((d) => d.dataset.gruppo));
        righe.innerHTML = elenco(cerca.value);
        righe.querySelectorAll("details").forEach((d) => { if (aperti.has(d.dataset.gruppo)) d.open = true; });
      };
      const segna = (ids, si) => { D.segui(tipo, ids, si); el.querySelector("#conto").textContent = conto(); };
      cerca.addEventListener("input", () => (righe.innerHTML = elenco(cerca.value)));
      righe.addEventListener("change", (e) => {
        segna([e.target.value], e.target.checked);
        ridisegna();
        righe.querySelector(`input[value="${e.target.value}"]`)?.focus({ preventScroll: true });
      });
      righe.addEventListener("click", (e) => {
        const t = e.target.closest("[data-tutte]");
        if (!t) return;
        segna(gruppi.get(t.dataset.tutte).map((s) => s.id), !!t.dataset.si);
        ridisegna();
        righe.querySelector(`[data-tutte="${CSS.escape(t.dataset.tutte)}"]`)?.focus({ preventScroll: true });
      });
    }
  };
}

// ---------- una stazione ----------

const ORIGINE = { cfd: "Centro Funzionale, DGR 1875/2019", gruppo: "Impostate dal gruppo, da verificare", stima: "Stimate dal gestionale, non ufficiali" };

function previsione(s, e) {
  if (!e?.monte) return `<p>${s.fiume ? "È la prima stazione a monte di questo fiume: da qui la piena si può solo osservare." : "Questa stazione non è in fila su un fiume, quindi non si può stimare l'arrivo di una piena."}</p>${e?.valle ? `<p class="tenue">Dopo viene <a href="#/idromonitor/${e.valle.id}">${esc(luogo(e.valle.nome))}</a>.</p>` : ""}`;
  const r = e.ritardo;
  return `${e.onda ? `<p class="avviso ${classeOnda(e.onda, s)}">${icona(èPiena(e.onda, s) ? "warning" : "info")}<span><strong>${testoOnda(e.onda, s)}</strong></span></p>`
    : `<p>${s.vecchia || e.monte.vecchia ? "Le misure sono vecchie: adesso la stima non si può fare." : "Nessuna piena in arrivo: a monte il livello non sta salendo."}</p>`}
    <dl class="dati"><div><dt>Stazione a monte</dt><dd><a href="#/idromonitor/${e.monte.id}">${esc(luogo(e.monte.nome))}</a></dd></div>
    <div><dt>Tempo di arrivo da lì</dt><dd>${percorrenza(r)}<br><span class="tenue">${r ? FONTI[r.fonte](r) : ""}</span></dd></div>
    ${e.valle ? `<div><dt>Stazione a valle</dt><dd><a href="#/idromonitor/${e.valle.id}">${esc(luogo(e.valle.nome))}</a></dd></div>` : ""}</dl>
    <p class="tasti sotto"><button class="btn" data-az="ore-monte" data-id="${s.id}">${icona("clock")}Scrivi le ore a mano</button></p>
    <p class="tenue">${STIMA}</p>`;
}

export async function fiume(id) {
  const { tutte, piene } = await leggiIdro({ anche: id }), s = tutte.find((x) => x.id === id);
  if (!s) return nonTrovata();
  const u = ultimo(s), l = statoFiume(s);
  const righe = [["Livello", u ? `${numero(u[1])} m` : "–"], ["Stato", `<span class="stato">${l.nome}</span>`], ["Andamento", livello(s) < 0 ? "non disponibile: dato vecchio" : andamento(variazione(s.serie))],
    ...(conSoglie(s) ? [["Soglia ordinaria", s.soglie.ordinaria], ["Soglia moderata", s.soglie.moderata], ["Soglia elevata", s.soglie.elevata]].map(([n, v]) => [n, v === null ? "–" : `${numero(v)} m`]) : []),
    ["Origine delle soglie", conSoglie(s) ? ORIGINE[s.fonte_soglie] : "Nessuna soglia disponibile"]];
  return {
    titolo: s.nome,
    html: `${indietro("#/idromonitor", "IdroMonitor")}${capo(s.nome, u ? `Rilevato il ${oraMs(u[0])}` : "", `<button class="btn" data-az="segui" data-id="${s.id}" data-si="${s.seguita ? "" : 1}">${icona("star")}${s.seguita ? "Non seguire più" : "Segui"}</button>`)}${vecchi(livello(s) < 0 ? 1 : 0, 1)}
      <div class="due"><div><section class="blocco"><header><h2>Ultimi 3 giorni disponibili</h2></header><figure class="grafico"><p class="lettura" id="lettura"></p><div id="tela"></div>${piene[s.id]?.onda?.stato === "in_arrivo" ? `<p class="tenue">Il tratteggio è la salita stimata.</p>` : ""}</figure></section>
      <section class="blocco"><header><h2>Arrivo della piena</h2>${s.fiume ? `<a href="#/idromonitor/bacini/${encodeURIComponent(s.fiume)}">Tutto il fiume</a>` : ""}</header>${previsione(s, piene[s.id])}</section></div>
      <section class="blocco"><header><h2>Adesso</h2></header><dl class="dati ${l.classe}">${righe.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}</dl></section></div><p class="tenue">${FONTE}</p>`,
    dopo: (el) => { grafico(el.querySelector("#tela"), el.querySelector("#lettura"), s, { onda: piene[s.id]?.onda }); }
  };
}

// onda: la previsione, disegnata tratteggiata dopo l'ultima misura. ore: quante ore mostrare (tutte se manca).
// lettura: dove scrivere il valore toccato; se manca il grafico riempie il suo riquadro e non si tocca.
export function grafico(tela, lettura, s, { onda, ore: quante } = {}) {
  if (s.serie.length < 2) return void (tela.innerHTML = "<p>Nessun dato da disegnare.</p>");
  const u = ultimo(s), serie = quante ? s.serie.filter((p) => p[0] >= u[0] - quante * 3600e3) : s.serie;
  const previsto = onda?.stato === "in_arrivo" && onda.arrivo > u[0] ? [onda.arrivo, onda.livello_previsto] : null;
  const disegna = () => {
    const W = tela.clientWidth, H = lettura ? 260 : tela.clientHeight, sx = 40, giu = 26, su = 10;
    if (W < 80 || H < 60) return;
    const [min, max] = estremi({ soglie: s.soglie, serie: previsto ? [...serie, previsto] : serie }), t0 = serie[0][0], t1 = previsto ? previsto[0] : u[0];
    const x = (t) => sx + ((t - t0) / (t1 - t0 || 1)) * (W - sx - 8);
    const y = (v) => H - giu - ((v - min) / (max - min)) * (H - giu - su);
    const passo = [0.1, 0.25, 0.5, 1, 2, 5].find((p) => (max - min) / p <= Math.min(6, (H - giu - su) / 22)) || 10;
    let griglia = "";
    for (let v = Math.ceil(min / passo) * passo; v < max; v += passo) griglia += `<path class="griglia" d="M${sx} ${y(v)}H${W - 8}"/><text x="${sx - 6}" y="${y(v) + 4}" text-anchor="end">${numero(v, passo < 0.5 ? 2 : 1)}</text>`;
    // una tacca ogni 6 ore se il periodo è breve, altrimenti una al giorno
    const breve = t1 - t0 < 40 * 3600e3, tacca = new Date(t0);
    tacca.setHours(breve ? Math.floor(tacca.getHours() / 6) * 6 + 6 : 24, 0, 0, 0);
    let libero = 0;
    for (; tacca.getTime() < t1; tacca.setHours(tacca.getHours() + (breve ? 6 : 24))) {
      const gx = x(tacca.getTime()), testo = gx < W - 44 && gx > libero;
      if (testo) libero = gx + 48;
      griglia += `<path class="griglia" d="M${gx} ${su}V${H - giu}"/>${testo ? `<text x="${gx + 4}" y="${H - 8}">${breve ? tacca.toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }) : tacca.toLocaleDateString("it-IT", { day: "numeric", month: "short" })}</text>` : ""}`;
    }
    const punto = (p) => `${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`, valori = serie.map((p) => p[1]);
    tela.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Livello del fiume: minimo ${numero(Math.min(...valori))} metri, massimo ${numero(Math.max(...valori))} metri${previsto ? `, previsto ${numero(previsto[1])} metri` : ""}">${griglia}${
      ["ordinaria", "moderata", "elevata"].map((k, i) => s.soglie[k] === null ? "" : `<path class="soglia s${i + 1}" d="M${sx} ${y(s.soglie[k])}H${W - 8}"/>`).join("")}
      <path class="curva" d="M${serie.map(punto).join("L")}"/>${previsto ? `<path class="curva prevista" d="M${punto(u)}L${punto(previsto)}"/>` : ""}<path class="mirino" d=""/><circle class="punto" r="${lettura ? 5 : 4}" cx="${x(u[0])}" cy="${y(u[1])}"/></svg>`;
    if (!lettura) return;
    const segna = (p) => {
      tela.querySelector(".mirino").setAttribute("d", `M${x(p[0])} ${su}V${H - giu}`);
      const c = tela.querySelector(".punto");
      c.setAttribute("cx", x(p[0])); c.setAttribute("cy", y(p[1]));
      lettura.innerHTML = `<strong>${numero(p[1])} m</strong> <span class="tenue">${oraMs(p[0])}</span>`;
    };
    segna(u);
    const svg = tela.querySelector("svg");
    svg.addEventListener("pointermove", (e) => {
      const t = t0 + ((e.clientX - svg.getBoundingClientRect().left - sx) / (W - sx - 8)) * (t1 - t0);
      segna(serie.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a)));
    });
    svg.addEventListener("pointerleave", () => segna(u));
  };
  let misura = "";
  new ResizeObserver(() => {
    const nuova = `${tela.clientWidth}x${lettura ? 0 : tela.clientHeight}`;
    if (nuova !== misura) { misura = nuova; disegna(); }
  }).observe(tela);
}
