import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import PageHeader from '@/shared/components/ui/PageHeader';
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
    <div className="space-y-5 pb-8 [&_[data-recorrido]]:scroll-mt-40">
      <PageHeader
        title="Soporte"
        subtitle="Los tickets del CRM: ábrelos, respóndelos y déjalos resueltos con su solución."
        actions={(
          <div className="flex flex-wrap gap-2">
            <VerRecorrido id="soporte" listo={!cargando} />
            <button
              type="button"
              onClick={abrirNuevo}
              data-recorrido="soporte-nuevo"
              className="h-8 px-3 inline-flex items-center gap-1.5 rounded-md bg-primary text-primary-foreground text-[12px] font-semibold hover:opacity-90"
            >
              <Plus size={14} weight="bold" /> Nuevo ticket
            </button>
          </div>
        )}
      />

      {administra && errorTiempos && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive-soft px-3 py-2 text-sm text-destructive-soft-foreground">
          No se pudieron cargar las cifras de soporte: {errorTiempos}. «Actualizar» lo vuelve a intentar.
        </p>
      )}
      {administra && tiempos && (
        <section aria-label="Cómo va soporte" data-recorrido="soporte-tiempos" className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Cifra titulo="Abiertos" valor={String(tiempos.abiertos)} nota={`de ${tiempos.total} en total`} />
          <Cifra titulo="Sin responder" valor={String(tiempos.sinResponder)} nota="abiertos que nadie ha contestado" />
          <Cifra titulo="Primera respuesta" valor={duracionCorta(tiempos.medianaRespuestaSeg)} nota="lo normal (mediana)" />
          <Cifra titulo="Cierre" valor={duracionCorta(tiempos.medianaCierreSeg)} nota="lo normal (mediana)" />
        </section>
      )}

      <div data-recorrido="soporte-filtros">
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
              className="h-10 rounded-md border border-border bg-card px-3 text-normal font-medium text-foreground max-w-[180px]"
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

      <section aria-label="Tickets" data-recorrido="soporte-lista" className="bg-card border border-border rounded-lg overflow-hidden">
        {!cargando && errorLista && (
          <p role="alert" className="p-6 text-center text-sm text-destructive">
            No se pudieron cargar los tickets: {errorLista}. «Actualizar» lo vuelve a intentar.
          </p>
        )}
        {!cargando && !errorLista && tickets.length === 0 && (
          <div className="p-6 text-center text-sm text-muted-foreground">
            {hayFiltros ? 'Ningún ticket con estos filtros.' : 'Todavía no hay tickets.'}
          </div>
        )}
        {tickets.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="text-left font-semibold px-3 py-2">Ticket</th>
                  <th className="text-left font-semibold px-3 py-2">Estado</th>
                  <th className="text-left font-semibold px-3 py-2 max-md:hidden">Campus</th>
                  <th className="text-left font-semibold px-3 py-2 max-md:hidden">Lo reporta</th>
                  <th className="text-left font-semibold px-3 py-2 max-lg:hidden">Primera respuesta</th>
                  <th className="text-left font-semibold px-3 py-2 max-lg:hidden">Cierre</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <FilaTicket key={t.id} ticket={t} administra={administra} onAbrir={() => navigate(`/soporte/${t.id}`)} onCambiado={() => setVuelta((v) => v + 1)} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {tickets.length >= 200 && (
          <p className="px-3 py-2 text-xs text-muted-foreground border-t border-border">Salen los 200 más recientes: filtra para ver los demás.</p>
        )}
      </section>

      <p className="text-xs text-muted-foreground flex items-center gap-1.5">
        <Ticket size={12} weight="regular" className="text-primary" />
        También puedes abrir y ver tus tickets desde el icono <strong className="text-foreground">flotante</strong> de la esquina inferior derecha, estés donde estés.
      </p>

      <Link
        to="/novedades"
        className="flex items-center gap-3 bg-card border border-border rounded-lg p-4 hover:border-primary/30 transition-colors"
      >
        <Sparkle size={18} weight="duotone" className="text-primary flex-shrink-0" />
        <span className="flex-1 min-w-0">
          <span className="block font-semibold text-sm">
            Novedades{ETIQUETA_VERSION ? ` de la ${ETIQUETA_VERSION}` : ''}
          </span>
          <span className="block text-xs text-muted-foreground">
            Lo nuevo y lo arreglado en cada versión del CRM.
          </span>
        </span>
        <ArrowRight size={14} weight="bold" className="text-muted-foreground flex-shrink-0" />
      </Link>
    </div>
  );
}

function Cifra({ titulo, valor, nota }: { titulo: string; valor: string; nota: string }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{titulo}</p>
      <p className="text-xl font-bold tabular-nums mt-0.5">{valor}</p>
      <p className="text-[11px] text-muted-foreground">{nota}</p>
    </div>
  );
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
    <tr className="border-t border-border hover:bg-muted/30 cursor-pointer" onClick={onAbrir}>
      <td className="px-3 py-2 align-top">
        <Link to={`/soporte/${t.id}`} onClick={(e) => e.stopPropagation()} className="font-semibold hover:underline leading-snug">
          {t.title}
        </Link>
        <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mt-0.5">
          <KindIcon size={11} weight="duotone" /> {kind.label} · <span className="font-mono">#{t.id}</span> · {fechaCorta(t.createdAt)}
        </div>
      </td>
      <td className="px-3 py-2 align-top w-40" onClick={(e) => e.stopPropagation()}>
        {conDesplegable
          ? <EstadoTicket ticket={t} onCambiado={onCambiado} />
          : <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded ${TONE_BG[status.tone]}`}>{status.label}</span>}
      </td>
      <td className="px-3 py-2 align-top max-md:hidden">{t.projectName || <span className="text-muted-foreground">General</span>}</td>
      <td className="px-3 py-2 align-top max-md:hidden">
        {t.autor || '—'}
        {t.apuntadoPor && <div className="text-[11px] text-muted-foreground">lo apuntó {t.apuntadoPor}</div>}
      </td>
      <td className="px-3 py-2 align-top max-lg:hidden tabular-nums">
        {respuesta == null ? <span className="text-warning-soft-foreground">Sin responder</span> : duracionCorta(respuesta)}
      </td>
      <td className="px-3 py-2 align-top max-lg:hidden tabular-nums">
        {cierre == null ? <span className="text-muted-foreground">—</span> : duracionCorta(cierre)}
      </td>
    </tr>
  );
}
