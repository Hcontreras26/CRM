/**
 * Lo que cambia A PROPÓSITO respecto a antes de #423, uno a uno.
 *
 * Diego: «nadie gana ni pierde acceso; los cambios intencionados van en una
 * lista aparte para que yo los apruebe uno a uno». Esta es la lista. El script
 * `comparar-permisos.mjs` y las pruebas dejan pasar una diferencia SOLO si está
 * aquí; cualquier otra es un fallo.
 *
 * Cada cambio:
 *   id          corto, para nombrarlo en la #423
 *   que         una frase, para Diego
 *   motivo      por qué
 *   filas       las del inventario a las que afecta (su `id`)
 *   roles       a qué roles les cambia (con sus valores de serie)
 *   sentido     'pierde' o 'gana'
 *   aprobadoPor null hasta que Diego lo apruebe en la issue
 *
 * Hugo (21/10) decidió cerrar los agujeros en esta entrega en vez de copiarlos.
 *
 * Diego (26/10) aprobó la lista con tres decisiones:
 *   1. Su cuenta pasa a superadmin con soporte de rol de más (cambio de DATOS,
 *      en el guion del día de producción; aquí, `soporte-a-superadmin`). A
 *      cualquier otra persona de soporte le vale la lista tal cual.
 *   2. Los admin SIGUEN cambiando lo que trae cada rol y los roles a medida
 *      (`roles.edit` es del admin de serie), sin darles lo que no tienen.
 *   3. Soporte SIGUE dando de alta admins, gestoras y colaboradores.
 */

const DIEGO = 'Diego, 26/10';

export const CAMBIOS = [
  {
    id: 'roles-sin-soporte',
    que: 'Cambiar lo que trae un rol fijo, crear o cambiar roles a medida y la vista de cada rol: el admin y el superadmin, como hasta hoy. Soporte, no.',
    motivo: 'Soporte lo hacía por el atajo de roleGuard, sin que nadie se lo diera. Hugo lo dejaba solo al superadmin; Diego (26/10): «los admin siguen pudiendo», sin poner a un rol lo que ellos no tienen.',
    filas: [
      'POST /api/permissions/custom-roles', 'PUT /api/permissions/custom-roles/:id',
      'DELETE /api/permissions/custom-roles/:id', 'PUT /api/permissions/role-views/:roleKey',
    ],
    roles: ['soporte'],
    sentido: 'pierde',
    aprobadoPor: DIEGO,
  },
  {
    id: 'admin-roles-entero',
    que: 'Con «Cambiar roles» el admin también borra un rol a medida que nadie tiene y cambia una clave suelta de un rol (p. ej. «Diplomas · Ver»), que antes solo hacía el superadmin.',
    motivo: 'Sale de la decisión 2 de Diego (26/10): el admin sigue cambiando lo que trae cada rol y los roles a medida; estas dos rutas son parte de lo mismo y ahora piden la misma clave. Sigue sin poder poner a un rol lo que él no tiene.',
    filas: ['DELETE /api/permissions/custom-roles/:id', 'PUT /api/permissions/claves/:clave/rol/:roleKey'],
    roles: ['admin'],
    sentido: 'gana',
    aprobadoPor: DIEGO,
  },
  {
    id: 'roles-a-medida-sin-soporte',
    que: 'Ver los roles a medida: admin y superadmin. Soporte, no.',
    motivo: 'Soporte los veía por el atajo de roleGuard; no administra permisos.',
    filas: ['GET /api/permissions/custom-roles', 'GET /api/permissions/custom-roles/:id'],
    roles: ['soporte'],
    sentido: 'pierde',
    aprobadoPor: DIEGO,
  },
  {
    id: 'excepciones-sin-soporte',
    que: 'Dar o quitar permisos a una persona: el admin (solo a gente de sus campus) y el superadmin. Soporte, no.',
    motivo: 'Soporte entraba por el atajo de roleGuard a `/users/:id/permissions`, sin límite de campus. Es una puerta para darse a sí mismo o a otros lo que no tienen.',
    filas: ['GET /api/permissions/users/:userId/permissions', 'PUT /api/permissions/users/:userId/permissions'],
    roles: ['soporte'],
    sentido: 'pierde',
    aprobadoPor: DIEGO,
  },
  {
    id: 'rol-de-otros-con-permiso',
    que: 'Cambiar el rol, los roles de más o «se dedica a colaboraciones» de alguien: quien da permisos («Permisos de cada persona»), y el admin solo a gente de sus campus y que no sea admin. Soporte, no.',
    motivo: 'Desde Usuarios, admin y soporte cambiaban el rol de cualquiera, de cualquier empresa: es la manera más corta de darle a alguien todo un rol. Ahora sigue las reglas de la ficha.',
    filas: ['PATCH /api/users/:id · users.cambiar_rol'],
    roles: ['soporte'],
    sentido: 'pierde',
    aprobadoPor: DIEGO,
  },
  {
    id: 'metas-sin-soporte-ni-pm',
    que: 'Poner o borrar una meta de ventas: admin (la de la gente de sus campus), gestora (la suya) y superadmin. Soporte y project manager, no.',
    motivo: 'Las dos rutas de metas no pedían ningún rol: cualquier sesión que llegara, soporte y project manager incluidos, fijaba o borraba la meta de cualquiera (IDOR, PR #434). Lo hacían por un descuido de la ruta, no porque alguien se lo diera.',
    filas: ['POST /api/ventas/goals', 'DELETE /api/ventas/goals/:id'],
    roles: ['soporte', 'project_manager'],
    sentido: 'pierde',
    // Pendiente: hay que aprobarlo en la #423 (lo cierra un agujero, pero cambia el acceso de tres roles).
    aprobadoPor: 'Diego, 04/11',
  },
  {
    id: 'superadmin-su-correo',
    que: 'El superadmin también puede cambiar su propio correo desde «Mi perfil».',
    motivo: 'Hoy esa ruta es solo del tutor. En el catálogo el superadmin lo tiene todo, sin excepciones; el resto de roles sigue igual.',
    filas: ['PATCH /api/auth/me/email'],
    roles: ['superadmin'],
    sentido: 'gana',
    aprobadoPor: DIEGO,
  },
  {
    id: 'tutor-solo-lo-suyo',
    que: 'El tutor se queda con 5 permisos de serie: sus cursos y comisiones, sus consultas, cambiar su correo, las novedades y los mensajes. Pierde el aviso de comisiones, que nunca pudo usar.',
    motivo: 'Diego (03/11, #591): «el tutor solo ve lo de él». Venía en TODOS y el catálogo le daba 55, pero el servidor ya le cerraba todo menos `RUTAS_DEL_TUTOR`. La única ruta que el tutor alcanzaba es la del aviso, y su controlador pedía `tutores.gestionar`: ya daba 403.',
    filas: ['GET /api/tutores/comisiones/aviso', 'POST /api/tutores/comisiones/avisar'],
    roles: ['tutor'],
    sentido: 'pierde',
    aprobadoPor: 'Diego, 03/11',
  },
  {
    id: 'admin-ve-claves',
    que: 'Ver las claves y variables (sin su valor) y su registro: también el admin, solo las de sus campus y que existen las generales. Guardar, probar, borrar y revelar siguen siendo de soporte.',
    motivo: 'CRM#632, auditoría del 03/11: el admin no veía Configuración › Claves y en ISEIE Informes le daba 403 en /credentials. Diego: «el admin debe ver todo de todo», con los datos de sus campus.',
    filas: ['GET /api/credentials/', 'GET /api/credentials/paridad', 'GET /api/credentials/registro'],
    roles: ['admin'],
    sentido: 'gana',
    aprobadoPor: 'Diego, 03/11',
  },
  {
    id: 'pm-ve-todo',
    que: 'El project manager ve todas las pantallas, en solo lectura: ventas del equipo, finanzas (caja, por cobrar, egresos, por pagar, comisiones, nóminas, integraciones, facturas de colaboradores), informes, matrículas, diplomas, consultas, Make, webhooks, Meta Ads, WooCommerce, conectores, Moodle, webhooks de salida, el banco de WhatsApp, registro, correos, estado, claves (sin su valor), usuarios y roles. Nada de crear, editar, borrar, enviar, revelar ni pagar.',
    motivo: 'Diego (04/11): «el project manager ve todo». Su alcance no cambia: lo de sus campus, y donde una gestora ve solo lo suyo, él también. El banco de WhatsApp, con su propia clave (`whatsapp.banco`): las líneas de la gente de sus campus, sin entrar en la sesión de nadie.',
    filas: [
      'GET /api/accounting/dashboard', 'GET /api/accounting/receivable',
      'GET /api/accounts-payable/', 'GET /api/accounts-payable/stats', 'GET /api/accounts-payable/:id',
      'GET /api/asignacion/', 'GET /api/asignacion/decisiones',
      'GET /api/certifex/emisiones/estado', 'GET /api/certifex/emisiones/centros', 'GET /api/certifex/emisiones/cursos', 'GET /api/certifex/emisiones/logo', 'GET /api/certifex/emisiones/diploma/:nexp', 'GET /api/certifex/diplomas/resumen', 'GET /api/certifex/diplomas/solicitudes', 'GET /api/certifex/diplomas/por-avisar', 'GET /api/certifex/diplomas/terminados', 'GET /api/certifex/diplomas', 'GET /api/certifex/consultas', 'GET /api/certifex/emisiones', 'GET /api/certifex/diplomas/firma/:matriculaId',
      'GET /api/commissions/rules', 'GET /api/commissions/', 'GET /api/commissions/stats',
      'GET /api/connectors/', 'GET /api/connectors/:id',
      'GET /api/consultas/tutores-panel', 'GET /api/consultas/campus-sin-tutor', 'GET /api/consultas/', 'GET /api/consultas/alumnos-sin-mensajes · consultas.las_de_todos', 'GET /api/consultas/metricas · consultas.las_de_todos',
      'GET /api/correos/', 'GET /api/correos/recuento', 'GET /api/correos/:id',
      'GET /api/credentials/', 'GET /api/credentials/paridad', 'GET /api/credentials/registro',
      'GET /api/documents/:id/audit',
      'GET /api/expenses/', 'GET /api/expenses/resumen', 'GET /api/expenses/comprobante/:key', 'GET /api/expenses/:id',
      'GET /api/facturas-colaborador/empresas', 'GET /api/facturas-colaborador/mes', 'GET /api/facturas-colaborador/facturas', 'GET /api/facturas-colaborador/coste-por-campus', 'GET /api/facturas-colaborador/zip', 'GET /api/facturas-colaborador/facturas/:id/archivo', 'GET /api/facturas-colaborador/facturas/:id/registro', 'GET /api/facturas-colaborador/facturas/:id/desglose', 'GET /api/facturas-colaborador/facturas/:id/justificante',
      'GET /api/integrations/', 'GET /api/integrations/:provider',
      'GET /api/make-webhooks/', 'GET /api/make-webhooks/:id', 'GET /api/make-webhooks/:id/deliveries',
      'GET /api/matriculas/', 'GET /api/matriculas/:id',
      'GET /api/meta-ads/accounts', 'GET /api/meta-ads/account', 'GET /api/meta-ads/campaigns', 'GET /api/meta-ads/campaigns/:campaignId', 'GET /api/meta-ads/campaigns/:campaignId/adsets', 'GET /api/meta-ads/adsets/:adsetId/ads', 'GET /api/meta-ads/dashboard', 'GET /api/meta-ads/associations', 'GET /api/meta-ads/adset-associations', 'GET /api/meta-ads/roi', 'GET /api/meta-ads/products-view',
      'GET /api/moodle/campus', 'GET /api/moodle/cursos', 'GET /api/moodle/campus/:id/revision', 'GET /api/moodle/categorias', 'GET /api/moodle/cursos/:id/alumnos', 'GET /api/moodle/cursos/:id/estructura', 'GET /api/moodle/cursos/:id/recursos',
      'GET /api/novedades/:version/envios',
      'GET /api/payroll/plans', 'GET /api/payroll/hours', 'GET /api/payroll/periods', 'GET /api/payroll/periods/:id',
      'GET /api/permissions/roles', 'GET /api/permissions/custom-roles', 'GET /api/permissions/custom-roles/:id', 'GET /api/permissions/role-permissions/:roleKey', 'GET /api/permissions/claves/:clave/rol/:roleKey',
      'GET /api/registro/', 'GET /api/registro/fuentes', 'GET /api/registro/csv',
      'GET /api/informes/overview', 'GET /api/informes/canales/dinero', 'GET /api/informes/mi-puesto · reports.puesto_ajeno',
      'GET /api/ventas/resumen', 'GET /api/ventas/por-asesora', 'GET /api/ventas/sin-formacion', 'GET /api/ventas/gestores-stats',
      'GET /api/status/errors', 'GET /api/status/piezas', 'GET /api/status/correos', 'GET /api/status/correos/vista-previa',
      'GET /api/users/', 'GET /api/users/buscar', 'GET /api/users/availability', 'GET /api/users/:id', 'GET /api/users/:id/availability-blocks',
      'GET /api/webhook-tokens/', 'GET /api/webhook-tokens/:id/status',
      'GET /api/webhooks-salientes/', 'GET /api/webhooks-salientes/ejemplo', 'GET /api/webhooks-salientes/envios', 'GET /api/webhooks-salientes/:id',
      'GET /api/whatsapp/actividad', 'GET /api/whatsapp/banco', 'GET /api/whatsapp/banco/numeros',
      'GET /api/woocommerce/credentials', 'GET /api/woocommerce/mappings', 'GET /api/woocommerce/runs', 'GET /api/woocommerce/runs/current', 'GET /api/woocommerce/preview',
    ],
    roles: ['project_manager'],
    sentido: 'gana',
    aprobadoPor: 'Diego, 04/11',
  },
  {
    id: 'gestoras-corrigen-facturas',
    que: 'Las gestoras corrigen, cambian las fechas, asocian a una venta, abonan, anulan y borran (si se emitió por error) cualquier factura de su campus, y las ven todas.',
    motivo: 'Diego (19/11): «las gestoras deben de PODER EDITAR, BORRAR Y ESO CADA FACTURA». Ganan «Anular y abonar», «Cambiar fechas» y «Editar facturas» de serie.',
    filas: [
      'PATCH /api/invoices/:id', 'PATCH /api/invoices/:id/corregir', 'PATCH /api/invoices/:id/fechas',
      'PATCH /api/invoices/:id/asociar', 'DELETE /api/invoices/:id', 'POST /api/invoices/:id/rectificar',
      'POST /api/invoices/ · invoices.rectificativa',
    ],
    roles: ['gestor'],
    sentido: 'gana',
    aprobadoPor: 'Diego, 19/11',
  },
];

// #211: decisión de Diego del 06/11 (en la #688): todos los roles.
CAMBIOS.push({
  id: 'correo-propio-con-codigo',
  que: 'Cambiar su propio correo desde «Mi perfil», con un código a la dirección nueva y su contraseña actual: todos los roles (admin, gestora, soporte, project manager, colaborador y tutor redactor, #708). Hasta ahora solo el tutor, y sin código. Al tutor y al tutor redactor no les sale el código mientras siga el freno de correos a tutores.',
  motivo: '#211: el correo es la credencial y se cambiaba sin comprobar nada (así quedaron 39 de 45 tutores de ISEIE sin poder entrar). Con el código, nadie se queda con una dirección que no existe.',
  filas: ['PATCH /api/auth/me/email', 'POST /api/auth/me/email/codigo'],
  roles: ['admin', 'gestor', 'soporte', 'project_manager', 'colaborador', 'tutor_redactor'],
  sentido: 'gana',
  aprobadoPor: 'Diego, 06/11',
});

// #1272 (Diego, 28/11): la opción A de la issue.
CAMBIOS.push({
  id: 'resumen-ventas-gestora',
  que: 'La gestora puede pedir el resumen de Ventas (las cinco tarjetas de arriba), recortado a lo suyo, como la serie, el desglose y los países. Las ventas por asesora, la tabla del equipo y las ventas sin formación siguen solo para el equipo de administración.',
  motivo: 'Prueba de usabilidad del 28/11: a la gestora `/ventas/resumen` le daba 403 y las tarjetas se quedaban cargando para siempre. El controlador ya la recortaba a lo suyo (`filtrosDeQuery` → `alcanceComercial`): no ve nada que no viera ya en la serie y el desglose.',
  filas: ['GET /api/ventas/resumen'],
  roles: ['gestor'],
  sentido: 'gana',
  aprobadoPor: 'Diego, 28/11',
});

/** ¿Está aprobado (o pendiente de aprobar en esta lista) que esta fila cambie para este rol? */
export function cambioPrevisto(filaId, rol) {
  return CAMBIOS.find((c) => c.filas.includes(filaId) && c.roles.includes(rol)) || null;
}

/**
 * Los cambios que dependen de los DATOS de una persona, no de su rol: solo los
 * ve el script con la base de verdad (`scripts/comparar-permisos.mjs`). Cada uno
 * dice cuándo explica una diferencia: `explica(contexto)` recibe
 *   { persona, fila, antes, despues, despuesSin }  —`despuesSin(cambio)` vuelve
 * a calcular el «después» deshaciendo esa parte (sin roles de más, con el rol a
 * medida activo…)— y devuelve true si la diferencia sale de ahí.
 */
export const CAMBIOS_POR_DATOS = [
  {
    id: 'roles-de-mas-cuentan',
    que: 'Los roles de más cuentan en todo: también donde antes solo se miraba el rol principal (facturas, tutores, el MCP de quien además es admin, permisos sueltos). WhatsApp no cambia, y un tutor sigue sin MCP aunque tenga otro rol (`nuncaPrincipal`).',
    motivo: 'Antes unas comprobaciones miraban los roles de más y otras no (checkPermission no; el menú solo el principal). Ahora una sola regla: basta con que uno de sus roles lo traiga. Salvo lo que el rol principal vetaba (QA de Diego, punto 6).',
    // WhatsApp, nunca: lo decide el rol principal, como antes. Una diferencia ahí es un fallo.
    explica: ({ persona, fila, antes, despuesSin }) => persona.roles_extra.length > 0 && fila.modulo !== 'whatsapp'
      && despuesSin('sinRolesDeMas') === antes,
    aprobadoPor: DIEGO,
  },
  {
    id: 'rol-a-medida-desactivado',
    que: 'Un rol a medida desactivado deja de aplicarse: la persona tiene lo de su rol.',
    motivo: 'Antes se aplicaba aunque estuviera desactivado (`findCustomRoleById` no miraba `active`).',
    explica: ({ persona, antes, despuesSin }) => persona.custom_role && persona.custom_role.active === false && despuesSin('rolAMedidaActivo') === antes,
    aprobadoPor: DIEGO,
  },
  {
    id: 'rol-a-medida-con-roles-de-mas',
    que: 'Quien tiene rol a medida y además roles de más suma lo de esos roles.',
    motivo: 'Los guardias (resolvePermission) ignoraban sus roles de más; /auth/me los sumaba. Ahora las dos cosas dicen lo mismo.',
    explica: ({ persona, antes, despuesSin }) => Boolean(persona.custom_role) && persona.roles_extra.length > 0 && despuesSin('sinRolesDeMas') === antes,
    aprobadoPor: DIEGO,
  },
  {
    id: 'cola-entera',
    que: 'Quien lleva la cola de facturación (antes, la casilla «factura_manager») también cobra proformas, sea cual sea su rol.',
    motivo: 'Antes la casilla abría tres de las cuatro rutas de la cola a cualquier rol, pero «cobrar proforma» además pedía ser admin o gestora. Ahora las cuatro son «Emitir desde la cola».',
    explica: ({ persona, fila, despues }) => persona.factura_manager && fila.id === 'POST /api/invoices/:id/cobrar-proforma' && despues === true,
    aprobadoPor: DIEGO,
  },
  {
    id: 'pantalla-y-servidor',
    que: 'Lo que se le dio o se le quitó a alguien (excepción o rol a medida) sobre una clave que antes solo miraba la pantalla —asignar, crear o editar prospectos, editar ventas, crear, editar o borrar productos, sincronizar WooCommerce— ahora vale también en el servidor.',
    motivo: 'Antes ese valor solo enseñaba o escondía el botón; la ruta miraba el rol. Diego (QA, punto 5): no se archiva ninguna clave en uso. Se quedan, y desde #423 la ruta y el botón dicen lo mismo.',
    explica: ({ antes, despuesSin }) => despuesSin('sinClavesDePantalla') === antes,
    aprobadoPor: DIEGO,
  },
  {
    id: 'soporte-a-superadmin',
    que: 'Quien era soporte y pasa a superadmin con soporte de rol de más (la cuenta de Diego, decisión del 26/10) lo puede todo, como cualquier superadmin.',
    motivo: 'Diego: «literalmente como superadmin, con soporte». Es un cambio de datos del día de producción; la simulación lo pasa con `--guion`.',
    explica: ({ persona, personaAntes, despues }) => persona.role === 'superadmin' && personaAntes?.role === 'soporte'
      && persona.roles_extra.includes('soporte') && despues === true,
    aprobadoPor: DIEGO,
  },
  {
    id: 'tutores-tablero',
    que: 'El tutor tiene tablero de tareas: «Ver su tablero» y «Editar tareas» de serie. Ve sus tareas y las de su equipo de TUTORES; el de desarrollo, no. Quien es tutor además de otro rol (una gestora que también da clase) también lo gana.',
    motivo: 'Diego (04/11): «un tablero de tutores separado del de colaboradores», para quien lleva las colaboraciones de los profesores y sus tutores. Las tareas que ve las decide el servicio (sus equipos); mover y comentar siguen siendo de quien la lleva o la supervisa.',
    explica: ({ persona, fila, despues }) => despues === true && fila.modulo === 'tasks'
      && [persona.role, ...persona.roles_extra].includes('tutor'),
    aprobadoPor: 'Diego, 04/11',
  },
  {
    id: 'superadmin-todo',
    que: 'El superadmin lo puede todo, también lo que una casilla o una regla suelta le quitaba (su WhatsApp apagado, el correo de «Mi perfil»).',
    motivo: 'En el catálogo el superadmin no tiene excepciones.',
    explica: ({ persona, despues }) => persona.role === 'superadmin' && despues === true,
    aprobadoPor: DIEGO,
  },
];

// #694 / #752 (Diego, 12/11): «MCP del colaborador: bloqueado siempre». Va por DATOS:
// de serie el colaborador no lo traía; lo pierde solo el que lo tenía con la casilla
// (o una excepción). Su `mcp.usar` ahora es `nunca` / `nuncaPrincipal`.
CAMBIOS_POR_DATOS.push({
  id: 'colaborador-sin-mcp',
  que: 'El colaborador no puede usar el MCP, ni con la casilla ni con excepción ni con un rol de más, como el tutor y el tutor redactor. El colaborador que lo tenía con la casilla lo pierde. En su ficha sale la casilla bloqueada, con el motivo.',
  motivo: 'Diego, 11/11 en la #694 («Nunca para ese rol: WhatsApp y el MCP para tutor, tutor redactor y colaborador») y 12/11 en la #752, sabiendo que el colaborador con la casilla lo pierde: «bloqueado siempre».',
  explica: ({ persona, fila, antes, despues }) => persona.role === 'colaborador' && fila.modulo === 'mcp' && antes === true && despues === false,
  aprobadoPor: 'Diego, 12/11',
});

/**
 * Lo que cambia en el MENÚ, por perfil (QA de Diego, punto 6: «soporte pierde
 * 10 entradas del menú; el admin con factura_manager gana Facturación»). Ningún
 * cambio de acceso: lo que sale llevaba a una página que ya respondía, y lo que
 * se va llevaba a una que daba 403. `rutas` dice, por entrada, la ruta que lo
 * demuestra; `menuSinCambioDeAcceso423.test.js` lo comprueba con las reglas de
 * antes y las de ahora, y la foto del menú (`menuPorPerfil423.test.jsx`) solo
 * deja pasar estas diferencias. `+` aparece, `-` desaparece.
 */
const ENTRADA_IMPAGOS = ['+ Finanzas › Impagos y suspensiones'];
const PRODUCTOS_PARA_TODOS = ['+ Académico › Productos', '+ Académico › Productos por categoría'];

export const CAMBIOS_DE_MENU = [
  {
    id: 'menu-mi-factura-con-ficha',
    // Solo se esconde del menú: la ruta sigue abierta y responde igual que antes (solo lo suyo).
    soloMenu: true,
    que: '«Mi factura» la ve quien tiene ficha viva en Facturas de colaboradores (colaborador, tutor redactor o vendedora de la lista, CRM#710); el super admin sin ficha deja de verla.',
    motivo: 'Las vendedoras de la lista suben su factura del mes, y las cuatro excepciones de la issue no tienen sección de factura (criterio 4 de la issue). El super admin lo puede todo, así que el menú se la enseñaba aunque no factura a nadie. El acceso no cambia: la ruta sigue abierta y solo devuelve lo suyo.',
    perfiles: {
      superadmin: ['- Equipo de Desarrollo › Mi factura'],
    },
    rutas: { 'Equipo de Desarrollo › Mi factura': 'GET /api/facturas-colaborador/mias' },
    // Diego lo aprobó el 19/11 en la sesión de trabajo: «sube todo y aprueba».
    aprobadoPor: 'Diego, 19/11',
  },
  {
    id: 'menu-mi-campus',
    que: '«Tutores › Mi campus»: la tutora ve sus cursos de Moodle con lo que tiene por corregir y sus dudas, y corrige desde el CRM (CRM#681).',
    motivo: 'Pantalla nueva dentro de «Mis cursos»: entra por el mismo permiso (`tutores.mis_cursos`) y el servidor solo enseña los cursos donde la tutora es profesora en Moodle.',
    perfiles: {
      superadmin: ['+ Tutores › Mi campus', '- Tutores › Mis cursos'],
      tutor: ['+ Tutores › Mi campus', '- Tutores › Mis cursos'],
      'gestora+tutor': ['+ Tutores › Mi campus', '- Tutores › Mis cursos'],
    },
    rutas: { 'Tutores › Mi campus': 'GET /api/tutores/mi-campus', 'Tutores › Mis cursos': 'GET /api/tutores/colaboraciones' },
    // «Mis cursos» (sus cursos y su parte) sale del menú pero NO se pierde: se abre desde
    // «Mi campus» («Tu parte · comisiones») y sigue en /mis-cursos (los correos enlazan ahí).
    seMueve: { 'Tutores › Mis cursos': 'Tutores › Mi campus' },
    // Diego lo aprobó el 19/11 en la sesión de trabajo: «sube todo y aprueba».
    aprobadoPor: 'Diego, 19/11',
  },
  {
    id: 'menu-claves-admin',
    que: '«Sistema › Claves y variables» la ve también el admin, con las claves de sus campus (CRM#632).',
    motivo: 'Va con el cambio `admin-ve-claves`: el admin ya puede leerlas en el servidor, y el menú se la enseña.',
    perfiles: {
      admin: ['+ Sistema › Claves y variables'],
      'gestora+admin': ['+ Sistema › Claves y variables'],
    },
    rutas: { 'Sistema › Claves y variables': 'GET /api/credentials/' },
    aprobadoPor: 'Diego, 03/11',
  },
  {
    id: 'menu-facturacion',
    que: '«Finanzas › Facturación» la ve quien puede facturar: el admin, quien lleva la cola (la casilla «factura_manager») y quien es admin como rol de más.',
    motivo: 'Antes la entrada preguntaba por `factura_manager` como si fuera un permiso y solo la veía el superadmin, aunque el servidor ya les dejaba entrar a todos ellos.',
    perfiles: {
      admin: ['+ Finanzas › Facturación'],
      'gestora con factura_manager': ['+ Finanzas › Facturación'],
      'gestora+admin': ['+ Finanzas › Facturación'],
    },
    rutas: { 'Finanzas › Facturación': 'GET /api/invoices/' },
    aprobadoPor: DIEGO,
  },
  {
    id: 'menu-sin-403',
    que: 'El menú deja de enseñar lo que daba 403: 11 entradas a soporte y 2 al project manager.',
    motivo: 'Soporte lo veía todo por un atajo del menú («ve todo»), y el project manager las pantallas de la gestora; al entrar, el servidor les respondía 403. Ninguno pierde nada que pudiera usar.',
    perfiles: {
      soporte: [
        '- Captación › Webhooks', '- Clientes › Diplomas', '- Conexión › Conectores', '- Conexión › Webhook de transferencias',
        '- Equipo de Desarrollo › Mi factura', '- Equipo de Desarrollo › Mi tablero', '- Finanzas › Facturas de colaboradores',
        '- Tutores › Comisiones', '- Tutores › Mis cursos', '- Tutores › Sin tutor', '- Tutores › Tutores',
      ],
      // Matrículas ya no: el project manager ve todo desde el 04/11 (`pm-ve-todo`).
      project_manager: ['- Principal › WhatsApp › Chat', '- Principal › WhatsApp › Conexión'],
    },
    rutas: {
      'Captación › Webhooks': 'GET /api/webhook-tokens/',
      'Clientes › Diplomas': 'GET /api/certifex/diplomas/solicitudes',
      'Conexión › Conectores': 'GET /api/connectors/',
      'Conexión › Webhook de transferencias': 'GET /api/webhooks-salientes/',
      'Equipo de Desarrollo › Mi factura': 'GET /api/facturas-colaborador/mias',
      'Equipo de Desarrollo › Mi tablero': 'GET /api/tasks/',
      'Finanzas › Facturas de colaboradores': 'GET /api/facturas-colaborador/facturas',
      'Tutores › Comisiones': 'GET /api/tutores/comisiones',
      'Tutores › Mis cursos': 'GET /api/tutores/colaboraciones',
      'Tutores › Sin tutor': 'GET /api/tutores/formaciones-sin-tutor',
      'Tutores › Tutores': 'GET /api/tutores/',
      'Principal › WhatsApp › Chat': 'GET /api/whatsapp/chats',
      'Principal › WhatsApp › Conexión': 'GET /api/whatsapp/conexion',
    },
    aprobadoPor: DIEGO,
  },
  {
    id: 'menu-sin-403-631',
    que: '«Sistema › Status» lo ve quien ve el estado, las credenciales o WooCommerce: la gestora deja de verlo. El project manager no pierde nada (ni Status ni el Banco de mensajes): desde el 04/11 los ve de verdad (`pm-ve-todo`).',
    motivo: 'La auditoría del 03/11 (#631): se les abrían y el servidor les daba 403 (`usaOSupervisa`; en Status, `status.view`, `credentials.view` y `woocommerce.view`, sin nada más que enseñar). Diego pidió esconder lo que no se puede usar.',
    perfiles: {
      gestora: ['- Sistema › Status'],
      'gestora+tutor': ['- Sistema › Status'],
      'gestora con factura_manager': ['- Sistema › Status'],
      'gestora con editar_fechas_factura': ['- Sistema › Status'],
      'gestora con usa_mcp': ['- Sistema › Status'],
      'gestora con diplomas.view': ['- Sistema › Status'],
      'gestora con tasks.close': ['- Sistema › Status'],
    },
    rutas: {
      'Sistema › Status': 'GET /api/status/piezas',
    },
    // Diego (04/11), sobre la PR #643: aprobado, salvo el project manager, que ve todo.
    aprobadoPor: 'Diego, 04/11',
  },
  {
    id: 'menu-pm-ve-todo',
    que: 'El project manager ve en el menú cada pantalla que puede ver (Diego, 04/11: «el project manager ve todo»), aunque la entrada se enseñara de serie solo al admin. Lo de dentro, de sus campus.',
    motivo: 'Va con el cambio `pm-ve-todo`: el servidor ya le deja leerlas, y el menú se las enseña. Las que ya podía abrir (Email, Formularios, Productos, Feedback…) se las escondía la lista de `roles` de la entrada.',
    perfiles: {
      project_manager: [
        '+ Análisis › Análisis IA', '+ Análisis › Feedback', '+ Análisis › Reportes',
        '+ Captación › Email', '+ Captación › Formularios', '+ Captación › Make', '+ Captación › Webhooks', '+ Captación › Widget web',
        '+ Catálogo › Cursos pendientes', '+ Catálogo › Productos', '+ Catálogo › Productos por categoría', '+ Catálogo › WooCommerce',
        '+ Clientes › Diplomas',
        '+ Conexión › Asignación de leads', '+ Conexión › Conectores', '+ Conexión › Moodle', '+ Conexión › Webhook de transferencias',
        '+ Finanzas › Comisiones', '+ Finanzas › Conversiones', '+ Finanzas › Cuentas por cobrar', '+ Finanzas › Cuentas por pagar',
        '+ Finanzas › Dashboard', '+ Finanzas › Egresos', '+ Finanzas › Facturas de colaboradores', '+ Finanzas › Ingresos',
        '+ Finanzas › Integraciones', '+ Finanzas › Nóminas', '+ Finanzas › Pagos Stripe', '+ Finanzas › Pendientes de facturar',
        '+ Principal › WhatsApp › Actividad', '+ Publicidad › Meta Ads',
        '+ Sistema › Claves y variables', '+ Sistema › Correos', '+ Sistema › Novedades', '+ Sistema › Registro',
        '+ Tutores › Consultas',
      ],
    },
    rutas: {
      'Análisis › Análisis IA': 'GET /api/reports-ia/:projectId',
      'Análisis › Feedback': 'GET /api/feedback/panel',
      'Análisis › Reportes': 'GET /api/informes/overview',
      'Captación › Email': 'GET /api/secuencias-email/',
      'Captación › Formularios': 'GET /api/forms/',
      'Captación › Make': 'GET /api/make-webhooks/',
      'Captación › Webhooks': 'GET /api/webhook-tokens/',
      'Captación › Widget web': 'GET /api/widget/config',
      'Catálogo › Cursos pendientes': 'GET /api/cursos-pendientes/',
      'Catálogo › Productos': 'GET /api/products/',
      'Catálogo › Productos por categoría': 'GET /api/products/',
      'Catálogo › WooCommerce': 'GET /api/woocommerce/credentials',
      'Clientes › Diplomas': 'GET /api/certifex/diplomas/solicitudes',
      'Conexión › Asignación de leads': 'GET /api/asignacion/',
      'Conexión › Conectores': 'GET /api/connectors/',
      'Conexión › Moodle': 'GET /api/moodle/campus',
      'Conexión › Webhook de transferencias': 'GET /api/webhooks-salientes/',
      'Finanzas › Comisiones': 'GET /api/commissions/',
      'Finanzas › Conversiones': 'GET /api/conversions/',
      'Finanzas › Cuentas por cobrar': 'GET /api/accounting/receivable',
      'Finanzas › Cuentas por pagar': 'GET /api/accounts-payable/',
      'Finanzas › Dashboard': 'GET /api/accounting/dashboard',
      'Finanzas › Egresos': 'GET /api/expenses/',
      'Finanzas › Facturas de colaboradores': 'GET /api/facturas-colaborador/facturas',
      'Finanzas › Ingresos': 'GET /api/conversions/',
      'Finanzas › Integraciones': 'GET /api/integrations/',
      'Finanzas › Nóminas': 'GET /api/payroll/periods',
      'Finanzas › Pagos Stripe': 'GET /api/stripe-payments/',
      'Finanzas › Pendientes de facturar': 'GET /api/invoices/',
      'Principal › WhatsApp › Actividad': 'GET /api/whatsapp/actividad',
      'Publicidad › Meta Ads': 'GET /api/meta-ads/dashboard',
      'Sistema › Claves y variables': 'GET /api/credentials/',
      'Sistema › Correos': 'GET /api/correos/',
      'Sistema › Novedades': 'GET /api/novedades/',
      'Sistema › Registro': 'GET /api/registro/',
      'Tutores › Consultas': 'GET /api/consultas/',
    },
    aprobadoPor: 'Diego, 04/11',
  },
  {
    id: 'tutores-tablero',
    que: '«Mi tablero» la ve también el tutor: su tablero de tutores.',
    motivo: 'Va con el cambio `tutores-tablero`: el tutor gana «Ver su tablero» y la ruta del tablero (Diego, 04/11).',
    perfiles: {
      tutor: ['+ Equipo de Desarrollo › Mi tablero'],
      'gestora+tutor': ['+ Equipo de Desarrollo › Mi tablero'],
    },
    rutas: { 'Equipo de Desarrollo › Mi tablero': 'GET /api/tasks/' },
    aprobadoPor: 'Diego, 04/11',
  },
  {
    id: 'menu-sin-pantallas-ia',
    que: 'Las pantallas de IA del CRM salen del menú y del buscador para todos: «Análisis › Análisis IA» (y «Pregunta a tus datos» y «Chat IA», que la foto ya no tenía). Su dirección lleva al inicio.',
    motivo: 'Diego (10/11/2026): el chatbot de IA del CRM ya no va, porque se usa Claude por el MCP (#30). Solo se esconden: el acceso no cambia, el servidor responde igual y el código se queda. Se vuelven a encender las tres con `VITE_PANTALLAS_IA=1` en el frontal.',
    // Solo menú: no cambia el acceso (ni gana ni pierde nadie), así que la ruta
    // no tiene que dar 403. `menuSinCambioDeAcceso423` comprueba que sigue ahí.
    soloMenu: true,
    perfiles: {
      superadmin: ['- Análisis › Análisis IA'],
      admin: ['- Análisis › Análisis IA'],
      soporte: ['- Análisis › Análisis IA'],
      'gestora+admin': ['- Análisis › Análisis IA'],
      // Lo ganaba con `menu-pm-ve-todo` (04/11): este cambio lo anula.
      project_manager: ['- Análisis › Análisis IA'],
    },
    rutas: { 'Análisis › Análisis IA': 'GET /api/reports-ia/:projectId' },
    aprobadoPor: 'Diego, 10/11',
  },
  {
    id: 'menu-sin-proximamente-534',
    que: 'Las entradas de «Próximamente» salen del menú: «Captación › Campañas», «Captación › Tráfico orgánico» y «Publicidad › Google Ads» (CRM#534, parte 3).',
    motivo: 'Manuel (29/10) y la maqueta de Diego (03/11): «fuera del menú hasta que funcionen». No llevan a ninguna pantalla —se pintan apagadas, sin enlace—, así que no cambia el acceso de nadie. Vuelven al menú cuando exista su pantalla.',
    // Solo menú y sin ruta (`null`): no hay pantalla detrás.
    soloMenu: true,
    perfiles: Object.fromEntries(['superadmin', 'admin', 'soporte', 'gestora+admin'].map((p) => [p, [
      '- Captación › Campañas', '- Captación › Tráfico orgánico', '- Publicidad › Google Ads',
    ]])),
    rutas: { 'Captación › Campañas': null, 'Captación › Tráfico orgánico': null, 'Publicidad › Google Ads': null },
    aprobadoPor: 'Diego, 18/11',
  },
  {
    id: 'historial-de-tareas',
    que: '«Equipo de Desarrollo › Por revisar» desaparece y en su sitio sale «Historial de tareas» a quien tiene tablero (CRM#707).',
    motivo: 'Diego y Carlos (10/11): quien hace la tarea la pasa a «Hecha» él mismo; las de programación las cierra Diego. Ya no hay una bandeja de «por aprobar» ni su contador (tampoco para Carlos): la pantalla y su ruta (`/api/tasks/review`) se quitan enteras. El historial enseña lo hecho con el alcance del tablero: no abre nada que no se viera ya en «Mi tablero».',
    perfiles: {
      superadmin: ['- Equipo de Desarrollo › Por revisar', '+ Equipo de Desarrollo › Historial de tareas'],
      admin: ['- Equipo de Desarrollo › Por revisar', '+ Equipo de Desarrollo › Historial de tareas'],
      'gestora+admin': ['- Equipo de Desarrollo › Por revisar', '+ Equipo de Desarrollo › Historial de tareas'],
      // Quien tiene tablero sin «Aprobar y cerrar»: no tenía «Por revisar» y gana el historial de lo suyo.
      colaborador: ['+ Equipo de Desarrollo › Historial de tareas'],
      tutor: ['+ Equipo de Desarrollo › Historial de tareas'],
      'gestora+tutor': ['+ Equipo de Desarrollo › Historial de tareas'],
    },
    rutas: {
      'Equipo de Desarrollo › Por revisar': 'GET /api/tasks/review',
      'Equipo de Desarrollo › Historial de tareas': 'GET /api/tasks/historial',
    },
    // La pantalla se va con su ruta: no es que se le cierre a alguien, es que ya no existe.
    quitadas: ['Equipo de Desarrollo › Por revisar'],
    aprobadoPor: 'Diego, 10/11',
  },
  {
    id: 'menu-entradas-de-angel-631',
    que: '«Conexión › Moodle» sale a superadmin, admin y gestora+admin (CRM#408), y «Catálogo › Cursos pendientes» a la gestora (CRM#401).',
    motivo: 'Las añadió Ángel el 29/10 y no estaban apuntadas: la foto del menú las daba como sobrantes (#631). Diego las aprobó el 06/11. La tercera, «Análisis › Pregunta a tus datos» (CRM#390), ya no sale: la quitó `menu-sin-pantallas-ia`.',
    perfiles: {
      superadmin: ['+ Conexión › Moodle'],
      admin: ['+ Conexión › Moodle'],
      'gestora+admin': ['+ Conexión › Moodle'],
      gestora: ['+ Catálogo › Cursos pendientes'],
      'gestora+tutor': ['+ Catálogo › Cursos pendientes'],
      'gestora con factura_manager': ['+ Catálogo › Cursos pendientes'],
      'gestora con editar_fechas_factura': ['+ Catálogo › Cursos pendientes'],
      'gestora con usa_mcp': ['+ Catálogo › Cursos pendientes'],
      'gestora con diplomas.view': ['+ Catálogo › Cursos pendientes'],
      'gestora con tasks.close': ['+ Catálogo › Cursos pendientes'],
    },
    rutas: {
      'Conexión › Moodle': 'GET /api/moodle/campus',
      'Catálogo › Cursos pendientes': 'GET /api/cursos-pendientes/',
    },
    aprobadoPor: 'Diego, 06/11',
  },
  {
    id: 'menu-disputas-stripe-396',
    que: '«Finanzas › Disputas de Stripe»: las disputas abiertas de cada cuenta de Stripe, por empresa y por campus, solo lectura (CRM#396). La ve quien tiene `stripe.edit` («llevar las disputas»), cada uno en sus campus.',
    motivo: 'Tarea #396 del tablero (Manuel): ver las disputas abiertas por empresa y proyecto. No cambia el acceso: `stripe.edit` ya decidía las disputas en Pagos Stripe.',
    perfiles: {
      superadmin: ['+ Finanzas › Disputas de Stripe'],
      admin: ['+ Finanzas › Disputas de Stripe'],
      soporte: ['+ Finanzas › Disputas de Stripe'],
      'gestora+admin': ['+ Finanzas › Disputas de Stripe'],
    },
    rutas: {
      'Finanzas › Disputas de Stripe': 'GET /api/stripe-payments/disputas',
    },
    // Aprobado por Diego el 18/11, tras probarla en /testeo (permisos por rol, filtros, sin claves, solo lectura y móvil).
    aprobadoPor: 'Diego, 18/11',
  },
  {
    id: 'menu-actividad-paypal-incidencias',
    que: '«Equipo de Desarrollo › Actividad» (Monitask), «Finanzas › PayPal y banco» (cobros de PayPal y extractos del banco) y «Sistema › Incidencias» salen en el menú a quien tiene su permiso.',
    motivo: 'Entraron con sus funciones y no se habían apuntado aquí: la foto del menú las daba como sobrantes (menuPorPerfil423 en rojo en los dos staging). Diego las aprobó las tres el 18/11. «Actividad» y «PayPal y banco» siguen detrás de su interruptor: en producción no se ven hasta que se encienda. «PayPal y banco» la ven también soporte y project manager, por su permiso.',
    perfiles: {
      superadmin: ['+ Equipo de Desarrollo › Actividad', '+ Finanzas › PayPal y banco', '+ Sistema › Incidencias'],
      admin: ['+ Equipo de Desarrollo › Actividad', '+ Finanzas › PayPal y banco', '+ Sistema › Incidencias'],
      'gestora+admin': ['+ Equipo de Desarrollo › Actividad', '+ Finanzas › PayPal y banco', '+ Sistema › Incidencias'],
      soporte: ['+ Finanzas › PayPal y banco', '+ Sistema › Incidencias'],
      project_manager: ['+ Finanzas › PayPal y banco'],
      gestora: ['+ Sistema › Incidencias'],
      'gestora+tutor': ['+ Sistema › Incidencias'],
      'gestora con factura_manager': ['+ Sistema › Incidencias'],
      'gestora con editar_fechas_factura': ['+ Sistema › Incidencias'],
      'gestora con usa_mcp': ['+ Sistema › Incidencias'],
      'gestora con diplomas.view': ['+ Sistema › Incidencias'],
      'gestora con tasks.close': ['+ Sistema › Incidencias'],
    },
    rutas: {
      'Equipo de Desarrollo › Actividad': 'GET /api/monitask/actividad',
      'Finanzas › PayPal y banco': 'GET /api/cobros-externos/estado',
      'Sistema › Incidencias': 'GET /api/incidencias/',
    },
    // Aprobado por Diego el 18/11 en la sesión de trabajo: «apruébalas las tres».
    aprobadoPor: 'Diego, 18/11',
  },
  {
    id: 'menu-links-de-pago-680',
    que: '«Comercial › Links de pago»: la lista de links de Stripe (estado, alumno, programa, venta, importe, quién lo creó, caducidad y pago) con «Crear link de pago». La ve quien tiene `links_pago.crear` o `links_pago.ver_todos`, y solo con los links encendidos en el servidor.',
    motivo: 'Diego (19/11): «no sé cómo hacer los enlaces de pago, tampoco hay una opción en el menú». No cambia el acceso: `GET /api/links-pago` ya respondía a esos permisos desde la tarjeta de la ficha (#680).',
    perfiles: {
      superadmin: ['+ Comercial › Links de pago'],
      admin: ['+ Comercial › Links de pago'],
      soporte: ['+ Comercial › Links de pago'],
      gestora: ['+ Comercial › Links de pago'],
      'gestora+admin': ['+ Comercial › Links de pago'],
      'gestora+tutor': ['+ Comercial › Links de pago'],
      'gestora con factura_manager': ['+ Comercial › Links de pago'],
      'gestora con editar_fechas_factura': ['+ Comercial › Links de pago'],
      'gestora con usa_mcp': ['+ Comercial › Links de pago'],
      'gestora con diplomas.view': ['+ Comercial › Links de pago'],
      'gestora con tasks.close': ['+ Comercial › Links de pago'],
    },
    rutas: {
      'Comercial › Links de pago': 'GET /api/links-pago/',
    },
    // La escribe Claude principal con el sí de Diego.
    aprobadoPor: 'Pendiente de Diego',
  },
  {
    id: 'menu-testeo-solo-diseno',
    que: 'El apartado «Testeo» del menú (TESTEO2, SUITE DASH y «Las 22 primitivas») sale solo a superadmin, admin y soporte. Solo existe en /testeo y en local; en producción no sale a nadie.',
    motivo: 'QA de /testeo del 18/11: a una gestora le salían la maqueta del rediseño, la referencia y el muestrario de primitivas, que son herramientas de diseño y no pantallas de trabajo. Solo se esconden: no tienen ruta del servidor y sus páginas siguen abriendo igual.',
    // Solo menú: no tienen ruta del servidor (`null`), el acceso no cambia.
    soloMenu: true,
    perfiles: Object.fromEntries([
      'gestora', 'project_manager', 'gestora+tutor', 'gestora con factura_manager', 'gestora con editar_fechas_factura',
      'gestora con usa_mcp', 'gestora con diplomas.view', 'gestora con tasks.close',
    ].map((perfil) => [perfil, ['- Testeo › TESTEO2', '- Testeo › SUITE DASH', '- Testeo › Las 22 primitivas']])),
    rutas: { 'Testeo › TESTEO2': null, 'Testeo › SUITE DASH': null, 'Testeo › Las 22 primitivas': null },
    aprobadoPor: 'Pendiente de Diego (QA de /testeo del 18/11)',
  },
  {
    id: 'menu-conciliacion-905',
    que: '«Finanzas › Conciliación»: facturas emitidas sin cobro y cobros sin factura, por campus y por mes, con «Enlazar» y «Enlazar todas las seguras» (CRM#905). La ve quien tiene `facturas.gestionar` («asociar a una venta»), admin y super admin de serie, cada uno en sus campus. Una gestora con el permiso por excepción no la ve ni concilia: es de administración.',
    motivo: 'Diego (18/11): enlazó a mano en producción 89 facturas sin cobro; quedan unas 56 y unos 400 cobros sin factura, y tiene que poder hacerlo administración desde el CRM. No cambia el acceso: `facturas.gestionar` ya asociaba una factura a una venta. La pestaña de los cargos de Stripe (CRM#906) irá dentro de esta misma entrada.',
    perfiles: {
      superadmin: ['+ Finanzas › Conciliación'],
      admin: ['+ Finanzas › Conciliación'],
      'gestora+admin': ['+ Finanzas › Conciliación'],
    },
    rutas: {
      'Finanzas › Conciliación': 'GET /api/conciliacion/facturas-cobros',
    },
    aprobadoPor: 'Pendiente de Diego (CRM#905)',
  },
  {
    id: 'menu-conciliacion-cargos-stripe-906',
    que: '«Finanzas › Conciliación › Cargos de Stripe»: los cargos de Stripe cobrados que no están en ningún cobro del CRM, por campus y por mes, con su cobro candidato para enlazarlo, apuntarlo en la venta del alumno o crear la venta (CRM#906). La pestaña la ve quien tiene `stripe.edit`, cada uno en sus campus; por eso la entrada «Conciliación» le sale también a soporte, que tiene `stripe.edit` y no `facturas.gestionar` (solo verá esta pestaña).',
    motivo: 'Diego (18/11): quedaban unos 246 cargos (unos 62.000 €) sin enlazar en el 360 y se enlazaban a mano en la base. No cambia el acceso: `stripe.edit` ya asociaba cargos en Pagos Stripe.',
    perfiles: {
      soporte: ['+ Finanzas › Conciliación'],
    },
    rutas: {
      'Finanzas › Conciliación': 'GET /api/stripe-payments/conciliacion',
    },
    aprobadoPor: 'Pendiente de Diego (CRM#906)',
  },
  {
    id: 'menu-cursos-moodle-957',
    que: '«Académico › Cursos de Moodle» (y la pestaña del mismo nombre en Productos): cada producto del catálogo de un campus con su curso de Moodle, o «Sin curso», y elegirlo de la lista de cursos de su Moodle, cambiarlo o quitarlo (CRM#957). Avisa de los productos vendidos sin curso. La ve quien tiene `moodle.cursos_producto`, clave nueva: admin y soporte de serie, cada uno en sus campus.',
    motivo: 'Diego (19/11, CRM#957, a petición de CRM-ISEIE#355): sin esta unión la matrícula automática (#767) no sabe en qué curso matricular a quien compra. Hasta ahora solo se podía con SQL a mano en `moodle_cursos_producto`.',
    // Diego, 25/11: apartado Moodle. La entrada sigue siendo la misma; desde ese día vive en
    // el bloque «Moodle» (`bloquesDelMenu.js`), y aquí se nombra ya con su sitio nuevo.
    perfiles: {
      superadmin: ['+ Moodle › Cursos de Moodle'],
      admin: ['+ Moodle › Cursos de Moodle'],
      soporte: ['+ Moodle › Cursos de Moodle'],
      'gestora+admin': ['+ Moodle › Cursos de Moodle'],
    },
    rutas: {
      'Moodle › Cursos de Moodle': 'GET /api/moodle/campus/:id/productos-cursos',
    },
    aprobadoPor: 'Pendiente de Diego (CRM#957)',
  },
  {
    id: 'menu-por-permiso-productos',
    que: 'El menú decide por PERMISO, no por rol (#423: «el rol solo vale para el ALCANCE»): una entrada que pide `permiso` sale a quien lo tiene, sea cual sea su rol. Una gestora con permisos de admin dados como excepción ve sus pantallas. A una gestora normal solo le aparecen «Productos» y «Productos por categoría» (su rol trae `products.view` de serie); las demás entradas cuyo permiso trae de serie su rol siguen por rol (`seguirPorRol`) hasta que Diego decida.',
    motivo: 'Diego (23/11): «los productos los ven todos, de todos». Una gestora con permisos de admin como excepción perdía «Productos» aunque tuviera `products.view`. No cambia el acceso: `GET /api/products` ya respondía a la gestora (ahora, además, de cualquier campus).',
    perfiles: {
      'gestora': PRODUCTOS_PARA_TODOS,
      'gestora+tutor': PRODUCTOS_PARA_TODOS,
      'gestora con factura_manager': PRODUCTOS_PARA_TODOS,
      'gestora con editar_fechas_factura': PRODUCTOS_PARA_TODOS,
      'gestora con usa_mcp': PRODUCTOS_PARA_TODOS,
      'gestora con diplomas.view': PRODUCTOS_PARA_TODOS,
      'gestora con tasks.close': PRODUCTOS_PARA_TODOS,
    },
    rutas: {
      'Académico › Productos': 'GET /api/products/',
      'Académico › Productos por categoría': 'GET /api/products/',
    },
    aprobadoPor: 'Pendiente de Diego (menú por permiso)',
  },
  {
    id: 'menu-google-analytics-55',
    que: '«Publicidad › Google Analytics»: visitas de la web por día, por canal y por página de entrada, cruzadas con prospectos y ventas (CRM#55). La ve quien tiene `google_analytics.view`, clave nueva: admin, soporte y project manager de serie, cada uno en sus campus. Sincronizar a mano, `google_analytics.edit` (admin y soporte).',
    motivo: 'CRM#55: el embudo empezaba cuando alguien deja su teléfono; con GA4 se ve lo de antes, y si un curso no vende porque no lo ven o porque no convence.',
    perfiles: {
      superadmin: ['+ Publicidad › Google Analytics'],
      admin: ['+ Publicidad › Google Analytics'],
      soporte: ['+ Publicidad › Google Analytics'],
      project_manager: ['+ Publicidad › Google Analytics'],
      'gestora+admin': ['+ Publicidad › Google Analytics'],
    },
    rutas: {
      'Publicidad › Google Analytics': 'GET /api/google-analytics/estado',
    },
    aprobadoPor: 'Pendiente de Diego (CRM#55)',
  },
  {
    id: 'menu-trafico-organico-36',
    que: '«Publicidad › Tráfico orgánico»: clics, impresiones, CTR y posición de Google comparados con el periodo anterior, las búsquedas, las páginas con muchas impresiones y CTR bajo y las páginas de formación sin indexar (CRM#36). La ve quien tiene `search_console.view`, clave nueva: admin, soporte y project manager de serie, cada uno en sus campus. Sincronizar a mano, `search_console.edit` (admin y soporte).',
    motivo: 'CRM#36 (tarea 222 de Carlos): hacer el análisis SEO desde el CRM sin entrar en Search Console. Sustituye a «Campañas › Tráfico orgánico», que decía «Aún no conectado» y había salido del menú (#534).',
    perfiles: {
      superadmin: ['+ Publicidad › Tráfico orgánico'],
      admin: ['+ Publicidad › Tráfico orgánico'],
      soporte: ['+ Publicidad › Tráfico orgánico'],
      project_manager: ['+ Publicidad › Tráfico orgánico'],
      'gestora+admin': ['+ Publicidad › Tráfico orgánico'],
    },
    rutas: {
      'Publicidad › Tráfico orgánico': 'GET /api/search-console/estado',
    },
    aprobadoPor: 'Pendiente de Diego (CRM#36)',
  },
  {
    id: 'menu-apostillas',
    que: 'Clientes › Apostillas (el trámite de la Apostilla de La Haya) sale a todos los que entran al CRM: admin, gestoras, líder, soporte y project manager. Tutores y colaboradores, no.',
    motivo: 'CRM#1130 / CRM-ISEIE#786 (Diego, 25/11/2026): «lo ven todos», un producto propio que tiene que poder medirse. Es una pantalla nueva con su permiso `apostillas.view` y su ruta nueva: nadie pierde nada.',
    perfiles: Object.fromEntries([
      'superadmin', 'admin', 'soporte', 'project_manager', 'gestora', 'gestora+admin', 'gestora+tutor',
      'gestora con factura_manager', 'gestora con editar_fechas_factura', 'gestora con usa_mcp',
      'gestora con diplomas.view', 'gestora con tasks.close',
    ].map((perfil) => [perfil, ['+ Comercial › Apostillas']])),
    rutas: { 'Comercial › Apostillas': 'GET /api/apostillas/' },
    aprobadoPor: 'Diego, 25/11',
  },
  {
    id: 'menu-mi-campus-administracion',
    que: '«Mi campus» sale también a admin (y a quien tenga `tutores.campus_administracion`): la vista de administración, con todos los cursos del Moodle de sus campus. El super admin ya la veía. Tutoras y redactoras, igual.',
    motivo: 'Diego (25/11/2026): «que los admin puedan verlo también y los superadmin». Bárbara (ISEIE) revisa los 314 cursos y no es profesora en ninguno. Es un permiso nuevo con su ruta nueva y solo lee: nadie pierde nada.',
    // Diego, 25/11: apartado Moodle. «Mi campus» vive desde ese día en el bloque «Moodle».
    perfiles: {
      admin: ['+ Moodle › Mi campus'],
      'gestora+admin': ['+ Moodle › Mi campus'],
    },
    rutas: { 'Moodle › Mi campus': 'GET /api/tutores/mi-campus/administracion' },
    aprobadoPor: 'Diego, 25/11',
  },
  {
    id: 'menu-apartado-moodle',
    que: 'Un apartado «Moodle» en el menú con todo lo de Moodle junto (Mi campus, Consultas, Cursos y alumnos, Cursos de Moodle, Cursos pendientes y Diplomas, que solo cambian de sitio) y una entrada nueva, «Moodle › Conexión del campus», que lleva a la tarjeta Moodle de Integraciones. La ve quien ya veía «Integraciones»: superadmin, admin, soporte, gestora+admin y project manager.',
    motivo: 'Diego, 25/11: apartado Moodle («necesito que en el menú salga un apartado de Moodle, porque no se entiende del todo, y poder meter todo lo de Moodle ahí»). La conexión del campus es la misma pantalla de Integraciones con el mismo permiso (`integrations.view`): nadie gana ni pierde nada.',
    perfiles: Object.fromEntries(['superadmin', 'admin', 'soporte', 'gestora+admin', 'project_manager']
      .map((perfil) => [perfil, ['+ Moodle › Conexión del campus']])),
    rutas: { 'Moodle › Conexión del campus': 'GET /api/integrations/' },
    aprobadoPor: 'Diego, 25/11',
  },
  {
    id: 'menu-google-ads-54',
    que: '«Publicidad › Google Ads»: campañas, grupos y anuncios de Google con su gasto, y los prospectos, ventas y coste por venta que han traído al CRM (CRM#54). La ve quien tiene `google_ads.view`, clave nueva: admin, soporte y project manager de serie, cada uno en sus campus. Sincronizar a mano y asociar una campaña a otro campus, `google_ads.edit` (admin y soporte).',
    motivo: 'CRM#54: el CRM no sabía nada de Google Ads; ni gasto, ni campañas. Sustituye a «Campañas › Google Ads», que enseñaba «Aún no conectado» (#216).',
    perfiles: {
      superadmin: ['+ Publicidad › Google Ads'],
      admin: ['+ Publicidad › Google Ads'],
      soporte: ['+ Publicidad › Google Ads'],
      project_manager: ['+ Publicidad › Google Ads'],
      'gestora+admin': ['+ Publicidad › Google Ads'],
    },
    rutas: {
      'Publicidad › Google Ads': 'GET /api/google-ads/estado',
    },
    aprobadoPor: 'Diego, 27/11',
  },
  {
    id: 'menu-tareas-programadas',
    que: '«Sistema › Módulos y tareas programadas», nueva: cada tarea programada con su encendido, su ritmo y su hora, cuándo corrió y cómo le fue. Solo el super admin (`tareas_programadas.view`, clave nueva).',
    motivo: 'CRM#1276 (Diego, 28/11): «una pantalla Módulos y tareas programadas en Configuración, solo para superadmin». Es una pantalla nueva con su permiso y su ruta nuevos: nadie pierde nada.',
    perfiles: { superadmin: ['+ Sistema › Módulos y tareas programadas'] },
    rutas: { 'Sistema › Módulos y tareas programadas': 'GET /api/tareas-programadas/' },
    aprobadoPor: 'Diego, 28/11',
  },  {
    id: 'menu-impagos-1439',
    que: '«Finanzas › Impagos y suspensiones», nueva: las cuotas que vencen hoy sin pagar, las que se suspenden mañana, los alumnos suspendidos en Moodle por impago, los reactivados y lo que se dejó sin suspender (CRM#1439). La ve quien tiene `impagos.view`, clave nueva: admin, gestora (lo suyo), soporte y project manager de serie, cada uno en sus campus. Encender la suspensión de un campus es otra clave (`impagos.ajustes`), que ningún rol trae de serie.',
    motivo: 'CRM#1439 (Carlos, 07/12, tablero #1394): «vista en Cobros: vencen hoy, se suspenden mañana, suspendidos por impago y reactivados». Pantalla y permiso nuevos: nadie pierde nada.',
    perfiles: {
      superadmin: ENTRADA_IMPAGOS,
      admin: ENTRADA_IMPAGOS,
      soporte: ENTRADA_IMPAGOS,
      gestora: ENTRADA_IMPAGOS,
      project_manager: ENTRADA_IMPAGOS,
      'gestora+admin': ENTRADA_IMPAGOS,
      'gestora+tutor': ENTRADA_IMPAGOS,
      'gestora con factura_manager': ENTRADA_IMPAGOS,
      'gestora con editar_fechas_factura': ENTRADA_IMPAGOS,
      'gestora con usa_mcp': ENTRADA_IMPAGOS,
      'gestora con diplomas.view': ENTRADA_IMPAGOS,
      'gestora con tasks.close': ENTRADA_IMPAGOS,
    },
    rutas: { 'Finanzas › Impagos y suspensiones': 'GET /api/impagos/resumen' },
    aprobadoPor: 'Diego, 08/12',
  },
  {
    id: 'menu-subir-al-campus',
    que: '«Moodle › Subir al campus», nueva: subir a un módulo de un curso de Moodle archivos, vídeos, enlaces, páginas, tareas, H5P y SCORM (plugin local_crm 1.19.0). La ve quien tiene `moodle.subir_contenido`, clave nueva: tutora redactora, admin y soporte de serie, cada uno en sus campus, y solo con CONTENIDO_MOODLE_EN_PRODUCCION encendido.',
    motivo: 'Diego (11/12/2026): «necesito que los tutores redactores puedan subir cosas de módulos desde el CRM… subir archivos, crear tareas, vídeos y todo eso para el Moodle». Pantalla, permiso y rutas nuevos; solo añade en Moodle: nadie pierde nada.',
    perfiles: Object.fromEntries(['superadmin', 'admin', 'soporte', 'gestora+admin']
      .map((perfil) => [perfil, ['+ Moodle › Subir al campus']])),
    rutas: { 'Moodle › Subir al campus': 'GET /api/moodle/contenido/campus' },
    aprobadoPor: 'Diego, 11/12',
  },
  {
    id: 'menu-notificaciones-tutora-1420',
    que: '«Sistema › Notificaciones» para quien es SOLO tutora: la pantalla entera de sus avisos y «Qué avisos quiero». La campana ya la veía y el servidor ya le dejaba `/api/notifications`; faltaban la ruta (la echaba a «Mi campus») y la entrada del menú.',
    motivo: 'CRM#1420 (Diego, 08/12): «La tutora en Notificaciones: sí, que entre». Solo sus avisos: el servidor le devuelve los suyos y nada más.',
    perfiles: { tutor: ['+ Sistema › Notificaciones'] },
    rutas: { 'Sistema › Notificaciones': 'GET /api/notifications/' },
    aprobadoPor: 'Diego, 08/12',
  },
  {
    id: 'menu-notificaciones-colaborador-1420',
    que: '«Sistema › Notificaciones» también para quien es SOLO colaborador o SOLO tutora redactora, por lo mismo que la tutora: tienen la misma campana y «Ver todas» los devolvía al tablero.',
    motivo: 'Encontrado al hacer el de la tutora (CRM#1420); Diego lo aprobó el 14/12 para colaborador y tutora redactora.',
    perfiles: { colaborador: ['+ Sistema › Notificaciones'] },
    rutas: { 'Sistema › Notificaciones': 'GET /api/notifications/' },
    aprobadoPor: 'Diego, 14/12',
  },
  {
    id: 'menu-app-escritorio-1572',
    que: '«WhatsApp › App de escritorio», nueva: bajar la app de Windows que manda los chats al CRM cada noche, sacar su código y ver cómo va. La ve quien ya tiene «Usar su WhatsApp» (`whatsapp.usar`): los mismos que ven «WhatsApp › Conexión». La tabla de todo el equipo pide además `whatsapp.supervisar`.',
    motivo: 'CRM#1572 (encargo de Carlos, 16/12). Diego decidió la app (19/12) y aprobó fusionar la PR #1613. Solo añade en WhatsApp: nadie pierde nada.',
    perfiles: Object.fromEntries(['superadmin', 'admin', 'soporte', 'gestora', 'gestora+admin', 'gestora+tutor',
      'gestora con factura_manager', 'gestora con editar_fechas_factura', 'gestora con usa_mcp', 'gestora con diplomas.view', 'gestora con tasks.close']
      .map((perfil) => [perfil, ['+ Principal › WhatsApp › App de escritorio']])),
    rutas: { 'Principal › WhatsApp › App de escritorio': 'GET /api/whatsapp-app/mia' },
    aprobadoPor: 'Diego, 19/12',
  },
  {
    id: 'menu-cifras-1441',
    que: '«Más › Informes › Cifras»: el ranking del equipo, los productos vendidos, el embudo y la actividad que antes iban plegados debajo de «Hoy». Los mismos datos y los mismos permisos que «Hoy»; la gestora llega desde el enlace «Ver cifras» de su «Hoy».',
    motivo: 'Rediseño (CRM#1441, pasada 3): «Hoy» se queda con lo del día y lo demás pasa a su pantalla. No cambia el acceso: la pantalla usa las mismas consultas que «Hoy».',
    // Solo menú: la página pide lo mismo que «Hoy», sin ruta nueva en el servidor.
    soloMenu: true,
    perfiles: Object.fromEntries(['superadmin', 'admin', 'soporte', 'gestora+admin']
      .map((perfil) => [perfil, ['+ Más › Informes › Cifras']])),
    rutas: { 'Más › Informes › Cifras': null },
    aprobadoPor: 'Pendiente de Diego (CRM#1441)',
  },
  {
    id: 'menu-lectura-de-mensajes-con-ia',
    que: 'Entrada nueva «Lectura de mensajes con IA», junto a MCP y Conectores: conectar el Claude que lee los chats de WhatsApp de una empresa, y quién lo ha pedido.',
    motivo: 'Diego (23/12): una empresa por Claude, con su archivo de instrucciones y su horario desde el CRM. La ve quien ya ve Conectores (`connectors.view`).',
    perfiles: {
      superadmin: ['+ Conexión › Lectura de mensajes con IA'],
      admin: ['+ Conexión › Lectura de mensajes con IA'],
      project_manager: ['+ Conexión › Lectura de mensajes con IA'],
      'gestora+admin': ['+ Conexión › Lectura de mensajes con IA'],
    },
    rutas: { 'Conexión › Lectura de mensajes con IA': 'GET /api/connectors/lectura-mensajes' },
    aprobadoPor: 'Diego, 23/12',
  },
];

/**
 * `{ perfil: ['+ …', '- …'] }`, todos los cambios de menú juntos, en orden: si
 * uno posterior quita lo que otro anterior añadía (o al revés), se anulan y la
 * entrada queda como en la foto (`menu-sin-pantallas-ia` sobre `menu-pm-ve-todo`).
 */
export function cambiosDeMenuPorPerfil() {
  const out = {};
  for (const c of CAMBIOS_DE_MENU) {
    for (const [perfil, lineas] of Object.entries(c.perfiles)) {
      const lista = out[perfil] || [];
      for (const l of lineas) {
        const contraria = `${l[0] === '+' ? '-' : '+'}${l.slice(1)}`;
        const i = lista.indexOf(contraria);
        if (i >= 0) lista.splice(i, 1); else lista.push(l);
      }
      out[perfil] = lista;
    }
  }
  return out;
}

/**
 * Reglas nuevas que la comparación no ve, pero que cambian lo que se puede
 * hacer: las que dependen de lo que se MANDA (la ruta sigue abierta) y los
 * cambios en el corte del colaborador (`RUTAS_DEL_COLABORADOR`, que la
 * comparación evalúa con la copia congelada de antes). Van en la misma lista
 * para Diego.
 */
export const CAMBIOS_DE_REGLA = [
  {
    id: 'colaborador-atiende-soporte',
    que: 'Un rol cerrado (colaborador, tutor o tutor redactor) con el permiso «Atender tickets de Soporte» (`soporte.gestionar`) dado en su ficha puede pedir `/api/soporte`: atender los tickets. Sin ese permiso, de Soporte solo pide acceso, como hasta hoy.',
    motivo: 'Diego (01/12): Ángel (CEDIA), colaborador en ISEIE, tiene el permiso pero el corte del colaborador le cerraba Soporte. El permiso lo da una persona, uno a uno.',
    roles: ['colaborador', 'tutor', 'tutor_redactor'],
    sentido: 'gana',
    aprobadoPor: 'Diego, 01/12',
  },
  {
    id: 'nadie-da-lo-que-no-tiene',
    que: 'Dar de alta a alguien o cambiarle el rol o los roles de más, y ponerle permisos a un rol: solo si quien lo hace tiene todo lo que se gana (salvo lo que es solo sobre lo suyo: sus cursos, su correo, su factura, su WhatsApp). Un admin ya no hace soporte a nadie. Soporte SÍ sigue dando de alta admins, gestoras y colaboradores (Diego, 26/10).',
    motivo: 'QA de Diego, punto 7: al cambiar el rol se podía dar más de lo que tenía quien lo cambiaba. «Nadie puede dar un rol o permiso que no tenga», como ya pasaba con las excepciones y el rol a medida. El alta de soporte, como hasta hoy (decisión 3).',
    roles: ['admin', 'soporte'],
    sentido: 'pierde',
    aprobadoPor: DIEGO,
  },
  {
    id: 'colaborador-catalogo-del-menu',
    que: 'El colaborador puede leer `GET /api/permissions/system-defaults`: lo que trae de serie cada rol, la lista que usa «Mis preferencias › Mi vista» para los nombres del menú. El tutor ya podía.',
    motivo: 'La auditoría del 03/11 (#631): «Mis preferencias» le daba 403 al colaborador. Solo es lectura y no trae datos de nadie, pero es una ruta más que deja pasar el corte del colaborador.',
    roles: ['colaborador'],
    sentido: 'gana',
    aprobadoPor: 'Diego, 04/11',
  },
  {
    id: 'tutores-tablero',
    que: 'El tutor puede pedir `/api/tasks`: su tablero de tutores. Ve sus tareas y las de su equipo de TUTORES (un equipo de tipo «tutores»); el de desarrollo, no. Solo tiene tablero de verdad —sale como responsable, en las cifras y en los resúmenes— mientras esté en un equipo de tutores.',
    motivo: 'Diego (04/11): «un tablero de tutores separado del de colaboradores». Es una ruta más que deja pasar el corte del tutor (`RUTAS_DEL_TUTOR`); el resto del tablero lo recorta el servicio.',
    roles: ['tutor'],
    sentido: 'gana',
    aprobadoPor: 'Diego, 04/11',
  },
  {
    id: 'historial-de-tareas',
    que: 'El tutor puede pedir `/api/tasks/historial`: lo hecho de su tablero de tutores (lo suyo y lo de su equipo), con quién y cuándo.',
    motivo: 'CRM#707 (Diego y Carlos, 10/11): «Por revisar» pasa a «Historial de tareas». Ya entraba por `/api/tasks` en el corte del tutor (`tutores-tablero`); el historial no enseña nada que no viera ya en su tablero.',
    roles: ['tutor'],
    sentido: 'gana',
    aprobadoPor: 'Diego, 10/11',
  },
];
