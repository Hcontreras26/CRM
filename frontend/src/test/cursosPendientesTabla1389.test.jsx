import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * #1389 · Cursos pendientes: en la tabla, la etiqueta del estado («En
 * desarrollo») y los días de retraso («⚠ -2 d») no se parten en dos líneas
 * cuando la columna es estrecha (pasaba igual en MultiCRM y en ISEIE).
 */

const CURSO = {
  id: 1, project_id: 15, campus: 'Campus Capturas', nombre: 'Curso de Mindfulness para Docentes', tipo: 'curso',
  estado: 'en_desarrollo', retrasado: true, dias_para_la_fecha: -2, fecha_comprometida: '2026-12-03',
  alumnas_esperando: 0, alumnas_total: 0, tutora: 'Ana Gestora', avance_foto: true, avance_video: true, avance_modulos: 75,
};
const api = vi.hoisted(() => ({
  resumen: vi.fn(async () => ({ campus: [], total: { abiertos: 1, retrasados: 1, sin_tutora: 0, alumnas_esperando: 0 }, carga_por_tutora: null, indicadores: null })),
  listar: vi.fn(async () => []),
}));
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContext: () => ({ activeIssuerId: null }) }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, role: 'admin' }, permissions: {} }) }));
vi.mock('@/modules/cursos-pendientes/api/cursosPendientes.api', async (orig) => ({ ...(await orig()), cursosApi: api }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: CursosPendientesPage } = await import('@/modules/cursos-pendientes/pages/CursosPendientesPage');

describe('#1389 · Cursos pendientes, la tabla', () => {
  it('ni el estado ni los días de retraso se parten en dos líneas', async () => {
    api.listar.mockResolvedValue([CURSO]);
    render(<MemoryRouter><CursosPendientesPage /></MemoryRouter>);
    const estado = await screen.findByText('En desarrollo', { selector: 'span' });
    expect(estado.className).toMatch(/whitespace-nowrap/);
    const diasCelda = screen.getByText('-2 d', { exact: false }).closest('td');
    expect(diasCelda.className).toMatch(/whitespace-nowrap/);
  });
});
