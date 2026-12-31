import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * Guardar en el panel sin la migración 416 puesta (CRM#1711): se dice qué falta
 * y no se abre transacción, en vez de un 500 con el texto de la base.
 */
const db = vi.hoisted(() => ({ query: vi.fn(), getClient: vi.fn() }));
vi.mock('../src/shared/config/db.js', () => ({ ...db, default: {} }));
vi.mock('../src/modules/permissions/permissions.editar.js', () => ({ exigirQuePuedaTocarA: vi.fn(async () => {}) }));

const { guardarHerramientas } = await import('../src/modules/mcp/mcp.permisos.js');

beforeEach(() => {
  db.query.mockImplementation(async (sql) => {
    if (/to_regclass/.test(sql)) return { rows: [{ hay: false }] };
    return { rows: [{ id: 5, nombre: 'Gema', role: 'gestor', active: true }] };
  });
});

describe('sin la migración 416', () => {
  it('guardar contesta que falta, con un 409', async () => {
    await expect(guardarHerramientas(5, { listar_ventas: false }, { userId: 1, role: 'superadmin' }))
      .rejects.toMatchObject({ statusCode: 409, code: 'FALTA_MIGRACION', message: expect.stringMatching(/416/) });
    expect(db.getClient).not.toHaveBeenCalled();
  });
});
