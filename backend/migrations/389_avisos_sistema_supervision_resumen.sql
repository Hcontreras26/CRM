-- 389 · El interruptor del resumen semanal de tutores pasa a Avisos del sistema (#1576)
--
-- SUPERVISION_RESUMEN_CORREOS_ACTIVOS vivía en Módulos y tareas programadas
-- (modulos_ajustes); ahora es un ajuste 'booleano' más de avisos_sistema
-- (avisos-sistema/avisos.ajustes.js), así que su CHECK de la 383 tiene que
-- admitirlo.
--
-- Diego, revisión del 19/12: si alguien ya había encendido el resumen en la
-- pantalla vieja, su fila sigue en modulos_ajustes; al desplegar, el CRM deja
-- de leerla y el correo se apaga sin que nadie lo sepa. Se trae el valor que
-- ya hubiera a avisos_sistema y se borra la fila vieja.
--
-- Se puede pasar dos veces.

BEGIN;

ALTER TABLE avisos_sistema DROP CONSTRAINT IF EXISTS avisos_sistema_clave_check;
ALTER TABLE avisos_sistema ADD CONSTRAINT avisos_sistema_clave_check
  CHECK (clave IN ('SOPORTE_EMAIL', 'SUSCRIPCION_AVISO_PARA', 'EMAIL_LISTA_BLANCA', 'SUPERVISION_RESUMEN_CORREOS_ACTIVOS'));

INSERT INTO avisos_sistema (clave, valor, updated_by, updated_at)
SELECT clave, CASE WHEN encendido THEN 'true' ELSE 'false' END, updated_by, updated_at
  FROM modulos_ajustes WHERE clave = 'SUPERVISION_RESUMEN_CORREOS_ACTIVOS'
ON CONFLICT (clave) DO NOTHING;
DELETE FROM modulos_ajustes WHERE clave = 'SUPERVISION_RESUMEN_CORREOS_ACTIVOS';

COMMIT;