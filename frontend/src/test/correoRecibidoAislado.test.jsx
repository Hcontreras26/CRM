import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/**
 * El texto de un correo de la Bandeja se pinta aislado: en un iframe con
 * `sandbox` y sin `allow-scripts`, como en CRM-ISEIE. Lo que llega a un buzón
 * lo escribe cualquiera, y pintado dentro de la página del CRM sus atributos
 * (`onerror`, `onload`…) se ejecutaban como si fueran del CRM.
 */

vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true }) }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn(), useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/shared/components/ui/VerRecorrido', () => ({ default: () => null }));

const { HTML, FILA } = vi.hoisted(() => {
  const HTML = '<p>Hola, os escribo por el máster.</p><img src="x.png" onerror="window.__codigoDelCorreo = true">'
    + '<a href="https://campus.test/a" target="_self">en el mismo sitio</a>'
    + '<a href="https://campus.test/b" target="_top">arriba</a>'
    + '<a href="https://campus.test/c" target="otro">con nombre</a>'
    + '<a href="https://campus.test/d">sin target</a>'
    + '<map name="m"><area href="https://campus.test/e" target="_parent"></map>';
  const FILA = {
  id: 7, cuando: '2026-12-10T10:00:00Z', direccion: 'entrada', remitente: 'alguien@fuera.test',
  destinatarios: 'admisiones@campus.test', asunto: 'Pregunta por el máster', estado: 'recibido',
  intentos: 1, etiquetas: null, project_id: 1, campus: 'Psiko', para_quien: null, de_quien: null,
  error: null, tiene_cuerpo: true, buzon_id: null, buzon_nombre: null, buzon_direccion: null,
};
  return { HTML, FILA };
});

vi.mock('@/modules/correos/api/correos.api', () => ({
  correosApi: {
    buzones: vi.fn(async () => ({ success: true, data: [] })),
    listar: vi.fn(async () => ({ success: true, data: { total: 1, pagina: 1, limite: 50, filas: [FILA] } })),
    uno: vi.fn(async () => ({ success: true, data: { ...FILA, brevo_msg_id: null, cuerpo_html: HTML } })),
    sincronizar: vi.fn(),
  },
}));

import CorreosPage from '@/modules/correos/pages/CorreosPage';

beforeEach(() => { delete window.__codigoDelCorreo; });

async function pulsarElCorreo() {
  render(<MemoryRouter><CorreosPage /></MemoryRouter>);
  fireEvent.click(await screen.findByRole('button', { name: /Pregunta por el máster/ }));
}
async function abrirElCorreo() {
  await pulsarElCorreo();
  return screen.findByRole('dialog', { name: 'Pregunta por el máster' });
}

describe('Bandeja: el texto de un correo, aislado', () => {
  it('va en un iframe con sandbox y sin allow-scripts', async () => {
    await abrirElCorreo();
    const marco = screen.getByTitle('Texto del correo');
    expect(marco.tagName).toBe('IFRAME');
    expect(marco.hasAttribute('sandbox')).toBe(true);
    expect(marco.getAttribute('sandbox')).not.toMatch(/allow-scripts/);
    expect(marco.getAttribute('srcdoc')).toContain('Hola, os escribo por el máster.');
  });

  it('todos sus enlaces se abren en otra pestaña: ninguno cambia el marco ni el CRM', async () => {
    await abrirElCorreo();
    const doc = new DOMParser().parseFromString(screen.getByTitle('Texto del correo').getAttribute('srcdoc'), 'text/html');
    const enlaces = [...doc.querySelectorAll('a[href], area[href]')];
    expect(enlaces).toHaveLength(5);
    for (const a of enlaces) expect(a.getAttribute('target')).toBe('_blank');
  });

  it('nada del correo entra en la página del CRM', async () => {
    await pulsarElCorreo();
    await screen.findByRole('heading', { name: 'Pregunta por el máster' });
    expect(document.querySelector('img[onerror]')).toBeNull();
    expect(screen.queryByText('Hola, os escribo por el máster.')).toBeNull();
  });

  it('la ventana del correo se anuncia y se cierra con su botón', async () => {
    await abrirElCorreo();
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Pregunta por el máster' })).toBeNull());
  });

  it('con teclado: el foco entra en la ventana, Escape la cierra y el foco vuelve al correo', async () => {
    render(<MemoryRouter><CorreosPage /></MemoryRouter>);
    const fila = await screen.findByRole('button', { name: /Pregunta por el máster/ });
    fila.focus();
    fireEvent.click(fila);
    await screen.findByRole('dialog', { name: 'Pregunta por el máster' });
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cerrar' })));
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Pregunta por el máster' })).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: /Pregunta por el máster/ })));
  });

  it('con la ventana abierta el foco no se va a la página de detrás', async () => {
    await abrirElCorreo();
    const cerrar = screen.getByRole('button', { name: 'Cerrar' });
    await waitFor(() => expect(document.activeElement).toBe(cerrar));
    screen.getByRole('button', { name: 'Buzones' }).focus();
    await waitFor(() => expect(document.activeElement).toBe(cerrar));
  });
});
