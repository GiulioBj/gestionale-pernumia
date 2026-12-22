// La pagina Allerte: colori per la zona di Pernumia, bollettini della Regione e bollettino nazionale completo.

import { COLORI, giorni, leggiAllerte, RISCHI } from "./allerte.js";
import { ZONA } from "./config.js";
import { capo } from "./parti.js";
import { dataBreve, dataLunga, esc, icona, oggiIso, piuGiorni } from "./util.js";

const CFD = "https://www.regione.veneto.it/avvisiCFD";

// Le allerte in corso, da mettere in cima alla Home.
export const avvisiAllerte = (allerte) => giorni(allerte).filter((g) => g.max > 0).map((g) => {
  const quali = Object.entries(RISCHI).filter(([k]) => g.giorno.rischi[k] > 0).map(([k, n]) => `${n.toLowerCase()} ${COLORI[g.giorno.rischi[k]].nome.toLowerCase().replace("allerta ", "")}`);
  return `<a class="avviso l${g.max}" href="#/allerte">${icona("warning")}<span><strong>${COLORI[g.max].nome} ${g.nome.toLowerCase()} in zona ${ZONA}</strong><small>Rischio ${quali.join(", ")}</small></span></a>`;
}).join("");

function giornata({ nome, data, giorno: g, max }) {
  const manca = nome === "Domani" ? "Il bollettino con la giornata di domani esce di solito tra le 14 e le 16." : "Non ho un bollettino che copra oggi: apri quello della Regione.";
  return `<section class="allerta ${max === null ? "ln" : COLORI[max].classe}"><h2>${nome}, ${dataLunga(data)}</h2>${g
    ? `<p class="livello stato">${max === null ? "Non leggibile" : COLORI[max].nome}</p><dl>${Object.entries(RISCHI).map(([k, n]) =>
      `<div class="l${g.rischi[k] ?? "n"}"><dt>${n}</dt><dd class="stato">${COLORI[g.rischi[k]]?.nome || "non leggibile"}</dd></div>`).join("")}</dl>`
    : `<p class="livello stato">Non disponibile</p><p>${manca}</p>`}</section>`;
}

function completo(b, recente) {
  if (!b) return "";
  const file = (nome) => `dati/bollettino/${nome}?v=${encodeURIComponent(b.id)}`;
  return `<section class="blocco"><header><h2>Bollettino nazionale completo</h2></header>
    <p>Emesso il ${dataLunga(b.data)} dal Dipartimento della Protezione Civile. Elenca le zone in allerta di tutta Italia: quelle del Veneto iniziano con «Vene-», Pernumia è la ${ZONA}.</p>
    ${recente(b.data) ? "" : `<p class="avviso l1">${icona("warning")}<span>Questo bollettino non è aggiornato: apri quello della Regione.</span></p>`}
    <p class="sotto"><a class="btn" href="${file("bollettino.pdf")}" target="_blank" rel="noopener">${icona("file-pdf")}Apri il PDF</a></p>
    <p class="tenue">Tocca una pagina per ingrandirla.</p>
    <ol class="pagine-bollettino">${Array.from({ length: b.pagine }, (_, i) =>
      `<li><button data-az="ingrandisci" aria-pressed="false"><img src="${file(`${i + 1}.jpg`)}" width="1241" height="1754" loading="lazy" alt="Pagina ${i + 1} di ${b.pagine} del bollettino. Il testo si legge nel PDF."></button></li>`).join("")}</ol></section>`;
}

export async function allerte() {
  const a = await leggiAllerte();
  const recente = (data) => data >= piuGiorni(oggiIso(), -1);
  // Il sito della Regione a volte non risponde al gestionale: un elenco fermo farebbe credere
  // che non ci sia niente di nuovo, quindi dopo due giorni non si mostra più.
  const elenco = a?.bollettini || [], regionali = elenco.length && recente(elenco[0].data) ? elenco : [];
  return {
    titolo: "Allerte",
    html: `${capo("Allerte e bollettini", `Pernumia è nella zona ${ZONA}${a ? `: ${esc(a.zona)}` : ""}.`)}
      <div class="allerte">${giorni(a).map(giornata).join("")}</div>
      <p class="tenue sotto">${a ? `Dal bollettino nazionale emesso il ${dataBreve(a.emesso.slice(0, 10))} alle ${a.emesso.slice(11)}, che riporta le valutazioni della Regione. ` : ""}Vento, neve, ghiaccio e caldo non sono compresi: si leggono solo nel documento della Regione, che è quello che fa fede.</p>
      <section class="blocco"><header><h2>Bollettini CFD della Regione Veneto</h2></header>
        <p><a class="btn primo" href="${CFD}" target="_blank" rel="noopener">${icona("file-text")}Apri i bollettini CFD</a></p>
        ${regionali.length ? `<ul class="lista sotto">${regionali.map((b) => `<li><a class="voce" href="${esc(b.url)}" target="_blank" rel="noopener"><span><strong>${esc(b.titolo)}</strong><small>${dataLunga(b.data)}, PDF</small></span>${icona("file-pdf")}</a></li>`).join("")}</ul>` : ""}</section>
      ${completo(a?.bollettino, recente)}
      <p class="tenue">Allerte e bollettino nazionale: Dipartimento della Protezione Civile, dati aperti CC-BY 4.0. Bollettini CFD: Regione del Veneto.</p>`
  };
}
