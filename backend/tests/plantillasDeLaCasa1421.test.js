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

  // Revisión de Diego (14/12): guardar una común desde un campus cambia la de
  // todos. Solo con `email_templates.comunes` (de serie, solo superadmin).
  it('sin el permiso de las comunes, guardarla responde 403 y no cambia nada', async () => {
    await expect(Plantillas.update(comun, campus, { subject: 'No debería entrar' }))
      .rejects.toMatchObject({ statusCode: 403, code: 'PLANTILLA_COMUN' });
    await expect(Plantillas.update(comun, campus, { active: false }))
      .rejects.toMatchObject({ statusCode: 403, code: 'PLANTILLA_COMUN' });
    const { rows } = await query('SELECT subject, active FROM email_templates WHERE id = $1', [comun]);
    expect(rows[0]).toEqual({ subject: 'Asunto común', active: true });
  });

  it('con el permiso de las comunes, se puede cambiar desde un campus', async () => {
    const t = await Plantillas.update(comun, campus, { subject: 'Asunto común cambiado' }, { puedeComunes: true });
    expect(t.subject).toBe('Asunto común cambiado');
  });

  it('las del propio campus no piden ese permiso', async () => {
    const t = await Plantillas.update(deOtro, otroCampus, { subject: 'Asunto del campus' });
    expect(t.subject).toBe('Asunto del campus');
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
