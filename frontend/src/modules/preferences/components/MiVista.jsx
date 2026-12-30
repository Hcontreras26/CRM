import { useMemo, useRef } from 'react';
import { EyeSlash, SquaresFour, Lock } from '@phosphor-icons/react';
import { useAuth } from '@/contexts/AuthContext';
import usePermission from '@/shared/hooks/usePermission';
import { rutasQueVe } from '@/shared/components/layout/Sidebar';
import { tipoDelMenu } from '@/shared/lib/proyectosIA';

/**
 * Mi vista: lo que cada uno se esconde por su cuenta. Tarea #7, parte 5.
 *
 * Desde CRM#1420 (Diego, 08/12) HACE ALGO: el menú no pinta lo escondido y el
 * Dashboard solo los bloques elegidos. Todo sale de `/auth/me` (`view`):
 *   · `catalogo`: las casillas, que son entradas del menú y bloques del
 *     Dashboard que existen de verdad;
 *   · `del_rol`: lo que recorta el rol. Sale con candado: no se lo devuelve
 *     uno desde aquí;
 *   · lo que manda al final lo calcula el servidor (lo del rol MÁS lo tuyo).
 *
 * Lo guardado es de la persona, no del campus: el servidor lo pone en su fila
 * global aunque se esté en uno. Al guardar se vuelve a pedir `/auth/me` y el
 * menú cambia en el momento.
 *
 * Bloques: la lista del rol es lo que se PUEDE ver y aquí se elige un
 * subconjunto. Dejarlos todos apagados es no tener preferencia: vuelven todos.
 */

export default function MiVista({ preferences, update }) {
  const { view, refreshUser, user, activeProject } = useAuth();
  const { can } = usePermission();
  const catalogos = view?.catalogo || null;
  // Lo que esta persona ve en el menú sin esconder nada: las casillas de lo
  // demás no harían nada (QA de #1420: a la gestora le salían Comisiones,
  // Webhooks o Nóminas, que no tiene).
  const suyas = useMemo(
    () => new Set(rutasQueVe({ user, can, modules: activeProject?.modules, projectType: tipoDelMenu(activeProject?.type) })),
    [user, can, activeProject?.modules, activeProject?.type],
  );

  const delRol = view?.del_rol?.hidden_sidebar_items || [];
  const escondidos = preferences.hidden_sidebar_items || [];
  // Lo que se ha escondido uno mismo: lo guardado menos lo que ya recorta el rol.
  const mios = escondidos.filter((id) => !delRol.includes(id));

  const permitidos = view?.del_rol?.dashboard_widgets || [];
  // Los ids que ya no existen (de antes de #1420) no cuentan como elección.
  const misBloques = (preferences.dashboard_widgets || []).filter((id) => permitidos.includes(id));

  // La vista se vuelve a pedir cuando ya no queda ningún guardado en camino:
  // si no, una respuesta de antes podía llegar después y dejar el menú atrasado.
  const enCamino = useRef(0);
  const alguno = useRef(false);
  async function guarda(cambios) {
    enCamino.current += 1;
    const ok = await update(cambios);
    enCamino.current -= 1;
    alguno.current = alguno.current || ok;
    if (enCamino.current === 0 && alguno.current) {
      alguno.current = false;
      refreshUser?.();
    }
  }

  function alternaMenu(id) {
    if (delRol.includes(id)) return;               // eso no se toca
    const siguientes = mios.includes(id) ? mios.filter((x) => x !== id) : [...mios, id];
    guarda({ hidden_sidebar_items: siguientes });
  }

  function alternaBloque(id) {
    const base = misBloques.length ? misBloques : permitidos;
    guarda({ dashboard_widgets: base.includes(id) ? base.filter((x) => x !== id) : [...base, id] });
  }

  const itemsMenu = (catalogos?.sidebar_items || [])
    .filter((it) => mios.includes(it.id) || (it.rutas || []).some((r) => suyas.has(r)));
  // Sin Dashboard (la tutora), los bloques no le sirven de nada (QA de #1420).
  const itemsBloques = suyas.has('/')
    ? (catalogos?.dashboard_widgets || []).filter((w) => permitidos.includes(w.id))
    : [];
  // Y sin ninguna entrada del catálogo en su menú, no hay nada que esconder.
  const sinMenu = !!catalogos && itemsMenu.length === 0;

  return (
    <>
      {!sinMenu && (
      <div className="space-y-3 border-b border-border px-4 py-4 lg:px-6">
        <div className="flex items-center gap-2">
          <EyeSlash size={16} className="text-muted-foreground" aria-hidden="true" />
          <h3 className="text-sm font-semibold">Lo que no quiero en el menú</h3>
        </div>
        <p className="text-xs text-muted-foreground">
          Marca lo que prefieres no ver. Lo que ya te recorta tu rol sale con candado y no se puede recuperar desde aquí.
        </p>

        {!catalogos ? (
          <p className="text-sm text-muted-foreground italic">Cargando el menú…</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {itemsMenu.map((it) => {
              const porElRol = delRol.includes(it.id);
              const porMi = mios.includes(it.id);
              return (
                <button
                  key={it.id}
                  type="button"
                  disabled={porElRol}
                  // Marcada = escondida: se anuncia, no solo se tacha (QA de #1420).
                  aria-pressed={porElRol || porMi}
                  onClick={() => alternaMenu(it.id)}
                  title={porElRol ? 'Lo esconde tu rol' : undefined}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-9 sm:min-h-0 rounded-md border text-xs font-medium transition-colors ${
                    porElRol
                      ? 'border-border bg-muted/50 text-muted-foreground/60 line-through cursor-not-allowed'
                      : porMi
                        ? 'border-destructive/30 bg-destructive-soft text-destructive-soft-foreground line-through'
                        : 'border-border bg-card text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {porElRol && <Lock size={10} weight="bold" />}
                  {it.label}
                </button>
              );
            })}
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          {mios.length === 0
            ? 'No has escondido nada tú.'
            : `Escondes ${mios.length} además de lo que recorta tu rol.`}
        </p>
      </div>
      )}

      {itemsBloques.length > 0 && (
        <div className="space-y-3 border-b border-border px-4 py-4 lg:px-6">
          <div className="flex items-center gap-2">
            <SquaresFour size={16} className="text-muted-foreground" aria-hidden="true" />
            <h3 className="text-sm font-semibold">Bloques de mi dashboard</h3>
          </div>
          <p className="text-xs text-muted-foreground">
            De los que trae tu rol, quédate con los que uses. Si los apagas todos, vuelven todos.
          </p>
          <div className="flex flex-wrap gap-1.5">
            {itemsBloques.map((w) => {
              const activo = misBloques.length ? misBloques.includes(w.id) : true;
              return (
                <button
                  key={w.id}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => alternaBloque(w.id)}
                  className={`inline-flex items-center px-2.5 py-1 min-h-9 sm:min-h-0 rounded-md border text-xs font-medium transition-colors ${
                    activo
                      ? 'border-foreground/30 bg-muted text-foreground'
                      : 'border-border bg-card text-muted-foreground hover:bg-muted'
                  }`}
                >
                  {w.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
