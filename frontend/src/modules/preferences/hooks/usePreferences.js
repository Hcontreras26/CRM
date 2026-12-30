import { useState, useEffect, useCallback, useRef } from 'react';
import client from '@/shared/api/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/shared/hooks/useToast';

const DEFAULT = {
  hidden_sidebar_items: [],
  lead_columns_override: null,
  client_columns_override: null,
  dashboard_widgets: [],
  saved_filters: [],
  table_density: 'comfortable',
  theme_preference: null,
  language: 'es',
};

export function usePreferences(projectId) {
  const { user } = useAuth();
  const [preferences, setPreferences] = useState(DEFAULT);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      const qs = projectId ? `?projectId=${projectId}` : '';
      const res = await client.get(`/users/${user.id}/views${qs}`);
      if (res.success) setPreferences({ ...DEFAULT, ...res.data });
      setError(null);
    } catch (err) {
      setError(err);
      // Fallback a defaults silencioso
    } finally {
      setLoading(false);
    }
  }, [user?.id, projectId]);

  useEffect(() => { load(); }, [load]);

  // Los guardados van EN COLA, uno detrás de otro (QA de #1420). Cada uno manda
  // la lista entera; si dos salían a la vez y el primero llegaba tarde, pisaba
  // al segundo: en pantalla, Clientes y WhatsApp escondidos; en la base, solo
  // Clientes, y al recargar WhatsApp volvía al menú.
  const cola = useRef(Promise.resolve());

  const update = useCallback((changes) => {
    if (!user?.id) return Promise.resolve(false);
    const antes = Object.fromEntries(Object.keys(changes).map((k) => [k, preferences[k]]));
    setPreferences((p) => ({ ...p, ...changes }));
    const turno = cola.current.then(async () => {
      try {
        await client.patch(`/users/${user.id}/views`, { ...changes, projectId: projectId || null });
        return true;
      } catch (err) {
        // Se pintaba el cambio y se tragaba el fallo: quedaba en pantalla algo
        // que no se habia guardado, y al recargar volvia atras sin explicacion.
        setPreferences((p) => ({ ...p, ...antes }));
        setError(err);
        toast({
          title: 'No se pudo guardar',
          description: err?.response?.data?.error || 'Lo dejamos como estaba.',
          variant: 'destructive',
        });
        return false;
      }
    });
    cola.current = turno;
    return turno;
  }, [user?.id, preferences, projectId]);

  return { preferences, loading, error, update, reload: load };
}
