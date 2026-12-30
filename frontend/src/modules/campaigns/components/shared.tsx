// Componentes y helpers compartidos entre las paginas de campanas (CRM-101 + CRM-104)
import MetricLabel from '@/shared/components/ui/MetricLabel';
import EmptyState from '@/shared/components/ui/EmptyState';
import Chip from '@/shared/components/ui/Chip';
import { Seccion, SeccionesLadoALado } from '@/shared/components/ui/Seccion';
import { FranjaCifras, CifraFranja } from '@/shared/components/ui/FranjaCifras';
import { Tabla, Th, Td, Fila } from '@/shared/components/ui/Tabla';
import { PRESET_PERIODS, type Preset } from '../hooks/useCampaigns';
import type { useCampaigns, CampaignTotals } from '../hooks/useCampaigns';
import type { MetaCampaign, MetaStatus } from '../api/meta.api';
import type { GoogleCampaign, GoogleKeyword, GoogleStatus, GoogleType } from '../api/google.api';
import {
  FacebookLogo, GoogleLogo, ChartBar, WarningCircle,
  type Icon,
} from '@phosphor-icons/react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';

import { formatCurrencyShort } from '@/shared/lib/format';
import EntreFechas from '@/shared/components/ui/EntreFechas';
export const STATUS_STYLES_META: Record<MetaStatus, string> = {
  ACTIVE: 'bg-success-soft text-success-soft-foreground',
  PAUSED: 'bg-warning-soft text-warning-soft-foreground',
  COMPLETED: 'bg-muted text-muted-foreground',
};
export const STATUS_LABEL_META: Record<MetaStatus, string> = { ACTIVE: 'Activa', PAUSED: 'Pausada', COMPLETED: 'Finalizada' };

export const STATUS_STYLES_GOOGLE: Record<GoogleStatus, string> = {
  ENABLED: 'bg-success-soft text-success-soft-foreground',
  PAUSED: 'bg-warning-soft text-warning-soft-foreground',
  REMOVED: 'bg-muted text-muted-foreground',
};
export const STATUS_LABEL_GOOGLE: Record<GoogleStatus, string> = { ENABLED: 'Activa', PAUSED: 'Pausada', REMOVED: 'Eliminada' };
export const TYPE_LABEL_GOOGLE: Record<GoogleType, string> = { SEARCH: 'Search', DISPLAY: 'Display', VIDEO: 'Video', SHOPPING: 'Shopping', PERFORMANCE_MAX: 'Performance Max' };

export const CPA_ALERT_THRESHOLD = 100;

export function fmtMoney(n: number | null | undefined): string {
  return formatCurrencyShort(Number(n || 0));
}
export function fmtNum(n: number | null | undefined): string {
  return new Intl.NumberFormat('es-ES').format(Number(n || 0));
}
export function fmtCpa(n: number | null | undefined): string {
  if (!n || n === Infinity) return '—';
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(n);
}

type CampaignsHook = ReturnType<typeof useCampaigns>;

// ---------- Period Selector compartido ----------
// Rediseño #1441: una barra de borde a borde con los periodos como Chip.
export function PeriodSelector({ all }: { all: CampaignsHook }) {
  const campo = 'h-8 rounded-[7px] border border-border bg-card px-2.5 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40';
  return (
    <div className="fila-desliza flex flex-wrap items-center gap-2 border-b border-border px-4 py-2.5 lg:px-6">
      <span className="flex-shrink-0 text-sm text-muted-foreground">Periodo</span>
      {Object.entries(PRESET_PERIODS).map(([k, v]) => (
        <Chip
          key={k}
          activo={all.preset === k && !all.customRange}
          onClick={() => { all.setCustomRange(null); all.setPreset(k as Preset); }}
        >
          {v.label}
        </Chip>
      ))}
      <div className="flex flex-shrink-0 items-center gap-1.5 sm:ml-auto">
        <EntreFechas desde={all.range.fechaDesde} hasta={all.range.fechaHasta}
          onDesde={(d) => all.setCustomRange({ ...all.range, fechaDesde: d })}
          onHasta={(d) => all.setCustomRange({ ...all.range, fechaHasta: d })} />
      </div>
    </div>
  );
}

// ---------- Consolidado ----------
interface ConsolidatedData {
  totals: CampaignTotals;
  breakdown: { meta: CampaignTotals; google: CampaignTotals };
}

interface ProjectLite { nombre?: string; id?: number | string }

export function ConsolidatedView({ data, project }: { data: ConsolidatedData; project: ProjectLite | null | undefined }) {
  const { totals, breakdown } = data;

  const chartData = [
    { plataforma: 'Meta Ads', spend: breakdown.meta.spend, leads: breakdown.meta.crmLeads },
    { plataforma: 'Google Ads', spend: breakdown.google.spend, leads: breakdown.google.crmLeads },
  ];

  if (totals.spend === 0) {
    return (
      <div className="border-b border-border">
        <EmptyState icon={ChartBar} title="Sin inversion publicitaria"
          description={project ? `No hay datos de Meta ni Google para ${project.nombre} en este periodo` : 'Selecciona un proyecto'} />
      </div>
    );
  }

  return (
    <>
      <FranjaCifras etiqueta="Las cifras del periodo">
        <CifraFranja titulo="Inversion total" cifra={fmtMoney(totals.spend)} />
        <CifraFranja titulo="Clicks" cifra={fmtNum(totals.clicks)} />
        <CifraFranja titulo="Prospectos CRM" cifra={fmtNum(totals.crmLeads)} />
        <CifraFranja titulo="CPA real"
          cifra={<span className={totals.cpaReal > CPA_ALERT_THRESHOLD ? 'text-destructive' : undefined}>{fmtCpa(totals.cpaReal)}</span>} />
      </FranjaCifras>

      <SeccionesLadoALado>
        <PlatformBarChart title="Inversion por plataforma" subtitle="Comparativa Meta vs Google en el periodo"
          chartData={chartData} dataKey="spend" name="Inversion" valueFormatter={fmtMoney} />
        <PlatformBarChart title="Prospectos CRM por plataforma" subtitle="Atribucion via UTM matching"
          chartData={chartData} dataKey="leads" name="Prospectos" />
      </SeccionesLadoALado>

      <Seccion titulo="Resumen por plataforma" sinRelleno>
        <div className="border-t border-border/60">
          <PlatformRow icon={FacebookLogo} tono="bg-info-soft text-info" label="Meta Ads" data={breakdown.meta} />
          <PlatformRow icon={GoogleLogo} tono="bg-warning-soft text-warning" label="Google Ads" data={breakdown.google} />
        </div>
      </Seccion>
    </>
  );
}

interface PlatformBarChartProps {
  title: string;
  subtitle: string;
  chartData: Array<Record<string, unknown>>;
  dataKey: string;
  name: string;
  valueFormatter?: (v: number) => string;
}

// Los colores de cada plataforma, del tema (valen en claro y en oscuro).
const COLOR_META = 'hsl(var(--info))';
const COLOR_GOOGLE = 'hsl(var(--warning))';

function PlatformBarChart({ title, subtitle, chartData, dataKey, name, valueFormatter }: PlatformBarChartProps) {
  return (
    <Seccion titulo={title} detalle={subtitle}>
      <ResponsiveContainer width="100%" height={200} minHeight={180}>
        <BarChart data={chartData} margin={{ top: 5, right: 12, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="2 4" stroke="hsl(var(--border))" />
          <XAxis dataKey="plataforma" stroke="hsl(var(--muted-foreground))" fontSize={12} tickLine={false} axisLine={false} />
          <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickLine={false} axisLine={false}
            tickFormatter={v => v >= 1000 ? `${v/1000}k` : v} />
          <Tooltip cursor={{ fill: 'hsl(var(--muted))' }}
            formatter={(v) => valueFormatter ? valueFormatter(Number(v)) : fmtNum(Number(v))}
            contentStyle={{ borderRadius: 7, border: '1px solid hsl(var(--border))', background: 'hsl(var(--card))', fontSize: 12 }} />
          <Bar dataKey={dataKey} name={name} radius={[4, 4, 0, 0]} maxBarSize={64}>
            <Cell fill={COLOR_META} />
            <Cell fill={COLOR_GOOGLE} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Seccion>
  );
}

function PlatformRow({ icon: Icon, tono, label, data }: { icon: Icon; tono: string; label: string; data: CampaignTotals }) {
  return (
    <div className="grid grid-cols-2 items-center gap-3 border-b border-border/60 px-4 py-3 last:border-b-0 md:grid-cols-5 lg:px-6">
      <div className="col-span-2 flex items-center gap-2 md:col-span-1">
        <div className={`flex h-8 w-8 items-center justify-center rounded-[7px] ${tono}`}>
          <Icon size={16} weight="bold" />
        </div>
        <span className="text-sm font-semibold">{label}</span>
      </div>
      <div>
        <div className="text-xs text-muted-foreground">Inversion</div>
        <div className="text-sm font-semibold tabular-nums">{fmtMoney(data.spend)}</div>
      </div>
      <div>
        <div className="text-xs text-muted-foreground">Clicks</div>
        <div className="text-sm tabular-nums">{fmtNum(data.clicks)}</div>
      </div>
      <div>
        <div className="text-xs text-muted-foreground">Prospectos CRM</div>
        <div className="text-sm tabular-nums">{fmtNum(data.crmLeads)}</div>
      </div>
      <div>
        <div className="text-xs text-muted-foreground">CPA real</div>
        <div className={`text-sm font-semibold tabular-nums ${data.cpaReal > CPA_ALERT_THRESHOLD ? 'text-destructive' : ''}`}>{fmtCpa(data.cpaReal)}</div>
      </div>
    </div>
  );
}

// ---------- Tabla campañas reutilizable ----------
type AnyCampaign = MetaCampaign | GoogleCampaign;

interface CampaignTableProps {
  campaigns: AnyCampaign[];
  statusStyles: Record<string, string>;
  statusLabel: Record<string, string>;
  getSubLabel: (c: AnyCampaign) => string;
}

export function CampaignTable({ campaigns, statusStyles, statusLabel, getSubLabel }: CampaignTableProps) {
  // Rediseño #1441: tabla de borde a borde en el PC y filas de borde a borde en el móvil.
  const pastilla = 'inline-flex h-[22px] items-center rounded-[6px] px-2 text-xs font-medium';
  return (
    <>
      <div className="hidden md:block">
        <Tabla>
          <thead>
            <tr>
              <Th>Campaña</Th>
              <Th>Estado</Th>
              <Th numero>Gasto</Th>
              <Th numero>Clicks</Th>
              <Th numero><MetricLabel term="CPC">CPC</MetricLabel></Th>
              <Th numero>Prospectos CRM</Th>
              <Th numero>Conv.</Th>
              <Th numero><MetricLabel term="CPA">CPA real</MetricLabel></Th>
            </tr>
          </thead>
          <tbody>
            {campaigns.map(c => {
              const cpaAlert = c.costPerCrmConversion > CPA_ALERT_THRESHOLD;
              return (
                <Fila key={c.campaignId} className={cpaAlert ? 'bg-destructive-soft/40' : undefined}>
                  <Td className="h-auto py-2">
                    <div className="max-w-[280px] truncate font-medium">{c.campaignName}</div>
                    <div className="text-xs text-muted-foreground">{getSubLabel(c)}</div>
                  </Td>
                  <Td>
                    <span className={`${pastilla} ${statusStyles[c.status] || ''}`}>
                      {statusLabel[c.status] || c.status}
                    </span>
                  </Td>
                  <Td numero>{fmtMoney(c.metrics.spend)}</Td>
                  <Td numero>{fmtNum(c.metrics.clicks)}</Td>
                  <Td numero className="text-muted-foreground">{fmtCpa(c.metrics.cpc)}</Td>
                  <Td numero>{c.crmLeadCount}</Td>
                  <Td numero>{c.crmConversionCount}</Td>
                  <Td numero className={`font-semibold ${cpaAlert ? 'text-destructive' : ''}`}>
                    {cpaAlert && <WarningCircle size={12} weight="fill" className="inline mr-1" />}
                    {fmtCpa(c.costPerCrmConversion)}
                  </Td>
                </Fila>
              );
            })}
          </tbody>
        </Tabla>
      </div>

      <div className="md:hidden">
        {campaigns.map(c => {
          const cpaAlert = c.costPerCrmConversion > CPA_ALERT_THRESHOLD;
          return (
            <div key={c.campaignId} className={`space-y-2 border-b border-border/60 px-4 py-3 ${cpaAlert ? 'bg-destructive-soft/40' : ''}`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{c.campaignName}</div>
                  <div className="text-xs text-muted-foreground">{getSubLabel(c)}</div>
                </div>
                <span className={`${pastilla} flex-shrink-0 ${statusStyles[c.status]}`}>
                  {statusLabel[c.status] || c.status}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-sm">
                <div>
                  <div className="text-xs text-muted-foreground">Gasto</div>
                  <div className="tabular-nums">{fmtMoney(c.metrics.spend)}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Prospectos CRM</div>
                  <div className="tabular-nums">{c.crmLeadCount}</div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">CPA real</div>
                  <div className={`tabular-nums font-semibold ${cpaAlert ? 'text-destructive' : ''}`}>
                    {cpaAlert && <WarningCircle size={11} weight="fill" className="inline mr-0.5" />}
                    {fmtCpa(c.costPerCrmConversion)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span>{fmtNum(c.metrics.clicks)} clicks</span>
                <span>·</span>
                <span>CPC {fmtCpa(c.metrics.cpc)}</span>
                <span>·</span>
                <span>{c.crmConversionCount} conv.</span>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="px-4 py-8 text-center text-sm lg:px-6">
      <WarningCircle size={28} className="text-destructive mx-auto mb-2" weight="regular" />
      <p className="text-destructive font-semibold mb-1">No se pudieron cargar las campanas</p>
      <p className="text-xs text-muted-foreground">{message}</p>
    </div>
  );
}

// ---------- KeywordsTable (Google) ----------
export function KeywordsTable({ keywords }: { keywords?: GoogleKeyword[] | null }) {
  if (!keywords?.length) return null;
  const pastilla = 'inline-flex h-[22px] items-center rounded-[6px] px-2 text-xs font-medium';
  const calidad = (q: number) => (q >= 8 ? 'bg-success-soft text-success-soft-foreground'
    : q >= 5 ? 'bg-warning-soft text-warning-soft-foreground' : 'bg-destructive-soft text-destructive-soft-foreground');
  // Rediseño #1441: sección de borde a borde; tabla en el PC y filas en el móvil.
  return (
    <Seccion titulo="Top keywords" sinRelleno accion={<span className="text-xs text-muted-foreground">{keywords.length} keywords</span>}>
      <div className="hidden md:block">
        <Tabla>
          <thead>
            <tr>
              <Th>Keyword</Th>
              <Th>Match</Th>
              <Th numero>Impressions</Th>
              <Th numero>Clicks</Th>
              <Th numero><MetricLabel term="CPC">CPC</MetricLabel></Th>
              <Th numero>Quality</Th>
            </tr>
          </thead>
          <tbody>
            {keywords.slice(0, 20).map((k, i) => (
              <Fila key={i}>
                <Td className="max-w-[260px] truncate font-medium">{k.keyword}</Td>
                <Td><span className={`${pastilla} bg-muted`}>{k.matchType}</span></Td>
                <Td numero>{fmtNum(k.impressions)}</Td>
                <Td numero>{fmtNum(k.clicks)}</Td>
                <Td numero>{fmtCpa(k.cpc)}</Td>
                <Td numero><span className={`${pastilla} ${calidad(k.qualityScore)}`}>{k.qualityScore}/10</span></Td>
              </Fila>
            ))}
          </tbody>
        </Tabla>
      </div>
      <div className="md:hidden">
        {keywords.slice(0, 20).map((k, i) => (
          <div key={i} className="space-y-1.5 border-b border-border/60 px-4 py-3 last:border-b-0">
            <div className="flex items-start justify-between gap-2">
              <div className="truncate text-sm font-medium">{k.keyword}</div>
              <span className={`${pastilla} flex-shrink-0 ${calidad(k.qualityScore)}`}>QS {k.qualityScore}/10</span>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span>{k.matchType}</span>
              <span>·</span>
              <span>{fmtNum(k.clicks)} clicks</span>
              <span>·</span>
              <span>CPC {fmtCpa(k.cpc)}</span>
            </div>
          </div>
        ))}
      </div>
    </Seccion>
  );
}
