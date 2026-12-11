// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  CRM#1423 (tanda 9d) · Certificaciones › Emisiones enseña el aviso del DNI («Si falta,
  ponlo con «Sin DNI · Poner»»), pero en Emisiones no hay DNI ni ese botón (se quitó el
  08/10/2026, «fuera el DNI de Emisiones»): se pone en Diplomas. El aviso lo dice.
*/
const fila = (id, nombre, extra = {}) => ({
  matriculaId: id, centro: 'PSIKO', titular: { nombre, email: `alumno${id}@prueba.test`, dni: '12345678Z' },
  curso: { ref: 34, nombre: 'Curso en Nutrición Terapéutica y Funcional' }, notaFinal: 8, umbral: 5, completado: true,
  actividades: { total: 4, calificadas: 4 }, entregas: null, terminado: true, propuesto: true, nexpediente: null,
  solicitud: null, programa: null, decision: null, crm: null, edicion: null,
  programaCrm: { programa: { horas: 100, modulos: [{ titulo: 'Bases' }] }, formacion: null, motivo: null, editado: false, elegida: false },
  ...extra,
});
const FILAS = [fila(1, 'Ana Con Programa')];
const editar = vi.hoisted(() => ({ llamadas: [] }));

vi.mock('@/shared/hooks/useToast', () => ({ toast: () => {}, useToast: () => ({ toasts: [], addListener: () => () => {} }) }));
vi.mock('@/modules/certifex/api/certifex.api', () => ({
  emisionesApi: {
    estado: async () => ({ data: { conectado: true, nombre: 'CRM de prueba' } }),
    centros: async () => ({ data: [{ codigo: 'PSIKO', nombre: 'Psiko Aprende', moodleUrl: null, logo: null, activo: true, cursos: 1, matriculados: 5, porDecidir: 5, aprobadasSinEmitir: 0, rechazadas: 0, emitidas: 0 }] }),
    cursos: async () => ({ data: [] }),
    listar: vi.fn(async () => ({ data: { filas: FILAS, total: FILAS.length, pagina: 1, tam: 50 } })),
  },
  diplomasApi: {
    pedir: vi.fn(),
    formaciones: async () => ({ data: { proyecto: { id: 1, nombre: 'Psiko' }, motivo: null, formaciones: [
      { id: 7, nombre: 'Máster en Psicología Clínica', horas: 100, modulos: [{ titulo: 'Módulo 1', horas: 100 }], activa: true },
    ] } }),
    editar: async (cambios) => { editar.llamadas.push(cambios); return { data: { matriculaId: cambios.matriculaId } }; },
  },
}));

const { default: CertifexEmisionesPage } = await import('@/modules/certifex/pages/CertifexEmisionesPage');
const { emisionesApi } = await import('@/modules/certifex/api/certifex.api');

afterEach(cleanup);

describe('el aviso del DNI en Emisiones', () => {
  it('dice que el DNI se pone en Diplomas', async () => {
    render(<MemoryRouter><CertifexEmisionesPage embebida puedeEditar /></MemoryRouter>);
    expect(await screen.findByText('Ana Con Programa')).toBeTruthy();
    const aviso = screen.getByText('El DNI del alumno es obligatorio en el diploma').closest('[role="note"]');
    expect(aviso.textContent).toContain('Si falta, ponlo en Diplomas, con «Sin DNI · Poner».');
    expect(screen.queryByRole('button', { name: /Sin DNI · Poner/ })).toBeNull();
  });
});
