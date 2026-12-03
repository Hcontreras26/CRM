import type { RecorridoCobros } from '@/shared/lib/recorridosCobros';
import { FINAL_RECORRIDO as FINAL, anclaje } from '@/shared/lib/recorridosComun';

/**
 * EL RECORRIDO DE «SOPORTE» (CRM#1307). Diego, 01/12: «mejora esa sección de
 * Soporte». La página pasa de «usa el icono flotante» a la lista de tickets con
 * sus filtros, sus tiempos y la ficha de cada uno, donde se responde y se
 * resuelve con su solución.
 *
 * El mismo modelo que `recorridosCobros.ts`, que es donde se registra. Solo
 * importa TIPOS de allí (sin ciclo de módulos). IGUAL EN LOS DOS CRM: mismos
 * ids, anclajes y textos (la gemela de CRM-ISEIE es la #921).
 *
 * Sin permiso: Soporte es de todos (cada uno ve los suyos). Los tiempos solo
 * los pinta quien administra los tickets; a quien no, ese paso se le salta solo.
 */

export type IdRecorridoSoporte = 'soporte';

type RecorridoSoporte = Omit<RecorridoCobros, 'id'> & { id: IdRecorridoSoporte };

export const RECORRIDOS_SOPORTE: Record<IdRecorridoSoporte, RecorridoSoporte> = {
  soporte: {
    id: 'soporte',
    rutas: ['/soporte'],
    titulo: 'Soporte: tickets',
    pantalla: [
      'modules/soporte/pages/SoportePage.tsx',
      'modules/soporte/components/TicketDetail.tsx',
    ],
    pasos: [
      {
        titulo: 'Qué es esta pantalla',
        texto: 'Los tickets del CRM: averías, mejoras y preguntas. Cada uno ve los suyos; soporte y los admins, los de su alcance. Son {pasos} pasos.',
      },
      {
        donde: anclaje('soporte-nuevo'),
        titulo: 'Abrir un ticket',
        texto: 'Di qué pasa, en qué campus (o «General (sin campus)») y, si lo apuntas por otra persona y tienes el permiso, quién lo reporta en «Lo reporta».',
      },
      {
        donde: anclaje('soporte-tiempos'),
        titulo: 'Cómo va soporte',
        texto: 'Cuántos hay abiertos, cuántos sin responder, y lo que se tarda normalmente en dar la primera respuesta y en cerrarlos.',
      },
      {
        donde: anclaje('soporte-filtros'),
        titulo: 'Buscar y filtrar',
        texto: 'Por estado, tipo, campus y quién lo abrió, o escribe una palabra o el número del ticket.',
      },
      {
        donde: anclaje('soporte-lista'),
        titulo: 'La lista',
        texto: 'Cada ticket con su estado, su campus, quién lo reporta y cuánto se tardó en responderlo y en cerrarlo. Pulsa uno para abrir su ficha. El estado se cambia con el desplegable; al pasarlo a «Resuelto» te pide la solución.',
      },
      {
        titulo: 'La ficha',
        texto: 'Dentro de cada ticket está todo: lo que se contó, la URL, los adjuntos, la conversación y la solución. Debajo se responde; con «Nota interna», solo lo lee el equipo.',
      },
      {
        titulo: 'Y listo',
        texto: FINAL,
      },
    ],
  },
};
