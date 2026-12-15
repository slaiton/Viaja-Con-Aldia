import {
  DatosSolicitudVehiculo,
  FichaVehiculo,
  FotoVehiculoClave,
} from '@core/models/vehiculo.model';
import { DocumentoConsentimiento } from '@domain/consentimiento.model';
import { CodigoErrorVehiculo, ErrorVehiculo } from '@domain/vehiculo-error.mapper';

/**
 * Pasos de la hoja:
 * - Vehículo que existe en Aldia: buscar → confirmar → (código del propietario) → agregado.
 * - Vehículo que no existe: buscar → confirmar → formulario → revisión.
 * Continuar y Ver entran por `cargando`; Corregir y Usar con código entran por `confirmar`.
 */
export type PasoAgregar =
  | 'buscar'
  | 'cargando'
  | 'confirmar'
  | 'codigo'
  | 'agregado'
  | 'formulario'
  | 'condiciones'
  | 'revision';

/** Qué quería el conductor: al validar, `agregar` pregunta si lo usa y `usar` completa el cambio. */
export type IntencionVehiculo = 'agregar' | 'usar';

export interface CodigoVm {
  /** Celular enmascarado del propietario; null si no se supo a cuál salió. */
  enviadoA: string | null;
  /** Momento (Date.now()) desde el que se puede pedir otro código. */
  reenviarDesde: number;
  /** false si el código venció, se bloqueó o no existe: hay que pedir otro. */
  vigente: boolean;
  /** Se llegó al límite de códigos por hora. */
  reenvioBloqueado: boolean;
  intentosRestantes: number | null;
  confirmando: boolean;
  enviando: boolean;
  error: string | null;
  /** Novedad que no es un error, por ejemplo que se envió otro código. */
  aviso: string | null;
}

export interface CondicionesVm {
  documento: DocumentoConsentimiento | null;
  cargando: boolean;
  aceptando: boolean;
  error: string | null;
}

export interface AgregarVehiculoVm {
  paso: PasoAgregar;
  intencion: IntencionVehiculo;
  placa: string;
  /** Hay una petición en curso (consultar, validar, abrir o usar): los botones se deshabilitan. */
  ocupado: boolean;
  error: string | null;
  /** Ficha de Aldia; null si la placa no está registrada o si se llegó desde la lista. */
  ficha: FichaVehiculo | null;
  /** Motivo del rechazo cuando el conductor viene a corregir. */
  motivoRechazo: string | null;
  corrigiendo: boolean;
  /** false si el backend respondió algo que solo Aldia puede resolver. */
  puedeContinuar: boolean;
  /** Momento desde el que se puede volver a validar, si hay una espera por otro código. */
  esperarHasta: number | null;
  codigo: CodigoVm;
  /** true si el vehículo existe en Aldia: se agrega sin solicitud. */
  oficial: boolean;
  datosIniciales: Partial<DatosSolicitudVehiculo>;
  fotosCargadas: FotoVehiculoClave[];
  enviando: boolean;
  condiciones: CondicionesVm;
  /** Fecha de envío de la solicitud en revisión. */
  enviadoAt: string | null;
}

export const CODIGO_INICIAL: CodigoVm = {
  enviadoA: null,
  reenviarDesde: 0,
  vigente: true,
  reenvioBloqueado: false,
  intentosRestantes: null,
  confirmando: false,
  enviando: false,
  error: null,
  aviso: null,
};

export const CONDICIONES_INICIALES: CondicionesVm = {
  documento: null,
  cargando: false,
  aceptando: false,
  error: null,
};

export const AGREGAR_INICIAL: AgregarVehiculoVm = {
  paso: 'buscar',
  intencion: 'agregar',
  placa: '',
  ocupado: false,
  error: null,
  ficha: null,
  motivoRechazo: null,
  corrigiendo: false,
  puedeContinuar: true,
  esperarHasta: null,
  codigo: CODIGO_INICIAL,
  oficial: false,
  datosIniciales: {},
  fotosCargadas: [],
  enviando: false,
  condiciones: CONDICIONES_INICIALES,
  enviadoAt: null,
};

/** Por qué termina el flujo: la página cierra la hoja y reacciona. */
export type SalidaAgregar =
  | { motivo: 'en-uso'; placa: string }
  | { motivo: 'ya-en-uso'; placa: string }
  | { motivo: 'ya-agregado'; placa: string }
  | { motivo: 'limite-intentos'; mensaje: string }
  | { motivo: 'cambio-estado' }
  | { motivo: 'registro-pendiente' };

export const MensajeCodigo = {
  Nuevo: 'Enviamos un código nuevo al propietario. El anterior ya no sirve.',
  SinConfirmar: 'No supimos si el código quedó validado. Escríbelo de nuevo.',
} as const;

/** Lo que solo Aldia o el tiempo resuelven: se muestra el mensaje y no se ofrece reintentar. */
export const SIN_REINTENTO: ReadonlySet<string> = new Set([
  CodigoErrorVehiculo.LlaveDuplicada,
  CodigoErrorVehiculo.PropietarioSinCelular,
  CodigoErrorVehiculo.LimiteEmision,
]);

/** El código ya no sirve: hay que pedir otro. */
export const CODIGO_INSERVIBLE: ReadonlySet<string> = new Set([
  CodigoErrorVehiculo.SinCodigo,
  CodigoErrorVehiculo.CodigoExpirado,
  CodigoErrorVehiculo.CodigoBloqueado,
]);

/** Con el registro pendiente no se puede hacer nada en vehículos. */
export function salidaComun(error: ErrorVehiculo): SalidaAgregar | null {
  return error.codigo === CodigoErrorVehiculo.RegistroPendiente ? { motivo: 'registro-pendiente' } : null;
}

/** Mientras haya una petición en curso la hoja no se cierra: su respuesta decide el siguiente paso. */
export function hayPeticionEnCurso({ ocupado, enviando, codigo, condiciones }: AgregarVehiculoVm): boolean {
  return ocupado || enviando || codigo.confirmando || condiciones.aceptando;
}
