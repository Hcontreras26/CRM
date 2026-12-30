import { createContext, useCallback, useContext, useLayoutEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import usePermission from '@/shared/hooks/usePermission';
import { useProjectContext } from '@/contexts/ProjectContext';
import { tipoDelMenu } from '@/shared/lib/proyectosIA';
import { BarraDePestanas } from '@/shared/components/ui/SubNav';
import { esSoloColaboraciones, pestanasDeLaRuta } from './Sidebar';

/*
  LAS PESTAÑAS DE CADA ENTRADA DEL MENÚ (rediseño #1441).

  Ninguna entrada del menú se despliega: lo que antes colgaba de ella (Prospectos
  › Lista, Proceso comercial, Convocatorias…) son pestañas dentro de su página,
  cada una con la ruta de siempre. Las pestañas salen del propio menú
  (`pestanasDeLaRuta`, en Sidebar.jsx), así que cada persona ve las mismas que
  entradas tenía y con los mismos permisos: nada nuevo que mantener a mano.

  Dónde se pintan:
    · una pantalla que ya tiene su barra de pestañas (`SubNav`) la usa; con
      `conMenu`, esa barra enseña las de la entrada;
    · el resto, la barra de arriba del contenido (`BarraDePestanasDelMenu`, en
      AppLayout). Para que no salgan dos, cada `SubNav` avisa de que está
      (`useHayPestanasPropias`) y la de arriba se aparta.
*/

const Contexto = createContext(null);

export function ProveedorPestanasDelMenu({ children }) {
  const [propias, setPropias] = useState(0);
  const registrar = useCallback(() => {
    setPropias((n) => n + 1);
    return () => setPropias((n) => n - 1);
  }, []);
  const valor = useMemo(() => ({ propias, registrar }), [propias, registrar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

/** Una pantalla con su propia barra de pestañas: la de arriba no se pinta. */
export function useHayPestanasPropias() {
  const registrar = useContext(Contexto)?.registrar;
  // Antes de pintar: así la barra de arriba no llega a verse un instante.
  useLayoutEffect(() => (registrar ? registrar() : undefined), [registrar]);
}

/** El proyecto, o `undefined` si la pantalla se monta sin él alrededor. */
function useProyectoSiHay() {
  try {
    return useProjectContext();
  } catch {
    return undefined;
  }
}

/**
 * Las pestañas de la entrada del menú en la que se está, para esta persona.
 * `null` si la ruta no es de ninguna entrada o no se sabe aún quién es.
 */
export function usePestanasDelMenu() {
  const { pathname } = useLocation();
  const { user, permissions } = useAuth();
  const { can } = usePermission();
  // Una pantalla suelta (en sus pruebas, sin proyecto alrededor) se queda con sus
  // pestañas de siempre: sin proyecto no se decide nada.
  const proyecto = useProyectoSiHay();
  if (!user || !permissions || proyecto === undefined) return null;
  const activeProject = proyecto?.activeProject;
  return pestanasDeLaRuta(pathname, {
    user,
    can,
    modules: activeProject?.modules,
    projectType: tipoDelMenu(activeProject?.type),
    soloColab: esSoloColaboraciones(user),
  });
}

/**
 * La barra de pestañas de la entrada, encima del contenido, en las pantallas que
 * no traen la suya. «Hoy» no la lleva: la portada tiene sus propias pestañas, y
 * la cola y el seguimiento la enseñan para volver. La ficha de algo (una ruta con
 * su número: /prospectos/9001, /clientes/12…) tampoco: trae su vuelta y sus pestañas.
 */
export function BarraDePestanasDelMenu() {
  const { pathname } = useLocation();
  const propias = useContext(Contexto)?.propias || 0;
  const delMenu = usePestanasDelMenu();
  if (propias > 0 || pathname === '/' || /\/\d+(\/|$)/.test(pathname) || !delMenu || delMenu.pestanas.length < 2) return null;
  return <BarraDePestanas tabs={delMenu.pestanas} sectionLabel={delMenu.entrada.label} />;
}
