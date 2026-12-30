// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, within } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';

// CRM#1441 · QA ronda 5: el rayo de los atajos flotaba fijo abajo a la derecha. En
// el PC tapaba lo que hubiera en esa esquina (en Hoy, la tarjeta de «Vas 4.ª» o un
// importe) y en el móvil quedaba entero detrás de la barra de abajo, sin poder
// pulsarse. Lo que defiende esta prueba:
//   · en el PC, el rayo está en el pie del menú lateral, junto a la rueda y la
//     ayuda, no es `fixed`, y abre la misma lista (filtrada por rol) hacia arriba y
//     sin salirse de la pantalla; plegado el menú, sigue ahí;
//   · en el móvil, «Atajos» es una fila del «Más», que acaba encima de la barra;
//   · sin atajos activos, no se enseña.

const estado = vi.hoisted(() => ({ shortcuts: [], role: 'gestor' }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 3, nombre: 'Gestora Prueba', email: 'gestora@ejemplo.test', role: estado.role },
    permissions: { '*': true },
    activeProject: { id: 1, nombre: 'Proyecto Prueba', shortcuts: estado.shortcuts },
    logout: vi.fn(),
  }),
}));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true }) }));
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({
    activeProject: { id: 1, nombre: 'Proyecto Prueba', tipo: 'educacion' },
    projects: [{ id: 1, nombre: 'Proyecto Prueba' }],
    setActiveProject: vi.fn(),
  }),
}));
vi.mock('@/contexts/ThemeContext', () => ({
  useTheme: () => ({ theme: 'light', toggleTheme: vi.fn() }),
  useOptionalTheme: () => 'light',
}));
vi.mock('@/shared/api/client', () => ({
  default: { get: vi.fn().mockResolvedValue({ success: true, data: [] }), post: vi.fn() },
}));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/shared/components/layout/SelectorProyecto', () => ({
  default: () => <button type="button">Proyecto Prueba</button>,
}));
vi.mock('@/shared/components/layout/NotificationsBell', () => ({ default: () => null }));

import Sidebar from '@/shared/components/layout/Sidebar';
import BarraInferior from '@/shared/components/layout/BarraInferior';

const CATALOGO = [
  { id: 'lead', label: 'Nuevo prospecto', icon: 'UserPlus', route: '/prospectos' },
  { id: 'correo', label: 'Enviar correo', icon: 'Envelope', action: 'open_email_dialog' },
  { id: 'informe', label: 'Informe del mes', icon: 'ChartBar', route: '/informes', roles: ['admin'] },
];

const matchMediaOriginal = window.matchMedia;
function pantalla(esPC) {
  window.matchMedia = (q) => ({
    matches: esPC && /min-width: 1024px/.test(q), media: q, onchange: null,
    addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent() { return false; },
  });
}

function Donde() { return <p data-testid="ruta">{useLocation().pathname}</p>; }

beforeEach(() => { estado.shortcuts = CATALOGO; estado.role = 'gestor'; localStorage.clear(); });
afterEach(() => { cleanup(); window.matchMedia = matchMediaOriginal; });

describe('en el PC, el rayo va en el pie del menú lateral', () => {
  const montar = (props = {}) => render(
    <MemoryRouter initialEntries={['/']}>
      <Sidebar {...props} />
      <Routes><Route path="*" element={<Donde />} /></Routes>
    </MemoryRouter>,
  );

  it('junto a la rueda y la ayuda, mismo tamaño, y no es fixed', () => {
    pantalla(true);
    montar({ onToggleCollapsed: () => {} });
    const rayo = screen.getByRole('button', { name: 'Atajos' });
    expect(rayo).toHaveAttribute('title', 'Atajos');
    expect(rayo.className).not.toMatch(/\bfixed\b/);
    expect(rayo.className).toMatch(/\bh-6\b/);
    expect(rayo.className).toMatch(/\bw-6\b/);
    // En el pie, con los otros iconos.
    const pie = rayo.closest('.border-t');
    expect(pie).not.toBeNull();
    expect(pie.className).toMatch(/\bmt-auto\b/);
    expect(within(pie).getByRole('button', { name: 'Ajustes' })).toBeInTheDocument();
    // Pasada 1: la ayuda reúne los recorridos y el manual (antes, brújula y «?» por
    // separado); con cuatro iconos se cortaba el nombre.
    expect(within(pie).getByRole('button', { name: 'Ayuda: recorridos y manual' })).toBeInTheDocument();
    expect(within(pie).queryByRole('button', { name: 'Recorrido' })).toBeNull();
    expect(rayo.closest('aside')).toHaveAttribute('aria-label', 'Menu principal');
  });

  it('la ayuda del pie abre los recorridos y, al final, el manual', () => {
    pantalla(true);
    montar({ onToggleCollapsed: () => {} });
    fireEvent.click(screen.getByRole('button', { name: 'Ayuda: recorridos y manual' }));
    const menu = screen.getByRole('menu', { name: 'Recorridos' });
    const opciones = within(menu).getAllByRole('menuitem');
    expect(opciones[opciones.length - 1]).toHaveTextContent('El manual del CRM');
    fireEvent.click(opciones[opciones.length - 1]);
    expect(screen.getByTestId('ruta')).toHaveTextContent('/manual');
  });

  it('abre la lista filtrada por rol, hacia arriba y dentro de la pantalla, y navega', () => {
    pantalla(true);
    montar({ onToggleCollapsed: () => {} });
    fireEvent.click(screen.getByRole('button', { name: 'Atajos' }));
    const lista = screen.getByRole('menu', { name: 'Atajos' });
    const nombres = within(lista).getAllByRole('menuitem').map((b) => b.textContent);
    // El de `roles: ['admin']` no lo ve una gestora.
    expect(nombres).toEqual(['Nuevo prospecto', 'Enviar correo']);
    expect(lista.style.position).toBe('fixed');
    expect(lista.style.bottom).not.toBe('');
    const left = parseFloat(lista.style.left);
    expect(left).toBeGreaterThanOrEqual(8);
    expect(left + 224).toBeLessThanOrEqual(window.innerWidth - 8);
    fireEvent.click(within(lista).getByRole('menuitem', { name: 'Nuevo prospecto' }));
    expect(screen.getByTestId('ruta')).toHaveTextContent('/prospectos');
    expect(screen.queryByRole('menu', { name: 'Atajos' })).toBeNull();
  });

  it('una acción lanza su evento, como antes', () => {
    pantalla(true);
    const oido = vi.fn((e) => e.detail.action);
    window.addEventListener('crm:shortcut', oido);
    montar({ onToggleCollapsed: () => {} });
    fireEvent.click(screen.getByRole('button', { name: 'Atajos' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Enviar correo' }));
    window.removeEventListener('crm:shortcut', oido);
    expect(oido).toHaveBeenCalledTimes(1);
    expect(oido.mock.results[0].value).toBe('open_email_dialog');
  });

  it('con el menú plegado, el rayo sigue ahí', () => {
    pantalla(true);
    montar({ collapsed: true, onToggleCollapsed: () => {} });
    const rayo = screen.getByRole('button', { name: 'Atajos' });
    expect(rayo.className).not.toMatch(/\bfixed\b/);
    fireEvent.click(rayo);
    expect(screen.getByRole('menu', { name: 'Atajos' })).toBeInTheDocument();
  });

  it('sin atajos activos, no se enseña', () => {
    pantalla(true);
    estado.shortcuts = [];
    montar({ onToggleCollapsed: () => {} });
    expect(screen.queryByRole('button', { name: 'Atajos' })).toBeNull();
  });

  it('el layout ya no monta un rayo flotante', () => {
    const layout = fs.readFileSync(path.resolve(__dirname, '../shared/components/layout/AppLayout.jsx'), 'utf8');
    expect(layout).not.toMatch(/<ShortcutsFAB|<BotonAtajos/);
    const boton = fs.readFileSync(path.resolve(__dirname, '../shared/components/layout/BotonAtajos.tsx'), 'utf8');
    expect(boton).not.toMatch(/\bfixed bottom-/);
  });
});

describe('en el móvil, «Atajos» va en el «Más», encima de la barra de abajo', () => {
  it('la fila está en el «Más» (que acaba donde empieza la barra) y despliega los atajos', () => {
    pantalla(false);
    const cerrar = vi.fn();
    render(
      <MemoryRouter initialEntries={['/']}>
        <Sidebar movil onNavigate={cerrar} />
        <BarraInferior masAbierto />
        <Routes><Route path="*" element={<Donde />} /></Routes>
      </MemoryRouter>,
    );
    const mas = document.getElementById('menu-mas');
    // El «Más» acaba a la altura de la barra (64 px + la zona segura), no debajo.
    expect(mas.className).toMatch(/bottom-\[calc\(4rem\+env\(safe-area-inset-bottom\)\)\]/);
    const barra = screen.getByRole('navigation', { name: 'Navegación inferior' });
    expect(barra.className).toMatch(/pb-\[env\(safe-area-inset-bottom\)\]/);
    const fila = within(mas).getByRole('button', { name: 'Atajos' });
    expect(fila).toHaveAttribute('aria-expanded', 'false');
    expect(within(barra).queryByRole('button', { name: 'Atajos' })).toBeNull();
    fireEvent.click(fila);
    const grupo = within(mas).getByRole('group', { name: 'Atajos' });
    expect(within(grupo).getAllByRole('button').map((b) => b.textContent)).toEqual(['Nuevo prospecto', 'Enviar correo']);
    fireEvent.click(within(grupo).getByRole('button', { name: 'Nuevo prospecto' }));
    expect(screen.getByTestId('ruta')).toHaveTextContent('/prospectos');
    expect(cerrar).toHaveBeenCalled();
    // Y no hay otro rayo por la pantalla (el del pie del PC no se pinta en el móvil).
    expect(screen.queryByRole('button', { name: 'Abrir atajos rápidos' })).toBeNull();
  });

  it('sin atajos activos, tampoco sale en el «Más»', () => {
    pantalla(false);
    estado.shortcuts = [];
    render(<MemoryRouter><Sidebar movil onNavigate={() => {}} /></MemoryRouter>);
    expect(screen.queryByRole('button', { name: 'Atajos' })).toBeNull();
  });
});
