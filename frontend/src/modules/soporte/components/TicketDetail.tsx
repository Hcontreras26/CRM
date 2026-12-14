import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from '@/shared/hooks/useToast';
import usePermission from '@/shared/hooks/usePermission';
import {
  Paperclip, PaperPlaneRight, CheckCircle, LockSimple, ArrowSquareOut, Question, CircleNotch,
} from '@phosphor-icons/react';
import EstadoTicket from './EstadoTicket';
import { TONE_BG, KIND_ICON, fechaHora } from './ticketUi';
import { resumenDeAcceso } from '../lib/accesos';
import {
  cargarTicket, addComment, subirAdjunto, abrirAdjunto,
  duracionCorta, segundosEntre,
  TICKET_STATUS, TICKET_SEVERITY, TICKET_KIND,
  type Ticket,
} from '../lib/tickets';

/**
 * LA FICHA DE UN TICKET (CRM#1307).
 *
 * Al pulsar un ticket no se abría nada: no se veía entero ni su conversación,
 * y no había dónde responder (la API existía; ninguna pantalla la usaba). La
 * noche del 30/11 la solución hubo que escribirla dentro de la descripción.
 *
 * Aquí está todo: sus campos (pasos, esperado/observado, por qué importa, la
 * URL), los adjuntos, la solución si está resuelto, el hilo y la caja para
 * responder con la casilla «Nota interna» (solo quien administra; esa nota no
 * la ve quien lo abrió). La misma ficha sirve en el panel flotante y en
 * /soporte/:id.
 */
export default function TicketDetail({ id, enPanel = false }: {
  id: string;
  /** En el panel flotante: el enlace «Abrir en Soporte» lleva a la página. */
  enPanel?: boolean;
}) {
  const { can } = usePermission();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [cargando, setCargando] = useState(true);
  // #1424: el servidor caído no es «no existe». Si ya se veía el ticket y falla
  // una recarga, se sigue viendo.
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    const r = await cargarTicket(id);
    setError(r.error);
    if (!r.error) setTicket(r.ticket);
    setCargando(false);
  }, [id]);

  useEffect(() => { setCargando(true); cargar(); }, [cargar]);

  if (cargando) {
    return (
      <div className="flex-1 flex items-center justify-center p-6 text-sm text-muted-foreground gap-2">
        <CircleNotch size={16} className="animate-spin" /> Cargando el ticket…
      </div>
    );
  }
  if (!ticket && error) {
    return (
      <div className="flex-1 p-6 text-sm space-y-3">
        <p role="alert" className="text-destructive">No se pudo cargar el ticket: {error}.</p>
        <button type="button" onClick={() => { setCargando(true); cargar(); }}
          className="h-8 px-3 rounded-lg border border-border text-sm font-semibold hover:bg-muted">
          Reintentar
        </button>
      </div>
    );
  }
  if (!ticket) {
    return (
      <div className="flex-1 p-6 text-sm text-muted-foreground">
        Este ticket no existe o no es de tu alcance.
      </div>
    );
  }

  const esAcceso = ticket.kind === 'access';
  // Atender el ticket (estado, nota interna): «Atender tickets de Soporte» (`soporte.gestionar`,
  // CRM#1316). En una petición de acceso, quien las gestiona.
  const administra = can('soporte.gestionar');
  const mueveEstado = esAcceso ? can('accesos.gestionar') : administra;
  const status = TICKET_STATUS[ticket.status] || TICKET_STATUS.open;
  const severity = TICKET_SEVERITY[ticket.severity] || TICKET_SEVERITY.low;
  const kind = TICKET_KIND[ticket.kind] || TICKET_KIND.question;
  const KindIcon = KIND_ICON[ticket.kind] || Question;
  const comentarios = ticket.comments || [];
  const solucion = [...comentarios].reverse().find((c) => c.esSolucion);
  const queSePide = esAcceso ? resumenDeAcceso(ticket.acceso) : [];
  const respuesta = segundosEntre(ticket.createdAt, ticket.primeraRespuestaAt);
  const cierre = segundosEntre(ticket.createdAt, ticket.cerradoAt);

  return (
    <div className="flex-1 overflow-y-auto sidebar-scroll p-4 space-y-4" data-recorrido="soporte-ficha">
      <header className="space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <KindIcon size={14} weight="duotone" className="text-muted-foreground" />
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{kind.label}</span>
          <span className="text-[10px] font-mono text-muted-foreground">#{ticket.id}</span>
          {!mueveEstado && <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${TONE_BG[status.tone]}`}>{status.label}</span>}
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${TONE_BG[severity.tone]}`}>{severity.label}</span>
          {enPanel && (
            <Link to={`/soporte/${ticket.id}`} className="ml-auto inline-flex items-center gap-1 text-[11px] text-primary hover:underline">
              Abrir en Soporte <ArrowSquareOut size={11} />
            </Link>
          )}
        </div>
        <h3 className="text-base font-semibold leading-snug">{ticket.title}</h3>
        {mueveEstado && (
          <div className="flex items-center gap-2" data-recorrido="soporte-estado">
            <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Estado</span>
            <div className="w-44"><EstadoTicket ticket={ticket} onCambiado={(t) => (t ? setTicket(t) : cargar())} /></div>
          </div>
        )}
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-xs">
          <dt className="text-muted-foreground">Lo reporta</dt>
          <dd>{ticket.autor || '—'}{ticket.apuntadoPor && <span className="text-muted-foreground"> · lo apuntó {ticket.apuntadoPor}</span>}</dd>
          <dt className="text-muted-foreground">Campus</dt>
          <dd>{ticket.projectName || 'General (sin campus)'}</dd>
          <dt className="text-muted-foreground">Abierto</dt>
          <dd>{fechaHora(ticket.createdAt)}</dd>
          <dt className="text-muted-foreground">Primera respuesta</dt>
          <dd>{respuesta == null ? 'Aún sin responder' : `a las ${duracionCorta(respuesta)}`}</dd>
          {ticket.cerradoAt && (
            <>
              <dt className="text-muted-foreground">Cerrado</dt>
              <dd>{fechaHora(ticket.cerradoAt)} · en {duracionCorta(cierre)}</dd>
            </>
          )}
        </dl>
      </header>

      {solucion && (
        <section className="rounded-md border border-success/30 bg-success-soft/40 p-3">
          <h4 className="flex items-center gap-1.5 text-xs font-semibold text-success-soft-foreground mb-1">
            <CheckCircle size={14} weight="fill" /> Solución
          </h4>
          <p className="text-sm whitespace-pre-wrap">{solucion.body}</p>
          <p className="text-[10px] text-muted-foreground mt-1">{solucion.autor || 'Soporte'} · {fechaHora(solucion.createdAt)}</p>
        </section>
      )}

      <section className="space-y-3 text-sm">
        {queSePide.length > 0 && (
          <ul className="space-y-0.5 text-xs">{queSePide.map((l) => <li key={l} className="font-medium">{l}</li>)}</ul>
        )}
        <Campo titulo={ticket.kind === 'bug' ? '¿Qué sucedió?' : ticket.kind === 'feature' ? 'La idea' : 'Descripción'} texto={ticket.description} />
        <Campo titulo="Pasos para reproducir" texto={ticket.steps} mono />
        <Campo titulo="Esperaba que…" texto={ticket.expected} />
        <Campo titulo="Pero en lugar de eso…" texto={ticket.actual} />
        <Campo titulo="¿Por qué importa?" texto={ticket.whyItMatters} />
        {ticket.url && (
          <div>
            <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-0.5">URL de la página</h4>
            <a href={ticket.url} target="_blank" rel="noopener noreferrer" className="text-xs font-mono text-primary break-all hover:underline">{ticket.url}</a>
          </div>
        )}
        {ticket.attachments?.length > 0 && (
          <div>
            <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-1">Adjuntos</h4>
            <ul className="flex flex-wrap gap-1.5">
              {ticket.attachments.map((a) => (
                <li key={a.id ?? a.name}>
                  <button
                    type="button"
                    onClick={() => a.id && abrirAdjunto(a.id).catch(() => toast({ title: 'No se pudo abrir el adjunto', variant: 'destructive' }))}
                    className="inline-flex items-center gap-1 h-7 px-2 rounded-md border border-border bg-muted/30 text-xs hover:border-primary/40"
                  >
                    <Paperclip size={12} /> <span className="max-w-[180px] truncate">{a.name}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section className="space-y-2" aria-label="Conversación">
        <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          Conversación {comentarios.length > 0 && `(${comentarios.length})`}
        </h4>
        {comentarios.length === 0 && <p className="text-xs text-muted-foreground">Nadie ha respondido todavía.</p>}
        <ol className="space-y-2">
          {comentarios.map((c) => (
            <li
              key={c.id}
              className={`rounded-md border p-2.5 text-sm ${
                c.esSolucion ? 'border-success/30 bg-success-soft/30'
                  : c.interna ? 'border-warning/30 bg-warning-soft/30' : 'border-border bg-background'
              }`}
            >
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mb-0.5 flex-wrap">
                <span className="font-semibold text-foreground">{c.autor || 'Alguien del equipo'}</span>
                <span>· {fechaHora(c.createdAt)}</span>
                {c.interna && <span className="inline-flex items-center gap-0.5 font-semibold text-warning-soft-foreground"><LockSimple size={10} /> Nota interna</span>}
                {c.esSolucion && <span className="inline-flex items-center gap-0.5 font-semibold text-success-soft-foreground"><CheckCircle size={10} weight="fill" /> Solución</span>}
              </div>
              <p className="whitespace-pre-wrap">{c.body}</p>
            </li>
          ))}
        </ol>
      </section>

      <Responder ticket={ticket} administra={administra} onRespondido={(t) => (t ? setTicket(t) : cargar())} />
    </div>
  );
}

function Campo({ titulo, texto, mono = false }: { titulo: string; texto?: string; mono?: boolean }) {
  if (!texto) return null;
  return (
    <div>
      <h4 className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-0.5">{titulo}</h4>
      <p className={`whitespace-pre-wrap ${mono ? 'font-mono text-xs' : ''}`}>{texto}</p>
    </div>
  );
}

const MAX_ADJUNTO = 5 * 1024 * 1024;

/** La caja de responder, con «Nota interna» para quien administra y un adjunto opcional. */
function Responder({ ticket, administra, onRespondido }: {
  ticket: Ticket;
  administra: boolean;
  onRespondido: (t: Ticket | null) => void;
}) {
  const [texto, setTexto] = useState('');
  const [interna, setInterna] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const fichero = useRef<HTMLInputElement>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!texto.trim() || enviando) return;
    setEnviando(true);
    try {
      const t = await addComment(ticket.id, texto, administra && interna);
      setTexto('');
      setInterna(false);
      toast({ title: interna ? 'Nota interna guardada' : 'Respuesta enviada' });
      onRespondido(t);
    } catch (err) {
      toast({ title: 'No se pudo enviar', description: (err as Error)?.message, variant: 'destructive' });
    } finally {
      setEnviando(false);
    }
  }

  async function adjuntar(files: FileList | null) {
    const f = files?.[0];
    if (!f) return;
    if (f.size > MAX_ADJUNTO) {
      toast({ title: 'Archivo muy grande', description: 'Máximo 5 MB.', variant: 'destructive' });
      return;
    }
    try {
      await subirAdjunto(ticket.id, f);
      toast({ title: 'Adjunto subido' });
      onRespondido(null);
    } catch (err) {
      toast({ title: 'No se pudo subir', description: (err as Error)?.message, variant: 'destructive' });
    } finally {
      if (fichero.current) fichero.current.value = '';
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-2 border-t border-border pt-3" data-recorrido="soporte-responder">
      <label className="block">
        <span className="sr-only">Respuesta</span>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={3}
          maxLength={20000}
          placeholder={interna ? 'Nota para el equipo (no la ve quien lo reportó)' : 'Escribe una respuesta…'}
          className={`w-full px-3 py-2 rounded-md border text-sm resize-y ${interna ? 'border-warning/40 bg-warning-soft/20' : 'border-border bg-muted/30'}`}
        />
      </label>
      <div className="flex items-center gap-2 flex-wrap">
        {administra && (
          <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer select-none">
            <input type="checkbox" checked={interna} onChange={(e) => setInterna(e.target.checked)} className="accent-current" />
            <LockSimple size={12} /> Nota interna
          </label>
        )}
        <button
          type="button"
          onClick={() => fichero.current?.click()}
          className="inline-flex items-center gap-1 h-8 px-2 rounded-md text-xs text-muted-foreground hover:text-foreground hover:bg-muted"
        >
          <Paperclip size={12} /> Adjuntar
        </button>
        {/* Lo que admite el servidor (`uploadDoc`): PDF, PNG, JPG o WEBP. */}
        <input ref={fichero} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => adjuntar(e.target.files)} aria-label="Adjuntar un archivo al ticket" />
        <button
          type="submit"
          disabled={!texto.trim() || enviando}
          className="ml-auto inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-primary text-primary-foreground text-xs font-semibold hover:opacity-90 disabled:opacity-50"
        >
          <PaperPlaneRight size={12} weight="bold" /> {interna ? 'Guardar nota' : 'Responder'}
        </button>
      </div>
    </form>
  );
}
