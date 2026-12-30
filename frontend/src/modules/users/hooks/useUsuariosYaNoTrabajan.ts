import { useEffect, useState } from 'react';
import { listYaNoTrabajan } from '../api/availability.api';

let cache: Set<number> | null = null;
let enVuelo: Promise<Set<number>> | null = null;

async function cargar(): Promise<Set<number>> {
  if (cache) return cache;
  if (!enVuelo) {
    enVuelo = listYaNoTrabajan()
      .then((ids) => { cache = new Set(ids); return cache; })
      .catch(() => { enVuelo = null; return new Set<number>(); });
  }
  return enVuelo;
}

/**
 * Ids de usuarios marcados "ya no trabaja aquí" (CRM#1401/CRM-ISEIE#1008
 * extendido por CRM#1431/CRM-ISEIE#1022), para pintar su nombre en gris en
 * ventas/prospectos ya asignados.
 */
export default function useUsuariosYaNoTrabajan(): Set<number> {
  const [ids, setIds] = useState<Set<number>>(cache || new Set());

  useEffect(() => {
    let vivo = true;
    cargar().then((s) => { if (vivo) setIds(s); });
    return () => { vivo = false; };
  }, []);

  return ids;
}

