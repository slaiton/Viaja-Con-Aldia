import { OpcionCatalogo } from './opcion-catalogo.model';
import { TramiteDetalle } from './tramite-registro.model';

/**
 * Modelo de Vehículo para Viaja con Aldia
 */

export interface Vehiculo {
  placa: string;
  trailer?: string;
  estadoTrailer?: string;
  desacorasado?: boolean;
  tipoVehiculo?: string;
  capacidadCarga?: number;
  modelo?: string;
  marca?: string;
  linea?: string;
  combustible?: string;
}

export interface ValidacionCapacidadResponse {
  code: string;
  message?: string;
  status: boolean;
  data?: any;
}

/**
 * Datos de un vehículo según GET /api/vehiculo?placa= de 3SL (tipado parcial).
 * Solo lo usan Turnos y Documentos, que todavía no tienen endpoint en el backend de Aldia.
 */
export interface VehiculoPlacaDto {
  numeroPlacaxxx?: string;
  codigoTercerox?: string;
  nombreClaseVeh?: string;
  celularPropietario?: string;
  tipoxxVehiculo?: string;
}

/** Resultado de consultar una placa en 3SL: distingue "no existe" de "no se pudo consultar". */
export type ResultadoConsultaPlaca =
  | { estado: 'encontrado'; datos: VehiculoPlacaDto }
  | { estado: 'no-existe' }
  | { estado: 'error'; noAutorizado: boolean };

// ─── Mis vehículos (backend de Aldia) ────────────────────────────────────────

/** Vigencia de un documento. `vigente` en null significa que Aldia no tiene el dato, no que esté vencido. */
export interface VigenciaDocumento {
  vigente: boolean | null;
  /** Fecha AAAA-MM-DD. */
  hasta: string | null;
}

export interface SatelitalVehiculo extends VigenciaDocumento {
  /** null si Aldia no reconoce el dato. */
  tiene: boolean | null;
  proveedor: string | null;
}

export interface DocumentosVehiculo {
  soat: VigenciaDocumento;
  tecnomecanica: VigenciaDocumento;
  satelital: SatelitalVehiculo;
}

/** Cómo está un vehículo para el conductor. Resume el estado del vehículo y el de su trámite. */
export type SituacionVehiculo = 'en-uso' | 'disponible' | 'sin-terminar' | 'en-revision' | 'rechazado';

/** Vehículo de la lista "Mis vehículos". */
export interface VehiculoListItem {
  placa: string;
  situacion: SituacionVehiculo;
  /** true si el vehículo existe en Aldia: para agregarlo no hace falta una solicitud. */
  oficial: boolean;
  clase: string | null;
  marca: string | null;
  /** Año del modelo. */
  modelo: string | null;
  documentos: DocumentosVehiculo | null;
  tramiteId: number | null;
  motivoRechazo: string | null;
}

/** Ficha pública de un vehículo. Cualquier dato puede faltar. */
export interface FichaVehiculo {
  placa: string;
  clase: string | null;
  marca: string | null;
  linea: string | null;
  modelo: string | null;
  carroceria: string | null;
  color: string | null;
  remolque: string | null;
  documentos: DocumentosVehiculo;
}

/**
 * Respuesta de validar una placa. `agregado`: ya está en la lista y se puede usar. `tramite`: no existe en
 * Aldia y hay que registrarlo. `codigo`: lo tiene otro conductor y el propietario recibió un código.
 */
export type ResultadoValidacion =
  | { tipo: 'agregado'; placa: string }
  | { tipo: 'tramite'; placa: string; tramite: TramiteDetalle }
  | {
      tipo: 'codigo';
      placa: string;
      /** Celular enmascarado del propietario, tal como lo entrega el backend. */
      enviadoA: string;
      expiraEnSegundos: number;
      reenviarEnSegundos: number;
    };

/** Catálogos que usa el formulario de vehículo. */
export interface CatalogosVehiculo {
  clases: OpcionCatalogo[];
  marcas: OpcionCatalogo[];
  colores: OpcionCatalogo[];
  carrocerias: OpcionCatalogo[];
  proveedoresGps: OpcionCatalogo[];
  /** Dependen de la marca elegida. */
  lineas: OpcionCatalogo[];
}

/** Fotos del formulario. Su tipo en el trámite lo decide el mapper. */
export type FotoVehiculoClave = 'frontal' | 'remolque';

/** Lo que el conductor diligencia. Los catálogos van por nombre; vacío significa sin diligenciar. */
export interface DatosSolicitudVehiculo {
  modelo: string;
  clase: string;
  marca: string;
  linea: string;
  carroceria: string;
  color: string;
  empresaGps: string;
  usuarioGps: string;
  claveGps: string;
  /** null si el vehículo no lleva remolque. */
  placaRemolque: string | null;
}
