-- 383 · A quién llegan los avisos del sistema y la lista blanca de pruebas, desde la pantalla (CRM#1275)
--
-- Norma del 27/11: nada de `.env` para lo que se puede poner en la pantalla.
-- SOPORTE_EMAIL, SUSCRIPCION_AVISO_PARA y EMAIL_LISTA_BLANCA solo se tocaban
-- en el servidor. Ahora, en Configuración → «Avisos del sistema» (solo super
-- admin, `avisos_sistema.view`/`.edit`).
--
-- MCP_AVISO_EMAIL se deja fuera a propósito: ya tiene su propia pantalla
-- (Conexión → MCP → Seguridad, CRM#1277, tabla `mcp_ajustes`). Aquí solo se
-- ENSEÑA, con un enlace a esa pantalla para cambiarlo — no se duplica su
-- guardado ni su tabla.
--
-- Una fila por ajuste, con el MISMO nombre que su variable del `.env`: si hay
-- fila, manda la pantalla; si no, el `.env`, que queda de reserva; y si
-- tampoco, no sale nada (como hoy). Quitar un ajuste en la pantalla es borrar
-- su fila. Aquí no hay claves secretas: son listas de correos.
--
-- Se puede pasar dos veces.

CREATE TABLE IF NOT EXISTS avisos_sistema (
  clave       TEXT PRIMARY KEY CHECK (clave IN ('SOPORTE_EMAIL', 'SUSCRIPCION_AVISO_PARA', 'EMAIL_LISTA_BLANCA')),
  valor       TEXT NOT NULL,
  updated_by  INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMENT ON TABLE avisos_sistema IS 'CRM#1275: a quién llegan los avisos del sistema y la lista blanca de pruebas, puesto en la pantalla. clave = nombre de la variable del .env; sin fila = el del servidor o, si tampoco, no sale nada.';

-- Que el CRM pueda usarla aunque la migración la pase postgres (como la 344).
DO $$
DECLARE r TEXT;
BEGIN
  FOREACH r IN ARRAY ARRAY['crm_user', 'crm_iseie_user'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON avisos_sistema TO %I', r);
    END IF;
  END LOOP;
END $$;