import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

/*
  Tanda 7 de unificar pantallas (#1391) · Facturación automática: el reparto de
  las «Facturas solas» iba en la pastilla de la tarjeta («0 PDF enviados · 0 los
  envía la gestora»), que a un sexto del ancho se partía en cuatro líneas.
*/

const ctx = vi.hoisted(() => ({ resumen: null }));
vi.mock('@/contexts/ProjectContext', () => ({
  useProjectContext: () => ({ activeProject: { id: 1, nombre: 'Campus A' }, activeIssuer: null }),
}));
vi.mock('@/shared/hooks/usePermission', () => ({ default: () => ({ can: () => true }) }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/shared/components/ui/VerRecorrido', () => ({ default: () => null }));
// El panel «Ajustes» (#1202) pide /facturacion-ajustes con forma propia; el
// resto de endpoints de esta prueba siguen con el genérico data: [].
vi.mock('@/shared/api/client', () => ({
  default: {
    get: vi.fn((url) => {
      if (String(url) === '/facturacion-ajustes') {
        return Promise.resolve({
          success: true,
          data: {
            global: {
              dias: { valor: 7, origen: 'serie' },
              enviarPdf: { valor: true, origen: 'serie' },
              auditoriaEstado: { valor: 'apagada', origen: 'serie' },
              auditoriaCorreos: { valor: [], origen: 'serie' },
              auditoriaDesde: { valor: null, origen: 'serie' },
              actualizado: null,
            },
            campus: [],
          },
        });
      }
      return Promise.resolve({ success: true, data: [] });
    }),
  },
}));
vi.mock('@/modules/factura-automatica/components/PorEnviar', () => ({ default: () => null }));
vi.mock('@/modules/factura-automatica/api/facturaAutomatica.api', () => ({
  facturaAutomaticaApi: {
    panel: vi.fn(() => Promise.resolve({ success: true, data: {
      activa: true, dias: 7, enviar_pdf: true, revision: false, por_enviar: [], atencion: [], formularios: [], facturas: [], incidencias: [],
      resumen: ctx.resumen,
    } })),
  },
}));

import FacturacionAutomaticaPage from '@/modules/factura-automatica/pages/FacturacionAutomaticaPage';
import { facturaAutomaticaApi } from '@/modules/factura-automatica/api/facturaAutomatica.api';

const RESUMEN = { enviados: 9, contestados: 5, vencidos: 1, esperando: 3, atencion: 0, facturas: 4, pdf_enviados: 3, las_envia_la_gestora: 1 };
const abrir = async (resumen) => {
  ctx.resumen = resumen;
  const r = render(<MemoryRouter><FacturacionAutomaticaPage /></MemoryRouter>);
  await act(async () => { await new Promise((ok) => setTimeout(ok, 0)); });
  return r;
};

describe('Facturación automática (#1391)', () => {
  afterEach(cleanup);

  it('el reparto de las facturas solas va en una línea bajo las tarjetas, no en la pastilla', async () => {
    await abrir(RESUMEN);
    // Rediseño (#1441): la cifra va en la franja, sin caja; lo que se defiende es que el reparto
    // no vaya pegado a la cifra. Su bloque es el padre de la etiqueta.
    const tarjeta = screen.getByText('Facturas solas').parentElement;
    expect(tarjeta.textContent).not.toMatch(/PDF/);
    expect(screen.getByTestId('fa-reparto').textContent)
      .toBe('4 facturas emitidas solas: 3 con el PDF enviado al alumno · 1 la envía la gestora.');
  });

  it('con una sola, en singular', async () => {
    await abrir({ ...RESUMEN, facturas: 1, pdf_enviados: 1, las_envia_la_gestora: 0 });
    expect(screen.getByTestId('fa-reparto').textContent)
      .toBe('1 factura emitida sola: 1 con el PDF enviado al alumno · 0 las envía la gestora.');
  });

  it('sin facturas solas no hay nada que repartir: la línea no sale', async () => {
    await abrir({ ...RESUMEN, facturas: 0, pdf_enviados: 0, las_envia_la_gestora: 0 });
    expect(screen.queryByTestId('fa-reparto')).toBeNull();
    expect(screen.getByText('Facturas solas')).toBeTruthy();
  });

  // QA (#1443), ronda 1 · el enlace de vuelta medía 20 px de alto.
  it('el enlace de vuelta a Facturas tiene alto para el dedo', async () => {
    await abrir(RESUMEN);
    expect(screen.getByRole('link', { name: /^Facturas$/ }).className).toMatch(/min-h-8/);
  });

  // QA (#1443), ronda 4 · si el panel no cargaba, la cabecera se quedaba en
  // «Cargando…» para siempre y las listas decían «Nada: todo sale solo».
  it('si el panel no carga, lo dice y no dice que no hay nada pendiente', async () => {
    facturaAutomaticaApi.panel.mockRejectedValueOnce(new Error('Fallo de prueba'));
    await abrir(RESUMEN);
    expect(screen.getByText('No se ha podido cargar la facturación automática.')).toBeTruthy();
    expect(screen.queryByText('Cargando…')).toBeNull();
    expect(screen.queryByText(/Nada: todo sale solo/)).toBeNull();
    await act(async () => { screen.getByRole('button', { name: 'Reintentar' }).click(); });
    await act(async () => { await new Promise((ok) => setTimeout(ok, 0)); });
    expect(screen.queryByText('No se ha podido cargar la facturación automática.')).toBeNull();
    expect(screen.getByText(/Nada: todo sale solo/)).toBeTruthy();
  });

  // QA (#1443), ronda 5 · si está encendida o apagada iba en el subtítulo de la
  // barra de arriba, que a 1280 px se corta: «Apagada en este servidor: las
  // facturas se emiten d…». En la barra, lo corto; la frase entera, en la página.
  it('el estado va entero en la página y, en la barra, en dos palabras', async () => {
    await abrir(RESUMEN);
    expect(screen.getByTestId('fa-estado').textContent)
      .toBe('Encendida · el alumno tiene 7 días para dar sus datos · PDF al alumno: sí');
    expect(screen.getByTestId('fa-estado').className).not.toMatch(/truncate/);
    expect(screen.getByText('Encendida', { exact: true })).toBeTruthy();
  });
});
