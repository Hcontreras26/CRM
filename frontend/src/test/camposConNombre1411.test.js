// QA de la #1411, ronda 1: buscadores, el filtro de origen y los campos de
// WooCommerce solo tenían el texto de ejemplo, que no es un nombre (y en la
// clave secreta guardada el ejemplo dice «(sin cambios…)», que no dice qué campo es).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const leer = (f) => readFileSync(`src/modules/${f}`, 'utf8');
const catalogo = leer('products/pages/ProductsPage.tsx');
const arbol = leer('product-categories/pages/CategoriesTreePage.tsx');
const woo = leer('woocommerce/pages/WooCommercePage.tsx');

describe('los campos de Productos tienen nombre', () => {
  it('Catálogo: los dos buscadores', () => {
    expect(catalogo).toMatch(/aria-label="Buscar categoría"/);
    expect(catalogo).toMatch(/aria-label="Buscar producto"/);
  });
  it('Árbol de categorías: buscador y filtro de origen', () => {
    expect(arbol).toMatch(/aria-label="Buscar categoría"/);
    expect(arbol).toMatch(/aria-label="Origen de la categoría"/);
  });
  // Las credenciales llevan desde la #1409 su <label> visible («Dirección de la
  // tienda», «Clave de cliente»…), que les da el nombre: lo prueba
  // wooCredencialesCampus.test.jsx. Aquí queda la vista previa.
  it('WooCommerce: vista previa', () => {
    expect(woo).toContain('aria-label="URL de un producto para previsualizar"');
  });
});
