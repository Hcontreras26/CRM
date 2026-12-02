import { describe, it, expect, beforeAll, afterAll } from 'vitest';

/**
 * #1248 · Reportes › Canales: abrir «IA» y «Otros» para ver qué hay dentro,
 * contra la base.
 *
 *   · IA, por la web de la que llegó (host del referrer o, si no hay, de la
 *     utm_source): chatgpt.com, perplexity.ai… Sin ninguna, '' (sin web).
 *   · Otros, por el canal guardado: tiktok_ads, whatsapp…
 *   · Las filas de dentro tienen las mismas cifras y suman lo mismo que su
 *     categoría. Las categorías no cambian, y las demás no se abren.
 *   · Mismos filtros: campus, periodo y gestora.
 *
 *   npx vitest run tests/canalesDesglose1248.test.js
 */

const { default: pool } = await import('../src/shared/config/db.js');
const { origenDeLosProspectos } = await import('../src/modules/reports/report.model.js');

const MARCA = `CDS${Date.now().toString(36)}`;
const q = (sql, p) => pool.query(sql, p).then((r) => r.rows);
const ids = { leads: [], conversions: [] };
let P; let GESTORA;
const RANGO = { from: '2026-10-01', to: '2026-10-31' };

async function lead(nombre, origen, { responsable = null } = {}) {
  const [l] = await q(
    `INSERT INTO leads (project_id, nombre, created_at, fecha_solicitud, responsable_id)
     VALUES ($1, $2, '2026-10-10', '2026-10-10', $3) RETURNING id`,
    [P, `${MARCA} ${nombre}`, responsable]
  );
  ids.leads.push(l.id);
  await q(
    `INSERT INTO lead_utms (lead_id, canal_detectado, utm_source, referrer, landing_url) VALUES ($1, $2, $3, $4, $5)`,
    [l.id, origen.canal, origen.utm_source ?? null, origen.referrer ?? null, origen.landing_url ?? 'https://x.example/curso/']
  );
  return l.id;
}

async function venta(leadId, total, cobrado) {
  const [c] = await q(
    `INSERT INTO conversions (lead_id, project_id, producto_contratado, importe_total, importe_pagado, fecha_conversion)
     VALUES ($1, $2, 'x', $3, $3, '2026-10-12') RETURNING id`,
    [leadId, P, total]
  );
  ids.conversions.push(c.id);
  if (cobrado > 0) await q(`INSERT INTO conversion_payments (conversion_id, importe, fecha) VALUES ($1, $2, '2026-10-12')`, [c.id, cobrado]);
}

const categoria = (filas, c) => filas.find((f) => f.canal === c);
const dentro = (fila, clave) => fila.desglose.find((d) => d.clave === clave);
const suma = (filas, k) => filas.reduce((s, f) => s + Number(f[k]), 0);

beforeAll(async () => {
  P = (await q(`INSERT INTO projects (nombre, slug, webhook_api_key) VALUES ($1, $2, $3) RETURNING id`,
    [`${MARCA} campus`, `${MARCA.toLowerCase()}-p`, `${MARCA}-key`]))[0].id;
  GESTORA = (await q(`INSERT INTO users (nombre, email, password_hash, role) VALUES ($1, $2, 'x', 'gestor') RETURNING id`,
    [`${MARCA} Gestora`, `gestora@${MARCA.toLowerCase()}.test`]))[0].id;

  // IA: dos de ChatGPT (una con venta), una de Perplexity, una sin referrer pero con utm_source, una sin nada.
  const gpt1 = await lead('gpt1', { canal: 'chatgpt_ia', referrer: 'https://chatgpt.com/' }, { responsable: GESTORA });
  await venta(gpt1, 500, 300);
  await lead('gpt2', { canal: 'chatgpt_ia', referrer: 'https://www.chatgpt.com/c/abc?x=1' });
  await lead('pplx', { canal: 'chatgpt_ia', referrer: 'https://www.perplexity.ai/search?q=master' });
  await lead('gemini', { canal: 'chatgpt_ia', utm_source: 'gemini.google.com' });
  await lead('ia-sin-web', { canal: 'chatgpt_ia', landing_url: 'https://x.example/?utm_medium=ai' });
  // Otros: TikTok (con venta) y WhatsApp.
  const tt = await lead('tt', { canal: 'tiktok_ads' }, { responsable: GESTORA });
  await venta(tt, 200, 200);
  await lead('wa', { canal: 'whatsapp' });
  // Una de otra categoría, que no se abre.
  await lead('meta', { canal: 'meta_ads', utm_source: 'fb' });
}, 60000);

afterAll(async () => {
  await q('DELETE FROM conversion_payments WHERE conversion_id = ANY($1::int[])', [ids.conversions]);
  await q('DELETE FROM conversions WHERE id = ANY($1::int[])', [ids.conversions]);
  await q('DELETE FROM lead_utms WHERE lead_id = ANY($1::int[])', [ids.leads]);
  await q('DELETE FROM leads WHERE id = ANY($1::int[])', [ids.leads]);
  await q('DELETE FROM users WHERE id = $1', [GESTORA]);
  await q('DELETE FROM projects WHERE id = $1', [P]);
  await pool.end();
}, 60000);

describe('IA, por la web de la que llegó (#1248)', () => {
  it('chatgpt.com (con www o sin él), perplexity.ai, la utm_source si no hay referrer, y «sin web»', async () => {
    const ia = categoria(await origenDeLosProspectos({ projectId: P, ...RANGO }), 'ia');
    expect(ia).toMatchObject({ leads: 5, ventas: 1, vendido: 500, cobrado: 300, desglose_por: 'web' });
    expect(dentro(ia, 'chatgpt.com')).toMatchObject({ leads: 2, ventas: 1, vendido: 500, cobrado: 300, leads_convertidos: 1, tasa_conversion: 50 });
    expect(dentro(ia, 'perplexity.ai')).toMatchObject({ leads: 1, ventas: 0, vendido: 0 });
    expect(dentro(ia, 'gemini.google.com')).toMatchObject({ leads: 1 });
    expect(dentro(ia, '')).toMatchObject({ leads: 1 });
    // Primero la que más vende.
    expect(ia.desglose[0].clave).toBe('chatgpt.com');
  });
});

describe('Otros, por el canal guardado', () => {
  it('TikTok y WhatsApp, cada uno con lo suyo', async () => {
    const otros = categoria(await origenDeLosProspectos({ projectId: P, ...RANGO }), 'otros');
    expect(otros).toMatchObject({ leads: 2, ventas: 1, vendido: 200, desglose_por: 'canal' });
    expect(dentro(otros, 'tiktok_ads')).toMatchObject({ leads: 1, ventas: 1, vendido: 200, cobrado: 200 });
    expect(dentro(otros, 'whatsapp')).toMatchObject({ leads: 1, ventas: 0 });
  });
});

describe('lo de dentro suma lo de fuera, y lo demás no cambia', () => {
  it('cada desglose suma su categoría en todas las cifras', async () => {
    const filas = await origenDeLosProspectos({ projectId: P, ...RANGO });
    for (const c of ['ia', 'otros']) {
      const f = categoria(filas, c);
      for (const k of ['leads', 'leads_convertidos', 'ventas', 'clientes', 'vendido', 'cobrado']) {
        expect(suma(f.desglose, k), `${c}.${k}`).toBeCloseTo(Number(f[k]), 2);
      }
      expect(suma(f.desglose, 'pct_prospectos')).toBeCloseTo(f.pct_prospectos, 0);
    }
  });

  it('las demás categorías no se abren, y el total de prospectos no cambia', async () => {
    const filas = await origenDeLosProspectos({ projectId: P, ...RANGO });
    expect(categoria(filas, 'pago_meta')).not.toHaveProperty('desglose');
    expect(suma(filas, 'leads')).toBe(8);
    expect(suma(filas, 'pct_prospectos')).toBeCloseTo(100, 0);
  });

  it('con una gestora, el desglose también es solo lo suyo', async () => {
    const filas = await origenDeLosProspectos({ projectId: P, ...RANGO, asesoraId: GESTORA });
    const ia = categoria(filas, 'ia');
    expect(ia.desglose.map((d) => d.clave)).toEqual(['chatgpt.com']);
    expect(dentro(ia, 'chatgpt.com')).toMatchObject({ leads: 1, ventas: 1, vendido: 500 });
    expect(categoria(filas, 'otros').desglose.map((d) => d.clave)).toEqual(['tiktok_ads']);
  });

  it('fuera del periodo, nada', async () => {
    expect(await origenDeLosProspectos({ projectId: P, from: '2020-01-01', to: '2020-01-31' })).toEqual([]);
  });
});
