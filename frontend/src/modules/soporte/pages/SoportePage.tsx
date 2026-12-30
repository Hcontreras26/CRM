import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '@/shared/components/ui/PageHeader';
import EmptyState from '@/shared/components/ui/EmptyState';
import BarraFiltros from '@/shared/components/ui/BarraFiltros';
import VerRecorrido from '@/shared/components/ui/VerRecorrido';
import usePermission from '@/shared/hooks/usePermission';
import { useProjectContext } from '@/contexts/ProjectContext';
import { Ticket, Sparkle, ArrowRight, Plus, Question } from '@phosphor-icons/react';
import { ETIQUETA_VERSION } from '@/shared/config/version';
import EstadoTicket from '../components/EstadoTicket';
import { TONE_BG, KIND_ICON, fechaCorta } from '../components/ticketUi';
import {
  cargarTickets, cargarTiempos, duracionCorta, segundosEntre,
  TICKET_STATUS, TICKET_KIND,
  type Ticket as TicketDato, type TicketStatus, type TicketKind, type TiemposTickets,
} from '../lib/tickets';
import { buttonVariants } from '@/shared/components/ui/button';
import { FranjaCifras, CifraFranja } from '@/shared/components/ui/FranjaCifras';
import { Pantalla } from '@/shared/components/ui/Seccion';
import { Tabla, Th, Td, Fila } from '@/shared/components/ui/Tabla';
import Persona from '@/shared/components/ui/Persona';

/*
  Soporte (CRM#1307). Hasta el 01/12 aquí solo había «usa el icono flotante» y
  el enlace a Novedades: la lista de tickets vivía solo en el panel flotante,
  sin filtros, y al pulsar uno no se abría nada.

  Ahora la página tiene la lista, con filtros por estado, tipo, campus y quién lo
  abrió, el buscador, los tiempos de primera respuesta y de cierre, y «Ver
  recorrido». Cada fila abre su ficha (/soporte/:id). Lo que ve cada uno lo
  recorta el servidor, como siempre: quien no administra, los suyos.

  (Antes de eso, la lista de novedades escrita a mano en abril; lo nuevo de cada
  versión vive en Novedades, Diego 25/11.)
*/

/** Abre el formulario del panel flotante: es el mismo, no hay otro. */
const abrirNuevo = () => window.dispatchEvent(new Event('crm:open-ticket-create'));

export default function SoportePage() {
  const navigate = useNavigate();
  const { projects } = useProjectContext() as { projects: Array<{ id: number; nombre: string }> };
  // Quien atiende Soporte (`soporte.gestionar`, CRM#1316) ve las cifras y el filtro por autor.
  const { can } = usePermission();
  const administra = can('soporte.gestionar');

  const [estado, setEstado] = useState<TicketStatus | ''>('');
  const [kind, setKind] = useState<TicketKind | ''>('');
  const [campus, setCampus] = useState('');
  const [autor, setAutor] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [q, setQ] = useState('');
  const [tickets, setTickets] = useState<TicketDato[]>([]);
  const [cargando, setCargando] = useState(true);
  const [tiempos, setTiempos] = useState<TiemposTickets | null>(null);
  // #1424: que no llegó, dicho. Antes la lista caída era «Todavía no hay
  // tickets.» y las cifras caídas desaparecían.
  const [errorLista, setErrorLista] = useState<string | null>(null);
  const [errorTiempos, setErrorTiempos] = useState<string | null>(null);
  // Quién ha abierto tickets: se va llenando con lo que llega, para el filtro.
  const [autores, setAutores] = useState<Record<string, string>>({});
  const [vuelta, setVuelta] = useState(0);

  // El buscador espera a que se deje de escribir.
  useEffect(() => {
    const t = setTimeout(() => setQ(busqueda.trim()), 300);
    return () => clearTimeout(t);
  }, [busqueda]);

  useEffect(() => {
    let vivo = true;
    setCargando(true);
    cargarTickets({
      estado, kind, q,
      projectId: campus === 'general' ? 'general' : campus ? Number(campus) : '',
      abiertoPor: autor ? Number(autor) : '',
    }).then(({ tickets: lista, error }) => {
      if (!vivo) return;
      setTickets(lista);
      setErrorLista(error);
      setCargando(false);
      setAutores((prev) => {
        const out = { ...prev };
        for (const t of lista) if (t.autorId && t.autor) out[String(t.autorId)] = t.autor;
        return out;
      });
    });
    return () => { vivo = false; };
  }, [estado, kind, campus, autor, q, vuelta]);

  useEffect(() => {
    if (!administra) return;
    cargarTiempos().then((r) => { setTiempos(r.tiempos); setErrorTiempos(r.error); });
  }, [administra, vuelta]);

  // Lo que cambie en el panel flotante (un ticket nuevo, un estado) se ve aquí.
  useEffect(() => {
    const recargar = () => setVuelta((v) => v + 1);
    window.addEventListener('crm:tickets-changed', recargar);
    return () => window.removeEventListener('crm:tickets-changed', recargar);
  }, []);

  const hayFiltros = !!(estado || kind || campus || autor || busqueda);
  const opcionesAutor = useMemo(
    () => Object.entries(autores).sort((a, b) => a[1].localeCompare(b[1], 'es')),
    [autores],
  );

  function limpiar() {
    setEstado(''); setKind(''); setCampus(''); setAutor(''); setBusqueda('');
  }

  return (
    <Pantalla>
      <PageHeader
        title="Soporte"
        subtitle="Los tickets del CRM: ábrelos, respóndelos y déjalos resueltos con su solución."
        actions={(
          <div className="flex items-center gap-2">
            <VerRecorrido id="soporte" listo={!cargando} />
            <button
              type="button"
              onClick={abrirNuevo}
              data-recorrido="soporte-nuevo"
              className={buttonVariants()}
            >
              <Plus size={16} /> <span className="hidden sm:inline">Nuevo ticket</span><span className="sm:hidden">Nuevo</span>
            </button>
          </div>
        )}
      />

      {administra && errorTiempos && (
        <p role="alert" className="border-b border-border bg-destructive-soft px-4 py-2.5 text-sm text-destructive-soft-foreground lg:px-6">
          No se pudieron cargar las cifras de soporte: {errorTiempos}. «Actualizar» lo vuelve a intentar.
        </p>
      )}
      {administra && tiempos && (
        <FranjaCifras etiqueta="Cómo va soporte" recorrido="soporte-tiempos">
          <Cifra titulo="Abiertos" valor={String(tiempos.abiertos)} nota={`De ${tiempos.total} en total`} />
          <Cifra titulo="Sin responder" valor={String(tiempos.sinResponder)} nota="Abiertos que nadie ha contestado" />
          <Cifra titulo="Primera respuesta" valor={duracionCorta(tiempos.medianaRespuestaSeg)} nota="Lo normal (mediana)" />
          <Cifra titulo="Cierre" valor={duracionCorta(tiempos.medianaCierreSeg)} nota="Lo normal (mediana)" />
        </FranjaCifras>
      )}

      <div data-recorrido="soporte-filtros" className="border-b border-border bg-card px-4 py-2.5 lg:px-6">
        <BarraFiltros
          busqueda={busqueda}
          onBusqueda={setBusqueda}
          placeholder="Buscar por título, descripción o número…"
          desplegables={[
            {
              nombre: 'Estado', valor: estado, onChange: (v) => setEstado(v as TicketStatus | ''),
              opciones: [{ value: '', label: 'Todos los estados' },
                ...(Object.keys(TICKET_STATUS) as TicketStatus[]).map((k) => ({ value: k, label: TICKET_STATUS[k].label }))],
            },
            {
              nombre: 'Tipo', valor: kind, onChange: (v) => setKind(v as TicketKind | ''),
              opciones: [{ value: '', label: 'Todos los tipos' },
                ...(Object.keys(TICKET_KIND) as TicketKind[]).map((k) => ({ value: k, label: TICKET_KIND[k].label }))],
            },
            {
              nombre: 'Campus', valor: campus, onChange: setCampus,
              opciones: [{ value: '', label: 'Todos los campus' }, { value: 'general', label: 'General (sin campus)' },
                ...projects.map((p) => ({ value: String(p.id), label: p.nombre }))],
            },
          ]}
          extra={administra ? (
            <select
              aria-label="Quién lo abrió"
              value={autor}
              onChange={(e) => setAutor(e.target.value)}
              className="h-8 max-w-44 rounded-md border border-border bg-card px-2.5 text-sm text-foreground"
            >
              <option value="">Lo abrió: cualquiera</option>
              {opcionesAutor.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
            </select>
          ) : null}
          hayFiltros={hayFiltros}
          onLimpiar={limpiar}
          onActualizar={() => setVuelta((v) => v + 1)}
          actualizando={cargando}
        />
      </div>

      <section aria-label="Tickets" data-recorrido="soporte-lista">
        {!cargando && errorLista && (
          <p role="alert" className="px-4 py-10 text-center text-sm text-destructive lg:px-6">
            No se pudieron cargar los tickets: {errorLista}. «Actualizar» lo vuelve a intentar.
          </p>
        )}
        {!cargando && !errorLista && tickets.length === 0 && (
          <EmptyState icon={Ticket} title={hayFiltros ? 'Ningún ticket con estos filtros.' : 'Todavía no hay tickets.'}
            action={hayFiltros ? <button type="button" onClick={limpiar} className="text-sm font-medium text-primary hover:underline">Quitar los filtros</button> : null} />
        )}
        {tickets.length > 0 && (
          <Tabla>
              <thead>
                <tr>
                  <Th className="max-sm:first:pl-4">Ticket</Th>
                  <Th>Estado</Th>
                  <Th className="max-md:hidden">Lo reporta</Th>
                  <Th numero className="max-lg:hidden">Primera respuesta</Th>
                  <Th numero className="max-lg:hidden">Cierre</Th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <FilaTicket key={t.id} ticket={t} administra={administra} onAbrir={() => navigate(`/soporte/${t.id}`)} onCambiado={() => setVuelta((v) => v + 1)} />
                ))}
              </tbody>
          </Tabla>
        )}
        {tickets.length >= 200 && (
          <p className="px-4 py-2.5 text-xs text-muted-foreground lg:px-6">Salen los 200 más recientes: filtra para ver los demás.</p>
        )}
      </section>

      <Link
        to="/novedades"
        className="group flex items-center gap-3 border-t border-border px-4 py-3.5 transition-colors hover:bg-muted/40 lg:px-6"
      >
        <Sparkle size={16} aria-hidden="true" className="flex-shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 text-sm">
          <span className="font-medium text-foreground">Novedades{ETIQUETA_VERSION ? ` de la ${ETIQUETA_VERSION}` : ''}</span>
          <span className="text-muted-foreground max-sm:block sm:ml-2">Lo nuevo y lo arreglado en cada versión del CRM.</span>
        </span>
        <ArrowRight size={16} aria-hidden="true" className="flex-shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </Link>
    </Pantalla>
  );
}

function Cifra({ titulo, valor, nota }: { titulo: string; valor: string; nota: string }) {
  return <CifraFranja titulo={titulo} cifra={valor} detalle={nota} />;
}

function FilaTicket({ ticket: t, administra, onAbrir, onCambiado }: {
  ticket: TicketDato;
  administra: boolean;
  onAbrir: () => void;
  onCambiado: () => void;
}) {
  const status = TICKET_STATUS[t.status] || TICKET_STATUS.open;
  const kind = TICKET_KIND[t.kind] || TICKET_KIND.question;
  const KindIcon = KIND_ICON[t.kind] || Question;
  const respuesta = segundosEntre(t.createdAt, t.primeraRespuestaAt);
  const cierre = segundosEntre(t.createdAt, t.cerradoAt);
  // Una petición de acceso la mueve su propia pantalla (con su permiso): aquí, su etiqueta.
  const conDesplegable = administra && t.kind !== 'access';
  return (
    <Fila className="cursor-pointer" onClick={onAbrir}>
      <Td className="whitespace-normal py-2.5 max-sm:first:pl-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 grid h-8 w-8 flex-shrink-0 place-items-center rounded-[7px] bg-muted text-muted-foreground max-sm:hidden">
            <KindIcon size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <Link to={`/soporte/${t.id}`} onClick={(e) => e.stopPropagation()} className="font-medium leading-snug hover:underline">
              {t.title}
            </Link>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {kind.label} · #{t.id} · {fechaCorta(t.createdAt)} · <span>{t.projectName || 'General'}</span>
            </div>
          </div>
        </div>
      </Td>
      <Td className="w-40" onClick={(e) => e.stopPropagation()}>
        {conDesplegable
          ? <EstadoTicket ticket={t} onCambiado={onCambiado} />
          : <span className={`inline-flex rounded-full px-2 py-px text-xs font-medium ${TONE_BG[status.tone]}`}>{status.label}</span>}
      </Td>
      <Td className="max-md:hidden">
        <Persona anchoClassName="max-w-52 2xl:max-w-80" nombre={t.autor || '—'} debajo={t.apuntadoPor ? <>lo apuntó {t.apuntadoPor}</> : undefined} />
      </Td>
      <Td numero className="max-lg:hidden">
        {respuesta == null
          ? <span className="inline-flex rounded-full bg-warning-soft px-2 py-px text-xs font-medium text-warning-soft-foreground">Sin responder</span>
          : duracionCorta(respuesta)}
      </Td>
      <Td numero className="max-lg:hidden">
        {cierre == null ? <span className="text-tenue">—</span> : duracionCorta(cierre)}
      </Td>
    </Fila>
  );
}
