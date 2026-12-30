import { describe, it, expect, beforeAll, afterAll } from 'vitest';

/**
 * #1507 · Lo que vio la QA de la #1410 en WooCommerce:
 *   1. una categoría creada a mano, aún sin productos, no se borra al importar;
 *   2. la que solo usa un producto desactivado tampoco, y el producto la conserva;
 *   3. products.subcategoria_id tiene índice (migración 373);
 *   4. no se abren dos importaciones a la vez en el mismo campus;
 *   5. GET /products/:id trae el nombre de la categoría y de la subcategoría.
 *
 *   npx vitest run tests/wooQa1507.test.js
 */

const { default: pool } = await import('../src/shared/config/db.js');
const { pruneEmptyCategories, importNow } = await import('../src/modules/woocommerce/wc.controller.js');
const wcModel = await import('../src/modules/woocommerce/wc.model.js');
const ProductModel = await import('../src/modules/products/product.model.js');

const MARCA = `Q1507${Date.now().toString(36)}`;
const q = (sql, p) => pool.query(sql, p).then((r) => r.rows);
const one = async (sql, p) => (await q(sql, p))[0];
let ISSUER; let CAMPUS;
const cat = async (nombre, source, parent = null) => (await one(
  'INSERT INTO product_categories (project_id, parent_id, nombre, source) VALUES ($1, $2, $3, $4) RETURNING id',
  [CAMPUS, parent, `${MARCA} ${nombre}`, source])).id;
const producto = async (nombre, categoria, subcategoria, active = true) => (await one(
  'INSERT INTO products (project_id, nombre, precio, categoria_id, subcategoria_id, active) VALUES ($1, $2, 100, $3, $4, $5) RETURNING id',
  [CAMPUS, `${MARCA} ${nombre}`, categoria, subcategoria, active])).id;
const existe = async (id) => Boolean(await one('SELECT 1 AS si FROM product_categories WHERE id = $1', [id]));

beforeAll(async () => {
  ISSUER = (await one('INSERT INTO invoice_issuers (razon_social, nif) VALUES ($1, $2) RETURNING id', [`${MARCA} empresa`, `B${Date.now().toString().slice(-8)}`])).id;
  CAMPUS = (await one('INSERT INTO projects (nombre, slug, webhook_api_key, sociedad_emisora_id) VALUES ($1, $2, $3, $4) RETURNING id',
    [`${MARCA} campus`, `${MARCA.toLowerCase()}-campus`, `${MARCA}-k`, ISSUER])).id;
});

afterAll(async () => {
  await q('DELETE FROM wc_import_runs WHERE project_id = $1', [CAMPUS]);
  await q('DELETE FROM products WHERE project_id = $1', [CAMPUS]);
  await q('DELETE FROM product_categories WHERE project_id = $1', [CAMPUS]);
  await q('DELETE FROM projects WHERE id = $1', [CAMPUS]);
  await q('DELETE FROM invoice_issuers WHERE id = $1', [ISSUER]);
  await pool.end();
});

describe('#1507 · la limpieza de categorías al importar', () => {
  let MANUAL; let MANUAL_HIJA; let WC_VACIA; let MENU_VACIA; let WC_INACTIVO; let WC_SUB_INACTIVO; let PADRE_WC; let DADO_DE_BAJA;
  beforeAll(async () => {
    MANUAL = await cat('Talleres (a mano)', 'manual');
    MANUAL_HIJA = await cat('Verano (a mano)', 'manual', MANUAL);
    WC_VACIA = await cat('Vacía de la tienda', 'wc');
    MENU_VACIA = await cat('Vacía del menú', 'wp_menu');
    PADRE_WC = await cat('Psicología', 'wc');
    WC_INACTIVO = await cat('Solo uno desactivado', 'wc');
    WC_SUB_INACTIVO = await cat('Sub de uno desactivado', 'wc', PADRE_WC);
    DADO_DE_BAJA = await producto('Curso dado de baja', WC_INACTIVO, WC_SUB_INACTIVO, false);
    await pruneEmptyCategories(CAMPUS);
  });

  it('1 · una categoría creada a mano, sin productos todavía, no se borra (ni su hija)', async () => {
    expect(await existe(MANUAL)).toBe(true);
    expect(await existe(MANUAL_HIJA)).toBe(true);
  });

  it('las de la tienda (WooCommerce o menú) vacías se siguen borrando', async () => {
    expect(await existe(WC_VACIA)).toBe(false);
    expect(await existe(MENU_VACIA)).toBe(false);
  });

  it('2 · la categoría y la subcategoría de un producto desactivado se quedan, y él las conserva', async () => {
    expect(await existe(WC_INACTIVO)).toBe(true);
    expect(await existe(WC_SUB_INACTIVO)).toBe(true);
    expect(await existe(PADRE_WC)).toBe(true);
    expect(await one('SELECT categoria_id, subcategoria_id FROM products WHERE id = $1', [DADO_DE_BAJA]))
      .toEqual({ categoria_id: WC_INACTIVO, subcategoria_id: WC_SUB_INACTIVO });
  });
});

describe('#1507 · índice de products.subcategoria_id', () => {
  it('3 · existe (migración 373)', async () => {
    const idx = await one(`SELECT indexdef FROM pg_indexes WHERE tablename = 'products' AND indexname = 'idx_products_subcategoria'`);
    expect(idx?.indexdef).toMatch(/\(subcategoria_id\)/);
  });
});

describe('#1507 · una sola importación a la vez por campus', () => {
  const llamarImportNow = async () => {
    const res = { body: null, json(b) { this.body = b; return this; } };
    let error = null;
    await importNow({ query: { projectId: String(CAMPUS) }, user: { userId: null } }, res, (e) => { error = e; });
    return { res, error };
  };

  beforeAll(async () => {
    await q(`INSERT INTO wc_credentials (project_id, store_url, active) VALUES ($1, 'https://tienda.invalid', true)
             ON CONFLICT (project_id) DO NOTHING`, [CAMPUS]);
  });
  afterAll(async () => {
    await q('DELETE FROM wc_credentials WHERE project_id = $1', [CAMPUS]);
  });

  it('4 · con una en marcha, startRun no abre otra; dos a la vez solo abren una', async () => {
    await q('DELETE FROM wc_import_runs WHERE project_id = $1', [CAMPUS]);
    const [a, b] = await Promise.all([wcModel.startRun(CAMPUS, null), wcModel.startRun(CAMPUS, null)]);
    expect([a, b].filter(Boolean)).toHaveLength(1);
    expect(await wcModel.startRun(CAMPUS, null)).toBeNull();
    const { n } = await one(`SELECT COUNT(*)::int AS n FROM wc_import_runs WHERE project_id = $1 AND status = 'running'`, [CAMPUS]);
    expect(n).toBe(1);
  });

  it('«Importar ahora» con una en marcha responde 409 IMPORT_RUNNING y no crea otra', async () => {
    const { res, error } = await llamarImportNow();
    expect(res.body).toBeNull();
    expect(error?.statusCode).toBe(409);
    expect(error?.code).toBe('IMPORT_RUNNING');
  });

  it('una terminada no bloquea, ni una «en marcha» abandonada hace más de 3 h', async () => {
    await q(`UPDATE wc_import_runs SET status = 'success', finished_at = NOW() WHERE project_id = $1`, [CAMPUS]);
    const nueva = await wcModel.startRun(CAMPUS, null);
    expect(nueva?.id).toBeTruthy();
    await q(`UPDATE wc_import_runs SET started_at = NOW() - INTERVAL '4 hours' WHERE id = $1`, [nueva.id]);
    expect(await wcModel.startRun(CAMPUS, null)).not.toBeNull();
  });
});

describe('#1507 · la ficha del producto', () => {
  it('5 · findById (GET /products/:id) trae categoria_nombre y subcategoria_nombre', async () => {
    const madre = await cat('Nutrición', 'manual');
    const hija = await cat('Nutrición deportiva', 'manual', madre);
    const id = await producto('Máster en Nutrición Deportiva', madre, hija);
    const p = await ProductModel.findById(id);
    expect(p.categoria_nombre).toBe(`${MARCA} Nutrición`);
    expect(p.subcategoria_nombre).toBe(`${MARCA} Nutrición deportiva`);
    const sinCategoria = await ProductModel.findById(await producto('Sin categoría', null, null));
    expect(sinCategoria.categoria_nombre).toBeNull();
    expect(sinCategoria.subcategoria_nombre).toBeNull();
  });
});
