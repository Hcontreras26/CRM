import { useCallback, useEffect, useState } from 'react';
import client from '@/shared/api/client';
import { toast } from '@/shared/hooks/useToast';
import usePermission from '@/shared/hooks/usePermission';
import ConfirmDialog from '@/shared/components/ui/ConfirmDialog';
import {
  GoogleLogo, CheckCircle, WarningCircle, FloppyDisk, PlugsConnected, Trash, Question, ArrowSquareOut, SignIn,
} from '@phosphor-icons/react';
import GoogleAdsAppSeccion from './GoogleAdsAppSeccion';

/**
 * GOOGLE ADS DEL CAMPUS, EN INTEGRACIONES (Diego, 27/11, en la PR #1145).
 *
 * Antes se pegaba un JSON a mano en Claves. Aquí: el ID de cliente (validado,
 * 123-456-7890), el de la MCC si se entra por una, y «Conectar con Google»,
 * que trae el refresh token solo. «Probar» hace una llamada real y explica en
 * castellano lo que falle (también la cuenta que ya está en otro campus).
 * Ver, quien ve Integraciones; tocar, `google_ads.edit`. El refresh token no
 * vuelve nunca: se cambia volviendo a conectar.
 *
 * Debajo, a quien tiene `google_ads.app`, la «App de Google del CRM» (#1273).
 *
 * «Sincronizar este campus» (revisión de Diego del 01/12): la sincronización
 * automática se enciende aquí, por campus, como la de GA4 y Search Console.
 * GOOGLE_ADS_SYNC_ACTIVO del servidor solo vale mientras nadie la toque.
 */

interface EstadoConexion {
  conectada: boolean;
  estado: 'conectado' | 'error' | 'sin_probar' | 'sin_conectar';
  customer_id: string | null;
  login_customer_id: string | null;
  autorizada: boolean;
  autorizada_con: string | null;
  origen: string | null;
  cuenta: { nombre: string; moneda: string | null } | null;
  puesta_por: string | null;
  actualizada_at: string | null;
  ultima_prueba: { at: string; ok: boolean; mensaje: string | null } | null;
  ultima_sincronizacion: { at: string | null; estado: string | null; error: string | null } | null;
  sincronizacion_activa: boolean;
  automatica?: Automatica | null;
  developer_token: boolean;
  oauth: { disponible: boolean; falta: string | null; redirect_uri: string | null };
}

/** La sincronización automática del campus y de dónde sale (como en GA4 y Search Console). */
interface Automatica {
  activa: boolean;
  origen: 'pantalla' | 'servidor' | 'serie';
  variable: string;
  cambiada_por: string | null;
  cambiada_at: string | null;
  cada_horas: number;
}

const SIN_CONECTAR: EstadoConexion = {
  conectada: false, estado: 'sin_conectar', customer_id: null, login_customer_id: null, autorizada: false,
  autorizada_con: null, origen: null, cuenta: null, puesta_por: null, actualizada_at: null, ultima_prueba: null,
  ultima_sincronizacion: null, sincronizacion_activa: false, developer_token: false,
  oauth: { disponible: false, falta: null, redirect_uri: null },
};

/** Lo que vuelve en `?motivo=` cuando «Conectar con Google» no sale bien. */
export const MOTIVOS: Record<string, string> = {
  estado_no_valido: 'La vuelta de Google no era de un «Conectar» de este CRM. Vuelve a pulsarlo.',
  caducado: 'Pasaron más de 10 minutos desde que pulsaste «Conectar con Google». Vuelve a pulsarlo.',
  denegado: 'En Google se dijo que no al permiso. Vuelve a conectar y acepta el acceso a Google Ads.',
  sin_codigo: 'Google no devolvió el código de autorización. Vuelve a probar.',
  sin_refresh: 'Google no dio permiso permanente. Vuelve a conectar y acepta todos los permisos.',
  token: 'Google no aceptó el código: revisa el cliente OAuth y su dirección de vuelta en «App de Google del CRM».',
  repetida: 'Esa cuenta de Google Ads ya está conectada en otro campus.',
  error: 'No se ha podido guardar la autorización. Vuelve a probar.',
};

function fecha(d: string | null | undefined): string {
  if (!d) return 'Nunca';
  return new Date(d).toLocaleString('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const mensajeDe = (e: unknown) => {
  const err = e as { data?: { error?: string }; message?: string };
  return err?.data?.error || err?.message || 'Error desconocido';
};

/** 10 cifras, con o sin guiones (lo mismo que comprueba el servidor). */
export function idValido(v: string): boolean {
  const s = v.trim();
  return /^[\d\s-]+$/.test(s) && s.replace(/[^0-9]/g, '').length === 10;
}

/** «1234567890» → «123-456-7890» mientras se escribe. */
export function formatearId(v: string): string {
  const n = v.replace(/[^0-9]/g, '').slice(0, 10);
  if (n.length <= 3) return n;
  if (n.length <= 6) return `${n.slice(0, 3)}-${n.slice(3)}`;
  return `${n.slice(0, 3)}-${n.slice(3, 6)}-${n.slice(6)}`;
}

/** De dónde sale el interruptor, en una frase (los mismos textos que GA4 y Search Console). */
export function deDonde(a: Automatica): string {
  if (a.origen === 'pantalla') {
    return `${a.activa ? 'Encendida' : 'Apagada'} aquí${a.cambiada_por ? ` por ${a.cambiada_por}` : ''}${a.cambiada_at ? ` el ${fecha(a.cambiada_at)}` : ''}.`;
  }
  if (a.origen === 'servidor') return `Encendida por la variable ${a.variable} del servidor (nadie la ha tocado aquí).`;
  return 'Apagada de serie: nadie la ha encendido.';
}

function Estado({ data }: { data: EstadoConexion }) {
  const base = 'inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full whitespace-nowrap';
  if (data.estado === 'conectado') return <span className={`${base} bg-success-soft text-success-soft-foreground`}><CheckCircle size={10} weight="fill" /> Conectado</span>;
  if (data.estado === 'error') return <span className={`${base} bg-destructive-soft text-destructive-soft-foreground`}><WarningCircle size={10} weight="fill" /> Error</span>;
  if (data.estado === 'sin_probar') return <span className={`${base} bg-info-soft text-info-soft-foreground`}>Guardado · sin probar</span>;
  return <span className={`${base} bg-muted text-muted-foreground`}>Sin conectar</span>;
}

function Enlace({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary inline-flex items-center gap-0.5 hover:underline">
      {children} <ArrowSquareOut size={10} weight="bold" />
    </a>
  );
}

export default function GoogleAdsCard({ projectId }: { projectId: number }) {
  const { can } = usePermission();
  const puedeConectar = can('google_ads.edit');
  const puedeApp = can('google_ads.app');

  const [data, setData] = useState<EstadoConexion>(SIN_CONECTAR);
  const [cliente, setCliente] = useState('');
  const [mcc, setMcc] = useState('');
  const [token, setToken] = useState('');
  const [verManual, setVerManual] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [probando, setProbando] = useState(false);
  const [conectando, setConectando] = useState(false);
  const [resultado, setResultado] = useState<{ ok: boolean; mensaje: string } | null>(null);
  const [quitarAbierto, setQuitarAbierto] = useState(false);
  const [verPasos, setVerPasos] = useState<boolean | null>(null);
  const [cambiandoAuto, setCambiandoAuto] = useState(false);

  const aplicar = useCallback((d: EstadoConexion) => {
    setData(d);
    setCliente(d.customer_id || '');
    setMcc(d.login_customer_id || '');
    setToken('');
  }, []);

  const cargar = useCallback(async () => {
    try {
      const r = await client.get<EstadoConexion>(`/google-ads/conexion?projectId=${projectId}`);
      aplicar(r?.data && 'estado' in r.data ? r.data : SIN_CONECTAR);
    } catch { aplicar(SIN_CONECTAR); }
  }, [projectId, aplicar]);

  useEffect(() => { setResultado(null); cargar(); }, [cargar]);

  // La vuelta de «Conectar con Google»: ?google_ads=conectado|error&motivo=…
  useEffect(() => {
    const qs = new URLSearchParams(window.location.search);
    const r = qs.get('google_ads');
    if (!r) return;
    if (r === 'conectado') toast({ title: 'Google Ads conectado', description: 'Se ha probado con Google: el resultado sale en la tarjeta.' });
    else toast({ title: 'No se ha conectado Google Ads', description: MOTIVOS[qs.get('motivo') || ''] || MOTIVOS.error, variant: 'destructive' });
    qs.delete('google_ads'); qs.delete('motivo');
    const resto = qs.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${resto ? `?${resto}` : ''}`);
  }, []);

  const clienteMal = cliente.trim() !== '' && !idValido(cliente);
  const mccMal = mcc.trim() !== '' && !idValido(mcc);
  const idsBien = idValido(cliente) && !mccMal;
  const cambiaIds = cliente !== (data.customer_id || '') || mcc !== (data.login_customer_id || '');
  const ultimo = resultado || (data.ultima_prueba?.mensaje ? { ok: data.ultima_prueba.ok, mensaje: data.ultima_prueba.mensaje } : null);
  const pasos = verPasos ?? !data.conectada;

  async function probar(silencioso = false) {
    setProbando(true);
    try {
      const r = await client.post<{ ok: boolean; mensaje: string; estado: EstadoConexion }>('/google-ads/conexion/probar', { projectId });
      if (r?.data) {
        setResultado({ ok: r.data.ok, mensaje: r.data.mensaje });
        if (r.data.estado) setData(r.data.estado);
        if (!silencioso && !r.data.ok) toast({ title: 'Google Ads: no funciona', description: r.data.mensaje, variant: 'destructive' });
      }
    } catch (e) {
      setResultado({ ok: false, mensaje: mensajeDe(e) });
    } finally { setProbando(false); }
  }

  async function guardar() {
    setGuardando(true);
    try {
      const body: Record<string, unknown> = { projectId, customer_id: cliente, login_customer_id: mcc || null };
      if (token.trim()) body.refresh_token = token.trim();
      const r = await client.put<EstadoConexion>('/google-ads/conexion', body);
      if (r?.data) aplicar(r.data);
      setVerManual(false);
      toast({ title: 'Google Ads guardado', description: 'Ahora se prueba con Google.' });
      await probar(true);
    } catch (e) {
      toast({ title: 'No se ha guardado', description: mensajeDe(e), variant: 'destructive' });
    } finally { setGuardando(false); }
  }

  async function conectar() {
    setConectando(true);
    try {
      const r = await client.post<{ url: string }>('/google-ads/conexion/autorizar', { projectId, customer_id: cliente, login_customer_id: mcc || null });
      if (r?.data?.url) window.location.assign(r.data.url);
    } catch (e) {
      toast({ title: 'No se puede conectar con Google', description: mensajeDe(e), variant: 'destructive' });
      setConectando(false);
    }
  }

  /** Enciende, apaga o deja al servidor (`null`) la automática de este campus. */
  async function ponerAutomatica(activo: boolean | null) {
    setCambiandoAuto(true);
    try {
      const r = await client.put<EstadoConexion>('/google-ads/conexion/sincronizacion', { projectId, activo });
      if (r?.data && 'estado' in r.data) setData(r.data);
      toast({ title: activo === null ? 'Google Ads: como diga el servidor' : `Google Ads: sincronización ${activo ? 'encendida' : 'apagada'}` });
    } catch (e) {
      toast({ title: 'No se ha podido cambiar la sincronización', description: mensajeDe(e), variant: 'destructive' });
    } finally { setCambiandoAuto(false); }
  }

  async function quitar() {
    try {
      const r = await client.delete<EstadoConexion>(`/google-ads/conexion?projectId=${projectId}`);
      aplicar(r?.data && 'estado' in r.data ? r.data : SIN_CONECTAR);
      setResultado(null);
      toast({ title: 'Google Ads quitado de este campus' });
    } catch (e) {
      toast({ title: 'No se ha podido quitar', description: mensajeDe(e), variant: 'destructive' });
    } finally { setQuitarAbierto(false); }
  }

  return (
    <section aria-label="Google Ads" data-testid="integracion-google-ads" className="bg-card border border-border rounded-lg overflow-hidden">
      <div className="px-5 py-4 border-b border-border flex items-start gap-3">
        <div className="w-10 h-10 rounded-lg bg-info-soft text-info-soft-foreground flex items-center justify-center flex-shrink-0">
          <GoogleLogo size={22} weight="duotone" />
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-base">Google Ads</h3>
          <p className="text-xs text-muted-foreground">Campañas, grupos y anuncios de Google de este campus con su gasto, para cruzarlos con los prospectos y las ventas.</p>
          <p className="text-[11px] text-muted-foreground mt-1">
            Última sincronización: <strong>{fecha(data.ultima_sincronizacion?.at)}</strong>
            {data.ultima_sincronizacion?.estado === 'error' && data.ultima_sincronizacion.error && (
              <span className="text-destructive"> · falló: {data.ultima_sincronizacion.error}</span>
            )}
            {data.conectada && !data.sincronizacion_activa && <span> · la sincronización automática de este campus está apagada</span>}
          </p>
        </div>
        <Estado data={data} />
      </div>

      <div className="p-5 space-y-4 text-sm">
        {data.conectada && (
          <p className="text-xs text-muted-foreground" data-testid="google-ads-cuenta">
            Cuenta: <strong className="text-foreground">{data.cuenta?.nombre || data.customer_id}</strong>
            {data.cuenta?.nombre && <> ({data.customer_id}{data.cuenta.moneda ? `, ${data.cuenta.moneda}` : ''})</>}
            {data.login_customer_id && <> · por la MCC {data.login_customer_id}</>}
            {data.autorizada_con && <> · autorizada con {data.autorizada_con}</>}
            {data.puesta_por && <> · puesta por {data.puesta_por}</>}
          </p>
        )}

        {data.conectada && data.automatica && (
          <div className="rounded-md border border-border p-3 space-y-2" data-testid="google-ads-automatica">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-0.5 text-xs">
                <p className="text-[11px] font-semibold text-muted-foreground">Sincronización automática</p>
                <p data-testid="google-ads-automatica-origen">{deDonde(data.automatica)}</p>
                <p className="text-muted-foreground">
                  {data.automatica.activa
                    ? <>Cada {data.automatica.cada_horas.toLocaleString('es-ES')} h trae las campañas y el gasto de los últimos días.</>
                    : <>Apagada: no se trae nada solo. Lo ya traído se queda.</>}
                </p>
              </div>
              {puedeConectar && (
                <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer select-none">
                  <input type="checkbox" role="switch" aria-checked={data.automatica.activa} checked={data.automatica.activa}
                    disabled={cambiandoAuto} onChange={(e) => ponerAutomatica(e.target.checked)} className="h-4 w-4 accent-primary" />
                  Sincronizar este campus
                </label>
              )}
            </div>
            {puedeConectar && data.automatica.origen === 'pantalla' && (
              <button type="button" onClick={() => ponerAutomatica(null)} disabled={cambiandoAuto}
                className="text-[11px] text-primary hover:underline disabled:opacity-50">
                Dejar que lo decida el servidor ({data.automatica.variable})
              </button>
            )}
          </div>
        )}

        <div>
          <button type="button" onClick={() => setVerPasos(!pasos)} aria-expanded={pasos} className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline">
            <Question size={12} weight="bold" /> {pasos ? 'Ocultar los pasos' : 'Cómo conectarlo, paso a paso'}
          </button>
          {pasos && (
            <ol className="list-decimal list-inside space-y-1.5 mt-2 rounded-md border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              <li>Copia el <strong>ID de cliente</strong> de la cuenta de Google Ads del campus: arriba a la derecha en <Enlace href="https://ads.google.com">Google Ads</Enlace> (123-456-7890).</li>
              <li>Si entras a esa cuenta desde una <strong>cuenta de administrador (MCC)</strong>, copia también el ID de la MCC. Si no, déjalo vacío.</li>
              <li>Pulsa <strong>«Conectar con Google»</strong> y entra con un usuario de Google que vea esa cuenta (o su MCC). Acepta el acceso a Google Ads: el CRM solo lee.</li>
              <li>Al volver, el CRM <strong>prueba solo</strong> que lee la cuenta. Puedes repetirlo con «Probar».</li>
              <li>Si «Conectar con Google» no está disponible, falta la <strong>App de Google del CRM</strong> (más abajo, la pone quien ve todo el CRM).</li>
            </ol>
          )}
        </div>

        {puedeConectar ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={`google-ads-cliente-${projectId}`} className="text-[11px] font-semibold text-muted-foreground block mb-1">ID de cliente</label>
                <input id={`google-ads-cliente-${projectId}`} inputMode="numeric" value={cliente} placeholder="123-456-7890"
                  onChange={(e) => setCliente(formatearId(e.target.value))} aria-invalid={clienteMal}
                  className={`w-full h-10 px-3 rounded-md border bg-card text-sm font-mono ${clienteMal ? 'border-destructive' : 'border-border'}`} />
                {clienteMal && <p role="alert" className="text-xs text-destructive mt-0.5">Son 10 cifras: 123-456-7890.</p>}
              </div>
              <div>
                <label htmlFor={`google-ads-mcc-${projectId}`} className="text-[11px] font-semibold text-muted-foreground block mb-1">ID de la MCC <span className="font-normal">(opcional)</span></label>
                <input id={`google-ads-mcc-${projectId}`} inputMode="numeric" value={mcc} placeholder="Vacío si no entras por una MCC"
                  onChange={(e) => setMcc(formatearId(e.target.value))} aria-invalid={mccMal}
                  className={`w-full h-10 px-3 rounded-md border bg-card text-sm font-mono ${mccMal ? 'border-destructive' : 'border-border'}`} />
                {mccMal && <p role="alert" className="text-xs text-destructive mt-0.5">También son 10 cifras, o vacío.</p>}
              </div>
            </div>

            {!data.oauth.disponible && data.oauth.falta && (
              <p className="text-xs text-warning-soft-foreground" data-testid="google-ads-falta-oauth">«Conectar con Google» no está disponible: falta {data.oauth.falta}.</p>
            )}

            <div>
              <button type="button" onClick={() => setVerManual(!verManual)} aria-expanded={verManual} className="text-xs text-primary hover:underline">
                ¿No puedes usar «Conectar con Google»? Pega el refresh token a mano
              </button>
              {verManual && (
                <textarea value={token} onChange={(e) => setToken(e.target.value)} rows={2} spellCheck={false} autoComplete="off"
                  aria-label="Refresh token de Google Ads" placeholder="1//…  (no se vuelve a enseñar)"
                  className="mt-1 w-full px-3 py-2 rounded-md border border-border bg-card text-xs font-mono" />
              )}
            </div>
          </>
        ) : !data.conectada ? (
          <p className="text-xs text-muted-foreground">Sin conectar. La conecta un administrador del campus.</p>
        ) : null}

        {ultimo && (
          <p role="status" className={`text-xs p-2 rounded-md flex items-start gap-1.5 ${ultimo.ok ? 'bg-success-soft text-success-soft-foreground' : 'bg-destructive-soft text-destructive-soft-foreground'}`}>
            {ultimo.ok ? <CheckCircle size={12} weight="fill" className="mt-0.5" /> : <WarningCircle size={12} weight="fill" className="mt-0.5" />}
            <span>{ultimo.mensaje}</span>
          </p>
        )}

        {puedeConectar && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={conectar} disabled={conectando || !idsBien || !data.oauth.disponible}
              title={data.oauth.disponible ? 'Entra con Google y trae el permiso de lectura' : 'Falta la App de Google del CRM'}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-50">
              <SignIn size={14} weight="bold" /> {conectando ? 'Abriendo Google…' : data.autorizada ? 'Volver a conectar con Google' : 'Conectar con Google'}
            </button>
            {(data.conectada || token.trim()) && (
              <button type="button" onClick={guardar} disabled={guardando || !idsBien || (!cambiaIds && !token.trim())}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border bg-card text-sm font-semibold hover:bg-muted disabled:opacity-50">
                <FloppyDisk size={14} weight="bold" /> {guardando ? 'Guardando…' : 'Guardar'}
              </button>
            )}
            {data.conectada && (
              <>
                <button type="button" onClick={() => probar()} disabled={probando}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border bg-card text-sm font-semibold hover:bg-muted disabled:opacity-50">
                  <PlugsConnected size={14} weight="bold" /> {probando ? 'Probando…' : 'Probar'}
                </button>
                <button type="button" onClick={() => setQuitarAbierto(true)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border bg-card text-sm font-semibold text-destructive hover:bg-destructive-soft">
                  <Trash size={14} weight="bold" /> Quitar
                </button>
              </>
            )}
          </div>
        )}

        {puedeApp && <GoogleAdsAppSeccion alCambiar={cargar} />}
      </div>

      <ConfirmDialog
        open={quitarAbierto}
        title="Quitar Google Ads de este campus"
        message="Lo ya traído se queda, pero dejarán de llegar datos nuevos. El permiso que se dio en Google no se retira (puede servir a otros campus)."
        tone="destructive"
        confirmLabel="Quitar"
        onConfirm={quitar}
        onCancel={() => setQuitarAbierto(false)}
      />
    </section>
  );
}
