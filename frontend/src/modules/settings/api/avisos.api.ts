import client from '@/shared/api/client';

/**
 * Configuración → «Avisos del sistema» (CRM#1275): a quién llegan los avisos
 * de soporte y suscripciones, y la lista blanca de pruebas. Mismo patrón que
 * la seguridad del MCP (#1277): la pantalla manda, el `.env` queda de
 * reserva.
 */

export interface AvisoAjuste {
  clave: string;
  tipo: 'correos' | 'correosODominios' | 'booleano';
  etiqueta: string;
  descripcion: string;
  valor: string;
  origen: 'pantalla' | 'servidor' | 'defecto';
  servidor: string | null;
  cambiadoPor?: string | null;
  cambiadoAt?: string | null;
}

export interface AvisoGrupo { clave: string; titulo: string; ayuda: string; ajustes: AvisoAjuste[] }

export interface McpAvisoSoloLectura {
  clave: 'MCP_AVISO_EMAIL';
  etiqueta: string;
  tipo: 'correos';
  valor: string;
  origen: 'pantalla' | 'servidor' | 'defecto';
  soloLectura: true;
  enlace: string;
  nota?: string;
}

export interface AvisosSistema { grupos: AvisoGrupo[]; mcpAvisoEmail: McpAvisoSoloLectura; cambiadas?: string[] }

export const avisosApi = {
  leer: () => client.get('/avisos-sistema'),
  guardar: (cambios: Record<string, string | null>) => client.put('/avisos-sistema', { cambios }),
};