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
  // QA de la #1411, ronda 1: con un solo curso decía «1 retrasados» y «1 abiertos».
  it('con uno, en singular: «1 abierto», «1 retrasado», «1 alumna esperando»', async () => {
    api.resumen.mockResolvedValue({ campus: [{ project_id: 15, campus: 'Campus Capturas', abiertos: 1, retrasados: 1, alumnas_esperando: 1 }], total: { abiertos: 1, retrasados: 1, sin_tutora: 1, alumnas_esperando: 1 }, carga_por_tutora: null, indicadores: null });
    api.listar.mockResolvedValue([CURSO]);
    render(<MemoryRouter><CursosPendientesPage /></MemoryRouter>);
    await screen.findByText('En desarrollo', { selector: 'span' });
    const texto = document.body.textContent.replace(/\s+/g, ' ');
    expect(texto).not.toMatch(/(?<!\d)1 (retrasados|abiertos)/);
    expect(texto).not.toMatch(/(?<!\d)1 alumnas esperando/);
    expect(texto).toMatch(/1 retrasado(?!s)/);
    expect(texto).toMatch(/1 abierto(?!s)/);
  });
  // QA de la #1411, ronda 3: con el servidor fallando salía un aviso (dos veces) y, debajo,
  // «No hay cursos pendientes» con todos los campus a 0: como si estuviera al día.
  it('si no carga, lo dice una vez y no enseña ceros ni «No hay cursos pendientes»', async () => {
    api.resumen.mockRejectedValueOnce(new Error('Fallo de prueba'));
    api.listar.mockRejectedValueOnce(new Error('Fallo de prueba'));
    render(<MemoryRouter><CursosPendientesPage /></MemoryRouter>);
    const aviso = await screen.findByRole('alert');
    expect(aviso.textContent).toMatch(/No se han podido cargar los cursos pendientes/);
    expect(screen.queryByText(/No hay cursos pendientes/)).toBeNull();
    expect(screen.queryByText('Todos los campus')).toBeNull();
    api.resumen.mockResolvedValue({ campus: [], total: { abiertos: 1, retrasados: 1, sin_tutora: 0, alumnas_esperando: 0 }, carga_por_tutora: null, indicadores: null });
    api.listar.mockResolvedValue([CURSO]);
    const { fireEvent } = await import('@testing-library/react');
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    expect(await screen.findByText('En desarrollo', { selector: 'span' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
