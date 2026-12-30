import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';

/**
 * La tarjeta de Google Ads en Integraciones del campus (revisión de Diego en la
 * PR #1145) y su apartado «App de Google del CRM» (CRM#1273):
 *
 *   · el ID de cliente se valida y se formatea (123-456-7890);
 *   · «Conectar con Google» manda a la dirección que da el servidor, y sin la app
 *     de Google no se puede pulsar y dice qué falta;
 *   · «Probar» enseña el resultado en castellano; «Quitar» pide confirmación;
 *   · sin `google_ads.edit`, solo el estado;
 *   · la app: de dónde sale cada pieza, el secreto tapado, guardar y probar, y
 *     solo con `google_ads.app`.
 */

const api = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('@/shared/api/client', () => ({ default: api }));
const toast = vi.hoisted(() => vi.fn());
vi.mock('@/shared/hooks/useToast', () => ({ toast }));
const permisos = vi.hoisted(() => ({ mapa: {} }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: (k) => permisos.mapa[k] === true }) }));

const { default: GoogleAdsCard, idValido, formatearId, MOTIVOS } = await import('@/modules/accounting/components/GoogleAdsCard');

const conexion = (extra = {}) => ({
  conectada: false, estado: 'sin_conectar', customer_id: null, login_customer_id: null, autorizada: false,
  autorizada_con: null, origen: null, cuenta: null, puesta_por: null, actualizada_at: null, ultima_prueba: null,
  ultima_sincronizacion: null, sincronizacion_activa: true, developer_token: true,
  oauth: { disponible: true, falta: null, redirect_uri: 'https://crm.test/crm/api/google-ads/oauth/callback' },
  ...extra,
});
const conectada = (extra = {}) => conexion({
  conectada: true, estado: 'conectado', customer_id: '123-456-7890', autorizada: true, autorizada_con: 'ads@cedia.test',
  cuenta: { nombre: 'CEDIA Ads', moneda: 'EUR' }, origen: 'integraciones',
  ultima_prueba: { at: '2026-11-30T10:00:00Z', ok: true, mensaje: 'Conectado: se lee la cuenta «CEDIA Ads».' },
  ...extra,
});
const appEstado = (extra = {}) => ({
  falta_migracion: false, guardada: true,
  cliente: { configurado: true, origen: 'pantalla', client_id: '111-abc.apps.googleusercontent.com', secreto: '••••1145', servidor_tiene: true },
  developer_token: { configurado: true, origen: 'servidor', valor: '••••9876', servidor_tiene: true },
  redirect_uri: 'https://crm.test/crm/api/google-ads/oauth/callback', puesta_por: 'Diego', actualizada_at: null, ultima_prueba: null,
  ...extra,
});

function rutas({ con = conexion(), app = appEstado() } = {}) {
  api.get.mockImplementation(async (url) => ({ success: true, data: url.startsWith('/google-ads/app') ? app : con }));
}

beforeEach(() => {
  Object.values(api).forEach((f) => f.mockReset());
  toast.mockReset();
  permisos.mapa = { 'integrations.view': true, 'google_ads.edit': true };
  window.history.replaceState(null, '', '/finanzas/integraciones');
});

describe('los ids de Google Ads', () => {
  it('10 cifras con o sin guiones, y se formatean mientras se escriben', () => {
    expect(idValido('123-456-7890')).toBe(true);
    expect(idValido('1234567890')).toBe(true);
    expect(idValido('12345')).toBe(false);
    expect(idValido('abc')).toBe(false);
    expect(formatearId('1234567890')).toBe('123-456-7890');
    expect(formatearId('12345')).toBe('123-45');
  });
});

describe('la tarjeta del campus (#1145)', () => {
  it('sin conectar: «Conectar con Google» solo con un ID bueno, y manda a Google', async () => {
    rutas();
    api.post.mockResolvedValue({ success: true, data: { url: 'https://accounts.google.com/o/oauth2/v2/auth?x=1' } });
    const assign = vi.fn();
    const original = window.location;
    Object.defineProperty(window, 'location', { configurable: true, value: { ...original, assign, search: '', pathname: '/finanzas/integraciones' } });
    try {
      render(<GoogleAdsCard projectId={10} />);
      const boton = await screen.findByRole('button', { name: 'Conectar con Google' });
      expect(boton.disabled).toBe(true);
      fireEvent.change(screen.getByLabelText('ID de cliente'), { target: { value: '12345' } });
      expect(screen.getByText(/Son 10 cifras/)).toBeTruthy();
      fireEvent.change(screen.getByLabelText('ID de cliente'), { target: { value: '1234567890' } });
      expect(screen.getByLabelText('ID de cliente').value).toBe('123-456-7890');
      fireEvent.click(screen.getByRole('button', { name: 'Conectar con Google' }));
      await waitFor(() => expect(api.post).toHaveBeenCalledWith('/google-ads/conexion/autorizar', { projectId: 10, customer_id: '123-456-7890', login_customer_id: null }));
      await waitFor(() => expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2/v2/auth?x=1'));
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: original });
    }
  });

  it('sin la app de Google: no se puede conectar y dice qué falta', async () => {
    rutas({ con: conexion({ oauth: { disponible: false, falta: 'el cliente OAuth de Google (ponlo en «App de Google del CRM», más abajo)', redirect_uri: null } }) });
    render(<GoogleAdsCard projectId={10} />);
    expect((await screen.findByTestId('google-ads-falta-oauth')).textContent).toMatch(/cliente OAuth de Google/);
    fireEvent.change(screen.getByLabelText('ID de cliente'), { target: { value: '1234567890' } });
    expect(screen.getByRole('button', { name: 'Conectar con Google' }).disabled).toBe(true);
  });

  it('conectada: la cuenta, quién autorizó, «Probar» y «Quitar» con confirmación', async () => {
    rutas({ con: conectada() });
    api.post.mockResolvedValue({ success: true, data: { ok: false, mensaje: 'La cuenta de Google que autorizó no tiene acceso a la cuenta 123-456-7890.', estado: conectada() } });
    api.delete.mockResolvedValue({ success: true, data: conexion() });
    render(<GoogleAdsCard projectId={10} />);
    expect((await screen.findByTestId('google-ads-cuenta')).textContent).toMatch(/CEDIA Ads.*123-456-7890.*EUR.*autorizada con ads@cedia\.test/);
    fireEvent.click(screen.getByRole('button', { name: 'Probar' }));
    expect(await screen.findByText(/no tiene acceso a la cuenta 123-456-7890/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Quitar' }));
    expect(api.delete).not.toHaveBeenCalled();
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Quitar' }));
    await waitFor(() => expect(api.delete).toHaveBeenCalledWith('/google-ads/conexion?projectId=10'));
  });

  it('a la vuelta de Google con error, lo explica y limpia la dirección', async () => {
    rutas();
    window.history.replaceState(null, '', '/finanzas/integraciones?google_ads=error&motivo=denegado');
    render(<GoogleAdsCard projectId={10} />);
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ description: MOTIVOS.denegado, variant: 'destructive' })));
    expect(window.location.search).toBe('');
  });

  it('sin `google_ads.edit`: el estado, sin campos ni botones', async () => {
    permisos.mapa = { 'integrations.view': true };
    rutas({ con: conectada() });
    render(<GoogleAdsCard projectId={10} />);
    await screen.findByTestId('google-ads-cuenta');
    expect(screen.queryByLabelText('ID de cliente')).toBeNull();
    expect(screen.queryByRole('button', { name: /Conectar con Google/ })).toBeNull();
    expect(screen.queryByTestId('google-ads-app')).toBeNull();
  });
});

describe('la app de Google del CRM (#1273)', () => {
  beforeEach(() => { permisos.mapa = { 'integrations.view': true, 'google_ads.edit': true, 'google_ads.app': true }; });

  it('de dónde sale cada pieza, con el secreto tapado', async () => {
    rutas();
    render(<GoogleAdsCard projectId={10} />);
    const app = await screen.findByTestId('google-ads-app');
    expect(within(app).getByTestId('app-client-id').textContent).toBe('111-abc.apps.googleusercontent.com');
    expect(within(app).getByText('Del CRM')).toBeTruthy();
    expect(within(app).getByText(/^del servidor$/i)).toBeTruthy();
    expect(app.textContent).toContain('••••1145');
    expect(within(app).getByTestId('app-developer-token').textContent).toBe('••••9876');
  });

  it('guardar manda solo lo escrito y enseña la prueba de Google', async () => {
    rutas({ app: appEstado({ guardada: false, cliente: { configurado: false, origen: null, client_id: null, secreto: null, servidor_tiene: false } }) });
    api.put.mockResolvedValue({ success: true, data: { prueba: { ok: true, mensaje: 'Google reconoce el cliente OAuth (ID y secreto correctos).' }, estado: appEstado() } });
    render(<GoogleAdsCard projectId={10} />);
    await screen.findByTestId('google-ads-app');
    fireEvent.change(screen.getByLabelText('ID de cliente de OAuth'), { target: { value: 'malo' } });
    expect(screen.getByText(/Acaba en \.apps\.googleusercontent\.com/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('ID de cliente de OAuth'), { target: { value: '111-abc.apps.googleusercontent.com' } });
    expect(screen.getByRole('button', { name: 'Guardar la app' }).disabled).toBe(true); // falta el secreto
    fireEvent.change(screen.getByLabelText(/Secreto del cliente/), { target: { value: 'GOCSPX-x' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar la app' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/google-ads/app', { client_id: '111-abc.apps.googleusercontent.com', client_secret: 'GOCSPX-x' }));
    expect(await screen.findByText(/Google reconoce el cliente OAuth/)).toBeTruthy();
  });

  it('sin `google_ads.app` no sale', async () => {
    permisos.mapa = { 'integrations.view': true, 'google_ads.edit': true };
    rutas();
    render(<GoogleAdsCard projectId={10} />);
    await screen.findByRole('button', { name: 'Conectar con Google' });
    expect(screen.queryByTestId('google-ads-app')).toBeNull();
    expect(api.get).not.toHaveBeenCalledWith('/google-ads/app');
  });
});

describe('«Sincronizar este campus» (revisión de Diego del 01/12: nada de GOOGLE_ADS_SYNC_ACTIVO en el .env)', () => {
  const auto = (extra = {}) => ({
    activa: false, origen: 'serie', variable: 'GOOGLE_ADS_SYNC_ACTIVO', cambiada_por: null, cambiada_at: null, cada_horas: 3, ...extra,
  });

  it('dice de dónde sale y al encenderla manda el PUT del campus', async () => {
    rutas({ con: conectada({ sincronizacion_activa: false, automatica: auto() }) });
    api.put.mockResolvedValue({
      success: true,
      data: conectada({ sincronizacion_activa: true, automatica: auto({ activa: true, origen: 'pantalla', cambiada_por: 'Lucía' }) }),
    });
    render(<GoogleAdsCard projectId={10} />);
    expect(await screen.findByTestId('google-ads-automatica-origen')).toHaveTextContent('Apagada de serie: nadie la ha encendido.');
    fireEvent.click(screen.getByRole('switch', { name: 'Sincronizar este campus' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/google-ads/conexion/sincronizacion', { projectId: 10, activo: true }));
    expect(await screen.findByTestId('google-ads-automatica-origen')).toHaveTextContent('Encendida aquí por Lucía');
  });

  it('la encendida por el servidor lo dice; puesta aquí, se puede devolver al servidor', async () => {
    rutas({ con: conectada({ automatica: auto({ activa: true, origen: 'servidor' }) }) });
    const { unmount } = render(<GoogleAdsCard projectId={10} />);
    expect(await screen.findByTestId('google-ads-automatica-origen')).toHaveTextContent('Encendida por la variable GOOGLE_ADS_SYNC_ACTIVO del servidor');
    expect(screen.queryByRole('button', { name: /Dejar que lo decida el servidor/ })).toBeNull();
    unmount();

    rutas({ con: conectada({ automatica: auto({ activa: false, origen: 'pantalla' }) }) });
    api.put.mockResolvedValue({ success: true, data: conectada({ automatica: auto() }) });
    render(<GoogleAdsCard projectId={10} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Dejar que lo decida el servidor (GOOGLE_ADS_SYNC_ACTIVO)' }));
    await waitFor(() => expect(api.put).toHaveBeenCalledWith('/google-ads/conexion/sincronizacion', { projectId: 10, activo: null }));
  });

  it('sin `google_ads.edit` se ve el estado, sin interruptor', async () => {
    permisos.mapa = { 'integrations.view': true };
    rutas({ con: conectada({ automatica: auto({ activa: true, origen: 'pantalla' }) }) });
    render(<GoogleAdsCard projectId={10} />);
    expect(await screen.findByTestId('google-ads-automatica-origen')).toHaveTextContent('Encendida aquí');
    expect(screen.queryByRole('switch')).toBeNull();
  });
});
