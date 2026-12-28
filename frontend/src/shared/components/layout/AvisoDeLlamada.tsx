import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { PhoneCall, VideoCamera, X, BellRinging } from '@phosphor-icons/react';
import client from '@/shared/api/client';
import { moduloApagado } from '@/shared/lib/modulos';

/**
 * «Te estan llamando por WhatsApp».
 *
 * Se monta una vez en AppLayout, asi que avisa desde CUALQUIER pantalla del CRM
 * — que es de lo que se trata: la llamada se pierde justamente cuando la gestora
 * esta en Prospectos o en Facturacion y el movil esta en el bolso.
 *
 * Lo que NO hace, y se dice claro en el cartel: coger la llamada. Por esta via
 * WhatsApp no da canal de audio, la voz vive en la aplicacion del movil y va
 * cifrada punto a punto. El aviso sirve para que le de tiempo a sacar el
 * telefono, no para descolgar aqui. Prometer un boton de contestar seria
 * mentir, y ademas la gestora perderia la llamada buscandolo.
 */

// Cada cuanto se pregunta. Solo con WhatsApp enlazado: la mayoria del CRM no lo
// tiene, y preguntar cada tres segundos por una sesion que no existe es tirar
// peticiones toda la jornada por nada.
const CADA_ENLAZADA_MS = 3000;
const CADA_SIN_ENLAZAR_MS = 60000;

type Sonando = {
  id: string;
  // Sin tilde a proposito: es como lo manda el servidor. Lo que se ENSEÑA
  // lleva tilde, pero el nombre de un campo que viaja por la red no se toca.
  telefono: string;
  nombre: string | null;
  conversacionId: number;
  esVideo: boolean;
  esGrupo: boolean;
  segundos: number;
};

function Cartel() {
  const navigate = useNavigate();
  // Con WhatsApp apagado no hay nada que avisar, y esto se monta en el layout:
  // sin la comprobacion estaria preguntando al servidor desde todas las
  // pantallas del CRM y para todos los usuarios por un modulo que no se enseña.
  const apagado = moduloApagado('whatsapp');
  const [llamada, setLlamada] = useState<Sonando | null>(null);
  const [enlazada, setEnlazada] = useState(false);
  // La que se ha cerrado a mano. Sin esto, la siguiente vuelta la vuelve a
  // pintar dos segundos despues y no hay forma de quitarla de en medio.
  const descartada = useRef<string | null>(null);
  // Si el navegador ya tiene permiso, se avisa tambien fuera del CRM. NO se
  // pide al entrar: un permiso que salta solo en la primera pantalla se deniega
  // por reflejo, y entonces ya no se puede volver a pedir nunca.
  const avisado = useRef<string | null>(null);

  const preguntar = useCallback(async () => {
    try {
      const r = await client.get('/whatsapp/sonando');
      if (!r.success) return;
      setEnlazada(Boolean(r.data?.enlazada));
      const actual: Sonando | null = r.data?.sonando ?? null;
      if (!actual) { setLlamada(null); return; }
      // La que ya se ha cerrado a mano no vuelve. Sin esto la siguiente vuelta
      // la pinta otra vez tres segundos despues.
      if (descartada.current === actual.id) return;
      setLlamada(actual);
    } catch {
      // Que falle una vuelta no significa nada: puede ser el token
      // renovandose. Se calla y se reintenta a la siguiente.
    }
  }, []);

  useEffect(() => {
    let vivo = true;
    let temporizador: ReturnType<typeof setTimeout>;

    if (apagado) return undefined;

    const vuelta = async () => {
      // Con la pestaña de fondo no se pregunta: el navegador ya frena los
      // temporizadores y ademas no hay nadie mirando el cartel.
      if (!document.hidden) await preguntar();
      if (!vivo) return;
      temporizador = setTimeout(vuelta, enlazada ? CADA_ENLAZADA_MS : CADA_SIN_ENLAZAR_MS);
    };
    vuelta();

    // Al volver a la pestaña se pregunta ya, sin esperar a la siguiente vuelta:
    // puede llevar sonando veinte segundos.
    const alVolver = () => { if (!document.hidden) preguntar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      vivo = false;
      clearTimeout(temporizador);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [preguntar, enlazada, apagado]);

  // El aviso del sistema, solo si YA hay permiso. Una por llamada.
  useEffect(() => {
    if (!llamada) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    if (avisado.current === llamada.id) return;
    avisado.current = llamada.id;
    try {
      new Notification('Te están llamando por WhatsApp', {
        body: `${llamada.nombre || llamada.telefono} · cogelo en el móvil`,
        tag: llamada.id,   // que no se apilen si el navegador repite
      });
    } catch { /* si el navegador no deja, el cartel sigue estando */ }
  }, [llamada]);

  if (apagado || !llamada) return null;

  // El `+` solo si falta. Se guarda ya normalizado con prefijo —lo pone
  // normalizePhone al crear la conversacion—, asi que ponerselo a ciegas daba
  // «++34622222222» en el cartel.
  const tel = String(llamada.telefono || '');
  const quien = llamada.nombre || (tel.startsWith('+') ? tel : `+${tel}`);
  const Icono = llamada.esVideo ? VideoCamera : PhoneCall;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="fixed z-[70] bottom-4 max-lg:bottom-20 right-4 left-4 sm:left-auto sm:w-[340px]
                 rounded-lg border border-success/30
                 bg-success-soft shadow-lg p-4"
    >
      <div className="flex items-start gap-3">
        {/* La campanita late: si el aviso no se mueve, con la vista en otra
            parte de la pantalla no se ve en los treinta segundos que dura. */}
        <span className="relative shrink-0 mt-0.5">
          <Icono size={22} weight="fill" className="text-success-soft-foreground" />
          <BellRinging
            size={12} weight="fill"
            className="absolute -top-1 -right-1 text-success-soft-foreground animate-pulse"
          />
        </span>

        <div className="min-w-0 flex-1">
          <p className="font-semibold text-sm text-success-soft-foreground">
            {llamada.esVideo ? 'Videollamada' : 'Llamada'} de WhatsApp
          </p>
          <p className="text-sm text-success-soft-foreground truncate">{quien}</p>
          {/* Lo importante, y por eso va en negrita: aqui no se coge. */}
          <p className="text-xs text-success-soft-foreground mt-1 leading-relaxed">
            <strong>Cógela en tu móvil</strong> — desde el CRM no se puede hablar.
            Si no llegas, quedara apuntada como perdida.
          </p>

          <div className="flex items-center gap-2 mt-2.5">
            <button
              type="button"
              onClick={() => {
                descartada.current = llamada.id;
                setLlamada(null);
                navigate(`/whatsapp/chat?conv=${llamada.conversacionId}`);
              }}
              className="h-8 px-3 rounded-md bg-success hover:bg-success/90
                         text-white text-xs font-semibold"
            >
              Ver la conversación
            </button>
            <span className="text-xs text-success-soft-foreground tabular-nums">
              Sonando {llamada.segundos}s
            </span>
          </div>

          {/* Pedir permiso aqui y no al entrar: esto es un clic de la persona,
              que es cuando un navegador deja preguntar sin quemar el permiso. */}
          {typeof Notification !== 'undefined' && Notification.permission === 'default' && (
            <button
              type="button"
              onClick={() => { Notification.requestPermission().catch(() => {}); }}
              className="text-xs underline text-success-soft-foreground mt-2 block"
            >
              Avisarme aunque no tenga el CRM delante
            </button>
          )}
        </div>

        <button
          type="button"
          aria-label="Quitar el aviso"
          onClick={() => { descartada.current = llamada.id; setLlamada(null); }}
          className="shrink-0 text-success-soft-foreground hover:opacity-70"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}

/**
 * Su propia red, y no la de la raiz.
 *
 * Esto se monta en `AppLayout`, o sea en TODAS las pantallas del CRM. El unico
 * ErrorBoundary que hay esta en la raiz y pinta una pagina de error a pantalla
 * completa: un fallo aqui —un dato raro que llegue del servidor, un navegador
 * sin `Notification`— no dejaria a la gestora sin aviso de llamada, la dejaria
 * sin CRM.
 *
 * Un cartel de aviso que falla tiene que DESAPARECER. Se devuelve null y el
 * resto sigue funcionando; el fallo queda en la consola para quien lo mire.
 */
class SinRomper extends Component<{ children: ReactNode }, { roto: boolean }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { roto: false };
  }

  static getDerivedStateFromError() {
    return { roto: true };
  }

  componentDidCatch(error: Error) {
    console.error('AvisoDeLlamada se rompio y se ha quitado de en medio:', error);
  }

  render() {
    return this.state.roto ? null : this.props.children;
  }
}

export default function AvisoDeLlamada() {
  return <SinRomper><Cartel /></SinRomper>;
}
