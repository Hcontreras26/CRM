import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * CRM#1422 (tanda 9c) · «Tu día de hoy» del Dashboard: cada tarjeta lleva a
 * lo que cuenta. «Inactivos» contaba los «sin actividad» y abría «Sin contacto»;
 * «Pendientes» contaba los recordatorios de hoy y vencidos y abría «Necesitan
 * acción hoy», otro criterio: la cifra no era lo que salía al pulsarla.
 */

const navegar = vi.hoisted(() => vi.fn());
vi.mock('react-router-dom', async (orig) => ({ ...(await orig()), useNavigate: () => navegar }));

const { default: TuDiaDeHoy } = await import('@/shared/components/dashboard/TuDiaDeHoy');

const recordatorio = (id, nombre) => ({ id, lead_id: 100 + id, lead_nombre: nombre, nota: 'Llamar', vencido: id === 1 });
const today = {
  reminders_pendientes: [recordatorio(1, 'Diego Navas'), recordatorio(2, 'Sara Medina')],
  nuevos_hoy: 1, nuevos_semana: 6, inactivos: 6, cobros_vencidos: 0, ingresos_hoy: 0,
};

beforeEach(() => { navegar.mockReset(); Element.prototype.scrollIntoView = vi.fn(); });

const pintar = (t = today, onAbrirLead = vi.fn()) => render(
  <MemoryRouter><TuDiaDeHoy today={t} onAbrirLead={onAbrirLead} /></MemoryRouter>,
);

describe('Tu día de hoy', () => {
  it('«Inactivos» abre Prospectos con el filtro «Sin actividad», el mismo que cuenta', () => {
    pintar();
    fireEvent.click(screen.getByRole('button', { name: /Inactivos/ }));
    expect(navegar).toHaveBeenCalledWith('/prospectos?qf=sin-actividad');
  });

  it('«Pendientes» lleva a la lista de esos recordatorios, aquí debajo, sin salir', () => {
    pintar();
    fireEvent.click(screen.getByRole('button', { name: /Pendientes/ }));
    expect(navegar).not.toHaveBeenCalled();
    const lista = screen.getByRole('region', { name: 'Seguimientos pendientes' });
    expect(lista.scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(lista);
    expect(lista.textContent).toMatch(/Diego Navas/);
  });

  it('sin recordatorios, «Pendientes» no lleva a ninguna parte', () => {
    pintar({ ...today, reminders_pendientes: [] });
    const b = screen.getByRole('button', { name: /Pendientes/ });
    expect(b.disabled).toBe(true);
    expect(screen.getByText('Nada pendiente para hoy')).toBeTruthy();
  });

  it('«Pendientes» cuenta el total del servidor, no solo los que trae la lista', () => {
    const veinte = Array.from({ length: 20 }, (_, i) => recordatorio(i + 1, `Prospecto ${i + 1}`));
    pintar({ ...today, reminders_pendientes: veinte, reminders_total: 23 });
    expect(screen.getByRole('button', { name: /Pendientes/ }).textContent).toMatch(/23/);
    expect(screen.getByText(/\+ 18 más pendientes/)).toBeTruthy();
  });

  it('un servidor sin el total cuenta la lista, como antes', () => {
    pintar();
    expect(screen.getByRole('button', { name: /Pendientes/ }).textContent).toMatch(/2/);
  });

  it('pulsar un recordatorio abre la ficha del prospecto', () => {
    const abrir = vi.fn();
    pintar(today, abrir);
    fireEvent.click(screen.getByRole('button', { name: /Sara Medina/ }));
    expect(abrir).toHaveBeenCalledWith(102);
  });
});
