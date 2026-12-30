import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  CRM#1388 · Unificar Clientes con CRM-ISEIE (tanda 4 de la #1380).

  La lista de Clientes, pintada de verdad con el servidor simulado:
  · columnas: fuera «Compras» y «Última compra»; dentro «Próximo vencimiento»,
    en rojo y con «vencida» si la cuota ya pasó;
  · «Estado de pago» y «Estado de cuotas» se piden al servidor (`estadoPago` e
    `installmentStatus`) y la lista NO vuelve a filtrar en el navegador: antes el
    de pago solo miraba la página cargada.
*/

const { api, permisos } = vi.hoisted(() => ({
  api: { get: vi.fn() },
  permisos: new Set(['clients.create', 'clients.export']),
}));

vi.mock('@/shared/api/client', () => ({
  default: { get: (...a) => api.get(...a), post: vi.fn(async () => ({ success: true })), patch: vi.fn(async () => ({ success: true })) },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 41, role: 'admin' } }) }));
// El mismo objeto en cada pintado, como el contexto de verdad: uno nuevo cada vez
// la lista lo toma por un cambio de campus y vuelve a pedirse sin parar.
const { AMBITO } = vi.hoisted(() => {
  const campus = { id: 1, nombre: 'Campus Uno', sociedad_emisora_id: 3 };
  return { AMBITO: { activeProject: campus, projects: [campus], isAllProjects: false, activeIssuer: null, ids: [1] } };
});
vi.mock('@/contexts/ProjectContext', () => ({ useProjectContext: () => AMBITO }));
vi.mock('@/shared/hooks/useAmbito', () => ({ useIdsDelAmbito: () => AMBITO.ids, useProyectosDelAmbito: () => AMBITO.projects }));
vi.mock('@/shared/hooks/usePermission', () => ({
  default: () => ({ can: (k) => permisos.has(k), veGestoras: false, llevaEquipo: false }),
}));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: ClientsPage } = await import('@/modules/clients/pages/ClientsPage');

// Ana tiene la próxima cuota en 2020 (vencida); Bea, en 2099. Ana está «pagada»:
// si la lista volviera a filtrar el pago en el navegador, con «Sin pagar» desaparecería.
const CLIENTES = [
  { id: 7, nombre: 'Ana Ruiz', email: 'ana@ejemplo.com', project_id: 1, conversiones: 3,
    total_compras: 900, total_pagado: 900, pendiente: 0, ultima_compra: '2026-11-10',
    total_cuotas: 2, cuotas_pagadas: 1, cuotas_pendientes: 1, proximo_vencimiento: '2020-01-15' },
  { id: 8, nombre: 'Bea Gil', email: 'bea@ejemplo.com', project_id: 1, conversiones: 1,
    total_compras: 600, total_pagado: 0, pendiente: 600, ultima_compra: '2026-11-12',
    total_cuotas: 3, cuotas_pagadas: 0, cuotas_pendientes: 3, proximo_vencimiento: '2099-03-01' },
];

const peticionesDeLeads = () => api.get.mock.calls
  .map(([url]) => String(url))
  .filter((u) => u.startsWith('/leads?'))
  .map((u) => new URLSearchParams(u.split('?')[1]));

beforeEach(() => {
  api.get.mockImplementation(async (url) => {
    if (String(url).startsWith('/leads?')) return { success: true, data: CLIENTES, pagination: { total: 2, totalPages: 1 } };
    return { success: true, data: [] };
  });
});
afterEach(() => { cleanup(); api.get.mockReset(); });

const pintar = async () => {
  render(<MemoryRouter initialEntries={['/clientes']}><ClientsPage /></MemoryRouter>);
  // Al arrancar la lista se pide más de una vez y, mientras carga, la tabla se
  // cambia por el esqueleto: se espera a la tabla ya pintada con sus filas.
  await waitFor(() => expect(within(screen.getByRole('table')).getByText('Ana Ruiz')).toBeInTheDocument());
};

describe('Clientes · columnas (#1388)', () => {
  it('sin «Compras» ni «Última compra», con «Próxima cuota» (antes «Próximo vencimiento»)', async () => {
    await pintar();
    const cabecera = screen.getAllByRole('columnheader').map((th) => th.textContent);
    expect(cabecera).not.toContain('Compras');
    expect(cabecera).not.toContain('Última compra');
    expect(cabecera).toContain('Próxima cuota');
    expect(cabecera.indexOf('Próxima cuota')).toBe(cabecera.indexOf('Pendiente') + 1);
  });

  // QA de la #1406, ronda 2: un correo muy largo se llevaba el ancho de la tabla
  // y el nombre bajaba a siete líneas. El correo se corta con «…» (entero en el
  // title) y el nombre tiene un ancho mínimo.
  it('el correo largo no ocupa la fila: va al pasar el ratón, y el nombre no se aplasta', async () => {
    // Rediseño #1441 (pasada 3): filas de una línea. El correo y el teléfono salen al
    // pasar el ratón por el nombre (y en la ficha, el CSV y la búsqueda).
    await pintar();
    const fila = within(screen.getByRole('table')).getByText('Ana Ruiz').closest('tr');
    expect(within(fila).queryByText('ana@ejemplo.com')).toBeNull();
    const nombre = within(fila).getByText('Ana Ruiz');
    expect(nombre).toHaveClass('truncate');
    expect(nombre.parentElement.getAttribute('title')).toContain('ana@ejemplo.com');
    expect(nombre.parentElement).toHaveClass('min-w-[11rem]');
  });

  // Ronda 4: «Sin contacto» iba al 60 % del gris apagado: 2,37:1 en claro.
  it('«Sin contacto» se lee: gris apagado entero, sin transparencia', async () => {
    await pintar();
    const fila = within(screen.getByRole('table')).getByText('Ana Ruiz').closest('tr');
    const sin = within(fila).getByText('Sin contacto');
    expect(sin.className).not.toMatch(/muted-foreground\/\d/);
  });

  // Ronda 8: con «Todos los proyectos» la lista mezclaba campus sin decir de cuál
  // era cada cliente. Como en Prospectos, sale la columna «Campus»; con un campus
  // elegido, no (sería el mismo en todas las filas).
  it('con varios campus a la vez sale la columna «Campus»', async () => {
    await pintar();
    expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).not.toContain('Campus');
    cleanup();
    AMBITO.isAllProjects = true;
    try {
      api.get.mockImplementation(async (url) => {
        if (String(url).startsWith('/leads?')) return { success: true, data: CLIENTES.map((c) => ({ ...c, proyecto_nombre: 'Campus Uno' })), pagination: { total: 2, totalPages: 1 } };
        return { success: true, data: [] };
      });
      await pintar();
      expect(screen.getAllByRole('columnheader').map((th) => th.textContent)).toContain('Campus');
      const fila = within(screen.getByRole('table')).getByText('Ana Ruiz').closest('tr');
      expect(within(fila).getByText('Campus Uno')).toBeInTheDocument();
    } finally {
      AMBITO.isAllProjects = false;
    }
  });

  it('la cuota ya pasada sale como «vencida»; la que no, solo con su fecha', async () => {
    await pintar();
    const tabla = screen.getByRole('table');
    const filaAna = within(tabla).getByText('Ana Ruiz').closest('tr');
    const filaBea = within(tabla).getByText('Bea Gil').closest('tr');
    expect(within(filaAna).getByText(/Vencida/)).toHaveClass('text-destructive');
    expect(within(filaBea).queryByText(/vencida/i)).toBeNull();
  });
});

describe('Clientes · los filtros de estado, en el servidor (#1388)', () => {
  const abrirFiltros = () => fireEvent.click(screen.getByRole('button', { name: /Filtros/ }));
  const elegir = (etiqueta, valor) => {
    const fila = screen.getByText(etiqueta).parentElement;
    fireEvent.change(within(fila).getByRole('combobox'), { target: { value: valor } });
  };

  it('«Estado de cuotas» se manda como installmentStatus', async () => {
    await pintar();
    abrirFiltros();
    elegir('Estado de cuotas', 'pending');
    await waitFor(() => expect(peticionesDeLeads().at(-1).get('installmentStatus')).toBe('pending'));
    expect(screen.getAllByText('Con cuotas pendientes').length).toBeGreaterThan(0);
  });

  it('«Estado de pago» se manda como estadoPago, y la lista no vuelve a filtrar', async () => {
    await pintar();
    abrirFiltros();
    elegir('Estado de pago', 'sin_pagar');
    await waitFor(() => expect(peticionesDeLeads().at(-1).get('estadoPago')).toBe('sin_pagar'));
    // El servidor simulado devuelve también a Ana, que está pagada: se enseña lo que
    // manda el servidor, sin un segundo filtro en el navegador.
    expect(within(screen.getByRole('table')).getByText('Ana Ruiz')).toBeInTheDocument();
  });

  // QA de la #1406, ronda 1: un enlace viejo o escrito a mano (`?cuotas=vencidas`)
  // mandaba el valor tal cual, el servidor respondía 400 y la lista se quedaba en
  // «Sin clientes» con el error de Zod en inglés y una píldora «vencidas».
  it('un valor que no existe en la URL se ignora: ni se manda ni sale como píldora', async () => {
    render(<MemoryRouter initialEntries={['/clientes?cuotas=vencidas&estado_pago=debe']}><ClientsPage /></MemoryRouter>);
    await waitFor(() => expect(within(screen.getByRole('table')).getByText('Ana Ruiz')).toBeInTheDocument());
    for (const p of peticionesDeLeads()) {
      expect(p.has('installmentStatus')).toBe(false);
      expect(p.has('estadoPago')).toBe(false);
    }
    expect(screen.queryByText('vencidas')).toBeNull();
    expect(screen.queryByText('debe')).toBeNull();
  });

  // QA de la #1406, ronda 2: con un 500 la lista decía «Sin clientes», igual que
  // un campus vacío. Ahora lo dice y deja reintentar.
  it('si el servidor falla dice que no se ha podido cargar, con «Reintentar»', async () => {
    let falla = true;
    api.get.mockImplementation(async (url) => {
      if (String(url).startsWith('/leads?')) {
        if (falla) throw Object.assign(new Error('Error interno'), { status: 500 });
        return { success: true, data: CLIENTES, pagination: { total: 2, totalPages: 1 } };
      }
      return { success: true, data: [] };
    });
    render(<MemoryRouter initialEntries={['/clientes']}><ClientsPage /></MemoryRouter>);
    const boton = await screen.findByRole('button', { name: 'Reintentar' });
    expect(screen.getByText('No se han podido cargar los clientes')).toBeInTheDocument();
    expect(screen.queryByText('Sin clientes')).toBeNull();
    falla = false;
    fireEvent.click(boton);
    await waitFor(() => expect(within(screen.getByRole('table')).getByText('Ana Ruiz')).toBeInTheDocument());
  });

  // QA de la #1406, ronda 3: los desplegables no tenían nombre (el texto de al lado
  // era una <label> suelta) y al quitar una píldora con el teclado el foco se iba
  // al principio de la página.
  it('cada desplegable del panel se llama como su fila', async () => {
    await pintar();
    abrirFiltros();
    for (const n of ['Programa', 'Estado de pago', 'Estado de cuotas', 'Orden']) {
      expect(screen.getByRole('combobox', { name: n })).toBeInTheDocument();
    }
  });

  // Ronda 4: a 320 px la columna fija de 140 px de las etiquetas cortaba los
  // desplegables y las fechas. En el móvil la etiqueta va encima.
  it('en el móvil la etiqueta va encima del control', async () => {
    await pintar();
    abrirFiltros();
    const fila = screen.getByRole('combobox', { name: 'Estado de pago' }).closest('label');
    expect(fila).toHaveClass('grid-cols-1');
    expect(fila).toHaveClass('sm:grid-cols-[140px_1fr]');
  });

  it('al quitar una píldora el foco vuelve a «Filtros»', async () => {
    render(<MemoryRouter initialEntries={['/clientes?estado_pago=pagado']}><ClientsPage /></MemoryRouter>);
    const quitar = await screen.findByRole('button', { name: 'Quitar filtro Pagados' });
    quitar.focus();
    fireEvent.click(quitar);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: /Filtros/ })));
  });

  // Ronda 5: `?from=2026-13-45` llegaba al servidor (500, ahora 400).
  it('una fecha que no existe en la URL se ignora', async () => {
    render(<MemoryRouter initialEntries={['/clientes?from=2026-13-45&to=2026-02-30']}><ClientsPage /></MemoryRouter>);
    await waitFor(() => expect(within(screen.getByRole('table')).getByText('Ana Ruiz')).toBeInTheDocument());
    for (const p of peticionesDeLeads()) {
      expect(p.has('dateFrom')).toBe(false);
      expect(p.has('dateTo')).toBe(false);
    }
  });

  // Ronda 6: «Clientes» en la ficha volvía a la lista sin los filtros. La lista
  // le pasa su dirección, con los filtros, al abrir la ficha.
  it('al abrir la ficha le pasa la lista con sus filtros, para volver', async () => {
    const { Routes, Route, useLocation } = await import('react-router-dom');
    const Ficha = () => { const l = useLocation(); return <p>volver a {l.state?.volverA}</p>; };
    render(
      <MemoryRouter initialEntries={['/clientes?estado_pago=pagado']}>
        <Routes>
          <Route path="/clientes" element={<ClientsPage />} />
          <Route path="/clientes/:id" element={<Ficha />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() => expect(within(screen.getByRole('table')).getByText('Ana Ruiz')).toBeInTheDocument());
    fireEvent.click(within(screen.getByRole('table')).getByText('Ana Ruiz'));
    expect(await screen.findByText('volver a /clientes?estado_pago=pagado')).toBeInTheDocument();
  });

  it('sin filtros no se manda ninguno de los dos', async () => {
    await pintar();
    const ultima = peticionesDeLeads().at(-1);
    expect(ultima.get('conConversion')).toBe('true');
    expect(ultima.has('estadoPago')).toBe(false);
    expect(ultima.has('installmentStatus')).toBe(false);
  });
});
