import { Inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

import { API_CONFIG, ApiConfig } from '@core/config/api.config';

import {
  DocumentoConsentimiento,
  AceptarConsentimientoRequest,
  AceptarConsentimientoResult,
  AceptarCondicionesGeneralesRequest,
} from './consentimiento.model';

import {
  DocumentoConsentimientoDto,
  AceptarConsentimientoRequestDto,
  AceptarConsentimientoResponseDto,
  AceptarCondicionesGeneralesRequestDto,
  AceptarCondicionesGeneralesResponseDto,
} from './consentimiento.dto';

import { ConsentimientoMapper } from './consentimiento.mapper';

@Injectable({
  providedIn: 'root',
})
export class ConsentimientosApi {
  constructor(
    private readonly http: HttpClient,
    @Inject(API_CONFIG) private readonly apiConfig: ApiConfig,
  ) {}

  private get baseUrl(): string {
    return this.apiConfig.baseUrlAldia.replace(/\/+$/, '');
  }

  obtenerHabeasData(): Observable<DocumentoConsentimiento> {
    return this.http
      .get<DocumentoConsentimientoDto>(
        `${this.baseUrl}/app/consentimientos/habeas-data`,
      )
      .pipe(
        map((response) =>
          ConsentimientoMapper.mapDocumentoConsentimientoDto(response),
        ),
      );
  }

  aceptarHabeasData(
    payload: AceptarConsentimientoRequest,
  ): Observable<AceptarConsentimientoResult> {
    const request: AceptarConsentimientoRequestDto = {
      cedula: payload.cedula,
      plataforma: payload.plataforma,
    };

    return this.http
      .post<AceptarConsentimientoResponseDto>(
        `${this.baseUrl}/app/consentimientos/habeas-data`,
        request,
      )
      .pipe(
        map((response) =>
          ConsentimientoMapper.mapAceptarConsentimientoDto(response),
        ),
      );
  }

  obtenerCondicionesGenerales(): Observable<DocumentoConsentimiento> {
    return this.http
        .get<DocumentoConsentimientoDto>(
          `${this.baseUrl}/app/consentimientos/condiciones-generales`,
        )
        .pipe(
          map((response) =>
            ConsentimientoMapper.mapDocumentoCondicionesGeneralesDto(response),
          ),
        );
  }

  aceptarCondicionesGenerales(
    payload: AceptarCondicionesGeneralesRequest,
  ): Observable<AceptarConsentimientoResult> {
    const request: AceptarCondicionesGeneralesRequestDto = {
        ...(payload.plataforma ? { plataforma: payload.plataforma } : {}),
    };

    return this.http
        .post<AceptarCondicionesGeneralesResponseDto>(
          `${this.baseUrl}/app/consentimientos/condiciones-generales`,
          request,
        )
        .pipe(
          map((response) =>
            ConsentimientoMapper.mapAceptarCondicionesGeneralesDto(response),
          ),
        );
  }
}
