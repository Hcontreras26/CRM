import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  EnvelopeSimple, MagnifyingGlass, X, ArrowClockwise, Warning, PaperPlaneTilt, Prohibit,
  TrayArrowDown, GearSix,
} from '@phosphor-icons/react';
import { toast } from '@/shared/hooks/useToast';
import PageHeader from '@/shared/components/ui/PageHeader';
import { Pantalla } from '@/shared/components/ui/Seccion';
import FilaFiltros from '@/shared/components/ui/FilaFiltros';
import Iniciales from '@/shared/components/ui/Iniciales';
import EmptyState from '@/shared/components/ui/EmptyState';
import { Button } from '@/shared/components/ui/button';
import SelectorPeriodo from '@/shared/components/ui/SelectorPeriodo';
import usePermission from '@/shared/hooks/usePermission';
// El recorrido guiado de la pantalla (#941, tanda E).
import VerRecorrido from '@/shared/components/ui/VerRecorrido';
import { correosApi, type CorreoEnLista, type CorreoCompleto, type Buzon } from '../api/correos.api';
import BuzonesDialog from '../components/BuzonesDialog';

/**
 * La bandeja del CRM: lo que manda y lo que recibe, con su texto (#146).
 *
 * Nace de una pregunta de Ángel: por qué los correos del CRM no salen en la
 * bandeja de salida del webmail. Porque Brevo los manda EN NOMBRE de la
 * dirección, no DESDE ella — no pasan por Hostinger y su carpeta de enviados no
 * se entera. Hasta ahora el único sitio donde mirarlos era el panel de Brevo,
 * fuera del CRM, teniéndolo todo apuntado en casa.
 *
 * Aquello ya está arreglado por otro lado —los correos que salen del buzón van
 * por su SMTP y se archivan en «Enviados»— pero esta pantalla sigue haciendo
 * falta: en el webmail solo está lo de ESA dirección, y aquí está todo lo que
 * manda el CRM, incluido lo que no llegó a salir.
 *
 * LO RECIBIDO se lee del buzón por IMAP —la misma conexión que deja la copia en
 * «Enviados»—. Se descartó Brevo Inbound: obliga a apuntar un subdominio entero
 * a Brevo y deja fuera el correo normal del buzón, que es justo el que se quiere
 * ver. El CRM lo abre en SOLO LECTURA: no marca, no borra, no mueve nada.
 *
 * VARIOS BUZONES (#1032). Diego, 23/11: «conectar varios correos de Hostinger
 * como hicimos en CEDIA». Se conectan en «Buzones» (permiso `correos.buzones`)
 * y aquí se elige uno o se ven todos juntos, cada correo con su buzón. Sin
 * ninguno conectado, se sigue leyendo el del servidor como antes.
 */

/**
 * Las pestanas. Unas filtran por ESTADO y otra por DIRECCION, y por eso cada
 * una lleva su filtro entero en vez de una sola clave: «Recibidos» no es un
 * estado del envio, es correo que ha entrado.
 */
const PESTANAS = [
  { clave: 'todos', rotulo: 'Todos', icono: EnvelopeSimple, filtro: {} },
  { clave: 'entrada', rotulo: 'Recibidos', icono: TrayArrowDown, filtro: { direccion: 'entrada' } },
  { clave: 'enviado', rotulo: 'Enviados', icono: PaperPlaneTilt, filtro: { estado: 'enviado' } },
  { clave: 'bloqueado', rotulo: 'Frenados', icono: Prohibit, filtro: { estado: 'bloqueado' } },
  { clave: 'fallido', rotulo: 'Fallidos', icono: Warning, filtro: { estado: 'fallido' } },
] as const;

const COLOR: Record<string, string> = {
  enviado: 'text-success',
  recibido: 'text-info',
  bloqueado: 'text-warning',
  fallido: 'text-destructive',
};

const ROTULO: Record<string, string> = {
  enviado: 'Enviado', recibido: 'Recibido', bloqueado: 'Frenado', fallido: 'Falló',
};

/** «María Eugenia · admisiones@academiaia.ai», o la dirección sola si no es de nadie del CRM. */
const conNombre = (nombre: string | null | undefined, direccion: string) => (nombre ? `${nombre} · ${direccion}` : direccion);

const cuando = (iso: string) => {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} `
    + `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

/**
 * El documento que va en el marco. Cada enlace sale con `target="_blank"`: el
 * `<base target>` de serie no basta, porque un enlace con su propio `target`
 * (`_self`, `_top`…) cambiaba el marco por otra página y el correo desaparecía.
 * DOMParser no ejecuta nada ni carga imágenes: solo lee.
 */
function documentoDelCorreo(html: string): string {
  const crudo = '<!doctype html><html><head><meta charset="utf-8"><base target="_blank">'
    + '<style>body{margin:0;padding:16px;font:14px/1.5 system-ui,sans-serif;color:#18181b;background:#fff;'
    + 'overflow-wrap:anywhere}img{max-width:100%;height:auto}table{max-width:100%}</style></head><body>'
    + html + '</body></html>';
  const doc = new DOMParser().parseFromString(crudo, 'text/html');
  doc.querySelectorAll('a[href], area[href]').forEach((a) => {
    a.setAttribute('target', '_blank');
    a.setAttribute('rel', 'noopener noreferrer');
  });
  return '<!doctype html>' + doc.documentElement.outerHTML;
}

/**
 * El texto del correo, AISLADO. Lo que llega a un buzón no lo escribimos
 * nosotros: puede traer cualquier HTML. Pintado dentro de la página, sus
 * atributos (`onerror`, `onload`…) se ejecutaban como si fueran del CRM. Va en
 * un iframe con `sandbox` SIN `allow-scripts`, así que nada del correo se
 * ejecuta ni toca el CRM; igual que en CRM-ISEIE. `allow-same-origin` solo
 * sirve para medir su alto desde fuera; los enlaces se abren en otra pestaña.
 * Sobre BLANCO aunque el CRM esté oscuro: así se vio en la bandeja de quien lo
 * recibió, que es lo que se viene a mirar.
 */
function CuerpoDelCorreo({ html, onEscape }: { html: string; onEscape?: () => void }) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [alto, setAlto] = useState(240);
  const documento = useMemo(() => documentoDelCorreo(html), [html]);
  const alEscape = useRef(onEscape);
  alEscape.current = onEscape;
  // El marco mide lo que su texto MÁS su propio borde (si no, sobraban 2 px y
  // salía una barra dentro), y se vuelve a medir cuando cambia de ancho (girar
  // el móvil, estrechar la ventana): el texto ocupa entonces más líneas.
  const medir = () => {
    try {
      const marco = ref.current;
      const doc = marco?.contentDocument;
      if (!marco || !doc?.body) return;
      const cuerpo = doc.body.getBoundingClientRect().height;
      const estilo = doc.defaultView?.getComputedStyle(doc.body);
      const margen = estilo ? parseFloat(estilo.marginTop) + parseFloat(estilo.marginBottom) : 0;
      const bordes = marco.offsetHeight - marco.clientHeight;
      const h = Math.ceil(cuerpo + margen + bordes);
      if (h > bordes) setAlto(Math.min(Math.max(h, 120), 4000));
    } catch { /* sin acceso, se queda el alto de serie */ }
  };
  const alCargar = () => {
    medir();
    try {
      const doc = ref.current?.contentDocument;
      // El texto es otro documento: Escape pulsado dentro no llega a la página.
      doc?.addEventListener('keydown', (e) => { if (e.key === 'Escape') alEscape.current?.(); });
      let ancho = doc?.documentElement.clientWidth;
      ref.current?.contentWindow?.addEventListener('resize', () => {
        const ahora = ref.current?.contentDocument?.documentElement.clientWidth;
        if (ahora !== ancho) { ancho = ahora; medir(); }
      });
    } catch { /* sin acceso */ }
  };
  return (
    <iframe
      ref={ref}
      title="Texto del correo"
      sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
      srcDoc={documento}
      onLoad={alCargar}
      style={{ height: alto, colorScheme: 'light' }}
      className="w-full border border-border rounded-md bg-white"
    />
  );
}

export default function CorreosPage() {
  const [filas, setFilas] = useState<CorreoEnLista[]>([]);
  const [total, setTotal] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [pestana, setPestana] = useState<string>('todos');
  const [trayendo, setTrayendo] = useState(false);
  const [busca, setBusca] = useState('');
  const [rango, setRango] = useState({ from: '', to: '' });
  const [abierto, setAbierto] = useState<CorreoCompleto | null>(null);
  const [abriendo, setAbriendo] = useState<number | null>(null);
  // La ventana del correo se porta como las demás del CRM: al abrirse el foco
  // entra en ella, Escape la cierra y el foco vuelve al correo que se abrió.
  // Mientras está abierta, el foco no sale de ella hacia la página de detrás.
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const ventanaRef = useRef<HTMLDivElement>(null);
  const volverA = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!abierto) return undefined;
    cerrarRef.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(null); };
    const foco = (e: FocusEvent) => {
      if (ventanaRef.current && !ventanaRef.current.contains(e.target as Node)) cerrarRef.current?.focus();
    };
    document.addEventListener('keydown', tecla);
    document.addEventListener('focusin', foco);
    return () => {
      document.removeEventListener('keydown', tecla);
      document.removeEventListener('focusin', foco);
      volverA.current?.focus();
    };
  }, [abierto]);
  const [buzones, setBuzones] = useState<Buzon[]>([]);
  // '' = todos los buzones; si no, el id del elegido.
  const [buzon, setBuzon] = useState<string>('');
  const [gestionando, setGestionando] = useState(false);
  const { can } = usePermission();
  const puedeConectar = can('correos.buzones');
  // Traer del buzón pide su permiso en el servidor: sin él, el botón no sale.
  const puedeTraer = can('correos.sincronizar');
  // El aviso de un buzón que no se lee (CRM#1261) trae aquí con `?buzones=<id>`:
  // se abre «Buzones» con ese buzón señalado, donde están «Probar» y «Cambiar».
  const [params, setParams] = useSearchParams();
  const pedido = params.get('buzones');
  const senalado = Number(pedido) || null;
  useEffect(() => { if (pedido !== null) setGestionando(true); }, [pedido]);
  const cerrarBuzones = () => {
    setGestionando(false);
    if (pedido !== null) {
      setParams((p) => { const n = new URLSearchParams(p); n.delete('buzones'); return n; }, { replace: true });
    }
  };
  const fallando = buzones.filter((b) => b.ultimo_resultado === 'error').length;

  const cargarBuzones = useCallback(async () => {
    try {
      const r = await correosApi.buzones();
      if (r.success) {
        setBuzones(r.data);
        // Si el elegido ya no está (se quitó), vuelta a todos.
        setBuzon((b) => (b && !r.data.some((x) => String(x.id) === b) ? '' : b));
      }
    } catch { /* sin buzones, la Bandeja funciona igual */ }
  }, []);

  useEffect(() => { cargarBuzones(); }, [cargarBuzones]);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const filtro = PESTANAS.find((p) => p.clave === pestana)?.filtro ?? {};
      const r = await correosApi.listar({
        ...filtro, busca: busca || null,
        desde: rango.from || null, hasta: rango.to || null,
        buzon: buzon ? Number(buzon) : null,
      });
      if (r.success) { setFilas(r.data.filas); setTotal(r.data.total); }
    } catch (e) {
      // Antes fallaba callado: la lista se quedaba como estaba (CRM#1421).
      toast({ title: 'No se pudo cargar la Bandeja', description: (e as Error).message, variant: 'destructive' });
    } finally { setCargando(false); }
  }, [pestana, busca, rango.from, rango.to, buzon]);

  /**
   * Trae del buzón lo que haya llegado. El cron ya lo hace solo cada media
   * hora; esto es para quien acaba de mandar un aviso y está esperando.
   */
  async function traerDelBuzon() {
    setTrayendo(true);
    try {
      // El elegido, o todos los que ve quien pulsa.
      const r = await correosApi.sincronizar(buzon ? Number(buzon) : null);
      const fallidos = (r.data.buzones || []).filter((b) => b.motivo === 'ERROR');
      if (r.success && r.data.motivo === 'SIN_BUZON') {
        toast({
          title: 'No hay buzones conectados',
          description: puedeConectar
            ? 'Conéctalos en «Buzones». Lo que sale se sigue viendo igual.'
            : 'Pide a una administradora que conecte el buzón. Lo que sale se sigue viendo igual.',
        });
      } else if (r.success && r.data.motivo === 'ERROR') {
        toast({
          title: 'No se pudo leer el buzón',
          description: fallidos.map((b) => `${b.nombre}: ${b.detalle || 'sin conexión'}`).join(' · ') || r.data.detalle,
          variant: 'destructive',
        });
      } else if (r.success) {
        toast({
          title: r.data.nuevos > 0 ? `${r.data.nuevos} correos nuevos` : 'Nada nuevo en el buzón',
          description: `Leídos ${r.data.leidos}.`
            + (fallidos.length ? ` No se pudo leer: ${fallidos.map((b) => b.nombre).join(', ')}.` : ''),
        });
      }
      await Promise.all([cargar(), cargarBuzones()]);
    } catch (e) {
      toast({ title: 'No se pudo leer el buzón', description: (e as Error).message, variant: 'destructive' });
    } finally { setTrayendo(false); }
  }

  // Al escribir no se pide en cada tecla: se espera a que pare.
  useEffect(() => {
    const t = setTimeout(cargar, busca ? 350 : 0);
    return () => clearTimeout(t);
  }, [cargar, busca]);

  async function abrir(c: CorreoEnLista) {
    volverA.current = document.activeElement as HTMLElement | null;
    setAbriendo(c.id);
    try {
      const r = await correosApi.uno(c.id);
      if (r.success) setAbierto(r.data);
    } catch (e) {
      toast({ title: 'No se pudo abrir el correo', description: (e as Error).message, variant: 'destructive' });
    } finally { setAbriendo(null); }
  }

  return (
    // El margen de scroll de lo que señala el recorrido (#941): la barra fija de
    // arriba no le tapa el principio.
    <Pantalla className="max-sm:[&_[data-recorrido]]:scroll-mt-64">
      <PageHeader
        title="Correos"
        subtitle="Lo que manda el CRM y lo que llega al buzón, con su texto"
        actions={(
          <>
            <VerRecorrido id="correos" listo={!cargando} />
            <div data-recorrido="correos-buzon" className="flex items-center gap-2">
            {puedeConectar && (
              <Button variant="outline" size="sm" title="Buzones" className="h-8 max-sm:px-2" onClick={() => setGestionando(true)}>
                <GearSix size={16} className="sm:mr-1.5" />
                <span className="max-sm:sr-only">Buzones{buzones.length ? ` (${buzones.length})` : ''}</span>
                {fallando > 0 && (
                  <span className="ml-1.5 inline-flex items-center gap-0.5 text-destructive font-semibold"
                    title={fallando === 1 ? 'Un buzón no se puede leer' : `${fallando} buzones no se pueden leer`}>
                    <Warning size={12} weight="fill" /> {fallando === 1 ? '1 falla' : `${fallando} fallan`}
                  </span>
                )}
              </Button>
            )}
            {puedeTraer && (
              <Button variant="outline" size="sm" title="Traer del buzón" className="h-8 max-sm:px-2" onClick={traerDelBuzon} disabled={trayendo}>
                <TrayArrowDown size={16} className="sm:mr-1.5" />
                <span className="max-sm:sr-only">{trayendo ? 'Leyendo el buzón…' : 'Traer del buzón'}</span>
              </Button>
            )}
            </div>
          </>
        )}
      />

      {/* Filtros */}
      <div data-recorrido="correos-pestanas" className="flex gap-0.5 overflow-x-auto overflow-y-hidden border-b border-border bg-card px-1.5 sin-barra lg:px-3.5">
          {PESTANAS.map(({ clave, rotulo, icono: Icono }) => (
            <button
              key={clave}
              type="button"
              aria-pressed={pestana === clave}
              onClick={() => setPestana(clave)}
              className={`-mb-px inline-flex items-center gap-1.5 whitespace-nowrap border-b-2 px-2.5 py-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring ${
                pestana === clave ? 'border-foreground text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'
              }`}
            >
              <Icono size={15} /> {rotulo}
            </button>
          ))}
      </div>

      <FilaFiltros etiqueta="Filtros de correos">
        <div data-recorrido="correos-buscar" className="flex items-center gap-2 h-8 px-2.5 rounded-md border border-border bg-card min-w-0 max-sm:w-full sm:flex-[1_1_12rem] sm:max-w-sm">
          <MagnifyingGlass size={13} className="text-muted-foreground shrink-0" />
          <input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            aria-label="Buscar"
            placeholder="Buscar por remitente, destinatario o asunto…"
            className="flex-1 bg-transparent text-sm outline-none min-w-0"
          />
          {busca && (
            <button type="button" onClick={() => setBusca('')} aria-label="Limpiar"
              className="text-muted-foreground hover:text-foreground">
              <X size={12} weight="bold" />
            </button>
          )}
        </div>

        <SelectorPeriodo id="correos" valor={rango} alElegir={setRango} />

        {/* El buzón (#1032): uno, o todos juntos con su etiqueta. Solo si hay
            más de uno que elegir; con uno o ninguno, no hay nada que decidir. */}
        {buzones.length > 1 && (
          <select
            value={buzon}
            onChange={(e) => setBuzon(e.target.value)}
            aria-label="Buzón"
            className="h-8 px-2 rounded-[7px] border border-border bg-card text-sm max-w-[14rem]"
          >
            <option value="">Todos los buzones</option>
            {buzones.map((b) => <option key={b.id} value={b.id}>{b.nombre}</option>)}
          </select>
        )}

        <div className="flex items-center sm:ml-auto">
          <Button variant="ghost" size="sm" className="px-2" onClick={cargar} disabled={cargando} aria-label="Actualizar" title="Actualizar">
            <ArrowClockwise size={15} className={cargando ? 'animate-spin' : undefined} />
          </Button>
        </div>
      </FilaFiltros>

      <div data-recorrido="correos-lista" className="border-b border-border bg-card">
        <div className="border-b border-border/60 px-4 py-2 text-xs text-tenue lg:px-6">
          {total} {total === 1 ? 'correo' : 'correos'}
        </div>

        {filas.length === 0 ? (
          <EmptyState
            icon={EnvelopeSimple}
            title={cargando ? 'Cargando…' : 'Ningún correo con esos filtros'}
            description="Aquí aparece lo que el CRM manda —avisos, recordatorios, plantillas— y lo que llega al buzón."
          />
        ) : (
          <div className="divide-y divide-border/60">
            {filas.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => abrir(c)}
                disabled={abriendo === c.id}
                className="flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring lg:px-6"
              >
                <Iniciales nombre={c.direccion === 'entrada' ? (c.de_quien || c.remitente) : (c.para_quien || c.destinatarios)} neutro />
                {/* Como una bandeja: la persona y su asunto; la hora, a la derecha. En lo que
                    ENTRA se lee quién escribe; en lo que sale, a quién. Con el NOMBRE de la
                    persona del CRM delante de la dirección (Diego, 09/10). */}
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="truncate text-sm font-medium">
                      {c.direccion === 'entrada'
                        ? conNombre(c.de_quien, c.remitente || '(sin remitente)')
                        : conNombre(c.para_quien, c.destinatarios)}
                    </span>
                    <span className="flex-none text-xs tabular-nums text-tenue">{cuando(c.cuando)}</span>
                  </span>
                  <span className="block truncate text-sm text-muted-foreground">{c.asunto}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className={`flex-none text-xs font-medium ${COLOR[c.estado] || ''}`}>{ROTULO[c.estado] || c.estado}</span>
                {/* El buzón por el que entró, cuando hay varios (#1032). */}
                {c.buzon_nombre && (
                  <span className="max-w-full truncate rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground"
                    title={[c.buzon_nombre, c.buzon_direccion].filter(Boolean).join(' · ')}>
                    {c.buzon_nombre}
                  </span>
                )}
                {c.campus && (
                  <span className="max-w-full truncate text-xs text-tenue" title={c.campus}>{c.campus}</span>
                )}
                {c.intentos > 1 && (
                  <span className="text-xs text-muted-foreground shrink-0">{c.intentos} intentos</span>
                )}
                {!c.tiene_cuerpo && (
                  <span className="text-xs text-muted-foreground italic shrink-0" title="Anterior a que se guardara el texto">
                    Sin texto
                  </span>
                )}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* El correo, tal y como salió.
          `!m-0` en la capa no es adorno: es hija del `space-y-4` de arriba, y
          `space-y` le mete `margin-top: 1rem` a todo hijo que no sea el
          primero. Con `fixed inset-0` ese margen la baja 16 px y deja una
          franja sin cubrir arriba del todo — la barra blanca que no se
          oscurecía. `ConfirmDialog` y `PromptDialog` ya lo llevan por esto. */}
      {gestionando && (
        <BuzonesDialog
          onCerrar={cerrarBuzones}
          senalado={senalado}
          onCambio={() => { cargarBuzones(); cargar(); }}
        />
      )}

      {abierto && (
        <div className="fixed inset-0 !m-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => setAbierto(null)}>
          <div ref={ventanaRef} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={abierto.asunto}
            className="bg-card border border-border rounded-lg shadow-2xl w-full max-w-2xl max-h-[85vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-3 p-4 border-b border-border">
              <div className="min-w-0">
                <h2 className="text-base font-semibold truncate">{abierto.asunto}</h2>
                <p className="text-xs text-muted-foreground truncate">
                  {abierto.remitente ? `${conNombre(abierto.de_quien, abierto.remitente)} → ` : ''}
                  {conNombre(abierto.para_quien, abierto.destinatarios)}
                  {abierto.buzon_nombre ? ` · ${abierto.buzon_nombre}` : ''}
                  {abierto.campus ? ` · ${abierto.campus}` : ''}
                  {' · '}{cuando(abierto.cuando)}
                </p>
              </div>
              <button ref={cerrarRef} type="button" onClick={() => setAbierto(null)} aria-label="Cerrar"
                className="text-muted-foreground hover:text-foreground shrink-0">
                <X size={16} weight="bold" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {abierto.error && (
                <p className="text-xs text-destructive">{abierto.error}</p>
              )}

              {abierto.cuerpo_html ? (
                <CuerpoDelCorreo html={abierto.cuerpo_html} onEscape={() => setAbierto(null)} />
              ) : (
                <p className="text-sm text-muted-foreground italic">
                  De este correo no se guardó el texto: es anterior a que el CRM empezara a hacerlo.
                </p>
              )}

              {abierto.etiquetas?.length ? (
                <div className="flex flex-wrap gap-1">
                  {abierto.etiquetas.map((e) => (
                    <span key={e} className="text-[11px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                      {e}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </Pantalla>
  );
}
