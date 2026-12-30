// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  CRM#1423 (tanda 9d) · Si Certifex no daba el resumen, las tarjetas se quedaban en «…»
  para siempre: parecía que seguía cargando y no se decía nada. Ahora «—» y un aviso.
*/
const datos = vi.hoisted(() => {
  const fila = (id, nombre, dni, extra = {}) => ({
    matriculaId: id, centro: 'ISEIE', titular: { nombre, email: `alumno${id}@prueba.test`, dni },
    curso: { ref: 12, nombre: 'Máster en Prueba' }, notaFinal: 8, umbral: 5, completado: true,
    actividades: { total: 4, calificadas: 4 }, propuesto: true, nexpediente: null,
    solicitud: { en: '2026-10-20T09:00:00Z', nombre }, decision: null, crm: null, edicion: null, firma: null,
    programaCrm: { programa: { horas: 100, modulos: [{ titulo: 'Módulo uno' }] }, formacion: null, motivo: null, editado: false, elegida: false },
    ...extra,
  });
  const aprobada = { decision: { decision: 'aprobada', motivo: null, decididoPor: 'x', decididoEn: '2026-10-20T10:00:00Z', refExterna: null } };
  const diploma = (nexpediente, alumno, extra = {}) => ({
    nexpediente, centro: 'ISEIE', alumno, titulacion: 'Máster en Prueba', cursoRef: 12, emitidoEn: '2026-10-20T10:00:00Z',
    emitidaPor: 'Adriana (CRM)', revocada: false, revocacion: null, verificarUrl: `https://certifex.test/c/${nexpediente}`,
    diplomaUrl: null, aviso: null, emitidoEnCrm: true, imprenta: true, ...extra,
  });
  return {
    pendientes: [fila(1, 'Ana Con Documento', '12345678Z'), fila(2, 'Luis Sin Documento', null)],
    sinEmitir: [fila(4, 'Olga Aprobada', 'X1234567L', aprobada)],
    porAvisar: [fila(5, 'Eva Por Avisar', 'Y1234567L', { ...aprobada, nexpediente: 'ISEIE-2026-000005-AAAA', diploma: diploma('ISEIE-2026-000005-AAAA', 'Eva Por Avisar') })],
    diplomas: [diploma('ISEIE-2026-000009-BBBB', 'Rosa Emitida')],
  };
});

vi.mock('@/shared/hooks/useToast', () => ({
  toast: () => {},
  useToast: () => ({ toasts: [], addListener: () => () => {} }),
}));

vi.mock('@/modules/certifex/api/certifex.api', () => ({
  emisionesApi: {
    estado: async () => ({ data: { conectado: true, nombre: 'CRM de prueba' } }),
    centros: async () => ({ data: [{ codigo: 'ISEIE', nombre: 'ISEIE' }] }),
    cursos: async () => ({ data: [] }),
    diploma: async () => new Blob(['%PDF'], { type: 'application/pdf' }),
  },
  diplomasApi: {
    resumen: async () => { throw new Error('Certifex no responde'); },
    solicitudes: async () => ({ data: { filas: datos.pendientes, total: datos.pendientes.length, pagina: 1, tam: 50 } }),
    porAvisar: async () => ({ data: { porAvisar: datos.porAvisar, sinEmitir: datos.sinEmitir } }),
    diplomas: async () => ({ data: { filas: datos.diplomas, total: datos.diplomas.length, pagina: 1, tam: 50 } }),
    terminados: async () => ({ data: { filas: [], total: 0, pagina: 1, tam: 50 } }),
    formaciones: async () => ({ data: { proyecto: null, motivo: null, formaciones: [] } }),
    firma: vi.fn(),
  },
}));

const { default: CertifexDiplomasPage } = await import('@/modules/certifex/pages/CertifexDiplomasPage');

afterEach(cleanup);

async function abrir(props = {}, ruta = '/') {
  render(<MemoryRouter initialEntries={[ruta]}><CertifexDiplomasPage {...props} /></MemoryRouter>);
}


describe('las tarjetas si falla el resumen', () => {
  it('dicen «—» y avisan, en vez de quedarse cargando', async () => {
    await abrir();
    expect(await screen.findByRole('alert')).toBeTruthy();
    const aviso = screen.getByRole('alert');
    expect(aviso.textContent).toContain('No se pudieron cargar las cifras');
    expect(aviso.textContent).toContain('Certifex no responde');
    // La tarjeta del rediseño pone el rótulo en una fila con su icono: la cifra está en la tarjeta.
    const rotulo = screen.getAllByText('Por decidir')[0];
    expect((rotulo.closest('.bg-card') || rotulo.parentElement).textContent).toContain('—');
    expect(screen.queryByText('…')).toBeNull();
    // La lista sigue.
    expect(screen.getByText('Ana Con Documento')).toBeTruthy();
  });
});
