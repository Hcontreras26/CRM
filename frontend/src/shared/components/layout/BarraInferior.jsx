import { Link, useLocation } from 'react-router-dom';
import { IconoHoy, IconoWhatsApp, IconoBuscar, IconoProspectos, IconoVista } from '@/shared/components/ui/iconosDelMenu';
import { useAuth } from '@/contexts/AuthContext';
import { useProjectContext } from '@/contexts/ProjectContext';
import usePermission from '@/shared/hooks/usePermission';
import { cn } from '@/shared/lib/utils';
import { useCuentaDelMenu } from '@/shared/lib/cuentasDelMenu';
import { entradasVisiblesDelMenu } from './Sidebar';

// Cada hueco de la barra: icono de 20 px y su nombre debajo, a todo el alto (64 px).
const HUECO = 'relative grid min-w-0 content-center justify-items-center gap-[3px] text-xs leading-tight text-muted-foreground transition-colors';
// La cuenta de un atajo: círculo azul de 18 px arriba a la derecha del icono.
const CIRCULO = 'absolute -right-2.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold leading-none text-primary-foreground tabular-nums';

/** El icono del atajo con su cuenta, si la hay (más de 99 se ve «99+»). */
function IconoConCuenta({ icon: Icon, n }) {
  return (
    <span className="relative">
      <Icon size={20} weight="regular" aria-hidden="true" />
      {n > 0 && <span className={CIRCULO} aria-hidden="true">{n > 99 ? '99+' : n}</span>}
    </span>
  );
}

/**
 * La barra de abajo del móvil (#1441): lo de cada día a un toque y «Más» para el
 * resto del menú.
 *
 * Los atajos salen del menú de esa persona (`entradasVisiblesDelMenu`): si no
 * tiene WhatsApp o Prospectos, su hueco no aparece y nada de lo que se ve aquí
 * deja de estar en «Más». Buscar y Más están siempre.
 */
export default function BarraInferior({ masAbierto = false, onMas, onIr }) {
  const { user } = useAuth();
  const { activeProject } = useProjectContext();
  const { can } = usePermission();
  const { pathname } = useLocation();
  const visibles = entradasVisiblesDelMenu({ user, can, activeProject });
  const ruta = (r) => visibles.find((e) => e.to === r)?.to;
  // WhatsApp es el atajo al chat: quien no lo tiene (solo ve la guía o la actividad)
  // llega a lo suyo desde «Más», como siempre.
  const whatsapp = ruta('/whatsapp/chat');
  // Las mismas cuentas que en el menú: lo que queda en Hoy (lo publica la cola al
  // cargarse) y los chats por contestar (los cuenta el menú). No se piden aquí.
  const cuentaHoy = useCuentaDelMenu('hoy');
  const cuentaWhatsapp = useCuentaDelMenu('whatsapp');

  const atajos = [
    ruta('/') && { to: '/', label: 'Hoy', icon: IconoHoy, activo: pathname === '/', cuenta: cuentaHoy },
    whatsapp && { to: whatsapp, label: 'WhatsApp', icon: IconoWhatsApp, activo: pathname.startsWith('/whatsapp'), cuenta: cuentaWhatsapp },
    { buscar: true, label: 'Buscar', icon: IconoBuscar },
    ruta('/prospectos') && { to: '/prospectos', label: 'Prospectos', icon: IconoProspectos, activo: pathname.startsWith('/prospectos') },
  ].filter(Boolean);

  return (
    <nav
      aria-label="Navegación inferior"
      className="fixed inset-x-0 bottom-0 z-50 grid border-t border-border bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      style={{ gridTemplateColumns: `repeat(${atajos.length + 1}, minmax(0, 1fr))` }}
    >
      {atajos.map(({ to, label, icon: Icon, activo, buscar, cuenta }) => {
        if (buscar) {
          return (
            <button
              key="buscar"
              type="button"
              data-recorrido="menu-buscar"
              onClick={() => { onIr?.(); window.dispatchEvent(new Event('crm:open-palette')); }}
              className={cn(HUECO, 'h-16')}
            >
              <Icon size={20} weight="regular" aria-hidden="true" />
              {label}
            </button>
          );
        }
        // Con el «Más» abierto, la pantalla de debajo no se marca: se está en «Más».
        const encendido = activo && !masAbierto;
        return (
          <Link
            key={to}
            to={to}
            onClick={onIr}
            aria-current={encendido ? 'page' : undefined}
            className={cn(HUECO, 'h-16', encendido && 'text-foreground')}
          >
            <IconoConCuenta icon={Icon} n={cuenta} />
            {label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onMas}
        aria-expanded={masAbierto}
        aria-controls={masAbierto ? 'menu-mas' : undefined}
        aria-current={masAbierto ? 'page' : undefined}
        className={cn(HUECO, 'h-16', masAbierto && 'text-foreground')}
      >
        <IconoVista size={20} />
        Más
      </button>
    </nav>
  );
}
