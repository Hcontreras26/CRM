import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  Correos, tanda 9b (CRM#1421), como en CRM-ISEIE:
  - si no se puede cargar la Bandeja o abrir un correo, se dice (antes, nada);
  - «Traer del buzón» solo a quien tiene `correos.sincronizar`, que es lo que
    pide el servidor;
  - la caja de búsqueda tiene nombre para el lector de pantalla.
*/

const h = vi.hoisted(() => ({ toast: vi.fn(), permisos: {} }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: h.toast, useToast: () => ({ toast: h.toast }) }));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: (k) => h.permisos[k] !== false }) }));
vi.mock('@/shared/components/ui/VerRecorrido', () => ({ default: () => null }));

const { FILA } = vi.hoisted(() => ({
  FILA: {
    id: 7, cuando: '2026-12-10T10:00:00Z', direccion: 'entrada', remitente: 'alguien@fuera.test',
    destinatarios: 'admisiones@campus.test', asunto: 'Pregunta por el máster', estado: 'recibido',
    intentos: 1, etiquetas: null, project_id: 1, campus: 'Psiko', para_quien: null, de_quien: null,
    error: null, tiene_cuerpo: true, buzon_id: null, buzon_nombre: null, buzon_direccion: null,
  },
}));
vi.mock('@/modules/correos/api/correos.api', () => ({
  correosApi: {
    buzones: vi.fn(async () => ({ success: true, data: [] })),
    listar: vi.fn(async () => ({ success: true, data: { total: 1, pagina: 1, limite: 50, filas: [FILA] } })),
    uno: vi.fn(async () => ({ success: true, data: { ...FILA, brevo_msg_id: null, cuerpo_html: '<p>x</p>' } })),
    sincronizar: vi.fn(),
  },
}));

import { correosApi } from '@/modules/correos/api/correos.api';
import CorreosPage from '@/modules/correos/pages/CorreosPage';
import { RECORRIDOS_GESTORA_C } from '@/shared/lib/recorridosGestoraC';

const pintar = () => render(<MemoryRouter><CorreosPage /></MemoryRouter>);

describe('Correos, tanda 9b (#1421)', () => {
  beforeEach(() => { vi.clearAllMocks(); h.permisos = {}; });

  it('si no se puede cargar la Bandeja, lo dice', async () => {
    correosApi.listar.mockRejectedValueOnce(new Error('Sin conexión'));
    pintar();
    await waitFor(() => expect(h.toast).toHaveBeenCalledWith(expect.objectContaining({
      title: 'No se pudo cargar la Bandeja', description: 'Sin conexión', variant: 'destructive',
    })));
  });

  it('si no se puede abrir un correo, lo dice', async () => {
    correosApi.uno.mockRejectedValueOnce(new Error('Sin conexión'));
    pintar();
    fireEvent.click(await screen.findByRole('button', { name: /Pregunta por el máster/ }));
    await waitFor(() => expect(h.toast).toHaveBeenCalledWith(expect.objectContaining({
      title: 'No se pudo abrir el correo', variant: 'destructive',
    })));
  });

  it('«Traer del buzón» solo con el permiso de traer correo', async () => {
    h.permisos = { 'correos.sincronizar': false };
    const { unmount } = pintar();
    await screen.findByRole('button', { name: /Pregunta por el máster/ });
    expect(screen.queryByRole('button', { name: /Traer del buzón/ })).toBeNull();
    unmount();
    h.permisos = {};
    pintar();
    expect(await screen.findByRole('button', { name: /Traer del buzón/ })).toBeTruthy();
  });

  it('la caja de búsqueda tiene nombre', async () => {
    pintar();
    expect(await screen.findByRole('textbox', { name: 'Buscar' })).toBeTruthy();
  });

  it('el paso del recorrido sobre «Traer del buzón» pide el mismo permiso que el botón', () => {
    const paso = RECORRIDOS_GESTORA_C.correos.pasos.find((x) => x.titulo === 'Traer del buzón');
    expect(paso.permiso).toBe('correos.sincronizar');
  });
});
