import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * CRM#1420 · Diego, 08/12: guardar «Qué avisos quiero» como una transacción
 * de verdad, con `getClient()` y BEGIN/COMMIT/ROLLBACK en la MISMA conexión,
 * como `mergeLeads`.
 *
 * Antes cada sentencia iba con `query()` del pool, que coge la conexión que
 * esté libre: el BEGIN podía ir por una, el DELETE por otra (y quedar hecho en
 * el acto) y el ROLLBACK por una tercera, sin deshacer nada. Si el INSERT
 * fallaba, la persona se quedaba con todos sus avisos encendidos.
 *
 * Aquí la base es de mentira, a propósito: lo que se comprueba es POR DÓNDE va
 * cada sentencia, que con una base de verdad y sin carga sale bien por suerte.
 * La prueba contra Postgres está en avisosTransaccionBase1420.test.js.
 */

const db = vi.hoisted(() => ({ pool: [], cliente: null, falla: null, soltado: 0 }));
vi.mock('../src/shared/config/db.js', () => {
  const query = vi.fn(async (sql) => {
    db.pool.push(sql.trim().split(/\s+/)[0]);
    // Lo que pregunta si existe la tabla de apagados
    if (/information_schema/.test(sql)) return { rows: [{ ok: 1 }], rowCount: 1 };
    return { rows: [], rowCount: 0 };
  });
  const getClient = vi.fn(async () => {
    db.cliente = [];
    return {
      query: vi.fn(async (sql) => {
        const verbo = sql.trim().split(/\s+/)[0];
        db.cliente.push(verbo);
        if (db.falla === verbo) throw new Error(`${verbo} falla`);
        return { rows: [], rowCount: 0 };
      }),
      release: () => { db.soltado += 1; },
    };
  });
  return { query, getClient, default: { query, connect: getClient } };
});

const { guardarPreferencias } = await import('../src/modules/notifications/notifications.service.js');
const { tiposApagables } = await import('../src/modules/notifications/tipos.js');

const UNO = tiposApagables()[0].tipo;

beforeEach(() => { db.pool = []; db.cliente = null; db.falla = null; db.soltado = 0; });

describe('guardar «Qué avisos quiero» es una transacción (#1420)', () => {
  it('BEGIN, DELETE, INSERT y COMMIT van por la misma conexión, y se suelta', async () => {
    await expect(guardarPreferencias(7, [UNO])).resolves.toEqual({ apagados: [UNO] });
    expect(db.cliente).toEqual(['BEGIN', 'DELETE', 'INSERT', 'COMMIT']);
    // Por el pool suelto no va nada de la transacción.
    expect(db.pool.filter((v) => ['BEGIN', 'DELETE', 'INSERT', 'COMMIT', 'ROLLBACK'].includes(v))).toEqual([]);
    expect(db.soltado).toBe(1);
  });

  it('si falla el INSERT, ROLLBACK en esa conexión, el error sube y la conexión se suelta', async () => {
    db.falla = 'INSERT';
    await expect(guardarPreferencias(7, [UNO])).rejects.toThrow('INSERT falla');
    expect(db.cliente).toEqual(['BEGIN', 'DELETE', 'INSERT', 'ROLLBACK']);
    expect(db.soltado).toBe(1);
  });

  it('si falla el DELETE, sube ese error y la conexión se suelta igual', async () => {
    db.falla = 'DELETE';
    await expect(guardarPreferencias(7, [UNO])).rejects.toThrow('DELETE falla');
    expect(db.soltado).toBe(1);
  });

  it('sin nada apagado, no hay INSERT', async () => {
    await guardarPreferencias(7, []);
    expect(db.cliente).toEqual(['BEGIN', 'DELETE', 'COMMIT']);
  });

  it('lo que no es una lista no abre ninguna conexión', async () => {
    await expect(guardarPreferencias(7, 'x')).rejects.toMatchObject({ statusCode: 400 });
    expect(db.cliente).toBeNull();
  });
});
