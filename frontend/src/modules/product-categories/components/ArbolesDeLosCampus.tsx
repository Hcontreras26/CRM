import { useEffect, useState } from 'react';
import { ArrowRight, TreeStructure } from '@phosphor-icons/react';
import client from '@/shared/api/client';
import { useProjectContext } from '@/contexts/ProjectContext';
import EmptyState from '@/shared/components/ui/EmptyState';
import { Seccion } from '@/shared/components/ui/Seccion';
import { inputClass } from '@/shared/lib/ui';
import ArbolDeCategorias from './ArbolDeCategorias';
import type { CategoryNode } from '../api/categories.api';

/**
 * El Árbol de categorías con «Todos» o una empresa (#218, Diego 04/11/2026):
 * el de cada campus, uno debajo de otro, SOLO PARA VER. Cada campus tiene su
 * árbol —no se pueden mezclar—; crear, cambiar o sincronizar categorías sigue
 * siendo de un campus, y «Entrar» lo pone arriba.
 */

interface Campus { id: number; nombre: string; arbol: CategoryNode[] }

const cuenta = (nodos: CategoryNode[]): number =>
  nodos.reduce((n, c) => n + 1 + cuenta(c.children), 0);

export default function ArbolesDeLosCampus({ ambito }: { ambito: Record<string, string | number> | null }) {
  const { switchProject } = useProjectContext() as { switchProject?: (id: number) => void };
  const [campus, setCampus] = useState<Campus[] | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    let vivo = true;
    setCampus(null);
    client.get<Campus[]>('/product-categories/ambito', { params: ambito || {} })
      .then((r) => { if (vivo) setCampus(r.success ? (r.data || []) : []); })
      .catch(() => { if (vivo) setCampus([]); });
    return () => { vivo = false; };
  }, [ambito]);

  return (
    <div>
      <div className="border-b border-border bg-card px-4 py-2.5 lg:px-6">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar categoría en todos los campus…"
          aria-label="Buscar categoría"
          className={`${inputClass} max-sm:h-9 sm:max-w-sm`}
        />
      </div>
      {!campus && <p className="px-4 py-4 text-sm text-muted-foreground lg:px-6">Cargando…</p>}
      {campus && !campus.length && <EmptyState icon={TreeStructure} title="No hay campus en esta vista." />}
      {campus?.map((c) => (
        <Seccion
          key={c.id}
          aria-label={`Categorías de ${c.nombre}`}
          titulo={c.nombre}
          sinRelleno
          accion={(
            <>
              <span className="text-xs text-muted-foreground">{cuenta(c.arbol)} categorías</span>
              {switchProject && (
                <button
                  type="button"
                  onClick={() => switchProject(c.id)}
                  aria-label={`Entrar en ${c.nombre} para cambiar sus categorías`}
                  className="inline-flex min-h-8 items-center gap-1 font-medium text-primary hover:underline"
                >
                  Entrar <ArrowRight size={14} aria-hidden="true" />
                </button>
              )}
            </>
          )}
        >
          <div className="px-2 pb-3 lg:px-4">
            {c.arbol.length
              ? <ArbolDeCategorias nodos={c.arbol} selectedId={null} onSelect={() => {}} search={search} />
              : <p className="px-2 py-1 text-sm text-muted-foreground">Sin categorías.</p>}
          </div>
        </Seccion>
      ))}
    </div>
  );
}
