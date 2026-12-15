-- CRM 363 = CRM-ISEIE 376 (paridad). Mismo SQL; solo cambia el número.
--
-- CRM#1401 / CRM-ISEIE#1008 — «Ya no trabaja aquí», distinto de «no recibe
-- prospectos».
--
-- Hoy `is_available=false` + `unavailable_reason` en texto libre mezcla dos
-- cosas: alguien que sigue trabajando pero no recibe prospectos un tiempo
-- (vacaciones, baja médica, coordinación), y alguien que ya no trabaja en la
-- empresa. Mismo patrón que 223_disponibilidad_de_consultas.sql: columna
-- propia e independiente, no se reutiliza `active` (sigue siendo el gate de
-- login — el ticket exige que el login siga funcionando) ni se pisa
-- `is_available`/`unavailable_reason` (siguen siendo de "no recibe
-- prospectos ahora").
--
-- Sin migración de datos históricos en este repo (soporte real solo en
-- CRM-ISEIE); el estado se usa desde ahora en adelante.

BEGIN;

ALTER TABLE users ADD COLUMN IF NOT EXISTS ya_no_trabaja_aqui BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS ya_no_trabaja_aqui_desde TIMESTAMPTZ;

COMMENT ON COLUMN users.ya_no_trabaja_aqui IS
  'Ya no trabaja en la empresa. La cuenta sigue activa (login funciona); independiente de active (login) y de is_available (no recibe prospectos ahora, puede ser temporal).';
COMMENT ON COLUMN users.ya_no_trabaja_aqui_desde IS
  'Desde cuándo se marcó ya_no_trabaja_aqui.';

COMMIT;