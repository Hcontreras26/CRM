import { MagnifyingGlass, X } from '@phosphor-icons/react';
import type { Project } from '@/shared/types';
import Select from '@/shared/components/ui/Select';
import { ASSIGNABLE_ROLES, ROLE_LABELS } from '../lib/usersUi';
import type { EstadoFiltro, RolFiltro, UsersFilters } from '../hooks/useUsers';

interface Props {
  filters: UsersFilters;
  onFilterChange: <K extends keyof UsersFilters>(key: K, value: UsersFilters[K]) => void;
  onClear: () => void;
  hayFiltroActivo: boolean;
  /** Filtro de proyecto: 'all' o el id. Dispara petición, por eso va aparte. */
  projectFilter: string;
  onProjectFilterChange: (value: string) => void;
  projects: Project[];
  totalFiltrados: number;
  cargados: number;
}

const ESTADOS: Array<{ value: EstadoFiltro; label: string }> = [
  { value: 'todos', label: 'Cualquier estado' },
  { value: 'activo', label: 'Activos' },
  { value: 'nunca_entro', label: 'Nunca han entrado' },
  { value: 'inactivo', label: 'Desactivados' },
];

export default function UsersToolbar({
  filters, onFilterChange, onClear, hayFiltroActivo,
  projectFilter, onProjectFilterChange, projects,
  totalFiltrados, cargados,
}: Props) {
  const rolOptions: Array<{ value: RolFiltro; label: string }> = [
    { value: 'todos', label: 'Cualquier rol' },
    { value: 'superadmin', label: ROLE_LABELS.superadmin },
    ...ASSIGNABLE_ROLES.map((r) => ({ value: r.value as RolFiltro, label: r.label })),
  ];

  return (
    <div role="group" aria-label="Filtros de usuarios" className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
      <div className="relative min-w-[11rem] flex-1 max-sm:basis-full">
        <MagnifyingGlass
          size={14}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
        />
        <input
          type="search"
          value={filters.search}
          onChange={(e) => onFilterChange('search', e.target.value)}
          placeholder="Buscar por nombre o email…"
          aria-label="Buscar usuarios"
          className="w-full h-8 pl-8 pr-3 rounded-md border border-border bg-card text-sm outline-none focus:border-primary focus:ring-2 focus:ring-ring/40 placeholder:text-muted-foreground"
        />
      </div>

      <Select<RolFiltro>
        value={filters.role}
        onChange={(v) => onFilterChange('role', v)}
        options={rolOptions}
        ariaLabel="Filtrar por rol"
        size="sm"
        className="w-32 max-sm:w-auto max-sm:flex-1"
      />

      <Select<EstadoFiltro>
        value={filters.estado}
        onChange={(v) => onFilterChange('estado', v)}
        options={ESTADOS}
        ariaLabel="Filtrar por estado"
        size="sm"
        className="w-36 max-sm:w-auto max-sm:flex-1"
      />

      {/*
        Un solo filtro de proyecto, no dos.
        Antes convivían las pastillas («Fono Aprende» / «Todos los proyectos») y
        un desplegable de «proyecto específico». Hacían lo mismo, y mientras
        estuvieran los dos siempre habría alguien mirando una lista filtrada por
        el que no tocó. Se queda el desplegable: aguanta las nueve marcas, y las
        pastillas se quedaban cortas en cuanto pasan de tres.
      */}
      <Select<string>
        value={projectFilter}
        onChange={onProjectFilterChange}
        options={[
          { value: 'all', label: 'Todos los proyectos' },
          ...(projects || []).map((p) => ({ value: String(p.id), label: p.nombre })),
        ]}
        ariaLabel="Filtrar por proyecto"
        size="sm"
        className="w-40 max-sm:w-full"
      />
      {hayFiltroActivo && (
        <button
          type="button"
          onClick={onClear}
          className="h-8 px-2 inline-flex items-center gap-1 rounded-md text-sm text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        >
          <X size={12} weight="bold" /> Limpiar
        </button>
      )}
      <span className="text-secundario text-muted-foreground whitespace-nowrap ml-auto">
        {hayFiltroActivo
          ? `${totalFiltrados} de ${cargados} usuario${cargados !== 1 ? 's' : ''}`
          : `${cargados} usuario${cargados !== 1 ? 's' : ''}`}
      </span>
    </div>
  );
}
