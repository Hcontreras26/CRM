// QA de la #1411, ronda 6 (teclado): en el Catálogo, «Todas» y cada categoría
// del panel eran un <div> con clic. Con el tabulador se saltaban: sin ratón no
// se podía filtrar por categoría. Ahora son botones que dicen si están elegidos.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import ArbolDeCategorias from '@/modules/product-categories/components/ArbolDeCategorias';

afterEach(cleanup);
const NODOS = [{ id: 1, nombre: 'Psicología', productos_count: 3, children: [{ id: 2, nombre: 'Infantil', productos_count: 1, children: [] }] }];

describe('Catálogo con teclado', () => {
  it('cada categoría es un botón que dice si está elegida', () => {
    const onSelect = vi.fn();
    render(<ArbolDeCategorias nodos={NODOS} selectedId={1} onSelect={onSelect} search="" />);
    const b = screen.getByRole('button', { name: /^Psicología/ });
    expect(b.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(b);
    expect(onSelect).toHaveBeenCalledWith(null);
  });
  it('«Todas» también es un botón', () => {
    const catalogo = readFileSync('src/modules/products/pages/ProductsPage.tsx', 'utf8');
    const i = catalogo.indexOf('<span className="flex-1">Todas</span>');
    expect(catalogo.slice(i - 500, i)).toMatch(/<button\s+type="button"\s+aria-pressed=\{!selectedCat\}/);
  });
});
