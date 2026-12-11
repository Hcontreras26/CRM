// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act, cleanup, fireEvent } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/*
  QA (#1443) de la tanda 7 (#1391), ronda 8 · las ventanas de la lista de
  Facturas no se manejaban con teclado: el foco se quedaba en la página de
  detrás, Tab se salía de la ventana y Escape no la cerraba. Cuatro de ellas ni
  se anunciaban como diálogo. Ahora todas usan la pieza común (useModalAccesible).
*/

vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/shared/api/client', () => ({ default: { get: vi.fn().mockResolvedValue({ success: true, data: [] }), post: vi.fn(), patch: vi.fn() } }));
vi.mock('@/modules/invoices/api/invoices.api', () => ({
  invoicesApi: new Proxy({}, { get: () => vi.fn().mockResolvedValue({ success: true, data: [] }) }),
}));

const { default: AnularFacturaDialog } = await import('@/modules/invoices/components/AnularFacturaDialog');
const { default: EditarFechasDialog } = await import('@/modules/invoices/components/EditarFechasDialog');
const { default: AsociarVentaDialog } = await import('@/modules/invoices/components/AsociarVentaDialog');
const { default: SendInvoiceDialog } = await import('@/modules/invoices/components/SendInvoiceDialog');

const FACTURA = {
  id: 2, tipo: 'normal', estado: 'emitida', codigo: '2026/0002', numero: 2, serie: 'A', ano: 2026,
  cliente_nombre: 'Jorge Pérez', cliente_email: 'jorge@ejemplo.test', total: 300, fecha_emision: '2026-10-05',
  project_id: 1, conversion_id: null, lead_id: null, moneda: 'EUR', items: [],
};
const DIALOGOS = [
  'EmitirBorradorDialog', 'AsociarVentaDialog', 'CobrarProformaDialog', 'AnularFacturaDialog',
  'DevolverAColaDialog', 'EliminarPorErrorDialog', 'EditarFechasDialog', 'SendInvoiceDialog',
];
const esperar = () => act(async () => { await new Promise((r) => setTimeout(r, 50)); });

describe('#1391 · las ventanas de Facturas se manejan con teclado', () => {
  afterEach(cleanup);

  it.each(DIALOGOS)('%s se anuncia como diálogo modal con nombre y usa la pieza común', (nombre) => {
    const s = readFileSync(resolve(__dirname, `../modules/invoices/components/${nombre}.tsx`), 'utf8');
    // El ref puede llamarse dlgRef o ventana, y el título ir con un id fijo o
    // con useId (EmitirBorradorDialog, desde staging): lo que cuenta es que la
    // ventana use la pieza común y se llame como su título.
    const ref = s.match(/useModalAccesible\((\w+), \{ onClose/)?.[1];
    expect(ref).toBeTruthy();
    const div = s.match(new RegExp(`ref=\\{${ref}\\} tabIndex=\\{-1\\} role="dialog" aria-modal="true" aria-labelledby=(?:"([a-z-]+)"|\\{(\\w+)\\})`));
    expect(div).toBeTruthy();
    expect(s).toContain(div[1] ? `<h3 id="${div[1]}"` : `<h3 id={${div[2]}}`);
  });

  it.each([
    ['Anular la factura', AnularFacturaDialog, { onAnulada: vi.fn() }],
    ['Cambiar fecha', EditarFechasDialog, { onSaved: vi.fn() }],
    ['Asociar a una venta', AsociarVentaDialog, { onSaved: vi.fn() }],
    ['Enviar factura', SendInvoiceDialog, { onSent: vi.fn() }],
  ])('«%s»: tiene nombre, el foco entra y Escape la cierra', async (titulo, Dialogo, extra) => {
    const onClose = vi.fn();
    render(<><button type="button">detrás</button><Dialogo invoice={FACTURA} onClose={onClose} {...extra} /></>);
    await esperar();
    const d = screen.getByRole('dialog', { name: new RegExp(titulo) });
    expect(d.getAttribute('aria-modal')).toBe('true');
    expect(d.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('las tres ventanas que pinta la propia lista (descargar, eliminar, proyecto de la sociedad), igual', () => {
    const s = readFileSync(resolve(__dirname, '../modules/invoices/pages/InvoicesPage.tsx'), 'utf8');
    for (const [ref, id] of [['descargarRef', 'descargar-factura-titulo'], ['eliminarRef', 'eliminar-factura-titulo'], ['sociedadRef', 'sociedad-proyecto-titulo']]) {
      expect(s).toContain(`useModalAccesible(${ref}, { open:`);
      expect(s).toContain(`ref={${ref}} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="${id}"`);
      expect(s).toContain(`<h3 id="${id}"`);
    }
  });
});
