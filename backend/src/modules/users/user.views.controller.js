import { query } from '../../shared/config/db.js';
import { AppError } from '../../shared/utils/AppError.js';
import { guardarMenuFijado } from './menu-fijado.js';

const DEFAULT_VIEW = {
  hidden_sidebar_items: [],
  lead_columns_override: null,
  client_columns_override: null,
  dashboard_widgets: [],
  saved_filters: [],
  table_density: 'comfortable',
  theme_preference: null,
  language: 'es',
};

/**
 * Uno mismo, o el superadmin. Nadie mas.
 *
 * Miraba `actor.id`, y en el testigo no viene con ese nombre: el payload lleva
 * `userId`. Asi que la comparacion nunca se cumplia y todo el que no fuera
 * superadmin recibia un 403 al guardar SUS PROPIAS preferencias. La pantalla
 * ademas se tragaba el fallo, con lo cual el cambio se veia en pantalla y
 * desaparecia al recargar.
 */
function canEdit(actor, targetUserId) {
  return actor.role === 'superadmin' || Number(actor.userId) === Number(targetUserId);
}

export async function getViews(req, res, next) {
  try {
    const userId = parseInt(req.params.id);
    const projectId = req.query.projectId ? parseInt(req.query.projectId) : null;
    if (!canEdit(req.user, userId)) throw new AppError('Solo superadmin o el propio user', 403, 'FORBIDDEN');

    const { rows: globalRows } = await query(
      `SELECT * FROM user_views WHERE user_id = $1 AND project_id IS NULL`, [userId]);
    let projectRow = null;
    if (projectId) {
      const { rows } = await query(
        `SELECT * FROM user_views WHERE user_id = $1 AND project_id = $2`, [userId, projectId]);
      projectRow = rows[0] || null;
    }
    // Merge: project override > global > defaults. Menos «Mi vista» (menú y
    // bloques del Dashboard), que es una para todos los campus: la global, la
    // misma que lee /auth/me (CRM#1420).
    const merged = {
      ...DEFAULT_VIEW, ...(globalRows[0] || {}), ...(projectRow || {}),
      hidden_sidebar_items: globalRows[0]?.hidden_sidebar_items || [],
      dashboard_widgets: globalRows[0]?.dashboard_widgets || [],
    };
    res.json({ success: true, data: merged });
  } catch (err) { next(err); }
}

export async function setViews(req, res, next) {
  try {
    const userId = parseInt(req.params.id);
    const projectId = req.body?.projectId ? parseInt(req.body.projectId) : null;
    if (!canEdit(req.user, userId)) throw new AppError('Solo superadmin o el propio user', 403, 'FORBIDDEN');

    const fields = req.body || {};
    // Lo fijado arriba del menú va siempre a la fila global, sin tocar lo demás.
    if (fields.menu_fijado !== undefined) {
      const menu_fijado = await guardarMenuFijado(userId, fields.menu_fijado);
      if (Object.keys(fields).every((k) => k === 'menu_fijado' || k === 'projectId')) {
        return res.json({ success: true, data: { menu_fijado } });
      }
    }
    // «Mi vista» (menú y bloques del Dashboard) va siempre a la fila global,
    // venga o no un campus: /auth/me la lee de ahí (CRM#1420). El resto de
    // preferencias, donde diga `projectId`, como siempre.
    const deMiVista = {};
    const delCampus = {};
    for (const k of ALLOWED) {
      if (fields[k] === undefined) continue;
      if (MI_VISTA.includes(k)) {
        if (!Array.isArray(fields[k]) || fields[k].some((x) => typeof x !== 'string')) {
          throw new AppError(`${k} tiene que ser una lista de textos`, 400, 'VALIDATION_ERROR');
        }
        deMiVista[k] = fields[k];
      } else {
        delCampus[k] = fields[k];
      }
    }
    let fila = null;
    if (Object.keys(deMiVista).length) fila = await guardar(userId, null, deMiVista);
    if (Object.keys(delCampus).length || !fila) fila = await guardar(userId, projectId, delCampus);
    res.json({ success: true, data: { ...fila, ...deMiVista } });
  } catch (err) { next(err); }
}

const ALLOWED = [
  'hidden_sidebar_items', 'lead_columns_override', 'client_columns_override',
  'dashboard_widgets', 'saved_filters', 'table_density', 'theme_preference', 'language',
];
const MI_VISTA = ['hidden_sidebar_items', 'dashboard_widgets'];
// hidden_sidebar_items es text[] y va tal cual; estas son JSONB y van en texto.
const JSONB = ['lead_columns_override', 'client_columns_override', 'dashboard_widgets', 'saved_filters'];

/** Inserta o actualiza la fila de (persona, campus o NULL) con estos campos. */
async function guardar(userId, projectId, campos) {
  const cols = ['user_id', 'project_id'];
  const values = [userId, projectId];
  const placeholders = ['$1', '$2'];
  const updates = [];
  for (const [k, v] of Object.entries(campos)) {
    cols.push(k);
    values.push(JSONB.includes(k) ? JSON.stringify(v) : v);
    placeholders.push(`$${values.length}`);
    updates.push(`${k} = EXCLUDED.${k}`);
  }
  cols.push('updated_at');
  values.push(new Date());
  placeholders.push(`$${values.length}`);
  updates.push('updated_at = NOW()');

  const sql = `INSERT INTO user_views (${cols.join(', ')}) VALUES (${placeholders.join(', ')})
               ON CONFLICT (user_id, COALESCE(project_id, 0)) DO UPDATE SET ${updates.join(', ')}
               RETURNING *`;
  const { rows } = await query(sql, values);
  return rows[0];
}
