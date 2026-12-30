import { useState, useEffect, useId } from 'react';
import Dialogo from './Dialogo';
import Select from './Select';

/**
 * Dialog de input reutilizable. Reemplazo accesible/estilable de window.prompt().
 *
 * props:
 *  - open: boolean
 *  - title: string
 *  - message: string | ReactNode (descripción)
 *  - placeholder: string
 *  - defaultValue: string
 *  - confirmLabel: string (default 'Aceptar')
 *  - cancelLabel: string (default 'Cancelar')
 *  - multiline: boolean — usa textarea en lugar de input
 *  - options: string[] — si se pasa, renderiza un <select> en lugar de input libre
 *  - required: boolean — bloquea confirmar con valor vacío
 *  - minLength / maxLength: number — límites del texto (recortado); con maxLength sale
 *    un contador y el campo no deja escribir más
 *  - label: string — la etiqueta del campo (por defecto, el título, para lectores de pantalla)
 *  - error: string — un error del servidor: se enseña dentro y el texto escrito se queda
 *  - onConfirm: (value: string) => void
 *  - onCancel: () => void
 *  - loading: boolean
 *
 * Accesible: el foco entra al campo al abrir y vuelve al botón al cerrar, Tab no sale
 * del diálogo y Escape cancela (salvo con `loading`). La forma (fondo, pie, hoja en el
 * móvil) la pone `Dialogo`.
 */
export default function PromptDialog({
  open,
  title,
  message,
  placeholder = '',
  defaultValue = '',
  confirmLabel = 'Aceptar',
  cancelLabel = 'Cancelar',
  multiline = false,
  options = null,
  required = true,
  minLength = 0,
  maxLength = undefined,
  label = undefined,
  error = null,
  onConfirm,
  onCancel,
  loading = false,
}) {
  const [value, setValue] = useState(defaultValue);
  const campoId = useId();
  const ayudaId = useId();

  useEffect(() => {
    if (open) setValue(defaultValue || '');
  }, [open, defaultValue]);

  if (!open) return null;

  const trimmed = value.trim();
  const corto = minLength > 0 && trimmed.length > 0 && trimmed.length < minLength;
  const largo = maxLength != null && trimmed.length > maxLength;
  const canConfirm = !loading && (!required || trimmed.length > 0) && !corto && !largo
    && (!required || trimmed.length >= Math.max(1, minLength));
  const aviso = corto ? `Escribe al menos ${minLength} caracteres.` : largo ? `No puede pasar de ${maxLength} caracteres.` : null;

  function handleSubmit(e) {
    e.preventDefault();
    if (!canConfirm) return;
    onConfirm(trimmed);
  }

  const comunes = {
    id: campoId,
    value,
    onChange: (e) => setValue(e.target.value),
    placeholder,
    maxLength,
    'data-autofocus': true,
    'aria-invalid': !!(aviso || error) || undefined,
    'aria-describedby': ayudaId,
  };

  return (
    <Dialogo
      open={open}
      onClose={onCancel}
      bloqueado={loading}
      as="form"
      onSubmit={handleSubmit}
      titulo={title}
      ayuda={message}
      cancelar={cancelLabel}
      accion={{ texto: loading ? 'Procesando…' : confirmLabel, type: 'submit', disabled: !canConfirm }}
    >
      <div>
        <label htmlFor={campoId} className={label ? 'mb-1 block text-xs font-medium text-muted-foreground' : 'sr-only'}>{label || title}</label>
        {options ? (
          <Select
            value={value}
            onChange={setValue}
            options={[
              { value: '', label: '— Selecciona —' },
              ...options.map(opt => (
                typeof opt === 'object' ? { value: opt.value, label: opt.label } : { value: opt, label: opt }
              )),
            ]}
            ariaLabel={label || title}
          />
        ) : multiline ? (
          <textarea
            {...comunes}
            rows={3}
            className="w-full px-3 py-2 rounded-md border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        ) : (
          <input
            {...comunes}
            type="text"
            className="w-full h-10 px-3 rounded-md border border-border bg-muted/30 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        )}
        <div id={ayudaId} className="mt-1 flex items-start justify-between gap-2 text-xs">
          <span className={aviso ? 'text-destructive' : 'text-muted-foreground'}>
            {aviso || (minLength > 0 && !trimmed ? `Mínimo ${minLength} caracteres.` : '')}
          </span>
          {maxLength != null && (
            <span className="flex-none tabular-nums text-muted-foreground" aria-live="polite">{value.length}/{maxLength}</span>
          )}
        </div>
        {error && (
          <div role="alert" className="mt-2 rounded-md border border-destructive/30 bg-destructive-soft px-3 py-2 text-sm text-destructive-soft-foreground">{error}</div>
        )}
      </div>
    </Dialogo>
  );
}
