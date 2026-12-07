/**
 * El texto del resumen de los lunes (#336): lo que lee la super admin en la
 * campana y en Notificaciones. Aparte del servicio para poder probarlo sin base.
 */

// «1 abierto», «3 abiertos»: el número con su palabra, en singular o en plural.
const n = (cuantos, uno, varios) => `${cuantos} ${Number(cuantos) === 1 ? uno : varios}`;

/**
 * @param {{ campus: Array<{campus: string, abiertos: number, retrasados: number, alumnas_esperando: number}>,
 *           carga: Array<{tutora: string, abiertos: number, retrasados: number}> }} datos
 * @returns {{ title: string, message: string, campus: number } | null} `null` si no hay nada abierto.
 */
export function textoDelResumen({ campus = [], carga = [] }) {
  const total = campus.reduce((s, c) => s + c.abiertos, 0);
  if (!total) return null;
  const retrasados = campus.reduce((s, c) => s + c.retrasados, 0);

  const lineas = campus.filter((c) => c.abiertos > 0).map((c) =>
    `${c.campus}: ${n(c.abiertos, 'abierto', 'abiertos')}, ${n(c.retrasados, 'retrasado', 'retrasados')}, ${n(c.alumnas_esperando, 'alumna esperando', 'alumnas esperando')}`);
  const alDia = campus.filter((c) => c.abiertos === 0).map((c) => c.campus);
  const tutoras = carga.slice(0, 5).map((t) =>
    `${t.tutora} (${t.abiertos}${t.retrasados ? `, ${n(t.retrasados, 'retrasado', 'retrasados')}` : ''})`);

  return {
    title: `Cursos pendientes: ${n(total, 'abierto', 'abiertos')}, ${n(retrasados, 'retrasado', 'retrasados')}`,
    message: [...lineas, alDia.length ? `Al día: ${alDia.join(', ')}.` : null, tutoras.length ? `Carga: ${tutoras.join('; ')}.` : null].filter(Boolean).join(' · '),
    campus: lineas.length,
  };
}
