import { describe, it, expect } from 'vitest';
import { estadoAlumnoSchema, avisoSchema } from '../src/modules/consultas/consultas.validation.js';

/**
 * El aviso `estado_alumno` TAL CUAL lo manda el plugin local_crm 1.18.1, el que ya está en
 * todos los campus (Campus-Moodle, local_crm/crm/classes/estado_alumno.php, `aviso`, con el
 * alumno de classes/aviso.php, `usuario`, y `json_encode` con JSON_UNESCAPED_UNICODE |
 * JSON_UNESCAPED_SLASHES). Producción, sin esta PR, lo pasaba por el esquema de `mensaje` y
 * contestaba 400 «expected mensaje» (4 desde ICTESS el 10/12).
 *
 * Sin base: solo el esquema. El recorrido entero (firma, ficha, motivo y campana) está en
 * suspensionesMoodle531.test.js.
 *
 *   npx vitest run tests/estadoAlumnoPlugin1181.test.js
 */

// Cuenta suspendida por el servicio web (lo que hace el impago de #1439 con local_crm_suspender).
const CUENTA_POR_WS = '{"evento":"estado_alumno","sitio":"https://campus.ejemplo.test","estado":{"cambio_id":"3f786850e387550fdab836ed7e6dc881de23001b","ambito":"cuenta","suspendido":true,"fecha":1765357020,"via":"ws"},"alumno":{"id":4821,"nombre":"Lucía Marín Pérez","email":"lucia.marin@ejemplo.test","personal":false},"curso":null}';

// Matrícula de un curso reactivada a mano desde Moodle.
const CURSO_POR_WEB = '{"evento":"estado_alumno","sitio":"https://campus.ejemplo.test","estado":{"cambio_id":"89e6c98d92887913cadf06b2adb97f26cde4849b","ambito":"curso","suspendido":false,"fecha":1765360620,"via":"web"},"alumno":{"id":4821,"nombre":"Lucía Marín Pérez","email":"lucia.marin@ejemplo.test","personal":false},"curso":{"id":57,"nombre":"Máster en Psicología Clínica · Edición 2026/27"}}';

// Curso que ya no existe en el campus: el plugin manda su id con el nombre vacío.
const CURSO_BORRADO_POR_CLI = '{"evento":"estado_alumno","sitio":"https://campus.ejemplo.test","estado":{"cambio_id":"2fb5e13419fc89246865e7a324f476ec624e8740","ambito":"curso","suspendido":true,"fecha":1765364220,"via":"cli"},"alumno":{"id":4821,"nombre":"Lucía Marín Pérez","email":"lucia.marin@ejemplo.test","personal":false},"curso":{"id":58,"nombre":""}}';

describe('#531 · el aviso estado_alumno del plugin 1.18.1, literal', () => {
  it.each([
    ['cuenta, por el servicio web', CUENTA_POR_WS],
    ['matrícula, desde Moodle', CURSO_POR_WEB],
    ['matrícula de un curso borrado, por un script', CURSO_BORRADO_POR_CLI],
  ])('lo acepta: %s', (_, cuerpo) => {
    const r = estadoAlumnoSchema.safeParse(JSON.parse(cuerpo));
    expect(r.success, JSON.stringify(r.error?.issues)).toBe(true);
  });

  it('conserva lo que usa el CRM, con sus tipos', () => {
    const { data } = estadoAlumnoSchema.safeParse(JSON.parse(CURSO_POR_WEB));
    expect(data.estado).toMatchObject({ cambio_id: '89e6c98d92887913cadf06b2adb97f26cde4849b', ambito: 'curso', suspendido: false, fecha: 1765360620, via: 'web' });
    expect(data.alumno).toMatchObject({ id: 4821, email: 'lucia.marin@ejemplo.test', personal: false });
    expect(data.curso).toMatchObject({ id: 57, nombre: 'Máster en Psicología Clínica · Edición 2026/27' });
    expect(estadoAlumnoSchema.safeParse(JSON.parse(CUENTA_POR_WS)).data.curso).toBeNull();
  });

  it('por el esquema de los mensajes no pasa: es el 400 de producción', () => {
    const r = avisoSchema.safeParse(JSON.parse(CUENTA_POR_WS));
    expect(r.success).toBe(false);
    expect(r.error.issues.map((i) => i.path.join('.'))).toContain('evento');
  });
});
