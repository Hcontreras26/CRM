import { useCallback, useEffect, useRef, useState } from 'react';
import client from '@/shared/api/client';
import {
  X, Gear, FolderOpen, Notepad, PlugsConnected, Key, Tag, Table as TableIcon, CreditCard, Globe, TextT, GlobeHemisphereWest,
} from '@phosphor-icons/react';
import Portal from '@/shared/components/ui/portal';
import { useModalAccesible } from '@/shared/hooks/useDialogA11y';
import { useAuth } from '@/contexts/AuthContext';
import GeneralTab from './projectSettings/GeneralTab';
import ModulosTab from './projectSettings/ModulosTab';
import CategoriesTab from './projectSettings/CategoriesTab';
import FieldsTab from './projectSettings/FieldsTab';
import ColumnsTab from './projectSettings/ColumnsTab';
import WebhookTab from './projectSettings/WebhookTab';
import ApisTab from './projectSettings/ApisTab';
import StripeTab from './projectSettings/StripeTab';
import ExternalPanelsTab from './projectSettings/ExternalPanelsTab';
import SidebarLabelsTab from './projectSettings/SidebarLabelsTab';
import PaisesTab from './projectSettings/PaisesTab';

const TABS_BASE = [
  { id: 'general', label: 'General', icon: Gear },
  { id: 'modulos', label: 'Módulos', icon: Tag },
  { id: 'categorias', label: 'Categorías', icon: FolderOpen },
  { id: 'campos', label: 'Campos', icon: Notepad },
  { id: 'columnas', label: 'Columnas', icon: TableIcon },
  // País de entrada por subdominio (#221).
  { id: 'paises', label: 'Países', icon: GlobeHemisphereWest },
  { id: 'paneles', label: 'Paneles externos', icon: Globe },
  { id: 'webhook', label: 'Webhook', icon: PlugsConnected },
  { id: 'apis', label: 'APIs', icon: Key },
];
const TAB_SIDEBAR_LABELS = { id: 'etiquetas', label: 'Etiquetas del menú', icon: TextT };
const TAB_STRIPE = { id: 'stripe', label: 'Stripe', icon: CreditCard };

export default function ProjectSettingsDialog({ project, onClose, onSaved, initialTab = 'general' }) {
  const [tab, setTab] = useState(initialTab);
  const auth = useAuth() as unknown as { user: { role?: string } | null; refreshUser?: () => unknown };
  // El campus completo, pedido al abrir. «Configurar esta marca» pasa el de
  // `/auth/me`, que no trae la tabla de países ni el color, el remitente, las
  // cuentas…: con él, Países salía vacía y al guardar borraba la tabla, y
  // General guardaba esos campos en blanco (QA de la #1355). Hasta tenerlo no
  // se pinta ninguna pestaña, para que no se pueda guardar nada a medias.
  const [completo, setCompleto] = useState<typeof project | null>(null);
  const [fallo, setFallo] = useState(false);
  const cargar = useCallback(async () => {
    try {
      const r = await client.get(`/projects/${project.id}`) as { data?: unknown };
      if (r?.data) { setCompleto(r.data as typeof project); setFallo(false); } else setFallo(true);
    } catch {
      setFallo(true);
    }
  }, [project.id]);
  useEffect(() => { setCompleto(null); setFallo(false); cargar(); }, [cargar]);
  // Tras guardar, se vuelve a pedir: al cambiar de pestaña sale lo guardado.
  // Y se refresca la sesión, para que el menú y el selector de campus lleven
  // el nombre, el emoji o los módulos nuevos sin recargar la página.
  const alGuardar = async (next?: unknown) => { await cargar(); auth.refreshUser?.(); onSaved?.(next); };
  // La cabecera, con lo último guardado.
  const visto = completo || project;
  // Escape cierra, como en el resto de ventanas del CRM (QA, 07/12). Con el hook
  // común (#1424): el foco entra al abrir y el Tab no se va a las otras tarjetas.
  const ventana = useRef<HTMLDivElement>(null);
  useModalAccesible(ventana, { onClose });
  const isSuperadmin = auth.user?.role === 'superadmin';
  const TABS = [
    ...TABS_BASE,
    ...(isSuperadmin ? [TAB_SIDEBAR_LABELS] : []),
    ...(visto.type === 'ia' ? [TAB_STRIPE] : []),
  ];

  return (
    <Portal>
      <div className="fixed inset-0 !m-0 z-[70] flex items-center justify-center sm:p-4">
        <div className="fixed inset-0 !m-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
        {/* Se anuncia como ventana: antes el lector de pantalla no sabía que se había abierto (QA, 07/12). */}
        <div ref={ventana} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Configurar ${visto.nombre}`} className="outline-none relative bg-card sm:rounded-lg border border-border w-full max-w-4xl flex flex-col h-full sm:h-auto sm:max-h-[92vh]">
          <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-border">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center text-xl flex-shrink-0 overflow-hidden">
                {visto.emoji || '📁'}
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-semibold truncate">Configurar {visto.nombre}</h2>
                <p className="text-xs text-muted-foreground truncate">{visto.slug} &mdash; {visto.type === 'crm' ? 'Proyecto CRM' : 'Proyecto IA'}</p>
              </div>
            </div>
            <button onClick={onClose} aria-label="Cerrar" className="p-1.5 rounded-md hover:bg-muted flex-shrink-0"><X size={18} /></button>
          </div>

          <div className="flex flex-col lg:flex-row flex-1 min-h-0">
            <nav className="lg:w-52 lg:border-r border-b lg:border-b-0 border-border lg:p-3 p-2 lg:space-y-1 bg-muted/20 flex-shrink-0 overflow-x-auto lg:overflow-x-visible">
              <div className="flex lg:flex-col gap-1 lg:gap-1 lg:w-auto w-max">
                {TABS.map(t => (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`lg:w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm transition-colors whitespace-nowrap ${
                      tab === t.id
                        ? 'bg-primary text-primary-foreground font-semibold'
                        : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    <t.icon size={16} weight={tab === t.id ? 'fill' : 'regular'} />
                    {t.label}
                  </button>
                ))}
              </div>
            </nav>

            <div className="flex-1 overflow-y-auto p-4 lg:p-6 min-w-0">
              {!completo && !fallo && <p className="text-sm text-muted-foreground">Cargando la configuración…</p>}
              {!completo && fallo && (
                <div role="alert" className="space-y-3">
                  <p className="text-sm">No se ha podido cargar la configuración de este campus. Comprueba la conexión y vuelve a intentarlo.</p>
                  <button onClick={() => { setFallo(false); cargar(); }} className="h-9 px-4 rounded-md border bg-card text-sm font-medium hover:bg-muted">Reintentar</button>
                </div>
              )}
              {completo && (
                <>
                  {tab === 'general' && <GeneralTab project={completo} onSaved={alGuardar} />}
                  {tab === 'modulos' && <ModulosTab project={completo} onSaved={alGuardar} />}
                  {tab === 'categorias' && <CategoriesTab project={completo} />}
                  {tab === 'campos' && <FieldsTab project={completo} onSaved={alGuardar} />}
                  {tab === 'columnas' && <ColumnsTab project={completo} onSaved={alGuardar} />}
                  {tab === 'paises' && <PaisesTab project={completo} onSaved={alGuardar} />}
                  {tab === 'paneles' && <ExternalPanelsTab project={completo} onSaved={alGuardar} />}
                  {tab === 'etiquetas' && isSuperadmin && <SidebarLabelsTab project={completo} onSaved={alGuardar} />}
                  {tab === 'webhook' && <WebhookTab project={completo} />}
                  {tab === 'apis' && <ApisTab project={completo} />}
                  {tab === 'stripe' && <StripeTab project={completo} />}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </Portal>
  );
}
