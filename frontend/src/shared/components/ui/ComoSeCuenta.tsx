import type { ReactNode } from 'react';
import { Info } from '@phosphor-icons/react';

/**
 * «Cómo se cuenta» (pasada 3): las explicaciones largas de un bloque —de qué
 * fecha sale cada columna, qué entra y qué no— siguen en la pantalla, pero
 * plegadas. Abiertas a la vez que la tabla hacían que todo se viera amontonado;
 * así se leen cuando alguien las busca.
 */
export default function ComoSeCuenta({ children, titulo = 'Cómo se cuenta' }: {
  children: ReactNode;
  titulo?: string;
}) {
  return (
    <details className="group mt-2 text-secundario text-muted-foreground">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 rounded-[7px] py-1 font-medium hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 [&::-webkit-details-marker]:hidden">
        <Info size={14} aria-hidden="true" />
        {titulo}
      </summary>
      <div className="mt-2 max-w-3xl space-y-2 leading-relaxed">{children}</div>
    </details>
  );
}
