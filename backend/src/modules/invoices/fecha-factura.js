/*
  La fecha de una factura, tal como se escribe en su PDF: «20/11/2026».

  `fecha_emision` es una columna DATE y `db.js` la devuelve como texto
  («2026-11-20»), a propósito, para que no se mueva de día. El PDF hacía
  `new Date('2026-11-20').toLocaleDateString('es-ES')`: `new Date` lee ese texto
  como medianoche UTC, y en un servidor al oeste de UTC (o con la zona de un
  equipo en América) la pasa al día anterior: la factura del 20 salía con
  «Fecha: 19/11/2026». Aquí el día sale del texto, sin pasar por ninguna zona.
*/
export function fechaDeFactura(valor) {
  if (!valor) return '';
  if (valor instanceof Date) {
    return Number.isNaN(valor.getTime()) ? '' : `${valor.getDate()}/${valor.getMonth() + 1}/${valor.getFullYear()}`;
  }
  // Ni texto ni número: no es una fecha (y `String({})` escribiría «[object Object]»).
  if (typeof valor !== 'string' && typeof valor !== 'number') return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(valor));
  if (m) return `${Number(m[3])}/${Number(m[2])}/${m[1]}`;
  const d = new Date(valor);
  return Number.isNaN(d.getTime()) ? String(valor) : `${d.getDate()}/${d.getMonth() + 1}/${d.getFullYear()}`;
}
