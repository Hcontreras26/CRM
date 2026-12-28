-- 397 · Las ventas que siguen con el nombre del cliente como programa (#160)
--
-- ─────────────────────────────────────────────────────────────────────────────
-- QUÉ PASÓ
--
-- El 24/12, la consulta de la 231 daba 19 filas en producción, no 0: ventas
-- creadas entre el 27/07 y el 16/11 con el cliente en `producto_contratado`.
--
-- El alta que lo escribía (`createSale`) se arregló en `staging` el 29/10, pero
-- a producción llegó con la 2.6.0, el 17/11 por la noche. Hasta ese día,
-- producción siguió guardando al cliente. La última de las 19 es de la víspera:
-- desde la 2.6.0 no ha nacido ninguna.
--
-- Esto repara las que quedaron, con LA MISMA REGLA que la 231.
--
-- ─────────────────────────────────────────────────────────────────────────────
-- A QUÉ VENTAS TOCA
--
-- Solo a las que cumplen las TRES cosas a la vez (el porqué, en la 231):
--
--   1. tienen producto del catálogo (`producto_contratado_id`);
--   2. el texto no coincide con el nombre de ese producto;
--   3. y ese texto es el nombre del cliente de la venta, o el literal «Cliente».
--
-- De ellas cambia `producto_contratado` y `updated_at`. Nada más: ni importes,
-- ni cobros, ni facturas.
--
-- No depende de que la 231 se haya aplicado: crea su tabla si no está. Y si una
-- venta ya estaba apuntada allí, se vuelve a apuntar con lo que dice ahora.
--
-- ─────────────────────────────────────────────────────────────────────────────
-- ANTES DE APLICARLA (solo lectura)
--
--   -- las que se reparan: tienen que ser las 19
--   SELECT c.id, c.created_at, c.producto_contratado AS dice_ahora, p.nombre AS dira
--     FROM conversions c
--     JOIN products p ON p.id = c.producto_contratado_id
--     JOIN leads l ON l.id = c.lead_id
--    WHERE TRIM(c.producto_contratado) IS DISTINCT FROM TRIM(p.nombre)
--      AND LOWER(TRIM(c.producto_contratado)) IN (LOWER(TRIM(l.nombre)), 'cliente')
--    ORDER BY c.created_at;
--
--   -- ¿llegó a aplicarse la 231? Vacío = no
--   SELECT to_regclass('public.conversions_producto_reparado');
--
-- DESPUÉS: la primera consulta tiene que dar 0 filas.

BEGIN;

CREATE TABLE IF NOT EXISTS conversions_producto_reparado (
  conversion_id  INTEGER PRIMARY KEY REFERENCES conversions(id) ON DELETE CASCADE,
  decia          VARCHAR(255),
  pasa_a_decir   VARCHAR(255),
  reparado_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Una sola sentencia: lo que se apunta es exactamente lo que se cambia. La
-- segunda vez no encuentra ninguna y no toca nada, tampoco lo apuntado.
WITH malas AS (
  SELECT c.id, c.producto_contratado AS decia, p.nombre
    FROM conversions c
    JOIN products p ON p.id = c.producto_contratado_id
    JOIN leads l ON l.id = c.lead_id
   WHERE TRIM(c.producto_contratado) IS DISTINCT FROM TRIM(p.nombre)
     AND LOWER(TRIM(c.producto_contratado)) IN (LOWER(TRIM(l.nombre)), 'cliente')
     FOR UPDATE OF c
), apuntadas AS (
  INSERT INTO conversions_producto_reparado (conversion_id, decia, pasa_a_decir)
  SELECT id, decia, nombre FROM malas
  ON CONFLICT (conversion_id) DO UPDATE
     SET decia = EXCLUDED.decia, pasa_a_decir = EXCLUDED.pasa_a_decir, reparado_at = NOW()
  RETURNING conversion_id
)
UPDATE conversions c
   SET producto_contratado = m.nombre,
       updated_at = NOW()
  FROM malas m
 WHERE m.id = c.id;

COMMIT;

-- Para deshacerlo, si hiciera falta (con la hora de esta pasada, para no
-- deshacer también lo de la 231):
--
--   UPDATE conversions c SET producto_contratado = r.decia
--     FROM conversions_producto_reparado r
--    WHERE r.conversion_id = c.id AND c.producto_contratado = r.pasa_a_decir
--      AND r.reparado_at >= '<hora en que se aplicó la 397>';

-- Que el CRM pueda leerla aunque la migración la pase postgres (como la 231).
DO $$
DECLARE r TEXT;
BEGIN
  FOREACH r IN ARRAY ARRAY['crm_user', 'crm_iseie_user'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('GRANT SELECT ON conversions_producto_reparado TO %I', r);
    END IF;
  END LOOP;
END $$;
