-- Soporte: la ficha del ticket, su solución y quién lo apunta (CRM#1307)
--
-- Diego, 01/12: «mejora esa sección de Soporte». Esa noche hubo que apuntar
-- cuatro tickets resueltos desde la pantalla y la solución acabó escrita dentro
-- de la descripción, y el de Ángel José salió abierto por Diego.
--
-- `ticket_mensajes.es_solucion`: al pasar un ticket a «Resuelto» se pide la
-- solución y se guarda como un mensaje más del hilo, marcado. Así la ficha la
-- enseña aparte («Solución») sin leerla de un texto, y si se reabre y se vuelve
-- a resolver quedan las dos, en orden.
--
-- `tickets.apuntado_por`: quien lo escribió cuando no es quien lo reporta. El
-- ticket es de quien lo reporta (`abierto_por`: lo ve, le llegan las
-- respuestas y cuenta como suyo); esto solo deja dicho quién lo apuntó por él.
-- NULL = lo apuntó la misma persona, que es lo normal.
--
-- Idempotente: se puede pasar dos veces. En CRM-ISEIE, con el número que toque.

ALTER TABLE ticket_mensajes ADD COLUMN IF NOT EXISTS es_solucion BOOLEAN NOT NULL DEFAULT FALSE;

COMMENT ON COLUMN ticket_mensajes.es_solucion IS
  'CRM#1307: la solución que se escribió al pasar el ticket a Resuelto.';

ALTER TABLE tickets ADD COLUMN IF NOT EXISTS apuntado_por INTEGER REFERENCES users(id) ON DELETE SET NULL;

COMMENT ON COLUMN tickets.apuntado_por IS
  'CRM#1307: quien lo apuntó en nombre de quien lo reporta (abierto_por). NULL si es la misma persona.';
