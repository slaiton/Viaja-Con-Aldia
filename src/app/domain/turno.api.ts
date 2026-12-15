import { Injectable, Optional } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { firstValueFrom, Observable } from 'rxjs';
import { catchError, retry, timeout } from 'rxjs/operators';
import { StorageService } from '@core/services/storage.service';
import { AldiaDatabase } from '@core/offline/database';
import { SessionStore } from '@core/session/session.store';
import { CoreLoggerService } from '@core/services/core-logger.service';
import {
  RegionalItem,
  Turno,
  TurnoCreateResponse,
  TurnoDetalle,
  TurnoResponse,
  RegionalOrigenRequest,
  RegionalOrigenResponse,
  ZonaGpsResponse
} from '@core/models/turno.model';
import { REGIONALES_ALDIA } from '@domain/turno.mapper';
import { environment } from '@env/environment';

interface RawTurnoResponse {
  code?: string | number;
  data?: TurnoDetalle | string | null;
  message?: string;
}

export interface ZonasCatalogoResponse {
  status: boolean;
  data: RegionalItem[];
}

@Injectable({
  providedIn: 'root'
})
export class TurnoApi {
  private readonly baseUrlAldia = (environment.aldia.uri || 'https://api.aldialogistica.com/api/').replace(/\/+$/, '');
  private readonly baseUrl3SL = 'https://api.3slogistica.com/api';

  constructor(
    private readonly http: HttpClient,
    private readonly storage: StorageService,
    private readonly db: AldiaDatabase,
    @Optional() private readonly sessionStore?: SessionStore,
    @Optional() private readonly coreLogger?: CoreLoggerService
  ) {}

  private getPlaca(): string {
    const p = this.sessionStore?.snapshot.placa || this.storage.get<string>('placa') || localStorage.getItem('placa') || '';
    return String(p).replace(/^["']|["']$/g, '').trim();
  }

  private getToken(): string {
    const t = this.storage.get<string>('token') || localStorage.getItem('token') || '';
    return String(t).replace(/^["']|["']$/g, '').trim();
  }

  private getToken3SL(tokenParam?: string): string {
    if (tokenParam && tokenParam.trim()) {
      return tokenParam.trim();
    }
    const token3sl = this.storage.get<string>('token_3sl') || localStorage.getItem('token_3sl') || '';
    const clean3sl = String(token3sl).replace(/^["']|["']$/g, '').trim();
    if (clean3sl) {
      return clean3sl;
    }
    if (this.sessionStore?.hasAldiaSession()) {
      return '';
    }
    return this.getToken();
  }

  private getAldiaAuthHeaders(): Record<string, string> {
    return {
      'Content-Type': 'application/json; charset=utf-8',
      'user': environment.aldia.authUser || '',
      'password': environment.aldia.authPassword || ''
    };
  }

  private isServerValidationOrAuthError(err: unknown): boolean {
    if (err instanceof HttpErrorResponse) {
      return err.status >= 400 && err.status < 500;
    }
    const status = (err as { status?: number } | null)?.status;
    return typeof status === 'number' && status >= 400 && status < 500;
  }

  /**
   * Consulta el turno actual del vehículo en el backend de Aldia.
   * Utiliza firstValueFrom y persistencia local en Dexie.js.
   */
  async getTurnoActual(placaParam?: string): Promise<TurnoResponse> {
    const placa = (placaParam || this.getPlaca()).trim();
    if (!placa) {
      return { code: '204', data: null, message: 'Sin placa asignada' };
    }

    const cacheKey = `turno_actual_${placa}`;
    const headers = new HttpHeaders(this.getAldiaAuthHeaders());
    const params = new HttpParams({
      fromString: `placa=${encodeURIComponent(placa)}`
    });

    try {
      const resp = await firstValueFrom(
        this.http.get<RawTurnoResponse>(`${this.baseUrlAldia}/enturnamiento`, { headers, params }).pipe(
          timeout(10000),
          retry(1),
          catchError(async (err: unknown) => {
            this.coreLogger?.log('TURNO_API_GET_ERROR', { error: err instanceof Error ? err.message : 'Network error' });
            const cached = await this.db.getCache<TurnoResponse>(cacheKey);
            if (cached) {
              return cached;
            }
            throw err;
          })
        )
      );

      const response: TurnoResponse = {
        code: String(resp?.code || '204'),
        data: (resp?.data && typeof resp.data === 'object') ? resp.data : null,
        message: resp?.message
      };

      if (response.code === '200') {
        await this.db.setCache(cacheKey, response, 6 * 60 * 60 * 1000);
      }

      return response;
    } catch {
      return { code: '204', data: null, message: 'Sin conexión para verificar turno' };
    }
  }

  /**
   * Crea un nuevo enturnamiento. Si falla por red/timeout/5xx, encola en outbox_queue y retorna estado QUEUED.
   * Si el backend rechaza por validación o credenciales (4xx), propaga el error sin encolar.
   */
  async crearTurno(turnoData: Turno): Promise<TurnoCreateResponse> {
    const authHeaders = this.getAldiaAuthHeaders();
    const headers = new HttpHeaders(authHeaders);
    const url = `${this.baseUrlAldia}/enturnamiento`;

    try {
      const resp = await firstValueFrom(
        this.http.post<TurnoCreateResponse>(url, turnoData, { headers }).pipe(
          timeout(10000),
          retry(1)
        )
      );

      await this.db.deleteCache(`turno_actual_${turnoData.placa}`);
      return resp;
    } catch (err: unknown) {
      if (this.isServerValidationOrAuthError(err)) {
        throw err;
      }

      const errMsg = err instanceof Error ? err.message : 'Error de red';
      this.coreLogger?.log('TURNO_API_OUTBOX_QUEUED', { error: errMsg });

      await this.db.outbox_queue.add({
        endpoint: url,
        method: 'POST',
        payload: turnoData,
        headers: authHeaders,
        createdAt: Date.now(),
        status: 'PENDING',
        retryCount: 0,
        lastError: errMsg
      });

      return {
        code: 'QUEUED',
        offline: true,
        data: 'Sin conexión. Tu turno quedó guardado y se enviará automáticamente al recuperar señal.'
      };
    }
  }

  /**
   * Consulta zonas de enturnamiento disponibles en 3SL cuando hay token 3SL válido;
   * en sesión OTP Aldia o sin red, entrega el catálogo oficial REGIONALES_ALDIA.
   */
  async getZonas(nombreOrigen: string = '', tokenParam?: string): Promise<ZonasCatalogoResponse> {
    const token = this.getToken3SL(tokenParam);
    if (!token) {
      return { status: true, data: REGIONALES_ALDIA };
    }

    const cacheKey = `turnos_zonas_${(nombreOrigen || 'ALL').toUpperCase()}`;
    const cached = await this.db.getCache<RegionalItem[]>(cacheKey);
    if (cached && cached.length > 0) {
      return { status: true, data: cached };
    }

    const headers = new HttpHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`
    });

    const params = new HttpParams({
      fromString: `nombreOrigen=${encodeURIComponent(nombreOrigen)}`
    });

    try {
      const resp = await firstValueFrom(
        this.http.get<{ status?: boolean; data?: Array<{ nombre?: string }> }>(`${this.baseUrl3SL}/zonas`, { headers, params }).pipe(
          timeout(6000)
        )
      );

      const zonas: RegionalItem[] = Array.isArray(resp?.data)
        ? resp.data
            .map(z => ({ nombre: String(z?.nombre || '').trim().toUpperCase() }))
            .filter(z => z.nombre.length > 0)
        : [];

      if (zonas.length > 0) {
        await this.db.setCache(cacheKey, zonas, 6 * 60 * 60 * 1000);
        return { status: true, data: zonas };
      }
    } catch (err: unknown) {
      this.coreLogger?.log('TURNO_API_ZONAS_FALLBACK', {
        error: err instanceof Error ? err.message : 'Error consultando /zonas'
      });
    }

    return { status: true, data: REGIONALES_ALDIA };
  }

  /**
   * Determina la zona geográfica a partir de coordenadas GPS mediante 3SL cuando existe token 3SL.
   */
  // PENDIENTE-BE-ZONA: Sustituir la consulta de zona 3SL por el endpoint de backend; el login OTP no obtiene token 3SL. Mientras tanto: se consulta 3SL con token y, sin token, se devuelve null para usar el selector manual.
  // Registro: docs/ARQUITECTURA_APP_Y_FLUJOS.md, sección "Pendientes y brechas conocidas".
  async getZonaGps(lat: number, lon: number, tokenParam?: string): Promise<ZonaGpsResponse | null> {
    const token = this.getToken3SL(tokenParam);
    if (!token) {
      return null;
    }

    const headers = new HttpHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`
    });

    const params = new HttpParams({
      fromString: `latitud=${lat}&longitud=${lon}`
    });

    return firstValueFrom(
      this.http.get<ZonaGpsResponse>(`${this.baseUrl3SL}/zonas/gps`, { headers, params }).pipe(
        timeout(6000)
      )
    );
  }

  getRegionalOrigenAldia(latitud: number, longitud: number): Observable<RegionalOrigenResponse> {
    const payload: RegionalOrigenRequest = { latitud, longitud };
    return this.http.post<RegionalOrigenResponse>(
      `${this.baseUrlAldia}/app/conductor/regional-origen`,
      payload
    );
  }
}
