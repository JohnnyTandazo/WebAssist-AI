'use strict';

const STOP = new Set(
  'de la que el en y a los se del las un por con no una su para es al lo como mas o pero sus le ha me si sin sobre este ya entre cuando todo esta ser son dos tambien fue habia era muy anos hasta desde esta mi porque que the and of to in is it for on with as are this that'.split(' ')
);

function words(text) {
  return (String(text).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]{4,}/g) || []).filter(
    (w) => !STOP.has(w)
  );
}

function top(set, other, n) {
  const freq = new Map();
  for (const w of set) if (!other.has(w)) freq.set(w, (freq.get(w) || 0) + 1);
  return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([w]) => w);
}

/** Resumen heuristico (sin llamar a ninguna IA) de las diferencias entre dos respuestas. */
function summarizeDifferences(a, b, nameA = 'Gemini', nameB = 'OpenAI') {
  const wa = words(a);
  const wb = words(b);
  const sa = new Set(wa);
  const sb = new Set(wb);
  const inter = [...sa].filter((w) => sb.has(w)).length;
  const union = new Set([...sa, ...sb]).size || 1;
  const overlap = Math.round((inter / union) * 100);
  const lines = [
    `${nameA}: ${a.length} caracteres. ${nameB}: ${b.length} caracteres.`,
    `Vocabulario en comun: ${overlap}%.`
  ];
  const onlyA = top(wa, sb, 6);
  const onlyB = top(wb, sa, 6);
  if (onlyA.length) lines.push(`Terminos solo en ${nameA}: ${onlyA.join(', ')}.`);
  if (onlyB.length) lines.push(`Terminos solo en ${nameB}: ${onlyB.join(', ')}.`);
  return { overlap, text: lines.join('\n') };
}

module.exports = { summarizeDifferences };
