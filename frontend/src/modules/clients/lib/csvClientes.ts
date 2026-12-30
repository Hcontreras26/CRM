/**
 * Las fechas del CSV de Clientes, todas en AAAA-MM-DD: el formato que las hojas de
 * cálculo leen como fecha (QA de la #1406).
 *
 * Antes se mezclaban «2026-12-18» y «1/12/2026», y las de siempre pasaban por
 * `new Date(...)` en la hora del navegador: un DATE en crudo se lee en UTC y, al
 * oeste de UTC, salía el día anterior. Un DATE va tal cual; lo que trae hora se
 * pasa al día de España.
 */
export function diaParaCsv(v: string | null | undefined): string {
  if (!v) return '';
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const f = new Date(s);
  if (Number.isNaN(f.getTime())) return '';
  // «sv-SE» escribe la fecha como AAAA-MM-DD.
  return f.toLocaleDateString('sv-SE', { timeZone: 'Europe/Madrid' });
}
