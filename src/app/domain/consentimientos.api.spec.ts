import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_CONFIG } from '@core/config/api.config';
import { ConsentimientosApi } from './consentimientos.api';

describe('ConsentimientosApi', () => {
  let api: ConsentimientosApi;
  let httpMock: HttpTestingController;
  const url = 'https://aldia.example/api/app/consentimientos/habeas-data';

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        ConsentimientosApi,
        {
          provide: API_CONFIG,
          useValue: {
            baseUrlAldia: 'https://aldia.example/api/',
            baseUrl3SL: 'https://3sl.example/api',
            urlCapacitaciones: 'https://3sl.example/capacitaciones'
          }
        }
      ]
    });
    api = TestBed.inject(ConsentimientosApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('debe consultar el aviso por GET y mapear la respuesta', () => {
    let aviso: unknown;
    api.obtenerHabeasData().subscribe((resultado) => (aviso = resultado));

    const request = httpMock.expectOne(url);
    expect(request.request.method).toBe('GET');
    request.flush({
      success: true,
      data: {
        id: 8,
        codigo: 'HABEAS_DATA',
        nombre: 'Tratamiento de datos',
        contenido: 'Aviso de prueba',
        version: 3
      }
    });

    expect(aviso).toEqual({
      id: 8,
      codigo: 'HABEAS_DATA',
      nombre: 'Tratamiento de datos',
      contenido: 'Aviso de prueba',
      version: 3
    });
  });

  it('debe enviar cédula y plataforma en el cuerpo POST, no en la URL', () => {
    let resultado: unknown;
    api.aceptarHabeasData({ cedula: '12345678', plataforma: 'ANDROID' })
      .subscribe((respuesta) => (resultado = respuesta));

    const request = httpMock.expectOne(url);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ cedula: '12345678', plataforma: 'ANDROID' });
    request.flush({
      success: true,
      ya_existia: false,
      aceptacion_id: 24,
      mensaje: 'Autorización registrada.'
    });

    expect(resultado).toEqual({
      success: true,
      yaExistia: false,
      aceptacionId: 24,
      mensaje: 'Autorización registrada.'
    });
  });
});
