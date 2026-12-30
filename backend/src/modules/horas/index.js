import router from './horas.routes.js';

/** Control de horas propio (#1712). Cada ruta contesta 404 con HORAS_ACTIVO apagado. */
export default { prefix: '/api/horas', router };
