import { describe, it, expect } from 'vitest';

/**
 * CRM#1424 (tanda 9e) · Configuración › Roles y permisos, sin «Ver roles».
 *
 * Configuración ya no le enseña a la gestora la pestaña «Roles y Permisos»
 * (Diego, 21/11: PERMISO_DE_PESTANA). Pero escribiendo /configuracion/roles
 * la pantalla se abría: pedía /permissions/roles, el servidor respondía 403 y
 * salía un aviso rojo con un marco vacío debajo («Roles fijos» sin nada). Las
 * demás pantallas sin permiso llevan a «No tienes acceso», con «Pedir este
 * permiso» y su clave puesta (#820), sin preguntar al servidor (#859). La ruta
 * no tiene entrada en el menú lateral, así que su permiso va en SIN_ENTRADA.
 */

const { rutaPermitida, permisoQueFalta } = await import('@/shared/components/layout/Sidebar');

describe('/configuracion/roles sin «Ver roles» (#1424)', () => {
  const gestora = (p) => ['leads.view', 'field_defs.view'].includes(p);
  const conRoles = (p) => ['leads.view', 'roles.view'].includes(p);

  it('sin roles.view la ruta no se abre y se pide ese permiso', () => {
    expect(rutaPermitida('/configuracion/roles', gestora)).toBe(false);
    expect(permisoQueFalta('/configuracion/roles', gestora)).toBe('roles.view');
  });

  it('con roles.view se abre, igual que antes', () => {
    expect(rutaPermitida('/configuracion/roles', conRoles)).toBe(true);
    expect(permisoQueFalta('/configuracion/roles', conRoles)).toBeNull();
  });

  it('las demás de Configuración que la gestora sí usa siguen abiertas', () => {
    expect(rutaPermitida('/configuracion/campos', gestora)).toBe(true);
    expect(rutaPermitida('/configuracion', gestora)).toBe(true);
  });
});
