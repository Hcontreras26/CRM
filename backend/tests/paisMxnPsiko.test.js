import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { deducirPais } from '../src/modules/leads/pais.js';

/**
 * La web de México de Psiko Aprende pasa de mx. a mxn. (encargo de Manuel,
 * 27/11). La migración 357 añade "mxn": "MX" a la tabla de países del campus
 * y deja "mx": "MX" para lo que entre por la redirección o por enlaces viejos.
 */

const SQL = readFileSync(new URL('../migrations/357_mxn_psiko_mexico.sql', import.meta.url), 'utf8');
const PSIKO_ANTES = { mx: 'MX', co: 'CO', cl: 'CL', pe: 'PE' };
const PSIKO_DESPUES = { ...PSIKO_ANTES, mxn: 'MX' };

describe('mxn.psikoaprende.com entra como México', () => {
  it('sin «mxn» en la tabla, un prospecto de mxn. se queda sin país', () => {
    expect(deducirPais('https://mxn.psikoaprende.com/master/', PSIKO_ANTES)).toBeNull();
  });

  it('con la tabla de la 357: mxn. y mx. son México; el resto, igual', () => {
    expect(deducirPais('https://mxn.psikoaprende.com/master/?utm_source=fb', PSIKO_DESPUES)).toBe('MX');
    expect(deducirPais('https://www.mxn.psikoaprende.com/', PSIKO_DESPUES)).toBe('MX');
    expect(deducirPais('https://mx.psikoaprende.com/curso/', PSIKO_DESPUES)).toBe('MX');
    expect(deducirPais('https://co.psikoaprende.com/', PSIKO_DESPUES)).toBe('CO');
    expect(deducirPais('https://psikoaprende.com/', PSIKO_DESPUES)).toBeNull();
  });
});

describe('la migración 357', () => {
  it('añade "mxn": "MX" sin quitar "mx"', () => {
    expect(SQL).toMatch(/paises_por_subdominio\s*\|\|\s*'\{"mxn":\s*"MX"\}'::jsonb/);
    expect(SQL).not.toMatch(/-\s*'mx'/);
  });

  it('solo toca Psiko Aprende, con tabla, y si aún no tiene «mxn»', () => {
    expect(SQL).toMatch(/regexp_replace\(lower\(nombre\), '\[\^a-z\]', '', 'g'\) = 'psikoaprende'/);
    expect(SQL).toMatch(/paises_por_subdominio <> '\{\}'::jsonb/);
    expect(SQL).toMatch(/NOT \(paises_por_subdominio \? 'mxn'\)/);
    expect(SQL).not.toMatch(/fonoaprende/);
  });
});
