import client from '@/shared/api/client';

/** De dónde sale un valor: puesto en la pantalla, del `.env` del servidor o el de siempre. */
export type Origen = 'pantalla' | 'servidor' | 'defecto';

export interface TareaProgramada {
  nombre: string;
  titulo: string;
  frase: string | null;
  apagada: { valor: boolean; origen: Origen; variable: string | null };
  /** maxMinutos: 60 si sale a una hora fija (CRM#1288); si no, una semana. */
  cada: { minutos: number; origen: Origen; variable: string | null; maxMinutos?: number };
  horas: Array<{ variable: string; etiqueta: string; defecto: number; valor: number; origen: Origen }>;
  /** El latido de este proceso: bien, fallando, caida, esperando o apagada. */
  estado: string | null;
  corriendo: boolean;
  ultima: { cuando: string; ok: boolean; mensaje: string | null; duracionMs: number | null } | null;
  cambiadoPor: string | null;
  cambiadoAt: string | null;
}

/** null en un campo = devolverlo al servidor (o al de siempre). */
export interface CambiosTarea {
  apagada?: boolean | null;
  cada_minutos?: number | null;
  horas?: Record<string, number | null>;
}

export const tareasProgramadasApi = {
  listar: () => client.get<{ tareas: TareaProgramada[] }>('/tareas-programadas'),
  cambiar: (nombre: string, cambios: CambiosTarea) => client.patch<{ tarea: TareaProgramada; cambiados: string[] }>(`/tareas-programadas/${nombre}`, cambios),
};
