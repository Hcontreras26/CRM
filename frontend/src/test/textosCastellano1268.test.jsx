import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

/**
 * #1268 · Prueba de uso en /testeo del 28/11: la ficha y Meta Ads hablaban en
 * inglés.
 *
 *   1. Ficha › Origen del prospecto: `utm_source`, `utm_medium`, `gclid`,
 *      `fbc` y «Canal detectado: --» cuando era directo. Ahora dice de dónde
 *      vino, la campaña y quién lo enlazó; los nombres técnicos, plegados.
 *   2. Publicidad › Meta Ads: `ACTIVE`, `PAUSED`, `OUTCOME_*` y «backfill».
 *
 * Si Meta (o el CRM) estrena un estado, un objetivo o un canal sin traducir,
 * estas pruebas fallan.
 */

const { api, auth } = vi.hoisted(() => ({
  api: {
    accounts: vi.fn(), dashboard: vi.fn(), campaigns: vi.fn(), roi: vi.fn(), productsView: vi.fn(),
    adsets: vi.fn(), ads: vi.fn(),
  },
  auth: { permisos: { 'meta_ads.view': true, 'meta_ads.edit': true }, campus: { id: 3, nombre: 'Psiko Aprende' } },
}));

vi.mock('@/modules/meta-ads/api/metaAds.api', () => ({ metaApi: api }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: (k) => !!auth.permisos[k] }) }));
vi.mock('@/shared/hooks/useCampusDeLaPantalla', () => ({ useCampusDeLaPantalla: () => auth.campus }));
vi.mock('@/shared/components/ui/ElegirCampus', () => ({ default: () => null }));

const { default: MetaAdsPage } = await import('@/modules/meta-ads/pages/MetaAdsPage');
const { default: LeadUtmsCard, DE_DONDE_VINO } = await import('@/modules/leads/components/lead-detail/LeadUtmsCard');
const { CHANNEL_LABELS } = await import('@/shared/components/ui/ChannelBadge');
const textos = await import('@/modules/meta-ads/lib/textosMeta');

// Una clave en inglés de Meta: todo mayúsculas con guion bajo, o una palabra suelta en mayúsculas.
const CLAVE_EN_INGLES = /\b(ACTIVE|PAUSED|DELETED|ARCHIVED|COMPLETED|OUTCOME_[A-Z_]+|[A-Z]+_[A-Z_]+)\b/;

describe('Meta Ads: cada estado, objetivo y optimización que puede devolver Meta tiene su traducción', () => {
  it.each(textos.ESTADOS_DE_META)('estado %s', (clave) => {
    const t = textos.estadoMeta(clave);
    expect(t).not.toBe('Otro estado');
    expect(t).not.toMatch(CLAVE_EN_INGLES);
  });

  it.each(textos.OBJETIVOS_DE_META)('objetivo %s', (clave) => {
    const t = textos.objetivoMeta(clave);
    expect(t).not.toBe('Otro objetivo');
    expect(t).not.toMatch(CLAVE_EN_INGLES);
  });

  it.each(textos.OPTIMIZACIONES_DE_META)('optimización %s', (clave) => {
    const t = textos.optimizacionMeta(clave);
    expect(t).not.toBe('Otra optimización');
    expect(t).not.toMatch(CLAVE_EN_INGLES);
  });

  it('los de la issue, como los pidió', () => {
    expect(textos.estadoMeta('ACTIVE')).toBe('Activa');
    expect(textos.estadoMeta('PAUSED')).toBe('En pausa');
    expect(textos.objetivoMeta('OUTCOME_LEADS')).toBe('Clientes potenciales');
  });

  it('uno nuevo que no conocemos no sale en inglés; sin dato, una raya', () => {
    expect(textos.estadoMeta('SOMETHING_NEW')).toBe('Otro estado');
    expect(textos.objetivoMeta('OUTCOME_NUEVO')).toBe('Otro objetivo');
    expect(textos.estadoMeta(null)).toBe('—');
  });
});

describe('Meta Ads en pantalla', () => {
  const ok = (data) => Promise.resolve({ success: true, data });
  const CUENTA = { id: 1, project_id: 3, ad_account_id: 'act_1', ad_account_nombre: 'Psiko Ads', currency: 'EUR', last_synced_at: null, last_sync_status: 'ok', last_sync_error: null };

  beforeEach(() => {
    vi.clearAllMocks();
    api.accounts.mockImplementation(() => ok([CUENTA]));
    api.dashboard.mockImplementation(() => ok({ totals: { spend: 100, impressions: 1000, leads: 2, ctr: 1, cpl: 50 }, daily: [] }));
    api.campaigns.mockImplementation(() => ok([
      { campaign_id: 'c1', nombre: 'Máster otoño', status: 'ACTIVE', effective_status: 'ACTIVE', objective: 'OUTCOME_LEADS',
        total_spend: 100, total_impressions: 1000, total_clicks: 10, total_leads: 2, ctr: 1, cpl: 50, leads_crm: 1, cpl_crm: 100, ventas_crm: 0 },
      { campaign_id: 'c2', nombre: 'Diplomado', status: 'PAUSED', effective_status: 'PAUSED', objective: 'OUTCOME_TRAFFIC',
        total_spend: 0, total_impressions: 0, total_clicks: 0, total_leads: 0, ctr: 0, cpl: null, leads_crm: 0, cpl_crm: null, ventas_crm: 0 },
    ]));
    api.adsets.mockImplementation(() => ok([
      { adset_id: 'a1', nombre: 'Conjunto A', status: 'ACTIVE', effective_status: 'CAMPAIGN_PAUSED', optimization_goal: 'LEAD_GENERATION',
        total_spend: 5, total_impressions: 1, total_clicks: 0, total_leads: 0 },
    ]));
    api.roi.mockImplementation(() => ok([]));
    api.productsView.mockImplementation(() => ok([]));
    api.ads.mockImplementation(() => ok([]));
  });

  it('campañas y conjuntos con su estado y su objetivo en castellano, sin claves en inglés', async () => {
    render(<MetaAdsPage />);
    await screen.findByText('Máster otoño');
    expect(screen.getByText('Activa')).toBeTruthy();
    expect(screen.getByText('En pausa')).toBeTruthy();
    expect(screen.getByText('Clientes potenciales')).toBeTruthy();
    expect(screen.getByText('Tráfico')).toBeTruthy();
    fireEvent.click(screen.getAllByTitle('Ver conjuntos')[0]);
    await screen.findByText('Conjunto A');
    expect(screen.getByText('Campaña en pausa')).toBeTruthy();
    expect(document.body.textContent).not.toMatch(CLAVE_EN_INGLES);
  });

  it('nada de «backfill», «background» ni «90d»: «Traer el histórico»', async () => {
    render(<MetaAdsPage />);
    await screen.findByText('Máster otoño');
    expect(screen.getByRole('button', { name: /Traer el histórico/ })).toBeTruthy();
    const todo = `${document.body.textContent} ${[...document.querySelectorAll('[title]')].map((e) => e.getAttribute('title')).join(' ')}`;
    expect(todo).not.toMatch(/backfill|background|\b90d\b/i);
  });

  it('las cifras hablan de prospectos y clics, no de «Leads» ni «Clicks»', async () => {
    render(<MetaAdsPage />);
    await screen.findByText('Máster otoño');
    expect(document.body.textContent).not.toMatch(/\bLeads\b|\bClicks\b/);
    expect(screen.getByText('Coste por prospecto')).toBeTruthy();
  });
});

describe('Ficha › Origen del prospecto', () => {
  it('cada canal tiene su «De dónde vino» en castellano', () => {
    for (const canal of Object.keys(CHANNEL_LABELS)) {
      expect(DE_DONDE_VINO[canal], canal).toBeTruthy();
    }
  });

  it('con anuncio de Google: de dónde vino y la campaña; las claves técnicas, plegadas', () => {
    const { container } = render(<LeadUtmsCard utms={{
      canal_detectado: 'google_ads', utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'master-otono',
      gclid: 'Cj0KCQ-1268', referrer: 'https://www.google.com/',
    }} />);
    expect(screen.getByText('Origen del prospecto')).toBeTruthy();
    expect(screen.getByText('De dónde vino')).toBeTruthy();
    expect(screen.getByText('Google (anuncio)')).toBeTruthy();
    expect(screen.getByText('Campaña')).toBeTruthy();
    expect(screen.getAllByText('master-otono').length).toBeGreaterThan(0);
    expect(screen.getByText('Enlazado desde')).toBeTruthy();
    expect(screen.getByText('google.com')).toBeTruthy();
    // Lo técnico solo dentro de «Datos técnicos», que empieza plegado.
    const detalle = container.querySelector('details');
    expect(detalle).toBeTruthy();
    expect(detalle.open).toBe(false);
    expect(detalle.querySelector('summary').textContent).toBe('Datos técnicos');
    const fuera = container.textContent.replace(detalle.textContent, '');
    expect(fuera).not.toMatch(/utm_|gclid|fbc|ttclid|referrer|Canal detectado|UTM/i);
    expect(detalle.textContent).toContain('utm_source');
    expect(detalle.textContent).toContain('Cj0KCQ-1268');
  });

  it('sin datos: «Entró directo, sin campaña», sin «--» ni «Canal detectado»', () => {
    const { container } = render(<LeadUtmsCard utms={null} />);
    expect(screen.getByText('Entró directo, sin campaña.')).toBeTruthy();
    expect(container.textContent).not.toMatch(/--|Canal detectado|UTM/);
  });

  it('con canal «directo» y nada más, igual', () => {
    const { container } = render(<LeadUtmsCard utms={{ canal_detectado: 'directo' }} />);
    expect(screen.getByText('Entró directo, sin campaña.')).toBeTruthy();
    expect(container.querySelector('details')).toBeNull();
  });
});
