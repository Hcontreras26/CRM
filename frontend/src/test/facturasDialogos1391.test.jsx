// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act, cleanup, fireEvent } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/*
  QA (#1443) de la tanda 7 (#1391), ronda 8 · las ventanas de la lista de
  Facturas no se manejaban con teclado: el foco se quedaba en la página de
  detrás, Tab se salía de la ventana y Escape no la cerraba. Cuatro de ellas ni
  se anunciaban como diálogo. Ahora todas usan la pieza común (Dialogo, #1441).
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

  it.each(DIALOGOS)('%s usa el diálogo común, con su título (no uno hecho a mano)', (nombre) => {
    const s = readFileSync(resolve(__dirname, `../modules/invoices/components/${nombre}.tsx`), 'utf8');
    // `Dialogo` pone el role, el aria-modal, el nombre (su título), el foco y Escape (#1441).
    expect(s).toContain("import Dialogo from '@/shared/components/ui/Dialogo'");
    expect(s).toMatch(/<Dialogo open onClose=\{onClose\}[^>]*?\btitulo=/s);
    expect(s).not.toMatch(/role="dialog"|fixed inset-0/);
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
    expect(s).toContain("import Dialogo from '@/shared/components/ui/Dialogo'");
    for (const estado of ['descargarInv', 'deletingInv', 'socPrompt']) {
      expect(s).toMatch(new RegExp(`\\{${estado} && \\(\\s*<Dialogo open onClose=`));
    }
    expect(s).not.toMatch(/role="dialog"|fixed inset-0/);
  });
});
