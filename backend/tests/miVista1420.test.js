import {
  describe, it, expect, vi, beforeEach,
} from 'vitest';

/**
 * CRM#1420 · «Mi vista» de verdad (Diego, 08/12).
 *
 * Lo que cada uno escondía en Preferencias › Mi vista se guardaba y no hacía
 * nada: /auth/me no lo mandaba entero, el menú y el Dashboard no lo leían, y
 * el catálogo hablaba de pantallas que no existen. Aquí se fija el servidor:
 *   · /auth/me manda las rutas del menú que no se pintan y los bloques del
 *     Dashboard que sí, con lo del rol aparte (para el candado de «Mi vista»);
 *   · lo guardado en «Mi vista» va a la fila global, aunque llegue un campus;
 *   · los ids viejos («documents», «stats_global»...) no cuentan.
 *
 * Sin base: `query` es de mentira.
 *   npx vitest run tests/miVista1420.test.js
 */

const db = vi.hoisted(() => ({ filaGlobal: null, llamadas: [] }));

vi.mock('../src/shared/config/db.js', () => {
  const query = vi.fn(async (sql, params) => {
    db.llamadas.push({ sql, params });
    if (/FROM user_views WHERE user_id = \$1 AND project_id IS NULL/.test(sql)) {
      return { rows: db.filaGlobal ? [db.filaGlobal] : [] };
    }
    if (/INSERT INTO user_views/.test(sql)) return { rows: [{ user_id: params[0], project_id: params[1] }] };
    return { rows: [] };
  });
  return { default: { query }, query, getClient: vi.fn() };
});

const { resolveUserView } = await import('../src/modules/permissions/permissions.service.js');
const { setViews } = await import('../src/modules/users/user.views.controller.js');
const { SIDEBAR_ITEMS_CATALOG, DASHBOARD_WIDGETS_CATALOG } = await import('../src/modules/permissions/role-views.defaults.js');

const TODOS = DASHBOARD_WIDGETS_CATALOG.map((w) => w.id);

beforeEach(() => { db.filaGlobal = null; db.llamadas = []; });

describe('/auth/me: la vista que usa la pantalla (#1420)', () => {
  it('una gestora sin preferencias: lo del rol, y todos los bloques', async () => {
    const v = await resolveUserView(5, 'gestor', null);
    expect(v.rutas_escondidas).toContain('/informes');
    expect(v.rutas_escondidas).not.toContain('/clientes');
    expect(v.dashboard_widgets).toEqual(TODOS);
    expect(v.del_rol.hidden_sidebar_items).toContain('reports');
    expect(v.catalogo.sidebar_items.map((i) => i.id)).toContain('clients');
  });

  it('si la gestora se esconde «Clientes», su entrada sale en las rutas escondidas', async () => {
    db.filaGlobal = { hidden_sidebar_items: ['clients'], dashboard_widgets: [] };
    const v = await resolveUserView(5, 'gestor', null);
    expect(v.rutas_escondidas).toContain('/clientes');
    // Y lo del rol sigue: lo suyo se SUMA, no lo sustituye.
    expect(v.rutas_escondidas).toContain('/informes');
    // El candado de «Mi vista» es solo lo del rol.
    expect(v.del_rol.hidden_sidebar_items).not.toContain('clients');
  });

  it('lee la fila global, no la de un campus', async () => {
    await resolveUserView(5, 'gestor', null);
    const lectura = db.llamadas.find((l) => /FROM user_views/.test(l.sql));
    expect(lectura.sql).toMatch(/project_id IS NULL/);
  });

  it('los bloques elegidos mandan, y en el orden del catálogo no hace falta', async () => {
    db.filaGlobal = { hidden_sidebar_items: [], dashboard_widgets: ['embudo', 'como_voy'] };
    const v = await resolveUserView(5, 'admin', null);
    expect(v.dashboard_widgets).toEqual(['embudo', 'como_voy']);
    expect(v.del_rol.dashboard_widgets).toEqual(TODOS);
  });

  it('lo guardado con ids viejos no cuenta: ni esconde nada ni deja el Dashboard vacío', async () => {
    db.filaGlobal = { hidden_sidebar_items: ['documents', 'users'], dashboard_widgets: ['stats_global', 'leads_today'] };
    const v = await resolveUserView(5, 'admin', null);
    expect(v.hidden_sidebar_items).toEqual([]);
    expect(v.rutas_escondidas).toEqual([]);
    expect(v.dashboard_widgets).toEqual(TODOS);
  });

  it('un rol sin vista propia (tutora) no esconde nada: ya no cae en la de la gestora', async () => {
    const v = await resolveUserView(9, 'tutor', null);
    expect(v.rutas_escondidas).toEqual([]);
    expect(v.dashboard_widgets).toEqual(TODOS);
  });

  it('el catálogo ya no lista pantallas que no existen', () => {
    const nombres = SIDEBAR_ITEMS_CATALOG.map((i) => i.label);
    expect(nombres).not.toContain('Contabilidad');
    expect(nombres).not.toContain('Documentos');
    expect(nombres).not.toContain('Usuarios');
    for (const it of SIDEBAR_ITEMS_CATALOG) expect(it.rutas.length).toBeGreaterThan(0);
  });
});

describe('PATCH /users/:id/views: «Mi vista» va a la fila global (#1420)', () => {
  async function patch(body) {
    let cuerpo; let fallo;
    await setViews(
      { params: { id: '5' }, body, user: { userId: 5, role: 'gestor' } },
      { json: (b) => { cuerpo = b; } },
      (err) => { fallo = err; },
    );
    return { cuerpo, fallo };
  }

  it('lo escondido se guarda sin campus aunque llegue uno', async () => {
    const { fallo } = await patch({ hidden_sidebar_items: ['clients'], projectId: 3 });
    expect(fallo).toBeUndefined();
    const inserts = db.llamadas.filter((l) => /INSERT INTO user_views/.test(l.sql));
    expect(inserts).toHaveLength(1);
    expect(inserts[0].params[1]).toBeNull();
    expect(inserts[0].params[2]).toEqual(['clients']);
  });

  it('el resto de preferencias sigue yendo al campus', async () => {
    await patch({ table_density: 'compact', projectId: 3 });
    const inserts = db.llamadas.filter((l) => /INSERT INTO user_views/.test(l.sql));
    expect(inserts).toHaveLength(1);
    expect(inserts[0].params[1]).toBe(3);
  });

  it('una lista que no es de textos se rechaza con 400', async () => {
    const { fallo } = await patch({ hidden_sidebar_items: 'clients' });
    expect(fallo.statusCode).toBe(400);
  });
});
