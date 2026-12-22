// Sala operativa: tutto IdroMonitor in una schermata, da tenere aperta su un computer o un televisore.
// Si aggiorna da sola ogni 5 minuti e tiene acceso lo schermo.

import { COLORI, giorni, leggiAllerte } from "./allerte.js";
import { ZONA } from "./config.js";
import { caduta, classeOnda, èPiena, intensita, leggiIdro, livello, ondeInCorso, PIOGGE, statoFiume, ultimo, variazione } from "./idro.js";
import { andamento, grafico, ondaBreve, voceOnda } from "./pagine-idro.js";
import { accendiMappa } from "./mappa.js";
import { vuoto } from "./parti.js";
import { esc, icona, numero, oraMs, plurale } from "./util.js";

const OGNI = 5 * 60e3;

function pannello(s, piena) {
  const u = ultimo(s), l = statoFiume(s), o = piena?.onda;
  return `<article class="pannello ${l.classe}${èPiena(o, s) ? ` con-piena ${classeOnda(o, s)}` : ""}"><header><h2><a href="#/idromonitor/${s.id}">${esc(s.nome)}</a></h2><b>${u ? `${numero(u[1])} m` : "–"}</b></header>
    <p class="${l.classe}"><span class="stato">${l.nome}</span> <span class="tenue">${livello(s) < 0 ? (u ? `del ${oraMs(u[0])}` : "nessun dato") : andamento(variazione(s.serie))}</span></p>
    ${o ? `<p class="onda ${classeOnda(o, s)}">${icona(èPiena(o, s) ? "warning" : "info")}<span>${ondaBreve(o, s)}</span></p>` : ""}<div class="grafico" data-stazione="${s.id}"></div></article>`;
}

function rigaAllerta({ nome, max }) {
  const c = max === null ? { nome: "Dato non disponibile", classe: "ln" } : COLORI[max];
  return `<a class="spia ${c.classe}" href="#/allerte"><small>${nome}, zona ${ZONA}</small><strong class="stato">${c.nome}</strong></a>`;
}

export async function sala() {
  const [idro, allerte] = await Promise.all([leggiIdro(), leggiAllerte()]);
  const { stazioni, piogge, tutte, piene } = idro;
  const onde = ondeInCorso(idro).filter((e) => e.onda.stato === "in_arrivo");
  const vicine = onde.filter(({ s, onda }) => èPiena(onda, s)).length;
  const superate = tutte.filter((s) => livello(s) > 0).length, peggio = Math.max(1, ...tutte.map((s) => livello(s))), vecchie = stazioni.filter((s) => livello(s) < 0).length;
  const ultima = Math.max(0, ...stazioni.map((s) => ultimo(s)?.[0] || 0));
  const n = stazioni.length, colonne = n <= 2 ? n || 1 : n <= 4 ? 2 : n <= 6 ? 3 : n <= 12 ? 4 : 5;
  const spia = (classe, titolo, testo) => `<div class="spia ${classe}"><small>${titolo}</small><strong class="stato">${testo}</strong></div>`;
  return {
    titolo: "Sala operativa", intera: true,
    html: `<div class="sala"><header class="sala-testa"><img src="img/emblema-protezione-civile.png" alt="" width="40" height="40">
        <div><h1 tabindex="-1">Sala operativa</h1><p>Pernumia, ultima misura ${ultima ? oraMs(ultima) : "non disponibile"}</p></div>
        <time id="orologio"></time><div class="tasti">${document.fullscreenEnabled ? `<button class="btn" data-az="schermo-intero">Schermo intero</button>` : ""}<button class="btn" data-az="aggiorna-idro" aria-label="Aggiorna">${icona("arrows-clockwise")}</button><a class="btn" href="#/idromonitor" aria-label="Esci dalla sala operativa">${icona("x")}</a></div></header>
      <section class="spie" aria-label="Situazione">${giorni(allerte).map(rigaAllerta).join("")}
        ${spia(superate ? `l${peggio}` : vecchie === n ? "ln" : "l0", "Stazioni sopra soglia", vecchie === n ? "Nessun dato recente" : superate ? `${superate} su ${tutte.length}` : "Nessuna")}
        ${spia(vicine ? "l2" : vecchie === n ? "ln" : "l0", "Piene in arrivo", vecchie === n ? "Non calcolabili" : vicine ? plurale(vicine, "stazione", "stazioni") : "Nessuna")}
        ${vecchie && vecchie < n ? spia("ln", "Stazioni con dati vecchi", `${vecchie} su ${n}`) : ""}</section>
      <section class="sala-grafici" style="--colonne:${colonne}" aria-label="Livelli dei fiumi, ultime 24 ore">${stazioni.map((s) => pannello(s, piene[s.id])).join("") || vuoto("Non segui nessuna stazione.", `<a class="btn" href="#/idromonitor/scegli">Scegli le stazioni</a>`)}</section>
      <aside><section class="pannello"><header><h2>Dove arriva la piena</h2><a href="#/idromonitor/mappa">Mappa grande</a></header>${onde.length
        ? `<ol class="onde">${onde.map(voceOnda).join("")}</ol>`
        : `<p class="tenue">${vecchie ? "Alcune stazioni hanno dati vecchi: lì non si può stimare." : "Nessuna salita in arrivo sui fiumi seguiti."}</p>`}<div class="mappa" id="mappa"></div></section>
        <section class="pannello"><table><caption>Pioggia in millimetri</caption><thead><tr><th scope="col">Pluviometro</th><th scope="col">1 ora</th><th scope="col">3 ore</th><th scope="col">24 ore</th></tr></thead><tbody>${piogge.map((p) => {
          const l = PIOGGE[intensita(p)];
          return `<tr class="${l.classe}"><th scope="row">${esc(p.nome)}</th>${intensita(p) < 0 ? `<td colspan="3" class="stato">${l.nome}</td>` : [1, 3, 24].map((h) => `<td${h === 1 ? ' class="stato"' : ""}>${numero(caduta(p, h), 1)}</td>`).join("")}</tr>`;
        }).join("")}</tbody></table></section>
        <p class="tenue nota">Dati ARPAV non convalidati, piene stimate. Non sostituisce i bollettini della Regione.</p></aside></div>`,
    dopo: (el, ridisegna) => {
      const orologio = el.querySelector("#orologio");
      const batti = () => (orologio.textContent = new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" }));
      batti();
      const secondi = setInterval(batti, 5000);
      const giro = setInterval(() => leggiIdro({ forza: true }).then(ridisegna).catch(() => {}), OGNI);
      el.querySelectorAll("[data-stazione]").forEach((tela) => {
        const s = stazioni.find((x) => x.id === tela.dataset.stazione);
        grafico(tela, null, s, { onda: piene[s.id]?.onda, ore: 24 });
      });
      const chiudiMappa = accendiMappa(el.querySelector("#mappa"), idro);
      let blocco = null, uscito = false;
      const sveglia = async () => {
        if (document.visibilityState !== "visible" || uscito) return;
        try {
          const nuovo = await navigator.wakeLock?.request("screen");
          if (uscito) nuovo?.release(); else blocco = nuovo;
        } catch { /* batteria scarica o non permesso: la pagina funziona lo stesso */ }
      };
      sveglia();
      document.addEventListener("visibilitychange", sveglia);
      return () => {
        uscito = true;
        clearInterval(secondi);
        clearInterval(giro);
        chiudiMappa();
        blocco?.release();
        document.removeEventListener("visibilitychange", sveglia);
      };
    }
  };
}
