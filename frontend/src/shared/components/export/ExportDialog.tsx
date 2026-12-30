import { useEffect, useMemo, useState } from 'react';
import { FileXls, FileCsv, FileCode, ArrowUp, ArrowDown, FloppyDisk, Trash, DownloadSimple } from '@phosphor-icons/react';
import Dialogo from '@/shared/components/ui/Dialogo';
import { tonoElegido } from '@/shared/components/ui/Segmentado';
import { toast } from '@/shared/hooks/useToast';
import {
  listTemplates,
  saveTemplate,
  deleteTemplate,
  runExport,
  type ExportColumn,
  type ExportColumnConfig,
  type ExportFormat,
  type ExportTemplate,
} from '@/shared/lib/export';
import { buttonVariants } from '@/shared/components/ui/button';

interface Props<T> {
  open: boolean;
  onClose: () => void;
  context: string;
  filename: string;
  title?: string;
  columns: ExportColumn<T>[];
  rows: T[];
  /** Bloque opcional de "alcance" (p.ej. selector de proyectos + con/sin filtros)
   *  que se muestra arriba del todo. Lo controla el padre. */
  scope?: React.ReactNode;
  defaultFormat?: ExportFormat;
}

function defaultConfig<T>(columns: ExportColumn<T>[]): ExportColumnConfig[] {
  return columns.map((c) => ({ key: c.key, label: c.label, included: true }));
}

const FORMAT_META: Record<ExportFormat, { label: string; icon: typeof FileXls; ext: string }> = {
  xlsx: { label: 'Excel (XLSX)', icon: FileXls, ext: '.xlsx' },
  csv: { label: 'CSV', icon: FileCsv, ext: '.csv' },
  json: { label: 'JSON', icon: FileCode, ext: '.json' },
};

export default function ExportDialog<T>({
  open, onClose, context, filename, title,
  columns, rows, defaultFormat = 'xlsx', scope,
}: Props<T>) {
  const [format, setFormat] = useState<ExportFormat>(defaultFormat);
  const [config, setConfig] = useState<ExportColumnConfig[]>(() => defaultConfig(columns));
  const [templates, setTemplates] = useState<ExportTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [showSaveTpl, setShowSaveTpl] = useState(false);
  const [tplName, setTplName] = useState('');

  // Refrescar plantillas al abrir y resetear estado.
  useEffect(() => {
    if (!open) return;
    setFormat(defaultFormat);
    setConfig(defaultConfig(columns));
    setTemplates(listTemplates(context));
    setShowSaveTpl(false);
    setTplName('');
  }, [open, context, defaultFormat, columns]);

  // Bloquear el scroll del fondo mientras el diálogo está abierto (evita que la
  // rueda del ratón mueva la tabla de detrás cuando llegas al final de la lista).
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  // Cerrar con Esc
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') onClose(); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const includedCount = useMemo(() => config.filter((c) => c.included).length, [config]);

  function toggle(idx: number) {
    setConfig((prev) => prev.map((c, i) => i === idx ? { ...c, included: !c.included } : c));
  }
  function rename(idx: number, label: string) {
    setConfig((prev) => prev.map((c, i) => i === idx ? { ...c, label } : c));
  }
  function move(idx: number, dir: -1 | 1) {
    setConfig((prev) => {
      const next = [...prev];
      const j = idx + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[idx], next[j]] = [next[j], next[idx]];
      return next;
    });
  }
  function selectAll(included: boolean) {
    setConfig((prev) => prev.map((c) => ({ ...c, included })));
  }

  function applyTemplate(tpl: ExportTemplate) {
    const byKey = new Map(tpl.columns.map((c) => [c.key, c]));
    // Mantener solo claves que aún existen en `columns`; añadir las nuevas al final.
    const known = new Set(columns.map((c) => c.key));
    const fromTpl = tpl.columns.filter((c) => known.has(c.key));
    const seen = new Set(fromTpl.map((c) => c.key));
    const extras = columns
      .filter((c) => !seen.has(c.key))
      .map<ExportColumnConfig>((c) => ({ key: c.key, label: c.label, included: false }));
    setConfig([...fromTpl.map((c) => ({ ...c, label: byKey.get(c.key)?.label || c.label })), ...extras]);
    setFormat(tpl.format);
    toast({ title: 'Plantilla aplicada', description: tpl.name });
  }

  function handleSaveTemplate() {
    const name = tplName.trim();
    if (!name) {
      toast({ title: 'Pon un nombre a la plantilla', variant: 'destructive' });
      return;
    }
    const tpl = saveTemplate({ name, context, format, columns: config });
    setTemplates(listTemplates(context));
    setShowSaveTpl(false);
    setTplName('');
    toast({ title: 'Plantilla guardada', description: tpl.name });
  }

  function handleDeleteTemplate(id: string) {
    deleteTemplate(id);
    setTemplates(listTemplates(context));
  }

  async function handleExport() {
    if (includedCount === 0) {
      toast({ title: 'Selecciona al menos una columna', variant: 'destructive' });
      return;
    }
    if (rows.length === 0) {
      toast({ title: 'Sin datos para exportar', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      await runExport({
        context,
        filename,
        format,
        columns,
        config,
        rows,
      });
      toast({ title: `${rows.length} filas exportadas`, description: `${filename}${FORMAT_META[format].ext}` });
      onClose();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error desconocido';
      toast({ title: 'Error al exportar', description: msg, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  return (
    <Dialogo
      open={open}
      onClose={onClose}
      bloqueado={loading}
      ancho="2xl"
      titulo={title || 'Exportar'}
      ayuda={<><strong className="text-foreground">{rows.length.toLocaleString('es-ES')}</strong> filas · {includedCount}/{columns.length} columnas · listo para Excel</>}
      accion={{
        texto: <><DownloadSimple size={16} />{loading ? 'Exportando…' : `Exportar ${FORMAT_META[format].label}`}</>,
        onClick: handleExport,
        disabled: loading || includedCount === 0 || rows.length === 0,
      }}
    >
      {/* Alcance (proyectos / con-sin filtros) — lo aporta el padre */}
      {scope}

      {/* Formato */}
      <section>
        <p className="text-xs font-medium text-muted-foreground mb-2">Formato</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {(Object.keys(FORMAT_META) as ExportFormat[]).map((f) => {
            const meta = FORMAT_META[f];
            const Icon = meta.icon;
            const active = format === f;
            return (
              <button
                key={f}
                type="button"
                onClick={() => setFormat(f)}
                aria-pressed={active}
                className={`h-12 rounded-md border border-border px-3 flex items-center gap-2 text-sm transition-colors ${tonoElegido(active)}`}
              >
                <Icon size={16} />
                {meta.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Plantillas */}
      {templates.length > 0 && (
        <section>
          <p className="text-xs font-medium text-muted-foreground mb-2">Plantillas guardadas</p>
          <div className="flex flex-wrap gap-1.5">
            {templates.map((tpl) => (
              <div key={tpl.id} className="inline-flex items-center gap-1 rounded-md border border-border bg-muted/40 pr-1">
                <button
                  type="button"
                  onClick={() => applyTemplate(tpl)}
                  className="px-2.5 py-1 text-xs font-medium hover:underline"
                >
                  {tpl.name}
                </button>
                <button
                  type="button"
                  aria-label={`Eliminar plantilla ${tpl.name}`}
                  onClick={() => handleDeleteTemplate(tpl.id)}
                  className="p-1 rounded text-muted-foreground hover:text-destructive"
                >
                  <Trash size={11} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Columnas */}
      <section>
        <div className="flex items-center justify-between mb-2">
          <div><p className="text-xs font-medium text-foreground">Columnas del archivo</p><p className="text-xs text-muted-foreground">Marca las que quieres · arrastra con ↑↓ para ordenar</p></div>
          <div className="flex gap-1.5 text-xs">
            <button type="button" onClick={() => selectAll(true)} className="text-primary hover:underline">Todas</button>
            <span className="text-muted-foreground/60">·</span>
            <button type="button" onClick={() => selectAll(false)} className="text-muted-foreground hover:underline">Ninguna</button>
          </div>
        </div>
        <div className="border border-border rounded-md divide-y divide-border max-h-72 overflow-y-auto overscroll-contain">
          {config.map((c, idx) => (
            <div key={c.key} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-muted/30">
              <input
                type="checkbox"
                checked={c.included}
                onChange={() => toggle(idx)}
                aria-label={`Incluir columna ${c.label}`}
                className="rounded border-border"
              />
              <input
                type="text"
                value={c.label}
                onChange={(e) => rename(idx, e.target.value)}
                disabled={!c.included}
                aria-label={`Etiqueta de columna ${c.key}`}
                className="flex-1 h-8 px-2 rounded border border-transparent bg-transparent text-sm focus:border-border focus:bg-card outline-none disabled:opacity-50"
              />
              <span className="font-mono text-[11px] text-muted-foreground w-32 truncate hidden sm:inline" title={c.key}>{c.key}</span>
              <div className="flex flex-col gap-0.5">
                <button type="button" onClick={() => move(idx, -1)} disabled={idx === 0} aria-label="Subir" className="p-0.5 rounded hover:bg-muted disabled:opacity-20">
                  <ArrowUp size={11} />
                </button>
                <button type="button" onClick={() => move(idx, 1)} disabled={idx === config.length - 1} aria-label="Bajar" className="p-0.5 rounded hover:bg-muted disabled:opacity-20">
                  <ArrowDown size={11} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Guardar plantilla */}
      <section>
        {!showSaveTpl ? (
          <button
            type="button"
            onClick={() => setShowSaveTpl(true)}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
          >
            <FloppyDisk size={12} /> Guardar configuración como plantilla
          </button>
        ) : (
          <div className="flex items-center gap-2 p-3 bg-muted/30 rounded-md border border-border">
            <input
              autoFocus
              type="text"
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') handleSaveTemplate(); }}
              placeholder="Nombre de la plantilla"
              className="flex-1 h-8 px-3 rounded-md border border-border bg-card text-sm outline-none focus:border-primary"
            />
            <button
              type="button"
              onClick={handleSaveTemplate}
              className={buttonVariants({ variant: 'outline' })}
            >
              Guardar
            </button>
            <button
              type="button"
              onClick={() => { setShowSaveTpl(false); setTplName(''); }}
              className={buttonVariants({ variant: 'ghost' })}
            >
              Cancelar
            </button>
          </div>
        )}
      </section>
    </Dialogo>
  );
}
