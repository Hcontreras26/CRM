// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  CRM#1307 · Soporte: ver y responder un ticket, resolverlo con su solución y la
  lista en /soporte.

  Diego, 01/12: «mejora esa sección de Soporte». Lo que se fija aquí:

    - la FICHA: se ve entero (pasos, esperado/observado, URL, adjuntos), con su
      hilo y su solución, y se responde. «Nota interna», solo quien administra;
    - el ESTADO con desplegable: al pasar a «Resuelto» pide la solución y no
      cambia nada sin ella;
    - el FORMULARIO dice el campus (con «General (sin campus)»), enseña «Lo
      reporta» solo con su permiso, y lleva sus tildes;
    - /soporte tiene la lista con sus filtros;
    - el botón del rayo ya no tapa el de tickets.

  Los mapas de permisos son los del servidor (`resolverPermisos`), por rol.
*/

const get = vi.hoisted(() => vi.fn());
const post = vi.hoisted(() => vi.fn());
const patch = vi.hoisted(() => vi.fn());
const toast = vi.hoisted(() => vi.fn());
const auth = vi.hoisted(() => ({ user: null, permissions: null }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({
    activeProject: { id: 1, nombre: 'Psiko Aprende' },
    projects: [{ id: 1, nombre: 'Psiko Aprende' }, { id: 3, nombre: 'Fono Aprende' }],
  }),
}));
vi.mock('@/shared/api/client', () => ({ default: { get, post, patch, delete: vi.fn() } }));
vi.mock('@/shared/hooks/useToast', () => ({ toast }));

const { default: TicketDetail } = await import('@/modules/soporte/components/TicketDetail');
const { default: EstadoTicket } = await import('@/modules/soporte/components/EstadoTicket');
const { default: CreateTicketForm } = await import('@/modules/soporte/components/CreateTicketForm');
const { default: SoportePage } = await import('@/modules/soporte/pages/SoportePage');
const { resolverPermisos } = await import('../../../backend/src/modules/permissions/resolver.js');

const como = (role) => {
  auth.user = { id: 41, nombre: 'Prueba', email: 'p@empresa.com', role, roles_extra: [], active: true };
  auth.permissions = resolverPermisos({ role }).mapa;
};

const TICKET = {
  id: '12', kind: 'bug', severity: 'high', status: 'open', title: 'No se ve la factura',
  description: 'Al abrir la venta sale en blanco', steps: '1. Ventas\n2. Abrir', expected: 'Ver la factura',
  actual: 'Pantalla en blanco', whyItMatters: '', url: 'https://360crm.tech/crm/finanzas/ventas/3',
  autor: 'Ángel José', autorId: 7, apuntadoPor: 'Diego', projectId: null, projectName: null,
  createdAt: '2026-11-30T20:00:00Z', updatedAt: '2026-11-30T20:00:00Z',
  primeraRespuestaAt: '2026-11-30T21:00:00Z', cerradoAt: null,
  attachments: [{ id: 5, name: 'captura.png', mime: 'image/png', size: 100 }],
  comments: [
    { id: 1, body: 'Lo miro', autor: 'Soporte', createdAt: '2026-11-30T21:00:00Z', interna: false, esSolucion: false },
    { id: 2, body: 'Es de la plantilla', autor: 'Soporte', createdAt: '2026-11-30T21:05:00Z', interna: true, esSolucion: false },
  ],
};

beforeEach(() => {
  cleanup();
  get.mockReset();
  post.mockReset();
  patch.mockReset();
  toast.mockReset();
  get.mockImplementation(async (url) => {
    if (url === '/soporte/12') return { success: true, data: TICKET };
    if (url === '/soporte/personas') return { success: true, data: [{ id: 7, nombre: 'Ángel José' }] };
    if (url === '/soporte/tiempos') return { success: true, data: { total: 1, abiertos: 1, sinResponder: 0, medianaRespuestaSeg: 3600, medianaCierreSeg: null } };
    if (url === '/soporte') return { success: true, data: [TICKET] };
    return { success: true, data: [] };
  });
});

const pinta = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('la ficha del ticket', () => {
  it('se ve entero: campos, URL, adjuntos, quién lo reporta y quién lo apuntó', async () => {
    como('soporte');
    pinta(<TicketDetail id="12" />);
    await screen.findByText('No se ve la factura');
    for (const t of ['Al abrir la venta sale en blanco', 'Ver la factura', 'Pantalla en blanco', 'captura.png', 'General (sin campus)']) {
      expect(screen.getByText(t, { exact: false })).toBeTruthy();
    }
    expect(screen.getByText(/1\. Ventas/)).toBeTruthy();
    expect(screen.getByRole('link', { name: TICKET.url })).toBeTruthy();
    expect(screen.getByText(/lo apuntó Diego/)).toBeTruthy();
    expect(screen.getByText('Ángel José', { exact: false })).toBeTruthy();
  });

  it('quien administra ve las notas internas marcadas y puede escribir una', async () => {
    como('soporte');
    post.mockResolvedValue({ success: true, data: TICKET });
    pinta(<TicketDetail id="12" />);
    await screen.findByText('Es de la plantilla');
    expect(screen.getAllByText(/Nota interna/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.change(screen.getByPlaceholderText(/Nota para el equipo/), { target: { value: 'Revisar con Ángel' } });
    fireEvent.click(screen.getByRole('button', { name: /Guardar nota/ }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/soporte/12/mensajes', { body: 'Revisar con Ángel', interna: true }));
  });

  it('quien lo reportó responde, sin casilla de nota interna ni desplegable de estado', async () => {
    como('gestor');
    post.mockResolvedValue({ success: true, data: TICKET });
    pinta(<TicketDetail id="12" />);
    await screen.findByText('No se ve la factura');
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(screen.queryByRole('combobox', { name: /Estado del ticket/ })).toBeNull();
    fireEvent.change(screen.getByPlaceholderText(/Escribe una respuesta/), { target: { value: 'Sigue igual' } });
    fireEvent.click(screen.getByRole('button', { name: /Responder/ }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/soporte/12/mensajes', { body: 'Sigue igual', interna: false }));
  });

  it('un ticket resuelto enseña su solución aparte', async () => {
    como('gestor');
    get.mockResolvedValueOnce({
      success: true,
      data: { ...TICKET, status: 'resolved', comments: [{ id: 3, body: 'Era la plantilla del PDF', autor: 'Soporte', createdAt: TICKET.createdAt, esSolucion: true }] },
    });
    pinta(<TicketDetail id="12" />);
    await screen.findByRole('heading', { name: /Solución/ });
    expect(screen.getAllByText('Era la plantilla del PDF').length).toBeGreaterThan(0);
  });
});

describe('el estado, con desplegable', () => {
  const elegir = async (label) => {
    fireEvent.click(screen.getByRole('combobox', { name: /Estado del ticket/ }));
    fireEvent.mouseDown(await screen.findByRole('option', { name: label }));
  };

  it('pasar a «Resuelto» pide la solución y no cambia nada sin ella', async () => {
    como('soporte');
    patch.mockResolvedValue({ success: true, data: { ...TICKET, status: 'resolved' } });
    pinta(<EstadoTicket ticket={TICKET} />);
    await elegir('Resuelto');
    const campo = await screen.findByLabelText('Solución');
    expect(patch).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Resolver' }).disabled).toBe(true);
    fireEvent.change(campo, { target: { value: 'Se corrigió la plantilla del PDF' } });
    fireEvent.click(screen.getByRole('button', { name: 'Resolver' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/soporte/12/estado', { status: 'resolved', solucion: 'Se corrigió la plantilla del PDF' }));
  });

  it('pasar a «Cerrado» también pide la solución (#1315)', async () => {
    como('soporte');
    patch.mockResolvedValue({ success: true, data: { ...TICKET, status: 'closed' } });
    pinta(<EstadoTicket ticket={TICKET} />);
    await elegir('Cerrado');
    const campo = await screen.findByLabelText('Solución');
    expect(screen.getByText('Dejarlo cerrado')).toBeTruthy();
    fireEvent.change(campo, { target: { value: 'Duplicado del #11' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar el ticket' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/soporte/12/estado', { status: 'closed', solucion: 'Duplicado del #11' }));
  });

  it('cerrar uno resuelto, o uno que ya lleva su solución, no la vuelve a pedir', async () => {
    como('soporte');
    patch.mockResolvedValue({ success: true, data: { ...TICKET, status: 'closed' } });
    pinta(<EstadoTicket ticket={{ ...TICKET, status: 'resolved' }} />);
    await elegir('Cerrado');
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/soporte/12/estado', { status: 'closed' }));
    expect(screen.queryByLabelText('Solución')).toBeNull();
  });

  it('a otro estado va directo, sin preguntar', async () => {
    como('soporte');
    patch.mockResolvedValue({ success: true, data: { ...TICKET, status: 'follow_up' } });
    pinta(<EstadoTicket ticket={TICKET} />);
    await elegir('En seguimiento');
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/soporte/12/estado', { status: 'follow_up' }));
    expect(screen.queryByLabelText('Solución')).toBeNull();
  });

  it('si el servidor lo rechaza, lo dice dentro y lo escrito se queda', async () => {
    como('soporte');
    patch.mockRejectedValue(new Error('Escribe la solución para dejarlo resuelto'));
    pinta(<EstadoTicket ticket={TICKET} />);
    await elegir('Resuelto');
    fireEvent.change(await screen.findByLabelText('Solución'), { target: { value: 'Algo que no vale' } });
    fireEvent.click(screen.getByRole('button', { name: 'Resolver' }));
    expect(await screen.findByText('Escribe la solución para dejarlo resuelto')).toBeTruthy();
    expect(screen.getByLabelText('Solución').value).toBe('Algo que no vale');
  });
});

describe('el formulario', () => {
  it('dice el campus, deja elegir «General (sin campus)» y lo manda', async () => {
    como('gestor');
    post.mockResolvedValue({ success: true, data: { id: '20' } });
    pinta(<CreateTicketForm />);
    const campus = screen.getByRole('combobox', { name: 'Campus del ticket' });
    expect(campus.textContent).toContain('Psiko Aprende');
    fireEvent.click(campus);
    fireEvent.mouseDown(await screen.findByRole('option', { name: 'General (sin campus)' }));
    fireEvent.change(screen.getByPlaceholderText(/exportar CSV/), { target: { value: 'Algo falla' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar ticket/ }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/soporte', expect.objectContaining({ projectId: null, reportaId: null })));
  });

  it('una gestora no ve «Lo reporta»', () => {
    como('gestor');
    pinta(<CreateTicketForm />);
    expect(screen.queryByRole('combobox', { name: 'Quién lo reporta' })).toBeNull();
  });

  it('soporte apunta el ticket a nombre de otra persona', async () => {
    como('soporte');
    post.mockResolvedValue({ success: true, data: { id: '21' } });
    pinta(<CreateTicketForm />);
    fireEvent.click(screen.getByRole('combobox', { name: 'Quién lo reporta' }));
    fireEvent.mouseDown(await screen.findByRole('option', { name: 'Ángel José' }));
    fireEvent.change(screen.getByPlaceholderText(/exportar CSV/), { target: { value: 'Lo de Ángel José' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar ticket/ }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/soporte', expect.objectContaining({ reportaId: 7, projectId: 1 })));
  });

  it('lleva sus tildes', () => {
    como('gestor');
    const { container } = pinta(<CreateTicketForm />);
    const texto = container.textContent;
    expect(texto).toContain('Título *');
    expect(texto).toContain('¿Qué sucedió?');
    expect(texto).toContain('URL de la página');
    expect(texto).not.toMatch(/Titulo|Que sucedio|URL de la pagina|Pero en lugar\.\.\./);
  });
});

describe('/soporte', () => {
  it('tiene la lista, los tiempos y los filtros; «General» pide los que no tienen campus', async () => {
    como('soporte');
    pinta(<SoportePage />);
    expect(await screen.findByText('No se ve la factura')).toBeTruthy();
    expect(screen.getByText('Sin responder')).toBeTruthy();
    expect(screen.getByRole('combobox', { name: 'Quién lo abrió' })).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox', { name: 'Campus' }), { target: { value: 'general' } });
    await waitFor(() => expect(get).toHaveBeenCalledWith('/soporte', { params: expect.objectContaining({ projectId: 'general' }) }));
  });

  it('quien no administra ve sus tickets, sin tiempos ni «Quién lo abrió»', async () => {
    como('gestor');
    pinta(<SoportePage />);
    await screen.findByText('No se ve la factura');
    expect(screen.queryByRole('combobox', { name: 'Quién lo abrió' })).toBeNull();
    expect(get).not.toHaveBeenCalledWith('/soporte/tiempos');
  });
});

describe('el botón del rayo no tapa el de tickets', () => {
  // Antes el rayo flotaba a la izquierda del de tickets (right-20) y había que
  // separarlos. Desde la QA ronda 5 de #1441 el rayo va en el pie del menú lateral
  // (y en el «Más» del móvil): la esquina queda solo para el de tickets.
  it('el de tickets sigue en su esquina y el rayo ya no flota', () => {
    const leer = (p) => fs.readFileSync(path.resolve(__dirname, '..', p), 'utf8');
    const rayo = leer('shared/components/layout/BotonAtajos.tsx');
    const tickets = leer('modules/soporte/components/TicketsLauncher.tsx');
    expect(tickets).toMatch(/fixed bottom-5 right-5 z-50 w-12/);
    expect(rayo).not.toMatch(/\bfixed\b[^"`]*\bright-\d+/);
    expect(leer('shared/components/layout/AppLayout.jsx')).not.toMatch(/<ShortcutsFAB|<BotonAtajos/);
  });
});
