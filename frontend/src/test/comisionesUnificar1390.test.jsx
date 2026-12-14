import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * #1390 · Comisiones igual en MultiCRM e ISEIE: la disposición de ISEIE con las
 * funciones de MultiCRM.
 */

const api = vi.hoisted(() => ({
  list: vi.fn(), listMine: vi.fn(), stats: vi.fn(), statsMine: vi.fn(), pay: vi.fn(),
}));
const sesion = vi.hoisted(() => ({ user: { id: 1, role: 'superadmin' }, permisos: new Set() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: sesion.user, permissions: {} }) }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: (k) => sesion.permisos.has(k) }) }));
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContext: () => ({ activeProject: { id: 10, nombre: 'Psiko' }, activeIssuerId: null }) }));
vi.mock('@/modules/commissions/api/commissions.api', () => ({ commissionsApi: api }));
vi.mock('@/shared/api/client', () => ({ default: { get: vi.fn(async () => ({ success: true, data: [{ id: 7, nombre: 'Ana Gestora', role: 'gestor' }] })) } }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/modules/commissions/components/RulesDialog', () => ({ default: () => <div>DIÁLOGO DE REGLAS</div> }));
vi.mock('@/shared/components/export/ExportDialog', () => ({ default: ({ open }) => (open ? <div>DIÁLOGO DE EXPORTAR</div> : null) }));

const { default: CommissionsPage } = await import('@/modules/commissions/pages/CommissionsPage');

const FILAS = [
  { id: 1, conversion_id: 11, user_id: 7, user_nombre: 'Ana Gestora', lead_nombre: 'Marta Ruiz Gómez', product_nombre: 'Máster en Psicología Infantil', importe_base: 400, pct: 10, importe_comision: 40, estado: 'pagado', fecha_pago: '2026-10-05', fecha_compra: '2026-09-12', created_at: '2026-12-05T10:00:00Z' },
  { id: 2, conversion_id: 12, user_id: 8, user_nombre: 'Bea Gestora', lead_nombre: 'Pablo Soto Ríos', product_nombre: 'Curso de Lectoescritura', importe_base: 450, pct: 8, importe_comision: 36, estado: 'pendiente', fecha_pago: null, fecha_compra: '2026-11-08', created_at: '2026-12-05T10:00:00Z' },
];
const STATS = { total: 258, pagado: 112, pendiente: 146, cantidad: 6 };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-06T10:00:00'));
  sesion.user = { id: 1, role: 'superadmin' };
  sesion.permisos = new Set(['commissions.view', 'commissions.pagar', 'commissions.reglas']);
  for (const f of Object.values(api)) f.mockReset();
  api.list.mockResolvedValue({ success: true, data: FILAS });
  api.listMine.mockResolvedValue({ success: true, data: [FILAS[0]] });
  api.stats.mockResolvedValue({ success: true, data: STATS });
  api.statsMine.mockResolvedValue({ success: true, data: { total: 40, pagado: 40, pendiente: 0, cantidad: 1 } });
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

const abrir = async () => {
  render(<MemoryRouter><CommissionsPage /></MemoryRouter>);
  await screen.findAllByText('Marta Ruiz Gómez');
};

describe('#1390 · Comisiones (admin)', () => {
  it('la cabecera: «Exportar» y «Reglas», sin «Cerrar mes» (no hay ruta en el servidor)', async () => {
    await abrir();
    expect(screen.getByRole('button', { name: /Exportar/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Reglas/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Cerrar mes/ })).toBeNull();
  });

  it('el mes elegido va al servidor, para la lista y para las tarjetas', async () => {
    await abrir();
    const rango = { from: '2026-12-01', to: '2026-12-31T23:59:59' };
    expect(api.list).toHaveBeenLastCalledWith(expect.objectContaining(rango));
    expect(api.stats).toHaveBeenLastCalledWith(expect.objectContaining(rango));
    fireEvent.click(screen.getByRole('button', { name: 'Mes anterior' }));
    await waitFor(() => expect(api.stats).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2026-11-01', to: '2026-11-30T23:59:59' })));
    fireEvent.click(screen.getByRole('button', { name: 'Todo el histórico' }));
    await waitFor(() => expect(api.list.mock.calls.at(-1)[0]).not.toHaveProperty('from'));
  });

  it('las tarjetas de ISEIE, con céntimos', async () => {
    await abrir();
    const tarjetas = screen.getByText('Total a pagar').closest('[data-recorrido="comisiones-tarjetas"]');
    expect(within(tarjetas).getByText(/146,00\s€/)).toBeTruthy();
    expect(within(tarjetas).getByText('Pagado en el periodo')).toBeTruthy();
    expect(within(tarjetas).getByText(/112,00\s€/)).toBeTruthy();
    expect(within(tarjetas).getByText('Importe medio')).toBeTruthy();
    expect(within(tarjetas).getByText(/43,00\s€/)).toBeTruthy();
  });

  it('la pestaña «Canceladas» pide las canceladas', async () => {
    await abrir();
    fireEvent.click(screen.getByRole('button', { name: /Canceladas/ }));
    await waitFor(() => expect(api.list).toHaveBeenLastCalledWith(expect.objectContaining({ estado: 'cancelado' })));
  });

  it('la columna «Venta» es la fecha de la venta, no la de la comisión', async () => {
    await abrir();
    const tabla = screen.getByRole('table');
    expect(within(tabla).getByRole('columnheader', { name: 'Venta' })).toBeTruthy();
    expect(within(tabla).getByText(/12 sept?\.? 2026/)).toBeTruthy();
    expect(within(tabla).queryByText(/05 dic\.? 2026/)).toBeNull();
  });

  it('de la venta más reciente a la más antigua (el servidor ordena por la fecha de la comisión)', async () => {
    await abrir();
    const filas = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    // Pablo (venta del 8 de noviembre) antes que Marta (12 de septiembre), aunque el servidor los mande al revés.
    expect(filas[0].textContent).toMatch(/Pablo Soto Ríos/);
    expect(filas[1].textContent).toMatch(/Marta Ruiz Gómez/);
  });

  it('el año no ocupa todo el ancho', async () => {
    await abrir();
    expect(screen.getByLabelText('Año').className).toMatch(/\bw-20\b/);
    expect(screen.getByLabelText('Año').className).not.toMatch(/\bw-full\b/);
  });

  it('pagar varias a la vez y el filtro por gestor siguen', async () => {
    await abrir();
    expect(screen.getByRole('checkbox', { name: 'Seleccionar comisión 2' })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Seleccionar comisión 1' })).toBeNull();
    await screen.findByLabelText('Filtrar por gestor');
  });

  it('«Reglas por gestor» abre el diálogo de reglas (no la pantalla de roles), y explica cómo funciona', async () => {
    await abrir();
    expect(screen.getByText('Cómo funciona')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Configurar reglas' }));
    expect(await screen.findByText('DIÁLOGO DE REGLAS')).toBeTruthy();
  });
});

describe('#1390 · Comisiones (gestora)', () => {
  it('ve las suyas, sin seleccionar ni pagar', async () => {
    sesion.user = { id: 7, role: 'gestor' };
    sesion.permisos = new Set();
    await abrir();
    expect(screen.getByText('Mis comisiones')).toBeTruthy();
    expect(api.listMine).toHaveBeenCalled();
    expect(api.list).not.toHaveBeenCalled();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('button', { name: /Pagar/ })).toBeNull();
  });
});

// QA de la #1413, ronda 5: con el servidor caído decía «Sin comisiones en el
// periodo» y «0,00 €», como si no hubiera nada que pagar.
describe('#1413 · Comisiones, si no cargan', () => {
  it('lo dice, deja reintentar y no enseña ceros', async () => {
    api.list.mockRejectedValue({ status: 500, message: 'Error interno del servidor' });
    api.stats.mockRejectedValue({ status: 500, message: 'Error interno del servidor' });
    render(<MemoryRouter><CommissionsPage /></MemoryRouter>);
    expect(await screen.findByText('No se han podido cargar las comisiones')).toBeTruthy();
    expect(screen.queryByText(/Sin comisiones/)).toBeNull();
    expect(screen.queryByText(/0,00/)).toBeNull();
    // Al reintentar, con el servidor ya bien, salen.
    api.list.mockResolvedValue({ success: true, data: FILAS });
    api.stats.mockResolvedValue({ success: true, data: STATS });
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect((await screen.findAllByText('Marta Ruiz Gómez')).length).toBeGreaterThan(0);
    expect(screen.queryByText('No se han podido cargar las comisiones')).toBeNull();
  });
});
