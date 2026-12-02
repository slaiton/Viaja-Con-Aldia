import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { EMPTY, Observable, firstValueFrom, throwError } from 'rxjs';
import { catchError, retry, shareReplay, tap, timeout } from 'rxjs/operators';
import { StorageService } from '@core/services/storage.service';
import { AldiaDatabase } from '@core/offline/database';
import { Conductor, Conductor3SL, RespuestaIngresos3SL, mapearConductor3SL } from '@core/models/conductor.model';
import { SessionStore } from '@core/session/session.store';
import { AuthConductorApi } from '@domain/auth-conductor.api';
import { CoreLoggerService } from '@core/services/core-logger.service';

@Injectable({
  providedIn: 'root'
})
export class ConductorApi {
  private readonly baseUrl3SL = 'https://api.3slogistica.com/api';
  private readonly baseUrlAldia = 'https://api.aldialogistica.com/api';

  // Caché en memoria y deduplicación de peticiones concurrentes
  private inFlightRequest$: Observable<Conductor> | null = null;
  private inFlightAldiaPromise: Promise<Conductor> | null = null;
  private inFlightCredentialsKey: string | null = null;
  private cachedConductor: Conductor | null = null;

  constructor(
    private http: HttpClient,
    private storage: StorageService,
    private db: AldiaDatabase,
    private sessionStore: SessionStore,
    private authConductorApi: AuthConductorApi,
    private coreLogger: CoreLoggerService
  ) {}

  /**
   * Obtiene la cédula activa desde StorageService o localStorage.
   */
  private getCedulaActiva(): string {
    const cedula = this.storage.get<string>('conductor') || localStorage.getItem('conductor') || '';
    return String(cedula).replace(/^["']|["']$/g, '').trim();
  }

  /**
   * Obtiene la placa activa desde StorageService o localStorage.
   */
  private getPlacaActiva(): string {
    const placa = this.storage.get<string>('placa') || localStorage.getItem('placa') || '';
    return String(placa).replace(/^["']|["']$/g, '').trim();
  }

  /**
   * Obtiene el token activo de autenticación 3SL.
   */
  private getTokenActivo(): string {
    const token = this.storage.get<string>('token') || localStorage.getItem('token') || '';
    return String(token).replace(/^["']|["']$/g, '').trim();
  }

  /**
   * Obtiene el perfil completo del Conductor.
   * Si existe sesión activa en Aldia-Backend, consulta GET /app/conductor/yo.
   * Si es sesión legacy, consulta 3SL con deduplicación y caché en Dexie.js.
   */
  async getPerfilConductor(
    cedulaParam?: string,
    placaParam?: string,
    tokenParam?: string,
    forceRefresh: boolean = false
  ): Promise<Conductor> {
    const cedula = (cedulaParam || this.getCedulaActiva()).trim();
    const placa = (placaParam || this.getPlacaActiva()).trim();

    if (this.sessionStore.isRegistroSession()) {
      return firstValueFrom(EMPTY, { defaultValue: null as unknown as Conductor });
    }

    if (this.sessionStore.hasAldiaSession()) {
      return this.getPerfilConductorAldia(cedula, placa, forceRefresh);
    }

    const token = (tokenParam || this.getTokenActivo()).trim();
    if (!token || !cedula || !placa) {
      return firstValueFrom(EMPTY, { defaultValue: null as unknown as Conductor });
    }
    const cacheKey = `conductor_perfil_${cedula}_${placa}`;

    // Si ya tenemos en memoria y no se fuerza refresco
    if (!forceRefresh && this.cachedConductor && this.inFlightCredentialsKey === cacheKey) {
      return this.cachedConductor;
    }

    // Si ya hay una petición HTTP en curso para las mismas credenciales, reutilizamos el Observable
    if (!forceRefresh && this.inFlightRequest$ && this.inFlightCredentialsKey === cacheKey) {
      return firstValueFrom(this.inFlightRequest$);
    }

    const params = new HttpParams({
      fromString: `cedula=${encodeURIComponent(cedula)}&placa=${encodeURIComponent(placa)}`
    });

    const headers = new HttpHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`
    });

    this.inFlightCredentialsKey = cacheKey;

    this.inFlightRequest$ = this.http.get<RespuestaIngresos3SL>(`${this.baseUrl3SL}/ingresos`, { headers, params }).pipe(
      timeout(10000),
      retry(1),
      tap(async (resp) => {
        if (resp && resp.data && resp.data.length > 0) {
          const raw = resp.data[0];
          const conductor = mapearConductor3SL(raw);
          this.cachedConductor = conductor;
          // Guardar en Dexie con TTL de 24 horas (86,400,000 ms)
          await this.db.setCache(cacheKey, conductor, 24 * 60 * 60 * 1000);
        }
      }),
      catchError(async (err) => {
        this.coreLogger.log('CONDUCTOR_API_3SL_FETCH_ERROR', { error: err?.message });
        const cached = await this.db.getCache<Conductor>(cacheKey);
        if (cached) {
          this.cachedConductor = cached;
          return { status: true, data: [cached.raw3sl as Conductor3SL] } as RespuestaIngresos3SL;
        }
        throw err;
      }),
      shareReplay(1)
    ) as unknown as Observable<Conductor>;

    try {
      const response: any = await firstValueFrom(this.inFlightRequest$);
      if (response && response.data && response.data.length > 0) {
        return mapearConductor3SL(response.data[0]);
      }
      if (this.cachedConductor) {
        return this.cachedConductor;
      }
      throw new Error('No se encontraron datos del conductor en 3SL ni en la base local.');
    } finally {
      this.inFlightRequest$ = null;
    }
  }

  /**
   * Consulta el perfil de conductor vía GET /api/app/conductor/yo de Aldia-Backend.
   */
  private async getPerfilConductorAldia(
    cedula: string,
    placa: string,
    forceRefresh: boolean
  ): Promise<Conductor> {
    const cacheKey = `conductor_perfil_aldia_${cedula}_${placa}`;

    if (!forceRefresh && this.cachedConductor && this.inFlightCredentialsKey === cacheKey) {
      return this.cachedConductor;
    }

    if (!forceRefresh && this.inFlightAldiaPromise && this.inFlightCredentialsKey === cacheKey) {
      return this.inFlightAldiaPromise;
    }

    this.inFlightCredentialsKey = cacheKey;
    const promise = this.fetchPerfilConductorAldia(cedula, placa, cacheKey);
    this.inFlightAldiaPromise = promise;
    try {
      return await promise;
    } finally {
      if (this.inFlightAldiaPromise === promise) {
        this.inFlightAldiaPromise = null;
      }
    }
  }

  private async fetchPerfilConductorAldia(
    cedula: string,
    placa: string,
    cacheKey: string
  ): Promise<Conductor> {
    try {
      const resp = await firstValueFrom(
        this.authConductorApi.obtenerPerfil().pipe(
          timeout(10000),
          retry(1)
        )
      );

      if (resp && resp.success && resp.data) {
        const yo = resp.data;
        const fullName = (yo.conductor?.nombre || '').trim();
        const parts = fullName.split(/\s+/).filter(Boolean);
        const nombres = parts.length > 2 ? parts.slice(0, parts.length - 2).join(' ') : (parts[0] || fullName);
        const apell1 = parts.length > 2 ? parts[parts.length - 2] : (parts[1] || '');
        const apell2 = parts.length > 2 ? parts[parts.length - 1] : '';

        const raw3sl: Conductor3SL = {
          codigoTercerox: yo.conductor?.documento || cedula,
          nombreTercerox: nombres,
          apell1Tercerox: apell1,
          apell2Tercerox: apell2,
          emailxTercerox: yo.conductor?.correo || undefined,
          movilxTercerox: yo.conductor?.celular || undefined,
          direccTercerox: undefined,
          fechaxNacimien: undefined,
          ciudadCreacion: undefined,
          numeroPlacaxxx: yo.vehiculo_actual?.placa || placa,
          numeroEstadoxx: 'ACTIVO'
        };

        const conductor: Conductor = {
          cedula: raw3sl.codigoTercerox,
          nombres,
          apellidos: `${apell1} ${apell2}`.trim(),
          nombreCompleto: fullName,
          correo: raw3sl.emailxTercerox || '',
          celular: raw3sl.movilxTercerox || '',
          direccion: '',
          fechaNacimiento: '',
          ciudad: '',
          placa: raw3sl.numeroPlacaxxx || placa,
          estado: 'ACTIVO',
          raw3sl
        };

        this.cachedConductor = conductor;
        this.inFlightCredentialsKey = cacheKey;
        await this.db.setCache(cacheKey, conductor, 24 * 60 * 60 * 1000);
        return conductor;
      }
    } catch (err: any) {
      this.coreLogger.log('CONDUCTOR_API_YO_FETCH_ERROR', { error: err?.message });
      const cached = await this.db.getCache<Conductor>(cacheKey);
      if (cached) {
        this.cachedConductor = cached;
        return cached;
      }
    }

    if (this.cachedConductor) {
      return this.cachedConductor;
    }

    const fallbackRaw: Conductor3SL = {
      codigoTercerox: cedula,
      nombreTercerox: this.sessionStore.snapshot.nombreConductor || 'Conductor',
      apell1Tercerox: '',
      apell2Tercerox: '',
      numeroPlacaxxx: placa,
      numeroEstadoxx: 'ACTIVO'
    };
    return mapearConductor3SL(fallbackRaw);
  }

  /**
   * Retorna el sobre crudo { data: [Conductor3SL] } requerido por el código legado
   * de HomePage y AppComponent, beneficiándose de la deduplicación y la caché Dexie.
   */
  async getEnvelope3SL(
    cedulaParam?: string,
    placaParam?: string,
    tokenParam?: string,
    forceRefresh: boolean = false
  ): Promise<{ data: Conductor3SL[] }> {
    const conductor = await this.getPerfilConductor(cedulaParam, placaParam, tokenParam, forceRefresh);
    if (!conductor) {
      return { data: [] };
    }
    const raw = conductor.raw3sl || {
      codigoTercerox: conductor.cedula,
      nombreTercerox: conductor.nombres,
      apell1Tercerox: conductor.apellidos.split(' ')[0] || '',
      apell2Tercerox: conductor.apellidos.split(' ')[1] || '',
      emailxTercerox: conductor.correo,
      movilxTercerox: conductor.celular,
      direccTercerox: conductor.direccion,
      fechaxNacimien: conductor.fechaNacimiento,
      ciudadCreacion: conductor.ciudad,
      numeroPlacaxxx: conductor.placa,
      numeroEstadoxx: conductor.estado
    };
    return { data: [raw] };
  }

  /**
   * Obtiene la foto de perfil del conductor desde el backend de Aldia con respaldo en Dexie.
   */
  async getFotoPerfil(cedulaParam?: string): Promise<string | null> {
    const cedula = (cedulaParam || this.getCedulaActiva()).trim();
    if (!cedula) return null;

    const cacheKey = `foto_conductor_${cedula}`;
    const fotoCache = await this.db.getCache<string>(cacheKey);
    if (fotoCache) {
      return fotoCache;
    }

    const headers = new HttpHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'user': 'USUSEGINT',
      'password': '12249'
    });

    const params = new HttpParams({
      fromString: `codigo=${encodeURIComponent(cedula)}&tipo=fotoperfil&tipoRegistro=conductor`
    });

    try {
      const resp: any = await firstValueFrom(
        this.http.get<any>(`${this.baseUrlAldia}/documento`, { headers, params }).pipe(
          timeout(8000),
          retry(1),
          catchError(() => throwError(() => new Error('Error consultando foto de perfil')))
        )
      );

      if (resp && resp.code !== '204' && resp.data && resp.data.fotoperfil) {
        const foto = resp.data.fotoperfil;
        await this.db.setCache(cacheKey, foto, 7 * 24 * 60 * 60 * 1000); // 7 días TTL
        return foto;
      }
      return null;
    } catch {
      return null;
    }
  }

  /**
   * Limpia la caché en memoria para forzar actualización fresca del conductor.
   */
  clearMemoryCache(): void {
    this.cachedConductor = null;
    this.inFlightRequest$ = null;
    this.inFlightAldiaPromise = null;
    this.inFlightCredentialsKey = null;
  }
}
