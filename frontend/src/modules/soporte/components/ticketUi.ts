import { Bug, Lightning, Question, Key } from '@phosphor-icons/react';

/** Los tonos de las etiquetas de estado y severidad, con los tokens de siempre. */
export const TONE_BG: Record<string, string> = {
  amber:   'bg-warning-soft text-warning-soft-foreground',
  blue:    'bg-info-soft text-info-soft-foreground',
  emerald: 'bg-success-soft text-success-soft-foreground',
  zinc:    'bg-muted text-muted-foreground',
  red:     'bg-destructive-soft text-destructive-soft-foreground',
  violet:  'bg-primary/10 text-primary',
};

export const KIND_ICON = { bug: Bug, feature: Lightning, question: Question, access: Key };

/** «01 dic 2026, 10:30». */
export function fechaHora(iso?: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('es-ES', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

export function fechaCorta(iso?: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
}
