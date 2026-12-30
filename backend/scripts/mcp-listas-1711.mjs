// Las dos listas que hay que mirar ANTES de pasar la migración 416 (CRM#1711):
//
//   1. Quién conserva herramientas de Claude que CAMBIAN datos.
//   2. Quién deja de VER algo por Claude, porque no tiene el permiso del CRM.
//
//   node scripts/mcp-listas-1711.mjs            las dos, solo de quien tiene una URL viva
//   node scripts/mcp-listas-1711.mjs --todos    la 2 también de quien puede usar el MCP y no tiene URL
//
// Se ejecuta en el servidor, con el código nuevo y la base SIN migrar. Solo lee:
// abre la conexión en solo lectura. Usa DATABASE_URL.
//
// LLEVA NOMBRES DE PERSONAS: se manda por mensaje. Nunca en GitHub.
//
// Para que alguien de la lista 1 no conserve algo: se le quita el permiso en su
// ficha antes de migrar, o se le apaga la herramienta después.
import 'dotenv/config';
import { pathToFileURL } from 'url';

process.env.LOG_LEVEL = process.env.LOG_LEVEL || 'silent';

const { resolverPermisos } = await import('../src/modules/permissions/resolver.js');
const { POR_CLAVE } = await import('../src/modules/permissions/catalogo.js');
const { CATALOGO } = await import('../src/modules/mcp/mcp.catalogo.js');
const { permisosQueFaltan } = await import('../src/modules/mcp/mcp.permisos.js');
const { soloLoSuyo } = await import('../src/modules/mcp/mcp.acceso.js');

/** Lo que ya pedía su permiso antes de la #1711: por ahí nadie pierde nada. */
const YA_LO_PEDIAN = ['informe_seo', 'informe_ga4', 'google_ads_campanas', 'seguimiento_por_evaluar', 'cola_por_priorizar'];

/** `db`: un cliente de pg (o `{ query }`). Devuelve `{ conservan, pierden }`. */
export async function sacarListas(db, { todos = false } = {}) {
  const { rows: personas } = await db.query(`
    SELECT u.id, u.nombre, u.role::text AS role, COALESCE(u.roles_extra::text[], '{}') AS roles_extra,
           (SELECT row_to_json(c) FROM custom_roles c WHERE c.id = u.custom_role_id) AS medida,
           (SELECT COALESCE(jsonb_object_agg(o.resource || '.' || o.action, o.allowed), '{}')
              FROM user_permission_overrides o WHERE o.user_id = u.id) AS excepciones,
           (SELECT COUNT(*)::int FROM mcp_tokens t LEFT JOIN project_connectors c ON c.id = t.connector_id
             WHERE t.user_id = u.id AND t.revoked_at IS NULL AND (t.expires_at IS NULL OR t.expires_at > NOW())
               AND (t.connector_id IS NULL OR c.active)) AS urls,
           (SELECT to_char(MAX(t.last_used_at) AT TIME ZONE 'Europe/Madrid', 'DD/MM/YYYY')
              FROM mcp_tokens t WHERE t.user_id = u.id) AS ultimo_uso
      FROM users u WHERE u.active ORDER BY u.nombre, u.id`);
  const { rows: ajustesRol } = await db.query('SELECT role, resource, action, allowed FROM role_permission_overrides');

  const conservan = [];
  const pierden = [];
  for (const p of personas) {
    const { mapa } = resolverPermisos({
      role: p.role, roles_extra: p.roles_extra, customRole: p.medida, excepciones: p.excepciones, ajustesRol,
    });
    if (mapa['mcp.usar'] !== true) continue;
    const quien = { id: p.id, nombre: p.nombre, rol: p.role, urls: p.urls, ultimo_uso: p.ultimo_uso };
    const conLoQueFalta = (h) => ({
      id: h.id, titulo: h.titulo, falta: permisosQueFaltan(h.permisos, mapa).map((k) => POR_CLAVE[k]?.nombre || k),
    });

    if (p.urls > 0) {
      // El permiso que las abría hasta hoy es el primero de su ficha.
      const suyas = CATALOGO.filter((h) => h.tipo === 'cambiar' && mapa[h.permisos[0]] === true).map(conLoQueFalta);
      if (suyas.length) conservan.push({ ...quien, herramientas: suyas });
    }
    if (p.urls > 0 || todos) {
      // Lo que ya se le negaba por su rol no lo pierde ahora.
      const suyas = CATALOGO
        .filter((h) => h.tipo === 'ver' && !YA_LO_PEDIAN.includes(h.id) && !(h.soloAdmin && soloLoSuyo(p)))
        .map(conLoQueFalta).filter((h) => h.falta.length);
      if (suyas.length) pierden.push({ ...quien, herramientas: suyas });
    }
  }
  return { conservan, pierden };
}

const cabecera = (p) => {
  const urls = p.urls ? `${p.urls} ${p.urls === 1 ? 'URL viva' : 'URLs vivas'}` : 'sin URL viva';
  return `\n${p.nombre} (${p.rol}) · ${urls} · último uso: ${p.ultimo_uso || 'nunca'}`;
};

export function enTexto({ conservan, pierden }) {
  const lineas = [
    'LLEVA NOMBRES: mandar por mensaje, nunca a GitHub.', '',
    `1. QUIÉN CONSERVA HERRAMIENTAS QUE CAMBIAN DATOS (${conservan.length})`,
  ];
  for (const p of conservan) {
    lineas.push(cabecera(p));
    for (const h of p.herramientas) {
      lineas.push(`   · ${h.titulo}${h.falta.length ? ` — hoy no le funciona: le falta «${h.falta.join('», «')}»` : ''}`);
    }
  }
  lineas.push('', `2. QUIÉN DEJA DE VER ALGO POR CLAUDE (${pierden.length})`);
  for (const p of pierden) {
    lineas.push(cabecera(p));
    for (const h of p.herramientas) lineas.push(`   · ${h.titulo} — le falta «${h.falta.join('», «')}»`);
  }
  return lineas.join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const { default: pg } = await import('pg');
  const cli = new pg.Client({ connectionString: process.env.DATABASE_URL, options: '-c default_transaction_read_only=on' });
  await cli.connect();
  try {
    console.log(enTexto(await sacarListas(cli, { todos: process.argv.includes('--todos') })));
  } finally {
    await cli.end();
  }
  process.exit(0);
}
