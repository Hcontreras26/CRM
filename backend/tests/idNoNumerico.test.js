import { describe, it, expect, vi, beforeEach } from 'vitest';

// Salió en la QA de la #1411 (ronda 4, la API a mano):
// - Una gestora que pedía cualquier pantalla de campus con `?projectId=abc` se
//   quedaba esperando para siempre: PostgreSQL rechaza 'abc' como entero, el
//   middleware es async sin recoger el error y Express 4 no contesta nunca.
//   Al superadmin le pasaba NaN a la ruta.

vi.mock('../src/shared/config/db.js', () => ({ getClient: vi.fn(), query: vi.fn() }));
const { query } = await import('../src/shared/config/db.js');
const { projectAccess } = await import('../src/shared/middleware/projectAccess.js');

const pasar = async (fn, req) => {
  const next = vi.fn();
  // Si el middleware se queda colgado, la prueba lo dice en vez de esperar sin fin.
  await Promise.race([fn(req, { json: vi.fn(), status: vi.fn().mockReturnThis() }, next), new Promise((r) => setTimeout(r, 500))]);
  return next;
};

beforeEach(() => {
  query.mockReset();
  // Como PostgreSQL: un texto que no es número, en una columna entera, se rechaza.
  query.mockImplementation(async (_sql, params) => {
    if (params.some((p) => typeof p === 'string' && !/^-?\d+$/.test(p))) throw new Error('invalid input syntax for type integer: "abc"');
    return { rows: [{ '?column?': 1 }] };
  });
});

describe('projectAccess con un campus que no es un número', () => {
  for (const projectId of ['abc', '-1', '0', '1.5', '12abc', ' ']) {
    for (const role of ['gestor', 'superadmin']) {
      it(`${role} con projectId «${projectId}» recibe 400 y no se consulta la base`, async () => {
        const req = { query: { projectId }, params: {}, body: {}, user: { userId: 7, role } };
        const next = await pasar(projectAccess, req);
        expect(next).toHaveBeenCalledTimes(1);
        expect(next.mock.calls[0][0]).toMatchObject({ statusCode: 400, code: 'INVALID_ID' });
        expect(query).not.toHaveBeenCalled();
      });
    }
  }

  it('si la base falla, el error llega al manejador en vez de dejar la petición colgada', async () => {
    query.mockRejectedValue(new Error('la base no responde'));
    const next = await pasar(projectAccess, { query: { projectId: '15' }, params: {}, body: {}, user: { userId: 7, role: 'gestor' } });
    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0].message).toBe('la base no responde');
  });

  it('un campus bueno sigue pasando, como número', async () => {
    const req = { query: { projectId: '15' }, params: {}, body: {}, user: { userId: 7, role: 'gestor' } };
    const next = await pasar(projectAccess, req);
    expect(next).toHaveBeenCalledWith();
    expect(req.projectId).toBe(15);
  });
});
