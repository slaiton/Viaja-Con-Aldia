import {
  DatosTrailerTramite,
  DatosVehiculoTramite,
  EntidadTramiteSlug,
  EntidadTramiteUpper,
  TramiteDetalle,
} from '@core/models/tramite-registro.model';
import {
  DatosSolicitudVehiculo,
  DocumentosVehiculo,
  FichaVehiculo,
  FotoVehiculoClave,
  ResultadoValidacion,
  SituacionVehiculo,
  VehiculoListItem,
  VigenciaDocumento,
} from '@core/models/vehiculo.model';
import { normalizarPlaca } from '@shared/validators/placa';
import { TramiteRegistroMapper } from './tramite-registro.mapper';
import {
  DocumentosVehiculoDto,
  FichaVehiculoDto,
  ValidacionVehiculoDto,
  VehiculoConductorDto,
  VigenciaDocumentoDto,
} from './vehiculo.dto';

/** Valores que aplica la app si el backend no los manda. */
const EXPIRA_POR_DEFECTO = 600;
const REENVIO_POR_DEFECTO = 60;

/** Dónde va cada foto dentro del trámite. */
export const ARCHIVO_FOTO: Record<
  FotoVehiculoClave,
  { entidad: EntidadTramiteSlug; entidadDetalle: EntidadTramiteUpper; tipo: string }
> = {
  frontal: { entidad: 'vehiculo', entidadDetalle: 'VEHICULO', tipo: 'vista_frontal' },
  remolque: { entidad: 'trailer', entidadDetalle: 'TRAILER', tipo: 'foto_trailer' },
};

function texto(valor: unknown): string {
  return typeof valor === 'string' || typeof valor === 'number' ? String(valor).trim() : '';
}

function opcional(valor: unknown): string | null {
  return texto(valor) || null;
}

function toVigencia(dto: VigenciaDocumentoDto | null | undefined): VigenciaDocumento {
  return { vigente: dto?.vigente ?? null, hasta: opcional(dto?.hasta) };
}

export function toDocumentos(dto: DocumentosVehiculoDto | null | undefined): DocumentosVehiculo {
  return {
    soat: toVigencia(dto?.soat),
    tecnomecanica: toVigencia(dto?.tecnomecanica),
    satelital: {
      ...toVigencia(dto?.satelital),
      tiene: dto?.satelital?.tiene ?? null,
      proveedor: opcional(dto?.satelital?.proveedor),
    },
  };
}

/** Solo un vehículo aprobado se puede usar; lo demás depende de en qué va su trámite. */
export function toSituacion(dto: VehiculoConductorDto): SituacionVehiculo {
  if (dto.estado === 'APROBADO') {
    return dto.actual ? 'en-uso' : 'disponible';
  }
  if (dto.estado === 'RECHAZADO') {
    return 'rechazado';
  }
  return dto.tramite?.estado === 'ENVIADO' ? 'en-revision' : 'sin-terminar';
}

export function toVehiculoListItem(dto: VehiculoConductorDto): VehiculoListItem {
  return {
    placa: texto(dto.placa),
    situacion: toSituacion(dto),
    oficial: !!dto.vehiculo,
    clase: opcional(dto.vehiculo?.clase),
    marca: opcional(dto.vehiculo?.marca),
    modelo: opcional(dto.vehiculo?.modelo),
    documentos: dto.documentos ? toDocumentos(dto.documentos) : null,
    tramiteId: dto.tramite_id ?? dto.tramite?.id ?? null,
    motivoRechazo: opcional(dto.tramite?.motivo_rechazo),
  };
}

/** Lista para la pantalla: el backend la ordena por placa y aquí solo sube el vehículo en uso. */
export function toVehiculosLista(dtos: VehiculoConductorDto[] | null | undefined): VehiculoListItem[] {
  return (Array.isArray(dtos) ? dtos : [])
    .map(toVehiculoListItem)
    .filter((vehiculo) => !!vehiculo.placa)
    .sort((a, b) => Number(b.situacion === 'en-uso') - Number(a.situacion === 'en-uso'));
}

export function toFichaVehiculo(dto: FichaVehiculoDto): FichaVehiculo {
  return {
    placa: texto(dto.placa),
    clase: opcional(dto.clase),
    marca: opcional(dto.marca),
    linea: opcional(dto.linea),
    modelo: opcional(dto.modelo),
    carroceria: opcional(dto.carroceria),
    color: opcional(dto.color),
    remolque: opcional(dto.remolque),
    documentos: toDocumentos(dto.documentos),
  };
}

export function toResultadoValidacion(dto: ValidacionVehiculoDto): ResultadoValidacion {
  if (dto.requiere_codigo) {
    return {
      requiereCodigo: true,
      placa: texto(dto.placa),
      enviadoA: texto(dto.enviado_a),
      expiraEnSegundos: dto.expira_en_segundos ?? EXPIRA_POR_DEFECTO,
      reenviarEnSegundos: dto.reenviar_en_segundos ?? REENVIO_POR_DEFECTO,
    };
  }
  const tramite = TramiteRegistroMapper.mapTramiteDetalleDto({
    success: true,
    data: dto.tramite as NonNullable<ValidacionVehiculoDto['tramite']>,
  });
  return {
    requiereCodigo: false,
    placa: texto(dto.placa),
    tramite: { ...tramite, id: tramite.id || (dto.tramite_id ?? 0), placa: tramite.placa || texto(dto.placa) },
  };
}

/** Quita los campos vacíos: el backend fusiona, así que lo que no va conserva su valor. */
function sinVacios<T extends object>(datos: T): T {
  return Object.fromEntries(Object.entries(datos).filter(([, valor]) => !!valor)) as T;
}

/** Datos del ítem `vehiculo`. Sin datos devuelve `{}`, que es válido: el ítem igual queda en el trámite. */
export function toItemVehiculo(datos: DatosSolicitudVehiculo | null): DatosVehiculoTramite {
  if (!datos) {
    return {};
  }
  return sinVacios<DatosVehiculoTramite>({
    modelo: texto(datos.modelo),
    clase_vehiculo: texto(datos.clase),
    marca: texto(datos.marca),
    clase_linea: texto(datos.linea),
    carroceria: texto(datos.carroceria),
    color: texto(datos.color),
    proveedor_gps: texto(datos.empresaGps),
    usuario_gps: texto(datos.usuarioGps),
    clave_gps: datos.claveGps,
  });
}

export function toItemTrailer(placaRemolque: string): DatosTrailerTramite {
  return { placa_trailer: normalizarPlaca(placaRemolque) };
}

/** Lo que Aldia ya conoce del vehículo, para no pedirlo de nuevo. */
export function datosDeFicha(ficha: FichaVehiculo): Partial<DatosSolicitudVehiculo> {
  return {
    modelo: ficha.modelo ?? '',
    clase: ficha.clase ?? '',
    marca: ficha.marca ?? '',
    linea: ficha.linea ?? '',
    carroceria: ficha.carroceria ?? '',
    color: ficha.color ?? '',
    placaRemolque: ficha.remolque,
  };
}

/** Lo que el conductor ya había escrito en un trámite. Solo incluye los campos con dato. */
export function datosDeTramite(tramite: TramiteDetalle): Partial<DatosSolicitudVehiculo> {
  const datos = (entidad: EntidadTramiteUpper): Record<string, unknown> =>
    tramite.items.find((item) => item.entidad === entidad)?.datos ?? {};
  const vehiculo = datos('VEHICULO');
  return sinVacios<Partial<DatosSolicitudVehiculo>>({
    modelo: texto(vehiculo['modelo']),
    clase: texto(vehiculo['clase_vehiculo']),
    marca: texto(vehiculo['marca']),
    linea: texto(vehiculo['clase_linea']),
    carroceria: texto(vehiculo['carroceria']),
    color: texto(vehiculo['color']),
    empresaGps: texto(vehiculo['proveedor_gps']),
    usuarioGps: texto(vehiculo['usuario_gps']),
    claveGps: texto(vehiculo['clave_gps']),
    placaRemolque: opcional(datos('TRAILER')['placa_trailer']),
  });
}

/** Fotos que ya están en el trámite. */
export function fotosDeTramite(tramite: TramiteDetalle): FotoVehiculoClave[] {
  return (Object.keys(ARCHIVO_FOTO) as FotoVehiculoClave[]).filter((clave) =>
    tramite.archivos.some(
      ({ entidad, tipo }) => entidad === ARCHIVO_FOTO[clave].entidadDetalle && tipo === ARCHIVO_FOTO[clave].tipo,
    ),
  );
}
