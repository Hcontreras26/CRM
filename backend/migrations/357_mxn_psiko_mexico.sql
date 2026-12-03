-- ============================================================
-- 357: la web de México de Psiko Aprende pasa a mxn. (encargo de Manuel, 27/11)
-- ============================================================
-- La web de México deja mx.psikoaprende.com y sale en mxn.psikoaprende.com
-- (Proyectos-CEDIA, PR #23). El país de entrada de un prospecto sale de la
-- tabla «país por subdominio» del campus (#221, migración 280): sin «mxn», los
-- prospectos que entren por mxn. se quedarían sin país.
--
-- Se añade "mxn": "MX" y se deja "mx": "MX": mx. queda como redirección 301 a
-- mxn., y los prospectos y enlaces antiguos siguen contando como México.
--
-- Solo en Psiko Aprende (por el nombre sin espacios ni mayúsculas, como la
-- 280), solo si el campus ya separa por país (tabla no vacía) y solo si aún no
-- tiene «mxn»: no pisa lo que alguien haya puesto a mano en Configuración del
-- campus. En un CRM sin ese campus no hace nada.
--
-- Se puede pasar dos veces.

BEGIN;

UPDATE projects
   SET paises_por_subdominio = paises_por_subdominio || '{"mxn": "MX"}'::jsonb,
       updated_at = NOW()
 WHERE regexp_replace(lower(nombre), '[^a-z]', '', 'g') = 'psikoaprende'
   AND paises_por_subdominio <> '{}'::jsonb
   AND NOT (paises_por_subdominio ? 'mxn');

COMMIT;
