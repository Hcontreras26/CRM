// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  CRM#1423 (tanda 9d) · A 375, en «Aprobados sin diploma», la etiqueta de cada alumno
  («nombre · formación · horas · módulos») no partía la línea y se cortaba por la derecha.
  jsdom no mide: se fija que la etiqueta pueda partirse y que su fila no pase del ancho.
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
    resumen: async () => ({ data: { pendientes: 2, rechazadas: 0, vigentes: 1, revocados: 0, terminados: 0, porAvisar: 1, sinEmitir: 1, porEnviar: 1 } }),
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


describe('«Aprobados sin diploma» en un móvil', () => {
  it('la etiqueta de cada alumno parte la línea en vez de cortarse', async () => {
    await abrir();
    const texto = await screen.findByText(/Olga Aprobada · Máster en Prueba/);
    const etiqueta = texto.closest('span');
    expect(etiqueta.className).toContain('whitespace-normal');
    expect(etiqueta.className).not.toContain('whitespace-nowrap');
    expect(etiqueta.closest('li').className).toContain('max-w-full');
  });

  it('las demás etiquetas siguen en una línea', async () => {
    await abrir();
    await screen.findByText(/Olga Aprobada · Máster en Prueba/);
    expect(screen.getByText('DNI 12345678Z').className).toContain('whitespace-nowrap');
  });
});
