import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

/**
 * QA de la #1411, ronda 3: si el servidor fallaba, la ficha decía «Producto
 * no encontrado» (y el error quedaba sin recoger en la consola). Un 500 no es
 * un producto que no existe: ahora lo dice y deja reintentar. Un 404 sigue
 * siendo «no encontrado», con un enlace de vuelta al Catálogo.
 */

const api = vi.hoisted(() => ({ getProduct: vi.fn() }));
vi.mock('@/shared/hooks/useProject', () => ({ useProject: () => ({ activeProject: { id: 15, nombre: 'Campus Capturas' } }) }));
vi.mock('@/modules/products/api/products.api', async (orig) => ({ ...(await orig()), getProduct: api.getProduct }));

const { default: ProductDetailPage } = await import('@/modules/products/pages/ProductDetailPage');
const pintar = () => render(<MemoryRouter initialEntries={['/productos/7']}><Routes><Route path="/productos/:id" element={<ProductDetailPage />} /></Routes></MemoryRouter>);
const error = (status) => Object.assign(new Error(status === 404 ? 'Producto no encontrado' : 'Fallo de prueba'), { status });

beforeEach(() => api.getProduct.mockReset());

describe('ficha del producto cuando el servidor falla', () => {
  it('un 500 no es «no encontrado»: lo dice y deja reintentar', async () => {
    api.getProduct.mockRejectedValueOnce(error(500));
    pintar();
    expect(await screen.findByText('No se ha podido cargar el producto')).toBeTruthy();
    expect(screen.queryByText(/Producto no encontrado/)).toBeNull();
    api.getProduct.mockRejectedValueOnce(error(404));
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText(/Producto no encontrado/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Volver al Catálogo/ })).toBeTruthy();
  });
});
