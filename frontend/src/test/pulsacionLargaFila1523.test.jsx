// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';
import FilaProspectoMovil from '@/modules/leads/components/FilaProspectoMovil';
import MenuAcciones, { OpcionMenu } from '@/shared/components/ui/MenuAcciones';

/*
  CRM#1523, QA ronda 1 (CLICK-PATH-001). En el móvil, mantener pulsada una fila
  de Prospectos (o el clic derecho en el PC) tiene que abrir sus acciones.

  Fallaba así: al vencer la pulsación se marcaba «hecho» y luego se pulsaba el
  «⋮» por programa; ese clic pasaba por el `onClickCapture` de la fila, que con
  «hecho» puesto lo tragaba (y lo desmarcaba). El menú no se abría y el clic de
  verdad, al soltar el dedo, abría la ficha rápida.
*/

afterEach(() => { cleanup(); vi.useRealTimers(); });

function pintar() {
  const onAbrir = vi.fn();
  const onLlamar = vi.fn();
  render(
    <FilaProspectoMovil
      onAbrir={onAbrir}
      acciones={(
        <MenuAcciones etiqueta="Acciones de la fila">
          <OpcionMenu onClick={onLlamar}>Llamar</OpcionMenu>
        </MenuAcciones>
      )}
    >
      <span>Persona de prueba</span>
    </FilaProspectoMovil>,
  );
  const fila = screen.getByText('Persona de prueba').parentElement;
  const boton = screen.getByRole('button', { name: 'Acciones de la fila' });
  return { fila, boton, onAbrir, onLlamar };
}

describe('mantener pulsada una fila de Prospectos (móvil)', () => {
  it('abre sus acciones, y el clic al soltar el dedo no abre la ficha', () => {
    vi.useFakeTimers();
    const { fila, boton, onAbrir } = pintar();
    // Sin `pointerType`: jsdom no tiene PointerEvent, y la fila lo trata como un dedo.
    fireEvent.pointerDown(fila);
    act(() => { vi.advanceTimersByTime(600); });
    expect(boton).toHaveAttribute('aria-expanded', 'true');
    // El clic que llega al levantar el dedo.
    fireEvent.pointerUp(fila);
    fireEvent.click(fila);
    expect(onAbrir).not.toHaveBeenCalled();
    expect(boton).toHaveAttribute('aria-expanded', 'true');
  });

  it('después, una opción del menú responde a la primera', () => {
    vi.useFakeTimers();
    const { fila, onLlamar } = pintar();
    fireEvent.pointerDown(fila);
    act(() => { vi.advanceTimersByTime(600); });
    fireEvent.click(fila);
    const opcion = screen.getByRole('menuitem', { name: 'Llamar' });
    fireEvent.pointerDown(opcion);
    fireEvent.pointerUp(opcion);
    fireEvent.click(opcion);
    expect(onLlamar).toHaveBeenCalledTimes(1);
  });

  it('una pulsación corta abre la ficha, como siempre', () => {
    vi.useFakeTimers();
    const { fila, boton, onAbrir } = pintar();
    fireEvent.pointerDown(fila);
    act(() => { vi.advanceTimersByTime(100); });
    fireEvent.pointerUp(fila);
    fireEvent.click(fila);
    expect(onAbrir).toHaveBeenCalledTimes(1);
    expect(boton).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('el clic derecho sobre la fila (PC)', () => {
  it('abre sus acciones sin abrir la ficha', () => {
    const { fila, boton, onAbrir } = pintar();
    fireEvent.contextMenu(fila);
    expect(boton).toHaveAttribute('aria-expanded', 'true');
    expect(onAbrir).not.toHaveBeenCalled();
  });
});
