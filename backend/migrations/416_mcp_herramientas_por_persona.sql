-- 416 · Qué herramientas de Claude tiene cada persona (CRM#1711)
--
-- El panel de permisos del MCP enciende o apaga cada herramienta por persona.
-- Una fila por persona y herramienta; sin fila vale lo de serie: las de ver,
-- encendidas (salvo que ya se le haya apagado alguna), y las de cambiar, apagadas.
--
-- Quien ya usa Claude conserva lo suyo (Diego, 30/12/2026): esta migración deja
-- encendidas las de cambiar a quien HOY tiene el permiso, puede usar el MCP y
-- tiene una URL viva. Solo la primera vez, al crear la tabla: pasarla otra vez no
-- enciende nada a nadie.
--
-- Antes de pasarla, `node scripts/mcp-listas-1711.mjs` dice quién conserva qué y
-- quién deja de ver qué. Solo lee.
--
-- Número 416: de la 403 a la 415 las usan otras ramas.

BEGIN;

DO $$
DECLARE
  persona record;
  clave_mcp text;
  tiene boolean;
  herramientas text[];
  h text;
BEGIN
  IF to_regclass('public.mcp_herramientas_persona') IS NOT NULL THEN
    RETURN;
  END IF;

  CREATE TABLE mcp_herramientas_persona (
    user_id       INTEGER       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    herramienta   VARCHAR(80)   NOT NULL,
    -- Con qué tipo se guardó: si una de ver pasa a cambiar datos, lo de antes no la enciende.
    tipo          VARCHAR(10)   NOT NULL CHECK (tipo IN ('ver', 'cambiar')),
    encendida     BOOLEAN       NOT NULL,
    -- NULL = nadie la ha tocado: la migración, o la foto de lo que ya tenía.
    cambiado_por  INTEGER       REFERENCES users(id) ON DELETE SET NULL,
    updated_at    TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, herramienta)
  );

  -- Lo mismo que `resolver.js`, para las cuatro claves que hacen falta aquí. La
  -- prueba `mcpPanelMigracion1711.test.js` compara las dos persona a persona.
  FOR persona IN
    SELECT u.id, u.role::text AS rol, COALESCE(u.roles_extra::text[], '{}') AS extra,
           CASE WHEN cr.id IS NOT NULL THEN COALESCE(cr.base_role::text, 'gestor') ELSE u.role::text END AS principal,
           cr.permissions AS medida
      FROM users u
      LEFT JOIN custom_roles cr ON cr.id = u.custom_role_id AND cr.active IS NOT FALSE
     WHERE u.active
       AND EXISTS (SELECT 1 FROM mcp_tokens t
                     LEFT JOIN project_connectors c ON c.id = t.connector_id
                    WHERE t.user_id = u.id AND t.revoked_at IS NULL
                      AND (t.expires_at IS NULL OR t.expires_at > NOW())
                      AND (t.connector_id IS NULL OR c.active))
     ORDER BY u.id
  LOOP
    FOREACH clave_mcp IN ARRAY ARRAY['mcp.usar', 'mcp.escribir_prospectos', 'mcp.asociar_cobros', 'whatsapp.evaluar_ia'] LOOP
      IF persona.rol = 'superadmin' THEN
        -- Lo único que se le quita a un superadmin es su WhatsApp, por excepción.
        tiene := NOT (clave_mcp LIKE 'whatsapp.%' AND EXISTS (
          SELECT 1 FROM user_permission_overrides o
           WHERE o.user_id = persona.id AND o.resource || '.' || o.action = clave_mcp AND NOT o.allowed));
      ELSIF (ARRAY[persona.rol] || persona.extra) <@ ARRAY['tutor', 'colaborador', 'tutor_redactor']
         OR (clave_mcp = 'mcp.usar' AND persona.rol IN ('tutor', 'colaborador', 'tutor_redactor')) THEN
        tiene := false;
      ELSE
        tiene := COALESCE(
          (SELECT o.allowed FROM user_permission_overrides o
            WHERE o.user_id = persona.id AND o.resource || '.' || o.action = clave_mcp),
          CASE WHEN persona.medida ? clave_mcp THEN persona.medida -> clave_mcp = 'true'::jsonb END,
          -- «Usar el MCP» lo trae de serie el admin y solo cuenta el rol principal;
          -- las otras tres no las trae ningún rol, salvo que se hayan puesto en Roles.
          CASE WHEN clave_mcp = 'mcp.usar'
            THEN COALESCE((SELECT r.allowed FROM role_permission_overrides r
                            WHERE r.role = persona.principal AND r.resource = 'mcp' AND r.action = 'usar'),
                          persona.principal = 'admin')
            ELSE EXISTS (SELECT 1 FROM role_permission_overrides r
                          WHERE r.role = ANY(ARRAY[persona.principal] || persona.extra) AND r.role <> 'superadmin'
                            AND r.resource || '.' || r.action = clave_mcp AND r.allowed)
          END);
      END IF;

      -- Con el MCP quitado no usa nada: no hay nada que conservar.
      IF clave_mcp = 'mcp.usar' AND NOT tiene THEN EXIT; END IF;
      CONTINUE WHEN clave_mcp = 'mcp.usar' OR NOT tiene;

      herramientas := CASE clave_mcp
        WHEN 'mcp.escribir_prospectos' THEN ARRAY['cambiar_formacion_prospecto', 'mover_paso_prospecto', 'reasignar_prospecto', 'unir_prospectos_duplicados']
        WHEN 'mcp.asociar_cobros' THEN ARRAY['asociar_pago_stripe', 'desasociar_pago_stripe']
        ELSE ARRAY['guardar_evaluacion_seguimiento', 'guardar_prioridades'] END;
      FOREACH h IN ARRAY herramientas LOOP
        INSERT INTO mcp_herramientas_persona (user_id, herramienta, tipo, encendida) VALUES (persona.id, h, 'cambiar', true);
        INSERT INTO permisos_registro (destino_tipo, usuario_id, clave, antes, despues, origen, motivo)
        VALUES ('usuario', persona.id, 'mcp.herramienta:' || h, 'true', 'true', 'migracion_416', 'Ya la usaba: la conserva');
      END LOOP;
    END LOOP;
  END LOOP;
END $$;

DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['crm_user', 'crm_iseie_user'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON mcp_herramientas_persona TO %I', r);
    END IF;
  END LOOP;
END $$;

COMMIT;
