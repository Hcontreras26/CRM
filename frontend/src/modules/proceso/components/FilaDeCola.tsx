/*
  Una persona de la cola, en dos líneas (#1441).

  La fila llevaba nueve datos —paso, seguimiento, fecha, estado, canales, curso,
  gestora, contactos y la nota— y no se leía ninguno. Aquí va lo que hace falta
  para elegir a quién llamar: quién es, qué toca, desde cuándo y de quién es. Lo
  demás está en la ventana que abre la fila (PanelDeCola).
*/
export default function FilaDeCola({ nombre, detalle, cuando, urgente = false, dia, quien, onAbrir }: {
  nombre: string | null;
  /** Qué toca: el paso y la formación. */
  detalle?: string | null;
  cuando?: string;
  urgente?: boolean;
  /** El día exacto, al pasar el ratón por «Hace 3 días». */
  dia?: string;
  /** La gestora y, si la lista mezcla campus, el suyo. */
  quien?: string | null;
  onAbrir: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onAbrir}
      className="flex w-full items-start gap-4 px-4 py-2.5 text-left transition-colors hover:bg-muted/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:px-6"
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{nombre || 'Sin nombre'}</span>
        {detalle && <span className="mt-0.5 block truncate text-xs text-muted-foreground" title={detalle}>{detalle}</span>}
      </span>
      <span className="max-w-[45%] shrink-0 text-right">
        {cuando && (
          <span title={dia || undefined} className={`block text-xs font-medium leading-5 tabular-nums ${urgente ? 'text-destructive' : 'text-muted-foreground'}`}>
            {cuando}
          </span>
        )}
        {quien && <span className="mt-0.5 block truncate text-xs text-muted-foreground" title={quien}>{quien}</span>}
      </span>
    </button>
  );
}
