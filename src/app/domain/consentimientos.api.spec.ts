import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_CONFIG } from '@core/config/api.config';
import { ConsentimientosApi } from './consentimientos.api';

describe('ConsentimientosApi', () => {
  let api: ConsentimientosApi;
  let httpMock: HttpTestingController;
  const url = 'https://aldia.example/api/app/consentimientos/habeas-data';
  const termsUrl = 'https://aldia.example/api/app/consentimientos/condiciones-generales';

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

  it('debe propagar los errores HTTP al consultar el aviso', () => {
    let error: unknown;
    api.obtenerHabeasData().subscribe({ error: (respuesta) => (error = respuesta) });

    httpMock.expectOne(url).flush('Servicio no disponible', {
      status: 503,
      statusText: 'Service Unavailable'
    });

    expect(error).toEqual(jasmine.objectContaining({ status: 503 }));
  });

  it('debe propagar los errores HTTP al registrar la aceptación', () => {
    let error: unknown;
    api.aceptarHabeasData({ cedula: '12345678' })
      .subscribe({ error: (respuesta) => (error = respuesta) });

    httpMock.expectOne(url).flush('Servicio no disponible', {
      status: 503,
      statusText: 'Service Unavailable'
    });

    expect(error).toEqual(jasmine.objectContaining({ status: 503 }));
  });

  it('debe propagar el error si el backend devuelve una respuesta incompleta', () => {
    let error: unknown;
    api.obtenerHabeasData().subscribe({ error: (respuesta) => (error = respuesta) });

    httpMock.expectOne(url).flush({ success: true });

    expect(error).toEqual(jasmine.any(Error));
  });

  it('debe consultar Términos y Condiciones por GET', () => {
    let documento: unknown;
    api.obtenerCondicionesGenerales().subscribe((resultado) => (documento = resultado));

    const request = httpMock.expectOne(termsUrl);
    expect(request.request.method).toBe('GET');
    request.flush({
      success: true,
      data: {
        id: 9,
        codigo: 'TERMINOS_CONDICIONES',
        nombre: 'Términos y Condiciones',
        contenido: 'Contenido vigente',
        version: 2
      }
    });

    expect(documento).toEqual({
      id: 9,
      codigo: 'TERMINOS_CONDICIONES',
      nombre: 'Términos y Condiciones',
      contenido: 'Contenido vigente',
      version: 2
    });
  });

  it('debe registrar Términos sin enviar cédula en el body', () => {
    let resultado: unknown;
    api.aceptarCondicionesGenerales({ plataforma: 'ANDROID' })
      .subscribe((respuesta) => (resultado = respuesta));

    const request = httpMock.expectOne(termsUrl);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ plataforma: 'ANDROID' });
    expect(request.request.body).not.toEqual(jasmine.objectContaining({ cedula: jasmine.anything() }));
    request.flush({
      success: true,
      ya_existia: false,
      aceptacion_id: 25,
      mensaje: 'Las condiciones fueron aceptadas.'
    });

    expect(resultado).toEqual({
      success: true,
      yaExistia: false,
      aceptacionId: 25,
      mensaje: 'Las condiciones fueron aceptadas.'
    });
  });
});
