import { useState, lazy, Suspense } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CaretRight, Lightning, WarningCircle, Link as LinkIcon, GitMerge, ChatCircle, FileText } from '@phosphor-icons/react';
import StatusBadge from '@/shared/components/ui/StatusBadge';
import { getLeadPriority, getPriorityStyle } from '../../lib/leadPriority';
import { avatarColor, getInitials } from './InfoField';
import type { Lead } from '@/shared/types';
import { hostDeEntrada } from '@/shared/lib/entrada';
import usePermission from '@/shared/hooks/usePermission';
// El recorrido guiado de la ficha (#941).
import VerRecorrido from '@/shared/components/ui/VerRecorrido';
import AccionNoPermitida from '@/shared/components/ui/AccionNoPermitida';
import { usePorQueNo } from '@/shared/lib/faltaPermiso';

const MergeLeadDialog = lazy(() => import('../MergeLeadDialog'));
// Repartir la venta de este prospecto entre dos gestoras. Se carga aparte
// porque solo lo ven admin y superadmin.
const CompartirVentaBoton = lazy(() => import('@/modules/sales/components/CompartirVentaBoton'));
// «Crear link de pago» arriba, no solo en la tarjeta de abajo (Diego, 19/11).
const BotonCrearLink = lazy(() => import('@/modules/links-pago/components/BotonCrearLink'));

interface LeadHeaderCardProps {
  lead: Lead;
  isAdmin: boolean;
  onReassign: () => void;
  onBack: () => void;
  onMerged?: () => void;
}

export default function LeadHeaderCard({ lead, isAdmin, onReassign, onBack, onMerged }: LeadHeaderCardProps) {
  // Lo que dice el servidor (#423): sale si salía antes Y tiene el permiso.
  const { can } = usePermission();
  const porQueNoFusionar = usePorQueNo()('leads.edit', 'fusionar duplicados');
  const [mergeOpen, setMergeOpen] = useState(false);
  const navigate = useNavigate();
  const entrada = hostDeEntrada(lead.landing_url, lead.utms?.landing_url);
  // Sin página anterior dentro del CRM (enlace pegado, pestaña nueva), a Prospectos.
  const hayAnterior = useLocation().key !== 'default';
  return (
    <>
      {lead.lead_duplicado_de && (
        <div role="alert" className="flex items-center gap-3 p-4 rounded-xl bg-warning-soft border border-warning/30 text-warning dark:text-warning">
          <WarningCircle size={20} weight="bold" className="flex-shrink-0 text-warning" />
          <div className="text-sm flex-1">
            <span className="font-bold">Prospecto duplicado</span> — este email ya existe en el sistema.
          </div>
          <Link
            to={`/prospectos/${lead.lead_duplicado_de}`}
            className="text-xs font-bold flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-warning-soft hover:bg-warning transition-colors flex-shrink-0 focus:outline-none focus:ring-2 focus:ring-warning/40"
          >
            <LinkIcon size={12} weight="bold" /> Ver original #{lead.lead_duplicado_de}
          </Link>
        </div>
      )}

      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
        {/* Volver a la página de la que se viene (Reportes, el Dashboard…), no siempre a Prospectos. */}
        <button
          type="button"
          onClick={() => (hayAnterior ? navigate(-1) : navigate('/prospectos'))}
          aria-label="Volver a la página anterior"
          title="Volver a la página anterior"
          className="p-1 -ml-1 rounded-md hover:bg-muted hover:text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40"
        >
          <ArrowLeft size={14} weight="bold" />
        </button>
        <Link to="/prospectos" className="hover:text-foreground transition-colors focus:outline-none focus:ring-2 focus:ring-primary/40 rounded px-1">
          Prospectos
        </Link>
        <CaretRight size={10} weight="bold" className="opacity-50" />
        <span className="text-foreground font-medium truncate max-w-[200px]">{lead.nombre}</span>
        {/* «Ver recorrido» a la derecha de la miga de pan: entre los botones de la
            cabecera no cabía (a 1280 px se salía de la pantalla). */}
        <span className="ml-auto flex-shrink-0"><VerRecorrido id="prospecto-ficha" compacto /></span>
      </nav>

      <div data-recorrido="ficha-cabecera" className={`bg-card border border-border border-l-4 ${getPriorityStyle(getLeadPriority(lead)).borderClass} rounded-xl p-4`}>
        {/* La fila se parte en dos cuando no caben nombre y botones (03/12): antes los botones no
            encogían y a ~950 px dejaban el nombre en una columna de una palabra por línea. */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1 basis-64">
            <div className={`w-12 h-12 rounded-full flex items-center justify-center text-base font-semibold flex-shrink-0 ${avatarColor(lead.id)}`}>
              {getInitials(lead.nombre)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-lg sm:text-xl font-semibold truncate">{lead.nombre}</h2>
                <StatusBadge status={lead.estado} showIcon />
              </div>
              <p className="text-muted-foreground text-xs mt-0.5">
                Prospecto #{lead.id} · creado {lead.created_at ? new Date(lead.created_at).toLocaleString('es-ES', { day: '2-digit', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '--'}
                {/* «Fono Aprende · Chile»: el campus y el país por el que entró (#221). */}
                {lead.proyecto_nombre && <> · {lead.proyecto_nombre}</>}
                {/* La web por la que entró, no el país: ese ya lo dice el teléfono (Diego, 15/12/2026). */}
                {entrada && <> · entró por <span className="font-medium text-foreground" data-testid="entrada-del-prospecto">{entrada}</span></>}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Suspense fallback={null}>
              <BotonCrearLink leadId={lead.id} />
            </Suspense>
            {/* «Compartir» va antes de «Reasignar» porque son la misma familia:
                reasignar es pasarsela a otra, compartir es atenderla entre dos.
                Diego: «no es nada intuitivo» — la funcion existia pero habia que
                entrar a la ficha de la venta para encontrarla. */}
            {/* Por permiso, no por rol (#423): también la líder de equipo, dentro del suyo (CRM#1105). */}
            {can('conversions.reparto') && (
              <Suspense fallback={null}>
                <CompartirVentaBoton leadId={lead.id} />
              </Suspense>
            )}
            {can('leads.assign') && (
              <button
                onClick={onReassign}
                aria-label="Reasignar"
                className="h-9 px-3 rounded-lg border border-border bg-secondary text-sm font-medium hover:bg-muted transition-colors flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:ring-offset-2"
              >
                <Lightning size={14} weight="bold" /> <span className="hidden sm:inline">Reasignar</span>
              </button>
            )}
            {isAdmin && lead.responsable_id && (
              <button
                onClick={() => navigate(`/mensajes?chatWith=${lead.responsable_id}&leadId=${lead.id}`)}
                aria-label="Enviar mensaje al responsable"
                title={`Chatear con el responsable sobre este prospecto`}
                className="h-9 px-3 rounded-lg border border-success/30 bg-success-soft text-success text-sm font-medium hover:bg-success-soft transition-colors flex items-center gap-2"
              >
                <ChatCircle size={14} weight="bold" /> <span className="hidden sm:inline">Mensaje</span>
              </button>
            )}
            <button
              onClick={() => navigate(`/finanzas/facturas/nueva?tipo=proforma&leadId=${lead.id}`)}
              aria-label="Emitir proforma"
              title="Emitir una proforma (presupuesto) para este prospecto, sin convertir"
              className="h-9 px-3 rounded-lg border border-info/30 bg-info-soft text-info text-sm font-medium hover:bg-info-soft transition-colors flex items-center gap-2"
            >
              <FileText size={14} weight="bold" /> <span className="hidden sm:inline">Proforma</span>
            </button>
            {/* Sin `leads.edit` el servidor no deja fusionar: apagado y dice qué falta (CRM#1341). */}
            {porQueNoFusionar ? (
              <AccionNoPermitida porque={porQueNoFusionar} ariaLabel="Fusionar duplicado (no disponible)" testId="fusionar-cabecera-no-permitido"
                className="h-9 px-3 rounded-lg border border-info/30 bg-info-soft text-info text-sm font-medium flex items-center gap-2">
                <GitMerge size={14} weight="bold" /> <span className="hidden sm:inline">Fusionar</span>
              </AccionNoPermitida>
            ) : (
              <button
                onClick={() => setMergeOpen(true)}
                aria-label="Fusionar duplicado"
                title="Fusionar con otro prospecto duplicado"
                className="h-9 px-3 rounded-lg border border-info/30 bg-info-soft text-info text-sm font-medium hover:bg-info-soft transition-colors flex items-center gap-2"
              >
                <GitMerge size={14} weight="bold" /> <span className="hidden sm:inline">Fusionar</span>
              </button>
            )}
            <button
              onClick={onBack}
              aria-label="Volver a prospectos"
              className="h-9 px-3 rounded-lg border border-border bg-secondary text-sm font-medium hover:bg-muted transition-colors flex items-center gap-2 focus:outline-none focus:ring-2 focus:ring-primary/40 focus:ring-offset-2"
            >
              <ArrowLeft size={14} weight="bold" />
              <span className="hidden sm:inline">Volver</span>
            </button>
          </div>
        </div>
      </div>

      <Suspense fallback={null}>
        <MergeLeadDialog
          open={mergeOpen}
          winner={{ id: lead.id, nombre: lead.nombre, email: lead.email }}
          projectId={(lead as any).project_id || null}
          onClose={() => setMergeOpen(false)}
          onMerged={() => { setMergeOpen(false); onMerged?.(); }}
        />
      </Suspense>
    </>
  );
}
