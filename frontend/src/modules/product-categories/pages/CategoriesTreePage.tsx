import usePermission from '@/shared/hooks/usePermission';
import PageHeader from '@/shared/components/ui/PageHeader';
import { useEffect, useState, useMemo } from 'react';
import { useProject } from '@/shared/hooks/useProject';
import { useVistaGeneral } from '@/shared/hooks/useVistaGeneral';
import ArbolesDeLosCampus from '../components/ArbolesDeLosCampus';
// El recorrido guiado de la pantalla (#941, tanda I).
import VerRecorrido from '@/shared/components/ui/VerRecorrido';
import {
  getTree,
  createCategory,
  updateCategory,
  deleteCategory,
  getCurrentSyncStatus,
  startWcSync,
  type CategoryNode,
  type WcRunStatus,
} from '../api/categories.api';
import {
  CaretDown,
  CaretRight,
  Plus,
  Pencil,
  Trash,
  X,
  MagnifyingGlass,
  ArrowsClockwise,
  CheckCircle,
  WarningCircle,
} from '@phosphor-icons/react';
import { toast } from '@/shared/hooks/useToast';
import ConfirmDialog from '@/shared/components/ui/ConfirmDialog';

type SourceFilter = 'all' | 'manual' | 'wc' | 'wp_menu';

interface CategoryFormState {
  mode: 'create' | 'edit';
  id?: number;
  parent_id: number | null;
  parent_name?: string;
  nombre: string;
}

function badgeStyleFor(source: string) {
  if (source === 'wp_menu') return 'bg-primary/10 text-primary';
  if (source === 'wc') return 'bg-info-soft text-info-soft-foreground';
  return 'bg-success-soft text-success-soft-foreground';
}

function NodeRow({
  node,
  depth,
  search,
  hideEmpty,
  sourceFilter,
  onCreate,
  onEdit,
  onDelete,
}: {
  node: CategoryNode;
  depth: number;
  search: string;
  hideEmpty: boolean;
  sourceFilter: SourceFilter;
  onCreate: (parent: CategoryNode) => void;
  onEdit: (node: CategoryNode) => void;
  onDelete: (node: CategoryNode) => void;
}) {
  const [open, setOpen] = useState(depth < 2);
  const hasChildren = node.children.length > 0;

  // Filtros: si este nodo no matchea pero algún descendiente sí, aún lo mostramos
  const matchesSelf =
    (!search || node.nombre.toLowerCase().includes(search.toLowerCase())) &&
    (!hideEmpty || node.productos_count > 0 || hasChildren) &&
    (sourceFilter === 'all' || node.source === sourceFilter);

  const visibleChildren = node.children.filter((c) =>
    nodeMatchesRecursive(c, search, hideEmpty, sourceFilter),
  );

  if (!matchesSelf && visibleChildren.length === 0) return null;

  return (
    <div>
      <div
        className="group flex flex-wrap items-center gap-x-2 gap-y-1 py-2 hover:bg-muted/50 rounded px-2"
        style={{ paddingLeft: `${depth * 24 + 8}px` }}
      >
        {hasChildren ? (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? `Plegar ${node.nombre}` : `Desplegar ${node.nombre}`}
            aria-expanded={open}
            className="inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded hover:bg-muted"
          >
            {open ? <CaretDown size={16} /> : <CaretRight size={16} />}
          </button>
        ) : (
          <span className="inline-block h-6 w-6 flex-shrink-0" aria-hidden="true" />
        )}
        <span className="min-w-[8rem] flex-1 font-medium truncate">{node.nombre}</span>
        {node.productos_count > 0 && (
          <span className="text-xs px-2 py-0.5 rounded bg-primary/10 text-foreground font-mono">
            {node.productos_count}
          </span>
        )}
        <span
          className={`text-[10px] uppercase tracking-wide font-medium px-1.5 py-0.5 rounded ${badgeStyleFor(node.source)}`}
        >
          {node.source}
        </span>
        {/* En el móvil o una pantalla táctil, siempre a la vista: allí no hay «encima» (#941, tanda I). */}
        <div className="ml-auto flex items-center gap-1 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100 transition-opacity">
          <button
            type="button"
            title="Crear subcategoría"
            aria-label={`Crear subcategoría en ${node.nombre}`}
            onClick={() => onCreate(node)}
            className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-primary/10 text-primary"
          >
            <Plus size={14} />
          </button>
          <button
            type="button"
            title="Editar"
            aria-label={`Editar ${node.nombre}`}
            onClick={() => onEdit(node)}
            className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-warning-soft text-warning"
          >
            <Pencil size={14} />
          </button>
          <button
            type="button"
            title="Borrar"
            aria-label={`Borrar ${node.nombre}`}
            onClick={() => onDelete(node)}
            className="inline-flex h-8 w-8 items-center justify-center rounded hover:bg-destructive/10 text-destructive"
          >
            <Trash size={14} />
          </button>
        </div>
      </div>
      {hasChildren && open && (
        <div>
          {visibleChildren.map((child) => (
            <NodeRow
              key={child.id}
              node={child}
              depth={depth + 1}
              search={search}
              hideEmpty={hideEmpty}
              sourceFilter={sourceFilter}
              onCreate={onCreate}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function nodeMatchesRecursive(
  node: CategoryNode,
  search: string,
  hideEmpty: boolean,
  sourceFilter: SourceFilter,
): boolean {
  const self =
    (!search || node.nombre.toLowerCase().includes(search.toLowerCase())) &&
    (!hideEmpty || node.productos_count > 0 || node.children.length > 0) &&
    (sourceFilter === 'all' || node.source === sourceFilter);
  if (self) return true;
  return node.children.some((c) => nodeMatchesRecursive(c, search, hideEmpty, sourceFilter));
}

function FormModal({
  state,
  onCancel,
  onSubmit,
  saving,
}: {
  state: CategoryFormState;
  onCancel: () => void;
  onSubmit: (nombre: string) => void;
  saving: boolean;
}) {
  const [nombre, setNombre] = useState(state.nombre);
  const isEdit = state.mode === 'edit';

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-card border rounded-lg shadow-lg w-full max-w-md">
        <div className="flex items-center justify-between p-4 border-b">
          <h3 className="font-semibold">
            {isEdit ? 'Editar categoría' : state.parent_id ? 'Nueva subcategoría' : 'Nueva categoría raíz'}
          </h3>
          <button onClick={onCancel} className="p-1 hover:bg-muted rounded">
            <X size={18} />
          </button>
        </div>
        <div className="p-4 space-y-3">
          {state.parent_name && (
            <div className="text-sm text-muted-foreground">
              Bajo: <span className="font-mono">{state.parent_name}</span>
            </div>
          )}
          <div>
            <label className="text-sm text-muted-foreground block mb-1">Nombre</label>
            <input
              autoFocus
              type="text"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && nombre.trim()) onSubmit(nombre.trim());
              }}
              className="w-full px-3 py-2 border rounded bg-background"
              placeholder="Ej: Adicciones y conductas compulsivas"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 p-4 border-t">
          <button onClick={onCancel} className="px-3 py-1.5 text-sm hover:bg-muted rounded">
            Cancelar
          </button>
          <button
            onClick={() => nombre.trim() && onSubmit(nombre.trim())}
            disabled={!nombre.trim() || saving}
            className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded hover:opacity-90 disabled:opacity-50"
          >
            {saving ? 'Guardando…' : isEdit ? 'Guardar' : 'Crear'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function CategoriesTreePage() {
  const { activeProject: cabecera } = useProject();
  // Con «Todos» o una empresa (#218, Diego 04/11): el árbol de cada campus,
  // solo para ver (`ArbolesDeLosCampus`). Sin campus arriba, nada de aquí pide.
  const { general, ambito } = useVistaGeneral();
  const activeProject = general ? null : cabecera;
  const { can } = usePermission();
  const [tree, setTree] = useState<CategoryNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filtros
  const [search, setSearch] = useState('');
  const [hideEmpty, setHideEmpty] = useState(false);
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');

  // Form modal
  const [form, setForm] = useState<CategoryFormState | null>(null);
  const [saving, setSaving] = useState(false);
  // La que se va a borrar, mientras se pide confirmación (como en ISEIE, sin el
  // `window.confirm` del navegador).
  const [aBorrar, setABorrar] = useState<CategoryNode | null>(null);
  const [borrando, setBorrando] = useState(false);

  // Sync status (polling)
  const [sync, setSync] = useState<WcRunStatus | null>(null);
  const [syncStarting, setSyncStarting] = useState(false);

  // Sin «Ver WooCommerce» el servidor da 403 cada 30 s: no se pregunta (#631).
  const veWoo = can('woocommerce.view');
  useEffect(() => {
    if (!activeProject?.id || !veWoo) return;
    let cancel = false;
    async function tick() {
      try {
        const s = await getCurrentSyncStatus(activeProject!.id);
        if (cancel) return;
        setSync(s);
        // Si terminó (success/error) y antes estaba running → recargar árbol
        if (s && s.status !== 'running' && sync?.status === 'running') {
          await reload();
        }
      } catch { /* silencioso */ }
    }
    tick();
    const interval = setInterval(tick, sync?.status === 'running' ? 3000 : 30000);
    return () => { cancel = true; clearInterval(interval); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProject?.id, sync?.status, veWoo]);

  async function handleStartSync() {
    if (!activeProject?.id) return;
    setSyncStarting(true);
    try {
      await startWcSync(activeProject.id);
      const s = await getCurrentSyncStatus(activeProject.id);
      setSync(s);
    } catch (e) {
      toast({ title: 'No se pudo iniciar el sync', description: (e as Error).message, variant: 'destructive' });
    } finally {
      setSyncStarting(false);
    }
  }

  async function reload() {
    if (!activeProject?.id) return;
    setLoading(true);
    try {
      const data = await getTree(activeProject.id);
      setTree(data);
      setError(null);
    } catch (e) {
      setError((e as Error).message || 'Error al cargar el árbol');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProject?.id]);

  function openCreateRoot() {
    setForm({ mode: 'create', parent_id: null, nombre: '' });
  }
  function openCreateChild(parent: CategoryNode) {
    setForm({ mode: 'create', parent_id: parent.id, parent_name: parent.nombre, nombre: '' });
  }
  function openEdit(node: CategoryNode) {
    setForm({ mode: 'edit', id: node.id, parent_id: node.parent_id, nombre: node.nombre });
  }
  function handleDelete(node: CategoryNode) {
    setABorrar(node);
  }
  async function borrarConfirmado() {
    if (!aBorrar) return;
    setBorrando(true);
    try {
      await deleteCategory(aBorrar.id);
      setABorrar(null);
      await reload();
    } catch (e) {
      toast({ title: 'Error', description: (e as Error).message, variant: 'destructive' });
    } finally {
      setBorrando(false);
    }
  }
  async function handleSubmit(nombre: string) {
    if (!form || !activeProject?.id) return;
    setSaving(true);
    try {
      if (form.mode === 'create') {
        await createCategory({
          project_id: activeProject.id,
          parent_id: form.parent_id,
          nombre,
        });
      } else if (form.mode === 'edit' && form.id) {
        await updateCategory(form.id, { nombre });
      }
      setForm(null);
      await reload();
    } catch (e) {
      toast({ title: 'Error', description: (e as Error).message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  }

  const stats = useMemo(() => {
    let total = 0;
    let productos = 0;
    function walk(n: CategoryNode[]) {
      for (const x of n) {
        total++;
        productos += x.productos_count;
        walk(x.children);
      }
    }
    walk(tree);
    return { total, productos };
  }, [tree]);

  if (general) {
    return (
      <div className="container mx-auto py-6 max-w-5xl [&_[data-recorrido]]:scroll-mt-40 max-sm:[&_[data-recorrido]]:scroll-mt-64">
        <PageHeader
          title="Árbol de categorías"
          subtitle="El de cada campus, solo para ver. Para crear, cambiar o sincronizar categorías, entra en el campus."
          actions={<VerRecorrido id="arbol-categorias" />}
        />
        <div data-recorrido="arbol-campus">
          <ArbolesDeLosCampus ambito={ambito} />
        </div>
      </div>
    );
  }

  return (
    /* El margen de scroll de lo que señala el recorrido (#941, tanda I): que la
       barra fija de arriba no tape el principio de lo señalado. */
    <div className="container mx-auto py-6 max-w-5xl [&_[data-recorrido]]:scroll-mt-40 max-sm:[&_[data-recorrido]]:scroll-mt-64">
      <PageHeader
        title="Árbol de categorías"
        subtitle="Jerarquía de N niveles. Cada categoría tiene sus botones para crear una subcategoría, editarla o borrarla."
        actions={<VerRecorrido id="arbol-categorias" listo={!loading} />}
      />
      <div className="flex items-start justify-end gap-4 mb-6 flex-wrap">
        <div data-recorrido="arbol-acciones" className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleStartSync}
            disabled={syncStarting || sync?.status === 'running'}
            className="px-3 py-2 text-sm border rounded hover:bg-muted flex items-center gap-2 disabled:opacity-50"
          >
            <ArrowsClockwise size={16} className={sync?.status === 'running' ? 'animate-spin' : ''} />
            {sync?.status === 'running' ? 'Sincronizando…' : 'Sincronizar WC'}
          </button>
          <button
            onClick={openCreateRoot}
            className="px-3 py-2 text-sm bg-primary text-primary-foreground rounded hover:opacity-90 flex items-center gap-2"
          >
            <Plus size={16} /> Categoría raíz
          </button>
        </div>
      </div>

      {/* Banner de progreso del sync */}
      {sync && (
        <div className={`mb-4 p-3 rounded-lg border text-sm flex items-center gap-3 ${
          sync.status === 'running' ? 'bg-info-soft border-info/30' :
          sync.status === 'success' ? 'bg-success-soft border-success/30' :
          'bg-destructive/10 border-destructive/30'
        }`}>
          {sync.status === 'running' && <ArrowsClockwise size={18} className="animate-spin text-info" />}
          {sync.status === 'success' && <CheckCircle size={18} className="text-success" />}
          {sync.status === 'error' && <WarningCircle size={18} className="text-destructive" />}
          <div className="flex-1">
            {sync.status === 'running' && (
              <span>
                Sincronización en curso · <strong>{sync.elapsed_seconds}s</strong> transcurridos
                {sync.total_fetched ? ` · ${sync.total_fetched} traídos / ${sync.total_created} nuevos / ${sync.total_updated} actualizados` : ''}
              </span>
            )}
            {sync.status === 'success' && (
              <span>
                Última sync OK · <strong>{sync.total_fetched}</strong> productos
                ({sync.total_created} nuevos, {sync.total_updated} actualizados, {sync.total_skipped} omitidos)
                · {sync.elapsed_seconds}s · finalizó {new Date(sync.finished_at!).toLocaleTimeString('es-ES')}
              </span>
            )}
            {sync.status === 'error' && (
              <span>
                Error en última sync: <strong>{sync.error_message || 'desconocido'}</strong>
              </span>
            )}
          </div>
        </div>
      )}

      {/* Filtros */}
      <div data-recorrido="arbol-filtros" className="flex flex-wrap items-center gap-3 mb-4 p-3 border rounded-lg bg-muted/30">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <MagnifyingGlass size={16} className="text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre…"
            aria-label="Buscar categoría"
            className="flex-1 px-2 py-1 text-sm bg-transparent border-b focus:outline-none focus:border-primary"
          />
        </div>
        <select
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
          aria-label="Origen de la categoría"
          className="px-3 py-1.5 text-sm border rounded bg-background"
        >
          <option value="all">Todos los orígenes</option>
          <option value="manual">Solo manuales</option>
          <option value="wc">Solo WC</option>
          <option value="wp_menu">Solo del menú WP</option>
        </select>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={hideEmpty}
            onChange={(e) => setHideEmpty(e.target.checked)}
          />
          Ocultar vacías
        </label>
      </div>

      {loading && <div className="text-muted-foreground">Cargando árbol…</div>}

      {error && (
        <div role="alert" className="rounded border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground">
          No se ha podido cargar el árbol de categorías ({error}).
          <button type="button" onClick={reload} className="ml-2 inline-flex h-8 items-center rounded-md border border-border bg-card px-3 font-semibold hover:bg-muted">Reintentar</button>
        </div>
      )}

      {!loading && !error && tree.length === 0 && (
        <div className="bg-muted rounded p-8 text-center text-muted-foreground">
          Sin categorías en este proyecto.
          <br />
          <button onClick={openCreateRoot} className="text-primary hover:underline mt-2 inline-block">
            Crear la primera
          </button>
        </div>
      )}

      {!loading && tree.length > 0 && (
        <>
          <div className="text-xs text-muted-foreground mb-3">
            <strong>{stats.total}</strong> categorías · <strong>{stats.productos}</strong> productos asignados
          </div>
          <div data-recorrido="arbol-lista" className="border rounded-lg p-2 bg-card">
            {tree
              .filter((n) => nodeMatchesRecursive(n, search, hideEmpty, sourceFilter))
              .map((node) => (
                <NodeRow
                  key={node.id}
                  node={node}
                  depth={0}
                  search={search}
                  hideEmpty={hideEmpty}
                  sourceFilter={sourceFilter}
                  onCreate={openCreateChild}
                  onEdit={openEdit}
                  onDelete={handleDelete}
                />
              ))}
          </div>
        </>
      )}

      {form && (
        <FormModal
          state={form}
          onCancel={() => setForm(null)}
          onSubmit={handleSubmit}
          saving={saving}
        />
      )}
      <ConfirmDialog
        open={!!aBorrar}
        title="Borrar categoría"
        message={aBorrar && (aBorrar.children.length > 0
          ? `"${aBorrar.nombre}" tiene ${aBorrar.children.length} subcategorías. ¿Borrar de todas formas?`
          : `¿Borrar "${aBorrar.nombre}"?`)}
        confirmLabel="Borrar"
        tone="destructive"
        loading={borrando}
        onCancel={() => setABorrar(null)}
        onConfirm={borrarConfirmado}
      />
    </div>
  );
}
