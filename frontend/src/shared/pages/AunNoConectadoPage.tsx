import { Link } from 'react-router-dom';
import { PlugsConnected, ChartLineUp } from '@phosphor-icons/react';
import PageHeader from '@/shared/components/ui/PageHeader';
import EmptyState from '@/shared/components/ui/EmptyState';
import { Pantalla } from '@/shared/components/ui/Seccion';
import { Button } from '@/shared/components/ui/button';

/**
 * Lo que sale en las pantallas que todavía no tienen datos reales detrás:
 * Campañas (Consolidado, Google Ads) y Tráfico orgánico.
 *
 * Antes enseñaban datos de EJEMPLO (`USE_MOCKS = true`): 12.480 clics
 * inventados y una «Última actualización» que no existía, y en Campañas › Meta
 * «0 €» mientras Publicidad decía 1.681 € (#216, revisión del 03/10). Nunca
 * datos inventados: hasta que existan Google Ads (#54) y Search Console (#36),
 * se dice que no está conectado.
 */
export default function AunNoConectadoPage({ titulo }: { titulo: string }) {
  return (
    // Rediseño #1441: de borde a borde, el aviso en su bloque.
    <Pantalla>
      <PageHeader title={titulo} />
      <div className="border-b border-border bg-card">
      <EmptyState
        icon={PlugsConnected}
        title="Aún no conectado"
        description="Esta pantalla todavía no tiene datos reales detrás. El gasto y los resultados de Meta están en Publicidad."
        action={(
          <Link
            to="/meta-ads"
            className="inline-flex items-center gap-2 h-8 px-4 rounded-md border border-border bg-card text-sm font-medium hover:bg-muted transition-colors"
          >
            <ChartLineUp size={14} /> Ir a Publicidad › Meta Ads
          </Link>
        )}
      />
      </div>
    </Pantalla>
  );
}
