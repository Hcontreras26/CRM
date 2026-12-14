import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act, fireEvent, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  Tanda 7 de unificar pantallas (#1391) · Nueva factura y la ficha de la
  factura (la misma pantalla con ?editId=).
*/

const ctx = vi.hoisted(() => ({
  proyecto: { id: 1, nombre: 'Campus A', sociedad_emisora_id: 7 },
  proyectos: [{ id: 1, nombre: 'Campus A', sociedad_emisora_id: 7 }, { id: 2, nombre: 'Campus B', sociedad_emisora_id: 7 }],
  factura: null,
}));
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({ activeProject: ctx.proyecto, projects: ctx.proyectos, activeIssuerId: null }),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { role: 'admin' } }) }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/shared/api/client', () => ({
  default: {
    get: vi.fn((url) => Promise.resolve(url.startsWith('/products')
      ? { success: true, data: [{ id: 5, nombre: 'Máster TCC', precio: 900 }] }
      : url.startsWith('/invoices/siguiente-numero')
        ? { success: true, data: { codigo: '2026/0007', siguiente: 7, serie: 'A', huecos: [] } }
        : { success: false })),
  },
}));
vi.mock('@/modules/conversions/api/conversions.api', () => ({
  conversionsApi: { byLead: vi.fn().mockResolvedValue({ success: true, data: [] }) },
}));
vi.mock('@/modules/invoices/api/invoices.api', () => ({
  invoicesApi: {
    getConfig: vi.fn().mockResolvedValue({ success: true, data: {} }),
    listIssuers: vi.fn().mockResolvedValue({ success: true, data: [{ id: 3, razon_social: 'Campus A SL', nif: 'B1', es_default: true }] }),
    listRegimenes: vi.fn().mockResolvedValue({ success: true, data: [{ id: 9, nombre: 'España', aplica_iva: true, iva_pct: 21 }] }),
    resolveRegimen: vi.fn().mockResolvedValue({ success: false }),
    list: vi.fn().mockResolvedValue({ success: true, data: [] }),
    leadFiscalData: vi.fn().mockResolvedValue({ success: false }),
    getOne: vi.fn(() => Promise.resolve({ success: true, data: ctx.factura })),
  },
}));

import InvoiceCreatePage from '@/modules/invoices/pages/InvoiceCreatePage';
import { invoicesApi as invoicesApiMock } from '@/modules/invoices/api/invoices.api';

const FACTURA = {
  id: 599, tipo: 'factura', estado: 'emitida', numero: 4, codigo: '2026/0004', project_id: 1, issuer_id: 3,
  cliente_tipo: 'empresa', cliente_nombre: 'Empresa Ejemplo SL', cliente_nif: 'B12345678', cliente_pais: 'ES',
  iva_pct: 21, iva_incluido: false, moneda: 'EUR', fecha_emision: '2026-12-01',
  items: [{ descripcion: 'Formación a medida', cantidad: 1, precio_unitario: 12345.5 }],
};

const abrir = async (ruta = '/facturas/nueva') => {
  const r = render(<MemoryRouter initialEntries={[ruta]}><InvoiceCreatePage /></MemoryRouter>);
  await act(async () => { await new Promise((ok) => setTimeout(ok, 0)); });
  await act(async () => { await new Promise((ok) => setTimeout(ok, 0)); });
  return r;
};

describe('Nueva factura y su ficha (#1391)', () => {
  beforeEach(() => {
    ctx.proyecto = { id: 1, nombre: 'Campus A', sociedad_emisora_id: 7 };
    ctx.factura = { ...FACTURA };
  });
  afterEach(cleanup);

  // Antes salían con punto («12345.50»), y en la lista y en el PDF con coma.
  it('los importes se leen como en el resto del CRM: con coma y punto de millar', async () => {
    const { container } = await abrir('/facturas/nueva?editId=599');
    expect(screen.getByText(/Total conceptos: 12\.345,50/)).toBeTruthy();
    expect(container.textContent).not.toMatch(/12345\.50/);
  });

  // En el móvil la cabecera de columnas no sale, y los conceptos quedaban sin título.
  it('en el móvil, los conceptos llevan su título', async () => {
    await abrir();
    const titulo = screen.getByText('Conceptos');
    expect(titulo.className).toMatch(/sm:hidden/);
  });

  // Al abrir una emitida salía «El siguiente disponible es 2026/0007 — se usará
  // ese si lo dejas vacío»: no era verdad (vacío conserva el suyo) y animaba a
  // escribir un número, que la renumera y deja un hueco.
  it('al editar una emitida, la casilla enseña SU número y dice que vacío lo conserva', async () => {
    await abrir('/facturas/nueva?editId=599');
    const casilla = screen.getByLabelText('Número de esta factura');
    expect(casilla.placeholder).toBe('4');
    expect(screen.getByText(/Déjalo vacío para que lo siga siendo/).textContent).toMatch(/Esta factura es la 2026\/0004/);
    expect(screen.queryByText(/se usará ese si lo dejas vacío/)).toBeNull();
  });

  it('si le cambias el número, avisa del hueco y deja volver al suyo', async () => {
    await abrir('/facturas/nueva?editId=599');
    const casilla = screen.getByLabelText('Número de esta factura');
    fireEvent.change(casilla, { target: { value: '9' } });
    expect(screen.getByText(/su número de ahora queda como un hueco en la serie/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'dejar el suyo' }));
    expect(casilla.value).toBe('');
    expect(screen.getByText(/Déjalo vacío para que lo siga siendo/)).toBeTruthy();
  });

  // El número del borrador se pone al emitirlo: aquí la casilla no hacía nada.
  it('un borrador no enseña la casilla del número', async () => {
    ctx.factura = { ...FACTURA, estado: 'borrador', numero: null, codigo: null };
    await abrir('/facturas/nueva?editId=601');
    expect(screen.queryByLabelText(/Número de (esta )?factura/)).toBeNull();
  });

  it('en una factura nueva sigue ofreciendo el siguiente', async () => {
    await abrir();
    expect(screen.getByLabelText('Número de factura').placeholder).toBe('7');
    expect(screen.getByText(/El siguiente disponible es/).textContent).toMatch(/se usará ese si lo dejas vacío/);
  });

  // QA (#1443), ronda 1 · «×» medía 18 px y «+ añadir concepto», 16; y la «×»
  // solo se llamaba «×».
  it('quitar y añadir un concepto: con alto para el dedo y con nombre', async () => {
    await abrir();
    const quitar = screen.getByRole('button', { name: 'Quitar el concepto 1' });
    expect(quitar.className).toMatch(/min-h-8/);
    expect(screen.getByRole('button', { name: '+ añadir concepto' }).className).toMatch(/min-h-8/);
  });

  // QA (#1443), ronda 2 · al editar una factura que no existe, o con el servidor
  // caído, salía el formulario vacío con «Guardar cambios», sin decir nada.
  describe('si la factura a editar no carga', () => {
    it('una que no existe: lo dice y no enseña el formulario', async () => {
      invoicesApiMock.getOne.mockImplementationOnce(() => Promise.reject(Object.assign(new Error('Factura no encontrada'), { status: 404 })));
      await abrir('/facturas/nueva?editId=999');
      expect(screen.getByText('Esta factura no existe o ya no está.')).toBeTruthy();
      expect(screen.getByRole('link', { name: 'Volver a Facturas' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: /Guardar cambios/ })).toBeNull();
    });

    it('el servidor falla: lo dice, deja reintentar y, al volver, carga', async () => {
      invoicesApiMock.getOne.mockImplementationOnce(() => Promise.reject(Object.assign(new Error('Error interno del servidor'), { status: 500 })));
      await abrir('/facturas/nueva?editId=5');
      expect(screen.getByText('No se ha podido cargar la factura.')).toBeTruthy();
      expect(screen.queryByText(/Error interno/)).toBeNull();
      expect(screen.queryByRole('button', { name: /Guardar cambios/ })).toBeNull();
      await act(async () => { screen.getByRole('button', { name: 'Reintentar' }).click(); await new Promise((ok) => setTimeout(ok, 0)); });
      await act(async () => { await new Promise((ok) => setTimeout(ok, 0)); });
      expect(screen.getByRole('button', { name: /Guardar cambios/ })).toBeTruthy();
    });

    it('mientras carga no enseña el formulario vacío', async () => {
      let soltar;
      invoicesApiMock.getOne.mockImplementationOnce(() => new Promise((ok) => { soltar = ok; }));
      await abrir('/facturas/nueva?editId=5');
      expect(screen.getByText('Cargando la factura…')).toBeTruthy();
      expect(screen.queryByRole('button', { name: /Guardar cambios/ })).toBeNull();
      await act(async () => { soltar({ success: true, data: ctx.factura }); await new Promise((ok) => setTimeout(ok, 0)); });
      expect(screen.getByRole('button', { name: /Guardar cambios/ })).toBeTruthy();
    });
  });

  // QA (#1443), ronda 3 · «Factura / Proforma / Abono» no decía cuál estaba elegido.
  it('el tipo de documento dice cuál está elegido', async () => {
    await abrir();
    const tipo = screen.getByRole('group', { name: 'Tipo de documento' });
    expect(within(tipo).getByRole('button', { name: 'Factura' }).getAttribute('aria-pressed')).toBe('true');
    expect(within(tipo).getByRole('button', { name: 'Proforma' }).getAttribute('aria-pressed')).toBe('false');
  });

  // QA (#1443), ronda 6 · en el móvil el precio se cortaba («12500.5» se leía
  // «1250») y un subtotal de seis cifras pisaba la casilla de al lado: la fila
  // reparte 3 + 5 + 4 de 12, y la «×» sube junto al concepto. (El ancho de verdad se mide en el navegador.)
  it('el precio y el subtotal de cada concepto tienen sitio en el móvil', async () => {
    await abrir();
    const fila = screen.getByTestId('fila-concepto');
    expect(fila.className).toMatch(/grid-cols-12/);
    expect(screen.getByLabelText('Precio unitario del concepto 1').parentElement.className).toMatch(/col-span-5 sm:col-span-2/);
    expect(screen.getByLabelText('Cantidad del concepto 1').className).toMatch(/col-span-3 sm:col-span-2 max-sm:order-1/);
    expect(screen.getByLabelText('Concepto 1', { exact: true }).className).toMatch(/col-span-10 sm:col-span-5/);
  });
});
