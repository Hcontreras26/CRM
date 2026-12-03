// Sincronización periódica de Google Ads (CRM#54), como la de Meta: cada 3 horas.
//
// Por cada campus con credencial `google_ads` (de producción): la primera vez,
// los últimos 90 días; después, los últimos 7 (Google sigue atribuyendo
// conversiones) o el hueco si estuvo parada. Un campus que falla no para a los
// demás: el error queda en `google_ads_cuentas` y se ve en GET /api/google-ads/estado.
//
// QUÉ CAMPUS (revisión de Diego del 01/12, como GA4 y Search Console en la
// CRM#1210). El interruptor es de cada campus, en su tarjeta de Integraciones ›
// Google Ads («Sincronizar este campus»). Si nadie lo ha tocado, vale
// GOOGLE_ADS_SYNC_ACTIVO del servidor como reserva; sin ella, apagado. Por eso
// la tarea arranca siempre: sin ningún campus encendido, la vuelta no llama a
// Google ni toca la base.

import { logger } from '../shared/utils/logger.js';
import { proyectosConGoogleAds, ponerAlDia, interruptorDe } from '../modules/google-ads/google-ads.service.js';
import { vigilar } from './latido.js';

const TICK_MS = parseInt(process.env.GOOGLE_ADS_SYNC_TICK_MS || String(3 * 60 * 60 * 1000), 10); // 3h
let enMarcha = false;

export async function vuelta({ ahora = new Date() } = {}) {
  if (enMarcha) return { enMarcha: true };
  enMarcha = true;
  const resumen = { campus: 0, ok: 0, fallidos: 0, apagados: 0 };
  try {
    for (const p of await proyectosConGoogleAds()) {
      if (!interruptorDe(p).activo) { resumen.apagados += 1; continue; }
      const r = await ponerAlDia(p.project_id, { ahora });
      resumen.campus += 1;
      if (r.ok) resumen.ok += 1; else resumen.fallidos += 1;
    }
    if (resumen.campus) logger.info(resumen, 'Google Ads: vuelta hecha');
    return resumen;
  } finally {
    enMarcha = false;
  }
}

export function startGoogleAdsSyncScheduler() {
  vigilar('google_ads_sync', 'Sincronización de Google Ads', () => vuelta(), TICK_MS,
    { alArrancarMs: 3 * 60 * 1000 });
  logger.info({ tickMs: TICK_MS }, 'Sincronización de Google Ads programada (por campus)');
}
