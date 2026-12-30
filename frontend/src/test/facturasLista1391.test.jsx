// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, cleanup, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * #1391 · Facturas, la lista. La misma prueba en el 360 y en ISEIE:
 *   · la cabecera en una fila: el vídeo del tutorial pasa a «Ver cómo funciona» y
 *     «Facturación automática» y «Configuración», en el mismo menú;
 *   · «Configuración», solo a quien tiene `facturas.configurar` (a la gestora le
 *     salía y la pantalla la echaba);
 *   · el pie dice que los borradores no cuentan en «Total facturas» (6 arriba,
 *     «7 facturas» abajo);
 *   · «No es la última de su serie» ya no manda pedir a administración lo que el
 *     botón de al lado (Anular) deja hacer: dice que no se puede devolver a la cola;
 *   · los filtros llevan los atajos de periodo (ISEIE no los tenía).
 */

const get = vi.hoisted(() => vi.fn());
const sesion = vi.hoisted(() => ({
  user: { id: 6, role: 'admin', lleva_equipo: false },
  permissions: { '*': true },
  alcanceComercial: null,
  projects: [{ id: 1, nombre: 'Campus A' }],
}));
vi.mock('@/shared/api/client', () => ({
  default: { get, post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() },
  API_BASE_URL: '/api', APP_BASE_URL: '',
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => sesion }));
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({
    activeProject: { id: 1, nombre: 'Campus A', sociedad_emisora_id: null },
    activeIssuer: null, activeIssuerId: null,
    projects: [{ id: 1, nombre: 'Campus A' }],
    switchProject: vi.fn(), switchIssuer: vi.fn(),
  }),
}));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/modules/invoices/components/FacturacionAlDiaCard', () => ({ default: () => null }));
vi.mock('@/modules/invoices/components/AvisoHuecosFacturas', () => ({ default: () => null }));

const { default: InvoicesPage } = await import('@/modules/invoices/pages/InvoicesPage');

const esperar = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });
const BORRADOR = {
  id: 8, tipo: 'normal', estado: 'borrador', codigo: null, numero: null, serie: 'A', ano: 2026,
  cliente_nombre: 'Diego Navas', total: 500, fecha_emision: '2026-12-03', project_id: 1, conversion_id: 9, moneda: 'EUR', items: [],
};
const EMITIDA = {
  id: 2, tipo: 'normal', estado: 'emitida', codigo: '2026/0002', numero: 2, serie: 'A', ano: 2026,
  cliente_nombre: 'Jorge Pérez', cliente_nif: 'X', cliente_direccion: 'Calle', cliente_ciudad: 'Madrid', cliente_cp: '28001', cliente_pais: 'España',
  total: 300, fecha_emision: '2026-10-05', project_id: 1, conversion_id: 10, moneda: 'EUR', items: [],
  es_ultima_de_serie: false,
};

afterEach(cleanup);
beforeEach(() => {
  sesion.permissions = { '*': true };
  get.mockReset();
  get.mockImplementation((url) => {
    if (url.startsWith('/invoices/stats')) return Promise.resolve({ success: true, data: { total: 1, borradores: 1 } });
    if (/^\/invoices(\?|$)/.test(url)) {
      return Promise.resolve({ success: true, data: [BORRADOR, EMITIDA], pagination: { total: 2, page: 1, limit: 50, totalPages: 1 } });
    }
    return Promise.resolve({ success: true, data: [] });
  });
});

const pintar = async () => {
  render(<MemoryRouter><InvoicesPage /></MemoryRouter>);
  await esperar(); await esperar();
  expect(screen.getByText('Jorge Pérez')).toBeTruthy();
};

describe('#1391 · Facturas, la lista', () => {
  it('el vídeo va en el menú «Ver cómo funciona», no como botón suelto', async () => {
    await pintar();
    const nueva = screen.getByRole('link', { name: /Nueva factura/ });
    expect(screen.queryByRole('button', { name: /tutorial/i })).toBeNull();
    const menu = screen.getByRole('menu', { name: 'Más acciones' });
    expect(within(menu).getByRole('menuitem', { name: /Vídeo tutorial/ })).toBeTruthy();
    // Las otras pantallas de Facturas, en el mismo menú: a la vista solo queda «Nueva factura».
    expect(nueva).toBeTruthy();
    expect(within(menu).getByRole('menuitem', { name: /Facturación automática/ }).getAttribute('href')).toMatch(/automatica$/);
    expect(within(menu).getByRole('menuitem', { name: /Configuración/ }).getAttribute('href')).toMatch(/configuracion$/);
  });

  it('«Configuración», solo con `facturas.configurar`', async () => {
    await pintar();
    expect(screen.getByRole('menuitem', { name: /Configuración/ })).toBeTruthy();
    cleanup();
    sesion.permissions = { 'facturas.view': true, 'facturas.create': true, 'facturas.emitir': true };
    await pintar();
    expect(screen.queryByRole('menuitem', { name: /Configuración/ })).toBeNull();
  });

  it('el pie dice que los borradores no cuentan en el total', async () => {
    await pintar();
    expect(screen.getByText('2 en la lista · 1 borrador sin numerar, fuera del total')).toBeTruthy();
  });

  it('una que no es la última de su serie: «no se puede devolver a la cola», sin mandar a administración', async () => {
    await pintar();
    expect(screen.getByText(/No se puede devolver a la cola: no es la última de su serie\./)).toBeTruthy();
    expect(screen.queryByText(/pide a administración que la anule/)).toBeNull();
  });

  it('los filtros llevan los atajos de periodo', async () => {
    await pintar();
    const periodo = screen.getByRole('combobox', { name: 'Periodo' });
    expect(within(periodo).getAllByRole('option').map((o) => o.textContent)).toEqual([
      'Cualquier fecha', 'Hoy', 'Ayer', 'Esta semana', 'Semana pasada', 'Este mes', 'Mes pasado', 'Elegir fechas',
    ]);
    get.mockClear();
    fireEvent.change(periodo, { target: { value: 'hoy' } });
    await esperar(); await esperar();
    expect(periodo.value).toBe('hoy');
    expect(get.mock.calls.some(([u]) => /^\/invoices\?.*from=\d{4}-\d{2}-\d{2}/.test(u))).toBe(true);
  });

  // QA (#1443), ronda 1 · a 375 px los botones de una fila se apilaban en una
  // columna de 100 px y cada factura ocupaba 270 px de alto; y los enlaces y
  // «sin entregar» medían 20 px, poco para el dedo.
  it('en el móvil: las acciones no se apilan y lo que se pulsa tiene alto para el dedo', async () => {
    await pintar();
    const fila = screen.getByText('Jorge Pérez').closest('tr');
    expect(fila.className).toMatch(/max-sm:grid /);
    // En la fila, solo «Ver», lo pendiente y el «⋮»: lo demás va dentro del menú.
    expect(within(fila.lastElementChild).getAllByRole('button').length).toBeLessThanOrEqual(3);
    expect(screen.getAllByRole('button', { name: /Sin entregar/ })[0].className).toMatch(/min-h-7/);
  });

  // QA (#1443), ronda 3 · con un lector de pantalla los filtros no tenían nombre
  // («cuadro de edición», «fecha») y las pestañas no decían cuál estaba elegida.
  it('los filtros tienen nombre y las pestañas dicen cuál está elegida', async () => {
    await pintar();
    expect(screen.getByRole('textbox', { name: 'Buscar factura' })).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Estado' })).toBeTruthy();
    // Las dos casillas salen al pedir «Elegir fechas».
    expect(screen.queryByLabelText('Desde')).toBeNull();
    fireEvent.change(screen.getByRole('combobox', { name: 'Periodo' }), { target: { value: 'fechas' } });
    expect(screen.getByLabelText('Desde').getAttribute('type')).toBe('date');
    expect(screen.getByLabelText('Hasta').getAttribute('type')).toBe('date');
    const pestanas = screen.getByRole('tablist', { name: 'Tipo de documento' });
    expect(within(pestanas).getByRole('tab', { name: /Facturas/ }).getAttribute('aria-selected')).toBe('true');
    expect(within(pestanas).getByRole('tab', { name: /Proformas/ }).getAttribute('aria-selected')).toBe('false');
  });

  // QA (#1443), ronda 4 · si el servidor fallaba al pedir la lista, la pantalla
  // decía «Sin facturas todavía»: a quien factura le decía que no había nada.
  it('si la lista no carga, lo dice y deja reintentar; no dice que no hay facturas', async () => {
    let fallar = true;
    get.mockImplementation((url) => {
      if (/^\/invoices(\?|$)/.test(url)) {
        return fallar
          ? Promise.reject(new Error('Fallo de prueba'))
          : Promise.resolve({ success: true, data: [EMITIDA], pagination: { total: 1, page: 1, limit: 50, totalPages: 1 } });
      }
      return Promise.resolve({ success: true, data: [] });
    });
    render(<MemoryRouter><InvoicesPage /></MemoryRouter>);
    await esperar(); await esperar();
    expect(screen.getByText('No se han podido cargar las facturas')).toBeTruthy();
    expect(screen.queryByText('Sin facturas todavía')).toBeNull();
    fallar = false;
    await act(async () => { screen.getByRole('button', { name: 'Reintentar' }).click(); });
    await esperar(); await esperar();
    expect(screen.getByText('Jorge Pérez')).toBeTruthy();
    expect(screen.queryByText('No se han podido cargar las facturas')).toBeNull();
  });

  it('si solo fallan los totales, la lista sale igual', async () => {
    get.mockImplementation((url) => {
      if (url.startsWith('/invoices/stats')) return Promise.reject(new Error('Fallo de prueba'));
      if (/^\/invoices(\?|$)/.test(url)) {
        return Promise.resolve({ success: true, data: [EMITIDA], pagination: { total: 1, page: 1, limit: 50, totalPages: 1 } });
      }
      return Promise.resolve({ success: true, data: [] });
    });
    render(<MemoryRouter><InvoicesPage /></MemoryRouter>);
    await esperar(); await esperar();
    expect(screen.getByText('Jorge Pérez')).toBeTruthy();
  });

  // QA (#1443), ronda 6 · a 375 px «1735,60 €» ya rozaba el borde de su tarjeta
  // y a 320 px se salía. (El ancho de verdad se mide en el navegador.)
  it('en el móvil las cifras de las tarjetas bajan de tamaño y pueden partir de línea', async () => {
    await pintar();
    const c = screen.getByTestId('facturas-totales').className;
    expect(c).toMatch(/max-sm:\[&_\.text-xl\]:text-lg/);
    expect(c).toMatch(/overflow-wrap:anywhere/);
  });
});
