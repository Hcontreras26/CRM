import { useProjectContext } from '@/contexts/ProjectContext';
import PageHeader from '@/shared/components/ui/PageHeader';
import MetricLabel from '@/shared/components/ui/MetricLabel';
import EmptyState from '@/shared/components/ui/EmptyState';
import { Pantalla, Seccion } from '@/shared/components/ui/Seccion';
import { FranjaCifras, CifraFranja } from '@/shared/components/ui/FranjaCifras';
import { useCampaigns } from '../hooks/useCampaigns';
import {
  PeriodSelector, CampaignTable, ErrorState,
  STATUS_STYLES_META, STATUS_LABEL_META,
  fmtMoney, fmtNum, fmtCpa, CPA_ALERT_THRESHOLD,
} from '../components/shared';
import { FacebookLogo } from '@phosphor-icons/react';

// Rediseño #1441: de borde a borde, sin tarjetas. Las cifras en una franja y las
// campañas en su sección.
export default function MetaCampaignsPage() {
  const { activeProject } = useProjectContext();
  const all = useCampaigns(activeProject?.id);
  const meta = all.meta;

  return (
    <Pantalla>
      <PageHeader
        title="Campañas Meta Ads"
        subtitle={activeProject ? `${activeProject.nombre} — Facebook + Instagram Ads` : 'Selecciona un proyecto'}
      />

      <PeriodSelector all={all} />

      {all.loading ? (
        <div className="h-[74px] animate-pulse border-b border-border bg-muted/40" aria-busy="true" />
      ) : (
        <>
          <FranjaCifras etiqueta="Las cifras de Meta Ads">
            <CifraFranja titulo="Inversion" cifra={fmtMoney(meta.totals.spend)} />
            <CifraFranja titulo="Clicks" cifra={fmtNum(meta.totals.clicks)} />
            <CifraFranja titulo="Prospectos CRM" cifra={fmtNum(meta.totals.crmLeads)} />
            <CifraFranja titulo="CPA real"
              cifra={<span className={meta.totals.cpaReal > CPA_ALERT_THRESHOLD ? 'text-destructive' : undefined}>{fmtCpa(meta.totals.cpaReal)}</span>}
              detalle={<MetricLabel term="CPA">Qué es el CPA</MetricLabel>} />
          </FranjaCifras>

          <Seccion titulo="Campañas" sinRelleno>
            {meta.error ? (
              <ErrorState message={meta.error} />
            ) : meta.campaigns.length === 0 ? (
              <EmptyState icon={FacebookLogo} title="Sin campañas Meta"
                description={activeProject ? `No hay campañas activas en este periodo para ${activeProject.nombre}` : 'Selecciona un proyecto'} />
            ) : (
              <CampaignTable
                campaigns={meta.campaigns}
                statusStyles={STATUS_STYLES_META}
                statusLabel={STATUS_LABEL_META}
                getSubLabel={(c) => (c as { objective?: string }).objective || ''}
              />
            )}
          </Seccion>
        </>
      )}
    </Pantalla>
  );
}
