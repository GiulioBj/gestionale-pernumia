// Le schermate. Ogni funzione restituisce { titolo, html, dopo }.

import * as D from "./dati.js";
import { DOTAZIONI, ENTE, TIPI } from "./config.js";
import { leggiAllerte } from "./allerte.js";
import { avvisiAllerte } from "./pagine-allerte.js";
import * as F from "./file.js";
import { leggiIdro } from "./idro.js";
import { campo } from "./moduli.js";
import { accendiLettera, campoDestinatari, campoTesto, destinatari, leggiDestinatari, leggiTesto, nomeDestinatario, righe, testoHtml } from "./lettera.js";
import { avvisi, cartaFiume, rigaPioggia } from "./pagine-idro.js";
import { capo, indietro, nonTrovata, PDF, vuoto } from "./parti.js";
import { dataBreve, dataLunga, esc, icona, iniziali, numero, oggiIso, piuGiorni, plurale, quando, quantita, semplice } from "./util.js";

const via = (tipo, id) => (tipo === "membri" ? `#/membri/${id}` : `#/dotazioni/${tipo}/${id}`);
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
        const [idro, allerte] = await Promise.all([leggiIdro(), leggiAllerte()]);
        area.innerHTML = avvisiAllerte(allerte) + avvisi(idro) + idro.stazioni.slice(0, 2).map((s) => cartaFiume(s, idro.piene[s.id])).join("") + rigaPioggia(idro.piogge);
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

const peso = (byte) => (byte < 1e6 ? `${Math.max(1, Math.round(byte / 1e3))} KB` : `${numero(byte / 1e6, 1)} MB`);

function rigaDocumento(d, conSoggetto) {
  const estensione = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png" }[d.formato];
  const nomeFile = `${semplice(`${d.soggetto} ${d.nome}`).replace(/[^a-z0-9]+/g, "-")}.${estensione}`;
  const dati = `data-tipo="${d.area}" data-id="${d.recordId}" data-did="${esc(d.id)}" data-file="${esc(d.file)}" data-nome="${esc(nomeFile)}"`;
  return `<li class="documento"><a class="voce con-segno" data-apri-file="${esc(d.file)}" target="_blank" rel="noopener"><span class="segno" aria-hidden="true">${icona(estensione === "pdf" ? "file-pdf" : "image")}</span>
    <span><strong>${esc(d.nome)}</strong><small>${conSoggetto ? `${esc(d.soggetto)} · ` : ""}${dataBreve(d.caricato)}, ${peso(d.misura)}</small></span></a>
    <div class="tasti"><button class="btn piccolo quieto" data-az="scarica-documento" ${dati} aria-label="Scarica ${esc(d.nome)}">${icona("download-simple")}</button>${conSoggetto
      ? `<a class="btn piccolo quieto" href="${via(d.area, d.recordId)}" aria-label="Vai alla scheda: ${esc(d.soggetto)}">${icona("caret-right")}</a>`
      : `<button class="btn piccolo quieto pericolo" data-az="togli-documento" ${dati} aria-label="Elimina ${esc(d.nome)}">${icona("trash")}</button>`}</div></li>`;
}

// Gli indirizzi dei file si preparano prima del tocco: i telefoni bloccano le schede aperte in ritardo.
function preparaFile(el) {
  const pronti = [];
  let uscito = false;
  el.querySelectorAll("[data-apri-file]").forEach(async (a) => {
    const f = await F.prendi(a.dataset.apriFile).catch(() => null);
    if (uscito) return;
    if (!f) return void (a.querySelector("small").textContent += ", file non presente su questo dispositivo");
    a.href = URL.createObjectURL(new Blob([f.byte], { type: f.tipo }));
    pronti.push(a.href);
  });
  // chi ha appena aperto un file in un'altra scheda deve poterlo ancora leggere
  return () => { uscito = true; setTimeout(() => pronti.forEach((u) => URL.revokeObjectURL(u)), 60e3); };
}

export function archivioDocumenti(filtri) {
  const tutti = D.tuttiIDocumenti();
  const righe = (testo) => {
    const parole = semplice(testo).split(/\s+/).filter(Boolean);
    const trovati = tutti.filter((d) => { const dove = semplice(`${d.nome} ${d.soggetto} ${TIPI[d.area].singolare} ${TIPI[d.area].sotto(D.trova(d.area, d.recordId))}`); return parole.every((p) => dove.includes(p)); });
    return trovati.length ? `<ul class="lista">${trovati.map((d) => rigaDocumento(d, true)).join("")}</ul>`
      : vuoto(testo ? `Nessun documento per «${esc(testo)}».` : "Non c'è ancora nessun documento. Si caricano dalla scheda di un membro, di un mezzo o di un'attrezzatura.");
  };
  return {
    titolo: "Archivio dei documenti",
    html: `${indietro("#/documenti", "Documenti")}${capo("Archivio dei documenti", "I file caricati nelle schede di membri e dotazioni.")}
      <div class="filtri"><div class="cerca">${icona("magnifying-glass")}<input type="search" id="cerca" aria-label="Cerca un documento" placeholder="Documento, nome o targa" value="${esc(filtri.get("q") || "")}"></div></div>
      <div id="righe" aria-live="polite">${righe(filtri.get("q") || "")}</div>`,
    dopo: (el) => {
      let lascia = preparaFile(el);
      el.querySelector("#cerca").addEventListener("input", (e) => {
        const q = e.target.value.trim();
        lascia();
        el.querySelector("#righe").innerHTML = righe(q);
        lascia = preparaFile(el);
        history.replaceState(null, "", `#/documenti/archivio${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      });
      return () => lascia();
    }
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
        <section class="blocco"><header><h2>Documenti</h2></header>
          ${r.documenti?.length ? `<ul class="lista">${D.documentiDi(tipo, r).map((d) => rigaDocumento(d)).join("")}</ul>` : vuoto("Nessun documento caricato.")}
          <p style="margin-top:12px"><button class="btn" data-az="nuovo-documento" ${dati}>${icona("upload-simple")}Carica documento</button></p></section>
        ${suoi.length ? `<section class="blocco"><header><h2>D.P.I. assegnati</h2></header><ul class="lista">${suoi.map((d) => voceRecord("dpi", { ...d, membroId: "" })).join("")}</ul></section>` : ""}
        ${r.movimenti?.length ? `<section class="blocco"><header><h2>Ultimi movimenti</h2></header><ul class="lista">${r.movimenti.slice(0, 10).map((m) => `<li class="voce"><span><strong>${m.quantita > 0 ? "Caricati" : "Prelevati"} ${quantita(Math.abs(m.quantita))} ${esc(r.unita)}</strong><small>${esc(m.motivo || "Senza motivo")}</small></span><small>${dataBreve(m.data)}</small></li>`).join("")}</ul></section>` : ""}
      </div><div>
        <section class="blocco"><header><h2>Dati</h2></header><dl class="dati">${righe.map(([l, v]) => `<div><dt>${esc(l)}</dt><dd>${v}</dd></div>`).join("")}</dl></section>
        <button class="btn quieto pericolo" data-az="elimina" ${dati}>${icona("trash")}Elimina scheda</button>
      </div></div>`,
    dopo: preparaFile
  };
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
        ${lista.length ? `<ul class="lista">${lista.map((p) => `<li><a class="voce" href="#/documenti/${p.id}"><span><strong class="${p.stato === "annullato" ? "barrato" : ""}">${esc(p.oggetto)}</strong><small>${D.sigla(p)} del ${dataBreve(p.data)} · ${esc(destinatari(p).map(nomeDestinatario).join(", "))}${p.stato === "annullato" ? ' · <span class="stato scaduta">annullato</span>' : ""}</small></span>${icona("caret-right")}</a></li>`).join("")}</ul>` : vuoto("Nessun protocollo registrato.")}
      </section>
      <div><section class="blocco"><header><h2>File delle schede</h2></header><ul class="lista"><li><a class="voce" href="#/documenti/archivio"><span><strong>Archivio dei documenti</strong><small>${plurale(D.tuttiIDocumenti().length, "file caricato", "file caricati")}: libretti, assicurazioni, certificati</small></span>${icona("caret-right")}</a></li></ul></section>
      <section class="blocco"><header><h2>Report</h2></header><ul class="lista">${report.map(([k, t, d]) => `<li class="voce"><span><strong>${t}</strong><small>${d}</small></span><button class="btn piccolo" data-az="report" data-quale="${k}" aria-label="Scarica il PDF: ${t}">${PDF}PDF</button></li>`).join("")}</ul>
        <p class="tenue" style="margin-top:12px">La scheda PDF di un membro o di un mezzo si scarica dalla sua pagina.</p></section></div></div>`
  };
}

function foglio(p) {
  const colonna = ([nome, ...altro]) => `<p><strong>${esc(nome)}</strong><br>${altro.map(esc).join("<br>")}</p>`;
  const elenco = (titolo, testo) => righe(testo).length ? `<p class="${titolo === "Allegati" ? "allegati" : "conoscenza"}"><strong>${titolo}:</strong><br>${righe(testo).map(esc).join("<br>")}</p>` : "";
  return `<article class="foglio" aria-label="Anteprima del documento">
    <div class="carta"><span>${ENTE.loghi.map((l) => `<img src="${l}" alt="">`).join("")}</span><div><strong>${esc(ENTE.riga1)}</strong>${esc(ENTE.provincia)}<b>${esc(ENTE.riga2)}</b><small>${esc(ENTE.iscrizione)}</small></div></div>
    ${p.stato === "annullato" ? `<p class="timbro">Annullato il ${dataBreve(p.annullatoIl)}: ${esc(p.motivo)}</p>` : ""}
    <div class="riga"><strong>Prot. ${D.sigla(p)}</strong><span>${esc(p.luogo || ENTE.citta)}, ${dataBreve(p.data)}</span></div>
    <p class="oggetto">Oggetto: <strong>${esc(p.oggetto)}</strong></p>
    <div class="dest"><ul>${destinatari(p).map((d) => `<li>${esc(nomeDestinatario(d))}</li>`).join("")}</ul>${p.sede ? `<p>${esc(p.sede)}</p>` : ""}${elenco("Per conoscenza", p.conoscenza)}</div>
    <div class="testo">${testoHtml(p.testo)}</div>
    <p class="firma">${esc(p.ruoloFirma)}<br><strong>${esc(p.firmatario)}</strong></p>${elenco("Allegati", p.allegati)}
    <div class="piede">${ENTE.piede.map(colonna).join("")}</div></article>`;
}

export function nuovoProtocollo(filtri) {
  const b = D.bozza();
  if (filtri.get("passo") === "anteprima" && b?.data) {
    const p = { ...b, anno: Number(b.data.slice(0, 4)) };
    return {
      titolo: "Controlla il protocollo",
      html: `${indietro("#/documenti/nuovo", "Torna a modificare")}${capo("Controlla prima di confermare", `Con la conferma il numero ${D.sigla(p)} diventa definitivo e il testo non si modifica più. Se la lettera è lunga, il PDF la divide in più pagine.`, `<button class="btn primo" data-az="conferma-protocollo">${icona("check")}Conferma e scarica PDF</button>`)}<div style="max-width:760px">${foglio(p)}</div>`
    };
  }
  const oggi = oggiIso(), imp = D.impostazioni();
  const v = b || { data: oggi, numero: D.prossimoNumero(Number(oggi.slice(0, 4))), luogo: ENTE.citta, firmatario: imp.firmatario, ruoloFirma: imp.ruoloFirma };
  const anno0 = Number((v.data || oggi).slice(0, 4));
  return {
    titolo: "Nuovo protocollo",
    html: `${indietro("#/documenti", "Documenti")}${capo("Nuovo protocollo", "La bozza si salva da sola mentre scrivi.", b ? `<button class="btn quieto pericolo" data-az="butta-bozza">Elimina bozza</button>` : "")}
      <form class="modulo doppio" data-modulo="protocollo" style="max-width:760px"><p class="errore" role="alert"></p>
        ${campo({ k: "numero", l: "Numero", tipo: "number", min: 1, passo: 1, obbl: true, aiuto: `Il prossimo libero è ${D.sigla({ numero: D.prossimoNumero(anno0), anno: anno0 })}.` }, v.numero)}
        ${campo({ k: "data", l: "Data", tipo: "date", obbl: true, min: "2000-01-01", max: "2100-12-31" }, v.data)}
        ${campo({ k: "luogo", l: "Luogo", obbl: true, intero: true }, v.luogo ?? ENTE.citta)}
        ${campo({ k: "oggetto", l: "Oggetto", obbl: true, intero: true }, v.oggetto)}
        ${campoDestinatari(destinatari(v))}
        ${campo({ k: "sede", l: "Riga sotto i destinatari", intero: true, lista: ["Loro sedi", "Sua sede", "Sede"] }, v.sede)}
        ${campo({ k: "conoscenza", l: "Per conoscenza", tipo: "textarea", righe: 2, aiuto: "Uno per riga." }, v.conoscenza)}
        ${campoTesto(v.testo)}
        ${campo({ k: "allegati", l: "Allegati", tipo: "textarea", righe: 2, aiuto: "Uno per riga: compaiono in fondo alla lettera." }, v.allegati)}
        ${campo({ k: "ruoloFirma", l: "Ruolo di chi firma", obbl: true }, v.ruoloFirma)}
        ${campo({ k: "firmatario", l: "Nome di chi firma", obbl: true, lista: D.elenco("membri").map((m) => `${m.nome} ${m.cognome}`) }, v.firmatario)}
        <div class="intero"><button class="btn primo">Vai all'anteprima${icona("arrow-right")}</button></div></form>`,
    dopo: (el) => {
      const form = el.querySelector("form");
      let anno = anno0;
      const salva = (e) => {
        // cambiando anno riparte la numerazione, quindi si ripropone il numero
        const nuovo = Number(form.elements.data.value.slice(0, 4));
        if (e?.target.name === "data" && nuovo >= 2000 && nuovo !== anno) form.elements.numero.value = D.prossimoNumero(anno = nuovo);
        const dati = {};
        for (const c of form.elements) if (c.name) dati[c.name] = c.type === "number" ? Number(c.value) || "" : c.value;
        D.salvaBozza({ ...dati, destinatari: leggiDestinatari(form), testo: leggiTesto(form) });
      };
      form.addEventListener("input", salva);
      accendiLettera(form, salva);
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
  const i = D.impostazioni(), tema = document.documentElement.dataset.tema;
  const anno = Number(oggiIso().slice(0, 4));
  return {
    titolo: "Impostazioni",
    html: `${capo("Impostazioni")}<div class="due"><div>
      <section class="blocco"><form class="modulo doppio" data-modulo="impostazioni"><p class="errore" role="alert"></p>
        ${campo({ k: "preavviso", l: "Avvisa quanti giorni prima", tipo: "number", min: 1, max: 365, passo: 1, obbl: true }, i.preavviso)}
        ${campo({ k: "primoNumero", l: `Primo protocollo del ${anno}`, tipo: "number", min: 1, passo: 1, obbl: true, aiuto: `Il prossimo sarà ${D.sigla({ numero: D.prossimoNumero(anno), anno })}. Se hai già usato numeri su carta, scrivi il successivo.` }, D.primoNumero(anno))}
        ${campo({ k: "ruoloFirma", l: "Ruolo di chi firma di solito", obbl: true }, i.ruoloFirma)}
        ${campo({ k: "firmatario", l: "Nome di chi firma di solito", obbl: true }, i.firmatario)}
        <div class="intero"><button class="btn primo">Salva</button></div></form></section></div><div>
      <section class="blocco"><header><h2>Aspetto</h2></header><div class="tasti" role="group" aria-label="Aspetto">${[["chiaro", "Chiaro"], ["scuro", "Scuro"], ["auto", "Automatico"]].map(([v, n]) => `<button class="btn piccolo${v === tema ? " primo" : ""}" data-az="tema" data-valore="${v}" aria-pressed="${v === tema}">${n}</button>`).join("")}</div><p class="tenue" style="margin-top:12px">Con Automatico segue il telefono o il computer.</p></section>
      <section class="blocco"><header><h2>Dati su questo dispositivo</h2></header><p class="tenue" style="margin-bottom:12px">In questa prova non ci sono accessi personali: ogni telefono o PC ha i suoi dati. Non inserire dati o documenti reali dei membri. La copia non contiene i file allegati.</p>
        <div class="tasti"><button class="btn piccolo" data-az="esporta">${icona("download-simple")}Scarica copia</button><button class="btn piccolo" data-az="importa">${icona("upload-simple")}Carica copia</button><button class="btn piccolo pericolo" data-az="ripristina-demo">Riparti dai dati di prova</button></div></section></div></div>`
  };
}
