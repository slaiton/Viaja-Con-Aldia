export interface DocumentoConsentimientoDto {
  success: boolean;
  data: {
    id: number;
    codigo: string;
    nombre: string;
    contenido: string | null;
    version: number;
  };
}

export interface AceptarConsentimientoRequestDto {
  cedula: string;
  plataforma?: string;
}

export interface AceptarConsentimientoResponseDto {
  success: boolean;
  ya_existia: boolean;
  aceptacion_id: number;
  mensaje: string;
}

export interface AceptarCondicionesGeneralesRequestDto {
  plataforma?: string;
}

export interface AceptarCondicionesGeneralesResponseDto {
  success: boolean;
  ya_existia: boolean;
  aceptacion_id: number;
  mensaje: string;
}
