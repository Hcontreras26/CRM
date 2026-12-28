import { Compass } from '@phosphor-icons/react';
import ChannelBadge from '@/shared/components/ui/ChannelBadge';
import InfoField from './InfoField';
import type { Utms, LeadOrigen } from '@/shared/types';

/**
 * De dónde vino el prospecto, en castellano (#1268).
 *
 * Antes enseñaba los nombres técnicos (`utm_source`, `utm_medium`, `gclid`,
 * `fbc`) y «Canal detectado: --» cuando era directo. Ahora dice qué es cada
 * cosa —de dónde vino, la campaña, la web que lo enlazó y la página por la que
 * entró— y deja los nombres técnicos en «Datos técnicos», plegado.
 */

/** El canal, dicho como lo diría una persona. */
export const DE_DONDE_VINO: Record<string, string> = {
  meta_ads: 'Meta (anuncio de Facebook o Instagram)',
  google_ads: 'Google (anuncio)',
  tiktok_ads: 'TikTok (anuncio)',
  organico: 'Un buscador, sin anuncio',
  chatgpt_ia: 'Una inteligencia artificial (ChatGPT, Perplexity…)',
  directo: 'Entró directo',
  referido: 'Recomendado por alguien',
  web: 'La web',
  whatsapp: 'WhatsApp',
  meta_whatsapp: 'Un anuncio de Meta, por WhatsApp',
  instagram: 'Instagram',
  otro: 'Otro sitio',
};

/** «https://www.perplexity.ai/search?q=…» → «perplexity.ai». */
function sitio(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function hayAlgo(utms?: Utms | null): boolean {
  if (!utms) return false;
  return [utms.utm_source, utms.utm_medium, utms.utm_campaign, utms.utm_content, utms.utm_term,
    utms.referrer, utms.landing_url, utms.gclid, utms.ttclid, utms.fbc]
    .some((v) => typeof v === 'string' && v.trim() !== '');
}

export default function LeadUtmsCard({ utms, leadOrigen }: { utms?: Utms | null; leadOrigen?: LeadOrigen | null }) {
  const canal = utms?.canal_detectado || leadOrigen || null;
  const conDatos = hayAlgo(utms);
  // Sin pistas y sin canal, o con canal «directo» y nada más: entró directo.
  const directo = !conDatos && (!canal || canal === 'directo');

  const tecnicos: Array<[string, string | null | undefined]> = [
    ['utm_source', utms?.utm_source],
    ['utm_medium', utms?.utm_medium],
    ['utm_campaign', utms?.utm_campaign],
    ['utm_content', utms?.utm_content],
    ['utm_term', utms?.utm_term],
    ['Clic de Google Ads (gclid)', utms?.gclid],
    ['Clic de TikTok (ttclid)', utms?.ttclid],
    ['Clic de Meta (fbc)', utms?.fbc],
    ['Canal (clave)', utms?.canal_detectado],
  ].filter(([, v]) => typeof v === 'string' && v.trim() !== '') as Array<[string, string]>;

  return (
    <div className="bg-card p-5 rounded-lg border border-border">
      <div className="flex items-center gap-3 mb-4">
        <h3 className="font-semibold">Origen del prospecto</h3>
        {canal && <ChannelBadge channel={canal} />}
      </div>

      {directo ? (
        <div className="flex items-center gap-3 py-3 px-4 rounded-md bg-muted/40 border border-dashed border-border">
          <Compass size={18} weight="regular" className="text-muted-foreground flex-shrink-0" />
          <p className="text-xs text-muted-foreground">Entró directo, sin campaña.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-4">
            <InfoField label="De dónde vino">
              <span className="font-semibold">{(canal && DE_DONDE_VINO[canal]) || 'No se sabe'}</span>
            </InfoField>
            {utms?.utm_campaign && <InfoField label="Campaña">{utms.utm_campaign}</InfoField>}
            {/* De dónde venía de verdad (#48): sin esto, quien llega de Perplexity sin
                UTM salía como «ChatGPT IA» con todo en blanco y no se sabía por qué. */}
            {utms?.referrer && (
              <InfoField label="Enlazado desde">
                <span title={utms.referrer}>{sitio(utms.referrer)}</span>
              </InfoField>
            )}
            {utms?.landing_url && (
              <div className="sm:col-span-2">
                <InfoField label="Página por la que entró">
                  <a href={utms.landing_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline text-xs break-all">
                    {utms.landing_url}
                  </a>
                </InfoField>
              </div>
            )}
          </div>

          {(tecnicos.length > 0 || utms?.referrer) && (
            <details className="group rounded-md border border-border/60 px-3 py-2">
              <summary className="cursor-pointer text-xs font-medium text-muted-foreground select-none">
                Datos técnicos
              </summary>
              <dl className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-xs">
                {tecnicos.map(([etiqueta, valor]) => (
                  <div key={etiqueta} className="min-w-0">
                    <dt className="text-muted-foreground">{etiqueta}</dt>
                    <dd className="break-all">{valor}</dd>
                  </div>
                ))}
                {utms?.referrer && (
                  <div className="min-w-0 sm:col-span-2">
                    <dt className="text-muted-foreground">Dirección que lo enlazó (referrer)</dt>
                    <dd className="break-all">{utms.referrer}</dd>
                  </div>
                )}
              </dl>
            </details>
          )}
        </div>
      )}
    </div>
  );
}
