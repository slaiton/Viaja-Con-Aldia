import { EstadoTramite } from '@core/models/tramite-registro.model';
import { TramiteDetalleDto } from './tramite-registro.dto';

/**
 * DTOs de los endpoints de vehículos del conductor en el backend de Aldia
 * (`/app/vehiculos` y `/app/conductor/vehiculos`). Los nombres no salen de vehiculo.mapper.ts.
 */

/** Respuesta común: { success, data }. */
export interface RespuestaAldia<T> {
  success: boolean;
  data: T;
}

export interface VigenciaDocumentoDto {
  vigente: boolean | null;
  hasta: string | null;
}

export interface SatelitalDto extends VigenciaDocumentoDto {
  tiene: boolean | null;
  /** La lista no lo trae; la ficha sí. */
  proveedor?: string | null;
}

export interface DocumentosVehiculoDto {
  soat?: VigenciaDocumentoDto | null;
  tecnomecanica?: VigenciaDocumentoDto | null;
  satelital?: SatelitalDto | null;
}

/** GET /app/vehiculos/{placa}. */
export interface FichaVehiculoDto {
  placa: string;
  clase: string | null;
  marca: string | null;
  linea: string | null;
  modelo: string | number | null;
  carroceria: string | null;
  color: string | null;
  remolque: string | null;
  documentos: DocumentosVehiculoDto | null;
}

export type EstadoVehiculoConductorDto = 'APROBADO' | 'PENDIENTE' | 'RECHAZADO';

/** Ítem de GET /app/conductor/vehiculos. */
export interface VehiculoConductorDto {
  placa: string;
  estado: EstadoVehiculoConductorDto;
  actual: boolean;
  tramite_id: number | null;
  tramite: {
    id: number;
    tipo: string;
    estado: EstadoTramite;
    motivo_rechazo?: string | null;
  } | null;
  /** null mientras el vehículo no sea oficial en Aldia. */
  vehiculo: {
    clase: string | null;
    marca: string | null;
    modelo: string | number | null;
  } | null;
  documentos: DocumentosVehiculoDto | null;
}

/** POST /app/conductor/vehiculos/validar y /validar/codigo. */
export interface ValidacionVehiculoDto {
  requiere_codigo: boolean;
  placa: string;
  /** true si ya quedó en la lista; false si el vehículo no existe en Aldia y hay que llenar el trámite. */
  agregado?: boolean;
  estado?: EstadoVehiculoConductorDto;
  tramite_id?: number | null;
  tramite?: TramiteDetalleDto | null;
  enviado_a?: string;
  expira_en_segundos?: number;
  reenviar_en_segundos?: number;
}

/** DELETE /app/conductor/vehiculos/{placa}. */
export interface VehiculoRetiradoDto {
  placa: string;
  estado: 'RETIRADO';
  tramite_cancelado: number | null;
}

/** POST /app/conductor/vehiculo-actual. */
export interface VehiculoActualDto {
  placa: string;
}
