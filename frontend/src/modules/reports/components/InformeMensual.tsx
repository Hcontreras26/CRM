import { useEffect, useMemo, useState } from 'react';
import { FileXls, FileZip, PaperPlaneTilt } from '@phosphor-icons/react';
import usePermission from '@/shared/hooks/usePermission';
import { useProjectContext } from '@/contexts/ProjectContext';
import { toast } from '@/shared/hooks/useToast';
import VerComoFunciona from '@/shared/components/ui/VerComoFunciona';
import { informeMensualApi, type InformeMensual as Datos, type CifrasDelMes } from '../api/informeMensual.api';

import { formatCurrency } from '@/shared/lib/format';
import { Fila, Tabla, Td, Th } from '@/shared/components/ui/Tabla';
import { Button } from '@/shared/components/ui/button';
/**
 * El informe mensual para la gestoría (#772).
 *
 * El mes natural (de serie, el anterior), por equipo comercial y por comercial,
 * con lo cobrado en el mes (la suma de los pagos registrados), lo facturado y
 * las ventas. Se baja en Excel, y el ZIP con los PDF de las facturas emitidas de
 * una empresa, aunque el envío automático esté apagado.
 */

const eur = (n: number) => formatCurrency(n || 0);
const num = (n: number) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 }).format(n || 0);

function mesAnterior(): string {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** El nombre corto de la empresa: su alias, o la primera palabra de la razón social («CEDIA»). */
const nombreCorto = (alias?: string | null, razon?: string | null) =>
  String(alias || '').trim() || String(razon || '').trim().split(/[\s,]+/)[0] || 'Empresa';

type Campus = { sociedad_emisora_id?: number | null; sociedad_nombre?: string | null; sociedad_alias?: string | null };

function Cifras({ c }: { c: CifrasDelMes }) {
  return (
    <>
      <Td numero>{num(c.ventas)}</Td>
      <Td numero>{eur(c.cobrado)}</Td>
      <Td numero className="hidden sm:table-cell">{eur(c.facturado)}</Td>
      <Td numero className="hidden md:table-cell">{eur(c.vendido)}</Td>
    </>
  );
}

const CABECERA = (
  <>
    <Th numero>Ventas</Th>
    <Th numero>Cobrado</Th>
    <Th numero className="hidden sm:table-cell">Facturado</Th>
    <Th numero className="hidden md:table-cell">Vendido</Th>
  </>
);

export default function InformeMensual({ issuerId }: { issuerId: number | null }) {
  const { can } = usePermission();
  if (!can('reports.informe_mensual')) return null;
  return <Panel issuerInicial={issuerId} />;
}

function Panel({ issuerInicial }: { issuerInicial: number | null }) {
  const { llevaEquipo } = usePermission();
  const { projects } = useProjectContext() as { projects: Campus[] };
  const empresas = useMemo(() => {
    const m = new Map<number, string>();
    for (const p of projects || []) {
      if (p.sociedad_emisora_id) {
        m.set(Number(p.sociedad_emisora_id), nombreCorto(p.sociedad_alias, p.sociedad_nombre));
      }
    }
    return [...m.entries()].map(([id, nombre]) => ({ id, nombre }));
  }, [projects]);

  const [periodo, setPeriodo] = useState(mesAnterior);
  const [issuerId, setIssuerId] = useState<number | null>(issuerInicial ?? empresas[0]?.id ?? null);
  const [datos, setDatos] = useState<Datos | null>(null);
  const [cargando, setCargando] = useState(false);
  const [bajando, setBajando] = useState<'excel' | 'zip' | null>(null);
  const empresa = empresas.find((e) => e.id === issuerId)?.nombre || null;

  useEffect(() => { if (issuerInicial) setIssuerId(issuerInicial); }, [issuerInicial]);

  useEffect(() => {
    if (!/^\d{4}-\d{2}$/.test(periodo)) return;
    let vivo = true;
    setCargando(true);
    informeMensualApi.ver(periodo, issuerId)
      .then((r) => { if (vivo && r.success) setDatos(r.data); })
      .catch((e) => { if (vivo) toast({ title: 'No se pudo cargar el informe mensual', description: e?.data?.error || e.message, variant: 'destructive' }); })
      .finally(() => { if (vivo) setCargando(false); });
    return () => { vivo = false; };
  }, [periodo, issuerId]);

  async function bajar(que: 'excel' | 'zip') {
    setBajando(que);
    try {
      if (que === 'excel') await informeMensualApi.bajarExcel(periodo, issuerId, empresa);
      else if (issuerId && empresa) await informeMensualApi.bajarZip(periodo, issuerId, empresa);
    } catch (e) {
      toast({ title: 'No se pudo descargar', description: (e as Error).message, variant: 'destructive' });
    } finally {
      setBajando(null);
    }
  }

  const envio = datos?.envio;
  return (
    <section className="space-y-3 border-b border-border py-4 px-4 lg:px-6" data-recorrido="informe-mensual">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold text-sm flex flex-wrap items-center gap-2">
            Informe mensual para la gestoría
            {/* El recorrido para probarlo (CRM#856 · CRM-ISEIE#522). */}
            <VerComoFunciona id="informe-mensual" compacto />
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            El mes natural por equipo y por comercial. Cobrado: los pagos registrados con fecha en el mes; facturado: por fecha de emisión.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            aria-label="Mes del informe"
            data-recorrido="informe-mes"
            value={periodo}
            onChange={(e) => setPeriodo(e.target.value)}
            className="h-8 rounded-[7px] bg-card px-2.5 text-sm border border-input"
          />
          <select
            aria-label="Empresa"
            data-recorrido="informe-empresa"
            value={issuerId ?? ''}
            onChange={(e) => setIssuerId(e.target.value ? Number(e.target.value) : null)}
            className="h-8 rounded-[7px] bg-card px-2.5 text-sm border border-input"
          >
            <option value="">Todas mis empresas</option>
            {empresas.map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>
          <Button
            type="button"
            onClick={() => bajar('excel')}
            disabled={!!bajando}
            data-recorrido="informe-excel"
            variant="outline"
          >
            <FileXls size={15} /> {bajando === 'excel' ? 'Preparando…' : 'Excel'}
          </Button>
          {/* El ZIP de facturas es de la empresa: quien lleva un equipo (la líder de
              equipo, CRM#1105) tiene el informe de su equipo y el servidor le niega el ZIP. */}
          {!llevaEquipo && <Button
            type="button"
            onClick={() => bajar('zip')}
            disabled={!!bajando || !issuerId}
            data-recorrido="informe-zip"
            title={issuerId ? 'Los PDF de las facturas emitidas del mes, el listado y el informe' : 'Elige una empresa: el ZIP es de una'}
            variant="outline"
          >
            <FileZip size={15} /> {bajando === 'zip' ? 'Preparando…' : 'ZIP de facturas'}
          </Button>}
        </div>
      </div>

      {envio && (
        <p className="text-xs text-muted-foreground flex items-center gap-1.5" data-recorrido="informe-envio">
          <PaperPlaneTilt size={13} />
          {envio.activo
            ? `Envío automático a la gestoría: el día ${envio.dia} de cada mes a las ${envio.hora}, con el mes anterior.`
            : 'Envío automático a la gestoría: apagado. El informe y el ZIP se descargan aquí.'}
        </p>
      )}

      {cargando && !datos ? (
        <div className="h-24 bg-muted/50 rounded-md animate-pulse" />
      ) : datos && (
        <div className="-mx-4 grid grid-cols-1 gap-y-4 lg:-mx-6 xl:grid-cols-2" data-recorrido="informe-tablas">
          <div className="min-w-0 overflow-x-auto">
            <h4 className="mb-1 flex items-center gap-1.5 px-4 text-xs font-medium text-muted-foreground lg:px-6">Por equipo</h4>
            <Tabla envolver={false}>
              <thead>
                <tr><Th>Equipo</Th>{CABECERA}</tr>
              </thead>
              <tbody>
                {datos.equipos.map((e) => (
                  <Fila key={e.equipo}>
                    <Td>{e.equipo} <span className="text-xs text-muted-foreground">({e.comerciales})</span></Td>
                    <Cifras c={e} />
                  </Fila>
                ))}
                <Fila className="font-semibold"><Td>Total</Td><Cifras c={datos.total} /></Fila>
              </tbody>
            </Tabla>
            {datos.equipos.length === 0 && <p className="text-sm text-muted-foreground py-2">Sin ventas ni cobros en {datos.mes}.</p>}
          </div>
          <div className="min-w-0 overflow-x-auto">
            <h4 className="mb-1 px-4 text-xs font-medium text-muted-foreground lg:px-6">Por comercial</h4>
            <Tabla envolver={false}>
              <thead>
                <tr><Th>Comercial</Th>{CABECERA}</tr>
              </thead>
              <tbody>
                {datos.comerciales.map((c) => (
                  <Fila key={`${c.id ?? 'sin'}`}>
                    <Td className="py-1.5">
                      {c.nombre}
                      <div className="text-xs text-muted-foreground">{c.equipo}</div>
                    </Td>
                    <Cifras c={c} />
                  </Fila>
                ))}
              </tbody>
            </Tabla>
          </div>
        </div>
      )}
    </section>
  );
}
