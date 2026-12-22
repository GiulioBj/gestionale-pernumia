// La mappa degli idrometri e dei pluviometri nelle loro posizioni vere, su OpenStreetMap:
// il corso dei fiumi è quello della cartografia. Senza rete manca lo sfondo, ma i segni restano.

import { caduta, classeOnda, intensita, livello, PIOGGE, statoFiume, ultimo } from "./idro.js";
import { mm, testoOnda } from "./pagine-idro.js";
import { esc, numero, oraMs } from "./util.js";

const PERNUMIA = [45.2641, 11.7983];

let libreria = null;
const viste = {}; // dove si era rimasti, pagina per pagina: la sala si ridisegna ogni 5 minuti

function carica() {
  libreria ??= new Promise((ok, ko) => {
    const stile = document.createElement("link"), script = document.createElement("script");
    stile.rel = "stylesheet";
    stile.href = "vendor/leaflet/leaflet.css";
    script.src = "vendor/leaflet/leaflet.js";
    script.onload = () => ok(window.L);
    script.onerror = () => { libreria = null; script.remove(); ko(new Error("Non riesco a caricare la mappa. Controlla la connessione.")); };
    document.head.prepend(stile); // prima del nostro foglio di stile, che lo corregge
    document.head.append(script);
  });
  return libreria;
}

function segniFiumi({ tutte, piene }) {
  return tutte.filter((s) => s.lat && s.lon).map((s) => {
    const u = ultimo(s), l = statoFiume(s), o = piene[s.id]?.onda, arriva = o?.stato === "in_arrivo";
    return {
      punto: [s.lat, s.lon], seguita: s.seguita, largo: 50, alto: 26,
      peso: (arriva ? 20 : 0) + Math.max(0, livello(s)) * 8 + (s.seguita ? 4 : 0),
      classe: `idrometro ${arriva && classeOnda(o, s) !== "salita" ? `${classeOnda(o, s)} arriva` : l.classe}`,
      testo: `${arriva ? "▲ " : ""}${u ? numero(u[1], 1) : "–"}`,
      nome: `${s.nome}, idrometro: ${u ? `${numero(u[1])} m, ` : ""}${l.nome}`,
      scheda: `<strong>${esc(s.nome)}</strong><span>${u ? `${numero(u[1])} m, ` : ""}${l.nome}</span>${u ? `<small>rilevato il ${oraMs(u[0])}</small>` : ""}${o ? `<span>${testoOnda(o, s)}</span>` : ""}<a href="#/idromonitor/${s.id}">Apri la stazione</a>`
    };
  });
}

function segniPiogge({ piogge }) {
  return piogge.filter((p) => p.lat && p.lon).map((p) => {
    const l = PIOGGE[intensita(p)], fresco = intensita(p) >= 0;
    return {
      punto: [p.lat, p.lon], seguita: true, largo: 36, alto: 36, peso: 2 + Math.max(0, intensita(p)) * 8,
      classe: `pluviometro ${l.classe}`, testo: fresco ? numero(caduta(p, 1), 1) : "–",
      nome: `${p.nome}, pluviometro: ${fresco ? `${mm(caduta(p, 1))} nell'ultima ora` : l.nome}`,
      scheda: `<strong>${esc(p.nome)}</strong><span>${fresco ? `${mm(caduta(p, 1))} nell'ultima ora, ${mm(caduta(p, 24))} in 24 ore` : l.nome}</span>${p.fine ? `<small>rilevato il ${oraMs(p.fine)}</small>` : ""}<a href="#/idromonitor/pioggia">Vedi la pioggia</a>`
    };
  });
}

// Dove i segni si coprirebbero, quello meno importante diventa un puntino: ingrandendo torna intero.
function disponi(mappa, segni) {
  const occupati = [];
  for (const s of segni) {
    if (!mappa.hasLayer(s.marker)) continue;
    const p = mappa.latLngToLayerPoint(s.punto), r = [p.x - s.largo / 2 - 2, p.y - s.alto / 2 - 2, s.largo + 4, s.alto + 4];
    const libero = !occupati.some((q) => r[0] < q[0] + q[2] && q[0] < r[0] + r[2] && r[1] < q[1] + q[3] && q[1] < r[1] + r[3]);
    if (libero) occupati.push(r);
    s.marker.getElement().classList.toggle("ridotto", !libero);
    s.marker.setZIndexOffset(libero ? 500 + s.peso * 100 : 0);
  }
}

// Riempie `area` e restituisce la funzione che chiude la mappa.
export async function disegnaMappa(area, idro) {
  const L = await carica();
  if (!area.isConnected) return () => {};
  area.innerHTML = `<div class="mappa-tela"></div><p class="mappa-senza" role="status" hidden>Lo sfondo non si carica: le posizioni restano giuste.</p><div class="mappa-scelte" role="group" aria-label="Cosa mostrare">
    <button type="button" aria-pressed="true" data-mostra="fiumi"><i class="segno-fiume"></i>Idrometri</button><button type="button" aria-pressed="true" data-mostra="piogge"><i class="segno-pioggia"></i>Pluviometri</button></div>
`;
  const mappa = L.map(area.firstElementChild, { zoomControl: false, zoomSnap: 0.5, minZoom: 7 });
  mappa.attributionControl.setPrefix(false);
  L.control.zoom({ position: "bottomleft", zoomInTitle: "Ingrandisci", zoomOutTitle: "Riduci" }).addTo(mappa);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
  }).on("tileerror", () => (area.querySelector(".mappa-senza").hidden = false)).on("tileload", () => (area.querySelector(".mappa-senza").hidden = true)).addTo(mappa);

  const gruppi = { fiumi: L.layerGroup().addTo(mappa), piogge: L.layerGroup().addTo(mappa) };
  const segni = [...segniFiumi(idro).map((s) => ({ ...s, gruppo: "fiumi" })), ...segniPiogge(idro).map((s) => ({ ...s, gruppo: "piogge" }))].sort((a, b) => b.peso - a.peso);
  const vista = viste[area.className];
  if (vista) mappa.setView(vista.centro, vista.zoom);
  else mappa.fitBounds(L.latLngBounds([PERNUMIA, ...segni.filter((s) => s.seguita).map((s) => s.punto)]).pad(0.08));

  L.marker(PERNUMIA, { interactive: false, keyboard: false, zIndexOffset: -1000, icon: L.divIcon({ className: "segno-casa", html: "Pernumia", iconSize: [72, 22], iconAnchor: [36, 11] }) }).addTo(mappa);
  for (const s of segni) {
    s.marker = L.marker(s.punto, {
      title: s.nome, alt: s.nome,
      icon: L.divIcon({ className: `cippo ${s.classe}`, html: `<span>${s.testo}</span>`, iconSize: [Math.max(44, s.largo), 44] })
    }).bindPopup(`<div class="mappa-scheda">${s.scheda}</div>`, { maxWidth: 250, autoPanPadding: [12, 12] }).addTo(gruppi[s.gruppo]);
    s.marker.getElement().setAttribute("aria-label", s.nome);
  }
  const ordina = () => disponi(mappa, segni);
  ordina();
  mappa.on("zoomend", ordina);
  mappa.on("moveend", () => mappa.getPane("mapPane") && (viste[area.className] = { centro: mappa.getCenter(), zoom: mappa.getZoom() }));
  area.querySelector(".mappa-scelte").addEventListener("click", (e) => {
    const tasto = e.target.closest("button");
    if (!tasto) return;
    const acceso = tasto.getAttribute("aria-pressed") !== "true", gruppo = gruppi[tasto.dataset.mostra];
    tasto.setAttribute("aria-pressed", acceso);
    if (acceso) gruppo.addTo(mappa); else gruppo.remove();
    ordina();
  });
  const guarda = new ResizeObserver(() => mappa.invalidateSize({ pan: false }));
  guarda.observe(area);
  return () => { guarda.disconnect(); mappa.off("moveend zoomend"); mappa.remove(); };
}

// Per le pagine: disegna quando può e, se si esce prima, non lascia niente acceso.
export function accendiMappa(area, idro) {
  let uscito = false, chiudi = () => {};
  disegnaMappa(area, idro).then((f) => { if (uscito) f(); else chiudi = f; })
    .catch((e) => { area.innerHTML = `<p class="tenue">${esc(e.message)}</p>`; });
  return () => { uscito = true; chiudi(); };
}
