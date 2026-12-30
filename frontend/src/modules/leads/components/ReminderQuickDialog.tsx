import { useEffect, useState } from 'react';
import client from '@/shared/api/client';
import { toast } from '@/shared/hooks/useToast';
import Dialogo from '@/shared/components/ui/Dialogo';

interface LeadLite {
  id: number;
  nombre?: string;
  email?: string;
}

interface Props {
  open: boolean;
  lead: LeadLite | null;
  onClose: () => void;
  onSaved?: () => void;
}

/**
 * Mini-dialog inline para crear un recordatorio rápido sobre un lead.
 * Pre-rellena fecha = mañana 10:00 al abrirse. La forma (fondo, foco atrapado, pie y
 * hoja que sube desde abajo en el móvil) la pone `Dialogo`.
 */
export default function ReminderQuickDialog({ open, lead, onClose, onSaved }: Props) {
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('10:00');
  const [nota, setNota] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      const tomorrow = new Date(Date.now() + 86400000);
      setFecha(tomorrow.toISOString().slice(0, 10));
      setHora('10:00');
      setNota('');
    }
  }, [open]);

  if (!open || !lead) return null;

  async function handleSave() {
    if (!fecha) return;
    setSaving(true);
    try {
      // Backend espera fecha_recordatorio en YYYY-MM-DD estricto.
      // La hora va en la nota para preservar el dato.
      const horaTxt = hora ? ` a las ${hora}` : '';
      await client.post(`/leads/${lead.id}/reminders`, {
        fecha_recordatorio: fecha,
        nota: (nota || 'Contacto programado') + horaTxt,
      });
      toast({
        title: 'Recordatorio creado',
        description: `${lead.nombre} — ${fecha}${horaTxt}`,
      });
      onSaved?.();
    } catch (err: any) {
      toast({ title: 'Error', description: err?.data?.error || err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  }

  const presets = [
    { label: 'En 2 horas', delta: 2 * 3600000 },
    { label: 'Mañana 10am', getDate: () => { const t = new Date(Date.now() + 86400000); t.setHours(10, 0, 0, 0); return t; } },
    { label: 'En 3 días', delta: 3 * 86400000 },
    { label: 'En 1 semana', delta: 7 * 86400000 },
  ];

  return (
    <Dialogo
      open={open}
      onClose={onClose}
      bloqueado={saving}
      titulo="Programar siguiente contacto"
      ayuda={<span className="block truncate">{lead.nombre}</span>}
      accion={{ texto: saving ? 'Guardando…' : 'Crear recordatorio', onClick: handleSave, disabled: saving || !fecha }}
    >
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="recordatorio-fecha" className="text-xs text-muted-foreground mb-1 block">Fecha</label>
          <input id="recordatorio-fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} data-autofocus
            className="w-full h-9 px-3 rounded-md border border-border bg-card text-sm" />
        </div>
        <div>
          <label htmlFor="recordatorio-hora" className="text-xs text-muted-foreground mb-1 block">Hora</label>
          <input id="recordatorio-hora" type="time" value={hora} onChange={(e) => setHora(e.target.value)}
            className="w-full h-9 px-3 rounded-md border border-border bg-card text-sm" />
        </div>
      </div>
      <div>
        <label htmlFor="recordatorio-nota" className="text-xs text-muted-foreground mb-1 block">Nota (opcional)</label>
        <textarea id="recordatorio-nota" value={nota} onChange={(e) => setNota(e.target.value)} rows={2}
          placeholder="Ej. Llamar para cerrar venta del Master"
          className="w-full px-3 py-2 rounded-md border border-border bg-card text-sm resize-none" />
      </div>
      <div className="flex items-center gap-2 flex-wrap">
        {presets.map((p) => (
          <button key={p.label} type="button"
            onClick={() => {
              const d = p.getDate ? p.getDate() : new Date(Date.now() + p.delta);
              setFecha(d.toISOString().slice(0, 10));
              setHora(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
            }}
            className="px-2.5 py-1 rounded-md border border-border bg-card text-xs hover:bg-muted">
            {p.label}
          </button>
        ))}
      </div>
    </Dialogo>
  );
}
