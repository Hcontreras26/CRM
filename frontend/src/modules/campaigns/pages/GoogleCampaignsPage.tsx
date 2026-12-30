import { useProjectContext } from '@/contexts/ProjectContext';
import PageHeader from '@/shared/components/ui/PageHeader';
import EmptyState from '@/shared/components/ui/EmptyState';
import { Pantalla, Seccion } from '@/shared/components/ui/Seccion';
import { FranjaCifras, CifraFranja } from '@/shared/components/ui/FranjaCifras';
import { useCampaigns } from '../hooks/useCampaigns';
import {
  PeriodSelector, CampaignTable, ErrorState, KeywordsTable,
  STATUS_STYLES_GOOGLE, STATUS_LABEL_GOOGLE, TYPE_LABEL_GOOGLE,
  fmtMoney, fmtNum, fmtCpa, CPA_ALERT_THRESHOLD,
} from '../components/shared';
import { GoogleLogo } from '@phosphor-icons/react';

// Rediseño #1441: de borde a borde, sin tarjetas. Las cifras en una franja; las
// campañas y las keywords, cada una en su sección.
export default function GoogleCampaignsPage() {
  const { activeProject } = useProjectContext();
  const all = useCampaigns(activeProject?.id);
  const google = all.google;

  return (
    <Pantalla>
      <PageHeader
        title="Campañas Google Ads"
        subtitle={activeProject ? `${activeProject.nombre} — Search + PMax + Display` : 'Selecciona un proyecto'}
      />

      <PeriodSelector all={all} />

      {all.loading ? (
        <div className="h-[74px] animate-pulse border-b border-border bg-muted/40" aria-busy="true" />
      ) : (
        <>
          <FranjaCifras etiqueta="Las cifras de Google Ads">
            <CifraFranja titulo="Inversion" cifra={fmtMoney(google.totals.spend)} />
            <CifraFranja titulo="Clicks" cifra={fmtNum(google.totals.clicks)} />
            <CifraFranja titulo="Prospectos CRM" cifra={fmtNum(google.totals.crmLeads)} />
            <CifraFranja titulo="CPA real"
              cifra={<span className={google.totals.cpaReal > CPA_ALERT_THRESHOLD ? 'text-destructive' : undefined}>{fmtCpa(google.totals.cpaReal)}</span>} />
          </FranjaCifras>

          <Seccion titulo="Campañas" sinRelleno>
            {google.error ? (
              <ErrorState message={google.error} />
            ) : google.campaigns.length === 0 ? (
              <EmptyState icon={GoogleLogo} title="Sin campañas Google"
                description={activeProject ? `No hay campañas activas en este periodo para ${activeProject.nombre}` : 'Selecciona un proyecto'} />
            ) : (
              <CampaignTable
                campaigns={google.campaigns}
                statusStyles={STATUS_STYLES_GOOGLE}
                statusLabel={STATUS_LABEL_GOOGLE}
                getSubLabel={(c) => {
                  const g = c as { type?: string };
                  return (g.type && TYPE_LABEL_GOOGLE[g.type as keyof typeof TYPE_LABEL_GOOGLE]) || g.type || '';
                }}
              />
            )}
          </Seccion>

          <KeywordsTable keywords={google.keywords} />
        </>
      )}
    </Pantalla>
  );
}
