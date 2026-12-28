import Dialogo from '@/shared/components/ui/Dialogo';

const isMac = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform);
const cmd = isMac ? '⌘' : 'Ctrl';

const GROUPS = [
  {
    label: 'Generales',
    items: [
      { keys: [cmd, 'K'], description: 'Abrir búsqueda rápida' },
      { keys: [cmd, 'B'], description: 'Contraer / expandir sidebar' },
      { keys: ['?'], description: 'Ver todos los atajos' },
      { keys: ['Esc'], description: 'Cerrar diálogo o popover' },
    ],
  },
  {
    label: 'Navegación rápida',
    description: 'Pulsa G seguido de la tecla',
    items: [
      { keys: ['G', 'D'], description: 'Ir a Dashboard' },
      { keys: ['G', 'L'], description: 'Ir a Prospectos' },
      { keys: ['G', 'C'], description: 'Ir a Clientes' },
      { keys: ['G', 'P'], description: 'Ir a Productos' },
      { keys: ['G', 'R'], description: 'Ir a Reportes' },
      { keys: ['G', 'A'], description: 'Ir a Contabilidad' },
      { keys: ['G', 'S'], description: 'Ir a Configuración' },
    ],
  },
  {
    label: 'Acciones',
    items: [
      { keys: ['N'], description: 'Crear nuevo (según la página actual)' },
      { keys: ['↑', '↓'], description: 'Navegar resultados en búsqueda' },
      { keys: ['↵'], description: 'Seleccionar resultado' },
    ],
  },
];

function Kbd({ children }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[24px] h-6 px-1.5 rounded-md bg-muted border border-border text-[11px] font-mono font-semibold text-foreground shadow-sm">
      {children}
    </kbd>
  );
}

export default function KeyboardShortcutsModal({ open, onClose }) {
  // Escape, el foco atrapado y la hoja del móvil los pone `Dialogo`.
  return (
    <Dialogo
      open={open}
      onClose={onClose}
      capa="z-[70]"
      ancho="lg"
      titulo="Atajos de teclado"
      cancelar={false}
      pie={(
        <footer className="border-t border-border px-4 py-3 sm:px-6">
          <p className="text-xs text-muted-foreground">
            Los atajos no funcionan mientras escribes en un campo de texto. Pulsa <Kbd>Esc</Kbd> para salir del campo y volver a usarlos.
          </p>
        </footer>
      )}
    >
      {GROUPS.map((group) => (
        <div key={group.label}>
          <div className="mb-2.5">
            <p className="text-xs font-medium text-muted-foreground/60">
              {group.label}
            </p>
            {group.description && (
              <p className="text-xs text-muted-foreground mt-0.5">{group.description}</p>
            )}
          </div>
          <div className="space-y-1.5">
            {group.items.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between py-1">
                <span className="text-sm text-foreground">{item.description}</span>
                <div className="flex items-center gap-1">
                  {item.keys.map((k, i) => (
                    <span key={i} className="flex items-center gap-1">
                      {i > 0 && <span className="text-xs text-muted-foreground/60 mx-0.5">luego</span>}
                      <Kbd>{k}</Kbd>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </Dialogo>
  );
}
