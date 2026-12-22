// Sala operativa: tutto IdroMonitor in una schermata, da tenere aperta su un computer o un televisore.
// Si aggiorna da sola ogni 5 minuti e tiene acceso lo schermo.

import { COLORI, giorni, leggiAllerte } from "./allerte.js";
import { ZONA } from "./config.js";
import { caduta, classeOnda, èPiena, intensita, leggiIdro, livello, ondeInCorso, PIOGGE, statoFiume, ultimo, variazione } from "./idro.js";
import { andamento, grafico, luogo, ondaBreve, testoOnda } from "./pagine-idro.js";
import { vuoto } from "./parti.js";
import { esc, icona, numero, oraMs, plurale } from "./util.js";

const PERNUMIA = { lat: 45.2641, lon: 11.7983 };
const OGNI = 5 * 60e3;

function pannello(s, piena) {
  const u = ultimo(s), l = statoFiume(s), o = piena?.onda;
  return `<article class="pannello ${l.classe}${èPiena(o, s) ? ` con-piena ${classeOnda(o, s)}` : ""}"><header><h2><a href="#/idromonitor/${s.id}">${esc(s.nome)}</a></h2><b>${u ? `${numero(u[1])} m` : "–"}</b></header>
    <p class="${l.classe}"><span class="stato">${l.nome}</span> <span class="tenue">${livello(s) < 0 ? (u ? `del ${oraMs(u[0])}` : "nessun dato") : andamento(variazione(s.serie))}</span></p>
    ${o ? `<p class="onda ${classeOnda(o, s)}">${icona(èPiena(o, s) ? "warning" : "info")}<span>${ondaBreve(o, s)}</span></p>` : ""}<div class="grafico" data-stazione="${s.id}"></div></article>`;
}

// Mappa schematica: posizioni vere delle stazioni, unite da monte a valle. Non segue il corso reale.
function mappa({ tutte, piene }, W, H) {
  const punti = [...tutte, PERNUMIA];
  const est = (f) => [Math.min(...punti.map(f)), Math.max(...punti.map(f))];
  const [x0, x1] = est((p) => p.lon), [y0, y1] = est((p) => p.lat);
  const scala = Math.min((W - 90) / ((x1 - x0) * 0.704 || 1), (H - 36) / (y1 - y0 || 1));
  const mx = (W - (x1 - x0) * 0.704 * scala) / 2, my = (H - (y1 - y0) * scala) / 2;
  const x = (p) => mx + (p.lon - x0) * 0.704 * scala, y = (p) => H - my - (p.lat - y0) * scala;

  const linee = tutte.filter((s) => piene[s.id]?.monte).map((s) => {
    const m = piene[s.id].monte, arriva = piene[s.id].onda?.stato === "in_arrivo";
    return `<path class="${arriva ? `in-piena ${classeOnda(piene[s.id].onda, s)}` : "fiume-linea"}" d="M${x(m).toFixed(1)} ${y(m).toFixed(1)}L${x(s).toFixed(1)} ${y(s).toFixed(1)}"/>`;
  }).join("");

  // i nomi si scrivono solo dove c'è posto, prima quelli che contano di più
  const occupati = [...tutte.map((s) => [x(s) - 6, y(s) - 6, 12, 12]), [x(PERNUMIA) - 7, y(PERNUMIA) - 7, 14, 14]];
  const nome = (p, testo, classe = "") => {
    const w = testo.length * 6.4 + 4;
    for (const [dx, dy] of [[9, 4], [-9 - w, 4], [-w / 2, -10], [-w / 2, 19]]) {
      const r = [x(p) + dx, y(p) + dy - 11, w, 14];
      if (r[0] < 0 || r[0] + w > W || r[1] < 0 || r[1] + 14 > H) continue;
      if (occupati.some((q) => r[0] < q[0] + q[2] && q[0] < r[0] + r[2] && r[1] < q[1] + q[3] && q[1] < r[1] + r[3])) continue;
      occupati.push(r);
      return `<text class="${classe}" x="${r[0].toFixed(1)}" y="${(r[1] + 11).toFixed(1)}">${esc(testo)}</text>`;
    }
    return "";
  };
  const peso = (s) => (piene[s.id]?.onda ? 10 : 0) + livello(s) * 3 + (s.seguita ? 2 : 0);
  const nomi = nome(PERNUMIA, "Pernumia", "casa") + tutte.slice().sort((a, b) => peso(b) - peso(a)).map((s) => nome(s, luogo(s.nome))).join("");
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Mappa schematica delle stazioni attorno a Pernumia">${linee}${tutte.map((s) =>
    `<circle class="${statoFiume(s).classe}" cx="${x(s).toFixed(1)}" cy="${y(s).toFixed(1)}" r="5"><title>${esc(s.nome)}: ${statoFiume(s).nome}</title></circle>`).join("")}
    <rect class="casa" x="${(x(PERNUMIA) - 5).toFixed(1)}" y="${(y(PERNUMIA) - 5).toFixed(1)}" width="10" height="10"/>${nomi}</svg>`;
}

function rigaAllerta({ nome, max }) {
  const c = max === null ? { nome: "Dato non disponibile", classe: "ln" } : COLORI[max];
  return `<a class="spia ${c.classe}" href="#/idromonitor/allerte"><small>${nome}, zona ${ZONA}</small><strong class="stato">${c.nome}</strong></a>`;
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
      <aside><section class="pannello"><h2>Dove arriva la piena</h2>${onde.length
        ? `<ol class="onde">${onde.map(({ s, onda }) => `<li class="${classeOnda(onda, s)}"><a href="#/idromonitor/${s.id}"><strong>${esc(s.nome)}</strong><small>${testoOnda(onda, s)}</small></a></li>`).join("")}</ol>`
        : `<p class="tenue">${vecchie ? "Alcune stazioni hanno dati vecchi: lì non si può stimare." : "Nessuna salita in arrivo sui fiumi seguiti."}</p>`}<div class="mappa" id="mappa"></div></section>
        <section class="pannello"><table><caption>Pioggia in millimetri</caption><thead><tr><th scope="col">Pluviometro</th><th scope="col">1 ora</th><th scope="col">3 ore</th><th scope="col">24 ore</th></tr></thead><tbody>${piogge.map((p) => {
          const l = PIOGGE[intensita(p)];
          return `<tr class="${l.classe}"><th scope="row">${esc(p.nome)}</th>${intensita(p) < 0 ? `<td colspan="3" class="stato">${l.nome}</td>` : [1, 3, 24].map((h) => `<td${h === 1 ? ' class="stato"' : ""}>${numero(caduta(p, h), 1)}</td>`).join("")}</tr>`;
        }).join("")}</tbody></table></section>
        <p class="tenue nota">Dati ARPAV non convalidati, piene stimate, mappa schematica. Non sostituisce i bollettini della Regione.</p></aside></div>`,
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
      const riquadro = el.querySelector("#mappa");
      const guarda = new ResizeObserver(() => { if (riquadro.clientWidth && riquadro.clientHeight && tutte.length) riquadro.innerHTML = mappa(idro, riquadro.clientWidth, riquadro.clientHeight); });
      guarda.observe(riquadro);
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
        guarda.disconnect();
        blocco?.release();
        document.removeEventListener("visibilitychange", sveglia);
      };
    }
  };
}
