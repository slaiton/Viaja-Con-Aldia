import { HttpErrorResponse } from '@angular/common/http';

const HTTP_SIN_RESPUESTA = 0;
const HTTP_NO_AUTORIZADO = 401;
const HTTP_DATOS_INVALIDOS = 422;
const HTTP_DEMASIADAS_PETICIONES = 429;
const HTTP_ERROR_SERVIDOR = 500;

/**
 * Códigos con que la app decide qué hacer. Los primeros llegan en el campo `error` del backend;
 * los del final los pone la app cuando la respuesta no trae código.
 */
export const CodigoErrorVehiculo = {
  SesionInvalida: 'SESION_INVALIDA',
  RegistroPendiente: 'REGISTRO_PENDIENTE',
  PlacaInvalida: 'PLACA_INVALIDA',
  VehiculoNoEncontrado: 'VEHICULO_NO_ENCONTRADO',
  VehiculoYaAgregado: 'VEHICULO_YA_AGREGADO',
  LlaveDuplicada: 'LLAVE_DUPLICADA',
  PropietarioSinCelular: 'PROPIETARIO_SIN_CELULAR',
  EsperaReenvio: 'ESPERA_REENVIO',
  LimiteEmision: 'LIMITE_EMISION',
  LimiteIntentos: 'LIMITE_INTENTOS',
  EnvioFallido: 'ENVIO_FALLIDO',
  CodigoIncorrecto: 'CODIGO_INCORRECTO',
  SinCodigo: 'SIN_CODIGO',
  CodigoExpirado: 'CODIGO_EXPIRADO',
  CodigoBloqueado: 'CODIGO_BLOQUEADO',
  EsVehiculoActual: 'ES_VEHICULO_ACTUAL',
  VehiculoNoEnLista: 'VEHICULO_NO_EN_LISTA',
  YaEsActual: 'YA_ES_ACTUAL',
  /** Al usar un vehículo: lo tiene otro conductor y falta el código del propietario validado hoy. */
  CodigoPropietarioRequerido: 'CODIGO_PROPIETARIO_REQUERIDO',
  VehiculoNoAprobado: 'VEHICULO_NO_APROBADO',
  TramiteNoEditable: 'TRAMITE_NO_EDITABLE',
  CondicionesNoAceptadas: 'CONDICIONES_NO_ACEPTADAS',
  /** Sin conexión o tiempo de espera agotado: no se sabe si el backend alcanzó a procesarla. */
  SinRespuesta: 'SIN_RESPUESTA',
  DemasiadasPeticiones: 'DEMASIADAS_PETICIONES',
  DatosInvalidos: 'DATOS_INVALIDOS',
  Desconocido: 'DESCONOCIDO',
} as const;

export interface ErrorVehiculo {
  codigo: string;
  /** Texto listo para el conductor. */
  mensaje: string;
  reenviarEnSegundos: number | null;
  intentosRestantes: number | null;
}

/** Cuerpo de error: el de negocio trae `error`; los de Laravel (422 y 429) no. */
interface CuerpoError {
  error?: unknown;
  message?: unknown;
  reenviar_en_segundos?: unknown;
  intentos_restantes?: unknown;
}

const MENSAJE = {
  sinRespuesta: 'No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.',
  sesion: 'Tu sesión terminó. Inicia sesión de nuevo.',
  datos: 'Revisa los datos e inténtalo de nuevo.',
  general: 'No pudimos completar la solicitud. Inténtalo de nuevo en unos minutos.',
} as const;

function numero(valor: unknown): number | null {
  return typeof valor === 'number' && Number.isFinite(valor) ? valor : null;
}

function mensajeDeEspera(respuesta: HttpErrorResponse): string {
  const segundos = Number(respuesta.headers.get('Retry-After'));
  const espera = segundos > 0 ? `Espera ${segundos} segundos` : 'Espera un momento';
  return `Hiciste muchas consultas seguidas. ${espera} e inténtalo de nuevo.`;
}

function sinCodigo(codigo: string, mensaje: string): ErrorVehiculo {
  return { codigo, mensaje, reenviarEnSegundos: null, intentosRestantes: null };
}

/**
 * Error tipado para los facades. La app decide por `codigo`, nunca por el texto. Los mensajes de
 * Laravel no se muestran porque no están escritos para el conductor.
 */
export function toErrorVehiculo(error: unknown): ErrorVehiculo {
  if ((error as { name?: string } | null)?.name === 'TimeoutError') {
    return sinCodigo(CodigoErrorVehiculo.SinRespuesta, MENSAJE.sinRespuesta);
  }
  if (!(error instanceof HttpErrorResponse)) {
    return sinCodigo(CodigoErrorVehiculo.Desconocido, MENSAJE.general);
  }
  const cuerpo = (error.error ?? {}) as CuerpoError;
  if (typeof cuerpo.error === 'string' && cuerpo.error) {
    return {
      codigo: cuerpo.error,
      mensaje: typeof cuerpo.message === 'string' && cuerpo.message ? cuerpo.message : MENSAJE.general,
      reenviarEnSegundos: numero(cuerpo.reenviar_en_segundos),
      intentosRestantes: numero(cuerpo.intentos_restantes),
    };
  }
  switch (error.status) {
    case HTTP_SIN_RESPUESTA:
      return sinCodigo(CodigoErrorVehiculo.SinRespuesta, MENSAJE.sinRespuesta);
    case HTTP_NO_AUTORIZADO:
      return sinCodigo(CodigoErrorVehiculo.SesionInvalida, MENSAJE.sesion);
    case HTTP_DATOS_INVALIDOS:
      return sinCodigo(CodigoErrorVehiculo.DatosInvalidos, MENSAJE.datos);
    case HTTP_DEMASIADAS_PETICIONES:
      return sinCodigo(CodigoErrorVehiculo.DemasiadasPeticiones, mensajeDeEspera(error));
    default:
      return sinCodigo(CodigoErrorVehiculo.Desconocido, MENSAJE.general);
  }
}

/** Fallos pasajeros que admiten el único reintento de una consulta. */
export function esPasajero(error: unknown): boolean {
  return (
    toErrorVehiculo(error).codigo === CodigoErrorVehiculo.SinRespuesta ||
    (error instanceof HttpErrorResponse && error.status >= HTTP_ERROR_SERVIDOR)
  );
}
