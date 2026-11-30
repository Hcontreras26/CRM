import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

/**
 * #1277 · Conexión → MCP → Seguridad, y el interruptor cuando está apagado
 * desde el servidor (MCP_DISABLED).
 */

const api = vi.hoisted(() => ({ seguridad: vi.fn(), guardarSeguridad: vi.fn(), cambiarInterruptor: vi.fn() }));
vi.mock('@/modules/mcp/api/mcp.api', () => ({ mcpApi: api }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));

const { default: SeguridadMcp } = await import('@/modules/mcp/components/SeguridadMcp');
const { default: InterruptorMcp } = await import('@/modules/mcp/components/InterruptorMcp');

const ajuste = (extra) => ({ tipo: 'entero', min: 1, max: 5000, cero: false, servidor: null, defecto: 100, ...extra });
const DATOS = {
  grupos: [
    { clave: 'respuestas', titulo: 'Respuestas', ayuda: 'Lo más que Claude se lleva.', ajustes: [
      ajuste({ clave: 'MCP_MAX_FILAS', etiqueta: 'Filas como mucho por respuesta', valor: 40, origen: 'pantalla', servidor: 250, cambiadoPor: 'Diego' }),
    ] },
    { clave: 'codigo', titulo: 'Código al conectar', ayuda: '…', ajustes: [
      ajuste({ clave: 'MCP_CODIGO_OBLIGATORIO', tipo: 'siNo', etiqueta: 'Pedir un código al conectar un Claude nuevo', valor: true, origen: 'servidor', servidor: true, defecto: false }),
      ajuste({ clave: 'MCP_CODIGO_MINUTOS', etiqueta: 'Minutos que vale cada código', valor: 10, origen: 'defecto', defecto: 10 }),
    ] },
  ],
};

beforeEach(() => {
  vi.clearAllMocks();
  api.seguridad.mockResolvedValue({ success: true, data: DATOS });
  api.guardarSeguridad.mockResolvedValue({ success: true, data: DATOS });
});

const abrir = async () => {
  render(<SeguridadMcp />);
  await waitFor(() => expect(api.seguridad).toHaveBeenCalled());
  fireEvent.click(screen.getByRole('button', { name: /Seguridad/ }));
};

describe('Seguridad del MCP (#1277)', () => {
  it('cada ajuste dice de dónde sale: del CRM, del servidor o de serie', async () => {
    await abrir();
    expect(screen.getByText('del CRM')).toBeTruthy();
    expect(screen.getByText('del servidor')).toBeTruthy();
    expect(screen.getByText('de serie')).toBeTruthy();
    expect(screen.getByText(/Puesto en el CRM por Diego.*Sin él: 250 \(del servidor\)/)).toBeTruthy();
  });

  it('solo manda lo que cambió', async () => {
    await abrir();
    fireEvent.change(screen.getByLabelText('Minutos que vale cada código'), { target: { value: '20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Guardar (1)' }));
    await waitFor(() => expect(api.guardarSeguridad).toHaveBeenCalledWith({ MCP_CODIGO_MINUTOS: 20 }));
  });

  it('«Devolver al servidor» manda null, tras confirmarlo', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await abrir();
    fireEvent.click(screen.getByRole('button', { name: /Devolver al servidor/ }));
    await waitFor(() => expect(api.guardarSeguridad).toHaveBeenCalledWith({ MCP_MAX_FILAS: null }));
  });

  it('sin cambios, «Guardar» no hace nada', async () => {
    await abrir();
    expect(screen.getByRole('button', { name: 'Guardar' }).hasAttribute('disabled')).toBe(true);
  });
});

describe('Interruptor con MCP_DISABLED en el servidor (#1277)', () => {
  it('sale bloqueado y lo dice, en vez de esconderse', () => {
    render(<InterruptorMcp estado={{ apagado: true, porEnv: true, porBoton: false, cambiadoPor: null, cambiadoAt: null, motivo: null }} puedeApagar onCambio={() => {}} />);
    const boton = screen.getByRole('button', { name: /Apagado desde el servidor/ });
    expect(boton.hasAttribute('disabled')).toBe(true);
    expect(screen.getByText(/el botón de aquí no puede encenderlo/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Encender el MCP/ })).toBeNull();
  });

  it('sin MCP_DISABLED, el botón de siempre', () => {
    render(<InterruptorMcp estado={{ apagado: false, porEnv: false, porBoton: false, cambiadoPor: null, cambiadoAt: null, motivo: null }} puedeApagar onCambio={() => {}} />);
    expect(screen.getByRole('button', { name: /Apagar el MCP/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Apagado desde el servidor/ })).toBeNull();
  });
});
