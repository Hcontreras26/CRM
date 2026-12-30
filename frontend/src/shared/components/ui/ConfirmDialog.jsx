import Dialogo, { tragarClicsSiguientes } from './Dialogo';

// Primera primitiva sobre los tokens de estado (F2 · capa 1). Antes cada tono
// llevaba su color escrito y su variante `dark:` aparte; ahora una clase sirve
// para los dos temas, porque el token ya sabe cuál es en cada uno.
//
// Es el patrón que se replica en el resto de primitivas: nada de `emerald-50` +
// `dark:emerald-950/30`, sino `bg-success-soft` + `text-success-soft-foreground`.
//
// Rediseño (pasada 2): la forma la pone `Dialogo` (fondo, foco, pie y hoja en el
// móvil); aquí solo queda el color de la acción. Fuera el cuadrado de color con
// el icono delante del título.
const TONE_STYLES = {
  default: 'bg-primary text-primary-foreground hover:bg-primary/90',
  destructive: 'bg-destructive text-destructive-foreground hover:bg-destructive/90',
  warning: 'bg-warning text-warning-foreground hover:bg-warning/90',
  success: 'bg-success text-success-foreground hover:bg-success/90',
  info: 'bg-info text-info-foreground hover:bg-info/90',
};

/**
 * Dialog de confirmacion reutilizable.
 *
 * props:
 *  - open: boolean
 *  - title: string
 *  - message: string | ReactNode
 *  - confirmLabel: string (default 'Confirmar')
 *  - cancelLabel: string (default 'Cancelar')
 *  - tone: 'default' | 'destructive' | 'warning' | 'success' | 'info'
 *  - onConfirm: () => void
 *  - onCancel: () => void
 *  - loading: boolean (deshabilita confirm)
 *  - confirmDisabled: boolean (deshabilita confirm sin decir «Procesando…»: falta algo por
 *    hacer, p. ej. marcar «He revisado el temario» en Diplomas, CRM#1340)
 *
 * Accesible: el foco entra al abrir (en «Cancelar») y vuelve al boton al cerrar, Tab no
 * sale del dialogo y Escape cancela (salvo con `loading`). Ver `Dialogo`.
 *
 * Doble clic (#1238): el fondo solo cierra si el clic empieza y acaba en él y no en los
 * primeros 300 ms (lo hace `Dialogo`); el segundo clic de un doble clic no pulsa los
 * botones del diálogo; tras pulsar un botón, el segundo clic no atraviesa a la página.
 */
export default function ConfirmDialog({
  open, title, message,
  confirmLabel = 'Confirmar', cancelLabel = 'Cancelar',
  tone = 'default', onConfirm, onCancel, loading = false, confirmDisabled = false,
}) {
  // Se pasa el evento como antes (onClick={onCancel} / onClick={onConfirm}).
  // El segundo clic de un doble clic (`detail` 2 o más) no pulsa ningún botón del
  // diálogo: si el diálogo se abrió con el primero, el segundo cae donde estaba el
  // puntero, y en el móvil el diálogo ocupa el ancho y ahí puede estar la X, Cancelar
  // o Confirmar (en Configuración › Campos, la papelera cae bajo la X). Si el primero
  // fue un botón del diálogo, al segundo ya se lo traga `tragarClicsSiguientes`.
  const cancelar = (e) => { if (e?.detail >= 2) return; tragarClicsSiguientes(e); onCancel?.(e); };
  const confirmar = (e) => { if (e?.detail >= 2) return; tragarClicsSiguientes(e); onConfirm?.(e); };

  return (
    <Dialogo
      open={open}
      onClose={onCancel}
      onCancelar={cancelar}
      bloqueado={loading}
      titulo={title}
      // Con mucho que leer (el temario de Diplomas, CRM#1340), se desliza el texto y
      // los botones del pie quedan a la vista.
      ayuda={message}
      cancelar={cancelLabel}
      focoEnCancelar
      accion={{
        texto: loading ? 'Procesando…' : confirmLabel,
        onClick: confirmar,
        disabled: loading || confirmDisabled,
        className: TONE_STYLES[tone] || TONE_STYLES.default,
      }}
    />
  );
}
