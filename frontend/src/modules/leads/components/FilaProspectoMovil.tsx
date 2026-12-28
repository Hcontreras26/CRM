import type { ReactNode } from 'react';
import usePulsacionLarga from '@/shared/hooks/usePulsacionLarga';

/**
 * Una fila de la lista de Prospectos en el móvil (#1441): iniciales, nombre y
 * programa; a la derecha, el estado y el siguiente paso. Pulsar abre el panel de
 * la persona; mantener pulsado, sus acciones. El botón de las acciones sigue en
 * la fila, sin verse: lo alcanzan el teclado y los lectores de pantalla.
 */
export default function FilaProspectoMovil({ onAbrir, acciones, children }: {
  onAbrir: () => void;
  acciones: ReactNode;
  children: ReactNode;
}) {
  const pulsacion = usePulsacionLarga((el) => el.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')?.click());
  return (
    <div
      onClick={onAbrir}
      {...pulsacion}
      className="relative grid cursor-pointer select-none grid-cols-[36px_minmax(0,1fr)_auto] items-center gap-3 border-b border-border/60 px-4 py-3.5 text-sm leading-[1.45] transition-colors [-webkit-touch-callout:none] active:bg-muted/50"
    >
      {children}
      <div className="absolute right-4 top-1/2 -translate-y-1/2" onClick={(e) => e.stopPropagation()}>
        {acciones}
      </div>
    </div>
  );
}
