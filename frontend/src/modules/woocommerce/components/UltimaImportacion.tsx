// La última importación de WooCommerce, en vivo (#1389, igual en MultiCRM e
// ISEIE). Mientras corre, la pantalla la pregunta cada 2 s; al terminar se
// queda con su resultado. Colores del tema: valen para claro y oscuro.

export interface ImportacionEnCurso {
  id: number;
  status: 'running' | 'success' | 'error' | string;
  started_at: string;
  finished_at?: string | null;
  elapsed_seconds?: number | null;
  total_fetched?: number | null;
  total_created?: number | null;
  total_updated?: number | null;
  total_skipped?: number | null;
  error_message?: string | null;
}

/** Las palabras de cada estado, también para el historial. */
export const ESTADO_DE_IMPORTACION: Record<string, string> = {
  running: 'En curso',
  success: 'Correcta',
  error: 'Con error',
};

const TONO: Record<string, string> = {
  running: 'bg-info-soft text-info-soft-foreground border-info/30',
  success: 'bg-success-soft text-success-soft-foreground border-success/30',
  error: 'bg-destructive-soft text-destructive-soft-foreground border-destructive/30',
};

export default function UltimaImportacion({ run }: { run: ImportacionEnCurso }) {
  const enCurso = run.status === 'running';
  return (
    <div role="status" aria-label="Última importación" className={`rounded-lg border p-3 text-xs ${TONO[run.status] || 'bg-muted border-border'}`}>
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          {enCurso && <span className="inline-block w-2 h-2 rounded-full bg-current animate-pulse" aria-hidden="true" />}
          <strong>{ESTADO_DE_IMPORTACION[run.status] || run.status}</strong>
          <span className="opacity-80">· Empezó a las {new Date(run.started_at).toLocaleTimeString('es-ES')}</span>
          <span className="opacity-80">· {run.elapsed_seconds ?? 0} s</span>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <span>Traídos: <strong>{run.total_fetched || 0}</strong></span>
          <span>Creados: <strong>{run.total_created || 0}</strong></span>
          <span>Actualizados: <strong>{run.total_updated || 0}</strong></span>
          <span>Saltados: <strong>{run.total_skipped || 0}</strong></span>
        </div>
      </div>
      {run.error_message && <p className="mt-2 font-mono break-words">{run.error_message}</p>}
      {enCurso && (
        <p className="mt-1 opacity-80">
          Se actualiza cada 2 s. Puedes cerrar la página o seguir navegando: la importación sigue en segundo plano.
        </p>
      )}
    </div>
  );
}
