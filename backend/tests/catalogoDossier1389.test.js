// #1389: la lista del catálogo trae la versión del dossier ACTIVO
// de cada producto, para que la tarjeta diga «Dossier vN» o «Sin dossier».
import { describe, it, expect, vi, beforeEach } from 'vitest';

const query = vi.fn(async () => ({ rows: [] }));
vi.mock('../src/shared/config/db.js', () => ({ query: (...a) => query(...a) }));

const { findByProject } = await import('../src/modules/products/product.model.js');

describe('Lista de productos · dossier (#1389)', () => {
  beforeEach(() => query.mockClear());

  it('trae has_dossier y dossier_version de la versión activa, sin repetir filas', async () => {
    await findByProject(15);
    const sql = query.mock.calls[0][0].replace(/\s+/g, ' ');
    expect(sql).toMatch(/AS dossier_version/);
    expect(sql).toMatch(/AS has_dossier/);
    // Lateral con LIMIT 1: un producto con varias versiones sigue siendo una fila,
    // y las inactivas (las viejas, que nunca se borran) no cuentan.
    expect(sql).toMatch(/LEFT JOIN LATERAL \( SELECT d\.version FROM dossiers d WHERE d\.product_id = p\.id AND d\.active = true .*LIMIT 1 \) dv ON TRUE/);
  });

  it('también con un filtro de categoría (los parámetros no se mueven)', async () => {
    await findByProject([15, 16], { categoryId: 10 });
    const [sql, params] = query.mock.calls[0];
    expect(sql).toMatch(/has_dossier/);
    expect(params).toEqual([[15, 16], 10]);
  });

  // Con la misma fecha de alta (una importación, una semilla), sin desempate
  // cada base los devolvía en otro orden: el 360 y ISEIE no salían igual.
  it('ordena por fecha de alta y, a igual fecha, por id: siempre en el mismo orden', async () => {
    for (const includeInactive of [false, true]) {
      query.mockClear();
      await findByProject(15, { includeInactive });
      expect(query.mock.calls[0][0].replace(/\s+/g, ' ').trim()).toMatch(/ORDER BY p\.created_at DESC, p\.id DESC$/);
    }
  });
});
