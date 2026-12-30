import type { RecorridoCobros } from '@/shared/lib/recorridosCobros';
import { FINAL_RECORRIDO as FINAL } from '@/shared/lib/recorridosComun';

/**
 * LOS RECORRIDOS DEL DÍA A DÍA DE UNA GESTORA (#941, tanda C; gemela
 * CRM-ISEIE#619). Diego, 19/11: «las que son así, dáselas a Ángel CEDIA».
 * Las tres pantallas que más abre una gestora después de Prospectos (que ya
 * tiene el suyo, #928): Clientes, la ficha del prospecto y La cola del día.
 *
 * El mismo modelo que `recorridosCobros.ts`, que es donde se registran: allí se
 * suman a `RECORRIDOS_COBROS`, y así `VerRecorrido` y las pruebas de siempre (la
 * de los anclajes y la de 375 px) los ven sin tocar nada más. Van en su propio
 * fichero para no pisarse con las otras tandas.
 *
 *  · Cada paso apunta a un `data-recorrido` de su pantalla; lo que no está en ese
 *    momento (la ficha de alguien sin proceso comercial, la cola vacía, un
 *    selector de equipo que una gestora no tiene) se salta solo.
 *  · El permiso de cada recorrido es el de la pantalla en el menú; el de un
 *    paso, el del botón que explica.
 *  · Lo que se ve distinto en el PC y en el móvil (la tabla y las tarjetas) se
 *    señala por la caja que lo contiene, no por una de las dos.
 *
 * Solo importa TIPOS de `recorridosCobros` (se borran al compilar): así no hay un
 * ciclo de módulos entre los dos ficheros.
 *
 * IGUAL EN LOS DOS CRM (paridad): mismos ids, anclajes y textos. Solo cambia lo
 * de `EN_ESTE_CRM`, justo debajo.
 */

/**
 * Lo único que cambia entre los dos CRM. Aquí se elige campus o empresa arriba,
 * la cabecera de la ficha trae «Fusionar» y Clientes tiene cifras, cobros y
 * «Registrar venta» (en CRM-ISEIE, Clientes es la lista con su buscador).
 */
const EN_ESTE_CRM = {
  fichaCabecera: 'El nombre, el estado y de qué campus viene. A la derecha: apuntar una nota, WhatsApp y llamar. En «⋮», crear un link de pago, la proforma, un recordatorio, fusionar un duplicado y, si llevas el equipo, reasignar o compartir.',
  colaEquipo: 'Con una empresa elegida arriba, baja a un campus concreto. Y si llevas el equipo, mira la cola de una gestora o la de todas juntas.',
  clientesAccesos: 'Ventas y Reportes',
};

export type IdRecorridoGestora =
  | 'clientes'
  | 'prospecto-ficha'
  | 'cola-del-dia';

type RecorridoGestora = Omit<RecorridoCobros, 'id'> & { id: IdRecorridoGestora };

const anclaje = (nombre: string) => `[data-recorrido="${nombre}"]`;


/** Por uso: Clientes, la ficha del prospecto y La cola del día. */
export const RECORRIDOS_GESTORA: Record<IdRecorridoGestora, RecorridoGestora> = {
  // ─── Clientes › Listado ────────────────────────────────────────────────────
  clientes: {
    id: 'clientes',
    rutas: ['/clientes'],
    titulo: 'Clientes',
    permiso: 'clients.view',
    pantalla: [
      'modules/clients/pages/ClientsPage.tsx',
      'modules/reports/components/ComoVoy.tsx',
      'modules/clients/components/CifrasClientes.tsx',
    ],
    pasos: [
      {
        titulo: 'Quién ya compró',
        texto: 'Los prospectos con al menos una venta: lo que han comprado, lo cobrado y lo que falta. Una gestora ve solo los suyos. Son {pasos} pasos.',
      },
      {
        donde: anclaje('clientes-nueva'),
        permiso: 'clients.create',
        titulo: 'Registrar venta',
        texto: 'Para apuntar una venta nueva, con un campus elegido arriba. A un cliente que ya está en la lista, mejor con el carrito de su fila. Si el prospecto es de otra gestora (o de una que ya no está), se avisa antes de guardar y se puede «Asignármela».',
      },
      {
        donde: anclaje('clientes-vista'),
        titulo: 'Lista o cobros y ranking',
        texto: 'Arriba a la derecha eliges qué ver. «Lista»: las cifras, los filtros y los clientes. «Cobros y ranking»: cómo vas este mes frente al equipo y, si ves Por cobrar, cómo va el cobro y las próximas cuotas, con enlaces a Por cobrar, Ventas y Reportes. La solicitud de admisión, si la tienes, es una pestaña de arriba.',
      },
      {
        donde: anclaje('clientes-cifras'),
        titulo: 'Las cifras',
        texto: 'Cuántos clientes hay y, de los que ves, lo facturado, lo cobrado y lo pendiente. Cambian con los filtros.',
      },
      {
        donde: anclaje('clientes-filtros'),
        titulo: 'Buscar y filtrar',
        texto: 'Busca por nombre, correo o teléfono. «Filtros» trae gestora, programa, estado de pago, fechas y orden. Si puedes exportar, «CSV» descarga lo que ves.',
      },
      {
        donde: anclaje('clientes-lista'),
        titulo: 'La lista',
        texto: 'Cada cliente con sus compras, sus cuotas y lo pendiente. Pulsa uno para abrir su ficha. A la derecha: WhatsApp, correo y, si puedes, otra venta.',
      },
      {
        titulo: 'Y listo',
        texto: FINAL,
      },
    ],
  },

  // ─── Prospectos › Ficha ────────────────────────────────────────────────────
  'prospecto-ficha': {
    id: 'prospecto-ficha',
    rutas: ['/prospectos/:id'],
    titulo: 'La ficha del prospecto',
    permiso: 'leads.view',
    pantalla: [
      'modules/leads/components/lead-detail/FichaCabecera.tsx',
      'modules/leads/components/lead-detail/LeadInfoCard.tsx',
      'modules/proceso/components/AgendaDelProspecto.tsx',
      'modules/leads/components/lead-detail/FichaActividad.tsx',
      'modules/leads/pages/LeadDetailPage.tsx',
    ],
    pasos: [
      {
        titulo: 'La ficha de una persona',
        texto: 'Todo lo de este prospecto en un sitio: sus datos, en qué paso va, lo que se ha hablado con él y sus compras. Son {pasos} pasos.',
      },
      {
        donde: anclaje('ficha-cabecera'),
        titulo: 'La cabecera',
        texto: EN_ESTE_CRM.fichaCabecera,
      },
      {
        donde: anclaje('ficha-datos'),
        titulo: 'Sus datos',
        texto: 'Teléfono, correo, país y por dónde llegó; debajo, su venta y sus cuotas. «Llamar» y «WhatsApp» lo dejan apuntado en su historial. «Zadarma» llama desde el ordenador y queda a tu nombre; si llamas desde otra aplicación, apúntalo antes de media hora con «Registrar interacción».',
      },
      {
        donde: anclaje('ficha-proceso'),
        titulo: 'El proceso comercial',
        texto: 'Los pasos que le tocan y cuándo, con el siguiente marcado. Copia el mensaje de WhatsApp o abre el correo del paso con su plantilla ya puesta.',
      },
      {
        donde: anclaje('ficha-interacciones'),
        titulo: 'Interacciones',
        texto: 'Todo lo que ha pasado con esta persona, de lo más nuevo a lo más viejo: llamadas, WhatsApp, notas, cambios y pagos. Las pestañas lo separan; «Nota», arriba, apunta otra.',
      },
      {
        donde: anclaje('ficha-ventas'),
        titulo: 'Historial de compras',
        texto: 'En «Pagos», sus ventas con lo cobrado y lo que falta de cada una. Si lo llevas tú, ahí se registran y se editan, y debajo están sus links de pago. En cada venta se dice quién es la vendedora y si viene fijada en la venta o heredada del prospecto.',
      },
      {
        donde: anclaje('ficha-estado'),
        titulo: 'Cambiar estado',
        texto: 'Pulsa el estado, junto al nombre, y elige el nuevo. «No interesado» te pide el motivo y «Convertido» te lleva a registrar la venta.',
      },
      {
        titulo: 'Y listo',
        texto: FINAL,
      },
    ],
  },

  // ─── Hoy › La cola del día ─────────────────────────────────────────────────
  'cola-del-dia': {
    id: 'cola-del-dia',
    rutas: ['/prospectos/cola'],
    titulo: 'La cola del día',
    permiso: 'proceso.view',
    pantalla: ['modules/proceso/pages/ColaDelDiaPage.tsx', 'modules/proceso/components/FiltrosDeCola.tsx'],
    pasos: [
      {
        titulo: 'A quién le toca hoy',
        texto: 'A quién le toca un contacto hoy y quién viene arrastrado. Una fila por persona, con su paso más urgente. Son {pasos} pasos.',
      },
      {
        donde: anclaje('cola-equipo'),
        titulo: 'De quién es la cola',
        texto: EN_ESTE_CRM.colaEquipo,
      },
      {
        donde: anclaje('cola-salud'),
        titulo: 'Cómo va el día',
        texto: 'Junto al título, cuántos llegan tarde. La barra enseña el reparto: rojo lo atrasado, ámbar lo de hoy, azul lo de mañana.',
      },
      {
        donde: anclaje('cola-tramos'),
        titulo: 'Los tramos',
        texto: 'Atrasados, para hoy, para mañana y esta semana. Pulsa uno para ver solo ese; otra vez, para volver a lo que ya toca.',
      },
      {
        donde: anclaje('cola-filtros'),
        titulo: 'Buscar y filtrar',
        texto: 'Busca por nombre, correo o teléfono en toda la cola. En «Filtros» están la formación, el estado y las fechas del paso; los que pongas quedan a la vista.',
      },
      {
        donde: anclaje('cola-por-paso'),
        titulo: 'Por paso',
        texto: 'Cuántos hay de cada paso y cuántos llegan tarde. Elige uno para hacer seguidos los del mismo paso, que llevan el mismo mensaje.',
      },
      {
        donde: anclaje('cola-lista'),
        titulo: 'La lista',
        texto: 'Lo que más espera, arriba. Pulsa una fila y se abre su panel con el mensaje listo para copiar. El paso se cierra solo al apuntar un contacto.',
      },
      {
        titulo: 'Y listo',
        texto: FINAL,
      },
    ],
  },
};
