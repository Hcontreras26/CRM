import { describe, it, expect, vi } from 'vitest';

/**
 * CRM#534, parte 3 · El menú por bloques de uso cambia el SITIO, nunca el acceso.
 *
 * La foto del #423 (`menuPorPerfil423`) mira un campus de educación con todos
 * los módulos encendidos. Aquí se mira lo que la foto no ve: un proyecto IA y
 * campus con módulos apagados. Al mover una entrada a otro bloque tiene que
 * llevarse lo que su sección o su grupo le imponían (`salvoTipo: ['ia']`,
 * `module`); si no, aparecería donde antes no salía (o al revés).
 *
 * Para cada perfil, tipo de proyecto y juego de módulos: lo que se veía con las
 * secciones de antes, llevado a su sitio nuevo (`reubicar`), es exactamente lo
 * que se ve ahora. Lo único que sale, a propósito, son las tres «Próximamente».
 */

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: null, permissions: null }) }));
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContext: () => ({}) }));
vi.mock('@/contexts/ThemeContext', () => ({ useTheme: () => ({}), useOptionalTheme: () => 'dark' }));
vi.mock('@/shared/api/client', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { NAV_SECTIONS, SECCIONES_DE_ANTES, entradasDeSeccion, canSeeItem, esSoloColaboraciones } = await import('@/shared/components/layout/Sidebar');
const { reubicar, reagruparMenu, REUBICACIONES, BLOQUES_DEL_MENU } = await import('@/shared/components/layout/bloquesDelMenu');
const { CAMBIOS_DE_MENU } = await import('../../../backend/src/modules/permissions/inventario/cambios-aprobados.js');
const { crearCan } = await import('@/shared/hooks/usePermission');
const { rolesDe } = await import('@/shared/lib/roles');
const { resolverPermisos } = await import('../../../backend/src/modules/permissions/resolver.js');

const persona = (role, extra = {}) => ({ id: 1, role, roles_extra: [], excepciones: {}, factura_manager: false, gestor_colaboraciones: false, usa_mcp: false, ...extra });
const PERFILES = {
  superadmin: persona('superadmin'),
  admin: persona('admin'),
  soporte: persona('soporte'),
  gestora: persona('gestor'),
  project_manager: persona('project_manager'),
  tutor: persona('tutor'),
  colaborador: persona('colaborador'),
  'gestora+admin': persona('gestor', { roles_extra: ['admin'] }),
  'gestora+tutor': persona('gestor', { roles_extra: ['tutor'] }),
  'gestora con colaboraciones': persona('gestor', { gestor_colaboraciones: true }),
  'gestora con usa_mcp': persona('gestor', { usa_mcp: true }),
};

// Los módulos que deciden alguna entrada que se mueve.
const MODULOS = [
  undefined,
  { leads: false },
  { products: false, tutores: false },
  { clients: false, matriculas: false },
  { conversions: false, forms: false, email_sequences: false, connectors: false },
];
const TIPOS = ['educacion', 'ia'];
// Lo que sale del menú a propósito (`menu-sin-proximamente-534`).
// «Publicidad › Google Ads» volvió con su pantalla (CRM#54): ya no es una «Próximamente».
const QUITADAS = new Set(['Captación › Campañas', 'Captación › Tráfico orgánico']);

function visibles(secciones, p, projectType, modules) {
  const user = { id: p.id, role: p.role, roles_extra: p.roles_extra, factura_manager: p.factura_manager, gestor_colaboraciones: p.gestor_colaboraciones, usa_mcp: p.usa_mcp };
  const can = crearCan(user, resolverPermisos({ role: p.role, roles_extra: p.roles_extra, excepciones: p.excepciones }).mapa);
  const soloColab = esSoloColaboraciones(user);
  const out = [];
  for (const s of secciones) {
    // Lo mismo que hace el menú al pintar: una sección entera puede no aplicar.
    if (Array.isArray(s.salvoTipo) && s.salvoTipo.includes(projectType)) continue;
    for (const item of entradasDeSeccion(s, { user, can, modules, projectType, soloColab })) {
      if (!item.children) { out.push(`${s.label} › ${item.label}`); continue; }
      for (const c of item.children.filter((x) => canSeeItem(x, rolesDe(user), modules, projectType, soloColab, user, can))) {
        out.push(`${s.label} › ${item.label} › ${c.label}`);
      }
    }
  }
  return out;
}

describe('el menú por bloques (#534, parte 3): solo cambia el sitio', () => {
  for (const [nombre, p] of Object.entries(PERFILES)) {
    for (const tipo of TIPOS) {
      it(`${nombre} · proyecto ${tipo}: lo mismo que antes, en su bloque nuevo`, () => {
        for (const modules of MODULOS) {
          const antes = new Set(visibles(SECCIONES_DE_ANTES, p, tipo, modules)
            .filter((e) => !QUITADAS.has(e))
            .map((e) => reubicar(e)));
          const ahora = new Set(visibles(NAV_SECTIONS, p, tipo, modules));
          const diferencia = [
            ...[...ahora].filter((x) => !antes.has(x)).map((x) => `+ ${x}`),
            ...[...antes].filter((x) => !ahora.has(x)).map((x) => `- ${x}`),
          ].sort();
          expect(diferencia, JSON.stringify(modules ?? 'todos los módulos')).toEqual([]);
        }
      });
    }
  }
});

describe('los bloques', () => {
  it('son los de la maqueta, en su orden, con el equipo de desarrollo al final', () => {
    const nombres = NAV_SECTIONS.map((s) => s.label).filter((n) => !['Testeo', 'Proyecto IA'].includes(n));
    // Rediseño #1441, el menú corto: arriba Hoy (Hoy, WhatsApp y Tareas); luego las
    // áreas; Ajustes va en la rueda del pie y Avisos y ayuda en la campana y el «?».
    expect(nombres).toEqual(['Hoy', 'Comercial', 'Captación', 'Alumnos y campus', 'Dinero', 'Más', 'Ajustes', 'Avisos y ayuda']);
  });

  it('cada reubicación encaja con alguna entrada de antes (no hay ninguna muerta)', () => {
    const direcciones = SECCIONES_DE_ANTES.flatMap((s) => s.items.flatMap((i) => [
      `${s.label} › ${i.label}`, ...(i.children || []).map((c) => `${s.label} › ${i.label} › ${c.label}`),
    ]));
    for (const [antes] of REUBICACIONES) {
      expect(direcciones.some((d) => d === antes || d.startsWith(`${antes} › `)), antes).toBe(true);
    }
  });

  it('ninguna entrada se repite en el menú nuevo', () => {
    const todas = NAV_SECTIONS.flatMap((s) => s.items.flatMap((i) => [`${s.label} › ${i.label}`, ...(i.children || []).map((c) => `${s.label} › ${i.label} › ${c.label}`)]));
    expect(todas.length).toBe(new Set(todas).size);
  });

  it('las «Próximamente» ya no están', () => {
    const rutas = NAV_SECTIONS.flatMap((s) => s.items.flatMap((i) => [i.to, ...(i.children || []).map((c) => c.to)]));
    // '/google-ads' volvió con pantalla de verdad (CRM#54).
    for (const r of ['/campanas', '/campanas/seo']) expect(rutas).not.toContain(r);
  });

  it('el reparto y la salida de las «Próximamente», aprobados por Diego (18/11)', () => {
    expect(BLOQUES_DEL_MENU.aprobadoPor).toBe('Diego, 18/11');
    expect(CAMBIOS_DE_MENU.find((c) => c.id === 'menu-sin-proximamente-534')?.aprobadoPor).toBe('Diego, 18/11');
  });

  it('una entrada que sale de su grupo se lleva lo que el grupo le imponía', () => {
    // Con el menú corto (#1441), la cola es una pestaña de la entrada «Hoy».
    const hoy = NAV_SECTIONS.find((s) => s.label === 'Hoy');
    const cola = hoy.items.flatMap((i) => i.children || [i]).find((i) => i.to === '/prospectos/cola');
    expect(cola.module).toBe('leads');
    expect(cola.salvoTipo).toEqual(['ia']);
  });

  it('las comisiones: las del equipo en Dinero › Pagos y equipo; las de los tutores, una pestaña de Tutores', () => {
    // Rediseño #1441: cada una donde se trabaja (la propuesta las pone así).
    const dinero = NAV_SECTIONS.find((s) => s.label === 'Dinero').items;
    expect(dinero.map((i) => i.label)).toEqual(['Resumen', 'Cobros', 'Facturación', 'Pagos y equipo']);
    expect(dinero[0].children[0].to).toBe('/finanzas');
    expect(dinero.find((i) => i.label === 'Pagos y equipo').children.map((c) => c.to)).toContain('/finanzas/comisiones');
    const tutores = NAV_SECTIONS.find((s) => s.label === 'Alumnos y campus').items.find((i) => i.label === 'Tutores');
    expect(tutores.children.map((c) => c.to)).toContain('/tutores/comisiones');
  });

  it('avisa si una entrada apunta a un grupo que no existe', () => {
    expect(() => reagruparMenu(
      [{ label: 'A', items: [{ label: 'x', to: '/x' }] }], {}, [['A › x', 'B › Grupo › x']],
    )).toThrow(/no existe el grupo/);
  });
});
