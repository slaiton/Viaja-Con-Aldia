import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_CONFIG } from '@core/config/api.config';
import { AuthConductorApi } from './auth-conductor.api';

describe('AuthConductorApi', () => {
  const base = 'https://aldia.example/api/app/conductor';
  let api: AuthConductorApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        AuthConductorApi,
        {
          provide: API_CONFIG,
          useValue: { baseUrlAldia: 'https://aldia.example/api/', baseUrl3SL: 'https://3sl.example/api', urlCapacitaciones: '' }
        }
      ]
    });
    api = TestBed.inject(AuthConductorApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('al pedir el código avisa que admite registros pendientes', () => {
    api.solicitarCodigo(' 1000000001 ', ' abc123 ').subscribe();
    const { request } = http.expectOne(`${base}/login`);
    expect(request.method).toBe('POST');
    expect(request.body).toEqual({ cedula: '1000000001', placa: 'ABC123', admite_registro: true });
  });

  it('al verificar envía la misma marca y omite los datos del teléfono que no tiene', () => {
    api.verificarCodigo({ cedula: '1000000001', placa: 'abc123', codigo: ' 123456 ', plataforma: 'android' }).subscribe();
    const { request } = http.expectOne(`${base}/login/verificar`);
    expect(request.method).toBe('POST');
    expect(request.body).toEqual({
      cedula: '1000000001',
      placa: 'ABC123',
      codigo: '123456',
      admite_registro: true,
      plataforma: 'android'
    });
  });
});
