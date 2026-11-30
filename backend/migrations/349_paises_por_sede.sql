-- 349 · País de entrada por la sede del formulario (gemela de la 358 de ISEIE)
--
-- La entrada de Make de la asignación de leads no trae la dirección de la web
-- (`landing_url` llega vacía), así que el país no sale del subdominio (#221).
-- Pero sí trae el correo original del formulario, y su texto acaba con la línea
-- «Enviado desde <sede>» (en ISEIE: «Enviado desde ISEIE Irlanda»).
--
--   projects.paises_por_sede = { "<sede>": "<código ISO>" }
--
-- sede (tal como sale en esa línea) → código ISO 3166-1 de dos letras. Se
-- configura desde Conexión › Asignación de leads. Una sede que no está en la
-- tabla no da país: todo como antes.
--
-- Aquí, sin siembra: todos los campus empiezan con la tabla vacía (como hoy).
--
-- Reaplicable: IF NOT EXISTS en todo.

BEGIN;

ALTER TABLE projects
  ADD COLUMN IF NOT EXISTS paises_por_sede JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE projects DROP CONSTRAINT IF EXISTS projects_paises_por_sede_objeto;
ALTER TABLE projects
  ADD CONSTRAINT projects_paises_por_sede_objeto CHECK (jsonb_typeof(paises_por_sede) = 'object');

COMMENT ON COLUMN projects.paises_por_sede IS
  'Sede del formulario («Enviado desde <sede>» en el correo que llega por la asignacion de leads) → codigo ISO del pais de entrada (349).';

COMMIT;
