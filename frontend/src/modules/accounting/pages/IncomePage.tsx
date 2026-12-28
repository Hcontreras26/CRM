import { useEffect, useState, lazy, Suspense, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import client from '@/shared/api/client';
import { useProjectContext } from '@/contexts/ProjectContext';
import PageHeader from '@/shared/components/ui/PageHeader';
import KpiCard from '@/shared/components/ui/KpiCard';
import EmptyState from '@/shared/components/ui/EmptyState';
import SkeletonTable from '@/shared/components/ui/SkeletonTable';
import { CurrencyEur, WarningCircle, Receipt, CheckCircle, Plus, CaretDown, User, Users, Robot } from '@phosphor-icons/react';
import usePermission from '@/shared/hooks/usePermission';
import { formatDate } from '@/shared/lib/format';
// Los nombres de curso guardados antes del #234 llevan «&amp;»: se enseñan con la letra.
import { decodificarEntidades } from '@/shared/lib/entidadesHtml';
// Las metas son mensuales: el mes que toque segun el filtro de fechas. Misma
// funcion que usa SalesPage, para que las dos pantallas digan el mismo mes.
import { mesDe } from '@/modules/sales/components/FiltroPeriodo';
import RangoRapido, { rangoDe } from '@/shared/components/ui/RangoRapido';
import { esProyectoIA } from '@/shared/lib/proyectosIA';
import useUrlFilters from '@/shared/hooks/useUrlFilters';
import useAmbitoEnUrl from '@/shared/hooks/useAmbitoEnUrl';
import { enteroDeUrl, fechaDeUrl, repartoDeUrl } from '@/modules/sales/lib/filtrosEnUrl';

// Los filtros de la pantalla, en la dirección (#1194): recargar, volver atrás
// desde la ficha de una venta o pasar el enlace los conserva. Lo que vale lo de
// siempre no se escribe. Fuera del componente: `useUrlFilters` pide un objeto estable.
// Las fechas: sin `desde`/`hasta` en la dirección, las de siempre (este mes, o
// el año en curso en un proyecto IA). Borrar una a mano es «sin fecha» y se
// escribe `SIN_FECHA`: si se quitara de la dirección volvería la de siempre.
const FILTROS = { desde: '', hasta: '', gestora: '', curso: '', reparto: 'todas' };
const SIN_FECHA = 'no';
const fechaDeLaDireccion = (valor: string, porDefecto: string) => (
  valor === SIN_FECHA ? '' : (fechaDeUrl(valor) || porDefecto)
);
// El recorrido guiado de la pantalla (#941). Sustituye a «Tutoriales», que abría
// una ventana con texto: ahora se señala, paso a paso, lo que se tiene delante.
import VerRecorrido from '@/shared/components/ui/VerRecorrido';

const RegisterSaleDialog = lazy(() => import('@/modules/sales/components/RegisterSaleDialog'));
import AccionesCobroVenta from '@/modules/links-pago/components/AccionesCobroVenta';
const TopProductsCard = lazy(() => import('@/modules/sales/components/TopProductsCard'));
const MyGoalCard = lazy(() => import('@/modules/sales/components/MyGoalCard'));
const GestoresStatsTable = lazy(() => import('@/modules/sales/components/GestoresStatsTable'));

function fmt(n) {
  return new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(n || 0));
}
const PER_PAGE = 50;

/*
  Los atajos de fecha.

  `toISOString()` NO sirve aqui: pasa a UTC, y en España a partir de las 22:00
  «hoy» se convierte en mañana. Un atajo que enseña el dia equivocado por la
  noche es peor que no tenerlo, asi que la fecha se arma con los numeros locales.
*/
/* `iso` y `lunesDe` se fueron con los atajos: ahora los calcula `RangoRapido`,
   que es quien pinta los botones. `sumaDias` se queda porque la usa el resto de
   la pantalla. */
const sumaDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };





/*
  El estado de pago de una fila, calculado.

  `estado_pago` NO existe en el backend: la columna Estado salia como una
  pastilla naranja vacia. Se calcula de lo pagado contra el total, que es lo
  que significaba.
*/
function estadoDe(total: unknown, pagado: unknown): 'pagado' | 'parcial' | 'pendiente' {
  const t = Number(total || 0), p = Number(pagado || 0);
  if (t > 0 && p >= t - 0.005) return 'pagado';
  if (p > 0) return 'parcial';
  return 'pendiente';
}

/* La etiqueta de cada fila de la lista: lo que es, no solo lo que vale. */
function Tipo({ tipo, compartida }: { tipo: string; compartida?: boolean }) {
  const base = 'inline-block px-1.5 py-0.5 rounded text-[9px] font-bold whitespace-nowrap';
  const etiqueta = tipo === 'cuota'
    ? <span className={`${base} bg-info-soft text-info-soft-foreground`}>CUOTA</span>
    : tipo === 'parte'
      ? <span className={`${base} bg-muted text-muted-foreground`}>MISMA VENTA</span>
      : <span className={`${base} bg-success-soft text-success-soft-foreground`}>VENTA</span>;
  if (!compartida) return etiqueta;
  // Atendida entre dos gestoras: cada una cuenta su parte. Se dice aqui para
  // que un 2,5 en el equipo no parezca un error de la pantalla.
  return (
    <span className="inline-flex items-center gap-1">
      {etiqueta}
      <span
        className={`${base} bg-primary/10 text-primary`}
        title="Venta repartida entre dos gestoras. Cada una suma su parte."
      >
        COMPARTIDO
      </span>
    </span>
  );
}

export default function IncomePage({ title = 'Ingresos', subtitlePrefix = 'Todas las ventas registradas' }) {
  const navigate = useNavigate();
  const { activeProject, activeIssuer, activeIssuerId, projects, switchProject, switchIssuer } = useProjectContext();
  // El ambito: un proyecto, una sociedad entera o todos.
  //
  // OJO CON EL -1: «Todos los proyectos» es el id -1, un valor interno del CRM.
  // Con `if (activeProject?.id)` colaba —menos uno es un numero verdadero— y se
  // pedia el proyecto numero MENOS UNO, que no existe: la pantalla salia vacia
  // y parecia que faltaban ventas.
  const projectIdParam = activeProject?.id && activeProject.id !== -1 ? activeProject.id : null;

  /**
   * En un proyecto IA esta pantalla enseña MENOS.
   *
   * Un proyecto IA no tiene equipo comercial: nadie vende, la gente se
   * suscribe sola y los cobros entran de Stripe o de su propia base. Con la
   * pantalla entera se veia «Mi meta del mes» a cero, «Equipo de ventas — 0
   * gestores», un filtro de gestoras vacio y un boton de registrar ventas a
   * mano que nadie va a pulsar.
   *
   * Media pantalla para decir que no hay nadie, y lo que si importa --cuanto
   * entro y de quien-- debajo de todo eso.
   *
   * No se esconde por ser IA porque si: se esconde lo que en un proyecto sin
   * equipo NO PUEDE tener contenido nunca.
   */
  // Lo del #44, solo en pruebas (`shared/lib/proyectosIA`).
  const esIA = esProyectoIA(activeProject);

  // El periodo con el que abre un proyecto IA es el año en curso (ver más
  // abajo). Antes se ajustaba con un efecto, una vez por proyecto; ahora es el
  // valor por defecto de la dirección: un enlace con fechas las respeta.
  const issuerIdParam = activeIssuerId ?? null;
  // La lista y el filtro de gestoras y el «Equipo de ventas»: por permiso y alcance
  // (25/11/2026), no por rol: soporte tiene Ingresos y no le salían.
  const { can, veGestoras } = usePermission();
  const isAdmin = veGestoras && can('ventas.view_equipo');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [registerOpen, setRegisterOpen] = useState(false);
  // LOS TRES TIPOS DE VENTA, en el boton.
  //
  // Van AQUI y no solo en /ventas: esta es la pantalla que se usa --Finanzas >
  // Ventas--, y son dos componentes distintos con el mismo nombre. Ponerlo solo
  // en el otro fue como no ponerlo.
  const puedeSinGestora = can('conversions.sin_gestora');
  const puedeDeOtra = can('leads.assign');
  const [modoVenta, setModoVenta] = useState<'existing' | 'otra_gestora' | 'sin_gestora'>('existing');
  const [menuVenta, setMenuVenta] = useState(false);
  // Pulsar fuera lo cierra. Con un clic en el documento y no con una capa
  // `fixed` encima: en la cabecera (#79 punto 3) el `backdrop-blur` del Topbar
  // encierra esa capa en la propia cabecera y el resto de la pantalla no la toca.
  const menuVentaRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menuVenta) return undefined;
    function fuera(e: MouseEvent) {
      if (!menuVentaRef.current?.contains(e.target as Node)) setMenuVenta(false);
    }
    // Escape lo cierra y deja el foco en su botón (QA de la #1413): antes solo se cerraba con el ratón.
    function tecla(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      setMenuVenta(false);
      menuVentaRef.current?.querySelector<HTMLElement>('button[aria-haspopup]')?.focus();
    }
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [menuVenta]);
  function abrirVenta(modo: 'existing' | 'otra_gestora' | 'sin_gestora') {
    setModoVenta(modo);
    setMenuVenta(false);
    setRegisterOpen(true);
  }
  const [reloadKey, setReloadKey] = useState(0);
  // El servidor no ha respondido: no es lo mismo que «sin ventas» (QA de la #1413).
  const [fallo, setFallo] = useState(false);
  // Un valor de la dirección que no se entiende se ignora (`filtrosEnUrl`).
  const [filtros, setFiltros] = useUrlFilters(FILTROS);
  useAmbitoEnUrl();
  const [gestores, setGestores] = useState([]);
  const [gestoresCargadas, setGestoresCargadas] = useState(false);
  const [cursos, setCursos] = useState([]);
  const [cursosCargados, setCursosCargados] = useState(false);
  // La gestora de la dirección: solo para quien ve las del equipo, y solo si
  // está en su lista (cuando ya ha llegado). Aun así el servidor la recorta a
  // su alcance: una gestora nunca ve lo de otra aunque el enlace la nombre.
  const gestoraUrl = enteroDeUrl(filtros.gestora);
  const viewUserId = isAdmin && gestoraUrl
    && (!gestoresCargadas || gestores.some((g: { user_id: number }) => Number(g.user_id) === gestoraUrl))
    ? String(gestoraUrl) : 'all';
  const setViewUserId = (v: string) => setFiltros({ gestora: v === 'all' ? '' : v });
  // El curso, igual: si ya está la lista y no aparece, no se filtra por él.
  const filterCurso = filtros.curso && (!cursosCargados || (cursos as string[]).includes(filtros.curso))
    ? filtros.curso : 'all';
  const setFilterCurso = (v: string) => setFiltros({ curso: v === 'all' ? '' : v });
  // Todas · Solo compartidas · Solo enteras (#163): las ventas atendidas entre
  // dos gestoras, aparte. El servidor filtra; la parte de cada una no cambia.
  const filterCompartidas = repartoDeUrl(filtros.reparto);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totales, setTotales] = useState({
    importe: 0, pagado: 0, pendiente: 0, iva: 0,
    facturadas: 0, sinFactura: 0, noRequiereFactura: 0, pendientesDeFacturar: 0,
    facturasDeAntes: { n: 0, importe: 0 },
    facturadoEnPeriodo: { n: 0, importe: 0 },
    cobrosDelPeriodo: { matricula: { n: 0, importe: 0 }, cuotas: { n: 0, importe: 0 } }, facturasPorClase: { venta: { n: 0, importe: 0 }, cuota: { n: 0, importe: 0 }, parte: { n: 0, importe: 0 }, suelta: { n: 0, importe: 0 } }, porProyecto: [], cobradoDeMas: { n: 0, importe: 0 },
  });
  // Por defecto, ESTE MES. Diego: «por defecto es este mes». Sin fechas la
  // lista era el historico entero, y la etiqueta venta/cuota solo tiene sentido
  // con un periodo: asi la pantalla abre ya con la lista mezclada y etiquetada.
  /**
   * El periodo con el que abre.
   *
   * «Este mes» para un proyecto normal, que es lo que se mira a diario. Pero
   * en un proyecto IA los cobros se importan de golpe y pueden ser de meses
   * atras: Tarot tiene 23 ventas de enero a julio, asi que la pantalla abria
   * con seis ceros y parecia que no habia nada. El año en curso los enseña.
   */
  const hoy = new Date();
  const rangoPorDefecto = esIA ? { from: `${hoy.getFullYear()}-01-01`, to: rangoDe('hoy').to } : rangoDe('mes');
  const rango = {
    from: fechaDeLaDireccion(filtros.desde, rangoPorDefecto.from),
    to: fechaDeLaDireccion(filtros.hasta, rangoPorDefecto.to),
  };
  // Lo que es igual al periodo de siempre no se escribe; una fecha borrada, sí.
  const enDireccion = (valor: string, porDefecto: string) => (valor === porDefecto ? '' : (valor || SIN_FECHA));
  const setRango = (r: { from: string; to: string }) => setFiltros({
    desde: enDireccion(r.from, rangoPorDefecto.from),
    hasta: enDireccion(r.to, rangoPorDefecto.to),
  });
  // La lista de abajo con fechas puestas: ventas + cuotas facturadas, cada una
  // con su etiqueta. Sin fechas, la lista sigue siendo la de ventas.
  const [filas, setFilas] = useState<any[]>([]);
  const [totalFilas, setTotalFilas] = useState(0);
  // El desglose de las cuotas: cuales son y con que factura. Se pide al abrirlo
  // y no al cargar la pantalla, porque casi nunca hace falta.
  const [cuotas, setCuotas] = useState([]);
  const [verCuotas, setVerCuotas] = useState(false);
  const [cargandoCuotas, setCargandoCuotas] = useState(false);
  const effectiveResponsableId = isAdmin ? (viewUserId === 'all' ? null : Number(viewUserId)) : null;

  useEffect(() => {
    if (!isAdmin) return;
    client.get('/ventas/gestores-stats', { params: {
      ...(projectIdParam ? { projectId: projectIdParam } : {}),
      ...(issuerIdParam ? { issuerId: issuerIdParam } : {}),
      periodo: 'all' } })
      .then((r) => setGestores(r?.data?.gestores || []))
      .catch(() => setGestores([]))
      .finally(() => setGestoresCargadas(true));
  }, [projectIdParam, issuerIdParam, isAdmin, reloadKey]);

  useEffect(() => {
    const params: Record<string, any> = {};
    // Aqui tambien colaba el -1 de «todos los proyectos»: la lista de cursos
    // salia vacia y el filtro de curso no ofrecia nada que elegir.
    if (projectIdParam) params.projectId = projectIdParam;
    if (issuerIdParam) params.issuerId = issuerIdParam;
    if (effectiveResponsableId) params.responsableId = effectiveResponsableId;
    client.get('/conversions/productos', { params })
      .then((r) => setCursos(r?.data || []))
      .catch(() => setCursos([]))
      .finally(() => setCursosCargados(true));
  }, [projectIdParam, issuerIdParam, effectiveResponsableId, reloadKey]);

  // Cualquier cambio de filtro devuelve a la primera pagina, y tira el desglose
  // de cuotas: era el de las fechas de antes.
  useEffect(() => { setCuotas([]); setVerCuotas(false); },
    [projectIdParam, issuerIdParam, effectiveResponsableId, filterCompartidas, rango.from, rango.to]);
  useEffect(() => { setPage(1); }, [projectIdParam, issuerIdParam, effectiveResponsableId, filterCurso, filterCompartidas, rango.from, rango.to]);

  useEffect(() => {
    /**
     * LA RESPUESTA VIEJA NO PISA A LA NUEVA.
     *
     * Dos peticiones seguidas --cambiar de filtro, o el ajuste automatico del
     * periodo en los proyectos IA-- y la que sale primero puede volver
     * despues. Sin esto, la pantalla acababa enseñando el resultado del filtro
     * ANTERIOR: Tarot decia «0 ventas · 0,00 EUR» con el rango del año puesto
     * en la barra y 23 ventas en la base.
     *
     * Lo peor no es que falle: es que el numero que se queda es plausible, y
     * nadie sospecha de un cero.
     */
    let cancelado = false;
    (async () => {
      setLoading(true);
      setFallo(false);
      try {
        const params: Record<string, any> = { page, limit: PER_PAGE };
        if (projectIdParam) params.projectId = projectIdParam;
        if (issuerIdParam) params.issuerId = issuerIdParam;
        if (effectiveResponsableId) params.responsableId = effectiveResponsableId;
        if (filterCurso !== 'all') params.producto = filterCurso;
        if (filterCompartidas !== 'todas') params.compartidas = filterCompartidas;
        if (rango.from) params.from = rango.from;
        if (rango.to) params.to = rango.to;
        const res = await client.get('/conversions', { params });
        // Con fechas, la lista de abajo son ventas + cuotas facturadas del
        // periodo. Se pide aparte porque une dos tablas y pagina sobre la union.
        const conFechas = Boolean(rango.from && rango.to);
        // Aislada: si /filas falla, las tarjetas que /conversions ya trajo bien
        // se quedan; solo se vacia la lista. Antes un 500 aqui lo borraba todo.
        const resFilas = conFechas
          ? await client.get('/conversions/filas', { params }).catch(() => null) : null;
        if (cancelado) return;
        if (res.success) {
          setItems(res.data || []);
          setTotal(res.pagination?.total ?? (res.data || []).length);
          if (resFilas?.success) {
            const lista = resFilas.data || [];
            setFilas(lista);
            setTotalFilas(resFilas.pagination?.total ?? lista.length);
            // Pagina fuera de rango --se borro una fila y la lista bajo de 51 a 50
            // estando en la 2--: COUNT(*) OVER() da 0. Se vuelve a la primera.
            if (page > 1 && lista.length === 0) setPage(1);
          } else { setFilas([]); setTotalFilas(0); }
          // Los totales vienen del servidor sobre TODO el filtro; antes se
          // sumaban las filas cargadas y las tarjetas no cuadraban nunca.
          setTotales(res.totales || { importe: 0, pagado: 0, pendiente: 0, iva: 0, facturadas: 0, sinFactura: 0, noRequiereFactura: 0, pendientesDeFacturar: 0, facturasDeAntes: { n: 0, importe: 0 }, facturadoEnPeriodo: { n: 0, importe: 0 }, cobrosDelPeriodo: { matricula: { n: 0, importe: 0 }, cuotas: { n: 0, importe: 0 } }, facturasPorClase: { venta: { n: 0, importe: 0 }, cuota: { n: 0, importe: 0 }, parte: { n: 0, importe: 0 }, suelta: { n: 0, importe: 0 } }, porProyecto: [], cobradoDeMas: { n: 0, importe: 0 } });
        }
      } catch {
        if (cancelado) return;
        setFallo(true);
        setItems([]); setTotal(0); setFilas([]); setTotalFilas(0); setTotales({ importe: 0, pagado: 0, pendiente: 0, iva: 0, facturadas: 0, sinFactura: 0, noRequiereFactura: 0, pendientesDeFacturar: 0, facturasDeAntes: { n: 0, importe: 0 }, facturadoEnPeriodo: { n: 0, importe: 0 }, cobrosDelPeriodo: { matricula: { n: 0, importe: 0 }, cuotas: { n: 0, importe: 0 } }, facturasPorClase: { venta: { n: 0, importe: 0 }, cuota: { n: 0, importe: 0 }, parte: { n: 0, importe: 0 }, suelta: { n: 0, importe: 0 } }, porProyecto: [], cobradoDeMas: { n: 0, importe: 0 } });
      } finally { if (!cancelado) setLoading(false); }
    })();
    return () => { cancelado = true; };
  }, [projectIdParam, issuerIdParam, reloadKey, effectiveResponsableId, page, filterCurso, filterCompartidas, rango.from, rango.to]);

  async function abrirCuotas() {
    if (verCuotas) { setVerCuotas(false); return; }
    setVerCuotas(true);
    if (cuotas.length) return;
    setCargandoCuotas(true);
    try {
      const params: Record<string, any> = { from: rango.from, to: rango.to };
      if (projectIdParam) params.projectId = projectIdParam;
      if (issuerIdParam) params.issuerId = issuerIdParam;
      if (effectiveResponsableId) params.responsableId = effectiveResponsableId;
      // #163: el mismo «Reparto» que la lista y las tarjetas.
      if (filterCompartidas !== 'todas') params.compartidas = filterCompartidas;
      const r = await client.get('/conversions/cuotas', { params });
      setCuotas(r?.success ? (r.data || []) : []);
    } catch { setCuotas([]); }
    finally { setCargandoCuotas(false); }
  }

  const conFechas = Boolean(rango.from && rango.to);
  // Una sola forma de fila, venga de la lista de ventas o de la mezclada.
  const visibleItems = conFechas
    ? filas.map((f: any) => ({
        clave: `${f.tipo}-${f.clave_id}`, tipo: f.tipo, fecha: f.fecha, fecha_de_la_venta: f.fecha_de_la_venta,
        lead_id: f.lead_id, venta_id: f.venta_id, cliente: f.cliente, producto: f.producto,
        total: f.total, pagado: f.pagado, factura: f.factura, factura_no_requerida: f.factura_no_requerida,
        compartida: Boolean(f.compartida),
        estado: f.tipo === 'venta' ? estadoDe(f.total, f.pagado) : (Number(f.pagado) > 0 ? 'pagado' : 'pendiente'),
      }))
    : items.map((r: any) => ({
        clave: `venta-${r.id}`, tipo: 'venta', fecha: r.fecha_conversion || r.fecha_compra, fecha_de_la_venta: r.fecha_conversion,
        lead_id: r.lead_id, venta_id: r.id, cliente: r.lead_nombre, producto: r.producto_contratado,
        total: r.importe_total, pagado: r.importe_pagado, factura: null, factura_no_requerida: false,
        // Estaba a false a mano: sin fechas puestas, una venta repartida entre
        // dos gestoras salia como cualquier otra y parecia que el reparto no se
        // habia guardado. Con fechas si se veia, porque /filas si lo trae.
        compartida: Boolean(r.compartida),
        estado: estadoDe(r.importe_total, r.importe_pagado),
      }));
  const totalLista = conFechas ? totalFilas : total;
  const totalPages = Math.max(1, Math.ceil(totalLista / PER_PAGE));

  return (
    /* El margen de scroll de lo que señala el recorrido (#941): al ir a un paso
       que queda más arriba («Atrás») o a uno más alto que la pantalla (la lista),
       el recorrido lo sube hasta el borde y la barra fija de arriba le tapaba el
       principio (97 px en el PC, 236 px a 375 con los botones debajo). */
    <div className="space-y-5 pb-8 [&_[data-recorrido]]:scroll-mt-40 max-sm:[&_[data-recorrido]]:scroll-mt-64">
      <PageHeader
        title={title}
        /* Con una empresa elegida decia «en Todos los proyectos», que es
           justo lo contrario de lo que se esta mirando: son los campus de esa
           empresa y ninguno mas. */
        subtitle={`${subtitlePrefix}${
          activeIssuer ? ' en ' + activeIssuer.nombre + ' (todos sus campus)'
            : activeProject ? ' en ' + activeProject.nombre : ''}`}
        /* #79 punto 3: estos botones iban en un <div> suelto que caía DEBAJO del
           SubNav de Finanzas (dos barras). Ahora van como acciones del PageHeader,
           que las sube a la barra con el título. En Ventas el SubNav ya no sale
           (ver SIN_SUBMENU en FinanzasLayout) y «Análisis de ventas» se alcanza
           desde su enlace junto a los filtros (#1390). */
        actions={(
          <>
        {/* Como leer esta pantalla. Casi todas las dudas salen de comparar
            cifras que cuentan cosas distintas, asi que se explica aqui mismo,
            señalando cada parte (#941). Solo con el botón (CRM#1012). */}
        {!esIA && (<>
        {/* Ingresos es esta misma pantalla con otro título: su recorrido es el
            suyo, con su propia marca de «ya visto» (#941, Finanzas). */}
        {title === 'Ingresos'
          ? <VerRecorrido id="ingresos" listo={!loading} />
          : <VerRecorrido id="ventas" listo={!loading} />}
        </>)}
        {activeProject?.id && !esIA && ((puedeSinGestora || puedeDeOtra) ? (
          <div ref={menuVentaRef} data-recorrido="ventas-nueva" className="relative self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setMenuVenta((v) => !v)}
              aria-haspopup="menu"
              aria-expanded={menuVenta}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90"
            >
              <Plus size={14} weight="bold" />
              Nueva venta
              <CaretDown size={12} weight="bold" className={menuVenta ? 'rotate-180 transition-transform' : 'transition-transform'} />
            </button>
            {menuVenta && (
              <>
                <div role="menu" aria-label="Nueva venta" className="absolute right-0 z-20 mt-1 w-72 overflow-hidden rounded-md border border-border bg-card shadow-lg">
                  <button
                    type="button" role="menuitem" onClick={() => abrirVenta('existing')}
                    className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left hover:bg-muted"
                  >
                    <User size={16} className="mt-0.5 shrink-0 text-muted-foreground" />
                    <span>
                      <span className="block text-sm font-semibold">Venta propia</span>
                      <span className="block text-[11px] text-muted-foreground">La registras tú y cuenta para ti.</span>
                    </span>
                  </button>
                  {puedeDeOtra && (
                    <button
                      type="button" role="menuitem" onClick={() => abrirVenta('otra_gestora')}
                      className="flex w-full items-start gap-2.5 border-t border-border px-3 py-2.5 text-left hover:bg-muted"
                    >
                      <Users size={16} className="mt-0.5 shrink-0 text-muted-foreground" />
                      <span>
                        <span className="block text-sm font-semibold">Venta de otra gestora</span>
                        <span className="block text-[11px] text-muted-foreground">Eliges el prospecto y la venta queda de quien lo lleva.</span>
                      </span>
                    </button>
                  )}
                  {puedeSinGestora && (
                    <button
                      type="button" role="menuitem" onClick={() => abrirVenta('sin_gestora')}
                      className="flex w-full items-start gap-2.5 border-t border-border px-3 py-2.5 text-left hover:bg-muted"
                    >
                      <Robot size={16} className="mt-0.5 shrink-0 text-muted-foreground" />
                      <span>
                        <span className="block text-sm font-semibold">Venta automática (sin gestora)</span>
                        <span className="block text-[11px] text-muted-foreground">La registra la plataforma, de cero: no cuenta para ninguna gestora.</span>
                      </span>
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        ) : (
          <button
            type="button"
            data-recorrido="ventas-nueva"
            onClick={() => abrirVenta('existing')}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 self-start sm:self-auto"
          >
            <Plus size={14} weight="bold" />
            Nueva venta
          </button>
        ))}
          </>
        )}
      />

      <Suspense fallback={null}>
        <RegisterSaleDialog
          open={registerOpen}
          modoInicial={modoVenta}
          project={activeProject}
          onClose={() => setRegisterOpen(false)}
          onSaved={() => setReloadKey((k) => k + 1)}
        />
      </Suspense>

      {(
        <div data-recorrido="ventas-filtros" className="bg-card border border-border rounded-lg p-3 flex items-center gap-3 flex-wrap">
          {/*
            Empresa y proyecto, aquí dentro.

            «Todos los proyectos» ya existía, pero había que SALIR de la pantalla
            para activarlo (#100 · 2). Es el mismo estado que el de la barra
            lateral: cambiar aquí cambia allí, no son dos filtros distintos.

            SON DOS COSAS DISTINTAS Y SE VEN COMO TALES. Diego: «tiene que
            diferenciar qué empresa y por proyecto, no puede ser todos juntos de
            todos». Una lista plana con las diez marcas mezcladas no dice cuál
            pertenece a quién, y con CEDIA elegida ofrecía además los proyectos
            que NO son de CEDIA. Ahora hay un grupo de empresas —cada una con
            sus campus sumados— y los proyectos van agrupados bajo la suya, así
            que se ve de un vistazo de quién es cada uno.
          */}
          {projects.length > 1 && (() => {
            // Las empresas salen de los propios proyectos: cada uno dice a cuál
            // pertenece. No hace falta pedirlas aparte.
            const empresas = [];
            const porEmpresa = new Map();
            const sueltos = [];
            for (const p of projects) {
              const id = p.sociedad_emisora_id;
              if (!id) { sueltos.push(p); continue; }
              if (!porEmpresa.has(id)) {
                porEmpresa.set(id, []);
                empresas.push({ id, nombre: p.sociedad_nombre || `Empresa ${id}` });
              }
              porEmpresa.get(id).push(p);
            }
            // Qué está elegido AHORA: la empresa manda sobre el proyecto, que es
            // como funciona el estado por debajo.
            const valor = activeIssuerId ? `soc:${activeIssuerId}`
              : (activeProject?.id === -1 || !activeProject?.id) ? 'all'
              : `proj:${activeProject.id}`;
            return (
              <span className="inline-flex flex-wrap items-center gap-2">
                <label className="text-xs font-semibold text-muted-foreground" htmlFor="ingresos-ambito">Empresa o proyecto:</label>
                <select
                  id="ingresos-ambito"
                  value={valor}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'all') switchProject(-1);
                    else if (v.startsWith('soc:')) switchIssuer(Number(v.slice(4)));
                    else switchProject(Number(v.slice(5)));
                  }}
                  className="h-9 px-3 rounded-md border border-border bg-card text-sm font-medium min-w-[220px] max-w-[300px]"
                >
                  <option value="all">— Todos los proyectos —</option>
                  {empresas.length > 0 && (
                    <optgroup label="Empresas (todos sus campus)">
                      {empresas.map((e) => (
                        <option key={`soc:${e.id}`} value={`soc:${e.id}`}>
                          {e.nombre} · {porEmpresa.get(e.id).length}{' '}
                          {porEmpresa.get(e.id).length === 1 ? 'campus' : 'campus'}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {empresas.map((e) => (
                    <optgroup key={`g:${e.id}`} label={`Proyectos de ${e.nombre}`}>
                      {porEmpresa.get(e.id).map((p) => (
                        <option key={p.id} value={`proj:${p.id}`}>{p.nombre}</option>
                      ))}
                    </optgroup>
                  ))}
                  {sueltos.length > 0 && (
                    <optgroup label="Sin empresa asignada">
                      {sueltos.map((p) => (
                        <option key={p.id} value={`proj:${p.id}`}>{p.nombre}</option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </span>
            );
          })()}
          {isAdmin && gestores.length > 0 && (
            <span className="inline-flex flex-wrap items-center gap-2">
              <label className="text-xs font-semibold text-muted-foreground" htmlFor="ingresos-gestora">Ver ventas de:</label>
              <select
                id="ingresos-gestora"
                value={viewUserId}
                onChange={(e) => setViewUserId(e.target.value)}
                className="h-9 px-3 rounded-md border border-border bg-card text-sm font-medium min-w-[200px]"
              >
                <option value="all">— Todas (vista general) —</option>
                {gestores.map((g) => (
                  <option key={g.user_id} value={g.user_id}>
                    {g.nombre} · {g.role} ({g.ventas} venta{g.ventas === 1 ? '' : 's'})
                  </option>
                ))}
              </select>
            </span>
          )}
          {cursos.length > 1 && (
            <span className="inline-flex flex-wrap items-center gap-2">
              <label className="text-xs font-semibold text-muted-foreground" htmlFor="ingresos-curso">Curso:</label>
              <select
                id="ingresos-curso"
                value={filterCurso}
                onChange={(e) => setFilterCurso(e.target.value)}
                className="h-9 px-3 rounded-md border border-border bg-card text-sm font-medium min-w-[200px] max-w-[320px]"
              >
                <option value="all">— Todos los cursos —</option>
                {cursos.map((c) => <option key={c} value={c}>{decodificarEntidades(c)}</option>)}
              </select>
            </span>
          )}
          {/* Etiqueta y desplegable juntos (UX 28/11, #1269): sueltos, al
              partirse la fila «Reparto:» se quedaba al final de una y el
              desplegable saltaba a la siguiente. */}
          <span className="inline-flex items-center gap-2">
            <label className="text-xs font-semibold text-muted-foreground" htmlFor="filtro-compartidas">Reparto:</label>
            <select
              id="filtro-compartidas"
              value={filterCompartidas}
              onChange={(e) => setFiltros({ reparto: e.target.value })}
              className="h-9 px-3 rounded-md border border-border bg-card text-sm font-medium"
            >
              <option value="todas">Todas</option>
              <option value="solo">Solo compartidas</option>
              <option value="enteras">Solo de una gestora</option>
            </select>
          </span>
          {/* Aqui habia OTRO RangoRapido, ademas del de la fila «Rápido:»: salian
              dos filas de «Hoy · Ayer · …» en Ingresos y en Ventas, que es esta
              misma pantalla (#223, #234). Queda el de su fila. */}
          {/* Igual que «Reparto:» (#1269): cada etiqueta con su control. Sueltas, en
              el móvil «Ver ventas de:» y «Desde:» se quedaban al final de una fila
              y su desplegable o su fecha saltaban a la siguiente (QA de #1240). */}
          <span className="inline-flex items-center gap-2">
            <label className="text-xs font-semibold text-muted-foreground" htmlFor="ingresos-desde">Desde:</label>
            <input id="ingresos-desde" type="date" value={rango.from} onChange={(e) => setRango({ ...rango, from: e.target.value })}
              className="h-9 px-2 rounded-md border border-border bg-card text-sm" />
          </span>
          <span className="inline-flex items-center gap-2">
            <label className="text-xs font-semibold text-muted-foreground" htmlFor="ingresos-hasta">Hasta:</label>
            <input id="ingresos-hasta" type="date" value={rango.to} onChange={(e) => setRango({ ...rango, to: e.target.value })}
              className="h-9 px-2 rounded-md border border-border bg-card text-sm" />
          </span>
          {(viewUserId !== 'all' || filterCurso !== 'all' || filterCompartidas !== 'todas' || rango.from !== rangoPorDefecto.from || rango.to !== rangoPorDefecto.to) && (
            // Limpia también la dirección (el campus no: ese se cambia arriba).
            <button type="button" onClick={() => setFiltros.reset()} className="text-[11px] text-primary hover:underline">
              Quitar filtros
            </button>
          )}
          {/* «Análisis de ventas» y «Sin formación» (#41) bajan de la cabecera a
              los filtros (#1390): con ellos arriba los botones caían en dos filas.
              No están en el menú lateral; desde aquí se llega a un clic. */}
          {!esIA && (
            <nav aria-label="Otras vistas de las ventas" className="ml-auto inline-flex items-center gap-3 text-sm font-semibold">
              <Link to="/finanzas/ventas-analisis" className="inline-flex items-center min-h-8 text-primary hover:underline">Análisis de ventas</Link>
              {/* Solo quien ve las ventas del equipo: al resto le daría «No tienes acceso». */}
              {can('ventas.view_equipo') && (
                <Link to="/finanzas/ventas-sin-formacion" className="inline-flex items-center min-h-8 text-primary hover:underline">Ventas sin formación</Link>
              )}
            </nav>
          )}

          {/* Atajos. Van en su propia fila y ocupando el ancho para que no
              queden escondidos al final de una fila larga de filtros. */}
          <div className="basis-full flex flex-wrap items-center gap-1.5 pt-1">
            <span className="text-xs font-semibold text-muted-foreground mr-0.5">Rápido:</span>
            {/* El componente compartido. Antes esta pantalla tenia su propia
                copia de los seis atajos, con las mismas cuentas escritas otra
                vez: tres copias en el CRM era lo que el ticket pedia evitar. */}
            <RangoRapido valor={rango} alElegir={setRango} />
          </div>
        </div>
      )}

      {/* Seis en fila solo desde 1536 px: a 1280, con el menú abierto, las cifras
          («14.005,00 €») se cortaban (Diego, 03/12). Y en el móvil, una por fila:
          a 375 px, en dos columnas, «87.600,00 €» se salía de la tarjeta. */}
      <div data-recorrido="ventas-tarjetas" className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 gap-3">
        <KpiCard
          icon={Receipt}
          iconBg="bg-info-soft text-info-soft-foreground"
          label="Ventas"
          numericValue={total}
        />
        {/* Las mensualidades. Diego: «tienes que poner ventas, mensualidades
            cobradas o cuotas cobradas».

            Es dinero que entra este mes de algo que YA estaba vendido, asi que
            no es una venta nueva y no puede sumarse con ellas. Solo tiene
            sentido con un periodo elegido: sin fechas, «cobrado en estas
            fechas» no significa nada. */}
        {/* En IA no se facturan cuotas: son suscripciones que cobra Stripe. */}
        {(rango.from && rango.to) && !esIA && (
          <div data-recorrido="ventas-cuotas-facturadas" title={`Facturas con etiqueta CUOTA emitidas en estas fechas: las mismas que se ven en Facturación con este filtro`}>
            <KpiCard
              icon={Receipt}
              iconBg="bg-info-soft text-info-soft-foreground"
              label="Cuotas facturadas"
              numericValue={totales.facturasPorClase.cuota.importe}
              format={fmt}
              badge={totales.facturasPorClase.cuota.n > 0
                ? `${totales.facturasPorClase.cuota.n} ${totales.facturasPorClase.cuota.n === 1 ? 'cuota' : 'cuotas'}`
                : null}
              badgeColor="bg-info-soft text-info-soft-foreground"
            />
          </div>
        )}
        {/* Ventas por facturas: cuantas de estas ventas tienen factura.
            El detalle va en el texto que sale al pasar el raton, que es donde
            lo pidio Diego — la tarjeta enseña la proporcion de un vistazo. */}
        {!esIA && (
        <div data-recorrido="ventas-por-facturar" title={`${totales.facturadas} ventas facturadas · ${totales.noRequiereFactura} no necesitan factura · ${totales.pendientesDeFacturar} pendientes de facturar`}>
          <KpiCard
            icon={Receipt}
            iconBg="bg-success-soft text-success-soft-foreground"
            label="Ventas por facturas"
            value={`${totales.facturadas} / ${total}`}
            /* El aviso solo cuando hay algo que HACER. Antes contaba tambien las
               marcadas «no requiere factura» —189 en 2026— y esa cifra en ambar
               tapaba la unica que importa: las 16 que si estan pendientes. */
            badge={totales.pendientesDeFacturar > 0
              ? `${totales.pendientesDeFacturar} por facturar` : null}
            badgeColor="bg-warning-soft text-warning-soft-foreground"
            trend="down"
          />
        </div>
        )}
        {/* Se llamaba «Facturado» y NO es lo facturado: es la suma del importe
            de las ventas del periodo. El 8/9 en ISEIH decia 200 € cuando ese
            dia se emitieron 317,50 € en facturas, y por eso Ventas y
            Facturacion parecian contradecirse. Ahora dice lo que es. */}
        <div title="Suma del importe de las ventas de estas fechas. No es lo que se facturó: una venta a plazos se factura por cobros, mes a mes.">
          <KpiCard
            icon={CurrencyEur}
            iconBg="bg-primary/10 text-primary"
            label="Importe vendido"
            numericValue={totales.importe}
            format={fmt}
          />
        </div>
        <div title="Lo pagado de esas ventas hasta hoy, no lo cobrado dentro de estas fechas. Una venta de julio que sigue pagando cuotas suma aquí entera.">
          <KpiCard
            icon={CheckCircle}
            iconBg="bg-success-soft text-success-soft-foreground"
            label="Cobrado de esas ventas"
            numericValue={totales.pagado}
            format={fmt}
          />
        </div>
        {/* El IVA de una suscripcion de 9,99 EUR no se mira a diario: esta
            en Facturacion cuando haga falta. */}
        {!esIA && (
        <KpiCard
          icon={Receipt}
          iconBg="bg-warning-soft text-warning-soft-foreground"
          label="IVA aprox."
          numericValue={totales.iva}
          format={fmt}
        />
        )}
      </div>

      {/* #692: «Cobrado» y «Pagado» salen ya de los pagos registrados, como en
          Análisis y en el ranking. Si alguna venta suma más pagos que su
          importe, se dice aquí en vez de dejar que se compense con otras. */}
      {(totales.cobradoDeMas?.n ?? 0) > 0 && (
        <p role="note" className="text-xs rounded-md border border-warning/40 bg-warning-soft text-warning-soft-foreground px-3 py-2">
          <strong>{totales.cobradoDeMas.n}</strong>{' '}
          {totales.cobradoDeMas.n === 1 ? 'venta de estas tiene' : 'ventas de estas tienen'} pagos por encima de su importe:{' '}
          <strong>{fmt(totales.cobradoDeMas.importe)}</strong> de más. Suele ser un cobro repetido o un importe mal puesto.
        </p>
      )}


      {/* Con una empresa elegida: en que campus hubo ventas y cuotas. La suma
          de cada columna es la tarjeta de arriba; si no, es un fallo. */}
      {activeIssuer && (totales.porProyecto || []).length > 0 && (
        <div data-recorrido="ventas-por-proyecto" className="bg-card border border-border rounded-lg overflow-hidden">
          <div className="px-4 py-2.5 border-b border-border flex items-center justify-between">
            <span className="text-sm font-semibold">Por proyecto · {activeIssuer.nombre}</span>
            <span className="text-[11px] text-muted-foreground">{totales.porProyecto.length} con movimiento</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-[11px] text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-2 font-bold">Proyecto</th>
                  <th className="text-right px-4 py-2 font-bold">Ventas</th>
                  <th className="text-right px-4 py-2 font-bold">Importe vendido</th>
                  <th className="text-right px-4 py-2 font-bold">Cuotas facturadas</th>
                  <th className="text-right px-4 py-2 font-bold">Importe cuotas</th>
                </tr>
              </thead>
              <tbody>
                {totales.porProyecto.map((p: any) => (
                  <tr key={p.project_id} className="border-t border-border hover:bg-muted/30 cursor-pointer"
                    title="Ver solo este proyecto" onClick={() => switchProject(p.project_id)}>
                    <td className="px-4 py-2 font-medium">{p.nombre}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{p.ventas.n}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmt(p.ventas.importe)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{p.cuotas.n}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmt(p.cuotas.importe)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-muted/30 text-xs font-semibold">
                <tr>
                  <td className="px-4 py-2">Total</td>
                  <td className="px-4 py-2 text-right tabular-nums">{totales.porProyecto.reduce((s: number, p: any) => s + p.ventas.n, 0)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{fmt(totales.porProyecto.reduce((s: number, p: any) => s + p.ventas.importe, 0))}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{totales.porProyecto.reduce((s: number, p: any) => s + p.cuotas.n, 0)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{fmt(totales.porProyecto.reduce((s: number, p: any) => s + p.cuotas.importe, 0))}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Lo unico que hay que HACER: las ventas que esperan factura. Lleva a la
          pantalla donde se emiten, que cuenta exactamente lo mismo. */}
      {!esIA && totales.pendientesDeFacturar > 0 && (
        <div data-recorrido="ventas-esperan-factura" className="rounded-lg border border-warning/30 bg-warning-soft px-3 py-2.5 flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-sm text-warning-soft-foreground">
            <strong>{totales.pendientesDeFacturar}</strong>{' '}
            {totales.pendientesDeFacturar === 1 ? 'venta de estas fechas espera factura' : 'ventas de estas fechas esperan factura'}.
          </p>
          <p className="text-xs text-warning-soft-foreground">
            Las {totales.noRequiereFactura > 0 ? `otras ${totales.noRequiereFactura} sin factura están marcadas «no requiere factura»` : 'demás están facturadas'}.
          </p>
          <button type="button" onClick={() => navigate('/finanzas/facturas')}
            className="ml-auto text-xs font-semibold text-warning-soft-foreground underline hover:no-underline">
            Ir a facturarlas
          </button>
        </div>
      )}

      {/*
        Por que Facturacion enseña mas filas que esta pantalla en el mismo dia.

        Es la duda de Diego del 09/09 —«pongo ventas del 8 al 8 y sale 1»— y la
        respuesta era que esa pantalla contaba bien: ese dia hubo una venta nueva
        y dos facturas, porque la otra era una cuota de una venta del 6 de julio.
        Una venta a plazos emite una factura por cada cobro, y esas facturas caen
        en el mes en que se cobran, no en el que se vendio.

        Solo sale cuando de verdad hay descuadre que explicar.
      */}
      {totales.facturasDeAntes?.n > 0 && (
        <div data-recorrido="ventas-facturas-de-antes" className="rounded-lg border border-info/30 bg-info-soft px-3 py-2.5">
          <p className="text-sm text-info-soft-foreground">
            <strong>{totales.facturasDeAntes.n}</strong>{' '}
            {totales.facturasDeAntes.n === 1 ? 'factura de este periodo no es de una venta de este periodo' : 'facturas de este periodo no son de ventas de este periodo'}
            {' '}({fmt(totales.facturasDeAntes.importe)}).
          </p>
          <p className="text-xs text-info-soft-foreground mt-0.5 leading-relaxed">
            Son cuotas de ventas anteriores: una venta a plazos emite una factura por
            cada cobro, y esa factura cae en el mes en que se cobra. Por eso Facturación
            enseña más filas que Ventas en las mismas fechas — aquí se cuentan
            <strong> ventas</strong>, allí <strong>facturas</strong>. Las dos cifras son correctas.
          </p>
          {/* El reparto de Facturacion, TAL CUAL: los mismos numeros que se ven
              alli con este filtro. Si no coinciden, es un fallo. */}
          {totales.facturadoEnPeriodo?.n > 0 && (
            <p className="text-xs text-info-soft-foreground mt-1.5 pt-1.5 border-t border-info/30">
              En estas fechas se emitieron <strong>{totales.facturadoEnPeriodo.n}</strong>{' '}
              {totales.facturadoEnPeriodo.n === 1 ? 'factura' : 'facturas'} por{' '}
              <strong>{fmt(totales.facturadoEnPeriodo.importe)}</strong>:{' '}
              <strong>{totales.facturasPorClase.venta.n}</strong> de venta nueva,{' '}
              <strong>{totales.facturasPorClase.cuota.n}</strong> {totales.facturasPorClase.cuota.n === 1 ? 'cuota' : 'cuotas'}
              {totales.facturasPorClase.parte.n > 0 && <>, <strong>{totales.facturasPorClase.parte.n}</strong> de la misma venta</>}
              {totales.facturasPorClase.suelta.n > 0 && <>, <strong>{totales.facturasPorClase.suelta.n}</strong> sin venta detrás</>}.
              {' '}Y se vendieron <strong>{total}</strong> {total === 1 ? 'venta' : 'ventas'} por{' '}
              <strong>{fmt(totales.importe)}</strong>.
              {totales.facturasPorClase.cuota.n > 0 && (
                <>
                  {' '}
                  <button type="button" onClick={abrirCuotas}
                    className="font-semibold underline hover:no-underline">
                    {verCuotas ? 'Ocultar las cuotas' : 'Ver las cuotas'}
                  </button>
                </>
              )}
            </p>
          )}
          {verCuotas && (
            <div className="mt-2 rounded-md border border-info/30 bg-card overflow-x-auto">
              {cargandoCuotas ? (
                <p className="p-3 text-xs text-muted-foreground">cargando…</p>
              ) : cuotas.length === 0 ? (
                <p className="p-3 text-xs text-muted-foreground">No se pudo cargar el detalle.</p>
              ) : (
                <table className="w-full text-xs">
                  <thead className="bg-muted/40 text-muted-foreground">
                    <tr>
                      <th className="text-left font-medium px-3 py-2">Factura</th>
                      <th className="text-left font-medium px-3 py-2">Emitida</th>
                      <th className="text-left font-medium px-3 py-2">Cliente</th>
                      <th className="text-left font-medium px-3 py-2 hidden md:table-cell">Formación</th>
                      <th className="text-left font-medium px-3 py-2 whitespace-nowrap">Venta de</th>
                      <th className="text-right font-medium px-3 py-2">Importe</th>
                      <th className="text-left font-medium px-3 py-2 whitespace-nowrap">Cobrada</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cuotas.map((q: any) => (
                      <tr key={q.factura_id} className="border-t border-border">
                        <td className="px-3 py-1.5 font-medium whitespace-nowrap">{q.factura}</td>
                        <td className="px-3 py-1.5 whitespace-nowrap">{formatDate(q.fecha)}</td>
                        <td className="px-3 py-1.5">{q.cliente || 'Sin nombre'}</td>
                        <td className="px-3 py-1.5 hidden md:table-cell max-w-[280px] truncate"
                          title={decodificarEntidades(q.producto) || ''}>{decodificarEntidades(q.producto) || '—'}</td>
                        <td className="px-3 py-1.5 whitespace-nowrap text-muted-foreground">
                          {formatDate(q.fecha_de_la_venta)}
                        </td>
                        <td className="px-3 py-1.5 text-right tabular-nums font-medium">{fmt(q.importe)}</td>
                        <td className="px-3 py-1.5 whitespace-nowrap text-muted-foreground">
                          {/* El dia del cobro solo si no es el de la factura: es
                              el dato que explica por que otra pantalla la
                              contaria otro dia. */}
                          {q.cobro_fecha
                            ? (String(q.cobro_fecha).slice(0, 10) === String(q.fecha).slice(0, 10)
                                ? 'el mismo día'
                                : formatDate(q.cobro_fecha))
                            : <span className="text-warning-soft-foreground font-semibold">sin cobro apuntado</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </div>
      )}

      <div className={`grid grid-cols-1 gap-4 ${esIA ? '' : 'lg:grid-cols-2'}`}>
        {!esIA && (
        <Suspense fallback={null}>
          <MyGoalCard projectId={projectIdParam} />
        </Suspense>
        )}
        <Suspense fallback={null}>
          <TopProductsCard projectId={projectIdParam} issuerId={issuerIdParam}
            from={rango.from || null} to={rango.to || null}
            responsableId={effectiveResponsableId} compartidas={filterCompartidas === 'todas' ? null : filterCompartidas} days={null} limit={5} title={effectiveResponsableId ? `Programas vendidos por ${gestores.find(g => g.user_id === effectiveResponsableId)?.nombre || 'gestor'}` : 'Programas más vendidos'} />
        </Suspense>
      </div>

      {isAdmin && !esIA && (
        <Suspense fallback={null}>
          {/* El mes ES el del filtro de arriba. Sin pasarlo, la tabla cogia
              siempre el mes en curso: con el filtro en agosto decia
              «Equipo de ventas — 2026-09» y todos a cero (#100 · 4). */}
          <GestoresStatsTable projectId={projectIdParam} issuerId={issuerIdParam}
            periodo={mesDe(rango.from, rango.to)}
            from={rango.from || null} to={rango.to || null} canEdit={true} />
        </Suspense>
      )}

      {loading ? (
        <SkeletonTable rows={5} columns={6} />
      ) : fallo ? (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <EmptyState icon={WarningCircle} title="No se han podido cargar las ventas"
            description="No es que no haya: el servidor no ha respondido. Vuelve a intentarlo."
            action={<button type="button" onClick={() => setReloadKey((k) => k + 1)} className="inline-flex items-center h-9 px-4 rounded-md border border-border bg-card text-sm font-semibold hover:bg-muted">Reintentar</button>} />
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="bg-card border border-border rounded-lg overflow-hidden">
          <EmptyState icon={CurrencyEur} title={conFechas ? 'Sin ventas ni cuotas en estas fechas' : 'Sin ventas'} description={conFechas ? 'Ni se vendió ni se facturó ninguna cuota en el periodo elegido' : 'Las conversiones aparecerán aquí cuando un lead compre'} />
        </div>
      ) : (
        <div data-recorrido="ventas-lista" className="bg-card border border-border rounded-lg overflow-hidden">
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="tabla-cifras w-full text-sm">
              <thead className="bg-muted/50 text-[11px] text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-2.5 font-bold">Fecha</th>
                  {/* Que es cada fila. Diego: «ahi abajo debe de decirme cual
                      es cuota y cual es venta». */}
                  <th className="text-left px-4 py-2.5 font-bold">Tipo</th>
                  <th className="text-left px-4 py-2.5 font-bold">Cliente</th>
                  <th className="text-left px-4 py-2.5 font-bold">Producto</th>
                  <th className="text-right px-4 py-2.5 font-bold">Total</th>
                  <th className="text-right px-4 py-2.5 font-bold">Pagado</th>
                  <th className="text-left px-4 py-2.5 font-bold">Factura</th>
                  <th className="text-left px-4 py-2.5 font-bold">Estado</th>
                  <th className="px-4 py-2.5"></th>
                </tr>
              </thead>
              <tbody>
                {/* La fila abre la VENTA (plan de cuotas, cobros, facturas), no el prospecto: había que
                    buscar una flechita para llegar (Diego, 03/12). Al prospecto se va desde la venta,
                    con «Ficha del cliente». */}
                {visibleItems.map((r: any) => (
                  <tr key={r.clave} className="border-b last:border-0 hover:bg-muted/30 cursor-pointer" title={r.venta_id ? 'Abrir la venta' : 'Abrir la ficha del prospecto'}
                    onClick={() => navigate(r.venta_id ? `/finanzas/ventas/${r.venta_id}` : `/prospectos/${r.lead_id}`)}>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{formatDate(r.fecha)}</td>
                    <td className="px-4 py-3">
                      <Tipo tipo={r.tipo} compartida={r.compartida} />
                      {r.tipo !== 'venta' && r.fecha_de_la_venta && (
                        <div className="text-[10px] text-muted-foreground whitespace-nowrap">venta del {formatDate(r.fecha_de_la_venta)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold">{r.cliente || 'Sin nombre'}</td>
                    <td className="px-4 py-3">{decodificarEntidades(r.producto) || '—'}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{fmt(r.total)}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-success">{fmt(r.pagado)}</td>
                    <td className="px-4 py-3 text-xs whitespace-nowrap">
                      {r.factura
                        ? <span className="font-mono">{r.factura}</span>
                        : r.factura_no_requerida
                          ? <span className="text-muted-foreground">no requiere</span>
                          : <span className="text-warning-soft-foreground font-semibold">sin factura</span>}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-medium ${
                        r.estado === 'pagado' ? 'bg-success-soft text-success-soft-foreground' :
                        r.estado === 'parcial' ? 'bg-warning-soft text-warning-soft-foreground' :
                        'bg-warning-soft text-warning-soft-foreground'
                      }`}>{r.estado}</span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {/* «Crear link de pago» y «Generar plan de pago» en cada venta por cobrar (Diego, 19/11). */}
                      {r.venta_id && r.estado !== 'pagado' && (
                        <AccionesCobroVenta compacto leadId={r.lead_id} conversionId={r.venta_id} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden divide-y divide-border">
            {visibleItems.map((r: any) => (
              <button key={r.clave} type="button" onClick={() => navigate(r.venta_id ? `/finanzas/ventas/${r.venta_id}` : `/prospectos/${r.lead_id}`)} className="w-full text-left p-4 space-y-2 hover:bg-muted/30 transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2"><Tipo tipo={r.tipo} compartida={r.compartida} /><span className="min-w-0 font-semibold break-words">{r.cliente || 'Sin nombre'}</span></div>
                    <div className="text-xs text-muted-foreground line-clamp-2 break-words">{decodificarEntidades(r.producto) || '—'}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-medium flex-shrink-0 ${
                    r.estado === 'pagado' ? 'bg-success-soft text-success-soft-foreground' :
                    r.estado === 'parcial' ? 'bg-warning-soft text-warning-soft-foreground' :
                    'bg-warning-soft text-warning-soft-foreground'
                  }`}>{r.estado}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <div className="text-xs text-muted-foreground">{formatDate(r.fecha)}{r.factura ? ` · ${r.factura}` : ''}</div>
                  <div className="flex items-center gap-3">
                    <span className="tabular-nums text-success">{fmt(r.pagado)}</span>
                    <span className="text-muted-foreground">/</span>
                    <span className="tabular-nums">{fmt(r.total)}</span>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border text-sm">
              <span className="text-muted-foreground whitespace-nowrap">
                {(page - 1) * PER_PAGE + 1}–{Math.min(page * PER_PAGE, totalLista)} de {totalLista}
              </span>
              <div className="flex items-center gap-2">
                <button type="button" disabled={page <= 1} onClick={() => setPage((v) => Math.max(1, v - 1))}
                  className="h-8 px-3 rounded-md border border-border disabled:opacity-40 hover:bg-muted">Anterior</button>
                <span className="text-muted-foreground tabular-nums whitespace-nowrap">{page} / {totalPages}</span>
                <button type="button" disabled={page >= totalPages} onClick={() => setPage((v) => Math.min(totalPages, v + 1))}
                  className="h-8 px-3 rounded-md border border-border disabled:opacity-40 hover:bg-muted">Siguiente</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
