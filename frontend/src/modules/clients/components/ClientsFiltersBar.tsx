// ClientsFiltersBar — v2 UI Clientes.
// Mismo patrón que LeadsFiltersBar: un botón "Filtros" que abre un popover con
// TODOS los filtros agrupados + pildoras de activos junto al botón.
//
// Filtros que maneja:
//   - búsqueda (debounced en el padre)
//   - gestor (responsable)
//   - producto
//   - rango de fechas (última compra)
//   - estado de pago (pagado/parcial/sin pagar/sin ventas) — en el servidor (#1388)
//   - estado de cuotas (pendientes/completadas/sin plan) — en el servidor, como ISEIE (#1388)
//   - con suspensión en Moodle (CRM#531) — en el servidor, solo si el servidor lo tiene encendido
//   - orden (recent, facturado, cobrado, pendiente, nombre)

import { useEffect, useRef, useState } from 'react';
import { Funnel, X, CaretDown } from '@phosphor-icons/react';
import usePermission from '@/shared/hooks/usePermission';

interface Gestor { id: number; nombre: string }
interface Producto { id: number; nombre: string }

interface Props {
  user: { role?: string } | null;
  search: string; setSearch: (v: string) => void;
  filterResp: string; setFilterResp: (v: string) => void;
  filterProducto: string; setFilterProducto: (v: string) => void;
  filterEstadoPago: string; setFilterEstadoPago: (v: string) => void;
  filterCuotas: string; setFilterCuotas: (v: string) => void;
  dateFrom: string; setDateFrom: (v: string) => void;
  dateTo: string; setDateTo: (v: string) => void;
  sortBy: string; setSortBy: (v: string) => void;
  gestores: Gestor[];
  productos: Producto[];
  totalBackend: number;
  filteredCount: number;
  /** CRM#531: «suspendidos» o vacío. Sin setFilterMoodle (apagado en el servidor), no sale. */
  filterMoodle?: string; setFilterMoodle?: (v: string) => void;
}

export const ESTADO_PAGO_LABELS: Record<string, string> = {
  pagado: 'Pagados',
  parcial: 'Pago parcial',
  sin_pagar: 'Sin pagar',
  sin_ventas: 'Sin compras registradas',
};

// Los mismos textos que CRM-ISEIE (#1388).
export const ESTADO_CUOTAS_LABELS: Record<string, string> = {
  pending: 'Con cuotas pendientes',
  completed: 'Cuotas completadas',
  no_plan: 'Sin plan de cuotas',
};

export const SORT_LABELS: Record<string, string> = {
  recent: 'Más reciente',
  facturado: 'Más facturado',
  cobrado: 'Más cobrado',
  pendiente: 'Más pendiente de cobro',
  nombre: 'Nombre A→Z',
};

export default function ClientsFiltersBar(props: Props) {
  const {
    search, setSearch, filterResp, setFilterResp,
    filterProducto, setFilterProducto, filterEstadoPago, setFilterEstadoPago,
    filterCuotas, setFilterCuotas,
    dateFrom, setDateFrom, dateTo, setDateTo, sortBy, setSortBy,
    gestores, productos, totalBackend, filteredCount,
    filterMoodle = '', setFilterMoodle,
  } = props;
  // El filtro de gestora, por permiso y alcance (Diego, 25/11/2026): también la
  // líder de equipo, con ella y su equipo. «Sin asignar» no es de su equipo.
  const { veGestoras, llevaEquipo } = usePermission();

  const [open, setOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const botonFiltrosRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function onClick(e: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  // Lista de pildoras activas
  const activePills: Array<{ key: string; label: string; onClear: () => void }> = [];
  if (search.trim()) activePills.push({ key: 'search', label: `"${search.slice(0, 20)}${search.length > 20 ? '…' : ''}"`, onClear: () => setSearch('') });
  if (filterResp === 'unassigned') activePills.push({ key: 'resp', label: 'Sin asignar', onClear: () => setFilterResp('') });
  else if (filterResp) {
    const g = gestores.find((x) => String(x.id) === filterResp);
    activePills.push({ key: 'resp', label: g?.nombre || filterResp, onClear: () => setFilterResp('') });
  }
  if (filterProducto) {
    const p = productos.find((x) => String(x.id) === filterProducto);
    const label = p?.nombre || filterProducto;
    activePills.push({ key: 'prod', label: label.length > 20 ? label.slice(0, 20) + '…' : label, onClear: () => setFilterProducto('') });
  }
  if (filterEstadoPago) activePills.push({ key: 'pago', label: ESTADO_PAGO_LABELS[filterEstadoPago] || filterEstadoPago, onClear: () => setFilterEstadoPago('') });
  if (filterCuotas) activePills.push({ key: 'cuotas', label: ESTADO_CUOTAS_LABELS[filterCuotas] || filterCuotas, onClear: () => setFilterCuotas('') });
  if (filterMoodle && setFilterMoodle) activePills.push({ key: 'moodle', label: 'Con suspensión en Moodle', onClear: () => setFilterMoodle('') });
  if (dateFrom || dateTo) activePills.push({ key: 'date', label: `${dateFrom || '...'} → ${dateTo || 'hoy'}`, onClear: () => { setDateFrom(''); setDateTo(''); } });

  function clearAll() {
    setSearch('');
    setFilterResp('');
    setFilterProducto('');
    setFilterEstadoPago('');
    setFilterCuotas('');
    setDateFrom('');
    setDateTo('');
    setFilterMoodle?.('');
  }

  return (
    <div className="contents">
      {/* Botón Filtros */}
      <div className="relative flex-none" ref={popoverRef}>
        <button
          ref={botonFiltrosRef}
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          className={`h-8 inline-flex items-center gap-1.5 px-3 rounded-[7px] border text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40 ${
            activePills.length > 0
              ? 'border-foreground/30 bg-muted text-foreground'
              : 'border-border bg-card hover:bg-muted'
          }`}
        >
          <Funnel size={14} weight={activePills.length > 0 ? 'fill' : 'bold'} />
          Filtros
          {activePills.length > 0 && (
            <span className="ml-1 px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground text-[11px] font-medium leading-none">
              {activePills.length}
            </span>
          )}
          <CaretDown size={11} weight="bold" className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
        </button>

        {open && (
          <div className="absolute right-0 top-full mt-2 z-40 w-[540px] max-sm:fixed max-sm:inset-x-4 max-sm:bottom-[calc(4.5rem+env(safe-area-inset-bottom))] max-sm:top-auto max-sm:mt-0 max-sm:w-auto bg-card border border-border rounded-lg shadow-xl overflow-hidden">
            <div className="max-h-[70vh] overflow-y-auto">
              {/* Sin buscador aquí: ya está en la fila de arriba, y dos buscadores
                  eran dos sitios donde escribir y dos que limpiar. */}
              {/* Filtros principales */}
              <Section title="Filtros principales">
                {veGestoras && (
                  <Row label="Gestor">
                    <select
                      value={filterResp}
                      onChange={(e) => setFilterResp(e.target.value)}
                      className="w-full h-9 px-3 rounded-md border border-border bg-muted/40 text-sm"
                    >
                      <option value="">Todos los gestores</option>
                      {!llevaEquipo && <option value="unassigned">— Sin asignar —</option>}
                      {gestores.map((g) => <option key={g.id} value={String(g.id)}>{g.nombre}</option>)}
                    </select>
                  </Row>
                )}
                <Row label="Programa">
                  <select
                    value={filterProducto}
                    onChange={(e) => setFilterProducto(e.target.value)}
                    className="w-full h-9 px-3 rounded-md border border-border bg-muted/40 text-sm"
                  >
                    <option value="">Todos los programas</option>
                    {productos.map((p) => <option key={p.id} value={String(p.id)}>{p.nombre}</option>)}
                  </select>
                </Row>
                <Row label="Estado de pago">
                  <select
                    value={filterEstadoPago}
                    onChange={(e) => setFilterEstadoPago(e.target.value)}
                    className="w-full h-9 px-3 rounded-md border border-border bg-muted/40 text-sm"
                  >
                    <option value="">Cualquier estado de pago</option>
                    {Object.entries(ESTADO_PAGO_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </Row>
                <Row label="Estado de cuotas">
                  <select
                    value={filterCuotas}
                    onChange={(e) => setFilterCuotas(e.target.value)}
                    className="w-full h-9 px-3 rounded-md border border-border bg-muted/40 text-sm"
                  >
                    <option value="">Cualquier estado</option>
                    {Object.entries(ESTADO_CUOTAS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </Row>
                {setFilterMoodle && (
                  <Row label="Estado en Moodle">
                    <select
                      value={filterMoodle}
                      onChange={(e) => setFilterMoodle(e.target.value)}
                      aria-label="Estado en Moodle"
                      className="w-full h-9 px-3 rounded-md border border-border bg-muted/40 text-sm"
                    >
                      {/* Como «Estado de pago» y «Estado de cuotas», que tiene al lado. */}
                      <option value="">Cualquier estado</option>
                      <option value="suspendidos">Con suspensión en Moodle</option>
                    </select>
                  </Row>
                )}
                <Row label="Última compra desde">
                  <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
                    className="w-full h-9 px-2 rounded-md border border-border bg-muted/40 text-sm" />
                </Row>
                <Row label="Última compra hasta">
                  <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
                    className="w-full h-9 px-2 rounded-md border border-border bg-muted/40 text-sm" />
                </Row>
                <Row label="Orden">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="w-full h-9 px-3 rounded-md border border-border bg-muted/40 text-sm"
                  >
                    {Object.entries(SORT_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </Row>
              </Section>

              {/* Resumen */}
              <Section title="Resumen">
                <p className="text-xs text-muted-foreground">
                  <strong className="text-foreground">{filteredCount}</strong> clientes mostrados
                  {activePills.length > 0 ? ` de ${totalBackend} totales` : ''}
                </p>
              </Section>
            </div>
            {/* Footer */}
            <div className="border-t border-border bg-muted/30 px-3 py-2 flex items-center justify-between gap-2">
              <button onClick={clearAll} disabled={activePills.length === 0}
                className="h-8 px-2 text-xs font-semibold text-muted-foreground hover:text-foreground disabled:opacity-40">
                Limpiar todo
              </button>
              <button onClick={() => setOpen(false)}
                className="h-8 px-3 rounded-md bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90">
                Aplicar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Pildoras activas */}
      {activePills.map((pill) => (
        <span key={pill.key}
          className="inline-flex items-center gap-1 h-8 pl-2.5 pr-1.5 rounded-md bg-primary/10 text-primary text-xs font-semibold border border-primary/20">
          {pill.label}
          {/* Al quitarla, el foco vuelve a «Filtros»: la píldora desaparece y el foco
              se iba al principio de la página (QA de la #1406). */}
          <button type="button" onClick={() => { pill.onClear(); botonFiltrosRef.current?.focus(); }} aria-label={`Quitar filtro ${pill.label}`}
            className="ml-0.5 w-7 h-7 sm:w-5 sm:h-5 inline-flex items-center justify-center rounded hover:bg-primary/20">
            <X size={10} weight="bold" />
          </button>
        </span>
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="px-3 py-2.5 border-b border-border last:border-b-0">
      <p className="text-secundario font-medium text-muted-foreground mb-2">{title}</p>
      <div className="space-y-1.5">{children}</div>
    </div>
  );
}
// La fila entera es la <label>: así el desplegable se llama como su fila para el
// lector de pantalla (antes la etiqueta iba suelta y los controles no tenían
// nombre: QA de la #1406).
function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="grid grid-cols-1 gap-1 sm:grid-cols-[140px_1fr] sm:items-center sm:gap-2">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      <span className="min-w-0 block">{children}</span>
    </label>
  );
}
