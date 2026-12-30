import { useState, useRef, lazy, Suspense } from 'react';
import { useProjectContext } from '@/contexts/ProjectContext';
import PageHeader from '@/shared/components/ui/PageHeader';
import EmptyState from '@/shared/components/ui/EmptyState';
import Select from '@/shared/components/ui/Select';
import Field from '@/shared/components/ui/Field';
import { inputClass } from '@/shared/lib/ui';
import { Plus, PencilSimple, Trash, CaretUp, CaretDown, ListChecks } from '@phosphor-icons/react';
import { toast } from '@/shared/hooks/useToast';
import NoSeHaPodidoLeer from '@/shared/components/ui/NoSeHaPodidoLeer';
import usePermission from '@/shared/hooks/usePermission';
import useFieldDefinitions from '../hooks/useFieldDefinitions';
import * as api from '../api/fields.api';
import type { FieldDefinition, FieldEntity, FieldType, FieldOptions } from '../api/fields.api';
import CustomFieldRenderer from '../components/CustomFieldRenderer';
import { Button } from '@/shared/components/ui/button';
import { Badge } from '@/shared/components/ui/badge';
import { Pantalla, Seccion } from '@/shared/components/ui/Seccion';
import Pestanas, { type Pestana } from '@/shared/components/ui/Pestanas';
import Dialogo from '@/shared/components/ui/Dialogo';

const ConfirmDialog = lazy(() => import('@/shared/components/ui/ConfirmDialog'));

const TABS: Pestana<FieldEntity>[] = [
  { clave: 'lead',    texto: 'Prospectos' },
  { clave: 'client',  texto: 'Clientes' },
  { clave: 'product', texto: 'Productos' },
];

const TYPES: ReadonlyArray<{ v: FieldType; label: string }> = [
  { v: 'text',     label: 'Texto' },
  { v: 'number',   label: 'Número' },
  { v: 'date',     label: 'Fecha' },
  { v: 'select',   label: 'Lista (opciones)' },
  { v: 'boolean',  label: 'Sí/No' },
  { v: 'textarea', label: 'Texto largo' },
];

/** Las flechas de ordenar: pequeñas, una encima de otra. */
const FLECHA = 'grid h-5 w-6 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30 max-sm:h-7 max-sm:w-8';

interface EditingField {
  id?: number;
  project_id?: number;
  entity: FieldEntity;
  field_key: string;
  label: string;
  type: FieldType;
  options: FieldOptions | null;
  required: boolean;
  orden: number;
}

function toSnake(label: string): string {
  return (label || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
}

export default function FieldDefinitionsPage() {
  const { activeProject } = useProjectContext();
  // #1424: crear, ordenar y quitar es «Configurar campos» (field_defs.edit, admin
  // y soporte). Sin él salían los botones y la gestora acababa en un 403.
  const { can } = usePermission();
  const puedeEditar = can('field_defs.edit');
  const [entity, setEntity] = useState<FieldEntity>('lead');
  const [editing, setEditing] = useState<EditingField | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<FieldDefinition | null>(null);
  // #1424: un doble clic en «Crear» mandaba dos altas. El ref para el segundo
  // clic (llega antes de que se pinte el botón desactivado); el estado, para verlo.
  const [guardando, setGuardando] = useState(false);
  const guardandoAhora = useRef(false);

  const { fields, loading, error, refetch } = useFieldDefinitions(activeProject?.id, entity);

  function startCreate(): void {
    setEditing({
      project_id: activeProject?.id,
      entity,
      field_key: '',
      label: '',
      type: 'text',
      options: null,
      required: false,
      orden: fields.length,
    });
  }

  function startEdit(f: FieldDefinition): void {
    setEditing({ ...f, options: f.options || null });
  }

  async function save(): Promise<void> {
    if (!editing || guardandoAhora.current) return;
    if (!editing.label.trim()) {
      toast({ title: 'Falta la etiqueta', description: 'Escríbela en «Etiqueta visible»: es lo que se ve en el formulario.', variant: 'destructive' }); return;
    }
    const fieldKey = editing.field_key || toSnake(editing.label);
    if (!/^[a-z][a-z0-9_]*$/.test(fieldKey)) {
      toast({ title: 'Clave no válida', description: 'En «Clave interna»: empieza por una letra minúscula y usa solo a-z, 0-9 y _.', variant: 'destructive' });
      return;
    }
    guardandoAhora.current = true;
    setGuardando(true);
    try {
      if (editing.id) {
        await api.updateField(editing.id, {
          label: editing.label,
          type: editing.type,
          options: editing.options,
          required: editing.required,
          orden: editing.orden,
        });
        toast({ title: 'Campo actualizado' });
      } else if (activeProject?.id) {
        await api.createField({
          project_id: activeProject.id,
          entity,
          field_key: fieldKey,
          label: editing.label,
          type: editing.type,
          options: editing.options,
          required: editing.required,
          orden: editing.orden,
        });
        toast({ title: 'Campo creado' });
      }
      setEditing(null);
      refetch();
    } catch (err: any) {
      toast({ title: 'No se pudo guardar el campo', description: err?.data?.error || err.message, variant: 'destructive' });
    } finally {
      guardandoAhora.current = false;
      setGuardando(false);
    }
  }

  async function confirmDelete(): Promise<void> {
    if (!deleteTarget) return;
    try {
      await api.deleteField(deleteTarget.id);
      toast({ title: 'Campo eliminado' });
      refetch();
    } catch (err: any) {
      toast({ title: 'No se pudo eliminar el campo', description: err?.data?.error || err.message, variant: 'destructive' });
    } finally {
      setDeleteTarget(null);
    }
  }

  async function move(field: FieldDefinition, direction: 'up' | 'down'): Promise<void> {
    if (!activeProject?.id) return;
    const idx = fields.findIndex((f) => f.id === field.id);
    const swapWith = direction === 'up' ? idx - 1 : idx + 1;
    if (swapWith < 0 || swapWith >= fields.length) return;
    const newOrder = fields.map((f, i) => ({
      id: f.id,
      orden: i === idx ? fields[swapWith].orden : i === swapWith ? fields[idx].orden : f.orden,
    }));
    try {
      await api.reorderFields(activeProject.id, newOrder);
      refetch();
    } catch (err: any) {
      toast({ title: 'No se pudo cambiar el orden', description: err?.data?.error || err.message, variant: 'destructive' });
    }
  }

  const tabMeta = TABS.find((t) => t.clave === entity);

  return (
    <Pantalla>
      <PageHeader
        title="Campos personalizados"
        backTo="/configuracion"
        backLabel="Configuración"
        subtitle={`Configura campos extra para ${tabMeta?.texto.toLowerCase() || ''} de ${activeProject?.nombre || 'este proyecto'}`}
        actions={puedeEditar && (
          <Button onClick={startCreate} disabled={!activeProject?.id} aria-label="Nuevo campo">
            <Plus size={16} aria-hidden="true" /> <span className="hidden sm:inline">Nuevo campo</span>
          </Button>
        )}
      />

      <Pestanas<FieldEntity>
        pestanas={TABS}
        activa={entity}
        onCambiar={(k) => { setEntity(k); setEditing(null); }}
        etiqueta="Entidad"
        className="px-4 lg:px-6"
      />

      {!puedeEditar && (
        <p className="border-b border-border px-4 py-2.5 text-sm text-muted-foreground lg:px-6">
          Los crea y los cambia quien administra el CRM. Aquí ves cuáles hay y cómo salen en los formularios.
        </p>
      )}

      {loading ? (
        <p className="px-4 py-4 text-sm text-muted-foreground lg:px-6">Cargando campos…</p>
      ) : error ? (
        <NoSeHaPodidoLeer que="los campos" onReintentar={refetch} />
      ) : fields.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title={`Sin campos personalizados para ${tabMeta?.texto.toLowerCase()}`}
          description={puedeEditar ? 'Crea campos extra para capturar datos específicos del proyecto.' : 'Todavía no hay ninguno en este campus.'}
          action={puedeEditar && (
            <Button variant="outline" onClick={startCreate}>
              <Plus size={16} aria-hidden="true" /> Crear primer campo
            </Button>
          )}
        />
      ) : (
        <ul className="divide-y divide-border border-b border-border bg-card">
          {fields.map((f, i) => (
            <li key={f.id} className="flex items-center gap-3 px-4 py-2 transition-colors hover:bg-muted/40 lg:px-6">
              {puedeEditar && (
                <div className="flex flex-none flex-col">
                  <button type="button" onClick={() => move(f, 'up')} disabled={i === 0} aria-label="Subir" title="Subir" className={FLECHA}>
                    <CaretUp size={14} aria-hidden="true" />
                  </button>
                  <button type="button" onClick={() => move(f, 'down')} disabled={i === fields.length - 1} aria-label="Bajar" title="Bajar" className={FLECHA}>
                    <CaretDown size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="min-w-0 text-sm font-medium [overflow-wrap:anywhere]">{f.label}</span>
                  <Badge variant="secondary">{TYPES.find((t) => t.v === f.type)?.label || f.type}</Badge>
                  {f.required && <Badge variant="aviso">Requerido</Badge>}
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  <code title="Clave interna">{f.field_key}</code>
                  {f.type === 'select' && (f.options?.choices?.length ?? 0) > 0 && (
                    <> · {f.options?.choices?.length} opciones</>
                  )}
                </p>
              </div>
              {puedeEditar && (
                <div className="flex flex-none items-center gap-1">
                  <Button variant="ghost" size="icon" onClick={() => startEdit(f)} aria-label="Editar campo" title="Editar campo">
                    <PencilSimple size={16} aria-hidden="true" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setDeleteTarget(f)} aria-label="Eliminar campo" title="Eliminar campo" className="hover:bg-destructive-soft hover:text-destructive-soft-foreground">
                    <Trash size={16} aria-hidden="true" />
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {/* Cómo quedan los campos en un formulario */}
      {fields.length > 0 && (
        <Seccion
          titulo="Vista previa"
          detalle={`Así se verán al editar un ${tabMeta?.texto.toLowerCase().replace(/s$/, '') || 'registro'}.`}
        >
          <div className="grid max-w-3xl grid-cols-1 gap-4 pt-1 sm:grid-cols-2">
            {fields.map((f) => (
              <CustomFieldRenderer key={f.id} field={f} value="" onChange={() => {}} />
            ))}
          </div>
        </Seccion>
      )}

      {editing && (
        <FieldEditorDialog
          field={editing}
          onChange={setEditing}
          onSave={save}
          onClose={() => setEditing(null)}
          isEdit={!!editing.id}
          guardando={guardando}
        />
      )}

      <Suspense fallback={null}>
        <ConfirmDialog
          open={!!deleteTarget}
          title="Eliminar campo"
          message={`¿Eliminar el campo "${deleteTarget?.label}"? Los valores existentes en los registros NO se borrarán, pero el campo dejará de aparecer en formularios.`}
          confirmLabel="Eliminar"
          tone="destructive"
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </Suspense>
    </Pantalla>
  );
}

interface FieldEditorDialogProps {
  field: EditingField;
  onChange: (next: EditingField) => void;
  onSave: () => void | Promise<void>;
  onClose: () => void;
  isEdit: boolean;
  guardando?: boolean;
}

function FieldEditorDialog({ field, onChange, onSave, onClose, isEdit, guardando = false }: FieldEditorDialogProps) {
  function patch(diff: Partial<EditingField>): void {
    onChange({ ...field, ...diff });
  }

  // El texto se guarda tal cual se escribe: rehacerlo desde las opciones limpias se comía
  // el salto de línea y no dejaba empezar la segunda.
  const [textoOpciones, setTextoOpciones] = useState((field.options?.choices || []).join('\n'));
  const aOpciones = (texto: string): FieldOptions | null => {
    const choices = texto.split('\n').map((s) => s.trim()).filter(Boolean);
    return choices.length ? { choices } : null;
  };
  function setOptionsFromText(text: string): void {
    setTextoOpciones(text);
    patch({ options: aOpciones(text) });
  }

  // Con la pieza común: foco dentro, Escape cierra y el fondo tapa toda la página (#1424).
  return (
    <Dialogo
      open
      onClose={onClose}
      titulo={isEdit ? 'Editar campo' : 'Nuevo campo'}
      bloqueado={guardando}
      accion={{ texto: guardando ? 'Guardando…' : isEdit ? 'Guardar' : 'Crear', onClick: () => { onSave(); }, disabled: guardando }}
    >
      <Field label="Etiqueta visible" required htmlFor="campo-etiqueta">
        <input autoComplete="off"
          id="campo-etiqueta"
          // data-autofocus y no autoFocus: con autoFocus el foco entraba antes de que
          // useModalAccesible apuntara de dónde venía, y al cerrar no volvía (#1424).
          data-autofocus
          value={field.label}
          onChange={(e) => patch({ label: e.target.value })}
          placeholder="Ej: Edad del prospecto"
          className={inputClass}
        />
      </Field>

      {!isEdit && (
        <Field
          label="Clave interna (snake_case)"
          htmlFor="campo-clave"
          hint="Si lo dejas vacío se genera de la etiqueta. NO se puede cambiar después."
        >
          <input autoComplete="off"
            id="campo-clave"
            value={field.field_key}
            onChange={(e) => patch({ field_key: e.target.value })}
            onBlur={() => { if (!field.field_key && field.label) patch({ field_key: toSnake(field.label) }); }}
            placeholder={field.label ? toSnake(field.label) : 'edad_prospecto'}
            className={`${inputClass} font-mono`}
          />
        </Field>
      )}

      <Field label="Tipo" htmlFor="campo-tipo">
        <Select<FieldType>
          id="campo-tipo"
          value={field.type}
          onChange={(v) => patch({ type: v, options: v === 'select' ? (aOpciones(textoOpciones) || { choices: [] }) : null })}
          options={TYPES.map((t) => ({ value: t.v, label: t.label }))}
          ariaLabel="Tipo de campo"
        />
      </Field>

      {field.type === 'select' && (
        <Field label="Opciones (una por línea)" htmlFor="campo-opciones">
          <textarea autoComplete="off"
            id="campo-opciones"
            value={textoOpciones}
            onChange={(e) => setOptionsFromText(e.target.value)}
            rows={4}
            placeholder="Opción 1&#10;Opción 2"
            className={`${inputClass} h-auto py-2 font-mono`}
          />
        </Field>
      )}

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={field.required}
          onChange={(e) => patch({ required: e.target.checked })}
        />
        Campo requerido
      </label>
    </Dialogo>
  );
}
