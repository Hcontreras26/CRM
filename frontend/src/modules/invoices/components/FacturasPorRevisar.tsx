import { Button } from '@/shared/components/ui/button';
import { formatDateNumeric } from '@/shared/lib/format';
import type { Invoice } from '../api/invoices.api';

export type FacturaPendienteAnular = Pick<Invoice, 'id' | 'codigo' | 'total' | 'fecha_emision' | 'cliente_nombre'> & { abonado: number | string };

const fmt = (n: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(Number(n || 0));
const fmtDate = (s: string | null) => s ? formatDateNumeric(s) : '—';

/**
 * «Facturas por revisar» (CRM#1434): facturas con un abono por el total
 * pero sin marcar anuladas — el hueco histórico de antes de que existiera
 * el auto-marcado al rectificar. No incluye proformas (lo filtra el
 * backend). El motivo de la marca es fijo, así que no hay diálogo: un solo
 * clic llama a `onMarcar` y quien la use hace la llamada real y el refresco.
 */
export default function FacturasPorRevisar({ items, onMarcar }: {
  items: FacturaPendienteAnular[];
  onMarcar: (id: number, codigo: string | null) => void;
}) {
  if (items.length === 0) return null;
  return (
    <section className="border-b border-border bg-warning-soft/40" aria-label="Facturas por revisar">
      <div className="px-4 py-2.5 text-sm text-warning-soft-foreground lg:px-6">
        <h3 className="font-semibold">Facturas por revisar · <span className="tabular-nums">{items.length}</span></h3>
        <p className="mt-0.5 text-xs">
          Su abono ya cubre el total, pero {items.length === 1 ? 'quedó' : 'quedaron'} sin marcar «Anulada». Revísala{items.length === 1 ? '' : 's'} y, si procede, márcala{items.length === 1 ? '' : 's'} a mano.
        </p>
      </div>
      <ul className="border-t border-border/60 bg-card">
        {items.map((f) => (
          <li key={f.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border/60 px-4 py-2.5 text-sm last:border-b-0 lg:px-6">
            <div className="min-w-0 flex-1 basis-56">
              <p className="truncate" title={f.cliente_nombre || undefined}>
                <span className="font-medium">{f.codigo || `#${f.id}`}</span> · <span>{f.cliente_nombre}</span>
              </p>
              <p className="text-xs tabular-nums text-muted-foreground">
                {fmtDate(f.fecha_emision)} · Total <span className="font-medium text-foreground">{fmt(Number(f.total))}</span> · Abonado {fmt(Number(f.abonado))}
              </p>
            </div>
            <Button type="button" variant="outline" onClick={() => onMarcar(f.id, f.codigo)}
              title="Marcar esta factura como Anulada: ya tiene un abono por el total">
              Marcar como Anulada
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
