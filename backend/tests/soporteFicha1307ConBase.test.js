import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import pool from '../src/shared/config/db.js';
import * as model from '../src/modules/soporte/soporte.model.js';

/**
 * Lo nuevo de Soporte contra Postgres de verdad (CRM#1307): los filtros y el
 * buscador de /soporte, la solución marcada en el hilo y «Lo reporta». Un mock
 * del modelo no dice nada del SQL, y aquí está lo que puede fallar: el
 * `project_id IS NULL`, el ILIKE con sus comodines y los nombres del JOIN.
 */

const CAMPUS = 1;
let ana;
let beto;
const ids = {};

beforeAll(async () => {
  const mk = async (email, nombre) => (await pool.query(
    `INSERT INTO users (nombre, email, password_hash, role, active)
     VALUES ($1, $2, 'x', 'gestor', TRUE) RETURNING id`, [nombre, email])).rows[0].id;
  ana = await mk('ana@test-soporte1307.com', 'Ana 1307');
  beto = await mk('beto@test-soporte1307.com', 'Beto 1307');

  ids.conCampus = (await model.crear({
    abiertoPor: ana, projectId: CAMPUS, kind: 'bug', severity: 'medium',
    title: '[1307] Stripe no sincroniza', description: 'Sale un 100% de error',
  })).id;
  ids.general = (await model.crear({
    abiertoPor: ana, apuntadoPor: beto, projectId: null, kind: 'feature', severity: 'low',
    title: '[1307] Mejora general', description: null,
  })).id;
});

afterAll(async () => {
  await pool.query('DELETE FROM tickets WHERE titulo LIKE $1', ['[1307]%']);
  await pool.query('DELETE FROM user_projects WHERE user_id IN (SELECT id FROM users WHERE email LIKE $1)', ['%@test-soporte1307.com']);
  await pool.query('DELETE FROM users WHERE email LIKE $1', ['%@test-soporte1307.com']);
  await pool.end();
});

const titulos = async (f) => (await model.listar({ limit: 200, ...f })).tickets
  .map((t) => t.title).filter((t) => t.startsWith('[1307]')).sort();

describe('filtros y buscador', () => {
  it('«General (sin campus)» trae solo los que no tienen campus', async () => {
    expect(await titulos({ sinCampus: true })).toEqual(['[1307] Mejora general']);
  });

  it('un campus gana a «sin campus»', async () => {
    expect(await titulos({ projectId: CAMPUS, sinCampus: true })).toEqual(['[1307] Stripe no sincroniza']);
  });

  it('por quién lo abrió', async () => {
    expect(await titulos({ abiertoPor: ana })).toHaveLength(2);
    expect(await titulos({ abiertoPor: beto })).toEqual([]);
  });

  it('el buscador mira título y descripción, sin distinguir mayúsculas', async () => {
    expect(await titulos({ q: 'stripe' })).toEqual(['[1307] Stripe no sincroniza']);
    expect(await titulos({ q: 'DE ERROR' })).toEqual(['[1307] Stripe no sincroniza']);
  });

  it('un % del buscador es un % y no un comodín', async () => {
    expect(await titulos({ q: '100%' })).toEqual(['[1307] Stripe no sincroniza']);
    expect(await titulos({ q: '%general' })).toEqual([]);
  });

  it('por el número del ticket, con o sin #', async () => {
    expect(await titulos({ q: `#${ids.general}` })).toEqual(['[1307] Mejora general']);
    expect(await titulos({ q: String(ids.general) })).toEqual(['[1307] Mejora general']);
  });

  it('el total cuenta lo mismo que la lista filtrada', async () => {
    const r = await model.listar({ q: '[1307]', limit: 200 });
    expect(r.total).toBe(r.tickets.length);
  });
});

describe('«Lo reporta»', () => {
  it('el ticket es de quien lo reporta y dice quién lo apuntó', async () => {
    const t = await model.porId(ids.general);
    expect(t.autorId).toBe(ana);
    expect(t.autor).toBe('Ana 1307');
    expect(t.apuntadoPorId).toBe(beto);
    expect(t.apuntadoPor).toBe('Beto 1307');
  });

  it('quien lo apuntó lo sigue viendo en su lista, aunque no sea suyo ni de su campus', async () => {
    expect(await titulos({ alcance: { userId: beto, projectIds: [] } })).toEqual(['[1307] Mejora general']);
  });

  it('el adjunto sabe quién lo apuntó (decide la descarga)', async () => {
    const { rows } = await pool.query(
      `INSERT INTO ticket_adjuntos (ticket_id, nombre, clave, mime, bytes, subido_por)
       VALUES ($1, 'x.png', 'tickets/x.png', 'image/png', 1, $2) RETURNING id`, [ids.general, beto]);
    const a = await model.adjuntoPorId(rows[0].id);
    expect(a.apuntado_por).toBe(beto);
    expect(a.abierto_por).toBe(ana);
  });

  it('uno apuntado por la misma persona no dice nada', async () => {
    const t = await model.porId(ids.conCampus);
    expect(t.apuntadoPor).toBeNull();
  });

  it('personas() trae a las activas; con campus, solo las de esos campus (#1315)', async () => {
    await pool.query(
      `INSERT INTO user_projects (user_id, project_id, active) VALUES ($1, $2, TRUE)
       ON CONFLICT DO NOTHING`, [ana, CAMPUS]);
    const lista = await model.personas();
    expect(lista.find((p) => p.id === ana)).toEqual({ id: ana, nombre: 'Ana 1307' });
    const delCampus = (await model.personas([CAMPUS])).map((p) => p.id);
    expect(delCampus).toContain(ana);
    expect(delCampus).not.toContain(beto); // sin campus: fuera del alcance de un admin
    expect(await model.personaAlAlcance(beto, [CAMPUS])).toBe(false);
    expect(await model.personaAlAlcance(beto, null)).toBe(true);
    expect(await model.personaAlAlcance(ana, [-1])).toBe(false);
    await pool.query('UPDATE users SET active = FALSE WHERE id = $1', [beto]);
    expect(await model.personaAlAlcance(beto, null)).toBe(false); // una baja no vale
    await pool.query('UPDATE users SET active = TRUE WHERE id = $1', [beto]);
  });
});

describe('la solución en el hilo', () => {
  it('se guarda marcada, cuenta como primera respuesta y sale en mensajesDe', async () => {
    await model.responder(ids.conCampus, beto, 'Pregunta normal', false);
    await model.responder(ids.conCampus, beto, 'Era la clave de Stripe', false, { esSolucion: true });
    const hilo = await model.mensajesDe(ids.conCampus);
    expect(hilo.map((m) => [m.body, m.esSolucion])).toEqual([
      ['Pregunta normal', false],
      ['Era la clave de Stripe', true],
    ]);
    const t = await model.porId(ids.conCampus);
    expect(t.primeraRespuestaAt).not.toBeNull();
  });
});

describe('resolver con su solución, todo o nada (#1315)', () => {
  it('guarda la solución y cambia el estado a la vez', async () => {
    const t = await model.cambiarEstadoConSolucion(ids.general, beto, 'resolved', 'Hecho en la 2.6');
    expect(t.status).toBe('resolved');
    expect(t.cerradoAt).not.toBeNull();
    const hilo = await model.mensajesDe(ids.general);
    expect(hilo.filter((m) => m.esSolucion).map((m) => m.body)).toEqual(['Hecho en la 2.6']);
    expect(await model.tieneSolucion(ids.general)).toBe(true);
    expect(await model.tieneSolucion(ids.conCampus + 999999)).toBe(false);
  });

  it('si falla una de las dos escrituras, no queda ninguna', async () => {
    const antes = await model.porId(ids.conCampus);
    const nHilo = (await model.mensajesDe(ids.conCampus)).length;
    // El estado se escribe bien y el mensaje revienta (un autor que no existe,
    // clave foránea): el estado tampoco se queda.
    await expect(model.cambiarEstadoConSolucion(ids.conCampus, 2147483000, 'resolved', 'No debe quedar'))
      .rejects.toThrow();
    expect((await model.mensajesDe(ids.conCampus)).length).toBe(nHilo);
    expect((await model.porId(ids.conCampus)).status).toBe(antes.status);
  });

  it('un ticket que no existe: null y sin mensaje', async () => {
    expect(await model.cambiarEstadoConSolucion(2147483000, beto, 'resolved', 'x')).toBeNull();
  });
});
