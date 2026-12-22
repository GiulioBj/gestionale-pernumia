// Le schermate. Ogni funzione restituisce { titolo, html, dopo }.

import * as D from "./dati.js";
import { DOTAZIONI, ENTE, TIPI } from "./config.js";
import { caduta, intensita, LIVELLI, leggiIdro, livello, PIOGGE, ultimo, variazione } from "./idro.js";
import { campo } from "./moduli.js";
import { dataBreve, dataLunga, esc, icona, iniziali, numero, oggiIso, oraMs, piuGiorni, plurale, quando, quantita } from "./util.js";

const via = (tipo, id) => (tipo === "membri" ? `#/membri/${id}` : `#/dotazioni/${tipo}/${id}`);
const h1 = (t) => `<h1 tabindex="-1">${esc(t)}</h1>`;
const capo = (t, sotto = "", tasti = "") => `<div class="capo"><div>${h1(t)}${sotto ? `<p>${sotto}</p>` : ""}</div>${tasti ? `<div class="tasti">${tasti}</div>` : ""}</div>`;
const indietro = (href, testo) => `<a class="indietro" href="${href}">${icona("caret-left")}${esc(testo)}</a>`;
const vuoto = (testo, tasto = "") => `<div class="vuoto"><p>${testo}</p>${tasto}</div>`;
const PDF = icona("file-pdf");

export const nonTrovata = () => ({
  titolo: "Pagina non trovata",
  html: `${capo("Pagina non trovata", "Forse la scheda è stata eliminata.")}<a class="btn" href="#/">Vai alla Home</a>`
});

// ---------- scadenze ----------

const MESE = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];

function rigaScadenza(s, { conSoggetto = true, modifica = false } = {}) {
  const [a, m, g] = s.data.split("-");
  const dati = `data-tipo="${s.area}" data-id="${s.recordId}" data-sid="${s.id}"`;
  const nome = `${s.tipo}, ${s.soggetto}`;
  return `<li class="scadenza ${s.stato}${modifica ? " modificabile" : ""}">
    <div class="giorno"><b>${Number(g)}</b>${MESE[m - 1]}<br>${a}</div>
    <div>${conSoggetto
      ? `<strong><a href="${via(s.area, s.recordId)}">${esc(s.soggetto)}</a></strong><small>${esc(s.tipo)}</small>`
      : `<strong>${esc(s.tipo)}</strong>`}<small class="stato ${s.stato}">${quando(s.giorni)}</small></div>
    <div class="tasti"><button class="btn piccolo quieto" data-az="rinnova" ${dati} aria-label="Rinnova ${esc(nome)}">Rinnova</button>${modifica
      ? `<button class="btn piccolo quieto" data-az="modifica-scadenza" ${dati} aria-label="Modifica ${esc(nome)}">${icona("pencil-simple")}</button><button class="btn piccolo quieto pericolo" data-az="togli-scadenza" ${dati} aria-label="Togli ${esc(nome)}">${icona("trash")}</button>` : ""}</div>
  </li>`;
}

export function scadenze(filtri) {
  const stato = filtri.get("stato") || "", area = filtri.get("area") || "";
  const pre = D.impostazioni().preavviso;
  const inArea = D.tutteLeScadenze().filter((s) => !area || s.area === area);
  const conta = (k) => inArea.filter((s) => s.stato === k).length;
  const link = (nuovoStato, nuovaArea) => {
    const q = new URLSearchParams();
    if (nuovoStato) q.set("stato", nuovoStato);
    if (nuovaArea) q.set("area", nuovaArea);
    return `#/scadenze${q.toString() && `?${q}`}`;
  };
  const scelta = (k, nome, n) => `<a href="${link(k, area)}"${k === stato ? ' aria-current="true"' : ""}>${nome} <span>${n}</span></a>`;
  const gruppi = [["scaduta", "Scadute"], ["vicina", `Entro ${pre} giorni`], ["regolare", "Più avanti"]];
  return {
    titolo: "Scadenze",
    html: `${capo("Scadenze", "Membri, mezzi, D.P.I., attrezzature e materiali in un elenco solo.", `<button class="btn" data-az="report" data-quale="scadenze">${PDF}Scarica PDF</button>`)}
      <div class="filtri">
        <nav class="segmenti" aria-label="Filtra per stato">${scelta("", "Tutte", inArea.length)}${gruppi.map(([k, n]) => scelta(k, n, conta(k))).join("")}</nav>
        <div class="campo"><label for="area">Mostra</label><select id="area"><option value="">Tutto</option>${Object.entries(TIPI).map(([k, t]) => `<option value="${k}"${k === area ? " selected" : ""}>${t.plurale}</option>`).join("")}</select></div>
      </div>
      ${gruppi.filter(([k]) => !stato || stato === k).map(([k, nome]) => {
        const lista = inArea.filter((s) => s.stato === k);
        return lista.length ? `<section class="blocco"><header><h2>${nome}</h2></header><ul class="lista">${lista.map((s) => rigaScadenza(s)).join("")}</ul></section>` : "";
      }).join("") || vuoto("Nessuna scadenza con questi filtri.", `<a class="btn" href="#/scadenze">Mostra tutte</a>`)}`,
    dopo: (el) => el.querySelector("#area").addEventListener("change", (e) => (location.hash = link(stato, e.target.value)))
  };
}

// ---------- Home ----------

function lineaTempo(tutte) {
  const scadute = tutte.filter((s) => s.stato === "scaduta");
  const pre = D.impostazioni().preavviso;
  const settimane = Array.from({ length: 13 }, (_, i) => tutte.filter((s) => s.giorni >= i * 7 && s.giorni < i * 7 + 7));
  const colonna = (lista, classe, nome) => `<li class="${classe}" title="${esc(`${nome}: ${lista.length}`)}">${lista.length ? `<b>${lista.length}</b>` : ""}${lista.slice(0, 5).map((s) => `<i class="${s.stato}"></i>`).join("")}</li>`;
  const oggi = oggiIso();
  const mese = (i) => { const [, m, g] = piuGiorni(oggi, i * 7).split("-"); return `${Number(g)} ${MESE[m - 1]}`; };
  const prossime = settimane.flat().length;
  return `<section class="linea-tempo" aria-label="Scadenze delle prossime 13 settimane">
    <p class="solo-lettori">${scadute.length} scadute e ${prossime} in arrivo nelle prossime 13 settimane.</p>
    <div aria-hidden="true"><ul class="settimane">${colonna(scadute, "scaduta", "Scadute")}${settimane.map((l, i) =>
      colonna(l, i * 7 <= pre ? "vicina" : "regolare", `Settimana dal ${mese(i)}`)).join("")}</ul>
    <div class="tacche"><span>Scadute</span>${settimane.map((_, i) => `<span>${i === 0 ? "Oggi" : i % 4 === 0 ? mese(i) : ""}</span>`).join("")}</div></div>
  </section>`;
}

export function home() {
  const tutte = D.tutteLeScadenze();
  const scadute = tutte.filter((s) => s.stato === "scaduta").length;
  const vicine = tutte.filter((s) => s.stato === "vicina").length;
  const urgenti = tutte.filter((s) => s.stato !== "regolare");
  const scorte = D.elenco("materiali").filter(D.sottoScorta);
  const pre = D.impostazioni().preavviso;
  const frase = !scadute && !vicine ? "Tutto in regola" : [scadute && plurale(scadute, "scaduta", "scadute"), vicine && `${vicine} entro ${pre} giorni`].filter(Boolean).join(", ");
  return {
    titolo: "Home",
    html: `${capo(frase, `Le scadenze del gruppo al ${dataLunga(oggiIso())}`)}
      ${lineaTempo(tutte)}
      <div class="due">
        <section class="blocco"><header><h2>Da sistemare</h2><a href="#/scadenze">Tutte le scadenze</a></header>
          ${urgenti.length ? `<ul class="lista">${urgenti.slice(0, 6).map((s) => rigaScadenza(s)).join("")}</ul>` : vuoto("Niente in scadenza nei prossimi giorni.")}
        </section>
        <div>
          <section class="blocco"><header><h2>IdroMonitor</h2><a href="#/idromonitor">Fiumi e pioggia</a></header><div class="fiumi" id="fiumi-home"><p class="tenue">Leggo i livelli…</p></div></section>
          <section class="blocco"><header><h2>Da riordinare</h2><a href="#/dotazioni/materiali">Magazzino</a></header>
            ${scorte.length ? `<ul class="lista">${scorte.map((r) => `<li><a class="voce" href="${via("materiali", r.id)}"><span><strong>${esc(r.nome)}</strong><small>${quantita(r.giacenza)} ${esc(r.unita)}, minimo ${quantita(r.minima)}</small></span>${icona("caret-right")}</a></li>`).join("")}</ul>` : vuoto("Le scorte sono sopra il minimo.")}
          </section>
          <section class="blocco"><header><h2>Membri</h2></header><ul class="lista"><li><a class="voce" href="#/membri"><span><strong>${plurale(D.elenco("membri").length, "membro", "membri")}</strong><small>Contatti, corsi e idoneità</small></span>${icona("caret-right")}</a></li></ul></section>
        </div>
      </div>`,
    dopo: async (el) => {
      const area = el.querySelector("#fiumi-home");
      try {
        area.innerHTML = await leggiIdro().then(({ stazioni, piogge }) => stazioni.slice(0, 2).map(cartaFiume).join("") + rigaPioggia(piogge));
      } catch (e) {
        area.innerHTML = vuoto(esc(e.message));
      }
    }
  };
}

// ---------- archivi: membri e dotazioni ----------

function voceRecord(tipo, r, conTipo) {
  const T = TIPI[tipo], s = D.scadenzeDi(tipo, r)[0];
  const destra = tipo === "materiali" && !(s && s.stato !== "regolare")
    ? `<small class="${D.sottoScorta(r) ? "stato vicina" : ""}">${quantita(r.giacenza)} ${esc(r.unita)}${D.sottoScorta(r) ? `, minimo ${quantita(r.minima)}` : ""}</small>`
    : s ? `<small class="stato ${s.stato}">${s.stato === "regolare" ? "in regola" : quando(s.giorni)}</small>` : "";
  const chi = tipo === "dpi" && r.membroId ? D.nomeMembro(r.membroId) : r.luogo;
  return `<li><a class="voce con-segno" href="${via(tipo, r.id)}"><span class="segno" aria-hidden="true">${tipo === "membri" ? esc(iniziali(r)) : icona(T.icona)}</span>
    <span><strong>${esc(T.titolo(r))}</strong><small>${esc([conTipo ? T.singolare : "", T.sotto(r), tipo === "membri" ? "" : chi].filter(Boolean).join(" · "))}</small></span><span class="destra">${destra}</span></a></li>`;
}

export function archivio(tipo, filtri) {
  const membri = tipo === "membri";
  const tipi = tipo === "tutte" ? DOTAZIONI : [tipo];
  const nome = membri ? "Membri" : "Dotazioni";
  const righe = (testo) => {
    const trovati = testo ? D.cerca(testo).filter((x) => tipi.includes(x.tipo)) : tipi.flatMap((t) => D.elenco(t).map((r) => ({ tipo: t, r })));
    trovati.sort((a, b) => TIPI[a.tipo].titolo(a.r).localeCompare(TIPI[b.tipo].titolo(b.r), "it"));
    return trovati.length ? `<ul class="lista">${trovati.map((x) => voceRecord(x.tipo, x.r, tipo === "tutte")).join("")}</ul>`
      : vuoto(testo ? `Nessun risultato per «${esc(testo)}».` : "Qui non c'è ancora niente.");
  };
  const tasto = tipo === "tutte" ? "" : `<button class="btn primo" data-az="nuovo" data-tipo="${tipo}">${icona("plus")}${TIPI[tipo].nuovo}</button>`;
  const tot = DOTAZIONI.reduce((n, t) => n + D.elenco(t).length, 0);
  return {
    titolo: tipo === "tutte" || membri ? nome : TIPI[tipo].plurale,
    html: `${capo(tipo === "tutte" || membri ? nome : TIPI[tipo].plurale, membri ? "Contatti, corsi e idoneità." : tipo === "tutte" ? "Scegli un gruppo per aggiungere una voce." : "", tasto || `<button class="btn" data-az="report" data-quale="inventario">${PDF}Inventario PDF</button>`)}
      <div class="filtri">
        ${membri ? "" : `<nav class="segmenti" aria-label="Tipo di dotazione"><a href="#/dotazioni"${tipo === "tutte" ? ' aria-current="page"' : ""}>Tutte <span>${tot}</span></a>${DOTAZIONI.map((t) => `<a href="#/dotazioni/${t}"${t === tipo ? ' aria-current="page"' : ""}>${TIPI[t].plurale} <span>${D.elenco(t).length}</span></a>`).join("")}</nav>`}
        <div class="cerca">${icona("magnifying-glass")}<input type="search" id="cerca" aria-label="Cerca in ${esc(nome.toLowerCase())}" placeholder="${membri ? "Nome, ruolo o squadra" : "Nome, targa, matricola o posizione"}" value="${esc(filtri.get("q") || "")}"></div>
      </div><div id="righe" aria-live="polite">${righe(filtri.get("q") || "")}</div>`,
    dopo: (el) => el.querySelector("#cerca").addEventListener("input", (e) => {
      const q = e.target.value.trim();
      el.querySelector("#righe").innerHTML = righe(q);
      // la ricerca resta nell'indirizzo: tornando indietro da una scheda la si ritrova
      history.replaceState(null, "", `${location.hash.split("?")[0]}${q ? `?q=${encodeURIComponent(q)}` : ""}`);
    })
  };
}

export function scheda(tipo, id) {
  const T = TIPI[tipo], r = D.trova(tipo, id);
  if (!r) return nonTrovata();
  const dati = `data-tipo="${tipo}" data-id="${id}"`;
  const valore = (c) => {
    const v = r[c.k];
    if (v === "" || v === undefined || v === null) return "";
    if (c.tipo === "tel") return `<a href="tel:${esc(v.replace(/\s/g, ""))}">${esc(v)}</a>`;
    if (c.tipo === "email") return `<a href="mailto:${esc(v)}">${esc(v)}</a>`;
    if (c.tipo === "membro") return D.nomeMembro(v) ? `<a href="#/membri/${esc(v)}">${esc(D.nomeMembro(v))}</a>` : "";
    return esc(c.tipo === "number" && c.k !== "anno" ? quantita(v) : v);
  };
  const righe = T.campi.filter((c) => c.k !== "giacenza").map((c) => [c.l, valore(c)]).filter(([, v]) => v);
  const sc = D.scadenzeDi(tipo, r);
  const suoi = tipo === "membri" ? D.elenco("dpi").filter((d) => d.membroId === id) : [];
  return {
    titolo: T.titolo(r),
    html: `${indietro(tipo === "membri" ? "#/membri" : `#/dotazioni/${tipo}`, T.plurale)}
      ${capo(T.titolo(r), esc(T.sotto(r)), `<button class="btn" data-az="modifica" ${dati}>${icona("pencil-simple")}Modifica</button><button class="btn" data-az="pdf-scheda" ${dati}>${PDF}Scheda PDF</button>`)}
      <div class="due"><div>
        ${tipo === "materiali" ? `<section class="blocco"><header><h2>In magazzino</h2></header><p class="quantita"><b>${quantita(r.giacenza)}</b> ${esc(r.unita)} ${D.sottoScorta(r) ? `<span class="stato vicina">sotto il minimo di ${quantita(r.minima)}</span>` : ""}</p>
          <div class="tasti"><button class="btn primo" data-az="movimento" data-id="${id}" data-segno="-1">Preleva</button><button class="btn" data-az="movimento" data-id="${id}" data-segno="1">Carica</button></div></section>` : ""}
        <section class="blocco"><header><h2>Scadenze</h2></header>
          ${sc.length ? `<ul class="lista">${sc.map((s) => rigaScadenza(s, { conSoggetto: false, modifica: true })).join("")}</ul>` : vuoto("Nessuna scadenza registrata.")}
          <p style="margin-top:12px"><button class="btn" data-az="nuova-scadenza" ${dati}>${icona("plus")}Aggiungi scadenza</button></p></section>
        ${suoi.length ? `<section class="blocco"><header><h2>D.P.I. assegnati</h2></header><ul class="lista">${suoi.map((d) => voceRecord("dpi", { ...d, membroId: "" })).join("")}</ul></section>` : ""}
        ${r.movimenti?.length ? `<section class="blocco"><header><h2>Ultimi movimenti</h2></header><ul class="lista">${r.movimenti.slice(0, 10).map((m) => `<li class="voce"><span><strong>${m.quantita > 0 ? "Caricati" : "Prelevati"} ${quantita(Math.abs(m.quantita))} ${esc(r.unita)}</strong><small>${esc(m.motivo || "Senza motivo")}</small></span><small>${dataBreve(m.data)}</small></li>`).join("")}</ul></section>` : ""}
      </div><div>
        <section class="blocco"><header><h2>Dati</h2></header><dl class="dati">${righe.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd>${v}</dd></div>`).join("")}</dl></section>
        <button class="btn quieto pericolo" data-az="elimina" ${dati}>${icona("trash")}Elimina scheda</button>
      </div></div>`
  };
}

// ---------- fiumi ----------

const andamento = (v) => v === null ? "andamento non disponibile" : Math.abs(v) < 0.02 ? "stabile" : `${v > 0 ? "in salita, +" : "in calo, "}${numero(v)} m in un'ora`;

function estremi(s) {
  const valori = [...s.serie.map((p) => p[1]), ...Object.values(s.soglie).filter((v) => v !== null)];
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

function cartaFiume(s) {
  const u = ultimo(s), l = LIVELLI[livello(s)];
  return `<a class="fiume ${l.classe}" href="#/idromonitor/${s.id}">${asta(s)}<div><h3>${esc(s.nome)}</h3>
    <p class="livello">${u ? `${numero(u[1])} m` : "–"}</p><p class="stato">${l.nome}</p>
    <small>${u ? `${livello(s) < 0 ? "" : `${andamento(variazione(s.serie))}<br>`}rilevato il ${oraMs(u[0])}, a ${s.km} km da Pernumia` : "nessun dato"}</small></div></a>`;
}

const FONTE = `Dati ARPAV non convalidati, con soglie del Centro Funzionale o scelte dal gruppo. Non sostituiscono i <a href="https://www.regione.veneto.it/web/protezione-civile/cfd" target="_blank" rel="noopener">bollettini del Centro Funzionale Decentrato</a>.`;

function vecchi(n, tot) {
  return n ? `<p class="errore" style="margin-bottom:24px">${n === tot ? "I dati qui sotto sono vecchi" : `${plurale(n, "stazione ha un dato vecchio o mancante", "stazioni hanno dati vecchi o mancanti")}`}: guarda sempre l'ora di rilevazione prima di decidere.</p>` : "";
}

const mm = (v) => `${numero(v, 1)} mm`;

function rigaPioggia(piogge) {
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

export async function idromonitor(pioggia) {
  const { stazioni, piogge } = await leggiIdro();
  const scelta = (via, nome, n, attiva) => `<a href="#/idromonitor${via}"${attiva ? ' aria-current="page"' : ""}>${nome} <span>${n}</span></a>`;
  return {
    titolo: pioggia ? "IdroMonitor, pioggia" : "IdroMonitor",
    html: `${capo("IdroMonitor", pioggia ? "Pluviometri più vicini a Pernumia." : "Le tacche colorate sull'asta sono le tre soglie: ordinaria, moderata, elevata.", `<button class="btn" data-az="aggiorna-idro">${icona("arrows-clockwise")}Aggiorna</button><button class="btn" data-az="report" data-quale="idro">${PDF}Report PDF</button>`)}
      <nav class="segmenti filtri-idro" aria-label="Fiumi o pioggia">${scelta("", "Fiumi", stazioni.length, !pioggia)}${scelta("/pioggia", "Pioggia", piogge.length, pioggia)}</nav>
      ${pioggia ? vecchi(piogge.filter((p) => intensita(p) < 0).length, piogge.length) : vecchi(stazioni.filter((s) => livello(s) < 0).length, stazioni.length)}
      <div class="fiumi">${pioggia ? piogge.map(cartaPioggia).join("") : stazioni.map(cartaFiume).join("")}</div><p class="tenue" style="margin-top:24px">${FONTE}</p>`
  };
}

export async function fiume(id) {
  const s = (await leggiIdro()).stazioni.find((x) => x.id === id);
  if (!s) return nonTrovata();
  const u = ultimo(s), l = LIVELLI[livello(s)];
  return {
    titolo: s.nome,
    html: `${indietro("#/idromonitor", "IdroMonitor")}${capo(s.nome, u ? `Rilevato il ${oraMs(u[0])}` : "")}${vecchi(livello(s) < 0 ? 1 : 0, 1)}
      <div class="due"><section class="blocco"><header><h2>Ultimi 3 giorni disponibili</h2></header><figure class="grafico"><p class="lettura" id="lettura"></p><div id="tela"></div></figure></section>
      <section class="blocco"><header><h2>Adesso</h2></header><dl class="dati ${l.classe}">
        ${[["Livello", u ? `${numero(u[1])} m` : "–"], ["Stato", `<span class="stato">${l.nome}</span>`], ["Andamento", livello(s) < 0 ? "non disponibile: dato vecchio" : andamento(variazione(s.serie))],
          ["Soglia ordinaria", `${numero(s.soglie.ordinaria)} m`], ["Soglia moderata", `${numero(s.soglie.moderata)} m`], ["Soglia elevata", `${numero(s.soglie.elevata)} m`],
          ["Origine delle soglie", s.fonte_soglie === "cfd" ? "Centro Funzionale, DGR 1875/2019" : "Impostate dal gruppo, da verificare"]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("")}
      </dl></section></div><p class="tenue">${FONTE}</p>`,
    dopo: (el) => grafico(el.querySelector("#tela"), el.querySelector("#lettura"), s)
  };
}

function grafico(tela, lettura, s) {
  if (!s.serie.length) return void (tela.innerHTML = "<p>Nessun dato da disegnare.</p>");
  const disegna = () => {
    const W = tela.clientWidth, H = 260, sx = 40, giu = 26, su = 10;
    if (!W) return;
    const [min, max] = estremi(s), t0 = s.serie[0][0], t1 = ultimo(s)[0];
    const x = (t) => sx + ((t - t0) / (t1 - t0 || 1)) * (W - sx - 8);
    const y = (v) => H - giu - ((v - min) / (max - min)) * (H - giu - su);
    const passo = [0.1, 0.25, 0.5, 1, 2, 5].find((p) => (max - min) / p <= 6) || 10;
    let griglia = "";
    for (let v = Math.ceil(min / passo) * passo; v < max; v += passo) griglia += `<path class="griglia" d="M${sx} ${y(v)}H${W - 8}"/><text x="${sx - 6}" y="${y(v) + 4}" text-anchor="end">${numero(v, passo < 0.5 ? 2 : 1)}</text>`;
    const giorno = new Date(t0);
    giorno.setHours(24, 0, 0, 0);
    for (; giorno.getTime() < t1; giorno.setDate(giorno.getDate() + 1)) {
      const gx = x(giorno.getTime());
      griglia += `<path class="griglia" d="M${gx} ${su}V${H - giu}"/>${gx < W - 40 ? `<text x="${gx + 4}" y="${H - 8}">${giorno.toLocaleDateString("it-IT", { day: "numeric", month: "short" })}</text>` : ""}`;
    }
    tela.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Livello del fiume: minimo ${numero(Math.min(...s.serie.map((p) => p[1])))} metri, massimo ${numero(Math.max(...s.serie.map((p) => p[1])))} metri">${griglia}${
      ["ordinaria", "moderata", "elevata"].map((k, i) => s.soglie[k] === null ? "" : `<path class="soglia s${i + 1}" d="M${sx} ${y(s.soglie[k])}H${W - 8}"/>`).join("")}
      <path class="curva" d="M${s.serie.map((p) => `${x(p[0]).toFixed(1)} ${y(p[1]).toFixed(1)}`).join("L")}"/><path class="mirino" d=""/><circle class="punto" r="5"/></svg>`;
    const segna = (p) => {
      tela.querySelector(".mirino").setAttribute("d", `M${x(p[0])} ${su}V${H - giu}`);
      const c = tela.querySelector(".punto");
      c.setAttribute("cx", x(p[0])); c.setAttribute("cy", y(p[1]));
      lettura.innerHTML = `<strong>${numero(p[1])} m</strong> <span class="tenue">${oraMs(p[0])}</span>`;
    };
    segna(ultimo(s));
    const svg = tela.querySelector("svg");
    svg.addEventListener("pointermove", (e) => {
      const t = t0 + ((e.clientX - svg.getBoundingClientRect().left - sx) / (W - sx - 8)) * (t1 - t0);
      segna(s.serie.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a)));
    });
    svg.addEventListener("pointerleave", () => segna(ultimo(s)));
  };
  let larga = 0;
  new ResizeObserver(() => { if (tela.clientWidth !== larga) { larga = tela.clientWidth; disegna(); } }).observe(tela);
}

// ---------- documenti e protocollo ----------

export function documenti() {
  const lista = D.protocolli(), b = D.bozza();
  const anno = Number(oggiIso().slice(0, 4));
  const report = [["scadenze", "Scadenzario", "Tutte le scadenze, divise per tipo"], ["inventario", "Inventario", "Mezzi, D.P.I., attrezzature e materiali"], ["idro", "IdroMonitor", "Livelli dei fiumi, soglie e pioggia"]];
  return {
    titolo: "Documenti",
    html: `${capo("Documenti", `Il prossimo numero di protocollo è ${D.sigla({ numero: D.prossimoNumero(anno), anno })}.`, `<a class="btn primo" href="#/documenti/nuovo">${icona("plus")}${b ? "Riprendi la bozza" : "Nuovo protocollo"}</a>`)}
      <div class="due"><section class="blocco"><header><h2>Registro del protocollo</h2></header>
        ${lista.length ? `<ul class="lista">${lista.map((p) => `<li><a class="voce" href="#/documenti/${p.id}"><span><strong class="${p.stato === "annullato" ? "barrato" : ""}">${esc(p.oggetto)}</strong><small>${D.sigla(p)} del ${dataBreve(p.data)} · ${esc(p.destinatari.split("\n")[0])}${p.stato === "annullato" ? ' · <span class="stato scaduta">annullato</span>' : ""}</small></span>${icona("caret-right")}</a></li>`).join("")}</ul>` : vuoto("Nessun protocollo registrato.")}
      </section>
      <section class="blocco"><header><h2>Report</h2></header><ul class="lista">${report.map(([k, t, d]) => `<li class="voce"><span><strong>${t}</strong><small>${d}</small></span><button class="btn piccolo" data-az="report" data-quale="${k}" aria-label="Scarica il PDF: ${t}">${PDF}PDF</button></li>`).join("")}</ul>
        <p class="tenue" style="margin-top:12px">La scheda PDF di un membro o di un mezzo si scarica dalla sua pagina.</p></section></div>`
  };
}

function foglio(p) {
  return `<article class="foglio" aria-label="Anteprima del documento">
    <div class="carta">${ENTE.loghi.map((l) => `<img src="${l}" alt="">`).join("")}<div><strong>${esc(ENTE.riga1)}</strong>${esc(ENTE.riga2)}</div></div>
    ${p.stato === "annullato" ? `<p class="timbro">Annullato il ${dataBreve(p.annullatoIl)}: ${esc(p.motivo)}</p>` : ""}
    <div class="riga"><strong>Prot. n. ${D.sigla(p)}</strong><span>${ENTE.citta}, ${dataLunga(p.data)}</span></div>
    <p class="dest">${esc(p.destinatari)}</p><p><strong>Oggetto: ${esc(p.oggetto)}</strong></p><p class="testo">${esc(p.testo)}</p>
    <p class="firma">${esc(p.ruoloFirma)}<br><strong>${esc(p.firmatario)}</strong></p>
    <div class="piede">${ENTE.piede.map(esc).join("<br>")}</div></article>`;
}

export function nuovoProtocollo(filtri) {
  const b = D.bozza();
  if (filtri.get("passo") === "anteprima" && b?.data) {
    const p = { ...b, anno: Number(b.data.slice(0, 4)) };
    return {
      titolo: "Controlla il protocollo",
      html: `${indietro("#/documenti/nuovo", "Torna a modificare")}${capo("Controlla prima di confermare", `Con la conferma il numero ${D.sigla(p)} diventa definitivo e il testo non si modifica più.`, `<button class="btn primo" data-az="conferma-protocollo">${icona("check")}Conferma e scarica PDF</button>`)}<div style="max-width:760px">${foglio(p)}</div>`
    };
  }
  const oggi = oggiIso(), imp = D.impostazioni();
  const v = b || { data: oggi, numero: D.prossimoNumero(Number(oggi.slice(0, 4))), firmatario: imp.firmatario, ruoloFirma: imp.ruoloFirma };
  return {
    titolo: "Nuovo protocollo",
    html: `${indietro("#/documenti", "Documenti")}${capo("Nuovo protocollo", "La bozza si salva da sola mentre scrivi.", b ? `<button class="btn quieto pericolo" data-az="butta-bozza">Elimina bozza</button>` : "")}
      <form class="modulo doppio" data-modulo="protocollo" style="max-width:760px"><p class="errore" role="alert"></p>
        ${campo({ k: "numero", l: "Numero", tipo: "number", min: 1, passo: 1, obbl: true, aiuto: "Proposto in base all'ultimo usato nell'anno." }, v.numero)}
        ${campo({ k: "data", l: "Data", tipo: "date", obbl: true, min: "2000-01-01", max: "2100-12-31" }, v.data)}
        ${campo({ k: "oggetto", l: "Oggetto", obbl: true, intero: true }, v.oggetto)}
        ${campo({ k: "destinatari", l: "Destinatari", tipo: "textarea", righe: 3, obbl: true, aiuto: "Uno per riga, come devono comparire sulla lettera." }, v.destinatari)}
        ${campo({ k: "testo", l: "Testo", tipo: "textarea", righe: 11, obbl: true }, v.testo)}
        ${campo({ k: "ruoloFirma", l: "Ruolo di chi firma", obbl: true }, v.ruoloFirma)}
        ${campo({ k: "firmatario", l: "Nome di chi firma", obbl: true, lista: D.elenco("membri").map((m) => `${m.nome} ${m.cognome}`) }, v.firmatario)}
        <div class="intero"><button class="btn primo">Vai all'anteprima${icona("arrow-right")}</button></div></form>`,
    dopo: (el) => {
      const form = el.querySelector("form");
      let anno = Number(v.data.slice(0, 4));
      form.addEventListener("input", (e) => {
        // cambiando anno riparte la numerazione, quindi si ripropone il numero
        const nuovo = Number(form.elements.data.value.slice(0, 4));
        if (e.target.name === "data" && nuovo >= 2000 && nuovo !== anno) form.elements.numero.value = D.prossimoNumero(anno = nuovo);
        const dati = {};
        for (const c of form.elements) if (c.name) dati[c.name] = c.type === "number" ? Number(c.value) || "" : c.value;
        D.salvaBozza(dati);
      });
    }
  };
}

export function protocollo(id) {
  const p = D.protocollo(id);
  if (!p) return nonTrovata();
  const condividi = navigator.canShare?.({ files: [new File([""], "a.pdf", { type: "application/pdf" })] });
  return {
    titolo: `Protocollo ${D.sigla(p)}`,
    html: `${indietro("#/documenti", "Documenti")}${capo(`Protocollo ${D.sigla(p)}`, p.stato === "annullato" ? '<span class="stato scaduta">Annullato</span>' : "Confermato", `<button class="btn primo" data-az="pdf-protocollo" data-id="${id}">${PDF}Scarica PDF</button>${condividi ? `<button class="btn" data-az="condividi-protocollo" data-id="${id}">Condividi</button>` : ""}`)}
      <div style="max-width:760px">${foglio(p)}${p.stato === "annullato" ? "" : `<p style="margin-top:16px"><button class="btn quieto pericolo" data-az="annulla-protocollo" data-id="${id}">Annulla questo protocollo</button></p>`}</div>`
  };
}

// ---------- impostazioni ----------

export function impostazioni() {
  const i = D.impostazioni(), tema = document.documentElement.dataset.tema || "";
  const anno = Number(oggiIso().slice(0, 4)), usati = D.protocolli().some((p) => p.anno === anno);
  return {
    titolo: "Impostazioni",
    html: `${capo("Impostazioni")}<div class="due"><div>
      <section class="blocco"><form class="modulo doppio" data-modulo="impostazioni"><p class="errore" role="alert"></p>
        ${campo({ k: "preavviso", l: "Avvisa quanti giorni prima", tipo: "number", min: 1, max: 365, passo: 1, obbl: true }, i.preavviso)}
        ${campo({ k: "primoNumero", l: `Primo protocollo del ${anno}`, tipo: "number", min: 1, passo: 1, obbl: true, aiuto: usati ? "Nel registro ci sono già numeri di quest'anno: si continua da quelli." : "Se hai già usato numeri su carta, scrivi il successivo." }, i.annoPrimo === anno ? i.primoNumero : 1)}
        ${campo({ k: "ruoloFirma", l: "Ruolo di chi firma di solito", obbl: true }, i.ruoloFirma)}
        ${campo({ k: "firmatario", l: "Nome di chi firma di solito", obbl: true }, i.firmatario)}
        <div class="intero"><button class="btn primo">Salva</button></div></form></section></div><div>
      <section class="blocco"><header><h2>Aspetto</h2></header><div class="tasti" role="group" aria-label="Aspetto">${[["", "Automatico"], ["chiaro", "Chiaro"], ["scuro", "Scuro"]].map(([v, n]) => `<button class="btn piccolo${v === tema ? " primo" : ""}" data-az="tema" data-valore="${v}" aria-pressed="${v === tema}">${n}</button>`).join("")}</div></section>
      <section class="blocco"><header><h2>Dati su questo dispositivo</h2></header><p class="tenue" style="margin-bottom:12px">In questa prova non ci sono accessi personali: ogni telefono o PC ha i suoi dati. Non inserire dati reali dei membri.</p>
        <div class="tasti"><button class="btn piccolo" data-az="esporta">${icona("download-simple")}Scarica copia</button><button class="btn piccolo" data-az="importa">${icona("upload-simple")}Carica copia</button><button class="btn piccolo pericolo" data-az="ripristina-demo">Riparti dai dati di prova</button></div></section></div></div>`
  };
}
