import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

/**
 * #1390 · El diálogo de reglas de comisión: se anuncia como diálogo, con su
 * nombre bien escrito, y se cierra con Escape (no lo hacía en ningún CRM).
 */

vi.mock('@/modules/commissions/api/commissions.api', () => ({
  commissionsApi: {
    listRules: vi.fn(async () => ({ success: true, data: [{ id: 1, project_id: 15, user_id: 7, product_id: null, pct: 10, base_calc: 'cobrado', active: true, user_nombre: 'Ana Gestora', project_nombre: 'Campus' }] })),
    createRule: vi.fn(), updateRule: vi.fn(), deleteRule: vi.fn(),
  },
}));
vi.mock('@/shared/api/client', () => ({ default: { get: vi.fn(async () => ({ success: true, data: [] })) } }));
vi.mock('@/shared/hooks/useToast', () => ({ toast: vi.fn() }));
vi.mock('@/shared/components/ui/portal', () => ({ default: ({ children }) => children }));

const { default: RulesDialog } = await import('@/modules/commissions/components/RulesDialog');

afterEach(cleanup);

describe('#1390 · Reglas de comisión', () => {
  it('es un diálogo con su nombre, y Escape lo cierra', async () => {
    const onClose = vi.fn();
    render(<RulesDialog onClose={onClose} />);
    const dialogo = screen.getByRole('dialog', { name: 'Reglas de comisión' });
    expect(dialogo.getAttribute('aria-modal')).toBe('true');
    expect(await screen.findByText('Ana Gestora')).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
