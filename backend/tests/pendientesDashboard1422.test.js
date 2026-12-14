import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import pool from '../src/shared/config/db.js';
import { getTodaySummary } from '../src/modules/leads/lead.model.js';

/**
 * CRM#1422 (tanda 9c) · «Pendientes» de «Tu día de hoy» cuenta TODOS los
 * recordatorios de hoy y vencidos. La lista viene con 20 como mucho (es lo que
 * se enseña), y la tarjeta contaba la lista: con 23 pendientes decía 20.
 *
 *   npx vitest run tests/pendientesDashboard1422.test.js
 */

const MARCA = `P1422_${Date.now().toString(36)}`;
const q = (sql, params) => pool.query(sql, params).then((r) => r.rows);
const uno = (sql, params) => q(sql, params).then((r) => r[0]);
let proyecto;
let gestora;
let otra;

beforeAll(async () => {
  proyecto = await uno(
    `INSERT INTO projects (nombre, slug, webhook_api_key) VALUES ($1, $2, $3) RETURNING id`,
    [MARCA, MARCA.toLowerCase(), MARCA]
  );
  gestora = await uno(
    `INSERT INTO users (nombre, email, password_hash, role) VALUES ($1, $2, 'x', 'gestor') RETURNING id`,
    [MARCA, `g@${MARCA.toLowerCase()}.test`]
  );
  otra = await uno(
    `INSERT INTO users (nombre, email, password_hash, role) VALUES ($1, $2, 'x', 'gestor') RETURNING id`,
    [`${MARCA} otra`, `o@${MARCA.toLowerCase()}.test`]
  );
  const lead = await uno(
    `INSERT INTO leads (project_id, nombre, email, responsable_id, status, custom_fields)
     VALUES ($1, $2, $3, $4, 'nuevo', '{}') RETURNING id`,
    [proyecto.id, MARCA, `l@${MARCA.toLowerCase()}.test`, gestora.id]
  );
  const rec = (dias, completado, quien) => q(
    `INSERT INTO lead_reminders (lead_id, fecha_recordatorio, nota, completado, created_by)
     VALUES ($1, CURRENT_DATE + make_interval(days => $2::int), $3, $4, $5)`,
    [lead.id, dias, MARCA, completado, quien]
  );
  // 23 pendientes de la gestora: 12 vencidos y 11 de hoy.
  for (let i = 0; i < 12; i += 1) await rec(-1 - i, false, gestora.id);
  for (let i = 0; i < 11; i += 1) await rec(0, false, gestora.id);
  // No cuentan: hechos, de mañana y de otra persona.
  await rec(0, true, gestora.id);
  await rec(1, false, gestora.id);
  await rec(0, false, otra.id);
});

afterAll(async () => {
  if (proyecto) {
    await q('DELETE FROM lead_reminders WHERE nota = $1', [MARCA]);
    await q('DELETE FROM leads WHERE project_id = $1', [proyecto.id]);
    await q('DELETE FROM projects WHERE id = $1', [proyecto.id]);
  }
  await q('DELETE FROM users WHERE email LIKE $1', [`%@${MARCA.toLowerCase()}.test`]);
  await pool.end();
});

describe('#1422 · «Pendientes» cuenta todos los recordatorios, no solo los que se enseñan', () => {
  it('con 23 pendientes, el total es 23 y la lista trae 20', async () => {
    const r = await getTodaySummary({ userId: gestora.id, role: 'gestor', projectId: proyecto.id });
    expect(r.reminders_total).toBe(23);
    expect(r.reminders_pendientes).toHaveLength(20);
  });

  it('quien lo ve todo cuenta también los de la otra gestora', async () => {
    const r = await getTodaySummary({ userId: gestora.id, role: 'superadmin', projectId: proyecto.id });
    expect(r.reminders_total).toBe(24);
  });
});
