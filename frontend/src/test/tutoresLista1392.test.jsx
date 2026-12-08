import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act, within } from '@testing-library/react';

/*
  Tanda 8 (#1392): la lista de tutores y la ventana de sus datos, iguales en
  los dos CRM. De ISEIE, las etiquetas «falta…» y el banco; del 360, el aviso
  de la ficha que lleva a ponerle el IBAN, la cabecera «Editar tutor» y el pie
  con Cancelar.
*/

vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { role: 'superadmin' } }) }));
const CAMPUS = vi.hoisted(() => [{ id: 1, nombre: 'Campus' }]);
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({ activeProject: { id: 1 }, projects: CAMPUS, activeIssuer: null, activeIssuerId: null }),
}));
vi.mock('@/shared/hooks/useAmbito', () => ({ useProyectosDelAmbito: () => CAMPUS }));
vi.mock('@/shared/api/client', () => ({ default: { get: vi.fn(() => Promise.resolve({ success: true, data: [] })) } }));
vi.mock('@/modules/tutores/components/Entregables', () => ({ default: () => null }));
vi.mock('@/modules/tutores/components/ConsultasDelTutor', () => ({ default: () => null }));
vi.mock('@/modules/users/api/users.api', () => ({ avisoCambioCorreo: vi.fn() }));
vi.mock('@/modules/tutores/api/tutores.api', () => ({
  tutoresApi: {
    listar: vi.fn().mockResolvedValue({ success: true, data: [
      { id: 1, nombre: 'Carmen Completa', email: 'carmen@prueba.local', iban: 'ES00', banco: 'BBVA', dni_nif: '1H', telefono: '600', active: true, es_de_este_proyecto: true, formaciones: 0 },
      { id: 2, nombre: 'Raul Sin Banco', email: 'raul@prueba.local', iban: null, banco: null, dni_nif: '2J', telefono: '601', active: true, es_de_este_proyecto: true, formaciones: 0 },
      { id: 3, nombre: 'Rita Retirada', email: 'rita@prueba.local', iban: null, banco: null, dni_nif: null, telefono: null, active: false, es_de_este_proyecto: true, formaciones: 0 },
    ] }),
    colaboraciones: vi.fn().mockResolvedValue({ success: true, data: [] }),
    ajustes: vi.fn().mockResolvedValue({ success: true, data: { aplica_desde: '2026-08-01', pct_por_defecto: 10 } }),
    guardarPerfil: vi.fn().mockResolvedValue({ success: true, data: {} }),
  },
}));

import TutoresPage from '@/modules/tutores/pages/TutoresPage';
import { tutoresApi } from '@/modules/tutores/api/tutores.api';

const esperar = () => act(async () => { await new Promise((ok) => setTimeout(ok, 0)); });
const abrir = async (retirados = false) => {
  render(<TutoresPage />);
  await esperar();
  if (retirados) { fireEvent.click(screen.getByLabelText(/retirados/)); await esperar(); }
};
const filaDe = (nombre) => screen.getAllByText(nombre)[0].closest('button');
const elegir = async (nombre) => { fireEvent.click(filaDe(nombre)); await esperar(); };

describe('Tutores · lista y ventana de datos (#1392)', () => {
  beforeEach(() => { vi.clearAllMocks(); });

  it('la lista dice con una etiqueta cada cosa que le falta para cobrar', async () => {
    await abrir();
    const raul = filaDe('Raul Sin Banco');
    expect(within(raul).getByText('falta IBAN')).toBeTruthy();
    expect(within(raul).getByText('falta banco')).toBeTruthy();
    expect(within(raul).queryByText('falta DNI')).toBeNull();
    expect(within(filaDe('Carmen Completa')).queryByText(/^falta /)).toBeNull();
    // La frase de antes del 360 ya no está: la etiqueta dice lo mismo.
    expect(screen.queryByText(/sin IBAN · no se le puede pagar/)).toBeNull();
  });

  it('las etiquetas son de los colores del tema, y la del IBAN en rojo', async () => {
    await abrir();
    const raul = filaDe('Raul Sin Banco');
    expect(within(raul).getByText('falta IBAN').className).toMatch(/bg-destructive-soft text-destructive-soft-foreground/);
    expect(within(raul).getByText('falta banco').className).toMatch(/bg-warning-soft text-warning-soft-foreground/);
    expect(raul.innerHTML).not.toMatch(/amber-|red-\d/);
  });

  it('a un retirado no se le pide nada: no se le paga', async () => {
    await abrir(true);
    const rita = filaDe('Rita Retirada');
    expect(within(rita).getByText('retirado')).toBeTruthy();
    expect(within(rita).queryByText(/^falta /)).toBeNull();
  });

  it('en la ficha, a quien no tiene IBAN un aviso le lleva a ponerlo', async () => {
    await abrir();
    await elegir('Raul Sin Banco');
    fireEvent.click(screen.getByRole('button', { name: /Sin IBAN · poner el suyo para poder pagarle/ }));
    await esperar();
    expect(screen.getByRole('heading', { name: 'Editar tutor' })).toBeTruthy();
    expect(screen.getByText(/Sin IBAN no se le puede pagar la comisión/)).toBeTruthy();
  });

  it('la ventana: «Editar tutor», los campos en el mismo orden, con banco, y Cancelar junto a Guardar', async () => {
    await abrir();
    await elegir('Carmen Completa');
    fireEvent.click(screen.getByRole('button', { name: /Editar tutor/ }));
    await esperar();
    const form = screen.getByRole('heading', { name: 'Editar tutor' }).closest('form');
    expect(within(form).getByText('Carmen Completa')).toBeTruthy();
    const etiquetas = [...form.querySelectorAll('label[for]')].map((l) => l.textContent.replace(/\s*\*.*$|\s*\(obligatorio\)/g, '').trim());
    expect(etiquetas.slice(0, 6)).toEqual(['Nombre y apellidos', 'Correo', 'DNI / NIF', 'Teléfono', 'IBAN', 'Banco']);
    expect(screen.getByLabelText('Banco').value).toBe('BBVA');
    expect(within(form).getByRole('button', { name: 'Cancelar' })).toBeTruthy();
    expect(within(form).getByRole('button', { name: 'Guardar' }).className).not.toMatch(/w-full/);
    fireEvent.click(within(form).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('heading', { name: 'Editar tutor' })).toBeNull();
  });

  // QA ronda 1 (#1443): a 375 px y en un portátil de 640 px de alto la ventana
  // medía más que la pantalla y no se desplazaba: el título quedaba por arriba
  // y «Guardar» por abajo.
  it('la ventana no mide más que la pantalla: se desplaza por dentro, con el título y «Guardar» fijos', async () => {
    await abrir();
    await elegir('Carmen Completa');
    fireEvent.click(screen.getByRole('button', { name: /Editar tutor/ }));
    await esperar();
    const ventana = screen.getByRole('dialog', { name: 'Editar tutor' });
    expect(ventana.getAttribute('aria-modal')).toBe('true');
    expect(ventana.className).toMatch(/max-h-\[90vh\]/);
    expect(ventana.className).toMatch(/flex-col/);
    const cuerpo = screen.getByLabelText('Banco').closest('.overflow-y-auto');
    expect(cuerpo).not.toBeNull();
    expect(cuerpo.contains(within(ventana).getByRole('button', { name: 'Guardar' }))).toBe(false);
    expect(cuerpo.contains(within(ventana).getByRole('heading', { name: 'Editar tutor' }))).toBe(false);
  });

  it('al abrirla, el cursor va al nombre', async () => {
    await abrir();
    await elegir('Carmen Completa');
    fireEvent.click(screen.getByRole('button', { name: /Editar tutor/ }));
    await esperar();
    await act(async () => { await new Promise((ok) => setTimeout(ok, 60)); });
    expect(document.activeElement).toBe(screen.getByLabelText(/^Nombre y apellidos/));
  });

  it('el aviso de «Sin IBAN» se puede tocar con el dedo', async () => {
    await abrir();
    await elegir('Raul Sin Banco');
    expect(screen.getByRole('button', { name: /Sin IBAN · poner el suyo/ }).className).toMatch(/min-h-8/);
  });

  it('el banco se guarda con lo demás', async () => {
    await abrir();
    await elegir('Raul Sin Banco');
    fireEvent.click(screen.getByRole('button', { name: /Editar tutor/ }));
    await esperar();
    fireEvent.change(screen.getByLabelText('Banco'), { target: { value: 'Santander' } });
    fireEvent.submit(screen.getByLabelText('Banco').closest('form'));
    await esperar();
    expect(tutoresApi.guardarPerfil).toHaveBeenCalledWith(2, expect.objectContaining({ banco: 'Santander' }));
  });

  // QA ronda 2 (#1443): tras guardar, la ficha seguía con lo de antes —el
  // nombre viejo arriba y los datos viejos al reabrir la ventana— y un nombre
  // que se devolvía al anterior no se mandaba, porque se comparaba con el viejo.
  it('tras guardar, la ficha y la ventana enseñan lo guardado', async () => {
    await abrir();
    await elegir('Carmen Completa');
    const { data } = await tutoresApi.listar();
    tutoresApi.listar.mockResolvedValue({ success: true, data: data.map((t) => (t.id === 1 ? { ...t, nombre: 'Carmen Nueva', banco: 'ING' } : t)) });
    fireEvent.click(screen.getByRole('button', { name: /Editar tutor/ }));
    await esperar();
    fireEvent.change(screen.getByLabelText(/^Nombre y apellidos/), { target: { value: 'Carmen Nueva' } });
    fireEvent.submit(screen.getByRole('dialog', { name: 'Editar tutor' }));
    await esperar(); await esperar();
    const ficha = document.querySelector('[data-recorrido="tutor-ficha"]');
    expect(within(ficha).getByText('Carmen Nueva')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Editar tutor/ }));
    await esperar();
    expect(screen.getByLabelText(/^Nombre y apellidos/).value).toBe('Carmen Nueva');
    expect(screen.getByLabelText('Banco').value).toBe('ING');
    // y devolverlo al de antes SÍ se manda
    tutoresApi.guardarPerfil.mockClear();
    fireEvent.change(screen.getByLabelText(/^Nombre y apellidos/), { target: { value: 'Carmen Completa' } });
    fireEvent.submit(screen.getByRole('dialog', { name: 'Editar tutor' }));
    await esperar();
    expect(tutoresApi.guardarPerfil).toHaveBeenCalledWith(1, expect.objectContaining({ nombre: 'Carmen Completa' }));
    tutoresApi.listar.mockResolvedValue({ success: true, data });
  });

  // QA ronda 3 (#1443), con el teclado: el tabulador se salía de la ventana
  // hacia el menú de detrás, y al cerrarla el foco no volvía a su botón.
  it('al cerrar la ventana, el foco vuelve al botón que la abrió', async () => {
    await abrir();
    await elegir('Carmen Completa');
    const boton = screen.getByRole('button', { name: /Editar tutor/ });
    boton.focus();
    fireEvent.click(boton);
    await esperar();
    await act(async () => { await new Promise((ok) => setTimeout(ok, 60)); });
    expect(document.activeElement).toBe(screen.getByLabelText(/^Nombre y apellidos/));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Editar tutor' })).getByRole('button', { name: 'Cancelar' }));
    await esperar();
    await act(async () => { await new Promise((ok) => setTimeout(ok, 60)); });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Editar tutor/ }));
  });

  it('la fila del tutor elegido se anuncia como la actual', async () => {
    await abrir();
    expect(filaDe('Carmen Completa').getAttribute('aria-current')).toBeNull();
    await elegir('Carmen Completa');
    expect(filaDe('Carmen Completa').getAttribute('aria-current')).toBe('true');
    expect(filaDe('Raul Sin Banco').getAttribute('aria-current')).toBeNull();
  });

  // QA ronda 5 (#1443), contraste: el campus de cada fila iba al 80 % del gris
  // (3,4:1) y, en la fila elegida, el correo y los cursos se quedaban en 4,4:1
  // sobre el fondo de color. El mínimo para texto pequeño es 4,5:1.
  it('en la fila, el campus no va atenuado; y en la elegida los grises suben de tono', async () => {
    const { data } = await tutoresApi.listar();
    tutoresApi.listar.mockResolvedValue({ success: true, data: data.map((t) => ({ ...t, marcas: 'Campus Norte' })) });
    await abrir();
    const fila = filaDe('Carmen Completa');
    expect(within(fila).getByText('Campus Norte').className).not.toMatch(/muted-foreground\/80/);
    expect(within(fila).getByText('carmen@prueba.local').className).toMatch(/text-muted-foreground/);
    await elegir('Carmen Completa');
    const elegida = filaDe('Carmen Completa');
    for (const t of ['carmen@prueba.local', 'Campus Norte', /cursos$/]) {
      expect(within(elegida).getByText(t).className).toMatch(/text-foreground\/80/);
      expect(within(elegida).getByText(t).className).not.toMatch(/text-muted-foreground/);
    }
    tutoresApi.listar.mockResolvedValue({ success: true, data });
  });

  describe('en el móvil, donde la ficha va debajo de la lista', () => {
    const ancho = (ancha) => { window.matchMedia = () => ({ matches: ancha, media: '', onchange: null, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn() }); };
    const original = window.matchMedia;
    afterEach(() => { window.matchMedia = original; delete Element.prototype.scrollIntoView; });

    it('al tocar un tutor, la pantalla baja hasta su ficha', async () => {
      ancho(false); Element.prototype.scrollIntoView = vi.fn();
      await abrir();
      await elegir('Carmen Completa');
      await act(async () => { await new Promise((ok) => setTimeout(ok, 60)); });
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
      expect(Element.prototype.scrollIntoView.mock.contexts[0].getAttribute('data-recorrido')).toBe('tutor-ficha');
    });

    // QA ronda 8 (#1443): se desplazaba con animación aunque el sistema
    // tenga puesto «reducir movimiento».
    it('con «reducir movimiento», baja sin animación', async () => {
      window.matchMedia = (q) => ({ matches: /prefers-reduced-motion/.test(q), media: q, onchange: null, addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(), dispatchEvent: vi.fn() });
      Element.prototype.scrollIntoView = vi.fn();
      await abrir();
      await elegir('Carmen Completa');
      await act(async () => { await new Promise((ok) => setTimeout(ok, 60)); });
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'auto' }));
    });

    it('sin esa preferencia, baja con suavidad', async () => {
      ancho(false); Element.prototype.scrollIntoView = vi.fn();
      await abrir();
      await elegir('Carmen Completa');
      await act(async () => { await new Promise((ok) => setTimeout(ok, 60)); });
      expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }));
    });

    it('en una pantalla ancha, con la ficha al lado, no se mueve nada', async () => {
      ancho(true); Element.prototype.scrollIntoView = vi.fn();
      await abrir();
      await elegir('Carmen Completa');
      await act(async () => { await new Promise((ok) => setTimeout(ok, 60)); });
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled();
    });
  });
});
