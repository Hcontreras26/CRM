import { useState, useEffect, useMemo, lazy, Suspense } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useProducts } from '../hooks/useProducts';
import { useProject } from '@/shared/hooks/useProject';
import { useVistaGeneral } from '@/shared/hooks/useVistaGeneral';
import usePermission from '@/shared/hooks/usePermission';
import ProductFormDialog from '../components/ProductFormDialog';
import { toast } from '@/shared/hooks/useToast';
import {
  Plus, PencilSimple, Trash, FileText, Package,
  MagnifyingGlass, X, Funnel, ArrowsClockwise, SquaresFour, List as ListIcon, Tag, FolderSimple,
} from '@phosphor-icons/react';
import PageHeader from '@/shared/components/ui/PageHeader';
import { Pantalla } from '@/shared/components/ui/Seccion';
import EmptyState from '@/shared/components/ui/EmptyState';
import { SkeletonCard } from '@/shared/components/ui/SkeletonTable';
import {
  getTree,
  startWcSync,
  getCurrentSyncStatus,
  type CategoryNode,
  type WcRunStatus,
} from '@/modules/product-categories/api/categories.api';

import ArbolDeCategorias from '@/modules/product-categories/components/ArbolDeCategorias';
// El recorrido guiado de la pantalla (#941, tanda I).
import VerRecorrido from '@/shared/components/ui/VerRecorrido';
import { precioDe } from '../lib/precio';
import { etiquetaCatalogo, pasaFiltroCatalogo, CATALOGO_GENERAL } from '@/shared/lib/catalogoPorPais';
import { nombreDelPais } from '@/shared/lib/paises';
import { conMayuscula } from '@/shared/lib/fechas';

const ConfirmDialog = lazy(() => import('@/shared/components/ui/ConfirmDialog'));

// Recolecta IDs recursivos de una rama del árbol (la cat + todos descendientes)
function collectDescendantIds(node: CategoryNode): Set<number> {
  const ids = new Set<number>([node.id]);
  function walk(n: CategoryNode) {
    for (const c of n.children) {
      ids.add(c.id);
      walk(c);
    }
  }
  walk(node);
  return ids;
}

export default function ProductsPage() {
  const { can } = usePermission();
  const [searchParams, setSearchParams] = useSearchParams();
  const { activeProject } = useProject();
  // Con «Todos» o una empresa (#218, Diego 04/11): el catálogo de todos sus
  // campus, cada producto con su campus. Crear y sincronizar siguen siendo de
  // UN campus: ahí no se ofrecen.
  const { general, campus, ambito } = useVistaGeneral();
  const projectId = general ? null : activeProject?.id;
  const { products, loading, error, refetch: refetchProducts, create, update, deactivate } = useProducts(campus, true, ambito);
  const [campusFiltro, setCampusFiltro] = useState<number | null>(null);
  const campusDelCatalogo = useMemo(() => {
    const vistos = new Map<number, { id: number; nombre: string; n: number }>();
    for (const p of products as Array<{ project_id: number; proyecto_nombre?: string }>) {
      const c = vistos.get(p.project_id) || { id: p.project_id, nombre: p.proyecto_nombre || `Campus ${p.project_id}`, n: 0 };
      c.n += 1;
      vistos.set(p.project_id, c);
    }
    return [...vistos.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [products]);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  // Filtros (mi árbol + buscador + estado)
  const [tree, setTree] = useState<CategoryNode[]>([]);
  // Si el árbol no carga no es que no haya categorías (QA de la #1411).
  const [treeFallo, setTreeFallo] = useState(false);
  // Hasta que llega el árbol no se sabe si está vacío (QA de la #1411, ronda 8).
  const [treeCargado, setTreeCargado] = useState(false);
  const [desactivando, setDesactivando] = useState(false);
  const [treeIntento, setTreeIntento] = useState(0);
  const [selectedCat, setSelectedCat] = useState<CategoryNode | null>(null);
  const [catSearch, setCatSearch] = useState('');
  const [productSearch, setProductSearch] = useState('');
  // Filtro por web de catálogo (migración 346): '' todas, 'general' sin país, 'IE'…
  const [webFiltro, setWebFiltro] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('active');
  // En el móvil, plegados: abiertos tapaban el listado.
  const [sidebarOpen, setSidebarOpen] = useState(() => !window.matchMedia?.('(max-width: 1023px)')?.matches);
  // Cuadrícula o lista, como en ISEIE (#1389).
  const [view, setView] = useState<'grid' | 'list'>('list');

  // Sync WC status (polling)
  const [syncStatus, setSyncStatus] = useState<WcRunStatus | null>(null);
  const [syncStarting, setSyncStarting] = useState(false);

  // Polling del estado del sync
  // Sin «Ver WooCommerce» el servidor da 403 cada 30 s: no se pregunta (#631).
  const veWoo = can('woocommerce.view');
  useEffect(() => {
    if (!projectId || !veWoo) return;
    let cancel = false;
    async function tick() {
      try {
        const s = await getCurrentSyncStatus(projectId!);
        if (cancel) return;
        // Si pasó de running a no-running, refrescar arbol + productos sin recargar pagina.
        // (antes hacia window.location.reload() lo que generaba el "se refresca solo"
        // que el usuario veia al entrar tras un sync en curso).
        if (syncStatus?.status === 'running' && s && s.status !== 'running') {
          getTree(projectId!).then(setTree);
          refetchProducts?.();
        }
        setSyncStatus(s);
      } catch { /* silencioso */ }
    }
    tick();
    const interval = setInterval(tick, syncStatus?.status === 'running' ? 3000 : 30000);
    return () => { cancel = true; clearInterval(interval); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, syncStatus?.status, veWoo]);

  async function handleSyncWc() {
    if (!projectId) return;
    setSyncStarting(true);
    try {
      await startWcSync(projectId);
      const s = await getCurrentSyncStatus(projectId);
      setSyncStatus(s);
      toast({ title: 'Sincronización iniciada', description: 'Se está descargando WooCommerce…' });
    } catch (err: any) {
      // El servidor contesta 400 con code NO_CREDS («Credenciales WC no
      // configuradas»): el mensaje no lleva ni «NO_CREDS» ni «400», así que se
      // mira el code que trae el error del cliente (#1389).
      const msg = String(err?.message || '');
      const sinCredenciales = err?.data?.code === 'NO_CREDS' || msg.includes('NO_CREDS');
      toast({
        title: 'No se pudo iniciar',
        description: sinCredenciales
          ? 'Configura primero las credenciales en la pestaña WooCommerce'
          : msg || 'Error desconocido',
        variant: 'destructive',
      });
    } finally {
      setSyncStarting(false);
    }
  }

  // CRM-147: quick-add via ?new=1. Cuando el FAB navega aquí con ese param,
  // abrimos el modal de creación y limpiamos el query para no re-disparar.
  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditingProduct(null);
      if (general) toast({ title: 'Elige un campus', description: 'Un producto se crea en un campus: elígelo arriba.' });
      else setFormOpen(true);
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, general]);

  // Cargar árbol cuando cambia el proyecto
  useEffect(() => {
    if (!projectId) return;
    setTreeCargado(false);
    getTree(projectId)
      .then((t) => { setTree(t); setTreeFallo(false); })
      .catch(() => { setTree([]); setTreeFallo(true); })
      .finally(() => setTreeCargado(true));
  }, [projectId, treeIntento]);

  // IDs de la rama seleccionada (cat + descendientes)
  const selectedIds = useMemo(() => selectedCat ? collectDescendantIds(selectedCat) : null, [selectedCat]);

  // Filtrar productos
  // Los países de las otras webs del catálogo que tiene este campus (migración 346).
  const paisesCatalogo = useMemo(
    () => Array.from(new Set(products.map((p) => etiquetaCatalogo(p.pais_catalogo)).filter(Boolean))).sort(),
    [products],
  );

  const filteredProducts = useMemo(() => {
    let list = products;
    if (webFiltro) list = list.filter((p) => pasaFiltroCatalogo(p.pais_catalogo, webFiltro));
    if (general && campusFiltro) list = list.filter((p) => p.project_id === campusFiltro);
    // El producto guarda la madre en categoria_id y la hija en subcategoria_id:
    // al elegir una hija hay que mirar las dos, o la lista sale vacía (#1389).
    if (selectedIds) {
      list = list.filter((p) =>
        (p.categoria_id != null && selectedIds.has(p.categoria_id)) ||
        (p.subcategoria_id != null && selectedIds.has(p.subcategoria_id)));
    }
    if (statusFilter === 'active') list = list.filter((p) => p.active);
    else if (statusFilter === 'inactive') list = list.filter((p) => !p.active);
    if (productSearch) {
      const q = productSearch.toLowerCase();
      list = list.filter((p) =>
        p.nombre.toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.descripcion || '').toLowerCase().includes(q),
      );
    }
    return list;
  }, [products, selectedIds, statusFilter, productSearch, general, campusFiltro, webFiltro]);

  function openCreate() { setEditingProduct(null); setFormOpen(true); }
  function openEdit(product: any) { setEditingProduct(product); setFormOpen(true); }

  async function handleSubmit(data: any) {
    try {
      if (editingProduct) {
        await update(editingProduct.id, data);
        toast({ title: 'Producto actualizado', description: data.nombre || editingProduct.nombre });
      } else {
        await create(data);
        toast({ title: 'Producto creado', description: data.nombre });
      }
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
      throw err;
    }
  }

  async function handleDeactivate() {
    if (!deleteTarget || desactivando) return;
    setDesactivando(true);
    try {
      await deactivate(deleteTarget.id);
      toast({ title: 'Producto desactivado', description: deleteTarget.nombre });
      setDeleteTarget(null);
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    } finally {
      setDesactivando(false);
    }
  }

  if (!projectId && !general) {
    return <EmptyState icon={Package} title="Selecciona un proyecto" description="Elige un proyecto en el sidebar para ver sus productos." className="py-32" />;
  }

  const hasFilters = !!selectedCat || !!campusFiltro || !!productSearch || statusFilter !== 'active';

  return (
    <Pantalla>
      <ProductFormDialog open={formOpen} onClose={() => setFormOpen(false)} product={editingProduct} onSubmit={handleSubmit} />

      <Suspense fallback={null}>
        <ConfirmDialog
          open={!!deleteTarget}
          title="Desactivar producto"
          message={<>Vas a desactivar <strong>&quot;{deleteTarget?.nombre}&quot;</strong>. El producto dejará de estar visible pero no se eliminará.</>}
          confirmLabel="Desactivar"
          tone="destructive"
          onConfirm={handleDeactivate}
          loading={desactivando}
          onCancel={() => setDeleteTarget(null)}
        />
      </Suspense>

      <PageHeader
        title="Productos"
        subtitle={general
          ? `Catálogo de tus campus · ${filteredProducts.length} de ${products.length}. Para crear o sincronizar, elige un campus arriba.`
          : error ? activeProject.nombre : `${activeProject.nombre} · ${filteredProducts.length} de ${products.length}${selectedCat ? ` en «${selectedCat.nombre}»` : ''}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <VerRecorrido id="productos" listo={!loading} />
            {can('woocommerce.sync') && !general && (
            <button
              data-recorrido="productos-sincronizar"
              onClick={handleSyncWc}
              disabled={syncStarting || syncStatus?.status === 'running'}
              aria-label={syncStatus?.status === 'running' ? 'Sincronizando…' : 'Sincronizar WC'}
              className="flex items-center gap-1.5 h-8 px-2.5 rounded-[7px] text-sm font-medium text-muted-foreground whitespace-nowrap hover:bg-muted hover:text-foreground disabled:opacity-50"
              title="Sincronizar productos desde WooCommerce"
            >
              <ArrowsClockwise size={16} className={syncStatus?.status === 'running' ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">
                {syncStatus?.status === 'running' ? 'Sincronizando…' : 'Sincronizar WC'}
              </span>
            </button>
            )}
            {can('products.create') && !general && (
            <button
              data-recorrido="productos-nuevo"
              onClick={openCreate}
              // En el móvil es solo el «+»: así el lector de pantalla dice qué hace.
              aria-label="Nuevo producto"
              className="flex items-center gap-2 h-8 px-3 rounded-md bg-primary text-primary-foreground text-sm font-medium whitespace-nowrap hover:bg-primary/90"
            >
              <Plus size={16} /> <span className="hidden sm:inline">Nuevo producto</span>
            </button>
            )}
          </div>
        }
      />

      {/* Banner de progreso del sync WC */}
      {syncStatus?.status === 'running' && (
         <div className="border-b border-border bg-info-soft px-4 py-2.5 text-sm text-info-soft-foreground flex items-center gap-3 lg:px-6">
          <ArrowsClockwise size={18} className="animate-spin text-info" />
          <span>
            Sincronizando WooCommerce · <strong>{syncStatus.elapsed_seconds}s</strong> transcurridos
            {syncStatus.total_fetched ? ` · ${syncStatus.total_fetched} productos descargados` : ''}
          </span>
        </div>
      )}
      {syncStatus?.status === 'success' && syncStatus.finished_at && Date.now() - new Date(syncStatus.finished_at).getTime() < 60000 && (
        <div className="border-b border-border bg-success-soft px-4 py-2.5 text-sm text-success-soft-foreground lg:px-6">
          Sync OK · <strong>{syncStatus.total_fetched}</strong> productos
          ({syncStatus.total_created} nuevos, {syncStatus.total_updated} actualizados)
          en {syncStatus.elapsed_seconds}s
        </div>
      )}


      <div className={`grid border-b border-border bg-card ${sidebarOpen ? 'grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)]' : 'grid-cols-1'}`}>
        {/* Sidebar filtros */}
        {sidebarOpen && (
          <aside data-recorrido="productos-filtros" className="h-fit border-b border-border px-3 py-3 lg:sticky lg:top-14 lg:border-b-0 lg:border-r lg:pl-5" aria-label="Filtros del catálogo">
            <div className="flex items-center gap-2 px-1 pb-2 pt-1">
              <span className="font-medium text-sm flex-1">{general ? 'Campus' : 'Categorías'}</span>
              {hasFilters && (
                <button
                  onClick={() => { setSelectedCat(null); setCampusFiltro(null); setCatSearch(''); setProductSearch(''); setStatusFilter('active'); }}
                  className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1"
                  title="Limpiar todos los filtros"
                >
                  <X size={11} /> Limpiar
                </button>
              )}
            </div>

            {general ? (
              // Cada campus tiene su árbol de categorías: juntos no se pueden
              // mezclar, así que aquí se filtra por campus.
              <div className="p-1 max-h-[500px] overflow-y-auto" role="list" aria-label="Filtrar por campus">
                {[{ id: null as number | null, nombre: 'Todos', n: products.length }, ...campusDelCatalogo].map((c) => (
                  <div
                    key={c.id ?? 'todos'}
                    role="listitem"
                    onClick={() => setCampusFiltro(c.id)}
                    className={`flex items-center gap-1 py-1.5 px-3 rounded text-sm cursor-pointer ${
                      campusFiltro === c.id ? 'bg-muted text-foreground font-medium' : 'hover:bg-muted/50'
                    }`}
                  >
                    <span className="flex-1 truncate">{c.nombre}</span>
                    <span className="text-xs text-muted-foreground tabular-nums">{c.n}</span>
                  </div>
                ))}
              </div>
            ) : (<>
            <div className="p-2 border-b">
              <div className="flex items-center gap-2">
                <MagnifyingGlass size={12} className="text-muted-foreground" />
                <input
                  type="text"
                  value={catSearch}
                  onChange={(e) => setCatSearch(e.target.value)}
                  placeholder="Buscar categoría…"
                  aria-label="Buscar categoría"
                  className="h-8 flex-1 text-xs px-1 bg-transparent border-b focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div className="p-1 max-h-[500px] overflow-y-auto">
              <button
                type="button"
                aria-pressed={!selectedCat}
                className={`flex w-full min-h-8 items-center gap-1 py-1.5 px-3 rounded text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  !selectedCat ? 'bg-muted text-foreground font-medium' : 'hover:bg-muted/50'
                }`}
                onClick={() => setSelectedCat(null)}
              >
                <span className="flex-1">Todas</span>
                <span className={`text-xs tabular-nums ${!selectedCat ? '' : 'text-muted-foreground'}`}>{products.length}</span>
              </button>
              <ArbolDeCategorias
                nodos={tree}
                selectedId={selectedCat?.id ?? null}
                onSelect={setSelectedCat}
                search={catSearch}
              />
              {treeFallo && (
                <div role="alert" className="text-xs text-foreground p-4 text-center">
                  No se han podido cargar las categorías.
                  <button type="button" onClick={() => setTreeIntento((n) => n + 1)} className="mt-2 inline-flex h-8 items-center rounded-[7px] px-2.5 font-medium text-primary hover:bg-muted">Reintentar</button>
                </div>
              )}
              {!treeCargado && !treeFallo && (
                <p className="text-xs text-muted-foreground p-4 text-center" aria-busy="true">Cargando categorías…</p>
              )}
              {treeCargado && tree.length === 0 && !treeFallo && (
                <div className="text-xs text-muted-foreground p-4 text-center">
                  Sin categorías.<br />
                  Sincroniza WC desde<br />
                  <a href={`${(import.meta.env.BASE_URL || '/crm/').replace(/\/$/, '')}/productos/categorias`} className="text-primary hover:underline">Configuración</a>.
                </div>
              )}
            </div>
            </>)}

            <div className="p-3 border-t space-y-2">
              <div className="text-xs text-muted-foreground">Estado</div>
              <div className="flex gap-1">
                {(['all', 'active', 'inactive'] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`flex-1 text-xs py-1 rounded ${statusFilter === s ? 'bg-muted text-foreground font-medium' : 'hover:bg-muted text-muted-foreground'}`}
                  >
                    {s === 'all' ? 'Todos' : s === 'active' ? 'Activos' : 'Inactivos'}
                  </button>
                ))}
              </div>
            </div>
          </aside>
        )}

        {/* Listado de productos */}
        <main className="min-w-0">
          <div data-recorrido="productos-buscar" className="flex items-center gap-2 border-b border-border px-4 py-2.5 lg:px-6">
            <div className="flex-1 relative">
              <MagnifyingGlass size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Buscar por nombre, SKU o descripción…"
                aria-label="Buscar producto"
                className="w-full h-9 pl-9 pr-3 rounded-md border bg-card text-sm focus:outline-none focus:border-primary"
              />
            </div>
            {paisesCatalogo.length > 0 && (
              <select
                aria-label="Web del catálogo"
                value={webFiltro}
                onChange={(e) => setWebFiltro(e.target.value)}
                className="h-9 px-3 rounded-md border bg-card text-sm"
              >
                <option value="">Todas las webs</option>
                <option value={CATALOGO_GENERAL}>Web principal (sin país)</option>
                {paisesCatalogo.map((c) => <option key={c} value={c}>{c} · {nombreDelPais(c)}</option>)}
              </select>
            )}
            {/* Junto al buscador, como en ISEIE: en la barra de arriba no cabía
                y partía los botones en dos líneas (#1389). */}
            <button
              type="button"
              onClick={() => setSidebarOpen((o) => !o)}
              aria-label={sidebarOpen ? 'Ocultar filtros' : 'Filtros'}
              className="flex items-center gap-1.5 h-9 px-2.5 rounded-[7px] text-sm font-medium text-muted-foreground whitespace-nowrap hover:bg-muted hover:text-foreground"
            >
              <Funnel size={16} weight={sidebarOpen ? 'fill' : 'regular'} />
              <span className="hidden sm:inline">{sidebarOpen ? 'Ocultar filtros' : 'Filtros'}</span>
            </button>
            <div className="flex items-center gap-1 p-0.5 rounded-md border bg-card">
              <button
                type="button"
                onClick={() => setView('grid')}
                title="Vista de cuadrícula"
                aria-label="Vista de cuadrícula"
                aria-pressed={view === 'grid'}
                className={`p-1.5 rounded transition-colors ${view === 'grid' ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              >
                <SquaresFour size={14} weight={view === 'grid' ? 'fill' : 'regular'} />
              </button>
              <button
                type="button"
                onClick={() => setView('list')}
                title="Vista de lista"
                aria-label="Vista de lista"
                aria-pressed={view === 'list'}
                className={`p-1.5 rounded transition-colors ${view === 'list' ? 'bg-muted text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
              >
                <ListIcon size={14} />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 px-4 py-4 lg:px-6">
              {[1, 2, 3, 4, 5, 6].map((i) => <SkeletonCard key={i} />)}
            </div>
          ) : error ? (
            <div role="alert">
              <EmptyState
                icon={Package}
                title="No se ha podido cargar el catálogo"
                description={`El servidor ha respondido con un error (${error}). No es que el campus esté vacío.`}
                action={<button type="button" onClick={() => refetchProducts?.()} className="inline-flex h-9 items-center rounded-[7px] px-3 text-sm font-medium text-primary hover:bg-muted">Reintentar</button>}
              />
            </div>
          ) : filteredProducts.length === 0 ? (
            <EmptyState
              icon={Package}
              title={hasFilters ? 'Sin resultados con esos filtros' : general ? 'No hay productos en tus campus' : 'No hay productos en este proyecto'}
              description={hasFilters ? 'Prueba a limpiar los filtros o cambiar la categoría.' : 'Crea tu primer producto para empezar a gestionar el catálogo.'}
              action={hasFilters ? (
                <button
                  onClick={() => { setSelectedCat(null); setCampusFiltro(null); setProductSearch(''); setStatusFilter('active'); }}
                  className="text-primary text-sm hover:underline"
                >
                  Limpiar filtros
                </button>
              ) : can('products.create') && !general ? (
                <button
                  onClick={openCreate}
                  className="flex items-center gap-2 h-8 px-3 rounded-md border border-border text-sm font-medium hover:bg-muted"
                >
                  <Plus size={16} /> Crear primer producto
                </button>
              ) : null}
            />
          ) : view === 'list' ? (
            <div data-recorrido="productos-lista" className="divide-y divide-border" role="list" aria-label="Productos">
              {filteredProducts.map((product: any) => (
                <div key={product.id} role="listitem" className={`flex items-center gap-2 pr-3 hover:bg-muted/40 transition-colors lg:pr-5 ${!product.active ? 'opacity-60' : ''}`}>
                  <Link to={`/productos/${product.id}`} className="flex flex-1 min-w-0 items-center gap-3 px-4 py-3 lg:px-6">
                    <div className="w-10 h-10 rounded-md bg-muted overflow-hidden flex items-center justify-center flex-shrink-0">
                      {product.image_url_signed
                        ? <img src={product.image_url_signed} alt={product.nombre} className="w-full h-full object-cover" />
                        : <Package size={18} className="text-muted-foreground/60" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm truncate flex items-center gap-1.5">
                        <h3 className="truncate text-sm font-medium" title={product.nombre}>{product.nombre}</h3>
                        {etiquetaCatalogo(product.pais_catalogo) && (
                          <span className="flex-shrink-0 text-[11px] font-medium text-info-soft-foreground bg-info-soft px-1.5 py-px rounded-full">
                            {etiquetaCatalogo(product.pais_catalogo)}
                          </span>
                        )}
                        {!product.active && (
                          <span className="flex-shrink-0 text-[11px] font-medium text-muted-foreground bg-muted px-1.5 py-px rounded-full">Inactivo</span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-xs text-muted-foreground">
                        {[product.sku, product.subcategoria_nombre || product.categoria_nombre, product.modalidad].filter(Boolean).map((t) => `${t} · `).join('')}
                        {general && product.proyecto_nombre && (
                          <span aria-label={`Campus: ${product.proyecto_nombre}`}>{product.proyecto_nombre} · </span>
                        )}
                        <span className={product.has_dossier ? 'text-primary' : undefined}>
                          {product.has_dossier ? `Dossier v${product.dossier_version}` : 'Sin dossier'}
                        </span>
                      </div>
                    </div>
                    <div className={`text-sm tabular-nums whitespace-nowrap ${precioDe(product) === '—' ? 'text-muted-foreground' : 'font-semibold'}`}>{precioDe(product) === '—' ? 'Sin precio' : precioDe(product)}</div>
                  </Link>
                  {can('products.edit') && (
                    <button
                      data-recorrido="productos-acciones"
                      type="button"
                      onClick={() => openEdit(product)}
                      aria-label={`Editar ${product.nombre}`}
                      title="Editar"
                      className="p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                    >
                      <PencilSimple size={15} />
                    </button>
                  )}
                  {can('products.delete') && product.active && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(product)}
                      aria-label={`Desactivar ${product.nombre}`}
                      title="Desactivar"
                      className="p-2 rounded-md text-muted-foreground hover:bg-destructive-soft hover:text-destructive transition-colors"
                    >
                      <Trash size={15} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div data-recorrido="productos-lista" className={`grid grid-cols-1 sm:grid-cols-2 gap-4 px-4 py-4 lg:px-6 ${sidebarOpen ? 'xl:grid-cols-3' : 'lg:grid-cols-3 xl:grid-cols-4'}`}>
              {filteredProducts.map((product: any) => (
                <div
                  key={product.id}
                  className={`bg-card p-4 rounded-lg border border-border hover:border-primary/40 transition-colors flex flex-col gap-2 ${!product.active ? 'opacity-70' : ''}`}
                >
                  {/* Como en ISEIE: la tarjeta lleva a la ficha (antes solo se
                      llegaba por «Dossier vN», que además no salía nunca), y los
                      botones de abajo quedan fuera del enlace (#1389). */}
                  <Link to={`/productos/${product.id}`} className="flex flex-col gap-2 flex-1">
                    <div className="aspect-video rounded-md bg-muted overflow-hidden flex items-center justify-center">
                      {product.image_url_signed ? (
                        <img src={product.image_url_signed} alt={product.nombre} className="w-full h-full object-cover" />
                      ) : (
                        <Package size={32} className="text-muted-foreground/50" />
                      )}
                    </div>
                    <div className="flex items-start justify-between gap-2 mt-1">
                      <h3 title={product.nombre} className="font-semibold text-sm leading-tight line-clamp-2 min-w-0 flex-1">{product.nombre}</h3>
                      {etiquetaCatalogo(product.pais_catalogo) && (
                        <span
                          title={`De la web de ${nombreDelPais(product.pais_catalogo)}`}
                          className="flex-shrink-0 text-[11px] font-medium text-info-soft-foreground bg-info-soft px-1.5 py-px rounded-full"
                        >
                          {etiquetaCatalogo(product.pais_catalogo)}
                        </span>
                      )}
                      {!product.active && (
                        <span className="flex-shrink-0 text-[11px] font-medium text-muted-foreground bg-muted px-1.5 py-px rounded-full">Inactivo</span>
                      )}
                    </div>
                    {general && product.proyecto_nombre && (
                      <p className="text-xs text-muted-foreground truncate" aria-label={`Campus: ${product.proyecto_nombre}`}>
                        Campus · {product.proyecto_nombre}
                      </p>
                    )}
                    {product.sku && (
                      <div className="text-xs text-muted-foreground inline-flex items-center gap-1">
                        <Tag size={11} /> {product.sku}
                      </div>
                    )}
                    {(product.subcategoria_nombre || product.categoria_nombre) && (
                      <div className="text-xs text-muted-foreground inline-flex items-center gap-1 truncate">
                        <FolderSimple size={11} /> {product.subcategoria_nombre || product.categoria_nombre}
                      </div>
                    )}
                    <div className={`text-xs inline-flex items-center gap-1 ${product.has_dossier ? 'text-primary font-medium' : 'text-muted-foreground'}`}>
                      <FileText size={11} />
                      {product.has_dossier ? `Dossier v${product.dossier_version}` : 'Sin dossier'}
                    </div>
                    <div className="flex items-center justify-between text-xs mt-auto pt-2 border-t border-border">
                      <span className="font-semibold text-foreground tabular-nums text-sm">{precioDe(product)}</span>
                      {product.modalidad && (
                        <span className="text-xs text-muted-foreground">{conMayuscula(product.modalidad)}</span>
                      )}
                    </div>
                  </Link>

                  {(can('products.edit') || (can('products.delete') && product.active)) && (
                    <div data-recorrido="productos-acciones" className="flex gap-2 pt-2 border-t border-border">
                      {can('products.edit') && (
                        <button
                          type="button"
                          onClick={() => openEdit(product)}
                          aria-label={`Editar ${product.nombre}`}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 h-8 rounded-md border bg-card text-xs font-medium hover:bg-muted"
                        >
                          <PencilSimple size={13} /> Editar
                        </button>
                      )}
                      {can('products.delete') && product.active && (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(product)}
                          aria-label={`Desactivar ${product.nombre}`}
                          title="Desactivar"
                          className="inline-flex items-center justify-center h-8 px-2.5 rounded-md border text-muted-foreground hover:bg-destructive-soft hover:text-destructive"
                        >
                          <Trash size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </Pantalla>
  );
}
