import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import pool from '../src/shared/config/db.js';
import * as conversionModel from '../src/modules/conversions/conversion.model.js';
import * as invoicesModel from '../src/modules/invoices/invoices.model.js';
import { encrypt } from '../src/shared/utils/crypto.js';

/**
 * CRM#1264 (sigue de #1234 / PR #1240) · «Quitar las de prueba» de un proyecto
 * de IA con la MISMA regla que «Eliminar venta».
 *
 * `quitarLasDePrueba` borraba las ventas de prueba importadas de Supabase con
 * sus propios DELETE: solo miraba si había factura por `conversion_id` (no la
 * de un cobro), no miraba las comisiones pagadas (se iban en cascada) y los
 * tres DELETE iban sueltos (un fallo a mitad dejaba la venta sin sus cobros).
 * Ahora cada venta pasa por `deleteConversion` (la regla de #1240, en su
 * transacción con la venta y sus cobros bloqueados), y las que no se pueden
 * quitar se devuelven con su motivo.
 *
 * Contra la base de verdad (la desechable de las pruebas); solo se simula la
 * base de la app de IA (la Management API de Supabase), con `fetch`.
 *
 *   npx vitest run tests/quitarVentasDePrueba1264.test.js
 */

// La credencial de Supabase del proyecto: cifrada de verdad con la clave de
// pega de las pruebas, para que `decrypt` funcione sin simularlo.
const TOKEN = encrypt('sbp_de_mentira_1264');
vi.mock('../src/modules/integrations/integrations.model.js', async (original) => ({
  ...(await original()),
  get: vi.fn(async () => ({
    encrypted_value: TOKEN.encrypted, iv: TOKEN.iv, auth_tag: TOKEN.authTag,
    config_public: { project_ref: 'ref1264' },
  })),
}));

const { quitarLasDePrueba } = await import('../src/modules/ia-monitor/supabase.service.js');

const MARCA = `Q1264${Date.now().toString(36)}`;
const SERIE = `Q${Date.now().toString(36).slice(-6)}`;
const ANO = new Date().getFullYear();
const TRIGGER = `t_q1264_${Date.now().toString(36)}`;
const q = (sql, p) => pool.query(sql, p).then((r) => r.rows);
const one = async (sql, p) => (await q(sql, p))[0];
const existeVenta = async (id) => !!(await one('SELECT 1 FROM conversions WHERE id = $1', [id]));
const cobrosDe = async (id) => Number((await one('SELECT COUNT(*)::int AS n FROM conversion_payments WHERE conversion_id = $1', [id])).n);

let P; let GESTORA; let TUTOR; let lead; let EMISOR;
let numero = 0;
let sub = 0;

/** La app de IA dice que estas suscripciones son de prueba (`is_test`). */
function laAppDiceQueSonDePrueba(ids) {
  global.fetch = vi.fn(async (_url, init) => {
    const sql = JSON.parse(init.body).query;
    const datos = /information_schema\.tables/.test(sql)
      ? [{ table_name: 'subscriptions' }]
      : ids.map((id) => ({ id, amount: '9.99', created_at: '2026-11-02 10:00:00+00' }));
    return { ok: true, status: 200, text: async () => JSON.stringify(datos), json: async () => datos };
  });
}

/** Una venta importada de la app, con su marca `[supabase:<id>]`, como la deja `importar`. */
async function ventaDePrueba(importe_total = 9.99) {
  sub += 1;
  const subId = `${MARCA}-${sub}`;
  const v = await conversionModel.create({
    lead_id: lead.id, project_id: P, producto_contratado: `${MARCA} mensual`,
    importe_total, importe_pagado: 0, metodo_pago: 'tarjeta', fecha_conversion: '2026-11-02',
    notas_pago: `Importado de Supabase [supabase:${subId}]`, iva_incluido: true,
  });
  return { ...v, subId };
}
const cobro = async (v, importe) => {
  const r = await conversionModel.addPayment(v.id, { importe, fecha: '2026-11-03', metodo: 'tarjeta' }, { allowDuplicate: true });
  expect(r.error).toBeUndefined();
  return r.payment;
};
// Una factura emitida: de un cobro (`pago`, SIN venta: solo enlazada al cobro) o de la venta.
async function factura(v, pago, importe, { deLaVenta = true } = {}) {
  numero += 1;
  return one(
    `INSERT INTO invoices (project_id, conversion_id, lead_id, payment_id, ano, serie, numero, codigo, tipo, estado,
                           fecha_emision, cliente_nombre, cliente_nif, cliente_direccion, cliente_ciudad, cliente_cp, cliente_pais,
                           items, base_imponible, iva_pct, iva_importe, total)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'normal', 'pagada', CURRENT_DATE, $9, 'X1234567L',
             'Calle 1', 'Madrid', '28001', 'España', $10::jsonb, $11, 0, 0, $11) RETURNING id, codigo`,
    [P, deLaVenta ? v.id : null, lead.id, pago?.id ?? null, ANO, SERIE, numero,
     `${SERIE}-${ANO}/${String(numero).padStart(4, '0')}`, `${MARCA} Cliente`,
     JSON.stringify([{ descripcion: 'Suscripción', cantidad: 1, precio_unitario: importe }]), importe]);
}
const comisionTutor = (pago, estado = 'pagada') => one(
  `INSERT INTO tutor_commissions (payment_id, tutor_id, base_calculo, pct, importe, estado, periodo)
   VALUES ($1, $2, 100, 10, 10, $3, '2026-11') RETURNING id`, [pago.id, TUTOR.id, estado]);
const comisionGestora = (v, estado = 'pagado') => one(
  `INSERT INTO commissions (conversion_id, user_id, importe_base, pct, importe_comision, estado, fecha_pago)
   VALUES ($1, $2, 100, 10, 10, $3::varchar, CASE WHEN $3::varchar = 'pagado' THEN DATE '2026-11-20' END) RETURNING id`,
  [v.id, GESTORA.id, estado]);
const quitar = (ventas, opciones) => {
  laAppDiceQueSonDePrueba(ventas.map((v) => v.subId));
  return quitarLasDePrueba(P, opciones);
};
const noSeQuitaLa = (r, v) => (r.noSeQuitan || []).find((x) => x.id === v.id);

beforeAll(async () => {
  EMISOR = (await one(
    `INSERT INTO invoice_issuers (razon_social, nif, serie, activo) VALUES ($1, 'B12345674', $2, true) RETURNING id`,
    [`${MARCA} S.L.`, `E${SERIE}`])).id;
  P = (await one(
    `INSERT INTO projects (nombre, slug, webhook_api_key, sociedad_emisora_id) VALUES ($1, $2, $3, $4) RETURNING id`,
    [`${MARCA} IA`, MARCA.toLowerCase(), `${MARCA}-k`, EMISOR])).id;
  GESTORA = await one(
    `INSERT INTO users (nombre, email, password_hash, role) VALUES ($1, $2, 'x', 'gestor') RETURNING id`,
    [`${MARCA} gestora`, `gestora@${MARCA.toLowerCase()}.test`]);
  TUTOR = await one(
    `INSERT INTO users (nombre, email, password_hash, role) VALUES ($1, $2, 'x', 'gestor') RETURNING id`,
    [`${MARCA} tutor`, `tutor@${MARCA.toLowerCase()}.test`]);
  lead = await one(`INSERT INTO leads (nombre, project_id, responsable_id) VALUES ($1, $2, $3) RETURNING id`,
    [`${MARCA} cliente`, P, GESTORA.id]);
}, 60000);

afterAll(async () => {
  const ventas = `SELECT id FROM conversions WHERE project_id = ${Number(P)}`;
  for (const sql of [
    `DROP TRIGGER IF EXISTS ${TRIGGER} ON conversions`,
    `DROP FUNCTION IF EXISTS ${TRIGGER}_f()`,
    `DELETE FROM tutor_commissions WHERE tutor_id = ${Number(TUTOR?.id || 0)}`,
    `DELETE FROM commissions WHERE conversion_id IN (${ventas})`,
    `UPDATE invoices SET anulada_abono_id = NULL WHERE project_id = ${Number(P)}`,
    `DELETE FROM invoices WHERE project_id = ${Number(P)} AND rectifica_id IS NOT NULL`,
    `DELETE FROM invoices WHERE project_id = ${Number(P)}`,
    `DELETE FROM invoice_sequences WHERE project_id = ${Number(P)}`,
    `DELETE FROM conversion_installments WHERE conversion_id IN (${ventas})`,
    `DELETE FROM conversion_payments WHERE conversion_id IN (${ventas})`,
    `DELETE FROM conversion_items WHERE conversion_id IN (${ventas})`,
    `DELETE FROM conversions WHERE project_id = ${Number(P)}`,
    `DELETE FROM lead_interactions WHERE lead_id = ${Number(lead?.id || 0)}`,
    `DELETE FROM lead_status_history WHERE lead_id = ${Number(lead?.id || 0)}`,
    `DELETE FROM leads WHERE project_id = ${Number(P)}`,
    `DELETE FROM users WHERE id IN (${Number(GESTORA?.id || 0)}, ${Number(TUTOR?.id || 0)})`,
    `DELETE FROM projects WHERE id = ${Number(P)}`,
    `DELETE FROM invoice_sequences WHERE serie = 'E${SERIE}'`,
    `DELETE FROM invoice_issuers WHERE id = ${Number(EMISOR || 0)}`,
  ]) {
    try { await q(sql); } catch { /* sigue limpiando */ }
  }
  await pool.end();
}, 60000);

describe('#1264 · quitar las ventas de prueba con la regla de «Eliminar venta»', () => {
  it('sin nada detrás: se quita, con sus cobros', async () => {
    const v = await ventaDePrueba();
    await cobro(v, 9.99);
    const r = await quitar([v]);
    expect(r).toMatchObject({ encontradas: 1, borradas: 1, importe: 9.99, noSeQuitan: [] });
    expect(await existeVenta(v.id)).toBe(false);
    expect(await cobrosDe(v.id)).toBe(0);
  });

  it('con la factura de un COBRO (sin enlace a la venta): no se quita, y se dice por qué', async () => {
    const v = await ventaDePrueba();
    const p = await cobro(v, 9.99);
    const f = await factura(v, p, 9.99, { deLaVenta: false });
    const r = await quitar([v]);
    expect(r).toMatchObject({ encontradas: 1, borradas: 0 });
    expect(noSeQuitaLa(r, v)).toMatchObject({ code: 'SALE_HAS_INVOICE' });
    expect(noSeQuitaLa(r, v).motivo).toContain(`anular la factura ${f.codigo}`);
    expect(r.conFactura).toEqual([v.id]);
    // La venta y su cobro siguen, y la factura sigue enlazada a su cobro.
    expect(await existeVenta(v.id)).toBe(true);
    expect(await cobrosDe(v.id)).toBe(1);
    expect(await one('SELECT payment_id FROM invoices WHERE id = $1', [f.id])).toEqual({ payment_id: p.id });
  });

  it('con la factura emitida de la venta: no se quita', async () => {
    const v = await ventaDePrueba();
    const f = await factura(v, null, 9.99);
    const r = await quitar([v]);
    expect(noSeQuitaLa(r, v)).toMatchObject({ code: 'SALE_HAS_INVOICE' });
    expect(noSeQuitaLa(r, v).motivo).toContain(f.codigo);
    expect(await existeVenta(v.id)).toBe(true);
  });

  it('con la factura anulada a cero por su abono: se quita, y la factura y el abono se quedan', async () => {
    const v = await ventaDePrueba();
    const p = await cobro(v, 9.99);
    const f = await factura(v, p, 9.99);
    const { abono } = await invoicesModel.anularEmitida(f.id, { motivo: 'Era de prueba', userId: GESTORA.id });
    const r = await quitar([v]);
    expect(r).toMatchObject({ borradas: 1, noSeQuitan: [], conFactura: [] });
    expect(await existeVenta(v.id)).toBe(false);
    expect(await one('SELECT id FROM invoices WHERE id = $1', [f.id])).toBeTruthy();
    expect(await one('SELECT id FROM invoices WHERE id = $1', [abono.id])).toBeTruthy();
  });

  it('con la comisión de un tutor ya pagada: no se quita, y la comisión sigue', async () => {
    const v = await ventaDePrueba();
    const p = await cobro(v, 9.99);
    const tc = await comisionTutor(p);
    const r = await quitar([v]);
    expect(noSeQuitaLa(r, v)).toMatchObject({ code: 'SALE_HAS_PAID_COMMISSION' });
    expect(noSeQuitaLa(r, v).motivo).toMatch(/tutor/);
    expect(r.conComisionPagada).toEqual([v.id]);
    expect(await existeVenta(v.id)).toBe(true);
    expect(await one('SELECT estado FROM tutor_commissions WHERE id = $1', [tc.id])).toEqual({ estado: 'pagada' });
  });

  it('con la comisión de la gestora ya pagada: no se quita, con el aviso de #1240', async () => {
    const v = await ventaDePrueba();
    const c = await comisionGestora(v);
    const r = await quitar([v]);
    expect(noSeQuitaLa(r, v)).toMatchObject({ code: 'SALE_HAS_PAID_COMMISSION' });
    expect(noSeQuitaLa(r, v).motivo).toContain('La comisión de la gestora de esta venta ya está pagada (10,00 €, el 20/11/2026)');
    expect(await existeVenta(v.id)).toBe(true);
    expect(await one('SELECT estado FROM commissions WHERE id = $1', [c.id])).toEqual({ estado: 'pagado' });
  });

  it('varias a la vez: quita las que puede y cuenta cuáles no y por qué', async () => {
    const limpia = await ventaDePrueba(9.99);
    const otra = await ventaDePrueba(19.99);
    const conFactura = await ventaDePrueba(29.99);
    await factura(conFactura, await cobro(conFactura, 29.99), 29.99, { deLaVenta: false });
    const r = await quitar([limpia, otra, conFactura]);
    expect(r).toMatchObject({ encontradas: 3, borradas: 2, importe: 29.98 });
    expect(r.noSeQuitan.map((x) => x.id)).toEqual([conFactura.id]);
    expect(r.noSeQuitan[0]).toMatchObject({ importe: 29.99, code: 'SALE_HAS_INVOICE' });
    expect(await existeVenta(limpia.id)).toBe(false);
    expect(await existeVenta(otra.id)).toBe(false);
    expect(await existeVenta(conFactura.id)).toBe(true);
  });

  it('con `soloProbar`: dice cuáles se quitarían y cuáles no y por qué, sin tocar nada', async () => {
    const limpia = await ventaDePrueba(9.99);
    const conComision = await ventaDePrueba(19.99);
    await comisionGestora(conComision);
    const r = await quitar([limpia, conComision], { soloProbar: true });
    expect(r).toMatchObject({ encontradas: 2, borradas: 0, importe: 9.99, soloProbar: true });
    expect(r.noSeQuitan.map((x) => [x.id, x.code])).toEqual([[conComision.id, 'SALE_HAS_PAID_COMMISSION']]);
    expect(await existeVenta(limpia.id)).toBe(true);
    expect(await existeVenta(conComision.id)).toBe(true);
    // Para no estorbar a las demás pruebas.
    await quitar([limpia]);
  });

  it('un fallo a mitad del borrado no deja la venta a medias (ni sin sus cobros)', async () => {
    const rota = await ventaDePrueba(9.99);
    const buena = await ventaDePrueba(19.99);
    await cobro(rota, 9.99);
    // El DELETE de esta venta falla (como fallaría por una clave ajena nueva, un
    // corte o un tiempo límite), DESPUÉS de que se hayan podido borrar sus cobros.
    await q(`CREATE FUNCTION ${TRIGGER}_f() RETURNS trigger LANGUAGE plpgsql AS $$
             BEGIN IF OLD.id = ${Number(rota.id)} THEN RAISE EXCEPTION 'fallo simulado 1264'; END IF; RETURN OLD; END $$`);
    await q(`CREATE TRIGGER ${TRIGGER} BEFORE DELETE ON conversions FOR EACH ROW EXECUTE FUNCTION ${TRIGGER}_f()`);
    try {
      const r = await quitar([rota, buena]);
      expect(r).toMatchObject({ encontradas: 2, borradas: 1, importe: 19.99 });
      expect(noSeQuitaLa(r, rota)).toMatchObject({ code: 'ERROR' });
      expect(noSeQuitaLa(r, rota).motivo).not.toContain('fallo simulado');
    } finally {
      await q(`DROP TRIGGER IF EXISTS ${TRIGGER} ON conversions`);
      await q(`DROP FUNCTION IF EXISTS ${TRIGGER}_f()`);
    }
    expect(await existeVenta(rota.id)).toBe(true);
    expect(await cobrosDe(rota.id)).toBe(1);
    expect(await existeVenta(buena.id)).toBe(false);
  });
});
