import { useEffect, useState } from 'react';
import { WarningCircle } from '@phosphor-icons/react';
import Dialogo from './Dialogo';
import { hoyEnMadrid } from '@/shared/lib/fechas';

interface Props {
  sectionKey: string;       // 'finanzas', 'soporte', etc — usado para localStorage
  title?: string;
  description: string;
  showOncePerSession?: boolean;
}

// Popup informativo de "zona en pruebas" que aparece la PRIMERA vez que
// entrás a una sección (por session/día). Después queda como banner arriba.
export default function BetaDisclaimer({
  sectionKey,
  title = 'Sección en pruebas',
  description,
  showOncePerSession = true,
}: Props) {
  const storageKey = `beta-seen-${sectionKey}-${hoyEnMadrid()}`;
  const [showModal, setShowModal] = useState(false);

  useEffect(() => {
    if (!showOncePerSession) {
      setShowModal(true);
      return;
    }
    try {
      const seen = localStorage.getItem(storageKey);
      if (!seen) setShowModal(true);
    } catch {
      setShowModal(true);
    }
  }, [storageKey, showOncePerSession]);

  function close() {
    setShowModal(false);
    try { localStorage.setItem(storageKey, '1'); } catch { /* ignore */ }
  }

  return (
    <>
      {/* Banner permanente arriba */}
      <div className="bg-warning-soft text-warning-soft-foreground border-b border-border px-4 py-2 flex items-center gap-2 text-xs">
        <WarningCircle size={16} weight="fill" className="flex-shrink-0" />
        <span className="font-semibold">EN PRUEBAS</span>
        <span className="truncate opacity-90">
          · {description}
        </span>
      </div>

      {/* Popup modal — primera vez */}
      {showModal && (
        <Dialogo
          open
          onClose={close}
          capa="z-[100]"
          titulo={title}
          ayuda="Solo para superadmin/admin/soporte"
          cancelar={false}
          accion={{ texto: 'Entendido', onClick: close }}
        >
          <div className="text-sm space-y-3">
            <p>{description}</p>
            <ul className="text-xs text-muted-foreground space-y-1 list-disc list-inside">
              <li>Los datos son <strong>reales</strong>, pero algunos automatismos siguen en validación.</li>
              <li>Si encontrás algo que no cuadra, reportalo via solicitudes de cambio.</li>
              <li>Este aviso vuelve a aparecer cada día.</li>
            </ul>
          </div>
        </Dialogo>
      )}
    </>
  );
}
