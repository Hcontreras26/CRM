import type { RecorridoCobros } from '@/shared/lib/recorridosCobros';
import { FINAL_RECORRIDO as FINAL } from '@/shared/lib/recorridosComun';

/**
 * LOS RECORRIDOS DE LAS NOVEDADES DEL 18/11 (#928, tanda A; Diego, 19/11: «el
 * tutorial no es con imágenes, es un tutorial guiado de la app, como el del
 * tablero»). Parte de #856.
 *
 *  1. El menú por bloques (#534, parte 3).
 *  2. El Dashboard como «Hoy» (#884).
 *  3. Ventas repetidas (#902): el aviso al registrar y «Posibles repetidas».
 *  4. Las cuotas en la ficha de la venta (#892): cada cobro salda su cuota,
 *     cuota ya pagada y cobro de más.
 *
 * La tanda B (facturas de las vendedoras, Mi campus, Incidencias y Prospectos)
 * va en `recorridosNovedadesB.ts`. Las dos se suman a `RECORRIDOS_COBROS`, como
 * las de Finanzas: así `VerRecorrido` y las pruebas de siempre las ven.
 *
 *  · Cada paso apunta a un `data-recorrido` de su pantalla; lo que no está en
 *    ese momento (un bloque del menú que esa persona no tiene, «Lo que toca»
 *    sin nada pendiente, una venta sin cobrar de más) se salta solo.
 *  · El permiso de cada recorrido es el de su pantalla; el de cada paso, el del
 *    botón o la tarjeta que señala.
 *
 * Solo importa TIPOS de `recorridosCobros` (se borran al compilar): así no hay
 * un ciclo de módulos entre los dos ficheros.
 *
 * IGUAL EN LOS DOS CRM (paridad, CRM-ISEIE#611): mismos ids, anclajes y textos.
 * Solo cambia lo de `EN_ESTE_CRM`, justo debajo.
 */

/** Lo único que cambia entre los dos CRM: aquí se elige campus o empresa arriba. */
const EN_ESTE_CRM = {
  ambito: 'Vale para el campus o la empresa que tengas elegidos arriba.',
};

export type IdRecorridoNovedades =
  | 'menu-bloques'
  | 'hoy-dashboard'
  | 'ventas-repetidas'
  | 'venta-cuotas';

type RecorridoNovedades = Omit<RecorridoCobros, 'id'> & { id: IdRecorridoNovedades };

const anclaje = (nombre: string) => `[data-recorrido="${nombre}"]`;


/** En el orden de la issue: menú, «Hoy», ventas repetidas y cuotas. */
export const RECORRIDOS_NOVEDADES: Record<IdRecorridoNovedades, RecorridoNovedades> = {
  // ─── 1 · El menú por bloques (#534, parte 3) ────────────────────────────────
  'menu-bloques': {
    id: 'menu-bloques',
    rutas: [],
    titulo: 'El menú por bloques',
    pantalla: ['shared/components/layout/Sidebar.jsx'],
    pasos: [
      {
        titulo: 'El menú, por bloques',
        texto: 'Las pantallas de siempre, ordenadas por uso: arriba, lo de cada día. Cada entrada es una sola línea, y lo que antes colgaba de ella está en pestañas dentro de su página. Nadie gana ni pierde ninguna pantalla. Son {pasos} pasos.',
      },
      {
        donde: anclaje('menu-buscar'),
        titulo: 'Si no la encuentras, búscala',
        texto: 'Pulsa aquí (o Ctrl+K) y escribe su nombre: te lleva a cualquier pantalla, esté en el bloque que esté.',
      },
      {
        donde: anclaje('menu-hoy'),
        titulo: 'El bloque Hoy',
        texto: 'Hoy (con la cola del día y el seguimiento de fin de mes en sus pestañas), WhatsApp y Tareas. Debajo van los bloques: pulsa su título para abrirlos o cerrarlos; se quedan como los dejes.',
      },
      {
        donde: anclaje('menu-comercial'),
        titulo: 'Comercial',
        texto: 'Prospectos, Ventas y Clientes. El proceso comercial, los links de pago o los duplicados son pestañas dentro de cada una.',
      },
      {
        // Rediseño #1441: Académico y Moodle, juntos.
        donde: anclaje('menu-alumnos-y-campus'),
        titulo: 'Alumnos y campus',
        texto: 'Los tutores y todo lo de Moodle, junto: Tutores, Mi campus (con las consultas), Cursos de Moodle (los cursos y alumnos de cada campus y los pendientes) y Diplomas.',
      },
      {
        donde: anclaje('menu-dinero'),
        titulo: 'Dinero',
        texto: 'Lo que antes era Finanzas, en cuatro: Resumen, Cobros, Facturación (también «Mi factura») y Pagos y equipo (comisiones y nóminas). Los informes están en Más.',
      },
      {
        donde: anclaje('menu-mas'),
        titulo: 'El bloque Más',
        texto: 'Productos (con sus categorías y la tienda) e Informes. Arranca plegado: se usa menos.',
      },
      {
        donde: anclaje('menu-ajustes'),
        titulo: 'Ajustes',
        texto: 'En la rueda de abajo: las conexiones (integraciones, conectores, webhooks), el reparto de prospectos, el sistema y tu cuenta. Los avisos están en la campana y la ayuda en el «?».',
      },
      { titulo: 'Y listo', texto: FINAL },
    ],
  },

  // ─── 2 · El Dashboard como «Hoy» (#884) ─────────────────────────────────────
  // Mismos anclajes que la rama local `feat/941-recorridos-hoy` (sin publicar):
  // si un día sube, que no traiga otro recorrido de «Hoy».
  'hoy-dashboard': {
    id: 'hoy-dashboard',
    rutas: ['/'],
    titulo: 'Hoy',
    pantalla: [
      'shared/pages/DashboardPage.jsx',
      'shared/components/dashboard/CifrasDeHoy.tsx',
      'shared/components/dashboard/ParaHoyYManana.tsx',
      'shared/components/dashboard/NecesitaTuAtencion.tsx',
      'shared/components/dashboard/EquipoHoy.tsx',
    ],
    pasos: [
      {
        titulo: 'Tu día de un vistazo',
        texto: `Lo primero de cada mañana: las cifras del mes, lo que toca hoy y, plegado, todo lo demás. ${EN_ESTE_CRM.ambito} Son {pasos} pasos.`,
      },
      {
        donde: anclaje('hoy-cifras'),
        titulo: 'Las cifras del mes',
        texto: 'La franja de cifras: lo cobrado, las cuotas vencidas, los prospectos nuevos y las ventas nuevas de este mes. Las vencidas salen en rojo si hay alguna; púlsalas y se abre Por cobrar con ellas. Pon el ratón sobre una cifra para ver qué cuenta. Si llevas el equipo, es lo de todos; si no, lo tuyo.',
      },
      {
        donde: anclaje('hoy-alertas'),
        titulo: 'Las dos alertas',
        texto: 'Debajo de los prospectos nuevos, cuando hay a quién mirar: «sin gestora» (abiertos que no lleva nadie) y «sin actividad» (sin moverse desde hace días). Pulsa una y se abre Prospectos con esa lista ya filtrada.',
      },
      {
        donde: anclaje('hoy-atencion'),
        titulo: 'Necesita tu atención',
        texto: 'Lo que espera a alguien: tus tareas vencidas, prospectos sin gestora, diplomas por aprobar, banco por conciliar, disputas de Stripe, consultas sin responder y ventas sin facturar. Cada fila lleva un botón a donde se resuelve; el reloj la deja para mañana. Solo sale lo que tu permiso te deja ver.',
      },
      {
        donde: anclaje('hoy-equipo'),
        permiso: 'reports.mis_informes',
        titulo: 'El equipo hoy',
        texto: 'Si llevas equipo, a la derecha: a cuántas personas ha atendido hoy cada gestora frente a lo que le queda en su cola. El ranking del mes está en Cifras.',
      },
      {
        donde: anclaje('hoy-lo-que-toca'),
        titulo: 'Lo que toca',
        texto: 'Una sola línea con los contactos del proceso comercial atrasados (en rojo), para hoy, para mañana y esta semana. Pulsa un tramo y se abre la cola del día con él puesto. Debajo, las primeras personas atrasadas o de hoy, con su paso y su gestora: pulsa una y se abre su ficha. Sin nada pendiente, esta línea no sale.',
      },
      {
        donde: anclaje('hoy-plegados'),
        titulo: 'Lo demás, en Cifras',
        texto: 'Hoy lleva solo lo del día. El ranking del equipo, los productos vendidos (con lo facturado del mes), el embudo, ayer y hoy y los prospectos recientes están en Cifras: pulsa «Ver cifras» o entra por Informes. Si eres gestora, tu puesto sigue aquí, a la vista.',
      },
      { titulo: 'Y listo', texto: FINAL },
    ],
  },

  // ─── 3 · Ventas repetidas (#902) ────────────────────────────────────────────
  // En `/ventas` (SalesPage), que es donde está «Posibles repetidas». El aviso
  // sale dentro de la ventana de la venta: un recorrido no va encima de una
  // ventana (lo del 27/10), así que se explica desde el botón que la abre.
  'ventas-repetidas': {
    id: 'ventas-repetidas',
    rutas: ['/ventas'],
    titulo: 'Ventas repetidas',
    permiso: ['ventas.registrar', 'conversions.edit'],
    pantalla: [
      'modules/sales/pages/SalesPage.tsx',
      'modules/sales/components/PosiblesRepetidasCard.tsx',
    ],
    pasos: [
      {
        titulo: 'Que no se repita una venta',
        texto: 'Una venta del mismo alumno y programa, en el mismo campus, es casi siempre la misma compra apuntada dos veces. Son {pasos} pasos.',
      },
      {
        donde: anclaje('ventas-repetidas-nueva'),
        permiso: 'ventas.registrar',
        titulo: 'El aviso al registrar',
        texto: 'Al guardar una venta, si ese alumno ya tiene una de ese programa, el CRM para y te enseña la que existe: lo cobrado y lo pendiente. Lo normal es apuntar el cobro en ella.',
      },
      {
        donde: anclaje('ventas-repetidas-nueva'),
        permiso: 'ventas.registrar',
        titulo: 'Si de verdad es otra',
        texto: 'Por ejemplo, la vuelve a comprar. Pulsa «Crear otra venta igualmente»: queda apuntado quién la creó y ya no sale como repetida.',
      },
      {
        donde: anclaje('ventas-repetidas-lista'),
        permiso: 'conversions.edit',
        titulo: 'Posibles repetidas',
        texto: 'Ábrela para ver los alumnos con más de una venta del mismo programa. Si son la misma compra, pasa los cobros a una y quita las demás. Una gestora ve solo los grupos con alguna venta suya.',
      },
      { titulo: 'Y listo', texto: FINAL },
    ],
  },

  // ─── 4 · Las cuotas en la ficha de la venta (#892) ──────────────────────────
  'venta-cuotas': {
    id: 'venta-cuotas',
    rutas: ['/finanzas/ventas/:id'],
    titulo: 'Cuotas y cobros de la venta',
    permiso: 'conversions.view',
    pantalla: ['modules/sales/pages/SaleDetailPage.tsx', 'modules/links-pago/components/CobroAutomaticoCuotas.tsx'],
    pasos: [
      {
        titulo: 'Cuotas y cobros',
        texto: 'Cada cobro de esta venta salda su cuota solo, venga de un link de pago, del cobro automático de Stripe o apuntado a mano: no hay que marcar nada. Son {pasos} pasos.',
      },
      {
        donde: anclaje('venta-cuotas'),
        titulo: 'El plan de cuotas',
        texto: 'Cada cuota con su número, su vencimiento y su importe. Los cobros las saldan en orden: uno que paga dos cuotas salda las dos; uno que no llega la salda en parte y el resto sigue pendiente.',
      },
      {
        donde: anclaje('venta-cuotas-estado'),
        titulo: 'En qué está cada una',
        texto: '«Cobrada» con su fecha, «Pendiente» o «Vencida» si pasó la fecha sin cobrarse. «Stripe» al lado: la pagó el alumno con su link o la cobró Stripe sola.',
      },
      // Justo detrás del anterior, sobre la misma tabla: en el PC es más alta que
      // la pantalla y, volviendo a ella desde abajo, la barra fija le tapaba el
      // principio (175 px a 1280 en Playwright).
      {
        donde: anclaje('venta-cuotas'),
        permiso: 'conversions.cobros',
        titulo: 'Cuota ya pagada',
        texto: 'Si registras el pago de una cuota que ya salda otro cobro, el CRM te dice con qué cobro y no apunta nada. Si ese pago ya entró por Stripe, te avisa para que lo enlaces en vez de apuntarlo otra vez.',
      },
      {
        donde: anclaje('venta-cuotas-factura'),
        titulo: 'Su documento',
        texto: 'Su factura, la de toda la venta, la proforma o «Sin factura» con lo que toca hacer. Lo explica entero el recorrido «Cuotas y facturas», arriba.',
      },
      {
        donde: anclaje('cobro-automatico'),
        titulo: 'Si Stripe las cobra solas',
        texto: 'Con el cobro automático, esta tarjeta dice cuándo cobrará Stripe cada cuota, cuáles cobró y si alguna falló. Tiene su propio recorrido en «Recorrido» arriba.',
      },
      {
        donde: anclaje('venta-pagos'),
        titulo: 'Una fila por cobro',
        texto: 'Cada cobro con la cuota o cuotas que salda («Cuota 3, 4»), su método y su factura.',
      },
      {
        donde: anclaje('venta-cobrado-de-mas'),
        titulo: 'Cobrado de más',
        texto: 'Sus cobros suman más que la venta. Suele ser un cobro repetido o un importe mal puesto: revísala. Antes de apuntar una cuota que la haría cobrar de más, el CRM pregunta.',
      },
      { titulo: 'Y listo', texto: FINAL },
    ],
  },
};
