import { useRef, type MouseEvent, type PointerEvent } from 'react';

/**
 * Mantener pulsado (o el botón derecho) sobre un elemento llama a `alPulsarLargo`.
 * La lista de Prospectos del móvil abre así las acciones de una fila, que en la
 * forma nueva (#1441) ya no lleva el «⋮» a la vista. El clic que llega al soltar
 * no cuenta como pulsación normal, para que no se abra además el panel de la fila.
 */
export default function usePulsacionLarga(alPulsarLargo: (el: HTMLElement) => void, ms = 500) {
  const reloj = useRef<number | null>(null);
  const inicio = useRef<{ x: number; y: number } | null>(null);
  const hecho = useRef(false);

  const cancelar = () => {
    if (reloj.current) window.clearTimeout(reloj.current);
    reloj.current = null;
  };

  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      hecho.current = false;
      if (e.pointerType === 'mouse') return; // con ratón está el botón derecho
      inicio.current = { x: e.clientX, y: e.clientY };
      const el = e.currentTarget;
      cancelar();
      // «hecho» se marca DESPUÉS: el clic que `alPulsarLargo` da al «⋮» tiene que
      // pasar; el que se traga es el de soltar el dedo (CRM#1523, QA ronda 1).
      reloj.current = window.setTimeout(() => { alPulsarLargo(el); hecho.current = true; }, ms);
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      // Deslizar es desplazar la lista, no pulsar.
      if (inicio.current && Math.hypot(e.clientX - inicio.current.x, e.clientY - inicio.current.y) > 10) cancelar();
    },
    onPointerUp: cancelar,
    onPointerCancel: cancelar,
    onPointerLeave: cancelar,
    onContextMenu(e: MouseEvent<HTMLElement>) {
      e.preventDefault();
      if (hecho.current) return;
      cancelar();
      alPulsarLargo(e.currentTarget);
      hecho.current = true;
    },
    onClickCapture(e: MouseEvent<HTMLElement>) {
      if (!hecho.current) return;
      hecho.current = false;
      e.stopPropagation();
      e.preventDefault();
    },
  };
}
