// QA de la #1413, ronda 7 (guardar de punta a punta) en el diálogo de Reglas:
// - el botón de borrar una regla solo aparecía al pasar el ratón: en el móvil y
//   con el teclado era invisible; medía 26 px y no tenía nombre;
// - cambiar el porcentaje de una regla guardaba al salir del campo sin decir nada;
// - el campo no tenía nombre, y «Base de cálculo» pedía cuatro columnas en una
//   rejilla que en el móvil tiene una;
// - «generica», «vacio», «especifico», «automaticamente»: sin tildes.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const src = fs.readFileSync(path.join(__dirname, '..', 'modules/commissions/components/RulesDialog.tsx'), 'utf8');

describe('diálogo de Reglas de comisión (#1413)', () => {
  it('el botón de borrar se ve sin ratón, tiene nombre y alto para el dedo', () => {
    const boton = /<button[^>]*onClick=\{\(\) => handleDelete\(r\.id\)\}[^>]*>/.exec(src)?.[0] || '';
    expect(boton).toMatch(/type="button"/);
    expect(boton).toMatch(/aria-label=/);
    expect(boton).toMatch(/h-8 w-8/);
    // Escondido solo donde hay ratón, y nunca para el teclado.
    expect(boton).not.toMatch(/(^|\s|")opacity-0/);
    expect(boton).toMatch(/sm:opacity-0/);
    expect(boton).toMatch(/focus-visible:opacity-100/);
  });
  it('el porcentaje de cada regla tiene nombre y avisa al guardarse', () => {
    expect(src).toMatch(/aria-label=\{`Porcentaje de \$\{r\.user_nombre\}/);
    // Una regla sin producto es «para todas las ventas»: que el nombre no diga «en undefined».
    expect(src).toMatch(/en \$\{r\.product_nombre \|\| 'todas las ventas'\}/);
    expect(src).toMatch(/Porcentaje guardado/);
    // Borrar tampoco decía nada: la fila desaparecía y ya.
    expect(src).toMatch(/Regla eliminada/);
  });
  it('«Base de cálculo» no pide cuatro columnas en el móvil', () => {
    expect(src).not.toMatch(/className="col-span-4"/);
  });
  it('los textos llevan sus tildes', () => {
    expect(src).not.toMatch(/generica|vacio|especifico|automaticamente|override/);
  });
});
