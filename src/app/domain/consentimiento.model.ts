export const CODIGO_HABEAS_DATA = 'HABEAS_DATA' as const;
export const CODIGO_TERMINOS_CONDICIONES = 'TERMINOS_CONDICIONES' as const;

export type CodigoConsentimiento =
  | typeof CODIGO_HABEAS_DATA
  | typeof CODIGO_TERMINOS_CONDICIONES;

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

export interface AceptarCondicionesGeneralesRequest {
  plataforma?: string;
}

export interface AceptarConsentimientoResult {
  success: boolean;
  yaExistia: boolean;
  aceptacionId: number;
  mensaje: string;
}
