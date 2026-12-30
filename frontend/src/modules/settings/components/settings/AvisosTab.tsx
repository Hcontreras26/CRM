import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Megaphone, CaretDown, CaretRight, ArrowCounterClockwise, Warning, ArrowSquareOut } from '@phosphor-icons/react';
import { toast } from '@/shared/hooks/useToast';
import { avisosApi, type AvisoAjuste, type AvisoGrupo, type AvisosSistema } from '../../api/avisos.api';
import { Button } from '@/shared/components/ui/button';

/**
 * Configuración → «Avisos del sistema» (CRM#1275).
 *
 * Lo que antes solo se ponía en el `.env` del servidor (SOPORTE_EMAIL,
 * SUSCRIPCION_AVISO_PARA, EMAIL_LISTA_BLANCA). La pantalla manda; si aquí no
 * hay nada, vale lo del servidor, y si tampoco, no sale nada (como hoy). Cada
 * ajuste dice de dónde sale y se puede «devolver al servidor». Solo con
 * `avisos_sistema.view`/`.edit` (de serie, el super admin).
 *
 * MCP_AVISO_EMAIL NO se guarda aquí: ya tiene su propia pantalla (Conexión →
 * MCP → Seguridad, #1277). Aquí solo se enseña, con un enlace para cambiarlo.
 */

const ORIGEN: Record<AvisoAjuste['origen'], string> = {
  pantalla: 'del CRM',
  servidor: 'del servidor',
  defecto: 'sin configurar',
};

const cuando = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

function Campo({ ajuste, valor, onCambio, onQuitar }: {
  ajuste: AvisoAjuste; valor: string; onCambio: (v: string) => void; onQuitar: () => void;
}) {
  const id = `aviso-${ajuste.clave}`;
  const esBooleano = ajuste.tipo === 'booleano';
  const pie = ajuste.origen === 'pantalla'
    ? `Puesto en el CRM${ajuste.cambiadoPor ? ` por ${ajuste.cambiadoPor}` : ''}${ajuste.cambiadoAt ? ` el ${cuando(ajuste.cambiadoAt)}` : ''}. Sin él: ${ajuste.servidor ? `${ajuste.servidor} (del servidor)` : 'no sale nada (sin configurar)'}.`
    : ajuste.origen === 'servidor'
      ? `Sale del servidor (${ajuste.clave} en el .env). Si lo cambias aquí, manda el CRM.`
      : 'Sin configurar en ningún sitio: no sale nada. Si lo pones aquí, manda el CRM.';

  return (
    <div className="py-3 border-t border-border/60 first:border-t-0">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={id} className="text-sm font-medium flex-1 min-w-[220px]">{ajuste.etiqueta}</label>
        <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-px text-xs font-medium ${ajuste.origen === 'pantalla'
          ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}
        >{ORIGEN[ajuste.origen]}</span>
        {esBooleano ? (
          <label className="inline-flex items-center gap-2 h-8">
            <input id={id} type="checkbox" checked={valor === 'true'}
              onChange={(e) => onCambio(e.target.checked ? 'true' : 'false')}
              className="h-4 w-4 rounded border-border" />
            <span className="text-sm">{valor === 'true' ? 'Encendido' : 'Apagado'}</span>
          </label>
        ) : (
          <input id={id} type="text" value={valor} onChange={(e) => onCambio(e.target.value)}
            placeholder="correo@empresa.com, otro@empresa.com"
            className="h-8 w-full sm:w-96 px-2 rounded-md border border-border bg-background text-sm" />
        )}
        {ajuste.origen === 'pantalla' && (
          <Button type="button" onClick={onQuitar} title="Quitarlo del CRM: vuelve a mandar el servidor"
            variant="outline">
            <ArrowCounterClockwise size={12} /> Devolver al servidor
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground mt-1">{ajuste.descripcion}</p>
      <p className="text-xs text-muted-foreground mt-0.5">{pie}</p>
      {ajuste.clave === 'EMAIL_LISTA_BLANCA' && valor.trim() && (
        <div className="mt-2 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 flex items-start gap-2">
          <Warning size={16} weight="fill" className="text-warning flex-shrink-0 mt-0.5" />
          <p className="text-xs text-foreground">
            <strong>Lista blanca encendida en este entorno:</strong> fuera de producción, SOLO estas direcciones reciben correo del CRM. Cualquier otro destinatario se queda sin su correo, en silencio.
            {' '}En producción esto no tiene efecto: ahí sale todo el correo.
          </p>
        </div>
      )}
    </div>
  );
}

function Grupo({ grupo, borrador, onCambio, onQuitar }: {
  grupo: AvisoGrupo; borrador: Record<string, string>;
  onCambio: (clave: string, v: string) => void; onQuitar: (clave: string) => void;
}) {
  return (
    <section className="rounded-md border border-border p-3">
      <h4 className="text-sm font-semibold">{grupo.titulo}</h4>
      <p className="text-xs text-muted-foreground mt-0.5 mb-1">{grupo.ayuda}</p>
      {grupo.ajustes.map((a) => (
        <Campo key={a.clave} ajuste={a} valor={borrador[a.clave] ?? a.valor}
          onCambio={(v) => onCambio(a.clave, v)} onQuitar={() => onQuitar(a.clave)} />
      ))}
    </section>
  );
}

export default function AvisosTab() {
  const [datos, setDatos] = useState<AvisosSistema | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [borrador, setBorrador] = useState<Record<string, string>>({});
  const [verPasos, setVerPasos] = useState(false);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const r = await avisosApi.leer();
      if (!r.success) throw new Error(r.error || 'No se pudo leer');
      setDatos(r.data as AvisosSistema);
      setError(null);
    } catch (e) {
      setError((e as Error)?.message || String(e));
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  const ajustes = useMemo(() => new Map((datos?.grupos || []).flatMap((g) => g.ajustes).map((a) => [a.clave, a])), [datos]);
  const cambiados = Object.keys(borrador).filter((k) => ajustes.get(k) && borrador[k] !== ajustes.get(k)!.valor);

  async function enviar(cambios: Record<string, string | null>, que: string) {
    setGuardando(true);
    try {
      const r = await avisosApi.guardar(cambios);
      if (!r.success) throw new Error(r.error || 'No se pudo guardar');
      setDatos(r.data as AvisosSistema);
      setBorrador({});
      toast({ title: que });
    } catch (e) {
      toast({ title: 'No se pudo guardar', description: (e as Error)?.message, variant: 'destructive' });
    } finally { setGuardando(false); }
  }

  function guardar() {
    const cambios: Record<string, string> = {};
    for (const k of cambiados) cambios[k] = borrador[k];
    enviar(cambios, 'Avisos del sistema guardados');
  }

  function quitar(clave: string) {
    const a = ajustes.get(clave);
    if (!a || !window.confirm(`¿Quitar «${a.etiqueta}» del CRM? Volverá a valer ${a.servidor ? `lo del servidor (${a.servidor})` : 'nada (sin configurar)'}.`)) return;
    enviar({ [clave]: null }, 'Devuelto al servidor');
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-seccion">Avisos del sistema</h2>
        <p className="text-normal text-muted-foreground mt-0.5">A quién llegan los avisos de soporte y suscripciones, y la lista blanca de pruebas. Antes solo se tocaba en el servidor.</p>
      </div>

      <div className="rounded-md bg-muted/40 border border-border p-3 text-xs">
        <button type="button" onClick={() => setVerPasos(!verPasos)} aria-expanded={verPasos}
          className="font-semibold inline-flex items-center gap-1">
          {verPasos ? <CaretDown size={12} /> : <CaretRight size={12} />} Cómo funciona
        </button>
        {verPasos && (
          <ol className="list-decimal list-inside space-y-1.5 pl-1 mt-2 text-muted-foreground">
            <li>Cada aviso dice de dónde sale: <strong>del CRM</strong> (puesto aquí), <strong>del servidor</strong> (su variable en el <code>.env</code>) o <strong>sin configurar</strong> (no sale nada).</li>
            <li>Lo que pongas aquí manda sobre el servidor. Varios correos, separados por coma.</li>
            <li>«Devolver al servidor» lo quita del CRM y vuelve a valer lo del <code>.env</code>, o nada si allí tampoco hay nada.</li>
            <li>La <strong>lista blanca de pruebas</strong> admite dominios enteros con «@» (<code>@empresa.com</code>). En producción no hace nada: ahí sale todo el correo.</li>
            <li>Las alertas del MCP de Claude (MCP_AVISO_EMAIL) tienen su propia pantalla, en <strong>Conexión → MCP → Seguridad</strong>: aquí solo se enseñan.</li>
            <li>Cada cambio queda en el <strong>Registro</strong>: quién y qué avisos, sin las direcciones.</li>
          </ol>
        )}
      </div>

      {error && <p role="alert" className="text-sm text-destructive">No se han podido cargar los avisos del sistema: {error}</p>}
      {!datos && !error && <p className="text-sm text-muted-foreground">Cargando…</p>}

      {datos?.grupos.map((g) => (
        <Grupo key={g.clave} grupo={g} borrador={borrador}
          onCambio={(clave, v) => setBorrador((b) => ({ ...b, [clave]: v }))} onQuitar={quitar} />
      ))}

      {datos?.mcpAvisoEmail && (
        <section className="rounded-md border border-border p-3 bg-muted/20">
          <div className="flex flex-wrap items-center gap-2">
            <Megaphone size={16} className="text-muted-foreground flex-shrink-0" />
            <h4 className="text-sm font-semibold flex-1">{datos.mcpAvisoEmail.etiqueta}</h4>
            <span className="inline-flex items-center whitespace-nowrap rounded-full px-2 py-px text-xs font-medium bg-muted text-muted-foreground">
              {ORIGEN[datos.mcpAvisoEmail.origen]}
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            {datos.mcpAvisoEmail.valor || datos.mcpAvisoEmail.nota || 'Sin configurar.'}
          </p>
          <Link to={datos.mcpAvisoEmail.enlace} className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-1">
            Cambiar en Conexión → MCP → Seguridad <ArrowSquareOut size={12} />
          </Link>
        </section>
      )}

      {datos && (
        <div className="flex items-center gap-2 justify-end">
          {cambiados.length > 0 && (
            <Button type="button" onClick={() => setBorrador({})} disabled={guardando}
              variant="outline">Descartar</Button>
          )}
          <Button type="button" onClick={guardar} disabled={guardando || cambiados.length === 0}>
            {guardando ? 'Guardando…' : cambiados.length ? `Guardar (${cambiados.length})` : 'Guardar'}
          </Button>
        </div>
      )}
    </div>
  );
}