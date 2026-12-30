import { useProjectContext } from '@/contexts/ProjectContext';
import PageHeader from '@/shared/components/ui/PageHeader';
import { Pantalla } from '@/shared/components/ui/Seccion';
import { useCampaigns } from '../hooks/useCampaigns';
import { PeriodSelector, ConsolidatedView } from '../components/shared';

/**
 * Vista consolidada Meta + Google (CRM-104).
 * Sub-rutas: /campaigns/meta y /campaigns/google
 *
 * Rediseño #1441: de borde a borde, sin tarjetas.
 */
export default function CampaignsPage() {
  const { activeProject } = useProjectContext();
  const all = useCampaigns(activeProject?.id);

  return (
    <Pantalla>
      <PageHeader
        title="Campañas Publicitarias"
        subtitle={activeProject ? `${activeProject.nombre} — Vista consolidada Meta + Google` : 'Selecciona un proyecto'}
      />

      <PeriodSelector all={all} />

      {all.loading ? (
        <div className="h-[74px] animate-pulse border-b border-border bg-muted/40" aria-busy="true" />
      ) : (
        <ConsolidatedView data={all.consolidated} project={activeProject} />
      )}
    </Pantalla>
  );
}
