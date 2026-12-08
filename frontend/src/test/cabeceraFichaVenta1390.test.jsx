import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

/**
 * #1390 · La cabecera de la ficha de la venta: el nombre del cliente lleva a su
 * ficha, y sobra el botón «Ficha del cliente». Con cuatro botones caían en dos
 * filas a 1280 px y el nombre se cortaba.
 */

const venta = vi.hoisted(() => ({ actual: null }));
vi.mock('@/shared/api/client', () => ({ APP_BASE_URL: '', API_BASE_URL: '/api', default: { get: vi.fn(async () => ({ success: true, data: venta.actual })) } }));
// El botón del recorrido, sin el recorrido de verdad: aquí solo importa dónde va.
vi.mock('@/shared/components/ui/VerRecorrido', () => ({ default: () => <button type="button">Ver recorrido</button> }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/modules/sales/components/RepartoVentaCard', () => ({ default: () => null }));
vi.mock('@/shared/lib/linksPago', async (original) => ({ ...(await original()), useLinksPagoEncendidos: () => false }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => false, llevaEquipo: false }) }));

const { default: SaleDetailPage } = await import('@/modules/sales/pages/SaleDetailPage');

afterEach(cleanup);

describe('#1390 · Ficha de la venta, la cabecera', () => {
  it('el nombre del cliente es el enlace a su ficha; no hay botón «Ficha del cliente»', async () => {
    venta.actual = {
      id: 552, lead_id: 3, producto_contratado: 'Curso', importe_total: 430, importe_pagado: 0, importe_pendiente: 430,
      fecha_conversion: '2026-10-12', fecha_compromiso_pago: null, metodo_pago: 'tarjeta', notas_pago: null,
      lead_nombre: 'Marta Ruiz Gómez', lead_email: 'm@test.com', proyecto_nombre: 'Campus', payments: [], installments: [], items: [],
    };
    render(
      <MemoryRouter initialEntries={['/finanzas/ventas/552']}>
        <Routes><Route path="/finanzas/ventas/:id" element={<SaleDetailPage />} /></Routes>
      </MemoryRouter>,
    );
    const titulo = await screen.findByRole('heading', { name: 'Marta Ruiz Gómez' });
    const enlace = titulo.querySelector('a');
    expect(enlace).toBeTruthy();
    expect(enlace.getAttribute('href')).toMatch(/\/(prospectos|leads)\/3$/);
    // Si la barra corta el nombre, sale entero al pasar el ratón.
    expect(enlace.getAttribute('title')).toBe('Abrir la ficha de Marta Ruiz Gómez');
    expect(screen.queryByRole('button', { name: /Ficha del cliente/ })).toBeNull();
    // Los botones de la cabecera, en una fila: su contenedor no salta de línea.
    const recorrido = screen.getByRole('button', { name: /Ver recorrido/ });
    expect(recorrido.parentElement.className).not.toMatch(/(^|\s)flex-wrap/) /* en el móvil sí parten (max-sm:flex-wrap, QA #1413) */;
  });
});
