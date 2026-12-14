import { describe, it, expect, vi } from 'vitest';

/**
 * CRM#1424 (tanda 9e) · Configuración › Campos personalizados.
 *
 * Visto en el navegador (11/12): doble clic en «Crear» mandaba dos POST. El
 * primero creaba el campo (201) y el segundo daba 500. El controlador mira
 * antes si la clave existe, pero las dos peticiones pasan esa mirada a la vez
 * y la segunda choca con el índice único de la base (23505), que llegaba al
 * manejador de errores como un fallo del servidor. Es la misma situación que
 * la mirada ya responde con 409 «Ya existe un campo con esa clave…».
 */

const model = vi.hoisted(() => ({
  keyExists: vi.fn(),
  create: vi.fn(),
}));
vi.mock('../src/modules/field-definitions/field.model.js', () => model);

const { create } = await import('../src/modules/field-definitions/field.controller.js');

const cuerpo = { project_id: 1115, entity: 'lead', field_key: 'colegio', label: 'Colegio' };
function llamar() {
  const res = { status: vi.fn(() => res), json: vi.fn(() => res) };
  const next = vi.fn();
  return create({ body: cuerpo }, res, next).then(() => ({ res, next }));
}

describe('Crear un campo con la clave repetida (#1424)', () => {
  it('si la base dice 23505 (dos altas a la vez), 409 KEY_EXISTS, no 500', async () => {
    model.keyExists.mockResolvedValue(false);
    model.create.mockRejectedValue(Object.assign(new Error('duplicate key value violates unique constraint'), { code: '23505' }));
    const { res, next } = await llamar();
    expect(res.status).not.toHaveBeenCalled();
    const err = next.mock.calls[0][0];
    expect(err.statusCode).toBe(409);
    expect(err.code).toBe('KEY_EXISTS');
    expect(err.message).toBe('Ya existe un campo con esa clave en esta entidad del proyecto');
  });

  it('otro error de la base sigue su camino tal cual', async () => {
    model.keyExists.mockResolvedValue(false);
    const roto = Object.assign(new Error('connection reset'), { code: 'ECONNRESET' });
    model.create.mockRejectedValue(roto);
    const { next } = await llamar();
    expect(next).toHaveBeenCalledWith(roto);
  });

  it('el caso normal no cambia: 201 con el campo', async () => {
    model.keyExists.mockResolvedValue(false);
    model.create.mockResolvedValue({ id: 9, ...cuerpo });
    const { res } = await llamar();
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({ success: true, data: { id: 9, ...cuerpo } });
  });
});
