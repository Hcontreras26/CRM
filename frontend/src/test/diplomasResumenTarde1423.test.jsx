import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  CRM#1423 (tanda 9d) · Con un campus elegido arriba, Diplomas pide el resumen dos veces:
  primero de todos los campus (aún sin campus) y luego del elegido. Si el de todos llegaba
  después, las tarjetas enseñaban las cifras de todos los campus junto a la lista de uno.
*/
const ctx = vi.hoisted(() => ({ valor: null }));
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContextOpcional: () => ctx.valor, useProjectContext: () => ctx.valor }));
const datos = vi.hoisted(() => {
  const fila = (id, nombre, dni, extra = {}) => ({
    matriculaId: id, centro: 'PSIKO', titular: { nombre, email: `alumno${id}@prueba.test`, dni },
    curso: { ref: 12, nombre: 'Diplomado en Prueba' }, notaFinal: 8, umbral: 5, completado: true,
    actividades: { total: 4, calificadas: 4 }, propuesto: true, nexpediente: null,
    solicitud: { en: '2026-10-20T09:00:00Z', nombre }, decision: null, crm: null, edicion: null, firma: null,
    programaCrm: { programa: { horas: 100, modulos: [{ titulo: 'Módulo uno' }] }, formacion: null, motivo: null, editado: false, elegida: false },
    ...extra,
  });
  const aprobada = { decision: { decision: 'aprobada', motivo: null, decididoPor: 'x', decididoEn: '2026-10-20T10:00:00Z', refExterna: null } };
  const rechazada = { decision: { decision: 'rechazada', motivo: 'No pagó', decididoPor: 'x', decididoEn: '2026-10-20T10:00:00Z', refExterna: null } };
  const diploma = (nexpediente, alumno, extra = {}) => ({
    nexpediente, centro: 'PSIKO', alumno, titulacion: 'Diplomado en Prueba', cursoRef: 12, emitidoEn: '2026-10-20T10:00:00Z',
    emitidaPor: 'Dayana (CRM ISEIH)', revocada: false, revocacion: null, verificarUrl: `https://certifex.test/c/${nexpediente}`,
    diplomaUrl: null, aviso: null, emitidoEnCrm: true, imprenta: true, ...extra,
  });
  return {
    pendientes: [fila(1, 'Ana Con Documento', '12345678Z'), fila(2, 'Luis Sin Documento', null)],
    rechazadas: [fila(3, 'Pepa Rechazada', '12345678Z', rechazada)],
    sinEmitir: [fila(4, 'Olga Aprobada', 'X1234567L', aprobada)],
    porAvisar: [fila(5, 'Eva Por Avisar', 'Y1234567L', { ...aprobada, nexpediente: 'PSIKO-2026-000005-AAAA', diploma: diploma('PSIKO-2026-000005-AAAA', 'Eva Por Avisar') })],
    diplomas: [diploma('PSIKO-2026-000009-BBBB', 'Rosa Emitida')],
    terminados: [fila(7, 'Marta Terminó Sinpedir', null, { solicitud: null, curso: { ref: 34, nombre: 'Diplomado en Danzaterapia' } })],
    toasts: [],
  };
});

vi.mock('@/shared/hooks/useToast', () => ({
  toast: (t) => { datos.toasts.push(t); },
  useToast: () => ({ toasts: [], addListener: () => () => {} }),
}));

vi.mock('@/modules/certifex/api/certifex.api', () => ({
  emisionesApi: {
    estado: async () => ({ data: { conectado: true, nombre: 'CRM de prueba' } }),
    centros: async () => ({ data: [{ codigo: 'ACADEMIAIA', nombre: 'Academia IA', moodleUrl: null, logo: null, activo: true, cursos: 1, matriculados: 1, porDecidir: 0, aprobadasSinEmitir: 0, rechazadas: 0, emitidas: 1 }, { codigo: 'PSIKO', nombre: 'Psiko Aprende', moodleUrl: null, logo: null, activo: true, cursos: 1, matriculados: 3, porDecidir: 1, aprobadasSinEmitir: 0, rechazadas: 0, emitidas: 1 }] }),
    cursos: async () => ({ data: [] }),
    diploma: async () => new Blob(['%PDF'], { type: 'application/pdf' }),
    // Emisiones: una sin pedir («Propuesto»), una ya pedida y una con diploma.
    listar: vi.fn(async () => ({ data: { filas: [
      { ...datos.terminados[0], matriculaId: 8, titular: { nombre: 'Nuria Propuesta Sinpedir', email: 'n@prueba.test', dni: null }, propuesto: true },
      { ...datos.pendientes[0], matriculaId: 9, titular: { nombre: 'Pablo Ya Pedido', email: 'p@prueba.test', dni: null } },
      { ...datos.terminados[0], matriculaId: 10, titular: { nombre: 'Quique Con Diploma', email: 'q@prueba.test', dni: null }, nexpediente: 'PSIKO-2026-000010-EEEE' },
    ], total: 3, pagina: 1, tam: 50 } })),
  },
  diplomasApi: {
    // El de todos los campus tarda más que el de uno.
    resumen: vi.fn((centro) => new Promise((ok) => setTimeout(() => ok({ data: centro
      ? { pendientes: 5, rechazadas: 0, vigentes: 2, revocados: 0, terminados: 0, porAvisar: 1, sinEmitir: 1, porEnviar: 1 }
      : { pendientes: 140, rechazadas: 0, vigentes: 900, revocados: 0, terminados: 0, porAvisar: 1, sinEmitir: 1, porEnviar: 1 } }), centro ? 10 : 250))),
    solicitudes: vi.fn(async (f) => ({ data: f?.estado === 'rechazada'
      ? { filas: datos.rechazadas, total: datos.rechazadas.length, pagina: 1, tam: 50 }
      : { filas: datos.pendientes, total: datos.pendientes.length, pagina: 1, tam: 50 } })),
    porAvisar: async () => ({ data: { porAvisar: datos.porAvisar, sinEmitir: datos.sinEmitir } }),
    diplomas: async () => ({ data: { filas: datos.diplomas, total: datos.diplomas.length, pagina: 1, tam: 50 } }),
    terminados: vi.fn(async () => ({ data: { filas: datos.terminados, total: datos.terminados.length, pagina: 1, tam: 50 } })),
    pedir: vi.fn(async (d) => ({ data: { matriculaId: d.matriculaId, centro: d.centro, curso: 'Diplomado en Danzaterapia', nombre: 'Marta Terminó Sinpedir', yaPedido: false } })),
    formaciones: async () => ({ data: { proyecto: null, motivo: null, formaciones: [] } }),
    firma: vi.fn(),
    corregirNombre: vi.fn(async () => ({ data: { ok: true } })),
    corregirTitulo: vi.fn(async () => ({ data: { ok: true } })),
  },
}));

const { default: CertifexDiplomasPage } = await import('@/modules/certifex/pages/CertifexDiplomasPage');
const { diplomasApi } = await import('@/modules/certifex/api/certifex.api');

const PROYECTOS = [{ id: 2, nombre: 'Psiko Aprende', slug: 'psiko-aprende' }, { id: 5, nombre: 'ACADEMIA IA', slug: 'academia-ia' }];
afterEach(() => { cleanup(); ctx.valor = null; });
// La tarjeta (el rótulo también titula la sección de la tabla).
// Con el rediseño (#1441) el rótulo va en una fila con su icono: se sube hasta la tarjeta entera.
const cifra = (rotulo) => { const el = screen.getAllByText(rotulo)[0]; return (el.closest('.bg-card') || el.parentElement).textContent; };

describe('las tarjetas de Diplomas', () => {
  it('con un campus arriba, son de ese campus aunque el resumen de todos llegue tarde', async () => {
    ctx.valor = { activeProject: { id: 5 }, projects: PROYECTOS, isAllProjects: false };
    render(<MemoryRouter><CertifexDiplomasPage /></MemoryRouter>);
    await waitFor(() => expect(diplomasApi.resumen).toHaveBeenCalledWith('ACADEMIAIA'));
    await new Promise((ok) => setTimeout(ok, 400));
    expect(cifra('Por decidir')).toContain('5');
    expect(cifra('Por decidir')).not.toContain('140');
    expect(cifra('Diplomas vigentes')).not.toContain('900');
  });

  it('con «Todos», las de todos los campus', async () => {
    ctx.valor = { activeProject: { id: null }, projects: PROYECTOS, isAllProjects: true };
    render(<MemoryRouter><CertifexDiplomasPage /></MemoryRouter>);
    await waitFor(() => expect(cifra('Por decidir')).toContain('140'), { timeout: 2000 });
  });
});
