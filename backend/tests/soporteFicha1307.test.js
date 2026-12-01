import { describe, it, expect, vi, beforeEach } from 'vitest';

/**
 * Soporte: responder, resolver con su solución y «Lo reporta» (CRM#1307).
 *
 * Diego, 01/12: esa noche hubo que apuntar cuatro tickets resueltos y la
 * solución acabó escrita dentro de la descripción; el de Ángel José salió
 * abierto por Diego. Lo que se fija aquí:
 *
 *   - PASAR A «RESUELTO» PIDE LA SOLUCIÓN, y se guarda como mensaje del ticket
 *     marcado como solución. Uno que ya estaba resuelto no la vuelve a pedir;
 *     una petición de acceso tampoco (tiene su nota opcional).
 *   - QUIEN LO REPORTA: apuntarlo por otro pide `soporte.reportar_por_otro`;
 *     el ticket pasa a ser de esa persona y queda dicho quién lo apuntó.
 *   - A QUIEN LO REPORTÓ LE LLEGA LA RESPUESTA a la campana; una nota interna no.
 */

const modelo = {
  crear: vi.fn(async (d) => ({ id: '7', autor: 'Ángel José', autorId: d.abiertoPor, title: d.title })),
  porId: vi.fn(),
  listar: vi.fn(async () => ({ tickets: [], total: 0, page: 1, limit: 50, totalPages: 0 })),
  mensajesDe: vi.fn(async () => []),
  adjuntosDe: vi.fn(async () => []),
  responder: vi.fn(async () => 1),
  cambiarEstado: vi.fn(async () => ({ id: '1' })),
  cambiarEstadoConSolucion: vi.fn(async () => ({ id: '1' })),
  tieneSolucion: vi.fn(async () => false),
  proyectoExiste: vi.fn(async () => true),
  destinatariosDelAviso: vi.fn(async () => []),
  personaAlAlcance: vi.fn(async () => true),
  personas: vi.fn(async () => [{ id: 4, nombre: 'Laura' }]),
};
vi.mock('../src/modules/soporte/soporte.model.js', () => modelo);
vi.mock('../src/shared/services/brevo.service.js', () => ({
  sendTicketNuevoEmail: vi.fn(async () => ({ sent: false })),
}));
const avisado = vi.fn(async () => {});
vi.mock('../src/modules/notifications/notifications.service.js', () => ({
  notifyUsers: (...a) => avisado(...a),
}));
const campusDe = { 9: [1], 10: [] };
vi.mock('../src/shared/utils/ambito.js', () => ({
  campusDeLaPersona: async (id) => campusDe[id] || [],
  veTodoElCrm: (u) => ['superadmin', 'soporte'].includes(u?.role),
  campusParaRecortar: async (req) => (['superadmin', 'soporte'].includes(req.user?.role)
    ? null : (campusDe[req.user?.userId]?.length ? campusDe[req.user.userId] : [-1])),
}));
vi.mock('../src/shared/services/localStorage.service.js', () => ({
  saveLocal: vi.fn(), getLocal: vi.fn(), deleteLocal: vi.fn(),
}));
// Los valores de serie del catálogo: `soporte.*` (atender y «Lo reporta», #1316) y `accesos.*`,
// admin y soporte (y el superadmin, siempre).
vi.mock('../src/shared/middleware/permissions.js', () => ({
  tienePermiso: async (req, ...claves) => ['admin', 'soporte', 'superadmin'].includes(req.user?.role)
    && claves.some((c) => c.startsWith('accesos.') || c.startsWith('soporte.')),
}));
vi.mock('../src/modules/permissions/permissions.service.js', () => ({
  explicarPermisos: async () => ({ mapa: {} }),
}));

const ctrl = await import('../src/modules/soporte/soporte.controller.js');

async function llamar(handler, req) {
  const res = { codigo: 200, cuerpo: null };
  res.status = (c) => { res.codigo = c; return res; };
  res.json = (c) => { res.cuerpo = c; return res; };
  let error = null;
  await handler({ params: {}, query: {}, body: {}, ...req }, res, (e) => { error = e; });
  return { res, error };
}

const LAURA = { userId: 4, role: 'gestor', nombre: 'Laura' };
const SOPORTE = { userId: 2, role: 'soporte', nombre: 'Soporte' };

const abierto = { id: '1', autorId: 4, title: 'No carga', status: 'open', kind: 'bug' };

beforeEach(() => {
  for (const f of Object.values(modelo)) f.mockClear?.();
  avisado.mockClear();
  modelo.porId.mockResolvedValue(abierto);
});

describe('resolver con su solución', () => {
  it('pasar a «Resuelto» sin solución es un 400 y no toca el ticket', async () => {
    const { error } = await llamar(ctrl.cambiarEstado, { user: SOPORTE, params: { id: '1' }, body: { status: 'resolved' } });
    expect(error?.statusCode).toBe(400);
    expect(error?.code).toBe('SOLUCION_REQUERIDA');
    expect(modelo.cambiarEstado).not.toHaveBeenCalled();
    expect(modelo.responder).not.toHaveBeenCalled();
  });

  it('una solución en blanco cuenta como ninguna', async () => {
    const { error } = await llamar(ctrl.cambiarEstado, { user: SOPORTE, params: { id: '1' }, body: { status: 'resolved', solucion: '   ' } });
    expect(error?.code).toBe('SOLUCION_REQUERIDA');
  });

  it('con solución: solución y estado en UNA transacción, y avisa a quien lo reportó', async () => {
    const { res, error } = await llamar(ctrl.cambiarEstado, {
      user: SOPORTE, params: { id: '1' }, body: { status: 'resolved', solucion: 'Faltaba el permiso; ya está.' },
    });
    expect(error).toBeNull();
    // Revisión de Diego (#1315): nada de guardar la solución y cambiar el estado por separado.
    expect(modelo.cambiarEstadoConSolucion).toHaveBeenCalledWith(1, 2, 'resolved', 'Faltaba el permiso; ya está.');
    expect(modelo.responder).not.toHaveBeenCalled();
    expect(modelo.cambiarEstado).not.toHaveBeenCalled();
    expect(avisado).toHaveBeenCalledWith(expect.objectContaining({
      targetUserIds: [4], type: 'ticket_respondido', link_path: '/soporte/1',
    }));
    // Devuelve el ticket entero, con su hilo, para que la ficha se pinte sin otra llamada.
    expect(modelo.mensajesDe).toHaveBeenCalledWith(1, { incluirInternas: true });
    expect(res.cuerpo.success).toBe(true);
  });

  it('pasar a «Cerrado» también pide la solución (norma de Diego)', async () => {
    const { error } = await llamar(ctrl.cambiarEstado, { user: SOPORTE, params: { id: '1' }, body: { status: 'closed' } });
    expect(error?.code).toBe('SOLUCION_REQUERIDA');
    expect(error?.message).toMatch(/cerrado/);
    const { error: e2 } = await llamar(ctrl.cambiarEstado, { user: SOPORTE, params: { id: '1' }, body: { status: 'closed', solucion: 'Duplicado del 12.' } });
    expect(e2).toBeNull();
    expect(modelo.cambiarEstadoConSolucion).toHaveBeenCalledWith(1, 2, 'closed', 'Duplicado del 12.');
    expect(avisado).toHaveBeenCalledWith(expect.objectContaining({ message: 'Cerrado: Duplicado del 12.' }));
  });

  it('cerrar uno ya resuelto, o uno que ya lleva su solución, no la vuelve a pedir', async () => {
    modelo.porId.mockResolvedValue({ ...abierto, status: 'resolved' });
    const { error } = await llamar(ctrl.cambiarEstado, { user: SOPORTE, params: { id: '1' }, body: { status: 'closed' } });
    expect(error).toBeNull();
    expect(modelo.cambiarEstado).toHaveBeenCalledWith(1, 'closed');

    modelo.porId.mockResolvedValue({ ...abierto, status: 'in_review' });
    modelo.tieneSolucion.mockResolvedValueOnce(true); // resuelto, reabierto y vuelto a cerrar
    const { error: e2 } = await llamar(ctrl.cambiarEstado, { user: SOPORTE, params: { id: '1' }, body: { status: 'closed' } });
    expect(e2).toBeNull();
  });

  it('uno que ya estaba resuelto no pide otra solución', async () => {
    modelo.porId.mockResolvedValue({ ...abierto, status: 'resolved' });
    const { error } = await llamar(ctrl.cambiarEstado, { user: SOPORTE, params: { id: '1' }, body: { status: 'resolved' } });
    expect(error).toBeNull();
    expect(avisado).not.toHaveBeenCalled();
  });

  it('pasar a otro estado no pide solución', async () => {
    const { error } = await llamar(ctrl.cambiarEstado, { user: SOPORTE, params: { id: '1' }, body: { status: 'in_review' } });
    expect(error).toBeNull();
    expect(modelo.cambiarEstado).toHaveBeenCalledWith(1, 'in_review');
    expect(modelo.responder).not.toHaveBeenCalled();
  });

  it('una petición de acceso se resuelve sin solución (tiene su nota opcional)', async () => {
    modelo.porId.mockResolvedValue({ ...abierto, kind: 'access' });
    const { error } = await llamar(ctrl.cambiarEstado, { user: SOPORTE, params: { id: '1' }, body: { status: 'resolved' } });
    expect(error).toBeNull();
  });

  it('quien no administra sigue sin poder cambiar el estado, ni con solución', async () => {
    const { error } = await llamar(ctrl.cambiarEstado, { user: LAURA, params: { id: '1' }, body: { status: 'resolved', solucion: 'x' } });
    expect(error?.statusCode).toBe(403);
    expect(modelo.responder).not.toHaveBeenCalled();
    expect(modelo.cambiarEstadoConSolucion).not.toHaveBeenCalled();
  });
});

describe('responder', () => {
  it('una respuesta de soporte le llega a quien lo reportó', async () => {
    await llamar(ctrl.responder, { user: SOPORTE, params: { id: '1' }, body: { body: 'Lo miro ahora' } });
    expect(avisado).toHaveBeenCalledWith(expect.objectContaining({ targetUserIds: [4], type: 'ticket_respondido' }));
  });

  it('una nota interna no avisa a nadie', async () => {
    await llamar(ctrl.responder, { user: SOPORTE, params: { id: '1' }, body: { body: 'Es de Stripe', interna: true } });
    expect(modelo.responder).toHaveBeenCalledWith(1, 2, 'Es de Stripe', true);
    expect(avisado).not.toHaveBeenCalled();
  });

  it('quien lo reportó no se avisa a sí mismo', async () => {
    await llamar(ctrl.responder, { user: LAURA, params: { id: '1' }, body: { body: 'Sigue pasando' } });
    expect(avisado).not.toHaveBeenCalled();
  });

  // Desde la #1316 `administra()` es asíncrona (`soporte.gestionar`). Llamada sin
  // `await` devuelve una promesa, que cuenta como «sí»: el hilo que vuelve al
  // responder llevaría las notas internas a quien abrió el ticket.
  it('quien no atiende Soporte recibe el hilo SIN notas internas, y soporte con ellas', async () => {
    await llamar(ctrl.responder, { user: LAURA, params: { id: '1' }, body: { body: 'Sigue pasando' } });
    expect(modelo.mensajesDe).toHaveBeenLastCalledWith(1, { incluirInternas: false });
    await llamar(ctrl.responder, { user: SOPORTE, params: { id: '1' }, body: { body: 'Lo miro' } });
    expect(modelo.mensajesDe).toHaveBeenLastCalledWith(1, { incluirInternas: true });
  });
});

describe('«Lo reporta»', () => {
  const base = { title: 'Lo de Ángel José', kind: 'bug' };

  it('soporte lo apunta a nombre de otra persona: es suyo y queda quién lo apuntó', async () => {
    const { error, res } = await llamar(ctrl.crear, { user: SOPORTE, body: { ...base, reportaId: 4 } });
    expect(error).toBeNull();
    expect(res.codigo).toBe(201);
    expect(modelo.crear).toHaveBeenCalledWith(expect.objectContaining({ abiertoPor: 4, apuntadoPor: 2 }));
  });

  it('sin el permiso, apuntarlo por otro es un 403 y no se crea', async () => {
    const { error } = await llamar(ctrl.crear, { user: LAURA, body: { ...base, reportaId: 9 } });
    expect(error?.statusCode).toBe(403);
    expect(modelo.crear).not.toHaveBeenCalled();
  });

  it('elegirse a uno mismo es lo normal y no pide el permiso', async () => {
    const { error } = await llamar(ctrl.crear, { user: LAURA, body: { ...base, reportaId: 4 } });
    expect(error).toBeNull();
    expect(modelo.crear).toHaveBeenCalledWith(expect.objectContaining({ abiertoPor: 4, apuntadoPor: null }));
  });

  it('quien lo apuntó (un admin sin ese campus) puede abrir su ficha', async () => {
    const ADMIN = { userId: 9, role: 'admin', nombre: 'Diego' };
    modelo.porId.mockResolvedValue({ ...abierto, autorId: 4, apuntadoPorId: 9, projectId: null });
    const { error } = await llamar(ctrl.porId, { user: ADMIN, params: { id: '1' } });
    expect(error).toBeNull();
    // Y otro admin sin ese campus, no.
    const { error: ajeno } = await llamar(ctrl.porId, { user: { ...ADMIN, userId: 10 }, params: { id: '1' } });
    expect(ajeno?.statusCode).toBe(404);
  });

  it('una persona fuera de su alcance (o de baja) no vale: el mismo 400', async () => {
    modelo.personaAlAlcance.mockResolvedValueOnce(false);
    const { error } = await llamar(ctrl.crear, { user: SOPORTE, body: { ...base, reportaId: 99 } });
    expect(error?.statusCode).toBe(400);
    expect(modelo.crear).not.toHaveBeenCalled();
  });

  it('«Lo reporta» con alcance (#1315): un admin solo elige entre las personas de sus campus', async () => {
    const ADMIN = { userId: 9, role: 'admin', nombre: 'Diego' };
    await llamar(ctrl.crear, { user: ADMIN, body: { ...base, reportaId: 4 } });
    expect(modelo.personaAlAlcance).toHaveBeenCalledWith(4, [1]);
    await llamar(ctrl.personas, { user: ADMIN });
    expect(modelo.personas).toHaveBeenCalledWith([1]);
    // Soporte y superadmin, todas.
    await llamar(ctrl.personas, { user: SOPORTE });
    expect(modelo.personas).toHaveBeenLastCalledWith(null);
  });
});

describe('los filtros de la lista de /soporte', () => {
  it('«General (sin campus)» pide los que no tienen campus', async () => {
    await llamar(ctrl.listar, { user: SOPORTE, query: { projectId: 'general' } });
    expect(modelo.listar).toHaveBeenCalledWith(expect.objectContaining({ projectId: undefined, sinCampus: true }));
  });

  it('pasa quién lo abrió y el buscador, ya recortados', async () => {
    await llamar(ctrl.listar, { user: SOPORTE, query: { projectId: '3', abiertoPor: '4', q: '  stripe ' } });
    expect(modelo.listar).toHaveBeenCalledWith(expect.objectContaining({ projectId: 3, sinCampus: false, abiertoPor: 4, q: 'stripe' }));
  });

  it('un campus que no es número ni «general» es un 400', async () => {
    const { error } = await llamar(ctrl.listar, { user: SOPORTE, query: { projectId: 'abc' } });
    expect(error?.statusCode).toBe(400);
  });
});
