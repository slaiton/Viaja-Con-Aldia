import { Injectable, Optional } from '@angular/core';
import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { firstValueFrom, throwError } from 'rxjs';
import { catchError, retry, timeout } from 'rxjs/operators';
import { StorageService } from '@core/services/storage.service';
import { AldiaDatabase } from '@core/offline/database';
import { DocumentoItem, DocumentoValidacionResponse } from '@core/models/documento.model';
import { ResultadoConsultaPlaca, VehiculoPlacaDto } from '@core/models/vehiculo.model';
import { SessionStore } from '@core/session/session.store';
import { CoreLoggerService } from '@core/services/core-logger.service';

const HTTP_SOLICITUD_INVALIDA = 400;
const HTTP_NO_AUTORIZADO = 401;
const HTTP_NO_ENCONTRADO = 404;

/** Forma común de las respuestas de lista de 3SL: { status, data: [...] }. */
interface RespuestaLista3sl<T> {
  status?: boolean;
  data?: T[];
}

@Injectable({
  providedIn: 'root'
})
export class VehiculoApi {
  private readonly baseUrl3SL = 'https://api.3slogistica.com/api';
  private readonly baseUrlAldia = 'https://api.aldialogistica.com/api';

  constructor(
    private http: HttpClient,
    private storage: StorageService,
    private db: AldiaDatabase,
    @Optional() private sessionStore?: SessionStore,
    @Optional() private coreLogger?: CoreLoggerService
  ) {}

  private getCedula(): string {
    const c = this.storage.get<string>('conductor') || localStorage.getItem('conductor') || '';
    return String(c).replace(/^[\"']|[\"']$/g, '').trim();
  }

  private getPlaca(): string {
    const p = this.storage.get<string>('placa') || localStorage.getItem('placa') || '';
    return String(p).replace(/^[\"']|[\"']$/g, '').trim();
  }

  private getToken(): string {
    const t = this.storage.get<string>('token') || localStorage.getItem('token') || '';
    return String(t).replace(/^[\"']|[\"']$/g, '').trim();
  }

  // ─── Métodos pre-existentes ───────────────────────────────────────────────

  /**
   * Consulta el estado de vigencia de los documentos del vehículo y conductor ante 3SL.
   * Utiliza firstValueFrom y caché offline en Dexie.js.
   */
  async validateFechasDocumentos(
    cedulaParam?: string,
    placaParam?: string,
    tokenParam?: string
  ): Promise<DocumentoValidacionResponse> {
    if (this.sessionStore?.hasAldiaSession()) {
      return { status: true, docs: [] };
    }

    const cedula = (cedulaParam || this.getCedula()).trim();
    const placa = (placaParam || this.getPlaca()).trim();
    const token = (tokenParam || this.getToken()).trim();

    const cacheKey = `docs_fechas_${cedula}_${placa}`;

    const headers = new HttpHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`
    });

    const params = new HttpParams({
      fromString: `cedula=${encodeURIComponent(cedula)}&placa=${encodeURIComponent(placa)}`
    });

    try {
      const resp: any = await firstValueFrom(
        this.http.get<any>(`${this.baseUrl3SL}/document/validate`, { headers, params }).pipe(
          timeout(10000),
          retry(1),
          catchError(async (err) => {
            this.coreLogger?.log('VEHICULO_API_DOC_VALIDATE_ERROR', { error: err?.message });
            const cached = await this.db.getCache<DocumentoValidacionResponse>(cacheKey);
            if (cached) {
              return cached;
            }
            if (err?.status === 401 || this.sessionStore?.hasAldiaSession()) {
              return { status: true, docs: [] } as DocumentoValidacionResponse;
            }
            throw err;
          })
        )
      );

      // Normalizar estructura de documentos
      const docsVencidos: DocumentoItem[] = [];
      let statusDoc = true;

      if (resp && resp.status === false && resp.data) {
        statusDoc = false;
        if (Array.isArray(resp.data.vehiculo)) {
          for (const item of resp.data.vehiculo) {
            docsVencidos.push({
              nombre: item.nombre,
              fecha: item.fecha,
              vencido: true
            });
          }
        }
        if (Array.isArray(resp.data.conductor)) {
          for (const item of resp.data.conductor) {
            docsVencidos.push({
              nombre: item.nombre,
              fecha: item.fecha,
              vencido: true
            });
          }
        }
      }

      const resultado: DocumentoValidacionResponse = {
        status: statusDoc,
        docs: docsVencidos,
        data: resp.data
      };

      // Guardar en Dexie con TTL de 12 horas
      await this.db.setCache(cacheKey, resultado, 12 * 60 * 60 * 1000);

      return resultado;
    } catch {
      return { status: true, docs: [] };
    }
  }

  /**
   * Consulta capacitaciones pendientes del conductor en 3SL.
   */
  async getCapacitacionesPendientes(cedulaParam?: string, tokenParam?: string): Promise<any[]> {
    const cedula = (cedulaParam || this.getCedula()).trim();
    const token = (tokenParam || this.getToken()).trim();

    const headers = new HttpHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Accept': 'application/json',
      'Authorization': `Bearer ${token}`
    });

    const params = new HttpParams({
      fromString: `lecturas=1&cedula=${encodeURIComponent(cedula)}`
    });

    try {
      const resp: any = await firstValueFrom(
        this.http.get<any[]>(`${this.baseUrl3SL}/capacitaciones`, { headers, params }).pipe(
          timeout(8000),
          catchError(() => throwError(() => new Error('Error consultando capacitaciones')))
        )
      );
      return Array.isArray(resp) ? resp : [];
    } catch {
      return [];
    }
  }

  /**
   * Envía el formulario preoperacional al backend de Aldia con soporte de encolamiento offline si falla la conexión.
   */
  async postPreoperacional(payload: any): Promise<any> {
    const headers = new HttpHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'user': 'USUSEGINT',
      'password': '12249'
    });

    const url = `${this.baseUrlAldia}/tercero/preoperacional`;

    try {
      return await firstValueFrom(
        this.http.post(url, payload, { headers }).pipe(
          timeout(10000),
          retry(1)
        )
      );
    } catch (err: any) {
      console.warn('[VehiculoApi] Falla al enviar preoperacional. Encolando en outbox_queue...', err);
      await this.db.outbox_queue.add({
        endpoint: url,
        method: 'POST',
        payload,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'user': 'USUSEGINT',
          'password': '12249'
        },
        createdAt: Date.now(),
        status: 'PENDING',
        retryCount: 0,
        lastError: err?.message || 'Error de conexión'
      });
      throw err;
    }
  }

  /**
   * Consulta un vehículo por placa (GET /api/vehiculo?placa=) y distingue si la placa
   * existe, si no existe (respuesta sin datos, 404, o 400 con { status: false }, que es lo que
   * responde 3SL ante una placa inexistente) o si no se pudo consultar
   * (sin conexión, tiempo de espera, error del servidor o 401).
   * Usa caché en Dexie (TTL 30 min) para evitar demoras repetidas de 3SL al navegar.
   */
  async consultarVehiculoPorPlaca(placa: string): Promise<ResultadoConsultaPlaca> {
    const cleanPlaca = (placa || '').trim().toUpperCase();
    if (!cleanPlaca) {
      return { estado: 'no-existe' };
    }

    const cacheKey = `vehiculo_data_${cleanPlaca}`;
    const cached = await this.db.getCache<VehiculoPlacaDto>(cacheKey);
    if (cached) {
      return { estado: 'encontrado', datos: cached };
    }

    const headers = new HttpHeaders({
      'Content-Type': 'application/json; charset=utf-8',
      'Accept': 'application/json'
    });

    const params = new HttpParams({
      fromString: `placa=${encodeURIComponent(cleanPlaca)}`
    });

    try {
      const resp = await firstValueFrom(
        this.http.get<RespuestaLista3sl<VehiculoPlacaDto>>(`${this.baseUrl3SL}/vehiculo`, { headers, params }).pipe(
          timeout(5000)
        )
      );
      const datos = (resp?.status && Array.isArray(resp.data) && resp.data.length) ? resp.data[0] : null;
      if (!datos) {
        return { estado: 'no-existe' };
      }
      await this.db.setCache(cacheKey, datos, 30 * 60 * 1000);
      return { estado: 'encontrado', datos };
    } catch (err: unknown) {
      const status = err instanceof HttpErrorResponse ? err.status : 0;
      const cuerpo = err instanceof HttpErrorResponse ? (err.error as RespuestaLista3sl<unknown> | null) : null;
      const placaInexistente = status === HTTP_SOLICITUD_INVALIDA && cuerpo?.status === false;
      if (status === HTTP_NO_ENCONTRADO || placaInexistente) {
        return { estado: 'no-existe' };
      }
      return { estado: 'error', noAutorizado: status === HTTP_NO_AUTORIZADO };
    }
  }

  /**
   * Obtiene los datos completos de un vehículo por placa (GET /api/vehiculo?placa=).
   * Devuelve null si la placa no existe o no se pudo consultar; lanza el error solo ante un 401.
   */
  async getDataVehiculoPorPlaca(placa: string): Promise<any | null> {
    const resultado = await this.consultarVehiculoPorPlaca(placa);
    if (resultado.estado === 'encontrado') {
      return resultado.datos;
    }
    if (resultado.estado === 'error' && resultado.noAutorizado) {
      throw new HttpErrorResponse({ status: HTTP_NO_AUTORIZADO });
    }
    return null;
  }
}
