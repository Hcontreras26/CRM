import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { query } from '../src/shared/config/db.js';
import * as Plantillas from '../src/modules/email-templates/email-templates.service.js';

/**
 * Las plantillas «De la casa» (`project_id IS NULL`, comunes a todos los
 * campus) se pueden abrir y cambiar desde cualquier campus, y no se borran.
 *
 * Desde el 15/09 (558176e5) la lista las enseña —el aviso mensual al tutor es
 * una de ellas y se creó «editable desde el CRM»—, pero el servidor seguía
 * exigiendo que la plantilla fuera del campus elegido: Preview, Editar y
 * Eliminar respondían 403 «Sin acceso», también a la superadmin (tanda 9b,
 * CRM#1421). Borrarla dejaría sin texto a todos los campus a la vez: eso no.
 *
 * Contra la base de verdad, como el resto de pruebas de plantillas.
 */

let campus;
let otroCampus;
let comun;
let deOtro;

beforeAll(async () => {
  const { rows } = await query('SELECT id FROM projects ORDER BY id LIMIT 2');
  [campus, otroCampus] = rows.map((r) => r.id);
  comun = (await query(
    `INSERT INTO email_templates (project_id, name, subject, body_html)
     VALUES (NULL, 'Prueba 1421 · común', 'Asunto común', '<p>Común</p>') RETURNING id`,
  )).rows[0].id;
  deOtro = (await query(
    `INSERT INTO email_templates (project_id, name, subject, body_html)
     VALUES ($1, 'Prueba 1421 · de otro campus', 'Asunto', '<p>De otro</p>') RETURNING id`,
    [otroCampus],
  )).rows[0].id;
});

afterAll(async () => {
  await query('DELETE FROM email_templates WHERE id = ANY($1)', [[comun, deOtro]]);
});

describe('plantillas «De la casa» (#1421)', () => {
  it('se abren desde cualquier campus', async () => {
    const t = await Plantillas.getById(comun, campus);
    expect(t.id).toBe(comun);
    expect((await Plantillas.getById(comun, otroCampus)).id).toBe(comun);
  });

  it('se pueden cambiar desde un campus', async () => {
    const t = await Plantillas.update(comun, campus, { subject: 'Asunto común cambiado' });
    expect(t.subject).toBe('Asunto común cambiado');
  });

  it('no se borran: responde 409 y la plantilla sigue', async () => {
    await expect(Plantillas.remove(comun, campus)).rejects.toMatchObject({ statusCode: 409 });
    const { rows } = await query('SELECT id FROM email_templates WHERE id = $1', [comun]);
    expect(rows).toHaveLength(1);
  });

  it('la de OTRO campus sigue cerrada: 403', async () => {
    await expect(Plantillas.getById(deOtro, campus)).rejects.toMatchObject({ statusCode: 403 });
    await expect(Plantillas.update(deOtro, campus, { subject: 'x' })).rejects.toMatchObject({ statusCode: 403 });
    await expect(Plantillas.remove(deOtro, campus)).rejects.toMatchObject({ statusCode: 403 });
  });
});
