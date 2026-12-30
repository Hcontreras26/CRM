// Tarjeta "Prospectos + Ventas (descargable)" en Análisis › Reportes.
// Combina en un solo archivo todos los prospectos del período INCLUYENDO los
// que ya son venta (convertidos). Es el destino del atajo que hay en Prospectos.
import { useState } from 'react';
import { DownloadSimple, FileXls, FileCsv, UsersThree } from '@phosphor-icons/react';
import { toast } from '@/shared/hooks/useToast';
import { downloadLeadsReport } from '../lib/leadsReport';
import type { ExportFormat } from '@/shared/lib/export';
import { Button } from '@/shared/components/ui/button';

interface Props {
  projectId?: number;
  projectName?: string;
  range: { from: string; to: string };
}

export default function LeadsVentasDownload({ projectId, projectName, range }: Props) {
  const [includeConverted, setIncludeConverted] = useState(true);
  const [byPeriod, setByPeriod] = useState(true);
  const [busy, setBusy] = useState<ExportFormat | null>(null);

  async function handle(format: ExportFormat) {
    setBusy(format);
    try {
      const n = await downloadLeadsReport(
        {
          projectId,
          dateFrom: byPeriod ? range.from : undefined,
          dateTo: byPeriod ? range.to : undefined,
          includeConverted,
        },
        {
          format,
          filename: `prospectos-ventas-${projectName || 'crm'}-${byPeriod ? `${range.from}_${range.to}` : 'todo'}`,
        },
      );
      toast({ title: 'Descarga lista', description: `${n} registro${n === 1 ? '' : 's'} exportado${n === 1 ? '' : 's'}.` });
    } catch (err) {
      toast({ title: 'No se pudo generar el archivo', description: (err as { message?: string })?.message, variant: 'destructive' });
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="rounded-lg border border-border bg-card p-4 sm:p-4">
      <div className="flex items-start gap-3">
        <UsersThree size={20} className="mt-0.5 flex-shrink-0 text-muted-foreground" aria-hidden="true" />
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-semibold text-foreground">Prospectos + Ventas (descargable)</h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Un solo archivo con todos los prospectos {byPeriod ? 'del período' : '(histórico completo)'}
            {includeConverted ? ', incluyendo los que ya son venta' : ''}. Para análisis, sin sobrecargar Prospectos.
          </p>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mt-3">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
              <input type="checkbox" checked={includeConverted} onChange={(e) => setIncludeConverted(e.target.checked)}
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary/40" />
              Incluir ventas (convertidos)
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer select-none">
              <input type="checkbox" checked={byPeriod} onChange={(e) => setByPeriod(e.target.checked)}
                className="h-4 w-4 rounded border-border text-primary focus:ring-primary/40" />
              Limitar al período seleccionado
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 mt-3">
            <Button type="button" disabled={busy !== null} onClick={() => handle('xlsx')}>
              <FileXls size={14} weight="bold" /> {busy === 'xlsx' ? 'Generando…' : 'Descargar Excel'}
            </Button>
            <Button type="button" disabled={busy !== null} onClick={() => handle('csv')}
              variant="outline">
              <FileCsv size={14} weight="bold" /> {busy === 'csv' ? 'Generando…' : 'CSV'}
            </Button>
            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <DownloadSimple size={12} /> {projectName || 'Todos los proyectos'}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
