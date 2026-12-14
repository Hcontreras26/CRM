import { query } from '../config/db.js';
import { AppError } from '../utils/AppError.js';

export async function projectAccess(req, _res, next) {
  const projectId = req.params.projectId || req.body.projectId || req.query.projectId;
  if (!projectId) {
    return next(new AppError('projectId requerido', 400, 'MISSING_PROJECT'));
  }
  // Un campus que no es un entero positivo se rechaza aquí: con «abc», la
  // consulta de abajo fallaba en PostgreSQL y, sin recoger el error, la petición
  // de una gestora se quedaba colgada para siempre; al superadmin le llegaba NaN.
  if (!/^\d+$/.test(String(projectId)) || Number(projectId) <= 0) {
    return next(new AppError('projectId inválido', 400, 'INVALID_ID'));
  }

  if (req.user.role === 'superadmin' || req.user.role === 'soporte') {
    req.projectId = Number(projectId);
    return next();
  }

  try {
    const { rows } = await query(
      'SELECT 1 FROM user_projects WHERE user_id = $1 AND project_id = $2 AND active = true',
      [req.user.userId, projectId]
    );

    if (rows.length === 0) {
      return next(new AppError('No tienes acceso a este proyecto', 403, 'PROJECT_FORBIDDEN'));
    }
  } catch (err) {
    return next(err);
  }

  req.projectId = Number(projectId);
  next();
}
// Alcance, no permiso (#423): dice SOBRE QUÉ campus, no QUÉ se puede hacer.
projectAccess.regla = { tipo: 'alcance', nombre: 'projectAccess' };
