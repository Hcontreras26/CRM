import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  Tanda 7 de unificar pantallas (#1391) · Configuración de facturación y
  Facturación automática deciden quién entra por el PERMISO (norma #423), y
  quien no lo tiene ve la pantalla general de «No tienes acceso», con su botón
  de pedirlo. Antes Configuración miraba el ROL y decía «Solo
  admin/superadmin/soporte puede ver esta página».
*/

const ctx = vi.hoisted(() => ({ permisos: {}, rol: 'gestor' }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { role: ctx.rol }, permissions: ctx.permisos }) }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: (c) => ctx.permisos[c] === true }) }));
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({ activeProject: { id: 1, nombre: 'Campus A' }, projects: [{ id: 1, nombre: 'Campus A' }], activeIssuer: null }),
}));
vi.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({}), useOptionalTheme: () => 'light' }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/shared/api/client', () => ({ default: { get: vi.fn().mockResolvedValue({ success: true, data: [] }) } }));
vi.mock('@/modules/invoices/api/invoices.api', () => ({
  invoicesApi: {
    getConfig: vi.fn().mockResolvedValue({ success: true, data: {} }),
    listSequences: vi.fn().mockResolvedValue({ success: true, data: [] }),
    listIssuers: vi.fn().mockResolvedValue({ success: true, data: [] }),
    listRegimenes: vi.fn().mockResolvedValue({ success: true, data: [] }),
    listTemplates: vi.fn().mockResolvedValue({ success: true, data: [] }),
  },
}));

const { rutaPermitida, permisoQueFalta } = await import('@/shared/components/layout/Sidebar');
const { default: Configuracion } = await import('@/modules/invoices/pages/InvoicingConfigPage');
const { invoicesApi } = await import('@/modules/invoices/api/invoices.api');

const BASE = '/finanzas';
const can = (claves) => (c) => claves.includes(c);
const abrir = async () => {
  const r = render(<MemoryRouter initialEntries={[`${BASE}/facturas/configuracion`]}><Configuracion /></MemoryRouter>);
  await act(async () => { await new Promise((ok) => setTimeout(ok, 0)); });
  return r;
};

describe('Configuración y Facturación automática: por permiso (#1391)', () => {
  afterEach(cleanup);

  it('cada ruta pide lo que pide su servidor, y dice qué permiso falta', () => {
    expect(rutaPermitida(`${BASE}/facturas/configuracion`, can(['facturas.configurar']))).toBe(true);
    expect(rutaPermitida(`${BASE}/facturas/configuracion`, can(['facturas.emitir', 'facturas.automatica']))).toBe(false);
    expect(permisoQueFalta(`${BASE}/facturas/configuracion`, can(['facturas.emitir']))).toBe('facturas.configurar');
    expect(rutaPermitida(`${BASE}/facturas/automatica`, can(['facturas.automatica']))).toBe(true);
    expect(rutaPermitida(`${BASE}/facturas/automatica`, can(['facturas.emitir']))).toBe(false);
    expect(permisoQueFalta(`${BASE}/facturas/automatica`, can([]))).toBe('facturas.automatica');
  });

  it('con el permiso, Configuración se abre aunque el rol no sea admin', async () => {
    ctx.rol = 'gestor'; ctx.permisos = { 'facturas.configurar': true };
    await abrir();
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    expect(screen.queryByText(/Solo admin/)).toBeNull();
  });

  it('sin el permiso no pinta su propio aviso, aunque el rol sea admin: sale la pantalla general', async () => {
    ctx.rol = 'admin'; ctx.permisos = {};
    const { container } = await abrir();
    expect(container.textContent).toBe('');
  });

  // QA (#1443), ronda 3 · los campos de Configuración tenían su texto al lado,
  // pero sin enlazar: un lector de pantalla decía «cuadro de edición» y nada más.
  it('los campos de Configuración tienen nombre', async () => {
    ctx.rol = 'admin'; ctx.permisos = { 'facturas.configurar': true };
    await abrir();
    for (const n of ['Serie por defecto', 'Método de pago por defecto', 'Pie de pago por defecto', 'Año', 'Serie', 'Último número usado']) {
      expect(screen.getByLabelText(n, { exact: true })).toBeTruthy();
    }
  });

  // QA (#1443), ronda 4 · si la carga fallaba, salían la serie «A», ninguna
  // empresa y «Aún no se ha emitido ninguna factura»: parecía un campus sin
  // configurar, y guardar habría escrito esos valores encima de los de verdad.
  it('si la configuración no carga, lo dice y no enseña campos vacíos para guardar', async () => {
    ctx.rol = 'admin'; ctx.permisos = { 'facturas.configurar': true };
    invoicesApi.getConfig.mockRejectedValueOnce(new Error('Fallo de prueba'));
    await abrir();
    expect(screen.getByText('No se ha podido cargar la configuración.')).toBeTruthy();
    expect(screen.queryByLabelText('Serie por defecto')).toBeNull();
    expect(screen.queryByText(/Aún no se ha emitido ninguna factura/)).toBeNull();
    await act(async () => { screen.getByRole('button', { name: 'Reintentar' }).click(); });
    await act(async () => { await new Promise((ok) => setTimeout(ok, 0)); });
    expect(screen.getByLabelText('Serie por defecto')).toBeTruthy();
    expect(screen.queryByText('No se ha podido cargar la configuración.')).toBeNull();
  });

  // QA (#1443), ronda 7 · la guía mandaba hacer «una proforma de prueba» porque
  // «una factura de verdad gastaría un número de la serie». La proforma también
  // lo gasta (mismo contador): quien seguía la guía dejaba un hueco.
  it('la guía no manda hacer una proforma de prueba: también gasta número', async () => {
    ctx.rol = 'admin'; ctx.permisos = { 'facturas.configurar': true };
    const { container } = await abrir();
    const abrirGuia = screen.queryByRole('button', { name: /paso a paso/i });
    if (abrirGuia) await act(async () => { abrirGuia.click(); });
    expect(container.textContent).not.toMatch(/Haz una proforma de prueba/);
    expect(container.textContent).toMatch(/No hagas una factura ni una proforma de prueba: las dos gastan un número de la serie\./);
  });
});
