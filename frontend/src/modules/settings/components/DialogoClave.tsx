import { useState } from 'react';
import { X, Warning } from '@phosphor-icons/react';
import Portal from '@/shared/components/ui/portal';
import { useProjectContext } from '@/contexts/ProjectContext';
import { toast } from '@/shared/hooks/useToast';
import { credencialesApi, type Credencial } from '../api/credenciales.api';
import type { ReactNode } from 'react';
import PasoAPaso, { EnlaceFuera, Ruta } from '@/shared/components/ui/PasoAPaso';

/**
 * Poner o cambiar una clave. Tarea #80.
 *
 * Dos decisiones que no son de estilo:
 *
 *   · **Al cambiar una que ya existe, el campo sale VACÍO**, no relleno con la
 *     actual. Rellenarlo obligaría a traer el valor entero solo por abrir el
 *     diálogo — un secreto en pantalla que nadie pidió ver, y sin quedar
 *     registrado. Si no escribes nada, no se cambia.
 *   · **El valor no se guarda en ningún sitio al cerrar.** Se manda y se
 *     olvida: el estado vive dentro del diálogo y muere con él.
 */

const SERVICIOS = [
  { id: 'brevo', nombre: 'Brevo', pista: 'xkeysib-…' },
  { id: 'stripe', nombre: 'Stripe', pista: 'sk_live_… o sk_test_…' },
  { id: 'meta', nombre: 'Meta Ads', pista: 'EAA…' },
  // CRM#54: el token solo vale para «Probar»; para traer campañas hace falta la cuenta.
  { id: 'google_ads', nombre: 'Google Ads', pista: '{"refresh_token":"1//…","customer_id":"123-456-7890","login_customer_id":"(MCC, opcional)"}' },
  // Search Console de un campus (CRM#36): el JSON de la cuenta de servicio con "site_url" añadido.
  { id: 'gsc', nombre: 'Search Console', pista: '{"site_url":"sc-domain:tuweb.com","client_email":"…","private_key":"…"}' },
  // GA4 de un campus (CRM#55): el JSON de la cuenta de servicio con "property_id" añadido.
  { id: 'google_analytics', nombre: 'Google Analytics 4', pista: '{"property_id":"123456789","client_email":"…","private_key":"…"}' },
  { id: 'woocommerce', nombre: 'WooCommerce', pista: 'ck_… / cs_…' },
  { id: 'evolution', nombre: 'Evolution (WhatsApp)', pista: '' },
  { id: 'r2', nombre: 'Cloudflare R2', pista: '' },
  { id: 'make', nombre: 'Make', pista: '' },
  { id: 'claude', nombre: 'Claude', pista: 'sk-ant-…' },
  // Un Moodle por campus (elige el proyecto, no «Global»); lo lee el MCP de Claude.
  { id: 'moodle', nombre: 'Moodle del campus', pista: '{"url":"https://campus.ejemplo.com","token":"…"}' },
  // El tablero ↔ GitHub (CRM#737), de todo el CRM («Global»). Mejor desde Configurar tablero › GitHub.
  { id: 'github', nombre: 'GitHub (tablero de tareas)', pista: '{"webhook_secret":"…","token":"…"}' },
];

interface Props {
  /** Si viene, es un cambio; si no, un alta. */
  clave: Credencial | null;
  onCerrar: () => void;
  onGuardada: () => void;
}

export default function DialogoClave({ clave, onCerrar, onGuardada }: Props) {
  const { projects } = useProjectContext();
  const cambio = !!clave;

  const [service, setService] = useState(clave?.service || 'brevo');
  const [projectId, setProjectId] = useState<string>(
    clave?.project_id != null ? String(clave.project_id) : '',
  );
  const [entorno, setEntorno] = useState(clave?.entorno || 'produccion');
  const [valor, setValor] = useState('');
  const [guardando, setGuardando] = useState(false);

  const elegido = SERVICIOS.find((s) => s.id === service);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (valor.trim().length < 4) {
      toast({ title: 'La clave es demasiado corta', variant: 'destructive' });
      return;
    }
    setGuardando(true);
    try {
      const r = await credencialesApi.guardar({
        project_id: projectId ? Number(projectId) : null,
        service, entorno, value: valor.trim(),
      });
      if (!r.success) throw new Error((r as { error?: string }).error || 'no se pudo guardar');
      toast({ title: cambio ? 'Clave cambiada' : 'Clave guardada' });
      onGuardada();
      onCerrar();
    } catch (err) {
      toast({ title: 'No se pudo guardar', description: (err as Error).message, variant: 'destructive' });
    } finally { setGuardando(false); }
  }

  return (
    <Portal>
      <div
        className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        onClick={onCerrar}
      >
        <form
          onSubmit={guardar} onClick={(e) => e.stopPropagation()}
          className="bg-card rounded-2xl border border-border shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto"
        >
          <header className="flex items-center justify-between p-5 border-b border-border">
            <h3 className="font-extrabold">{cambio ? 'Cambiar la clave' : 'Añadir una clave'}</h3>
            <button type="button" onClick={onCerrar} aria-label="Cerrar"
              className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground">
              <X size={16} weight="bold" />
            </button>
          </header>

          <div className="p-5 space-y-4">
            <label className="block">
              <span className="text-xs font-bold uppercase text-muted-foreground">Servicio *</span>
              <select
                value={service} onChange={(e) => setService(e.target.value)} disabled={cambio}
                className="mt-1 w-full h-9 px-3 rounded-md border border-border bg-muted/30 text-sm
                           focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60"
              >
                {SERVICIOS.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-bold uppercase text-muted-foreground">Proyecto</span>
              <select
                value={projectId} onChange={(e) => setProjectId(e.target.value)} disabled={cambio}
                className="mt-1 w-full h-9 px-3 rounded-md border border-border bg-muted/30 text-sm
                           focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60"
              >
                <option value="">— Global (vale para todos)</option>
                {(projects || []).map((p: { id: number; nombre: string }) => (
                  <option key={p.id} value={p.id}>{p.nombre}</option>
                ))}
              </select>
            </label>

            <div>
              <span className="text-xs font-bold uppercase text-muted-foreground">Entorno *</span>
              <div className="mt-1 inline-flex bg-muted rounded-lg p-0.5 gap-0.5 w-full">
                {(['produccion', 'pruebas'] as const).map((e) => (
                  <button
                    key={e} type="button" onClick={() => !cambio && setEntorno(e)} disabled={cambio}
                    className={`flex-1 h-8 rounded-md text-[13px] font-semibold transition-colors ${
                      entorno === e ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'
                    } ${cambio ? 'cursor-not-allowed' : ''}`}
                  >
                    {e === 'produccion' ? 'Producción' : 'Pruebas'}
                  </button>
                ))}
              </div>
            </div>

            <GuiaClave servicio={service} nueva={!cambio} />

            <label className="block">
              <span className="text-xs font-bold uppercase text-muted-foreground">
                {cambio ? 'Clave nueva *' : 'Clave *'}
              </span>
              <input
                type="password" value={valor} onChange={(e) => setValor(e.target.value)}
                autoComplete="off" autoFocus
                placeholder={elegido?.pista || 'Pega aquí la clave'}
                className="mt-1 w-full h-9 px-3 rounded-md border border-border bg-muted/30 text-sm font-mono
                           focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
              {cambio && (
                <span className="flex gap-1.5 text-xs text-muted-foreground mt-1.5 leading-relaxed">
                  <Warning size={14} className="flex-shrink-0 mt-0.5" />
                  {/* No se rellena con la actual a propósito: traerla aquí sería
                      enseñar un secreto que nadie ha pedido ver. */}
                  Sale en blanco a propósito: para verla, usa «Ver» en la tabla — eso queda registrado.
                </span>
              )}
            </label>
          </div>

          <footer className="p-4 border-t border-border flex gap-2 justify-end">
            <button type="button" onClick={onCerrar}
              className="h-9 px-4 rounded-lg text-sm font-bold hover:bg-muted transition-colors">
              Cancelar
            </button>
            <button type="submit" disabled={guardando}
              className="h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-bold
                         hover:bg-primary/90 disabled:opacity-50 transition-colors">
              {guardando ? 'Guardando…' : cambio ? 'Cambiar' : 'Guardar'}
            </button>
          </footer>
        </form>
      </div>
    </Portal>
  );
}

/**
 * De dónde se saca cada clave (#1279). Donde hay una pantalla propia, se manda
 * allí: tiene su paso a paso y su «Probar», y es lo que hay que usar.
 */
const DE_DONDE: Record<string, ReactNode> = {
  brevo: <>En <EnlaceFuera href="https://app.brevo.com/settings/keys/api">Brevo › SMTP y API › Claves API</EnlaceFuera> › <Ruta>Generar una nueva clave API</Ruta>. Empieza por <code>xkeysib-</code>. Mejor en <Ruta>Integraciones › Brevo (Sendinblue)</Ruta> del campus.</>,
  stripe: <>En <EnlaceFuera href="https://dashboard.stripe.com/apikeys">Stripe › Desarrolladores › Claves de API</EnlaceFuera>. Mejor en <Ruta>Integraciones › Stripe</Ruta> del campus, que la prueba.</>,
  meta: <>Ya no va aquí: se conecta en <Ruta>Publicidad › Meta Ads › Configuración</Ruta>.</>,
  google_ads: <>El refresh token de OAuth de la cuenta de Google Ads. Cuando esté la tarjeta de Google Ads en <Ruta>Integraciones</Ruta> del campus (#1145), mejor allí, con su paso a paso.</>,
  gsc: <>Se conecta en <Ruta>Integraciones › Search Console</Ruta> del campus, subiendo el JSON de la cuenta de servicio.</>,
  google_analytics: <>Se conecta en <Ruta>Integraciones › Google Analytics 4</Ruta> del campus, subiendo el JSON de la cuenta de servicio.</>,
  woocommerce: <>En el WordPress de la tienda: <Ruta>WooCommerce › Ajustes › Avanzado › API REST › Añadir clave</Ruta>. Mejor en la pantalla de <Ruta>WooCommerce</Ruta> del campus.</>,
  evolution: <>La da quien administra el servidor de Evolution (el puente de WhatsApp): es su <code>AUTHENTICATION_API_KEY</code>.</>,
  r2: <>En Cloudflare: <EnlaceFuera href="https://dash.cloudflare.com/?to=/:account/r2/api-tokens">R2 › Administrar tokens de API de R2</EnlaceFuera> › <Ruta>Crear token de API</Ruta>, con permiso de lectura y escritura sobre el bucket.</>,
  make: <>En Make: <EnlaceFuera href="https://www.make.com/en/help/general/api-access-management">tu perfil › API › Añadir token</EnlaceFuera>.</>,
  claude: <>En <EnlaceFuera href="https://console.anthropic.com/settings/keys">console.anthropic.com › Settings › API keys</EnlaceFuera> › <Ruta>Create Key</Ruta>. La global va mejor en <Ruta>Configuración › APIs globales</Ruta>.</>,
  moodle: <>Se conecta en <Ruta>Integraciones › Campus (Moodle)</Ruta> del campus, con el plugin del CRM y un código.</>,
  github: <>Se conecta en <Ruta>Tareas › Configurar tablero › GitHub</Ruta>, con su paso a paso.</>,
};

function GuiaClave({ servicio, nueva }: { servicio: string; nueva: boolean }) {
  return (
    <PasoAPaso
      id="clave"
      abiertoAlEmpezar={nueva}
      que={<>Una clave de un servicio de fuera, guardada cifrada en el CRM en vez de en el <code>.env</code> del servidor. Para los servicios que tienen pantalla propia (Integraciones, Meta Ads, WooCommerce, el tablero), es mejor ponerla allí: tiene su paso a paso y su «Probar».</>}
      pasos={[
        <><Ruta>Servicio</Ruta>: de quién es la clave. De dónde se saca: {DE_DONDE[servicio] || 'del panel de ese servicio, en su apartado de claves o API.'}</>,
        <><Ruta>Proyecto</Ruta>: el campus que la usa, o <Ruta>Global</Ruta> si vale para todos. Si hay de los dos, manda la del campus.</>,
        <><Ruta>Entorno</Ruta>: <Ruta>Producción</Ruta> es la que usa /crm; <Ruta>Pruebas</Ruta>, la de /testeo. Pon una en cada uno: el aviso «Huecos entre entornos» de arriba dice cuál falta.</>,
        <><Ruta>Clave</Ruta>: pégala entera, sin espacios al principio ni al final, y pulsa <Ruta>Guardar</Ruta>.</>,
      ]}
      alGuardar={<>Se guarda cifrada (AES-256) y en la tabla solo se ven los cuatro últimos caracteres. Manda sobre la del <code>.env</code> del servidor, que queda de reserva. Para cambiarla, «Editar» y pegar la nueva (sale en blanco a propósito). Cada guardado, cada cambio y cada «Ver» quedan en el <Ruta>Registro</Ruta> con quién y cuándo, sin el valor.</>}
      comprobar={<>En la tabla, la columna de último uso dice cuándo la usó el CRM por última vez: si pone «nunca» tras un rato de uso normal, no la está leyendo nadie (servicio o proyecto equivocados). Donde hay pantalla propia, su botón «Probar» es la prueba de verdad.</>}
    />
  );
}
