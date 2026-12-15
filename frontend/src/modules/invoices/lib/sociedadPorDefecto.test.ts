import { describe, it, expect } from 'vitest';
import { sociedadPorDefecto } from './sociedadPorDefecto';

const CEDIA = { id: 1, es_default: true };
const ICTESS = { id: 2 };
const LATERAL = { id: 3 };

describe('la empresa que enseña Facturas', () => {
  it('con una empresa elegida en la cabecera, manda ella aunque otra sea la de por defecto', () => {
    // El fallo de producción del 15/12: cabecera en Ictess, tabla en CEDIA.
    expect(sociedadPorDefecto(2, null, [CEDIA, ICTESS, LATERAL])).toBe(2);
    expect(sociedadPorDefecto(2, 1, [CEDIA, ICTESS])).toBe(2);
  });
  it('sin empresa en la cabecera, la del proyecto', () => {
    expect(sociedadPorDefecto(null, 3, [CEDIA, ICTESS, LATERAL])).toBe(3);
  });
  it('sin ninguna de las dos, la de por defecto o la primera', () => {
    expect(sociedadPorDefecto(null, null, [ICTESS, CEDIA])).toBe(1);
    expect(sociedadPorDefecto(undefined, 99, [ICTESS, LATERAL])).toBe(2);
    expect(sociedadPorDefecto(null, null, [])).toBeNull();
  });
});
