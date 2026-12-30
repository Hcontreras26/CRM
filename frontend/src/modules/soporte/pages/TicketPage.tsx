import { Link, useParams } from 'react-router-dom';
import { CaretLeft } from '@phosphor-icons/react';
import TicketDetail from '../components/TicketDetail';
import { Pantalla } from '@/shared/components/ui/Seccion';

/**
 * La ficha de un ticket en su propia página (CRM#1307): /soporte/:id. Es la
 * misma ficha que el panel flotante, y adonde llevan los avisos de la campana
 * («ha respondido a tu ticket»).
 */
export default function TicketPage() {
  const { id = '' } = useParams();
  return (
    // Rediseño #1441: de borde a borde, sin tarjeta; el volver en su franja.
    <Pantalla>
      <div className="border-b border-border px-4 py-2.5 lg:px-6">
        <Link to="/soporte" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <CaretLeft size={16} aria-hidden="true" /> Todos los tickets
        </Link>
      </div>
      <div className="flex flex-col border-b border-border bg-card">
        <TicketDetail key={id} id={id} />
      </div>
    </Pantalla>
  );
}
