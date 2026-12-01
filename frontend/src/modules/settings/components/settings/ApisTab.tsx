
import { inputClass } from '@/shared/lib/ui';import { useState, useEffect, lazy, Suspense } from 'react';
import { Key, X } from '@phosphor-icons/react';
import Portal from '@/shared/components/ui/portal';
import client from '@/shared/api/client';
import SkeletonTable from '@/shared/components/ui/SkeletonTable';
import { toast } from '@/shared/hooks/useToast';
import { SERVICES_CATALOG } from './shared';
import { lista } from '@/shared/lib/lista';
import PasoAPaso, { EnlaceFuera, Ruta } from '@/shared/components/ui/PasoAPaso';

const ConfirmDialog = lazy(() => import('@/shared/components/ui/ConfirmDialog'));

export default function ApisTab() {
  const [credentials, setCredentials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogService, setDialogService] = useState(null);
  const [dialogProjectId, setDialogProjectId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  // Qué clave usa la IA de verdad: campus, global o servidor (CRM#893).
  const [iaEnUso, setIaEnUso] = useState<{ origen: string | null; texto: string } | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await client.get('/credentials');
      if (res.success) setCredentials(lista(res.data));
      client.get('/credentials/ia')
        .then((r) => { if (r?.success) setIaEnUso(r.data); })
        .catch(() => setIaEnUso(null));
    } catch (err) {
      if (err.status !== 403) toast({ title: 'Error', description: err?.data?.error || err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  function getCredFor(service, projectId) {
    return credentials.find(c => c.service === service && c.project_id === projectId);
  }

  async function handleTest(id) {
    try {
      const res = await client.post(`/credentials/${id}/test`);
      // «failed» o «expired» vienen con 200: también son un fallo (CRM#893).
      const bien = !res.data?.result || res.data.result === 'ok';
      toast({ title: bien ? 'Prueba correcta' : 'La prueba falló', description: res.data?.message || (bien ? 'OK' : ''), ...(bien ? {} : { variant: 'destructive' }) });
      await load();
    } catch (err) {
      toast({ title: 'Test fallo', description: err?.data?.error || err.message, variant: 'destructive' });
    }
  }

  function handleDelete(id) { setPendingDelete(id); }
  async function doDelete() {
    try {
      await client.delete(`/credentials/${pendingDelete}`);
      toast({ title: 'Credencial eliminada' });
      await load();
    } catch (err) {
      toast({ title: 'Error', description: err?.data?.error, variant: 'destructive' });
    } finally { setPendingDelete(null); }
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-seccion">APIs globales</h2>
        <p className="text-normal text-muted-foreground mt-0.5">Credenciales compartidas por todos los proyectos (ej: Claude AI para reportes). Las APIs por proyecto se configuran en Proyectos &gt; Configurar &gt; APIs.</p>
      </div>

      {loading ? (
        <SkeletonTable rows={6} columns={1} />
      ) : (
        <div className="space-y-3">
          {SERVICES_CATALOG.filter(s => s.global).map((svc) => {
            const cred = getCredFor(svc.service, null);
            return (
              <div key={svc.service} className="space-y-1.5">
                <CredentialCard
                  service={svc}
                  projectName="Global (todos los proyectos)"
                  credential={cred}
                  onConfigure={() => { setDialogService(svc); setDialogProjectId(null); }}
                  onTest={() => cred && handleTest(cred.id)}
                  onDelete={() => cred && handleDelete(cred.id)}
                />
                {svc.service === 'claude' && <GuiaClaveClaude configurada={!!cred} />}
                {svc.service === 'claude' && iaEnUso && (
                  <p role="status" data-ia-en-uso={iaEnUso.origen || 'ninguna'}
                    className={`text-xs px-1 ${iaEnUso.origen ? 'text-muted-foreground' : 'text-warning-soft-foreground'}`}>
                    {iaEnUso.texto}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      <CredentialDialog
        open={!!dialogService}
        onClose={() => { setDialogService(null); setDialogProjectId(null); }}
        service={dialogService}
        projectId={dialogProjectId}
        existing={dialogService ? getCredFor(dialogService.service, dialogProjectId) : null}
        onSaved={load}
      />
      <Suspense fallback={null}>
        <ConfirmDialog open={pendingDelete !== null} title="¿Eliminar credencial?" message="La credencial será eliminada permanentemente." onConfirm={doDelete} onCancel={() => setPendingDelete(null)} />
      </Suspense>
    </div>
  );
}

function CredentialCard({ service, projectName, credential, onConfigure, onTest, onDelete }) {
  return (
    <div className="bg-card p-5 rounded-lg border border-border flex items-center gap-4">
      <div className="w-10 h-10 rounded-md bg-muted flex items-center justify-center">
        <Key size={18} className="text-muted-foreground" />
      </div>
      <div className="flex-1">
        <p className="font-semibold text-sm">{service.name}</p>
        <p className="text-secundario text-muted-foreground">
          {service.description} - {projectName}
          {credential && <> - <span className="font-mono">{credential.masked_value}</span></>}
        </p>
      </div>
      {credential ? (
        <>
          <span className={`px-2.5 py-1 rounded-full text-secundario font-medium ${
            credential.last_test_result === 'ok'
              ? 'bg-success-soft text-success-soft-foreground'
              : 'bg-warning-soft text-warning-soft-foreground'
          }`}>{credential.last_test_result || 'sin probar'}</span>
          <button onClick={onTest} className="px-3 py-1.5 rounded-lg bg-info-soft text-info text-xs font-semibold">Test</button>
          <button onClick={onConfigure} className="px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-semibold hover:bg-muted">Editar</button>
          <button onClick={onDelete} aria-label="Eliminar credencial" className="p-2 rounded-lg hover:bg-destructive-soft text-destructive focus:outline-none focus:ring-2 focus:ring-destructive/40"><X size={14} /></button>
        </>
      ) : (
        <>
          <span className="px-2.5 py-1 rounded-full text-secundario font-medium bg-warning-soft text-warning-soft-foreground">sin configurar</span>
          <button onClick={onConfigure} className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90">Configurar</button>
        </>
      )}
    </div>
  );
}

function CredentialDialog({ open, onClose, service, projectId, existing, onSaved }) {
  const [value, setValue] = useState('');
  const [metadata, setMetadata] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setValue('');
      setMetadata(existing?.metadata ? JSON.stringify(existing.metadata, null, 2) : '');
    }
  }, [open, existing]);

  if (!open || !service) return null;

  async function handleSave(e) {
    e.preventDefault();
    if (!value) return;
    setSaving(true);
    try {
      let parsedMeta = null;
      if (metadata.trim()) {
        try { parsedMeta = JSON.parse(metadata); }
        catch { toast({ title: 'Metadata JSON invalido', variant: 'destructive' }); setSaving(false); return; }
      }
      await client.post('/credentials', {
        project_id: projectId,
        service: service.service,
        value,
        metadata: parsedMeta,
      });
      toast({ title: 'Credencial guardada', description: `${service.name} configurado` });
      onSaved?.();
      onClose();
    } catch (err) {
      toast({ title: 'Error', description: err?.data?.error || err.message, variant: 'destructive' });
    } finally { setSaving(false); }
  }


  return (
    <Portal>
      <div className="fixed inset-0 !m-0 z-[80] flex items-center justify-center sm:p-4">
        <div className="fixed inset-0 !m-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
        <div className="relative bg-card rounded-lg border border-border w-full max-w-md p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold">{existing ? 'Editar' : 'Configurar'} {service.name}</h2>
              <p className="text-xs text-muted-foreground mt-0.5">{service.description}</p>
            </div>
            <button onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-lg hover:bg-muted"><X size={18} /></button>
          </div>

          <form onSubmit={handleSave} className="space-y-3">
            <div>
              <label className="text-secundario font-medium text-muted-foreground mb-1 block">API Key / Token *</label>
              <input type="password" value={value} onChange={e => setValue(e.target.value)} placeholder={service.placeholder} className={inputClass + ' font-mono'} required autoFocus />
              <p className="text-secundario text-muted-foreground mt-1">Se cifra con AES-256-GCM antes de guardar</p>
            </div>
            <div>
              <label className="text-secundario font-medium text-muted-foreground mb-1 block">Metadata (JSON opcional)</label>
              <textarea value={metadata} onChange={e => setMetadata(e.target.value)} placeholder='{"account_id": "12345", "refresh_token": "..."}' rows={3} className="w-full px-3 py-2 rounded-lg border border-border bg-muted/50 text-xs outline-none font-mono resize-none focus:border-primary" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border border-border bg-card text-sm font-semibold hover:bg-muted">Cancelar</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 disabled:opacity-50">
                {saving ? 'Guardando...' : 'Guardar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </Portal>
  );
}

/** El paso a paso de la clave de Claude (#1279). */
function GuiaClaveClaude({ configurada }: { configurada: boolean }) {
  return (
    <div className="px-1">
      <PasoAPaso
        id="clave-claude"
        abiertoAlEmpezar={!configurada}
        que={<>La clave con la que el CRM habla con Claude (de Anthropic): el chat con IA, los informes, «Preguntar» y la lectura semanal. Es una para toda la web; un campus puede tener la suya en <Ruta>Configuración › Claves y variables</Ruta>, y entonces manda la del campus.</>}
        pasos={[
          <>Entra en <EnlaceFuera href="https://console.anthropic.com/settings/keys">console.anthropic.com</EnlaceFuera> con la cuenta de la empresa y ve a <Ruta>Settings › API keys</Ruta>.</>,
          <>Comprueba en <Ruta>Settings › Billing</Ruta> que la cuenta tiene saldo: sin saldo, la clave existe pero Claude no contesta.</>,
          <>Pulsa <Ruta>Create Key</Ruta>, ponle un nombre que diga dónde se usa (por ejemplo «CRM 360») y cópiala. Empieza por <code>sk-ant-</code> y solo se ve una vez.</>,
          <>Aquí, en la tarjeta de Claude de arriba, pulsa <Ruta>Configurar</Ruta> (o <Ruta>Editar</Ruta> si ya hay una), pégala en <Ruta>API Key / Token</Ruta> (deja «Metadata» vacío) y pulsa <Ruta>Guardar</Ruta>.</>,
        ]}
        alGuardar={<>Se guarda cifrada y desde entonces se enseña tapada (solo los últimos caracteres). Sustituye a la del servidor (<code>ANTHROPIC_API_KEY</code>), que queda de reserva: debajo de la tarjeta se dice cuál se está usando.</>}
        comprobar={<>Pulsa <Ruta>Test</Ruta>: el CRM pregunta a Anthropic si acepta la clave, sin gastar nada, y debe quedar en «ok». Si la rechaza, está mal copiada o revocada: repite el paso 3. Para ver que de verdad contesta, haz una pregunta en el chat con IA; si dice que no hay saldo, es el paso 2.</>}
      />
    </div>
  );
}
