import { useEffect, useState, lazy, Suspense } from 'react';
import { toast } from '@/shared/hooks/useToast';
import Portal from '@/shared/components/ui/portal';
import { buttonVariants } from '@/shared/components/ui/button';

const ConfirmDialog = lazy(() => import('@/shared/components/ui/ConfirmDialog'));
const CreateTicketForm = lazy(() => import('./CreateTicketForm'));
const TicketDetail = lazy(() => import('./TicketDetail'));
import {
  Ticket, Plus, X, Question, Trash, ArrowLeft, ChatCircle,
} from '@phosphor-icons/react';
import usePermission from '@/shared/hooks/usePermission';
import { resumenDeAcceso } from '../lib/accesos';
import EstadoTicket from './EstadoTicket';
import { TONE_BG, KIND_ICON, fechaCorta } from './ticketUi';
import {
  cargarTickets, deleteTicket,
  type Ticket as TicketDato,
  TICKET_STATUS, TICKET_SEVERITY, TICKET_KIND,
} from '../lib/tickets';

type Vista = 'list' | 'create' | 'detail';

/** Abre la ficha de un ticket en el panel desde cualquier sitio del CRM. */
export function abrirTicketEnPanel(id: string) {
  window.dispatchEvent(new CustomEvent('crm:open-ticket', { detail: { id } }));
}

export default function TicketsLauncher({ sinBoton = false }: { sinBoton?: boolean } = {}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<Vista>('list');
  // El ticket abierto en la ficha (CRM#1307): antes pulsar uno no abría nada.
  const [abierto, setAbierto] = useState<string | null>(null);
  // Arranca vacio y se carga en el efecto: los tickets ya no estan en el
  // navegador, vienen del servidor (#38). El evento `crm:tickets-changed` que
  // ya existia sigue siendo lo que dispara la recarga.
  const [tickets, setTickets] = useState<TicketDato[]>([]);
  // #1424: con el servidor caído el panel decía «Sin tickets aún».
  const [errorLista, setErrorLista] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    function onChange() { cargarTickets().then((r) => { if (vivo) { setTickets(r.tickets); setErrorLista(r.error); } }); }
    onChange();
    function onOpen() { setOpen(true); setView('list'); }
    function onOpenCreate() { setOpen(true); setView('create'); }
    function onOpenTicket(e: Event) {
      const id = (e as CustomEvent<{ id?: string }>).detail?.id;
      if (!id) return;
      setAbierto(String(id));
      setView('detail');
      setOpen(true);
    }
    window.addEventListener('crm:tickets-changed', onChange);
    window.addEventListener('crm:open-tickets', onOpen);
    window.addEventListener('crm:open-ticket-create', onOpenCreate);
    window.addEventListener('crm:open-ticket', onOpenTicket);
    return () => {
      vivo = false;
      window.removeEventListener('crm:tickets-changed', onChange);
      window.removeEventListener('crm:open-tickets', onOpen);
      window.removeEventListener('crm:open-ticket-create', onOpenCreate);
      window.removeEventListener('crm:open-ticket', onOpenTicket);
    };
  }, []);

  // Esc cierra
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) { if (e.key === 'Escape') setOpen(false); }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  const unread = tickets.filter((t) => t.status === 'open').length;

  function abrir(id: string) {
    setAbierto(id);
    setView('detail');
  }

  const titulo = view === 'list' ? 'Tickets de soporte' : view === 'create' ? 'Nuevo ticket' : `Ticket #${abierto}`;
  // Sin la lista no se sabe cuántos hay: nada de «0 tickets» (#1424).
  const subtitulo = view === 'list'
    ? (errorLista ? 'No se pudieron cargar' : `${tickets.length} ${tickets.length === 1 ? 'ticket' : 'tickets'}`)
    : view === 'create' ? 'Cuéntanos lo que pasa: cuanto más detalle, mejor.' : 'Todo el ticket y su conversación';

  return (
    <Portal>
      {/* En Soporte lo abren los botones de la propia pantalla: ahí no flota ninguno. */}
      {!sinBoton && <button
        onClick={() => { setOpen((v) => !v); setView('list'); }}
        title="Tickets de soporte"
        aria-label="Abrir panel de tickets"
        aria-expanded={open}
        className={`fixed bottom-5 right-5 z-50 w-12 h-12 rounded-full shadow-lg flex items-center justify-center transition-all duration-200 ${
          open
            ? 'bg-foreground text-background scale-95'
            : 'bg-card border border-border text-muted-foreground hover:text-foreground hover:border-primary/40 hover:scale-105'
        }`}
      >
        {open ? <X size={18} weight="bold" /> : <Ticket size={20} weight="regular" />}
        {!open && unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-warning text-warning-foreground text-[10px] font-medium flex items-center justify-center border-2 border-card">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>}

      {open && (
        <>
          <div aria-hidden="true" onClick={() => setOpen(false)} className="fixed inset-0 bg-black/20 backdrop-blur-[1px] z-40 max-lg:z-[59] animate-in fade-in duration-150 lg:hidden" />
          <aside
            role="dialog"
            aria-label="Panel de tickets"
            className="fixed top-0 right-0 bottom-0 z-40 max-lg:z-[60] w-full lg:w-[480px] bg-card border-l border-border shadow-2xl flex flex-col animate-in slide-in-from-right duration-200"
          >
            <header className="flex items-center justify-between px-4 py-3 border-b border-border bg-muted/20 flex-shrink-0">
              <div className="flex items-center gap-2">
                {view !== 'list' && (
                  <button
                    onClick={() => setView('list')}
                    aria-label="Volver"
                    className="h-8 w-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted"
                  >
                    <ArrowLeft size={14} weight="bold" />
                  </button>
                )}
                <div>
                  <h2 className="text-sm font-semibold">{titulo}</h2>
                  <p className="text-xs text-muted-foreground">{subtitulo}</p>
                </div>
              </div>
              <div className="flex items-center gap-1">
                {view === 'list' && (
                  <button
                    onClick={() => setView('create')}
                    className={buttonVariants()}
                  >
                    <Plus size={12} weight="bold" /> Nuevo
                  </button>
                )}
                <button
                  onClick={() => setOpen(false)}
                  aria-label="Cerrar"
                  className="h-8 w-8 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground hover:bg-muted"
                >
                  <X size={14} weight="bold" />
                </button>
              </div>
            </header>

            {view === 'list' && (errorLista
              ? (
                <div className="flex-1 p-6 text-sm space-y-3">
                  <p role="alert" className="text-destructive">No se pudieron cargar tus tickets: {errorLista}.</p>
                  <button type="button" onClick={() => window.dispatchEvent(new Event('crm:tickets-changed'))}
                    className="h-8 px-3 rounded-lg border border-border text-sm font-semibold hover:bg-muted">
                    Reintentar
                  </button>
                </div>
              )
              : <TicketsList tickets={tickets} onCreate={() => setView('create')} onOpen={abrir} />)}
            {view === 'create' && <Suspense fallback={null}><CreateTicketForm onSubmitted={() => setView('list')} /></Suspense>}
            {view === 'detail' && abierto && <Suspense fallback={null}><TicketDetail key={abierto} id={abierto} enPanel /></Suspense>}
          </aside>
        </>
      )}
    </Portal>
  );
}

function TicketsList({ tickets, onCreate, onOpen }: {
  tickets: TicketDato[];
  onCreate: () => void;
  onOpen: (id: string) => void;
}) {
  if (tickets.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
          <Ticket size={28} weight="duotone" className="text-primary" />
        </div>
        <div className="max-w-[260px]">
          <h3 className="font-semibold text-sm mb-1">Sin tickets aún</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Cuando algo no funcione o quieras pedir una mejora, crea un ticket. El equipo responde por aquí.
          </p>
        </div>
        <button
          onClick={onCreate}
          className={buttonVariants()}
        >
          <Plus size={14} weight="bold" /> Crear primer ticket
        </button>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto sidebar-scroll p-3 space-y-2">
      {tickets.map((t) => <TicketCard key={t.id} ticket={t} onOpen={() => onOpen(t.id)} />)}
    </div>
  );
}

function TicketCard({ ticket, onOpen }: { ticket: TicketDato; onOpen: () => void }) {
  const status = TICKET_STATUS[ticket.status] || TICKET_STATUS.open;
  const severity = TICKET_SEVERITY[ticket.severity] || TICKET_SEVERITY.low;
  const kind = TICKET_KIND[ticket.kind] || TICKET_KIND.question;
  const KindIcon = KIND_ICON[ticket.kind] || Question;
  const [confirmOpen, setConfirmOpen] = useState(false);
  // Cambiar el estado y borrar un ticket es cosa de quien administra (el servidor lo exige igual:
  // a un usuario raso le devolvería 403 y, como estas llamadas no muestran el error, fallaría callado).
  // Una petición de acceso (CRM#820) la mueve quien tiene «Gestionar las peticiones de acceso».
  const { can } = usePermission();
  const esAcceso = ticket.kind === 'access';
  const administra = esAcceso ? can('accesos.gestionar') : can('soporte.gestionar');
  const queSePide = esAcceso ? resumenDeAcceso(ticket.acceso) : [];

  function doDelete() {
    setConfirmOpen(false);
    deleteTicket(ticket.id);
    toast({ title: 'Ticket eliminado' });
  }

  // Toda la tarjeta abre la ficha (CRM#1307). Lo de dentro que actúa (estado,
  // borrar) no la abre: corta el clic.
  const noAbrir = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <article
      role="button"
      tabIndex={0}
      aria-label={`Abrir el ticket #${ticket.id}: ${ticket.title}`}
      onClick={onOpen}
      onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onOpen(); } }}
      className="bg-background border border-border rounded-lg p-3 hover:border-primary/30 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <header className="flex items-center gap-2 mb-1.5 flex-wrap">
        <KindIcon size={14} weight="duotone" className="text-muted-foreground" />
        <span className="text-secundario font-medium text-muted-foreground">{kind.label}</span>
        <span className="text-[11px] font-mono text-muted-foreground">#{ticket.id}</span>
        {!administra && <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${TONE_BG[status.tone]}`}>{status.label}</span>}
        <span className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${TONE_BG[severity.tone]}`}>{severity.label}</span>
        {administra && (
          <div className="ml-auto flex items-center gap-1" onClick={noAbrir} onKeyDown={noAbrir}>
            <div className="w-36"><EstadoTicket ticket={ticket} /></div>
            <button onClick={() => setConfirmOpen(true)} title="Eliminar" aria-label="Eliminar ticket" className="h-6 w-6 inline-flex items-center justify-center rounded text-muted-foreground hover:text-destructive hover:bg-destructive-soft">
              <Trash size={12} />
            </button>
          </div>
        )}
      </header>
      <p className="text-sm font-semibold leading-snug">{ticket.title}</p>
      {queSePide.length > 0 && (
        <ul className="mt-1 space-y-0.5 text-xs">
          {queSePide.map((l) => <li key={l} className="font-medium">{l}</li>)}
        </ul>
      )}
      {ticket.description && <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5 whitespace-pre-wrap">{ticket.description}</p>}
      <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground/70 flex-wrap">
        <span>{fechaCorta(ticket.createdAt)}</span>
        {ticket.autor && <><span>·</span><span>{ticket.autor}</span></>}
        <span>·</span><span>{ticket.projectName || 'General'}</span>
        <span className="ml-auto inline-flex items-center gap-0.5 text-primary"><ChatCircle size={11} /> Ver y responder</span>
      </div>
      <div onClick={noAbrir}>
        <Suspense fallback={null}>
          <ConfirmDialog
            open={confirmOpen}
            title="Eliminar ticket"
            message="¿Eliminar este ticket? No se puede recuperar."
            confirmLabel="Eliminar"
            tone="destructive"
            onConfirm={doDelete}
            onCancel={() => setConfirmOpen(false)}
          />
        </Suspense>
      </div>
    </article>
  );
}
