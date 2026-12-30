import Persona from '@/shared/components/ui/Persona';
import { useEffect, useState, lazy, Suspense, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import client from '@/shared/api/client';
import { useProjectContext } from '@/contexts/ProjectContext';
import PageHeader from '@/shared/components/ui/PageHeader';
import { Pantalla } from '@/shared/components/ui/Seccion';
import { FranjaCifras, CifraFranja } from '@/shared/components/ui/FranjaCifras';
import EmptyState from '@/shared/components/ui/EmptyState';
import Iniciales from '@/shared/components/ui/Iniciales';
import { euros } from '@/modules/leads/components/lead-detail/fechasDeLaFicha';
import { Badge } from '@/shared/components/ui/badge';
import SkeletonTable from '@/shared/components/ui/SkeletonTable';
import { Tabla, Th, Td, Fila } from '@/shared/components/ui/Tabla';
import { CurrencyEur, WarningCircle, Plus, CaretDown, User, Users, Robot, FunnelSimple, CaretRight } from '@phosphor-icons/react';
import Chip from '@/shared/components/ui/Chip';
import usePermission from '@/shared/hooks/usePermission';
import { formatDate } from '@/shared/lib/format';
// Los nombres de curso guardados antes del #234 llevan «&amp;»: se enseñan con la letra.
import { decodificarEntidades } from '@/shared/lib/entidadesHtml';
// Las metas son mensuales: el mes que toque segun el filtro de fechas. Misma
// funcion que usa SalesPage, para que las dos pantallas digan el mismo mes.
import { mesDe } from '@/modules/sales/components/FiltroPeriodo';
import { rangoDe } from '@/shared/components/ui/RangoRapido';
import SelectorPeriodo from '@/shared/components/ui/SelectorPeriodo';
import MenuAcciones, { OPCION } from '@/shared/components/ui/MenuAcciones';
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

// «1.800 €», como la propuesta (pasada 2): con el punto de los miles siempre (es-ES
// no lo pone a cuatro cifras: «6750 €») y los céntimos solo cuando los hay.
const EUR_0 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always', maximumFractionDigits: 0 } as unknown as Intl.NumberFormatOptions);
const EUR_2 = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', useGrouping: 'always', minimumFractionDigits: 2, maximumFractionDigits: 2 } as unknown as Intl.NumberFormatOptions);
function formatEuros(n: unknown) {
  const v = Number(n || 0);
  return Math.round(v * 100) % 100 === 0 ? EUR_0.format(v) : EUR_2.format(v);
}
// «Mi meta», «Programas más vendidos» y «Equipo de ventas» están en Análisis de ventas
// (rediseño #1441, pasada 3): aquí, la lista.

// «1.800 €» (pasada 2): el punto de los miles siempre y los céntimos solo si los hay.
function fmt(n) {
  return formatEuros(n);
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

/* La situación de una fila, con lo que falta por cobrar cuando se ha pagado una parte. */
function Situacion({ r }: { r: { estado: string; total: unknown; pagado: unknown } }) {
  if (r.estado === 'pagado') return <Badge variant="exito">Pagado</Badge>;
  if (r.estado === 'parcial') return <Badge variant="aviso">Faltan {euros(Number(r.total || 0) - Number(r.pagado || 0))}</Badge>;
  return <Badge variant="destructive">Sin cobrar</Badge>;
}

/* La etiqueta de cada fila de la lista: lo que es, no solo lo que vale. */
function Tipo({ tipo, compartida }: { tipo: string; compartida?: boolean }) {
  // Pastilla de la propuesta, sin mayúsculas ni 9 px (pasada 2); solo la cuota lleva color.
  const base = 'inline-block whitespace-nowrap rounded-full px-2 py-px text-xs font-medium';
  const etiqueta = tipo === 'cuota'
    ? <span className={`${base} bg-info-soft text-info-soft-foreground`}>Cuota</span>
    : tipo === 'parte'
      ? <span className={`${base} bg-muted text-muted-foreground`}>Misma venta</span>
      : <span className="text-sm text-muted-foreground">Venta</span>;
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
        Compartida
      </span>
    </span>
  );
}

/** Una cifra del resumen de ventas: la de la franja (pasada 2), con su nota debajo; la
    nota que pide algo, en ámbar. `ayuda` es el texto que sale al pasar el ratón. */
function CifraVenta({ label, value, nota = null, notaAviso = false, ayuda }: { label: string; value: string; nota?: string | null; notaAviso?: boolean; ayuda?: string }) {
  return (
    <CifraFranja
      titulo={label}
      cifra={value}
      ayuda={ayuda}
      detalle={nota ? <span className={notaAviso ? 'font-medium text-warning-soft-foreground' : undefined}>{nota}</span> : undefined}
    />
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
  // «Filtros» (pasada 3): el campus, la gestora, el curso, el reparto y las fechas, en un panel;
  // a la vista, el periodo y una pastilla por cada filtro puesto.
  const [verFiltros, setVerFiltros] = useState(false);
  // Escape cierra «Filtros» y deja el foco en su botón; pulsar fuera, también.
  const filtrosRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!verFiltros) return undefined;
    const fuera = (e: MouseEvent) => { if (!filtrosRef.current?.contains(e.target as Node)) setVerFiltros(false); };
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setVerFiltros(false);
      filtrosRef.current?.querySelector<HTMLElement>('button[aria-haspopup]')?.focus();
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', tecla);
    return () => { document.removeEventListener('mousedown', fuera); document.removeEventListener('keydown', tecla); };
  }, [verFiltros]);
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
    <Pantalla className="max-sm:[&_[data-recorrido]]:scroll-mt-64">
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
              className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-[7px] bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90"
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
                      <span className="block text-xs text-muted-foreground">La registras tú y cuenta para ti.</span>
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
                        <span className="block text-xs text-muted-foreground">Eliges el prospecto y la venta queda de quien lo lleva.</span>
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
                        <span className="block text-xs text-muted-foreground">La registra la plataforma, de cero: no cuenta para ninguna gestora.</span>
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
            className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-[7px] bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 self-start sm:self-auto"
          >
            <Plus size={16} />
            Nueva venta
          </button>
        ))}
        {/* Las otras vistas de las ventas (#41): no están en el menú lateral. */}
        {!esIA && (
          <MenuAcciones etiqueta="Otras vistas de las ventas">
            <Link role="menuitem" to="/finanzas/ventas-analisis" className={OPCION}>Análisis de ventas</Link>
            {/* Solo quien ve las ventas del equipo: al resto le daría «No tienes acceso». */}
            {can('ventas.view_equipo') && (
              <Link role="menuitem" to="/finanzas/ventas-sin-formacion" className={OPCION}>Ventas sin formación</Link>
            )}
          </MenuAcciones>
        )}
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
        // Sin recuadro (pasada 2): los filtros van en la fila de la página, como en Por cobrar.
        <div data-recorrido="ventas-filtros" className="flex flex-wrap items-center gap-2 border-b border-border bg-card px-4 py-2.5 lg:px-6">
          {/* Una sola fila (pasada 3, como Cobros en la propuesta): el periodo en un desplegable,
              «Filtros» con lo demás dentro y, por cada filtro puesto, su pastilla con «×». */}
          <SelectorPeriodo id="ingresos" valor={rango} alElegir={setRango} />
          <div ref={filtrosRef} className="relative">
            <Chip
              activo={verFiltros}
              className="max-sm:rounded-full"
              icono={<FunnelSimple size={14} aria-hidden="true" />}
              aria-haspopup="dialog"
              aria-expanded={verFiltros}
              onClick={() => setVerFiltros((v) => !v)}
            >
              Filtros
            </Chip>
            {/* El panel queda montado y oculto: los filtros siguen en la página (y en sus pruebas) aunque esté cerrado. */}
            <>
            <div hidden={!verFiltros}
              role="dialog"
              aria-label="Filtros de las ventas"
              className={`absolute left-0 z-20 mt-1 ${verFiltros ? 'flex' : 'hidden'} w-[min(22rem,calc(100vw-2rem))] flex-col gap-3 rounded-[10px] border border-border bg-card p-3 shadow-popover [&>span]:flex [&>span]:flex-col [&>span]:items-stretch [&>span]:gap-1 [&_label]:not-sr-only [&_label]:text-xs [&_label]:text-muted-foreground [&_select]:h-8 [&_select]:w-full [&_select]:max-w-none [&_input]:h-8 [&_input]:w-full`}
            >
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
              <span className="inline-flex items-center">
                <label className="sr-only" htmlFor="ingresos-ambito">Empresa o proyecto:</label>
                <select
                  id="ingresos-ambito"
                  value={valor}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === 'all') switchProject(-1);
                    else if (v.startsWith('soc:')) switchIssuer(Number(v.slice(4)));
                    else switchProject(Number(v.slice(5)));
                  }}
                  className="h-7 rounded-md border border-border bg-card px-2.5 text-sm text-secundario max-w-72"
                >
                  <option value="all">Todos los proyectos</option>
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
            <span className="inline-flex items-center">
              <label className="sr-only" htmlFor="ingresos-gestora">Ver ventas de:</label>
              <select
                id="ingresos-gestora"
                value={viewUserId}
                onChange={(e) => setViewUserId(e.target.value)}
                className="h-7 rounded-md border border-border bg-card px-2.5 text-sm text-secundario max-w-60"
              >
                <option value="all">Todas las gestoras</option>
                {gestores.map((g) => (
                  <option key={g.user_id} value={g.user_id}>
                    {g.nombre} · {g.role} ({g.ventas} venta{g.ventas === 1 ? '' : 's'})
                  </option>
                ))}
              </select>
            </span>
          )}
          {cursos.length > 1 && (
            <span className="inline-flex items-center">
              <label className="sr-only" htmlFor="ingresos-curso">Curso:</label>
              <select
                id="ingresos-curso"
                value={filterCurso}
                onChange={(e) => setFilterCurso(e.target.value)}
                className="h-7 rounded-md border border-border bg-card px-2.5 text-sm text-secundario max-w-72"
              >
                <option value="all">Todos los cursos</option>
                {cursos.map((c) => <option key={c} value={c}>{decodificarEntidades(c)}</option>)}
              </select>
            </span>
          )}
          {/* Etiqueta y desplegable juntos (UX 28/11, #1269): sueltos, al
              partirse la fila «Reparto:» se quedaba al final de una y el
              desplegable saltaba a la siguiente. */}
          <span className="inline-flex items-center">
            <label className="sr-only" htmlFor="filtro-compartidas">Reparto:</label>
            <select
              id="filtro-compartidas"
              value={filterCompartidas}
              onChange={(e) => setFiltros({ reparto: e.target.value })}
              className="h-7 rounded-md border border-border bg-card px-2.5 text-sm text-secundario"
            >
              <option value="todas">Todo el reparto</option>
              <option value="solo">Solo compartidas</option>
              <option value="enteras">Solo de una gestora</option>
            </select>
          </span>
            </div>
            </>
          </div>
          {/* Lo puesto, a la vista: un filtro escondido se olvida puesto. */}
          {viewUserId !== 'all' && (
            <Chip activo onQuitar={() => setViewUserId('all')} quitarEtiqueta="Quitar el filtro de gestora" onClick={() => setVerFiltros(true)}>
              {gestores.find((g) => String(g.user_id) === String(viewUserId))?.nombre || 'Gestora'}
            </Chip>
          )}
          {filterCurso !== 'all' && (
            <Chip activo onQuitar={() => setFilterCurso('all')} quitarEtiqueta="Quitar el filtro de curso" onClick={() => setVerFiltros(true)}>
              {decodificarEntidades(filterCurso).length > 28 ? `${decodificarEntidades(filterCurso).slice(0, 27)}…` : decodificarEntidades(filterCurso)}
            </Chip>
          )}
          {filterCompartidas !== 'todas' && (
            <Chip activo onQuitar={() => setFiltros({ reparto: 'todas' })} quitarEtiqueta="Quitar el filtro de reparto" onClick={() => setVerFiltros(true)}>
              {filterCompartidas === 'solo' ? 'Solo compartidas' : 'Solo de una gestora'}
            </Chip>
          )}
          {(viewUserId !== 'all' || filterCurso !== 'all' || filterCompartidas !== 'todas' || rango.from !== rangoPorDefecto.from || rango.to !== rangoPorDefecto.to) && (
            // Limpia también la dirección (el campus no: ese se cambia arriba).
            <button type="button" onClick={() => setFiltros.reset()} className="text-sm text-primary hover:underline">
              Quitar filtros
            </button>
          )}
        </div>
      )}

      {/* Seis en fila solo desde 1536 px: a 1280, con el menú abierto, las cifras
          («14.005,00 €») se cortaban (Diego, 03/12). Y en el móvil, una por fila:
          a 375 px, en dos columnas, «87.600,00 €» se salía de la tarjeta. */}
      {/* Las seis cifras en un solo panel, sin seis cajas con iconos de colores: lo que
          pide algo (las ventas por facturar) va en ámbar debajo de su cifra. */}
      {/* Pasada 2: la franja de Hoy y de Por cobrar, de borde a borde. */}
      <FranjaCifras etiqueta="Resumen de las ventas" recorrido="ventas-tarjetas">
        <CifraVenta label="Ventas" value={String(total)} />
        {/* Las mensualidades. Diego: «tienes que poner ventas, mensualidades
            cobradas o cuotas cobradas».

            Es dinero que entra este mes de algo que YA estaba vendido, asi que
            no es una venta nueva y no puede sumarse con ellas. Solo tiene
            sentido con un periodo elegido: sin fechas, «cobrado en estas
            fechas» no significa nada. */}
        {/* En IA no se facturan cuotas: son suscripciones que cobra Stripe. */}
        {(rango.from && rango.to) && !esIA && (
          <div data-recorrido="ventas-cuotas-facturadas">
            <CifraVenta
              ayuda="Facturas con etiqueta CUOTA emitidas en estas fechas: las mismas que se ven en Facturación con este filtro"
              label="Cuotas facturadas"
              value={fmt(totales.facturasPorClase.cuota.importe)}
              nota={totales.facturasPorClase.cuota.n > 0
                ? `${totales.facturasPorClase.cuota.n} ${totales.facturasPorClase.cuota.n === 1 ? 'cuota' : 'cuotas'}`
                : null}
            />
          </div>
        )}
        {/* Ventas por facturas: cuantas de estas ventas tienen factura.
            El detalle va en el texto que sale al pasar el raton, que es donde
            lo pidio Diego — la tarjeta enseña la proporcion de un vistazo. */}
        {!esIA && (
        <div data-recorrido="ventas-por-facturar">
          <CifraVenta
            ayuda={`${totales.facturadas} ventas facturadas · ${totales.noRequiereFactura} no necesitan factura · ${totales.pendientesDeFacturar} pendientes de facturar`}
            label="Ventas por facturas"
            value={`${totales.facturadas} / ${total}`}
            /* El aviso solo cuando hay algo que HACER. Antes contaba tambien las
               marcadas «no requiere factura» —189 en 2026— y esa cifra en ambar
               tapaba la unica que importa: las 16 que si estan pendientes. */
            nota={totales.pendientesDeFacturar > 0
              ? `${totales.pendientesDeFacturar} por facturar` : null}
            notaAviso
          />
        </div>
        )}
        {/* Se llamaba «Facturado» y NO es lo facturado: es la suma del importe
            de las ventas del periodo. El 8/9 en ISEIH decia 200 € cuando ese
            dia se emitieron 317,50 € en facturas, y por eso Ventas y
            Facturacion parecian contradecirse. Ahora dice lo que es. */}
        <CifraVenta label="Importe vendido" value={fmt(totales.importe)}
          nota={!esIA ? `IVA aprox. ${fmt(totales.iva)}` : null}
          ayuda="Suma del importe de las ventas de estas fechas. No es lo que se facturó: una venta a plazos se factura por cobros, mes a mes." />
        <CifraVenta label="Cobrado de esas ventas" value={fmt(totales.pagado)}
          ayuda="Lo pagado de esas ventas hasta hoy, no lo cobrado dentro de estas fechas. Una venta de julio que sigue pagando cuotas suma aquí entera." />
        {/* El IVA de una suscripcion de 9,99 EUR no se mira a diario: esta
            en Facturacion cuando haga falta. */}
      </FranjaCifras>

      {/* Avisos, metas y equipo: con el borde de la página y 24 entre bloques (pasada 2). */}
      <div className="empty:hidden">

      {/* #692: «Cobrado» y «Pagado» salen ya de los pagos registrados, como en
          Análisis y en el ranking. Si alguna venta suma más pagos que su
          importe, se dice aquí en vez de dejar que se compense con otras. */}
      {(totales.cobradoDeMas?.n ?? 0) > 0 && (
        <p role="note" className="border-b border-border bg-warning-soft px-4 py-2.5 text-xs text-warning-soft-foreground lg:px-6">
          <strong>{totales.cobradoDeMas.n}</strong>{' '}
          {totales.cobradoDeMas.n === 1 ? 'venta de estas tiene' : 'ventas de estas tienen'} pagos por encima de su importe:{' '}
          <strong>{fmt(totales.cobradoDeMas.importe)}</strong> de más. Suele ser un cobro repetido o un importe mal puesto.
        </p>
      )}


      {/* Con una empresa elegida: en que campus hubo ventas y cuotas. La suma
          de cada columna es la tarjeta de arriba; si no, es un fallo. */}
      {activeIssuer && (totales.porProyecto || []).length > 0 && (
        <div data-recorrido="ventas-por-proyecto" className="border-b border-border bg-card overflow-hidden">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between lg:px-6">
            <span className="text-sm font-semibold">Por proyecto · {activeIssuer.nombre}</span>
            <span className="text-xs text-muted-foreground">{totales.porProyecto.length} con movimiento</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th className="text-left px-4 py-2 font-semibold">Proyecto</th>
                  <th className="text-right px-4 py-2 font-semibold">Ventas</th>
                  <th className="text-right px-4 py-2 font-semibold">Importe vendido</th>
                  <th className="text-right px-4 py-2 font-semibold">Cuotas facturadas</th>
                  <th className="text-right px-4 py-2 font-semibold">Importe cuotas</th>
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
        <div data-recorrido="ventas-esperan-factura" className="border-b border-border bg-warning-soft px-4 py-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 lg:px-6">
          <p className="text-sm text-warning-soft-foreground"
            title={totales.noRequiereFactura > 0 ? `Otras ${totales.noRequiereFactura} sin factura están marcadas «no requiere factura»` : 'Las demás están facturadas'}>
            <strong>{totales.pendientesDeFacturar}</strong>{' '}
            {totales.pendientesDeFacturar === 1 ? 'venta de estas fechas espera factura' : 'ventas de estas fechas esperan factura'}.
          </p>
          <button type="button" onClick={() => navigate('/finanzas/facturas')}
            className="ml-auto text-sm font-medium text-warning-soft-foreground underline underline-offset-2 hover:no-underline">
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
        <details data-recorrido="ventas-facturas-de-antes" className="group border-b border-border px-4 lg:px-6">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 py-2 text-sm [&::-webkit-details-marker]:hidden">
            <CaretRight size={14} aria-hidden="true" className="shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
            <span className="font-medium">Facturas que no son de estas ventas</span>
            <span className="tabular-nums text-muted-foreground">{totales.facturasDeAntes.n}</span>
            <span className="ml-auto whitespace-nowrap font-medium tabular-nums">{fmt(totales.facturasDeAntes.importe)}</span>
          </summary>
          <div className="pb-3">
          <p className="max-w-[70ch] text-sm text-muted-foreground">
            Una venta a plazos emite una factura por cada cobro, en el mes en que se cobra. Por eso
            Facturación enseña más filas que Ventas en las mismas fechas.
          </p>
          {/* El reparto de Facturacion, TAL CUAL: los mismos numeros que se ven
              alli con este filtro. Si no coinciden, es un fallo. */}
          {totales.facturadoEnPeriodo?.n > 0 && (
            <p className="mt-1 max-w-[70ch] text-sm text-muted-foreground">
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
                    className="font-semibold text-primary hover:underline">
                    {verCuotas ? 'Ocultar las cuotas' : 'Ver las cuotas'}
                  </button>
                </>
              )}
            </p>
          )}
          {verCuotas && (
            <div className="mt-2 -mx-4 border-y border-border bg-card overflow-x-auto lg:-mx-6 [&_td:first-child]:pl-4 [&_th:first-child]:pl-4 lg:[&_td:first-child]:pl-6 lg:[&_th:first-child]:pl-6">
              {cargandoCuotas ? (
                <p className="p-3 text-xs text-muted-foreground">Cargando…</p>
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
                            : <span className="text-warning-soft-foreground font-semibold">Sin cobro apuntado</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
          </div>
        </details>
      )}

      {/* «Mi meta», «Programas más vendidos» y «Equipo de ventas» pasan a Análisis de ventas
          (pasada 3): aquí, después de las cifras, va la lista. */}
      </div>

      {/* La lista, sin caja: de borde a borde, con la primera columna a 24 del borde. */}
      {loading ? (
        <div className="px-4 lg:px-6"><SkeletonTable rows={5} columns={6} /></div>
      ) : fallo ? (
        <div className="border-y border-border bg-card">
          <EmptyState icon={WarningCircle} title="No se han podido cargar las ventas"
            description="No es que no haya: el servidor no ha respondido. Vuelve a intentarlo."
            action={<button type="button" onClick={() => setReloadKey((k) => k + 1)} className="inline-flex items-center h-8 px-4 rounded-md border border-border bg-card text-sm font-semibold hover:bg-muted">Reintentar</button>} />
        </div>
      ) : visibleItems.length === 0 ? (
        <div className="border-y border-border bg-card">
          <EmptyState icon={CurrencyEur} title={conFechas ? 'Sin ventas ni cuotas en estas fechas' : 'Sin ventas'} description={conFechas ? 'Ni se vendió ni se facturó ninguna cuota en el periodo elegido' : 'Las conversiones aparecerán aquí cuando un lead compre'} />
        </div>
      ) : (
        <div data-recorrido="ventas-lista" className="border-y border-border bg-card overflow-hidden lg:[&_td:first-child]:pl-6 lg:[&_th:first-child]:pl-6 lg:[&_td:last-child]:pr-6 lg:[&_th:last-child]:pr-6">
          {/* Desktop table */}
          <div className="hidden md:block overflow-x-auto">
            <Tabla envolver={false} className="tabla-cifras">
              <thead>
                <tr>
                  <Th>Cliente y programa</Th>
                  <Th>Fecha</Th>
                  {/* Que es cada fila. Diego: «ahi abajo debe de decirme cual
                      es cuota y cual es venta». */}
                  <Th>Tipo</Th>
                  <Th numero>Total</Th>
                  <Th numero>Pagado</Th>
                  <Th>Factura</Th>
                  <Th>Estado</Th>
                  <Th />
                </tr>
              </thead>
              <tbody>
                {/* La fila abre la VENTA (plan de cuotas, cobros, facturas), no el prospecto: había que
                    buscar una flechita para llegar (Diego, 03/12). Al prospecto se va desde la venta,
                    con «Ficha del cliente». */}
                {visibleItems.map((r: any) => (
                  <Fila key={r.clave} className="cursor-pointer" title={r.venta_id ? 'Abrir la venta' : 'Abrir la ficha del prospecto'}
                    onClick={() => navigate(r.venta_id ? `/finanzas/ventas/${r.venta_id}` : `/prospectos/${r.lead_id}`)}>
                    <Td className="py-2">
                      <Persona nombre={r.cliente} debajo={decodificarEntidades(r.producto) || 'Sin programa'} anchoClassName="max-w-44 xl:max-w-48 2xl:max-w-96" />
                    </Td>
                    <Td className="text-secundario">{formatDate(r.fecha)}</Td>
                    <Td>
                      <Tipo tipo={r.tipo} compartida={r.compartida} />
                      {r.tipo !== 'venta' && r.fecha_de_la_venta && (
                        <div className="text-xs text-tenue whitespace-nowrap">Venta del {formatDate(r.fecha_de_la_venta)}</div>
                      )}
                    </Td>
                    <Td numero className="font-medium">{fmt(r.total)}</Td>
                    <Td numero>{fmt(r.pagado)}</Td>
                    <Td className="text-xs">
                      {r.factura
                        ? <span className="text-muted-foreground">{r.factura}</span>
                        : r.factura_no_requerida
                          ? <span className="text-tenue">No requiere</span>
                          : <span className="text-warning-soft-foreground">Sin factura</span>}
                    </Td>
                    <Td>
                      <Situacion r={r} />
                    </Td>
                    <Td className="text-right">
                      {/* «Crear link de pago» y «Generar plan de pago» en cada venta por cobrar (Diego, 19/11). */}
                      {r.venta_id && r.estado !== 'pagado' && (
                        <AccionesCobroVenta compacto leadId={r.lead_id} conversionId={r.venta_id} />
                      )}
                    </Td>
                  </Fila>
                ))}
              </tbody>
            </Tabla>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden divide-y divide-border">
            {visibleItems.map((r: any) => (
              <button key={r.clave} type="button" onClick={() => navigate(r.venta_id ? `/finanzas/ventas/${r.venta_id}` : `/prospectos/${r.lead_id}`)} className="grid w-full grid-cols-[32px_minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5 px-4 py-3 text-left hover:bg-muted/30 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring">
                  <Iniciales nombre={r.cliente} neutro className="row-span-3 self-start" />
                  <span className="min-w-0 text-sm font-medium break-words">{r.cliente || 'Sin nombre'}</span>
                  <span className="text-right text-sm font-semibold tabular-nums">{fmt(r.total)}</span>
                  <span className="truncate text-xs text-muted-foreground">{decodificarEntidades(r.producto) || '—'}</span>
                  <span className={`text-right text-xs ${r.estado === 'pagado' ? 'text-muted-foreground' : 'font-medium text-warning-soft-foreground'}`}>
                    {r.estado === 'pagado' ? 'Pagado' : r.estado === 'parcial' ? `Faltan ${euros(Number(r.total || 0) - Number(r.pagado || 0))}` : 'Sin cobrar'}
                  </span>
                  <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs text-tenue">
                    {formatDate(r.fecha)}{r.factura ? ` · ${r.factura}` : ''}
                    {/* Una venta es lo normal y no se dice; la cuota, la misma venta y la compartida, sí. */}
                    {(r.tipo !== 'venta' || r.compartida) && <Tipo tipo={r.tipo} compartida={r.compartida} />}
                  </span>
              </button>
            ))}
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-t border-border text-sm lg:px-6">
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
    </Pantalla>
  );
}
