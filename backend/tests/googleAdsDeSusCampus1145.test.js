import { describe, it, expect, vi } from 'vitest';
import express from 'express';
import supertest from 'supertest';

/**
 * Google Ads (#1145, revisión de Diego del 01/12): «solo de SUS campus» comprueba
 * el MISMO campus que usa cada ruta.
 *
 * Antes `deSusCampus` miraba `req.query.projectId || req.body.project_id`, pero
 * sincronizar y asignar usan el del cuerpo: con `?projectId=<uno suyo>` y
 * `project_id=<uno ajeno>` pasaba la comprobación y la acción iba al ajeno. En
 * «asignar», además, el `destino` (el campus al que se apunta la campaña) tiene
 * que ser suyo.
 *
 * Sin base: la persona es una gestora del campus 4; el controlador es de
 * mentira y solo dice qué le ha llegado.
 */

vi.mock('../src/shared/middleware/auth.js', async (importOriginal) => ({
  ...(await importOriginal()),
  verifyToken: (req, _res, next) => { req.user = { userId: 7, role: 'gestor' }; next(); },
}));
vi.mock('../src/shared/middleware/permissions.js', async (importOriginal) => ({
  ...(await importOriginal()),
  puede: () => (_req, _res, next) => next(),
}));
vi.mock('../src/shared/utils/ambito.js', async (importOriginal) => ({
  ...(await importOriginal()),
  veTodoElCrm: () => false,
  campusDeLaPersona: vi.fn(async () => [4]),
}));
const llegado = (nombre) => (req, res) => res.json({ ok: nombre, query: req.query, body: req.body });
vi.mock('../src/modules/google-ads/google-ads.controller.js', async (importOriginal) => {
  const real = await importOriginal();
  return {
    ...real,
    campanas: llegado('campanas'),
    diario: llegado('diario'),
    grupos: llegado('grupos'),
    sincronizar: llegado('sincronizar'),
    asignarCampus: llegado('asignarCampus'),
  };
});

const { default: router } = await import('../src/modules/google-ads/google-ads.routes.js');
const { errorHandler } = await import('../src/shared/middleware/errorHandler.js');
const app = express();
app.use(express.json());
app.use('/api/google-ads', router);
app.use(errorHandler);
const api = supertest(app);

describe('Google Ads: solo de sus campus, mirando el campus que se usa (#1145)', () => {
  it('sincronizar: con su campus en la URL y uno ajeno en el cuerpo, 403', async () => {
    const r = await api.post('/api/google-ads/sincronizar?projectId=4').send({ project_id: 5 });
    expect(r.status).toBe(403);
  });

  it('sincronizar: su campus en el cuerpo pasa, aunque la URL diga otro', async () => {
    const r = await api.post('/api/google-ads/sincronizar?projectId=5').send({ project_id: 4 });
    expect(r.status).toBe(200);
    expect(r.body.ok).toBe('sincronizar');
  });

  it('asignar: campus ajeno en el cuerpo con el suyo en la URL, 403', async () => {
    const r = await api.patch('/api/google-ads/campanas/123/campus?projectId=4').send({ project_id: 5, destino: null });
    expect(r.status).toBe(403);
  });

  it('asignar: desde su campus a uno ajeno, 403 (el destino también cuenta)', async () => {
    const r = await api.patch('/api/google-ads/campanas/123/campus').send({ project_id: 4, destino: 5 });
    expect(r.status).toBe(403);
  });

  it('asignar: de su campus a su campus (o de vuelta, destino null), pasa', async () => {
    const a = await api.patch('/api/google-ads/campanas/123/campus').send({ project_id: 4, destino: 4 });
    expect(a.status).toBe(200);
    const b = await api.patch('/api/google-ads/campanas/123/campus').send({ project_id: 4, destino: null });
    expect(b.status).toBe(200);
  });

  it('ver: lo que cuenta es `?projectId`; uno ajeno en la URL, 403 aunque el cuerpo diga el suyo', async () => {
    const r = await api.get('/api/google-ads/campanas?projectId=5&desde=2026-11-01&hasta=2026-11-30').send({ project_id: 4 });
    expect(r.status).toBe(403);
    const ok = await api.get('/api/google-ads/diario?projectId=4&desde=2026-11-01&hasta=2026-11-30');
    expect(ok.status).toBe(200);
  });

  it('sin campus (o mal escrito) no decide: lo rechaza la validación', async () => {
    const r = await api.post('/api/google-ads/sincronizar').send({});
    expect(r.body.ok).toBe('sincronizar'); // aquí el controlador es de mentira; el de verdad responde 400
  });
});
