import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from '@phosphor-icons/react';
import TicketDetail from '../components/TicketDetail';

/**
 * La ficha de un ticket en su propia página (CRM#1307): /soporte/:id. Es la
 * misma ficha que el panel flotante, y adonde llevan los avisos de la campana
 * («ha respondido a tu ticket»).
 */
export default function TicketPage() {
  const { id = '' } = useParams();
  return (
    <div className="space-y-3 pb-8 max-w-3xl mx-auto">
      <Link to="/soporte" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft size={12} weight="bold" /> Todos los tickets
      </Link>
      <div className="bg-card border border-border rounded-lg flex flex-col">
        <TicketDetail key={id} id={id} />
      </div>
    </div>
  );
}
