import { appPublicUrl } from '@/shared/lib/direccionesPublicas';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, WarningCircle, Lock } from '@phosphor-icons/react';
import { useAuth } from '@/contexts/AuthContext';
import { useProjectContext } from '@/contexts/ProjectContext';
import SkeletonTable from '@/shared/components/ui/SkeletonTable';
import ConfirmDialog from '@/shared/components/ui/ConfirmDialog';
import Card from '@/shared/components/ui/Card';
import { toast } from '@/shared/hooks/useToast';
import {
  avisoCambioCorreo, createUser, deactivateUser, desbloquearBrevo, listBrevoBloqueos, listEmpresas, reactivateUser,
  setUserPassword, updateUser, type BrevoBloqueo, type CrmUser, type Empresa,
} from '../api/users.api';
import { porPersona } from '../lib/brevoBloqueo';
import VerComoFunciona from '@/shared/components/ui/VerComoFunciona';
import useUsers from '../hooks/useUsers';
import useAvailabilityMap from '../hooks/useAvailabilityMap';
import UsersToolbar from './UsersToolbar';
import UsersTable from './UsersTable';
import TablePagination from './TablePagination';
import UserFormDialog, { type UserFormValues } from './UserFormDialog';
import { mensajeNoLoTienes } from '../lib/rolesAsignables';
import InviteLinkBanner from './InviteLinkBanner';
import AvailabilityDialog from './AvailabilityDialog';
import usePermission from '@/shared/hooks/usePermission';
import { esCuentaDeTutor } from '../cuentaDeTutor';
import { buttonVariants } from '@/shared/components/ui/button';

export default function UsersPanel() {
  const { projects, user: me } = useAuth();
  const { activeProject } = useProjectContext();
  // Lo que dice el servidor (#423): sale si salía antes Y tiene el permiso.
  const { can } = usePermission();
  const esSuperadmin = me?.role === 'superadmin';

  // Mientras nadie toque el filtro vale el proyecto activo; en cuanto se elige
  // algo, manda la elección. Se deriva en vez de guardarse para no necesitar un
  // efecto que lo sincronice cuando el proyecto activo llega más tarde.
  const [elegido, setElegido] = useState<string | null>(null);
  const projectFilter = elegido
    // En «todos los proyectos» activeProject.id vale -1: no es un proyecto.
    ?? (activeProject?.id && activeProject.id > 0 ? String(activeProject.id) : 'all');
  const projectId = useMemo(
    () => (projectFilter === 'all' ? undefined : Number(projectFilter) || undefined),
    [projectFilter],
  );

  const lista = useUsers(projectId);
  const disponibilidad = useAvailabilityMap();

  // Llegando desde el buscador (Ctrl K, #591) con `?buscar=`: esa persona en el
  // buscador de la lista, y en todos los proyectos, que la cabecera puede estar
  // en un campus que no es el suyo. Sin el parámetro, nada cambia.
  const [params] = useSearchParams();
  const { setFilter } = lista;
  useEffect(() => {
    const buscar = params.get('buscar');
    if (!buscar) return;
    setElegido('all');
    setFilter('search', buscar);
  }, [params, setFilter]);

  const [openMenuId, setOpenMenuId] = useState<number | null>(null);
  const [dialogo, setDialogo] = useState<{ modo: 'crear' } | { modo: 'editar'; user: CrmUser } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [porDesactivar, setPorDesactivar] = useState<CrmUser | null>(null);
  const [desactivando, setDesactivando] = useState(false);
  const [invitacion, setInvitacion] = useState<{ email: string; url: string } | null>(null);
  const [porAusencias, setPorAusencias] = useState<CrmUser | null>(null);

  // Las empresas, para dar una entera a un admin (#220). Solo el super admin:
  // al resto el servidor no se lo deja guardar, así que ni se piden.
  const [empresas, setEmpresas] = useState<Empresa[] | undefined>(undefined);
  useEffect(() => {
    if (!esSuperadmin) return;
    listEmpresas().then(setEmpresas).catch(() => setEmpresas(undefined));
  }, [esSuperadmin]);
  // Correos que Brevo no entrega (migración 290). Si falla o está apagado, sin marcas:
  // la lista sigue funcionando igual.
  const [bloqueosBrevo, setBloqueosBrevo] = useState<Map<number, BrevoBloqueo>>(new Map());
  // Si la revisión de Brevo está encendida en este servidor («Ver cómo funciona», CRM#856).
  // null mientras no se sabe; si no contesta, apagada.
  const [brevoActivo, setBrevoActivo] = useState<boolean | null>(null);
  const cargarBloqueosBrevo = useCallback(() => {
    listBrevoBloqueos()
      .then((r) => { setBloqueosBrevo(porPersona(r.bloqueos)); setBrevoActivo(r.activo); })
      .catch(() => { setBloqueosBrevo(new Map()); setBrevoActivo(false); });
  }, []);
  useEffect(() => { cargarBloqueosBrevo(); }, [cargarBloqueosBrevo]);

  async function desbloquearEnBrevo(user: CrmUser) {
    try {
      await desbloquearBrevo(user.id);
      toast({
        title: 'Desbloqueado en Brevo',
        description: `Los correos del CRM vuelven a salir hacia ${user.email}. Si el buzón no existe, Brevo lo volverá a bloquear.`,
      });
      cargarBloqueosBrevo();
    } catch (err: any) {
      toast({ title: 'No se pudo desbloquear', description: err?.message, variant: 'destructive' });
    }
  }

  // Sin la migración 203 el listado trae `empresa_ids: null` en todos.
  const faltaMigracionEmpresas = lista.visibles.length > 0 && lista.visibles.every((u) => u.empresa_ids === null);

  async function guardar(values: UserFormValues) {
    setGuardando(true);
    try {
      if (dialogo?.modo === 'crear') {
        const { setPasswordToken } = await createUser({
          nombre: values.nombre,
          email: values.email,
          role: values.role,
          roles_extra: values.roles_extra,
          projects: values.projects,
          ...(values.empresaIds?.length ? { empresaIds: values.empresaIds } : {}),
          // #694: sus excepciones, en la misma operación que el alta.
          ...(values.excepciones && Object.keys(values.excepciones).length ? { excepciones: values.excepciones } : {}),
        });
        if (setPasswordToken) {
          setInvitacion({
            email: values.email,
            url: appPublicUrl(`/set-password?token=${setPasswordToken}`),
          });
          toast({ title: 'Usuario creado', description: 'Comparte el link de invitación que aparece arriba.' });
        } else {
          toast({ title: 'Usuario creado', description: `Email de bienvenida enviado a ${values.email}` });
        }
      } else if (dialogo?.modo === 'editar') {
        const sinProyectos = values.projects.length === 0 && !values.empresaIds?.length;
        // El correo solo si ha cambiado, y solo lo cambia el super admin (#248):
        // a cualquier otro el servidor le contesta 403.
        const correoNuevo = values.email.trim().toLowerCase();
        const cambiaCorreo = esSuperadmin && correoNuevo !== dialogo.user.email.toLowerCase();
        await updateUser(dialogo.user.id, {
          nombre: values.nombre,
          // Al momento y sin código (Diego, 06/11, #688).
          ...(cambiaCorreo ? { email: correoNuevo, reenviarEnlace: values.reenviarEnlace } : {}),
          role: values.role,
          // Se manda SIEMPRE, aunque venga vacia: una lista vacia significa
          // «quitale los de mas», y omitirla dejaria imposible volver atras.
          roles_extra: values.roles_extra,
          // Desmarcarlos todos tiene que quitarlos de verdad, y para eso hay que
          // mandar el formato viejo: `projects: []` el backend lo ignora.
          ...(sinProyectos ? { projectIds: [] } : { projects: values.projects }),
          whatsapp_phone: values.whatsapp_phone,
          // Facturación, fechas y WhatsApp ya no van aquí: son permisos y se
          // dan en «Ver permisos» de la ficha (#423).
          // Las empresas enteras (#220): solo viajan si las ha podido tocar.
          ...(values.empresaIds !== undefined ? { empresaIds: values.empresaIds } : {}),
        });
        toast(sinProyectos
          ? {
            title: 'Usuario actualizado, sin proyectos',
            description: `${values.nombre} ya no tiene ningún proyecto asignado: al entrar no verá nada.`,
          }
          : cambiaCorreo
            ? { title: 'Usuario actualizado', description: `${values.nombre} entra ahora con ${correoNuevo}. Una sesión que ya tuviera abierta puede seguir hasta 8 horas.` }
            : { title: 'Usuario actualizado', description: values.nombre });
      }
      setDialogo(null);
      lista.recargar();
    } catch (err: any) {
      // Un rol que quien guarda no puede dar (Tony, 03/11): qué rol quitar, no solo el «no».
      const sinPermiso = mensajeNoLoTienes(err, values);
      toast(sinPermiso
        ? { title: 'Ese rol no lo puedes dar', description: sinPermiso, variant: 'destructive' }
        : { title: 'Error', description: err?.message, variant: 'destructive' });
    } finally {
      setGuardando(false);
    }
  }

  async function reiniciarPassword(password: string, repetida: string) {
    if (dialogo?.modo !== 'editar') return;
    try {
      await setUserPassword(dialogo.user.id, password, repetida);
      toast({
        title: 'Contraseña actualizada',
        description: `${dialogo.user.nombre} deberá entrar con la nueva. Una sesión que ya tuviera abierta puede seguir hasta 8 horas.`,
      });
    } catch (err: any) {
      toast({ title: 'Error', description: err?.message, variant: 'destructive' });
    }
  }

  async function alternarActivo(user: CrmUser) {
    setOpenMenuId(null);
    if (user.active) {
      // Desactivar reparte sus prospectos entre el resto. No es reversible con
      // un clic, asi que se pregunta antes.
      setPorDesactivar(user);
      return;
    }
    try {
      await reactivateUser(user.id);
      toast({ title: 'Usuario reactivado', description: user.nombre });
      lista.recargar();
    } catch (err: any) {
      toast({ title: 'Error', description: err?.message, variant: 'destructive' });
    }
  }

  async function confirmarDesactivar() {
    if (!porDesactivar) return;
    setDesactivando(true);
    try {
      const r = await deactivateUser(porDesactivar.id);
      const reasignados = r.leads_reasignados || 0;
      toast({
        title: 'Usuario desactivado',
        description: reasignados > 0
          ? `${porDesactivar.nombre}. ${reasignados} prospecto${reasignados !== 1 ? 's' : ''} repartido${reasignados !== 1 ? 's' : ''} entre el resto.`
          : porDesactivar.nombre,
      });
      setPorDesactivar(null);
      lista.recargar();
    } catch (err: any) {
      toast({ title: 'Error', description: err?.message, variant: 'destructive' });
    } finally {
      setDesactivando(false);
    }
  }

  if (lista.loading) {
    return (
      <div className="space-y-5">
        <div>
          <div className="w-40 h-5 bg-muted rounded animate-pulse mb-2" />
          <div className="w-60 h-4 bg-muted rounded animate-pulse" />
        </div>
        <SkeletonTable rows={5} columns={6} />
      </div>
    );
  }

  // Sin permiso no es un fallo: reintentar no lo arregla, y pintarlo en rojo con
  // un botón de «reintentar» manda a la gente a pulsarlo hasta cansarse. La ruta
  // /configuracion no filtra por rol —solo se esconde del menú—, así que aquí llega
  // cualquiera que escriba la dirección a mano.
  if (lista.error?.status === 403) {
    return (
      <Card padding="none" className="bg-muted/40 p-8 text-center">
        <Lock size={36} className="text-muted-foreground mx-auto mb-3" weight="regular" />
        <p className="text-sm font-semibold mb-1">Esta pantalla es para administradores</p>
        <p className="text-secundario text-muted-foreground max-w-sm mx-auto">
          Tu cuenta ({me?.role}) no puede ver ni gestionar usuarios. Si necesitas acceso, pídeselo a un superadministrador.
        </p>
      </Card>
    );
  }

  if (lista.error) {
    // Sobre tokens: seis clases de rojo escritas a mano —incluidas las variantes
    // `dark:`— se quedan en dos que ya saben qué rojo toca en cada tema.
    return (
      <Card padding="none" className="bg-destructive-soft border-destructive/30 p-8 text-center">
        <WarningCircle size={36} className="text-destructive-soft-foreground mx-auto mb-3" weight="regular" />
        <p className="text-sm font-semibold mb-1 text-destructive-soft-foreground">
          No se pudieron cargar los usuarios
        </p>
        <p className="text-secundario text-destructive-soft-foreground/80 mb-4">{lista.error.mensaje}</p>
        <button
          onClick={lista.recargar}
          className="inline-flex items-center gap-1.5 h-8 px-3 rounded-md border border-destructive/30 text-secundario font-semibold text-destructive-soft-foreground hover:bg-destructive/10 transition-colors focus:outline-none focus:ring-2 focus:ring-destructive/40"
        >
          Reintentar
        </button>
      </Card>
    );
  }

  return (
    <div className="space-y-3.5">
      {/* La misma cabecera que los demás bloques de Configuración. */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-base font-semibold leading-tight">Gestión de usuarios</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Quién entra al CRM, con qué rol y en qué proyectos</p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          {/* Probar los correos bloqueados en Brevo (CRM#856): solo al pulsarlo. */}
          {brevoActivo !== null && <VerComoFunciona id="brevo-bloqueados" apagada={!brevoActivo} />}
          <button
            onClick={() => setDialogo({ modo: 'crear' })}
            aria-label="Crear usuario"
            className={buttonVariants({ className: 'flex-shrink-0' })}
          >
            <Plus size={14} weight="bold" /> <span className="hidden sm:inline">Crear usuario</span>
          </button>
        </div>
      </div>

      {invitacion && (
        <InviteLinkBanner email={invitacion.email} url={invitacion.url} onClose={() => setInvitacion(null)} />
      )}

      {lista.truncado && (
        <div className="rounded-md border border-warning/30 bg-warning-soft p-3 text-xs flex items-start gap-2">
          <WarningCircle size={15} weight="duotone" className="text-warning flex-shrink-0 mt-px" />
          <p className="text-warning-soft-foreground">
            Se muestran <strong>{lista.cargados}</strong> de <strong>{lista.total}</strong> usuarios.
            El buscador solo mira los cargados — buscar sobre el total necesita que el endpoint acepte búsqueda.
          </p>
        </div>
      )}

      <UsersToolbar
        filters={lista.filters}
        onFilterChange={lista.setFilter}
        onClear={lista.limpiarFiltros}
        hayFiltroActivo={lista.hayFiltroActivo}
        projectFilter={projectFilter}
        onProjectFilterChange={setElegido}
        projects={projects || []}
        totalFiltrados={lista.totalFiltrados}
        cargados={lista.cargados}
      />

      <div className="-mx-4 border-y border-border lg:-mx-6">
        <UsersTable
          users={lista.visibles}
          projects={projects || []}
          disponibilidad={disponibilidad.porUsuario}
          bloqueosBrevo={bloqueosBrevo}
          openMenuId={openMenuId}
          onOpenMenu={setOpenMenuId}
          onEdit={(u) => { setOpenMenuId(null); setDialogo({ modo: 'editar', user: u }); }}
          onToggleActive={alternarActivo}
          onAvailability={(u) => { setOpenMenuId(null); setPorAusencias(u); }}
          hayFiltroActivo={lista.hayFiltroActivo}
          onClearFilters={lista.limpiarFiltros}
        />
        <TablePagination
          page={lista.page}
          totalPaginas={lista.totalPaginas}
          totalElementos={lista.totalFiltrados}
          porPagina={lista.porPagina}
          onPageChange={lista.setPage}
        />
      </div>

      {dialogo && (
        <UserFormDialog
          // Sin key, pasar de editar a una persona a editar a otra reutilizaria la
          // instancia y el formulario se quedaria con los datos del anterior.
          key={dialogo.modo === 'editar' ? dialogo.user.id : 'nuevo'}
          user={dialogo.modo === 'editar' ? dialogo.user : null}
          projects={projects || []}
          // El superadmin, a cualquiera; el admin, a los tutores de sus campus (#246, 09/12).
          canResetPassword={can('users.contrasena') && (esSuperadmin || (dialogo.modo === 'editar' && esCuentaDeTutor(dialogo.user)))}
          canChangeEmail={esSuperadmin && can('users.empresas')}
          onCheckEmail={() => (dialogo.modo === 'editar' ? avisoCambioCorreo(dialogo.user.id) : Promise.resolve(null))}
          loading={guardando}
          onClose={() => setDialogo(null)}
          onSubmit={guardar}
          onResetPassword={reiniciarPassword}
          empresas={esSuperadmin && can('users.empresas') ? empresas : undefined}
          faltaMigracionEmpresas={faltaMigracionEmpresas}
          bloqueoBrevo={dialogo.modo === 'editar' ? bloqueosBrevo.get(dialogo.user.id) ?? null : null}
          onDesbloquearBrevo={dialogo.modo === 'editar' && can('users.brevo_desbloquear')
            ? () => desbloquearEnBrevo(dialogo.user)
            : undefined}
          verCambiosDeCorreo={dialogo.modo === 'editar' && can('users.cambios_correo')}
          verCuentaMoodle={dialogo.modo === 'editar' && can('users.edit')}
          verCursosMoodle={dialogo.modo === 'editar' && can('tutores.cursos_moodle')}
        />
      )}

      {porAusencias && (
        <AvailabilityDialog
          key={porAusencias.id}
          user={porAusencias}
          estadoInicial={disponibilidad.porUsuario.get(porAusencias.id)}
          onClose={() => setPorAusencias(null)}
          onChange={disponibilidad.recargar}
        />
      )}

      <ConfirmDialog
        open={!!porDesactivar}
        tone="destructive"
        title={`¿Desactivar a ${porDesactivar?.nombre || ''}?`}
        message={
          <>
            No podrá entrar y se le cerrará la sesión al momento.
            Sus prospectos se reparten automáticamente entre el resto del equipo del proyecto.
            <br />
            Se puede reactivar después, pero los prospectos ya no vuelven solos.
          </>
        }
        confirmLabel="Desactivar"
        loading={desactivando}
        onConfirm={confirmarDesactivar}
        onCancel={() => setPorDesactivar(null)}
      />
    </div>
  );
}
