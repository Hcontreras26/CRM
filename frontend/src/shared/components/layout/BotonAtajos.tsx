// Los atajos del proyecto: los `projects.shortcuts` activos del proyecto actual.
// La selección se gestiona en /configuracion/atajos (CRM-235). Cada shortcut
// del catálogo tiene `route` (navega) o `action` (despacha evento custom que
// otros componentes pueden interceptar — e.g. 'open_email_dialog').
//
// Dónde vive (CRM#1441, QA ronda 5): era un botón redondo fijo abajo a la derecha
// y tapaba lo que hubiera en esa esquina (en Hoy, la tarjeta de «Vas 4.ª» o un
// importe); en el móvil quedaba detrás de la barra de abajo y no se podía pulsar.
// Ahora no flota:
//   · en el PC, el rayo va en el pie del menú lateral, junto a la brújula, la rueda
//     y la ayuda, y abre la lista hacia arriba y a la derecha (este componente);
//   · en el móvil, «Atajos» es una fila del «Más», en «Cuenta», como «Ayuda y
//     manual» (`useAtajos` + `iconoDelAtajo`, desde Sidebar).
// Lo que hace cada atajo y quién lo ve no ha cambiado: está en `useAtajos`.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Lightning,
  UserPlus, Buildings, Package, FileText, PlugsConnected,
  EnvelopeSimple, Bell, NotePencil, ArrowsClockwise, ChartBar,
  type Icon,
} from '@phosphor-icons/react';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/shared/hooks/useToast';
import Portal from '@/shared/components/ui/portal';
import { cn } from '@/shared/lib/utils';

export interface ShortcutItem {
  id: string;
  label: string;
  icon: string;
  route?: string;
  action?: string;
  // CRM-147: roles autorizados. Vacio o ausente = visible para todos.
  roles?: string[];
}

const ICON_MAP: Record<string, Icon> = {
  UserPlus,
  Building: Buildings,
  Package,
  FileText,
  Webhook: PlugsConnected,
  Envelope: EnvelopeSimple,
  Bell,
  NotePencil,
  ArrowsClockwise,
  ChartBar,
};

export function iconoDelAtajo(name: string): Icon {
  return ICON_MAP[name] || Lightning;
}

/**
 * Los atajos que ve esa persona y lo que hace cada uno. Lo comparten el rayo del
 * pie del menú (PC) y la fila «Atajos» del «Más» (móvil).
 */
export function useAtajos(): { atajos: ShortcutItem[]; ejecutar: (s: ShortcutItem) => void } {
  const navigate = useNavigate();
  const auth = useAuth() as unknown as {
    activeProject: { shortcuts?: ShortcutItem[] | null } | null;
    user: { role?: string } | null;
  };
  const userRole = auth.user?.role;
  const shortcuts = auth.activeProject?.shortcuts;
  // CRM-147: filtrado por rol. Si el shortcut no declara `roles`, es visible
  // para todos (compat hacia atras con configs anteriores al cambio).
  const atajos = useMemo<ShortcutItem[]>(() => {
    const all = Array.isArray(shortcuts) ? shortcuts : [];
    if (!userRole) return all;
    return all.filter(s => !s.roles || s.roles.length === 0 || s.roles.includes(userRole));
  }, [shortcuts, userRole]);

  const ejecutar = useCallback((s: ShortcutItem): void => {
    if (s.route) {
      navigate(s.route);
      return;
    }
    if (s.action) {
      // Despacha evento custom que componentes específicos pueden escuchar.
      // Si nadie lo intercepta, mostramos un toast informativo.
      let intercepted = false;
      const ev = new CustomEvent('crm:shortcut', {
        detail: { action: s.action, label: s.label },
        cancelable: true,
      });
      const handler = () => { intercepted = true; };
      window.addEventListener('crm:shortcut-handled', handler, { once: true });
      window.dispatchEvent(ev);
      // Tras un tick, si nadie marcó como intercepted, avisa
      setTimeout(() => {
        window.removeEventListener('crm:shortcut-handled', handler);
        if (!intercepted) {
          toast({ title: s.label, description: 'No hay acción disponible aquí — ve a una página relevante' });
        }
      }, 50);
    }
  }, [navigate]);

  return { atajos, ejecutar };
}

const ANCHO_LISTA = 224; // w-56

/**
 * El rayo del pie del menú lateral (PC). Mismo tamaño y estilo que la rueda de
 * Ajustes. Sin atajos activos para esa persona, no se pinta.
 */
export default function BotonAtajos() {
  const { atajos, ejecutar } = useAtajos();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ bottom: number; left: number; maxHeight: number } | null>(null);
  const boton = useRef<HTMLButtonElement | null>(null);
  const lista = useRef<HTMLDivElement | null>(null);

  // Al abrir: la lista sale hacia arriba y a la derecha del rayo, sin salirse de la
  // pantalla (plegado el menú, el rayo está pegado al borde izquierdo). Fuera de la
  // lista, con Escape o al cambiar el tamaño de la ventana, se cierra.
  useEffect(() => {
    if (!open || !boton.current) return undefined;
    const rect = boton.current.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - ANCHO_LISTA - 8));
    setPos({ bottom: window.innerHeight - rect.top + 8, left, maxHeight: Math.max(120, rect.top - 16) });
    function fuera(e: MouseEvent) {
      const t = e.target as Node;
      if (boton.current?.contains(t) || lista.current?.contains(t)) return;
      setOpen(false);
    }
    function alCambiarTamano() { setOpen(false); }
    document.addEventListener('mousedown', fuera);
    window.addEventListener('resize', alCambiarTamano);
    return () => {
      document.removeEventListener('mousedown', fuera);
      window.removeEventListener('resize', alCambiarTamano);
    };
  }, [open]);

  // Abierta la lista, el foco a la primera opción.
  useEffect(() => {
    if (open && pos) lista.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [open, pos]);

  // Al cambiar de pantalla, se cierra.
  useEffect(() => { setOpen(false); }, [pathname]);

  if (atajos.length === 0) return null;

  function alTeclear(e: React.KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(lista.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || []);
    const i = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); boton.current?.focus(); return; }
    if (e.key === 'Tab') { setOpen(false); return; }
    if (!items.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    if (e.key === 'Home') { e.preventDefault(); items[0].focus(); }
    if (e.key === 'End') { e.preventDefault(); items[items.length - 1].focus(); }
  }

  return (
    <>
      <button
        ref={boton}
        type="button"
        data-atajos="pie"
        onClick={() => setOpen(o => !o)}
        aria-label="Atajos"
        title="Atajos"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? 'menu-atajos' : undefined}
        className={cn(
          'grid h-6 w-6 place-items-center rounded-md text-tenue transition-colors hover:bg-lienzo hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          open && 'bg-lienzo text-foreground',
        )}
      >
        <Lightning size={16} weight="regular" aria-hidden="true" />
      </button>

      {open && pos && (
        <Portal>
          <div
            ref={lista}
            id="menu-atajos"
            role="menu"
            aria-label="Atajos"
            onKeyDown={alTeclear}
            style={{ position: 'fixed', bottom: pos.bottom, left: pos.left, maxHeight: pos.maxHeight }}
            className="w-56 space-y-0.5 overflow-y-auto rounded-lg border border-border bg-card p-1.5 shadow-dialog ring-1 ring-black/5 dark:ring-white/5 z-[60] animate-in fade-in zoom-in-95 slide-in-from-bottom-1 duration-150"
          >
            <p className="px-2 pb-1 pt-1 text-xs font-medium text-tenue">Atajos</p>
            {atajos.map((s) => {
              const Icono = iconoDelAtajo(s.icon);
              return (
                <button
                  key={s.id}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  onClick={() => { setOpen(false); ejecutar(s); }}
                  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-sm font-medium text-foreground transition-colors hover:bg-muted focus:bg-muted focus:outline-none"
                >
                  <Icono size={16} weight="regular" aria-hidden="true" className="flex-shrink-0 text-muted-foreground" />
                  <span className="min-w-0 truncate">{s.label}</span>
                </button>
              );
            })}
          </div>
        </Portal>
      )}
    </>
  );
}
