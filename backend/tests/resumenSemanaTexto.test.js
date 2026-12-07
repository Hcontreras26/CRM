import { describe, it, expect } from 'vitest';
import { textoDelResumen } from '../src/modules/cursos-pendientes/cursos-pendientes.resumen.js';

/**
 * El texto del resumen de los lunes (#336), sin base: lo que lee la super admin
 * en la campana y en Notificaciones.
 */
const campus = (nombre, abiertos, retrasados = 0, alumnas_esperando = 0) => ({ campus: nombre, abiertos, retrasados, alumnas_esperando });

describe('el texto del resumen de la semana', () => {
  it('con uno solo, en singular: «1 abierto, 1 retrasado» y «1 alumna esperando»', () => {
    const t = textoDelResumen({ campus: [campus('Psiko', 1, 1, 1)], carga: [{ tutora: 'Carmen Vidal', abiertos: 1, retrasados: 1 }] });
    expect(t.title).toBe('Cursos pendientes: 1 abierto, 1 retrasado');
    expect(t.message).toBe('Psiko: 1 abierto, 1 retrasado, 1 alumna esperando · Carga: Carmen Vidal (1, 1 retrasado).');
  });

  it('con varios, en plural, y el cero también', () => {
    const t = textoDelResumen({ campus: [campus('Psiko', 3, 2, 4), campus('Fono', 2, 0, 0)], carga: [{ tutora: 'Carmen Vidal', abiertos: 5, retrasados: 2 }] });
    expect(t.title).toBe('Cursos pendientes: 5 abiertos, 2 retrasados');
    expect(t.message).toBe('Psiko: 3 abiertos, 2 retrasados, 4 alumnas esperando · Fono: 2 abiertos, 0 retrasados, 0 alumnas esperando · Carga: Carmen Vidal (5, 2 retrasados).');
  });

  it('los campus a 0 van al final, como «Al día»', () => {
    const t = textoDelResumen({ campus: [campus('Psiko', 1), campus('Fono', 0), campus('ISEIH', 0)], carga: [] });
    expect(t.message).toBe('Psiko: 1 abierto, 0 retrasados, 0 alumnas esperando · Al día: Fono, ISEIH.');
  });

  it('sin nada abierto no hay texto: esa semana no se manda', () => {
    expect(textoDelResumen({ campus: [campus('Psiko', 0)], carga: [] })).toBeNull();
  });
});
