import { Inject, Injectable } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { firstValueFrom, throwError, timer } from 'rxjs';
import { timeout, retry } from 'rxjs/operators';
import { API_CONFIG, ApiConfig } from '@core/config/api.config';
import { PlatformNetworkService } from '@core/platform/network-platform.service';
import { environment } from '@env/environment';
import { AldiaDatabase } from '@core/offline/database';
import { mapearPreguntasPreoperacional } from '@domain/preoperacional.mapper';
import {
  PreguntaPreoperacional,
  PreguntasApiResponse,
  PreguntasPreoperacionalResult,
  PreoperacionalPayload,
  PreoperacionalSubmitResult
} from '@core/models/preoperacional.model';

interface SubmitApiResponse {
  status?: boolean;
  data?: unknown;
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class PreoperacionalApi {
  private readonly baseUrl: string;
  private readonly cacheKeyBase = 'preoperacional_preguntas_activo';

  constructor(
    private http: HttpClient,
    private db: AldiaDatabase,
    private networkService: PlatformNetworkService,
    @Inject(API_CONFIG) apiConfig: ApiConfig
  ) {
    this.baseUrl = apiConfig.baseUrlAldia.replace(/\/+$/, '');
  }

  /**
   * Genera los encabezados requeridos por Aldia aislando el client_id y client_secret.
   */
  private getAldiaHeaders(): HttpHeaders {
    return new HttpHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'X-Client-Id': environment.aldia?.client_id || '',
      'X-Client-Secret': environment.aldia?.client_secret || ''
    });
  }

  private normalizarPlaca(placa?: string): string {
    return (placa || '').trim().replace(/\s+/g, '').toUpperCase();
  }

  private buildCacheKey(placaLimpia: string): string {
    return placaLimpia ? `${this.cacheKeyBase}_${placaLimpia}` : this.cacheKeyBase;
  }

  private isHttpClientError(error: unknown): error is HttpErrorResponse {
    return error instanceof HttpErrorResponse && error.status >= 400 && error.status < 500;
  }

  private extraerMensajeError(error: HttpErrorResponse, fallback: string): string {
    const body = error.error as { data?: unknown; message?: unknown } | string | null | undefined;
    if (typeof body === 'string' && body.trim().length > 0) {
      return body.trim();
    }
    if (body && typeof body === 'object') {
      if (typeof body.data === 'string' && body.data.trim().length > 0) {
        return body.data.trim();
      }
      if (typeof body.message === 'string' && body.message.trim().length > 0) {
        return body.message.trim();
      }
    }
    return fallback;
  }

  /**
   * Obtiene la lista de preguntas activas, opcionalmente filtradas por placa.
   * Utiliza primero la red con caché segmentada en Dexie (TTL 24h), o fallback local si falla la red.
   */
  async getPreguntas(placa?: string): Promise<PreguntasPreoperacionalResult> {
    const placaLimpia = this.normalizarPlaca(placa);
    const cacheKey = this.buildCacheKey(placaLimpia);

    try {
      const netStatus = await this.networkService.getStatus();

      if (netStatus.connected) {
        const url = placaLimpia
          ? `${this.baseUrl}/tercero/preoperacional/preguntas?estado=ACTIVO&vehiculo=${encodeURIComponent(placaLimpia)}`
          : `${this.baseUrl}/tercero/preoperacional/preguntas?estado=ACTIVO`;

        const response = await firstValueFrom(
          this.http.get<PreguntasApiResponse>(url, { headers: this.getAldiaHeaders() }).pipe(
            timeout(10000),
            retry({
              count: 1,
              delay: (err: unknown) => (this.isHttpClientError(err) ? throwError(() => err) : timer(300))
            })
          )
        );

        if (response && Array.isArray(response.data)) {
          const normalizadas = mapearPreguntasPreoperacional(response.data);

          if (normalizadas.length > 0) {
            await this.db.setCache(cacheKey, normalizadas, 24 * 60 * 60 * 1000);
          }

          return {
            filtrado: response.filtrado === true,
            preguntas: normalizadas
          };
        }
      }
    } catch (error: unknown) {
      if (this.isHttpClientError(error)) {
        throw new Error(
          this.extraerMensajeError(error, 'No fue posible validar el vehículo para el preoperacional.')
        );
      }
    }

    // Fallback: Recuperar preguntas cacheadas en Dexie solo ante fallo de red o sin conexión
    const cached = await this.db.getCache<PreguntaPreoperacional[]>(cacheKey);
    if (cached && cached.length > 0) {
      return {
        filtrado: Boolean(placaLimpia),
        preguntas: cached
      };
    }

    return {
      filtrado: false,
      preguntas: []
    };
  }

  /**
   * Envía el formulario de preoperacional.
   * Si no hay red o si la petición falla por timeout, encola la transacción en outbox_queue.
   */
  async enviarPreoperacional(payload: PreoperacionalPayload): Promise<PreoperacionalSubmitResult> {
    const endpoint = `${this.baseUrl}/tercero/preoperacional`;
    const safeHeaders: Record<string, string> = {
      'Content-Type': 'application/json; charset=utf-8'
    };

    try {
      const netStatus = await this.networkService.getStatus();

      if (netStatus.connected) {
        const response = await firstValueFrom(
          this.http.post<SubmitApiResponse>(endpoint, payload, { headers: this.getAldiaHeaders() }).pipe(
            timeout(15000)
          )
        );

        if (response?.status === false) {
          return {
            success: false,
            offline: false,
            message:
              typeof response.message === 'string' && response.message.trim().length > 0
                ? response.message
                : 'El servidor rechazó el registro preoperacional.'
          };
        }

        return {
          success: true,
          offline: false,
          message: typeof response?.data === 'string' ? response.data : 'Inspección enviada exitosamente a Aldía.',
          data: response
        };
      }
    } catch (error: unknown) {
      if (this.isHttpClientError(error)) {
        return {
          success: false,
          offline: false,
          message: this.extraerMensajeError(error, 'El servidor rechazó el registro preoperacional.')
        };
      }
    }

    // Modo Offline o Falla de Red: Encolar en Dexie outbox_queue sin credenciales
    try {
      await this.db.outbox_queue.add({
        endpoint,
        method: 'POST',
        payload,
        headers: safeHeaders,
        createdAt: Date.now(),
        status: 'PENDING',
        retryCount: 0,
        lastError: 'Guardado offline por interrupción de señal'
      });

      return {
        success: true,
        offline: true,
        message: 'Inspección guardada localmente en tu dispositivo. Se enviará de forma automática al recuperar señal.'
      };
    } catch {
      return {
        success: false,
        offline: true,
        message: 'No fue posible guardar la inspección localmente. Por favor reintenta.'
      };
    }
  }
}

