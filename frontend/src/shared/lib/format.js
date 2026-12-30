// Formatters compartidos. Antes había ~16 copias de formatCurrency,
// ~5 de formatNumber y ~18 de formatDate desperdigadas por el código.
// Centralizar aquí evita drift de formato entre páginas.

const LOCALE = 'es-ES';

const numberFormatter = new Intl.NumberFormat(LOCALE);

// ── Importes (rediseño, pasada 2) ────────────────────────────────────────────
// Una sola voz para el dinero: «1.800 €». El punto de miles va a mano porque en
// español `Intl` no lo pone a los números de cuatro cifras («1800 €» al lado de
// «12.000 €»), y eso hacía que Hoy dijera «6600 €» y la ficha «1.800 €».

const CIFRAS_0 = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0, useGrouping: false });
const CIFRAS_2 = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });

/** El importe con punto de miles, coma decimal y «€» detrás; `decimales` 0 o 2. */
function importe(n, decimales, espacio) {
  const v = Number(n || 0);
  const valor = Number.isFinite(v) ? v : 0;
  // Las cifras las redondea Intl, como antes (toFixed falla con 1,005); solo el punto va a mano.
  const [ent, dec] = (decimales ? CIFRAS_2 : CIFRAS_0).format(Math.abs(valor)).split('.');
  const cero = /^0*$/.test(ent) && (!dec || /^0*$/.test(dec));
  const miles = ent.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return `${valor < 0 && !cero ? '-' : ''}${miles}${dec ? ',' + dec : ''}${espacio}€`;
}

/**
 * La forma de escribir un importe en el CRM: «1.800 €», y con dos decimales solo si
 * los hay («1.800,50 €»). Para cifras, avisos y textos.
 * @param {number|string|null|undefined} n
 */
export function euros(n) {
  // Redondeado a céntimos; si quedan «,00», fuera.
  return importe(n, 2, ' ').replace(/,00 €$/, ' €');
}

/**
 * Importe en EUR con dos decimales siempre: "1.234,56 €". Para columnas de tablas,
 * donde los decimales alinean las cifras.
 * @param {number|string|null|undefined} n
 */
export function formatCurrency(n) {
  return importe(n, 2, '\u00a0');
}

/**
 * Importe en EUR redondeado, sin decimales: "1.234 €" (ejes de gráficas, cifras grandes).
 * @param {number|string|null|undefined} n
 */
export function formatCurrencyShort(n) {
  return importe(n, 0, '\u00a0');
}

/**
 * Número entero con separadores: "1.234".
 * @param {number|string|null|undefined} n
 */
export function formatNumber(n) {
  return numberFormatter.format(Number(n || 0));
}

/**
 * Fecha corta es-ES: "15 mar." (sin año).
 * @param {string|Date|null|undefined} d
 */
// Parsea strings 'YYYY-MM-DD' como fecha LOCAL (no UTC) para evitar el bug
// clásico de "21 nov" → "20 nov" en zonas con offset negativo.
// Para timestamps con hora ('YYYY-MM-DDTHH...'), usa new Date normal.
function toLocalDate(d) {
  if (!d) return null;
  if (d instanceof Date) return Number.isNaN(d.getTime()) ? null : d;
  if (typeof d === 'string') {
    const m = d.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }
  const date = new Date(d);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDateShort(d) {
  const date = toLocalDate(d);
  if (!date) return '--';
  return date.toLocaleDateString(LOCALE, { day: '2-digit', month: 'short' });
}

/**
 * Fecha media es-ES: "15 mar. 2024" — la variante más usada en el CRM.
 * @param {string|Date|null|undefined} d
 */
export function formatDate(d) {
  const date = toLocalDate(d);
  if (!date) return '--';
  return date.toLocaleDateString(LOCALE, { day: '2-digit', month: 'short', year: 'numeric' });
}

/**
 * Fecha numérica completa: "15/03/2024".
 * @param {string|Date|null|undefined} d
 */
export function formatDateNumeric(d) {
  const date = toLocalDate(d);
  if (!date) return '--';
  return date.toLocaleDateString(LOCALE);
}

/**
 * Fecha + hora: "15 mar. 2024, 14:30".
 * @param {string|Date|null|undefined} d
 */
export function formatDateTime(d) {
  // Para timestamps con hora, usamos new Date normal (la hora SI tiene info de TZ).
  if (!d) return '--';
  const date = d instanceof Date ? d : new Date(d);
  if (Number.isNaN(date.getTime())) return '--';
  return date.toLocaleString(LOCALE, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
