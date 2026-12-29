import { CHANNEL_LABELS } from '@/shared/components/ui/ChannelBadge';

interface FilaCanal { canal: string; total: number }

const NOMBRES: Record<string, string> = { ...CHANNEL_LABELS, sin_canal: 'Sin canal' };

/** El canal con su nombre («Meta · WhatsApp»), no con su clave, en el gráfico, el CSV y el PDF. */
export function conNombreDeCanal<T extends { leads_por_canal?: FilaCanal[] }>(data: T): T {
  if (!data?.leads_por_canal) return data;
  return { ...data, leads_por_canal: data.leads_por_canal.map((r) => ({ ...r, canal: NOMBRES[r.canal] || r.canal })) };
}
