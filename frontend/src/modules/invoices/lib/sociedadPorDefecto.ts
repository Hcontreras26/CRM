/**
 * La empresa (sociedad emisora) que enseña Facturas al entrar o al cambiar de
 * proyecto.
 *
 *   1. Si en la cabecera hay una EMPRESA elegida («Ictess · 4 campus»), esa.
 *   2. Si no, la del proyecto que se está mirando.
 *   3. Si no, la marcada por defecto o la primera.
 *
 * 15/12/2026, en producción: con la cabecera en Ictess, la tabla enseñaba CEDIA.
 * El paso 1 lo hacía otro efecto, pero este llegaba después: sin proyecto
 * activo (modo empresa) caía a la empresa por defecto, que es CEDIA, y pisaba
 * la elegida.
 */
export function sociedadPorDefecto(
  activeIssuerId: number | null | undefined,
  sociedadDelProyecto: number | null | undefined,
  issuers: Array<{ id: number; es_default?: boolean }>,
): number | null {
  if (activeIssuerId != null) return activeIssuerId;
  const match = sociedadDelProyecto != null ? issuers.find((i) => i.id === sociedadDelProyecto) : null;
  const def = match || issuers.find((i) => i.es_default) || issuers[0];
  return def ? def.id : null;
}
