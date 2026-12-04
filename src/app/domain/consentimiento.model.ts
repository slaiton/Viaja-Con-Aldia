export const CODIGO_HABEAS_DATA = 'HABEAS_DATA' as const;

export type CodigoConsentimiento = typeof CODIGO_HABEAS_DATA;

export interface DocumentoConsentimiento {
  id: number;
  codigo: CodigoConsentimiento;
  nombre: string;
  contenido: string;
  version: number;
}

export interface AceptarConsentimientoRequest {
  cedula: string;
  plataforma?: string;
}

export interface AceptarConsentimientoResult {
  success: boolean;
  yaExistia: boolean;
  aceptacionId: number;
  mensaje: string;
}
