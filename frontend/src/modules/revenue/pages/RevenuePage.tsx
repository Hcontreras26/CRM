import Persona from '@/shared/components/ui/Persona';
import { useState, useEffect, useMemo } from 'react';
import { useProjectContext } from '@/contexts/ProjectContext';
import client from '@/shared/api/client';
import { toast } from '@/shared/hooks/useToast';
import PageHeader from '@/shared/components/ui/PageHeader';
import SkeletonTable from '@/shared/components/ui/SkeletonTable';
import { Pantalla, Seccion } from '@/shared/components/ui/Seccion';
import { FranjaCifras, CifraFranja } from '@/shared/components/ui/FranjaCifras';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { formatDate } from '@/shared/lib/format';
import { soloFecha } from '@/shared/lib/fechas';
import { ponerAmbito } from '@/shared/lib/ambitoInforme';
// El recorrido guiado de la pantalla (#941): señala, paso a paso, cada parte.
import VerRecorrido from '@/shared/components/ui/VerRecorrido';

type TipoPago = 'pago_completo' | 'abono_parcial' | string;

interface Conversion {
  id: number;
  lead_nombre?: string | null;
  lead?: string | null;
  producto_contratado?: string | null;
  importe_total: number | string;
  tipo_pago?: TipoPago | null;
  fecha_conversion: string;
}

interface MonthlyPoint {
  mes: string;
  ingresos: number;
}

const TIPO_STYLES: Record<string, string> = {
  pago_completo: 'bg-success-soft text-success-soft-foreground',
  abono_parcial: 'bg-warning-soft text-warning-soft-foreground',
};

// Con el punto de los miles siempre (es-ES no lo pone a cuatro cifras) y los
// céntimos, con sus dos cifras, solo cuando los hay: «8.900», «1.112,50».
function fmt(n: number | string | null | undefined): string {
  const v = Number(n || 0);
  const decimales = Math.round(v * 100) % 100 === 0 ? 0 : 2;
  return new Intl.NumberFormat('es-ES', {
    useGrouping: 'always', minimumFractionDigits: decimales, maximumFractionDigits: decimales,
  } as unknown as Intl.NumberFormatOptions).format(v);
}

// Las fechas de venta llegan como DATE («2026-10-12»): `new Date()` las lee
// en UTC y en Latinoamérica salían un día antes (#693). `formatDate` lee el día
// tal cual y, si trae hora, la respeta.
function fmtDate(d: string | null | undefined): string {
  if (!d) return '—';
  return formatDate(d);
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ value: number }>;
  label?: string;
}

function CustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload?.length) return null;
  return (
        <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground shadow-lg">
      {label}: <span className="text-success">{fmt(payload[0].value)} €</span>
     </div>
  );
}

export default function RevenuePage() {
  const { activeProject, activeIssuerId } = useProjectContext();
  const [conversions, setConversions] = useState<Conversion[]>([]);
  const [loading, setLoading] = useState(true);
  // El servidor no ha respondido: el aviso se va solo y la pantalla decía «no hay» (QA de la #1413).
  const [fallo, setFallo] = useState(false);
  const [intento, setIntento] = useState(0);

  useEffect(() => {
    if (!activeProject?.id && !activeIssuerId) return;
    setLoading(true);
    setFallo(false);
    // Con una EMPRESA puesta van sus campus; `/conversions` ya sabia recibirlos.
    const p = ponerAmbito(new URLSearchParams({ limit: '100' }), { activeIssuerId, activeProject });
    client.get(`/conversions?${p.toString()}`)
      .then(res => { if (res.success) setConversions((res.data as Conversion[]) || []); })
      .catch(() => { setFallo(true); setConversions([]); toast({ title: 'Error al cargar conversiones', variant: 'destructive' }); })
      .finally(() => setLoading(false));
  }, [activeProject?.id, activeIssuerId, intento]);

  const stats = useMemo(() => {
    const now = new Date();
    const mesActual = now.getMonth();
    const anioActual = now.getFullYear();
    const estesMes = conversions.filter(c => {
      // Una venta del día 1 contaba en el mes anterior en Latinoamérica (#693).
      const d = soloFecha(c.fecha_conversion);
      if (!d) return false;
      return d.getMonth() === mesActual && d.getFullYear() === anioActual;
    });
    const ingresosMes = estesMes.reduce((s, c) => s + Number(c.importe_total || 0), 0);
    const convertidoMes = estesMes.length;
    const ticketMedio = convertidoMes > 0 ? ingresosMes / convertidoMes : 0;
    return { ingresosMes, convertidoMes, ticketMedio };
  }, [conversions]);

  const monthly = useMemo<MonthlyPoint[]>(() => {
    const map: Record<string, MonthlyPoint> = {};
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleDateString('es-ES', { month: 'short', year: '2-digit' });
      map[key] = { mes: key, ingresos: 0 };
    }
    conversions.forEach(c => {
      const d = soloFecha(c.fecha_conversion);
      if (!d) return;
      const key = d.toLocaleDateString('es-ES', { month: 'short', year: '2-digit' });
      if (map[key]) map[key].ingresos += Number(c.importe_total || 0);
    });
    return Object.values(map);
  }, [conversions]);

  const recent = conversions.slice(0, 20);

  return (
    /* Margen de scroll en lo que señala el recorrido (#941): la barra fija de
       arriba no tapa el principio al subir hasta ello. */
    // La forma nueva (pasada 2): cifras en la franja, la gráfica y la lista en secciones de borde a borde.
    <Pantalla className="max-sm:[&_[data-recorrido]]:scroll-mt-64">
      <PageHeader
        // «Conversiones», como su pestaña (#1390): decía «Ingresos», que es otra
        // pantalla de Finanzas.
        title="Conversiones"
        subtitle={`Las ventas cerradas, sus pagos y la evolución${activeProject?.nombre ? ' — ' + activeProject.nombre : ''}`}
        actions={<VerRecorrido id="conversiones" listo={!loading} />}
      />

      <FranjaCifras etiqueta="Las cifras del mes" recorrido="conversiones-tarjetas">
        <CifraFranja titulo="Ingresos del mes" cifra={<>{fmt(stats.ingresosMes)} &euro;</>} detalle="Este mes" />
        <CifraFranja titulo="Conversiones del mes" cifra={stats.convertidoMes} />
        <CifraFranja titulo="Ticket medio" cifra={<>{fmt(stats.ticketMedio)} &euro;</>} />
      </FranjaCifras>

      <Seccion titulo="Evolución de ingresos" detalle="Últimos 6 meses" data-recorrido="conversiones-evolucion">
        <ResponsiveContainer width="100%" height={240}>
          <AreaChart data={monthly}>
            <defs>
              <linearGradient id="colorIngresos" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#059669" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#059669" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#f4f4f5" vertical={false} />
            <XAxis dataKey="mes" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#a1a1aa', fontWeight: 600 }} />
            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#a1a1aa' }} tickFormatter={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v} />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="ingresos" stroke="#059669" strokeWidth={2.5} fill="url(#colorIngresos)" />
          </AreaChart>
        </ResponsiveContainer>
      </Seccion>

      <Seccion titulo="Conversiones recientes" detalle="Últimos pagos registrados" sinRelleno data-recorrido="conversiones-lista">
        <div className="overflow-x-auto">
        {loading ? (
          <SkeletonTable rows={4} columns={5} className="border-0 rounded-none" />
        ) : fallo ? (
          <div className="px-5 py-12 text-center">
            <p className="font-semibold text-sm">No se han podido cargar las conversiones</p>
            <p className="text-xs text-muted-foreground mt-1">No es que no haya: el servidor no ha respondido. Vuelve a intentarlo.</p>
            <button type="button" onClick={() => setIntento((n) => n + 1)} className="mt-3 inline-flex items-center h-8 px-4 rounded-md border border-border bg-card text-sm font-semibold hover:bg-muted">Reintentar</button>
          </div>
        ) : recent.length === 0 ? (
          <div className="px-5 py-12 text-center text-muted-foreground">Aún no hay conversiones en este proyecto.</div>
        ) : (
          <>
            <div className="hidden md:block">
              <table className="w-full text-sm">
                <thead className="border-y">
                  <tr>
                    <th className="px-4 py-2.5 first:pl-4 lg:first:pl-6 text-left text-xs text-muted-foreground">Prospecto</th>
                    <th className="px-4 py-2.5 first:pl-4 lg:first:pl-6 text-left text-xs text-muted-foreground">Producto</th>
                    <th className="px-4 py-2.5 first:pl-4 lg:first:pl-6 text-left text-xs text-muted-foreground">Importe</th>
                    <th className="px-4 py-2.5 first:pl-4 lg:first:pl-6 text-left text-xs text-muted-foreground">Tipo</th>
                    <th className="px-4 py-2.5 first:pl-4 lg:first:pl-6 text-left text-xs text-muted-foreground">Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {recent.map((c) => (
                    <tr key={c.id} className="border-b last:border-0 hover:bg-muted/50 transition-colors">
                      <td className="px-4 py-3 first:pl-4 lg:first:pl-6"><Persona anchoClassName="max-w-52 2xl:max-w-80" nombre={c.lead_nombre || c.lead} /></td>
                      <td className="px-4 py-3 first:pl-4 lg:first:pl-6 text-muted-foreground">{c.producto_contratado || '—'}</td>
                      <td className="px-4 py-3 first:pl-4 lg:first:pl-6 font-semibold">{fmt(c.importe_total)} &euro;</td>
                      <td className="px-4 py-3 first:pl-4 lg:first:pl-6">
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${TIPO_STYLES[c.tipo_pago] || 'bg-muted text-muted-foreground'}`}>
                          {c.tipo_pago === 'pago_completo' ? 'Completo' : c.tipo_pago === 'abono_parcial' ? 'Parcial' : c.tipo_pago || '—'}
                        </span>
                      </td>
                      <td className="px-4 py-3 first:pl-4 lg:first:pl-6 text-muted-foreground">{fmtDate(c.fecha_conversion)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="md:hidden divide-y">
              {recent.map((c) => (
                <div key={c.id} className="p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">{c.lead_nombre || '—'}</span>
                    <span className="text-sm font-semibold">{fmt(c.importe_total)} &euro;</span>
                  </div>
                  <p className="text-sm text-muted-foreground">{c.producto_contratado || '—'}</p>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2.5 py-1 rounded-full text-[11px] font-medium ${TIPO_STYLES[c.tipo_pago] || 'bg-muted text-muted-foreground'}`}>
                      {c.tipo_pago === 'pago_completo' ? 'Completo' : 'Parcial'}
                    </span>
                    <span className="text-xs text-muted-foreground ml-auto">{fmtDate(c.fecha_conversion)}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
        </div>
      </Seccion>
    </Pantalla>
  );
}
