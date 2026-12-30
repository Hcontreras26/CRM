import { useState, useEffect } from 'react';
import { Plus, Gear } from '@phosphor-icons/react';
import { useAuth } from '@/contexts/AuthContext';
import client from '@/shared/api/client';
import { buttonVariants } from '@/shared/components/ui/button';
import SkeletonTable from '@/shared/components/ui/SkeletonTable';
import ProjectSettingsDialog from '../ProjectSettingsDialog';
import ProjectDialog from './ProjectDialog';
import { lista } from '@/shared/lib/lista';
import { ProjectAvatar } from '@/shared/components/ui/ProjectAvatar';
import usePermission from '@/shared/hooks/usePermission';

export default function ProjectsTab() {
  const { user, refreshUser } = useAuth();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [configProject, setConfigProject] = useState(null);

  // Lo que dice el servidor (#423): sale si salía antes Y tiene el permiso.
  const { can } = usePermission();
  const canCreate = user?.role === 'superadmin' && can('projects.create');

  async function load() {
    setLoading(true);
    try {
      const res = await client.get('/projects');
      if (res.success) setProjects(lista(res.data));
      // Refresca AuthContext.projects para que el sidebar incluya proyectos nuevos
      refreshUser?.();
    } finally { setLoading(false); }
  }

  useEffect(() => { load(); }, []);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold leading-tight">Proyectos</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Campus y empresas del CRM</p>
        </div>
        {canCreate && (
          <button onClick={() => { setEditing(null); setDialogOpen(true); }} className={buttonVariants({ className: 'flex-shrink-0' })}>
            <Plus size={14} weight="bold" /> <span className="hidden sm:inline">Nuevo proyecto</span><span className="sm:hidden">Nuevo</span>
          </button>
        )}
      </div>

      {loading ? (
        <SkeletonTable rows={3} columns={1} />
      ) : (
        <div className="-mx-4 grid grid-cols-1 border-y border-border md:grid-cols-2 lg:-mx-6 [&>*]:border-border/60 [&>*+*]:border-t md:[&>*:nth-child(2)]:border-t-0 md:[&>*:nth-child(odd):not(:last-child)]:border-r">
          {projects.map((p) => (
            <div key={p.id} className="flex min-w-0 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40 lg:px-6">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <ProjectAvatar project={p} size="md" soloIniciales />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="text-sm font-medium truncate">{p.nombre}</p>
                    {/* Tipo y estado en texto, sin dos píldoras de color por tarjeta:
                        solo «inactivo» se tiñe, que es lo que pide mirarlo. */}
                    <span className="text-secundario text-muted-foreground">
                      {p.type} · <span className={p.active ? '' : 'font-medium text-destructive'}>{p.active ? 'Activo' : 'Inactivo'}</span>
                    </span>
                  </div>
                  <p className="truncate text-xs text-tenue">
                    /{p.slug} · {p.producto_label_plural || 'Productos'} &middot; Alerta {p.dias_alerta_inactividad}d
                  </p>
                </div>
              </div>
              {canCreate && (
                <div className="flex-none">
                  {/* Con el nombre del campus (#1424): todos se llamaban «Configurar». */}
                  <button onClick={() => setConfigProject(p)} aria-label={`Configurar ${p.nombre}`} className={buttonVariants({ variant: 'outline', size: 'sm' })}>
                    <Gear size={13} weight="bold" /> Configurar
                  </button>
                </div>
              )}
            </div>
          ))}
          {projects.length === 0 && (
            <p className="text-sm text-muted-foreground col-span-2 text-center py-8">No hay proyectos</p>
          )}
        </div>
      )}

      <ProjectDialog
        open={dialogOpen}
        onClose={() => { setDialogOpen(false); setEditing(null); }}
        existing={editing}
        onSaved={load}
      />

      {configProject && (
        <ProjectSettingsDialog
          project={configProject}
          onClose={() => setConfigProject(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}
