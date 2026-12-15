import { HttpClient } from '@angular/common/http';
import { Inject, Injectable } from '@angular/core';
import { Observable, throwError, timer } from 'rxjs';
import { RetryConfig, map, retry, tap, timeout } from 'rxjs/operators';
import { API_CONFIG, ApiConfig } from '@core/config/api.config';
import { FichaVehiculo, ResultadoValidacion, VehiculoListItem } from '@core/models/vehiculo.model';
import { AldiaDatabase } from '@core/offline/database';
import { SessionStore } from '@core/session/session.store';
import { normalizarPlaca } from '@shared/validators/placa';
import { esPasajero } from './vehiculo-error.mapper';
import {
  FichaVehiculoDto,
  RespuestaAldia,
  ValidacionVehiculoDto,
  VehiculoActualDto,
  VehiculoConductorDto,
  VehiculoRetiradoDto,
} from './vehiculo.dto';
import { toFichaVehiculo, toResultadoValidacion, toVehiculosLista } from './vehiculo.mapper';

const ESPERA_CONSULTA_MS = 10_000;
/** Validar espera a que salga el WhatsApp, por eso es más larga. */
const ESPERA_ACCION_MS = 30_000;
const PAUSA_REINTENTO_MS = 500;
const VIGENCIA_LISTA_MS = 24 * 60 * 60 * 1000;

/** Las consultas admiten un reintento; las acciones, ninguno: repetirlas puede gastar un código. */
const REINTENTO_CONSULTA: RetryConfig = {
  count: 1,
  delay: (error: unknown) => (esPasajero(error) ? timer(PAUSA_REINTENTO_MS) : throwError(() => error)),
};

/**
 * Vehículos del conductor en el backend de Aldia. La cédula sale del token: ninguna petición la envía.
 * El Bearer y la renovación de la sesión los pone AuthInterceptor.
 * La placa va en la ruta de la ficha y de quitar, así que las URL de esta API no se registran en logs.
 */
@Injectable({ providedIn: 'root' })
export class MisVehiculosApi {
  constructor(
    private readonly http: HttpClient,
    @Inject(API_CONFIG) private readonly config: ApiConfig,
    private readonly db: AldiaDatabase,
    private readonly session: SessionStore,
  ) {}

  listar(): Observable<VehiculoListItem[]> {
    const clave = this.claveLista();
    return this.http.get<RespuestaAldia<VehiculoConductorDto[]>>(`${this.conductor}/vehiculos`).pipe(
      timeout(ESPERA_CONSULTA_MS),
      retry(REINTENTO_CONSULTA),
      map(({ data }) => toVehiculosLista(data)),
      tap((vehiculos) => void this.db.setCache(clave, vehiculos, VIGENCIA_LISTA_MS)),
    );
  }

  /** Última lista recibida, para mostrarla sin conexión; null si no hay. */
  listaGuardada(): Promise<VehiculoListItem[] | null> {
    return this.db.getCache<VehiculoListItem[]>(this.claveLista());
  }

  /**
   * Ficha de un vehículo. Responde VEHICULO_NO_ENCONTRADO si Aldia no lo tiene.
   * Comparte con validar un límite de 10 por minuto: se llama cuando el conductor confirma la placa.
   */
  consultarFicha(placa: string): Observable<FichaVehiculo> {
    return this.http
      .get<RespuestaAldia<FichaVehiculoDto>>(`${this.base}/app/vehiculos/${this.enRuta(placa)}`)
      .pipe(
        timeout(ESPERA_CONSULTA_MS),
        retry(REINTENTO_CONSULTA),
        map(({ data }) => toFichaVehiculo(data)),
      );
  }

  /**
   * Agrega el vehículo, envía el código al propietario si lo tiene otro conductor, o abre la solicitud si
   * no existe en Aldia. También sirve para reenviar el código y para autorizar el uso de uno de la lista.
   */
  validar(placa: string): Observable<ResultadoValidacion> {
    return this.http
      .post<RespuestaAldia<ValidacionVehiculoDto>>(`${this.conductor}/vehiculos/validar`, {
        placa: normalizarPlaca(placa),
      })
      .pipe(
        timeout(ESPERA_ACCION_MS),
        map(({ data }) => toResultadoValidacion(data)),
      );
  }

  /** Código correcto: agrega el vehículo sin solicitud y permite usarlo el resto del día. */
  validarCodigo(placa: string, codigo: string): Observable<ResultadoValidacion> {
    return this.http
      .post<RespuestaAldia<ValidacionVehiculoDto>>(`${this.conductor}/vehiculos/validar/codigo`, {
        placa: normalizarPlaca(placa),
        codigo,
      })
      .pipe(
        timeout(ESPERA_ACCION_MS),
        map(({ data }) => toResultadoValidacion(data)),
      );
  }

  /** Saca el vehículo de la lista. Si tiene una solicitud abierta, el backend la cancela. */
  quitar(placa: string): Observable<void> {
    return this.http
      .delete<RespuestaAldia<VehiculoRetiradoDto>>(`${this.conductor}/vehiculos/${this.enRuta(placa)}`)
      .pipe(
        timeout(ESPERA_ACCION_MS),
        map(() => undefined),
      );
  }

  /**
   * Deja el vehículo como el actual y devuelve su placa. La sesión del conductor sigue abierta; si otra
   * persona lo tenía en uso, a esa persona se le cierra. Responde CODIGO_PROPIETARIO_REQUERIDO si falta
   * el código de hoy.
   */
  usar(placa: string): Observable<string> {
    const limpia = normalizarPlaca(placa);
    return this.http
      .post<RespuestaAldia<VehiculoActualDto>>(`${this.conductor}/vehiculo-actual`, { placa: limpia })
      .pipe(
        timeout(ESPERA_ACCION_MS),
        map((respuesta) => respuesta.data?.placa || limpia),
      );
  }

  private get base(): string {
    return this.config.baseUrlAldia.replace(/\/+$/, '');
  }

  private get conductor(): string {
    return `${this.base}/app/conductor`;
  }

  private enRuta(placa: string): string {
    return encodeURIComponent(normalizarPlaca(placa));
  }

  private claveLista(): string {
    return `mis_vehiculos_${this.session.getCedulaConductor()}`;
  }
}
