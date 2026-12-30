import { useEffect, useMemo, useState } from 'react';
import client from '@/shared/api/client';
import { CifraFranja, FranjaCifras } from '@/shared/components/ui/FranjaCifras';
import FilaFiltros from '@/shared/components/ui/FilaFiltros';
import Chip from '@/shared/components/ui/Chip';
import {
  CreditCard, MagnifyingGlass, X, CaretLeft, CaretRight,
} from '@phosphor-icons/react';

import { formatCurrency } from '@/shared/lib/format';
import EntreFechas from '@/shared/components/ui/EntreFechas';
import { Fila, Tabla, Td, Th } from '@/shared/components/ui/Tabla';
import { Button } from '@/shared/components/ui/button';
import { inputClass } from '@/shared/lib/ui';
import { cn } from '@/shared/lib/utils';
/*
  LOS COBROS DE UN PROYECTO IA, ORDENADOS (#44).

  Sus cobros no entran por Stripe sino por la base de la propia app, y llegan al
  CRM como ventas: una por cobro, ya sea el alta o una renovacion. Aquí se
  leen juntos, con lo que se devolvio al lado, y se filtran EN EL SERVIDOR para
  que las cifras de arriba y la tabla hablen siempre del mismo conjunto.

  Solo hay filtros de lo que un proyecto de IA tiene de verdad: tipo de cobro,
  plan, persona y fechas. Nada de cursos, gestoras ni cuotas.
*/

type Cobro = {
  id: number; fecha: string; producto: string; importe: number; devuelto: number;
  renovacion: boolean; nombre: string | null; email: string | null; referencia: string | null;
};
type Totales = { n: number; bruto: number; devuelto: number; neto: number; altas: number; renovaciones: number; devueltos: number };

const TIPOS = [
  { id: '', etiqueta: 'Todos' },
  { id: 'alta', etiqueta: 'Altas' },
  { id: 'renovacion', etiqueta: 'Renovaciones' },
  { id: 'devuelto', etiqueta: 'Devueltos' },
] as const;
const PLANES = [
  { id: '', etiqueta: 'Todos los planes' },
  { id: 'mensual', etiqueta: 'Mensual' },
  { id: 'anual', etiqueta: 'Anual' },
] as const;

const eur = (n: number) => formatCurrency(n || 0);
const dia = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Atajos de fecha, como en el resto del CRM: lo que se mira casi siempre. */
function rangoRapido(id: string): { desde: string; hasta: string } {
  const hoy = new Date();
  if (id === 'mes') return { desde: iso(new Date(hoy.getFullYear(), hoy.getMonth(), 1)), hasta: iso(hoy) };
  if (id === 'pasado') return { desde: iso(new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1)), hasta: iso(new Date(hoy.getFullYear(), hoy.getMonth(), 0)) };
  if (id === 'anio') return { desde: `${hoy.getFullYear()}-01-01`, hasta: iso(hoy) };
  return { desde: '', hasta: '' };
}
const RAPIDOS = [
  { id: 'mes', etiqueta: 'Este mes' },
  { id: 'pasado', etiqueta: 'Mes pasado' },
  { id: 'anio', etiqueta: 'Este año' },
  { id: 'todo', etiqueta: 'Todo' },
];

/** Un grupo de opciones en forma de pastillas: la elegida se ve de un vistazo. */
function Pastillas<T extends string>({ nombre, valor, opciones, onChange, cuenta }: {
  /** Qué se filtra: lo lee el lector de pantalla. */
  nombre: string;
  valor: T; opciones: readonly { id: T; etiqueta: string }[]; onChange: (v: T) => void;
  cuenta?: (id: T) => number | undefined;
}) {
  return (
    <div className="inline-flex flex-none gap-1.5" role="group" aria-label={nombre}>
      {opciones.map((o) => {
        const activa = valor === o.id;
        const n = cuenta?.(o.id);
        return (
          <Chip key={o.id || 'todos'} activo={activa} aria-pressed={activa} onClick={() => onChange(o.id)} cuenta={n}>
            {o.etiqueta}
          </Chip>
        );
      })}
    </div>
  );
}

function Etiqueta({ fila }: { fila: Cobro }) {
  if (fila.devuelto > 0) {
    return <span className="inline-flex items-center whitespace-nowrap rounded-full px-2 py-px text-xs font-medium bg-destructive-soft text-destructive-soft-foreground">Devuelto</span>;
  }
  return fila.renovacion
    ? <span className="inline-flex items-center whitespace-nowrap rounded-full px-2 py-px text-xs font-medium bg-info-soft text-info-soft-foreground">Renovación</span>
    : <span className="inline-flex items-center whitespace-nowrap rounded-full px-2 py-px text-xs font-medium bg-success-soft text-success-soft-foreground">Alta</span>;
}

export default function CobrosDeIA({ projectId, nombre }: { projectId: number; nombre?: string }) {
  const [tipo, setTipo] = useState<string>('');
  const [plan, setPlan] = useState<string>('');
  const [busqueda, setBusqueda] = useState('');
  const [q, setQ] = useState('');
  const [rapido, setRapido] = useState('todo');
  const [fechas, setFechas] = useState({ desde: '', hasta: '' });
  const [page, setPage] = useState(1);
  const [filas, setFilas] = useState<Cobro[]>([]);
  const [totales, setTotales] = useState<Totales | null>(null);
  const [paginas, setPaginas] = useState(1);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // La búsqueda espera a que se deje de escribir: una petición por letra no ayuda a nadie.
  useEffect(() => {
    const t = setTimeout(() => { setQ(busqueda.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [busqueda]);

  // Contar cuántos hay de cada tipo, con el MISMO resto de filtros, para que los números de las
  // pastillas respondan a lo que se está mirando y no a todo el proyecto.
  const [cuentas, setCuentas] = useState<Record<string, number>>({});

  useEffect(() => {
    let vivo = true;
    setCargando(true); setError(null);
    const base = { plan: plan || undefined, q: q || undefined, desde: fechas.desde || undefined, hasta: fechas.hasta || undefined };
    client.get(`/ia/cobros/${projectId}`, { params: { ...base, tipo: tipo || undefined, page, limit: 25 } })
      .then((res: any) => {
        if (!vivo) return;
        setFilas(res.data?.rows || res.rows || []);
        setTotales(res.data?.totales || res.totales || null);
        setPaginas((res.data?.pagination || res.pagination)?.totalPages || 1);
        // las cuentas de las pastillas salen de los totales cuando no hay filtro de tipo
        if (!tipo) {
          const t = res.data?.totales || res.totales;
          if (t) setCuentas({ '': t.n, alta: t.altas, renovacion: t.renovaciones, devuelto: t.devueltos });
        }
      })
      .catch((e: any) => { if (vivo) setError(e?.response?.data?.error || 'No se pudieron cargar los cobros'); })
      .finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, [projectId, tipo, plan, q, fechas.desde, fechas.hasta, page]);

  const hayFiltros = Boolean(tipo || plan || q || fechas.desde || fechas.hasta);
  const limpiar = () => { setTipo(''); setPlan(''); setBusqueda(''); setQ(''); setRapido('todo'); setFechas({ desde: '', hasta: '' }); setPage(1); };
  const elegirRapido = (id: string) => { setRapido(id); setFechas(rangoRapido(id)); setPage(1); };
  const sinDatos = useMemo(() => !cargando && !error && filas.length === 0, [cargando, error, filas.length]);

  return (
    <div className="-mx-4 lg:-mx-6">
      {/* Cifras: del mismo filtro que la tabla de abajo */}
      <FranjaCifras etiqueta="Cobros del filtro">
        <CifraFranja titulo="Cobros" cifra={totales?.n ?? 0} />
        <CifraFranja titulo="Cobrado (bruto)" cifra={eur(totales?.bruto ?? 0)} />
        <CifraFranja titulo="Devuelto" cifra={eur(totales?.devuelto ?? 0)} tono={(totales?.devuelto ?? 0) > 0 ? 'peligro' : 'neutro'} />
        <CifraFranja titulo="Neto" cifra={eur(totales?.neto ?? 0)} />
      </FranjaCifras>

      {/* Filtros: solo lo que un proyecto de IA tiene de verdad */}
      <FilaFiltros etiqueta="Filtros de los cobros" buscador={(
        <label className="relative w-full sm:w-64">
          <span className="sr-only">Buscar por correo o nombre</span>
          <MagnifyingGlass size={16} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por correo o nombre…"
            className={cn(inputClass, 'w-full pl-8 pr-8')}
          />
          {busqueda && (
            <button type="button" aria-label="Borrar búsqueda" onClick={() => setBusqueda('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
              <X size={14} />
            </button>
          )}
        </label>
      )}>
        <Pastillas nombre="Tipo de cobro" valor={tipo} opciones={TIPOS as any} onChange={(v) => { setTipo(v); setPage(1); }} cuenta={(id) => cuentas[id]} />
        <select aria-label="Plan" value={plan} onChange={(e) => { setPlan(e.target.value); setPage(1); }}
          className="h-8 rounded-[7px] border border-border bg-card px-2.5 text-sm">
          {PLANES.map((p) => <option key={p.id || 'todos'} value={p.id}>{p.etiqueta}</option>)}
        </select>
        <Pastillas nombre="Periodo" valor={rapido} opciones={RAPIDOS as any} onChange={elegirRapido} />
        <EntreFechas desde={fechas.desde} hasta={fechas.hasta}
          onDesde={(d) => { setFechas((f) => ({ ...f, desde: d })); setRapido(''); setPage(1); }}
          onHasta={(d) => { setFechas((f) => ({ ...f, hasta: d })); setRapido(''); setPage(1); }} />
        {hayFiltros && (
          <Button type="button" onClick={limpiar} variant="ghost">
            <X size={14} /> Quitar filtros
          </Button>
        )}
      </FilaFiltros>

      {/* Tabla */}
      <div className="overflow-x-auto">
        {error ? (
          <div className="p-8 text-center text-sm text-destructive">{error}</div>
        ) : cargando && filas.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">Cargando cobros…</div>
        ) : sinDatos ? (
          <div className="p-12 text-center space-y-1">
            <CreditCard size={30} className="mx-auto text-muted-foreground" />
            <p className="text-sm font-semibold">{hayFiltros ? 'Ningún cobro con estos filtros' : `${nombre || 'Este proyecto'} todavía no tiene cobros`}</p>
            {hayFiltros && <button type="button" onClick={limpiar} className="text-xs text-primary hover:underline">Quitar los filtros</button>}
          </div>
        ) : (
          <Tabla envolver={false} className="tabla-cifras">
            <thead>
              <tr>
                <Th>Fecha</Th>
                <Th>Cliente</Th>
                <Th>Tipo</Th>
                <Th>Plan</Th>
                <Th numero>Importe</Th>
                <Th numero>Devuelto</Th>
                <Th>Referencia</Th>
              </tr>
            </thead>
            <tbody className={cargando ? 'opacity-60 transition-opacity' : ''}>
              {filas.map((f) => (
                <Fila key={f.id}>
                  <Td className="text-muted-foreground">{dia(f.fecha)}</Td>
                  <Td className="py-1.5">
                    <div className="font-medium leading-tight">{f.nombre || f.email}</div>
                    {f.nombre && f.email && f.nombre !== f.email && <div className="text-xs text-muted-foreground">{f.email}</div>}
                  </Td>
                  <Td><Etiqueta fila={f} /></Td>
                  <Td className="text-muted-foreground">{/anual/i.test(f.producto) ? 'Anual' : /mensual/i.test(f.producto) ? 'Mensual' : f.producto}</Td>
                  <Td numero className="font-semibold">{eur(f.importe)}</Td>
                  <Td numero className={`${f.devuelto > 0 ? 'text-destructive font-semibold' : 'text-muted-foreground'}`}>{f.devuelto > 0 ? `−${eur(f.devuelto)}` : '—'}</Td>
                  <Td className="font-mono text-[11px] text-muted-foreground max-w-[180px] truncate" title={f.referencia || undefined}>{f.referencia || '—'}</Td>
                </Fila>
              ))}
            </tbody>
          </Tabla>
        )}
      </div>

      {paginas > 1 && (
        <div className="flex items-center justify-between px-4 py-3 text-xs text-muted-foreground lg:px-6">
          <span>Página {page} de {paginas}</span>
          <div className="flex gap-1.5">
            <Button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}
              variant="outline" size="icon" aria-label="Página anterior"><CaretLeft size={14} /></Button>
            <Button type="button" disabled={page >= paginas} onClick={() => setPage((p) => p + 1)}
              variant="outline" size="icon" aria-label="Página siguiente"><CaretRight size={14} /></Button>
          </div>
        </div>
      )}
    </div>
  );
}
