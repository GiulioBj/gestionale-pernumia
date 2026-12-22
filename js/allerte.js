// Allerte per la zona di Pernumia (dal bollettino nazionale, che riporta le valutazioni delle Regioni)
// ed elenco dei bollettini del Centro Funzionale del Veneto. Li prepara scripts/aggiorna_allerte.py.

import { oggiIso, piuGiorni } from "./util.js";

export const COLORI = {
  0: { nome: "Nessuna allerta", classe: "l0" }, 1: { nome: "Allerta gialla", classe: "l1" },
  2: { nome: "Allerta arancione", classe: "l2" }, 3: { nome: "Allerta rossa", classe: "l3" }
};

export const RISCHI = { idraulico: "Idraulico", idrogeologico: "Idrogeologico", temporali: "Temporali" };

export async function leggiAllerte() {
  try {
    const r = await fetch("dati/allerte.json", { cache: "no-cache" });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

// Il massimo del giorno; null se manca il giorno o anche un solo rischio: non si può dire «nessuna allerta».
export function massimo(giorno) {
  const v = Object.keys(RISCHI).map((k) => giorno?.rischi[k] ?? null);
  const max = Math.max(...v.map((x) => x ?? 0));
  return max > 0 ? max : v.includes(null) ? null : 0;
}

// Oggi e domani secondo il calendario: il bollettino di ieri vale ancora per la giornata di oggi.
export const giorni = (allerte, oggi = oggiIso()) =>
  [["Oggi", oggi], ["Domani", piuGiorni(oggi, 1)]].map(([nome, data]) => {
    const giorno = allerte?.giorni.find((g) => g.data === data) || null;
    return { nome, data, giorno, max: massimo(giorno) };
  });
