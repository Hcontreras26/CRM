import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import pool, { query } from '../src/shared/config/db.js';
import * as avisos from '../src/modules/notifications/notifications.service.js';
import { tiposApagables } from '../src/modules/notifications/tipos.js';

/**
 * CRM#1420 · «Qué avisos quiero», contra Postgres de verdad.
 *
 * Se hace fallar el INSERT con un trigger que solo salta para la usuaria de la
 * prueba. Lo que tenía apagado antes de guardar tiene que seguir apagado: el
 * DELETE de la misma transacción se deshace. Y lo que tenga apagado de los
 * correos (`/users/mis-avisos`, misma tabla) no se toca ni cuando sale bien.
 *
 * Qué conexión usa cada sentencia lo mira avisosTransaccion1420.test.js: aquí,
 * sin carga, el pool suele devolver la misma conexión y el código de antes
 * también pasaría.
 */

const EMAIL = 'avisos-tx-1420@test.com';
const [A, B] = tiposApagables().map((t) => t.tipo);
const CORREO = 'resumen_diario'; // un aviso por correo, fuera de esta pantalla
let usuaria;

const apagados = async () => (await query(
  'SELECT aviso FROM avisos_apagados WHERE user_id = $1 ORDER BY aviso', [usuaria.id])).rows.map((r) => r.aviso);

beforeAll(async () => {
  await query(
    `INSERT INTO users (nombre, email, password_hash, role)
     VALUES ('Avisos tx 1420', $1, 'x', 'gestor') ON CONFLICT (email) DO NOTHING`, [EMAIL]);
  usuaria = (await query('SELECT id FROM users WHERE email = $1', [EMAIL])).rows[0];
});

/** Mientras dure, cualquier INSERT de esta usuaria en avisos_apagados falla. */
async function conInsertRoto(fn) {
  await query(`
    CREATE OR REPLACE FUNCTION test_1420_falla() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.user_id = ${Number(usuaria.id)} THEN
        RAISE EXCEPTION 'INSERT roto a propósito (prueba #1420)';
      END IF;
      RETURN NEW;
    END $$`);
  await query('DROP TRIGGER IF EXISTS test_1420_falla ON avisos_apagados');
  await query(`CREATE TRIGGER test_1420_falla BEFORE INSERT ON avisos_apagados
               FOR EACH ROW EXECUTE FUNCTION test_1420_falla()`);
  try { await fn(); } finally {
    await query('DROP TRIGGER IF EXISTS test_1420_falla ON avisos_apagados');
  }
}

afterAll(async () => {
  await query('DROP TRIGGER IF EXISTS test_1420_falla ON avisos_apagados');
  await query('DROP FUNCTION IF EXISTS test_1420_falla()');
  await query('DELETE FROM avisos_apagados WHERE user_id = $1', [usuaria.id]);
  await query('DELETE FROM users WHERE email = $1', [EMAIL]);
  await pool.end();
});

beforeEach(async () => {
  await query('DELETE FROM avisos_apagados WHERE user_id = $1', [usuaria.id]);
  await query(`INSERT INTO avisos_apagados (user_id, aviso) VALUES ($1, $2), ($1, $3)`, [usuaria.id, A, CORREO]);
});

describe('«Qué avisos quiero» contra la base (#1420)', () => {
  it('guarda: deja apagado lo pedido y no toca los avisos por correo', async () => {
    await avisos.guardarPreferencias(usuaria.id, [B]);
    expect(await apagados()).toEqual([B, CORREO].sort());
  });

  it('si el INSERT falla, no se pierde lo que ya estaba apagado', async () => {
    await conInsertRoto(() => expect(avisos.guardarPreferencias(usuaria.id, [B])).rejects.toThrow(/roto a propósito/));
    expect(await apagados()).toEqual([A, CORREO].sort());
  });
});
