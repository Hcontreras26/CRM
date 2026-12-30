import { useState } from 'react';
import { UsersThree, CaretRight } from '@phosphor-icons/react';
import client from '@/shared/api/client';
import { formatDateNumeric } from '@/shared/lib/format';
import { toast } from '@/shared/hooks/useToast';
import DialogoRepartoVenta, { eur, type Reparto } from './DialogoRepartoVenta';
import Portal from '@/shared/components/ui/portal';
import Dialogo from '@/shared/components/ui/Dialogo';
import { OpcionMenu } from '@/shared/components/ui/MenuAcciones';

/**
 * «Compartir» desde la ficha del prospecto.
 *
 * Diego: «debe de salir un botón para compartir porque no es nada intuitivo».
 * Repartir una venta ya se podía, pero solo entrando a la ficha de la venta, y
 * nadie llegaba ahí. Aquí está al lado de «Reasignar», que es su pareja
 * natural: reasignar es pasársela a otra, compartir es atenderla entre dos.
 *
 * No duplica nada: abre el MISMO diálogo de reparto. Lo único que hace de más
 * es encontrar la venta del prospecto — y preguntar cuál si tiene varias.
 */

interface VentaDelLead {
  id: number;
  fecha_conversion: string;
  producto_contratado: string | null;
  importe_total: string | number;
}

export default function CompartirVentaBoton({ leadId, comoOpcion = false }: { leadId: number; comoOpcion?: boolean }) {
  const [cargando, setCargando] = useState(false);
  const [aElegir, setAElegir] = useState<VentaDelLead[] | null>(null);
  const [reparto, setReparto] = useState<Reparto | null>(null);

  async function abrirReparto(conversionId: number) {
    try {
      const r = await client.get<Reparto>(`/conversions/${conversionId}/reparto`);
      if (r.success) { setAElegir(null); setReparto(r.data); }
    } catch (err) {
      toast({
        title: 'No se pudo abrir el reparto',
        description: (err as { message?: string })?.message || '',
        variant: 'destructive',
      });
    }
  }

  async function alPulsar() {
    setCargando(true);
    try {
      const r = await client.get<VentaDelLead[]>(`/conversions/by-lead/${leadId}`);
      const ventas = r.success ? (r.data || []) : [];
      if (ventas.length === 0) {
        // Sin venta no hay nada que repartir: se dice, no se abre un diálogo vacío.
        toast({
          title: 'Todavía no hay venta',
          description: 'Este prospecto no tiene ninguna venta registrada, así que no hay nada que repartir.',
        });
      } else if (ventas.length === 1) {
        await abrirReparto(ventas[0].id);
      } else {
        setAElegir(ventas);
      }
    } catch (err) {
      toast({
        title: 'No se pudieron cargar sus ventas',
        description: (err as { message?: string })?.message || '',
        variant: 'destructive',
      });
    } finally { setCargando(false); }
  }

  return (
    <>
      {comoOpcion ? (
        // Dentro del menú «⋮» de la ficha. Sus diálogos van en un portal: el menú se
        // cierra al elegir y no se los puede llevar con él.
        <OpcionMenu icono={<UsersThree size={16} aria-hidden="true" />} onClick={alPulsar} disabled={cargando}
          title="Atendida entre dos: repartir la venta">
          {cargando ? 'Abriendo…' : 'Compartir la venta'}
        </OpcionMenu>
      ) : (
        <button
          onClick={alPulsar}
          disabled={cargando}
          aria-label="Compartir la venta con otra gestora"
          title="Atendida entre dos: repartir la venta"
          className="h-9 px-3 rounded-lg border border-border bg-secondary text-sm font-medium hover:bg-muted transition-colors flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:ring-offset-2 disabled:opacity-50"
        >
          <UsersThree size={14} weight="bold" className="text-primary" />
          <span className="hidden sm:inline">{cargando ? 'Abriendo…' : 'Compartir'}</span>
        </button>
      )}

      <Portal>
      {aElegir && (
        <Dialogo open onClose={() => setAElegir(null)} capa="z-[70]" titulo="¿Cuál de sus ventas?"
          ayuda={`Este prospecto tiene ${aElegir.length} ventas. El reparto es de una sola.`}>
          <ul className="divide-y divide-border">
            {aElegir.map((v) => (
              <li key={v.id}>
                <button
                  type="button"
                  onClick={() => abrirReparto(v.id)}
                  className="flex w-full items-center gap-3 p-3 text-left hover:bg-muted"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{v.producto_contratado || 'Sin producto'}</p>
                    <p className="text-xs text-muted-foreground">
                      {v.fecha_conversion ? formatDateNumeric(v.fecha_conversion) : '--'}
                      {' · '}{eur(Number(v.importe_total))}
                    </p>
                  </div>
                  <CaretRight size={14} weight="bold" className="flex-shrink-0 text-muted-foreground" />
                </button>
              </li>
            ))}
          </ul>
        </Dialogo>
      )}

      {reparto && (
        <DialogoRepartoVenta
          data={reparto}
          onCerrar={() => setReparto(null)}
          onGuardado={() => setReparto(null)}
        />
      )}
      </Portal>
    </>
  );
}
