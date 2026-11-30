import { useCallback, useEffect, useState } from 'react';
import client from '@/shared/api/client';
import { toast } from '@/shared/hooks/useToast';
import ConfirmDialog from '@/shared/components/ui/ConfirmDialog';
import { CheckCircle, WarningCircle, FloppyDisk, PlugsConnected, Trash, Question, Copy, ArrowSquareOut } from '@phosphor-icons/react';

/**
 * LA APP DE GOOGLE DEL CRM, DENTRO DE LA TARJETA DE GOOGLE ADS (CRM#1273).
 *
 * El cliente OAuth de Google (ID y secreto) con el que el CRM renueva el token
 * de cada campus y el developer token de la MCC. Antes, solo en el `.env`: sin
 * ellos Google Ads dejaba de sincronizar y nadie lo arreglaba sin entrar al
 * servidor. La pantalla manda y el `.env` queda de respaldo; cada pieza dice de
 * dónde sale. El secreto y el developer token no vuelven nunca enteros.
 *
 * Es de TODO el CRM: solo sale a quien tiene `google_ads.app` (y el servidor
 * comprueba además que vea el CRM entero).
 */

type Origen = 'pantalla' | 'servidor' | null;

export interface EstadoApp {
  falta_migracion: boolean;
  guardada: boolean;
  cliente: { configurado: boolean; origen: Origen; client_id: string | null; secreto: string | null; servidor_tiene: boolean };
  developer_token: { configurado: boolean; origen: Origen; valor: string | null; servidor_tiene: boolean };
  redirect_uri: string | null;
  puesta_por: string | null;
  actualizada_at: string | null;
  ultima_prueba: { at: string; ok: boolean; mensaje: string | null } | null;
}

const mensajeDe = (e: unknown) => {
  const err = e as { data?: { error?: string }; message?: string };
  return err?.data?.error || err?.message || 'Error desconocido';
};

/** Lo mismo que comprueba el servidor. */
export const idDeClienteValido = (v: string) => /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/i.test(v.trim());

function DeDonde({ o }: { o: Origen }) {
  const base = 'text-[10px] px-1.5 py-0.5 rounded-full font-semibold whitespace-nowrap';
  if (o === 'pantalla') return <span className={`${base} bg-primary/10 text-primary`}>del CRM</span>;
  if (o === 'servidor') return <span className={`${base} bg-muted text-muted-foreground`}>del servidor</span>;
  return <span className={`${base} bg-destructive-soft text-destructive-soft-foreground`}>falta</span>;
}

function Enlace({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="text-primary inline-flex items-center gap-0.5 hover:underline">
      {children} <ArrowSquareOut size={10} weight="bold" />
    </a>
  );
}

export default function GoogleAdsAppSeccion({ alCambiar }: { alCambiar?: () => void }) {
  const [data, setData] = useState<EstadoApp | null>(null);
  const [clientId, setClientId] = useState('');
  const [secreto, setSecreto] = useState('');
  const [developer, setDeveloper] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [probando, setProbando] = useState(false);
  const [resultado, setResultado] = useState<{ ok: boolean; mensaje: string } | null>(null);
  const [quitarAbierto, setQuitarAbierto] = useState(false);
  const [verPasos, setVerPasos] = useState<boolean | null>(null);

  const aplicar = useCallback((d: EstadoApp) => {
    setData(d);
    setClientId(d.cliente.origen === 'pantalla' ? (d.cliente.client_id || '') : '');
    setSecreto(''); setDeveloper('');
  }, []);

  useEffect(() => {
    client.get<EstadoApp>('/google-ads/app')
      .then((r) => { if (r?.data) aplicar(r.data); })
      .catch(() => setData(null));
  }, [aplicar]);

  if (!data) return null;

  const idMal = clientId.trim() !== '' && !idDeClienteValido(clientId);
  const cambiaCliente = clientId.trim() !== (data.cliente.origen === 'pantalla' ? (data.cliente.client_id || '') : '') || secreto.trim() !== '';
  const faltaSecreto = clientId.trim() !== '' && secreto.trim() === '' && data.cliente.origen !== 'pantalla';
  const hayAlgo = cambiaCliente || developer.trim() !== '';
  const ultimo = resultado || (data.ultima_prueba?.mensaje ? { ok: data.ultima_prueba.ok, mensaje: data.ultima_prueba.mensaje } : null);
  const pasos = verPasos ?? !data.cliente.configurado;

  async function guardar() {
    setGuardando(true);
    try {
      const body: Record<string, string> = {};
      if (clientId.trim()) body.client_id = clientId.trim();
      if (secreto.trim()) body.client_secret = secreto.trim();
      if (developer.trim()) body.developer_token = developer.trim();
      const r = await client.put<{ prueba: { ok: boolean; mensaje: string }; estado: EstadoApp }>('/google-ads/app', body);
      if (r?.data) { aplicar(r.data.estado); setResultado(r.data.prueba); }
      toast({ title: 'App de Google guardada', description: 'Va cifrada. Se ha probado con Google.' });
      alCambiar?.();
    } catch (e) {
      toast({ title: 'No se ha guardado', description: mensajeDe(e), variant: 'destructive' });
    } finally { setGuardando(false); }
  }

  async function probar() {
    setProbando(true);
    try {
      const body = clientId.trim() && secreto.trim() ? { client_id: clientId.trim(), client_secret: secreto.trim() } : {};
      const r = await client.post<{ ok: boolean; mensaje: string; estado: EstadoApp }>('/google-ads/app/probar', body);
      if (r?.data) {
        setResultado({ ok: r.data.ok, mensaje: r.data.mensaje });
        if (!body.client_id && r.data.estado) setData(r.data.estado);
      }
    } catch (e) {
      setResultado({ ok: false, mensaje: mensajeDe(e) });
    } finally { setProbando(false); }
  }

  async function quitar() {
    try {
      const r = await client.delete<EstadoApp>('/google-ads/app');
      if (r?.data) aplicar(r.data);
      setResultado(null);
      toast({ title: 'App de Google quitada', description: data?.cliente.servidor_tiene ? 'Se vuelve a usar la del servidor.' : undefined });
      alCambiar?.();
    } catch (e) {
      toast({ title: 'No se ha podido quitar', description: mensajeDe(e), variant: 'destructive' });
    } finally { setQuitarAbierto(false); }
  }

  return (
    <div className="rounded-md border border-border p-3 space-y-3 text-xs" data-testid="google-ads-app">
      <div>
        <p className="text-[11px] font-semibold text-muted-foreground">App de Google del CRM (de todos los campus)</p>
        <p className="text-muted-foreground">
          El cliente OAuth con el que el CRM habla con Google y el developer token de la MCC. Sin ellos ningún campus sincroniza.
          {data.puesta_por && <> Puesta por {data.puesta_por}.</>}
        </p>
      </div>
      {data.falta_migracion && (
        <p role="alert" className="text-destructive">Falta aplicar la migración 352 en este servidor: hasta entonces solo vale el .env.</p>
      )}

      <div className="grid gap-1">
        <p className="flex flex-wrap items-center gap-2">
          <DeDonde o={data.cliente.origen} /> Cliente OAuth:{' '}
          <code className="break-all" data-testid="app-client-id">{data.cliente.client_id || '—'}</code>
          {data.cliente.secreto && <span>· secreto <code>{data.cliente.secreto}</code></span>}
        </p>
        <p className="flex flex-wrap items-center gap-2">
          <DeDonde o={data.developer_token.origen} /> Developer token:{' '}
          <code data-testid="app-developer-token">{data.developer_token.valor || '—'}</code>
        </p>
      </div>

      <div>
        <button type="button" onClick={() => setVerPasos(!pasos)} aria-expanded={pasos} className="inline-flex items-center gap-1.5 text-primary hover:underline">
          <Question size={12} weight="bold" /> {pasos ? 'Ocultar los pasos' : 'De dónde se sacan, paso a paso'}
        </button>
        {pasos && (
          <ol className="list-decimal list-inside space-y-1.5 mt-2 rounded-md border border-border bg-muted/30 p-3 text-muted-foreground">
            <li>En Google Cloud, en el proyecto del CRM, <strong>activa la «Google Ads API»</strong>:{' '}
              <Enlace href="https://console.cloud.google.com/apis/library/googleads.googleapis.com">APIs y servicios › Biblioteca</Enlace>.</li>
            <li><Enlace href="https://console.cloud.google.com/apis/credentials">APIs y servicios › Credenciales</Enlace> › <strong>Crear credenciales › «ID de cliente de OAuth»</strong>, tipo «Aplicación web».</li>
            <li>En «URIs de redireccionamiento autorizados» añade esta dirección:{' '}
              {data.redirect_uri ? (
                <>
                  <code className="break-all">{data.redirect_uri}</code>{' '}
                  <button type="button" className="inline-flex items-center gap-1 text-primary hover:underline"
                    onClick={() => navigator.clipboard?.writeText(data.redirect_uri || '').then(() => toast({ title: 'Dirección copiada' })).catch(() => {})}>
                    <Copy size={10} weight="bold" /> Copiar
                  </button>
                </>
              ) : <em>falta CRM_BASE_URL en el servidor</em>}
            </li>
            <li><strong>Copia el ID de cliente y el secreto</strong> que enseña Google y pégalos aquí.</li>
            <li>El <strong>developer token</strong> está en la cuenta de administrador (MCC) › Herramientas › Centro de API. Con «Acceso de prueba» solo lee cuentas de prueba: pide el «Acceso básico».</li>
            <li><strong>Guarda</strong>: se prueba solo contra Google. Al cambiar el cliente, cada campus tiene que volver a «Conectar con Google» (los tokens son de un cliente concreto).</li>
          </ol>
        )}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="google-app-client-id" className="text-[11px] font-semibold text-muted-foreground block mb-1">ID de cliente de OAuth</label>
          <input id="google-app-client-id" value={clientId} onChange={(e) => setClientId(e.target.value)}
            placeholder="123456789012-abc….apps.googleusercontent.com" aria-invalid={idMal}
            className={`w-full h-9 px-2 rounded-md border bg-card font-mono ${idMal ? 'border-destructive' : 'border-border'}`} />
          {idMal && <p role="alert" className="text-destructive mt-0.5">Acaba en .apps.googleusercontent.com.</p>}
        </div>
        <div>
          <label htmlFor="google-app-secreto" className="text-[11px] font-semibold text-muted-foreground block mb-1">
            Secreto del cliente {data.cliente.origen === 'pantalla' && <span className="font-normal">(vacío = el guardado)</span>}
          </label>
          <input id="google-app-secreto" type="password" autoComplete="off" value={secreto} onChange={(e) => setSecreto(e.target.value)}
            placeholder="GOCSPX-…" className="w-full h-9 px-2 rounded-md border border-border bg-card font-mono" />
          {faltaSecreto && <p className="text-warning-soft-foreground mt-0.5">Con el ID va su secreto.</p>}
        </div>
        <div>
          <label htmlFor="google-app-developer" className="text-[11px] font-semibold text-muted-foreground block mb-1">
            Developer token {data.developer_token.origen === 'pantalla' && <span className="font-normal">(vacío = el guardado)</span>}
          </label>
          <input id="google-app-developer" type="password" autoComplete="off" value={developer} onChange={(e) => setDeveloper(e.target.value)}
            className="w-full h-9 px-2 rounded-md border border-border bg-card font-mono" />
        </div>
      </div>

      {ultimo && (
        <p role="status" className={`p-2 rounded-md inline-flex items-start gap-1.5 ${ultimo.ok ? 'bg-success-soft text-success-soft-foreground' : 'bg-destructive-soft text-destructive-soft-foreground'}`}>
          {ultimo.ok ? <CheckCircle size={12} weight="fill" /> : <WarningCircle size={12} weight="fill" />} {ultimo.mensaje}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={guardar} disabled={guardando || !hayAlgo || idMal || faltaSecreto}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md bg-primary text-primary-foreground font-semibold disabled:opacity-50">
          <FloppyDisk size={14} weight="bold" /> {guardando ? 'Guardando…' : 'Guardar la app'}
        </button>
        <button type="button" onClick={probar} disabled={probando || (!data.cliente.configurado && !(clientId.trim() && secreto.trim()))}
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border bg-card font-semibold hover:bg-muted disabled:opacity-50">
          <PlugsConnected size={14} weight="bold" /> {probando ? 'Probando…' : 'Probar'}
        </button>
        {data.guardada && (
          <button type="button" onClick={() => setQuitarAbierto(true)}
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-md border border-border bg-card font-semibold text-destructive hover:bg-destructive-soft">
            <Trash size={14} weight="bold" /> Quitar
          </button>
        )}
      </div>

      <ConfirmDialog
        open={quitarAbierto}
        title="Quitar la app de Google"
        message={data.cliente.servidor_tiene || data.developer_token.servidor_tiene
          ? 'Se deja de usar la de la pantalla y se vuelve a la del servidor (.env).'
          : 'El servidor no tiene otra: todos los campus dejarán de sincronizar Google Ads hasta que se vuelva a poner.'}
        tone="destructive"
        confirmLabel="Quitar"
        onConfirm={quitar}
        onCancel={() => setQuitarAbierto(false)}
      />
    </div>
  );
}
