import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { API_CONFIG, ApiConfig } from '@core/config/api.config';
import { PreoperacionalPayload } from '@core/models/preoperacional.model';
import { AldiaDatabase } from '@core/offline/database';
import { PlatformNetworkService } from '@core/platform/network-platform.service';
import { PreoperacionalApi } from './preoperacional.api';

describe('PreoperacionalApi', () => {
  const BASE_URL = 'https://api.aldialogistica.com/api';

  let api: PreoperacionalApi;
  let httpMock: HttpTestingController;
  let dbSpy: {
    getCache: jasmine.Spy;
    setCache: jasmine.Spy;
    outbox_queue: { add: jasmine.Spy };
  };
  let networkSpy: jasmine.SpyObj<PlatformNetworkService>;

  const esperarPeticion = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

  const crearPayloadPrueba = (): PreoperacionalPayload => ({
    vehiculo: 'ABC123',
    empresa: 1,
    confirmacion: 1,
    imagen: 'data:image/jpeg;base64,test',
    respuestas: [
      {
        id: 10,
        respuesta: 'CUMPLE'
      }
    ]
  });

  beforeEach(() => {
    dbSpy = {
      getCache: jasmine.createSpy('getCache').and.resolveTo(null),
      setCache: jasmine.createSpy('setCache').and.resolveTo(),
      outbox_queue: {
        add: jasmine.createSpy('add').and.resolveTo(1)
      }
    };

    networkSpy = jasmine.createSpyObj<PlatformNetworkService>('PlatformNetworkService', ['getStatus']);
    networkSpy.getStatus.and.resolveTo({ connected: true, connectionType: 'wifi' });

    const apiConfigMock: ApiConfig = {
      baseUrlAldia: BASE_URL,
      baseUrl3SL: 'https://api.3slogistica.com/api',
      urlCapacitaciones: 'https://www.3slogistica.com/tr_panel/process/capacitaciones/'
    };

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        PreoperacionalApi,
        { provide: AldiaDatabase, useValue: dbSpy },
        { provide: PlatformNetworkService, useValue: networkSpy },
        { provide: API_CONFIG, useValue: apiConfigMock }
      ]
    });

    api = TestBed.inject(PreoperacionalApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('getPreguntas', () => {
    it('envía la placa normalizada (sin espacios y en mayúsculas) y sin placa omite vehiculo', async () => {
      const promesaConPlaca = api.getPreguntas(' abc 123 ');
      await esperarPeticion();

      const reqConPlaca = httpMock.expectOne(
        `${BASE_URL}/tercero/preoperacional/preguntas?estado=ACTIVO&vehiculo=ABC123`
      );
      expect(reqConPlaca.request.method).toBe('GET');
      reqConPlaca.flush({ status: true, filtrado: true, data: [] });
      await promesaConPlaca;

      const promesaSinPlaca = api.getPreguntas('   ');
      await esperarPeticion();

      const reqSinPlaca = httpMock.expectOne(
        `${BASE_URL}/tercero/preoperacional/preguntas?estado=ACTIVO`
      );
      expect(reqSinPlaca.request.method).toBe('GET');
      reqSinPlaca.flush({ status: true, filtrado: false, data: [] });
      await promesaSinPlaca;
    });

    it('segmenta la caché en Dexie por placa y no sobrescribe caché cuando data llega vacío', async () => {
      const promesaA = api.getPreguntas('ABC123');
      await esperarPeticion();
      httpMock
        .expectOne(`${BASE_URL}/tercero/preoperacional/preguntas?estado=ACTIVO&vehiculo=ABC123`)
        .flush({
          status: true,
          filtrado: true,
          data: [
            {
              subpreope_codigo: 1,
              subpreope_nombre: 'Frenos',
              subpreope_orden: 1,
              crrid: 5
            }
          ]
        });
      await promesaA;

      expect(dbSpy.setCache).toHaveBeenCalledWith(
        'preoperacional_preguntas_activo_ABC123',
        jasmine.any(Array),
        24 * 60 * 60 * 1000
      );

      dbSpy.setCache.calls.reset();

      const promesaB = api.getPreguntas('XYZ789');
      await esperarPeticion();
      httpMock
        .expectOne(`${BASE_URL}/tercero/preoperacional/preguntas?estado=ACTIVO&vehiculo=XYZ789`)
        .flush({
          status: true,
          filtrado: true,
          data: []
        });
      const resB = await promesaB;

      expect(resB.preguntas).toEqual([]);
      expect(dbSpy.setCache).not.toHaveBeenCalled();
    });

    it('propaga filtrado: true y crrid ordenando por subpreope_orden', async () => {
      const promesa = api.getPreguntas('ABC123');
      await esperarPeticion();

      httpMock
        .expectOne(`${BASE_URL}/tercero/preoperacional/preguntas?estado=ACTIVO&vehiculo=ABC123`)
        .flush({
          status: true,
          filtrado: true,
          data: [
            {
              subpreope_codigo: 20,
              subpreope_nombre: 'Válvula cisterna',
              subpreope_restrictivo: 'SI',
              subpreope_orden: 2,
              crrid: 12
            },
            {
              subpreope_codigo: 10,
              subpreope_nombre: 'Luces generales',
              subpreope_restrictivo: 'NO',
              subpreope_orden: 1,
              crrid: null
            }
          ]
        });

      const resultado = await promesa;

      expect(resultado.filtrado).toBeTrue();
      expect(resultado.preguntas.length).toBe(2);
      expect(resultado.preguntas[0].id).toBe(10);
      expect(resultado.preguntas[0].crrid).toBeNull();
      expect(resultado.preguntas[1].id).toBe(20);
      expect(resultado.preguntas[1].crrid).toBe(12);
    });

    it('propaga error HTTP 400 del backend sin usar fallback a caché', async () => {
      dbSpy.getCache.and.resolveTo([
        { id: 1, texto: 'Cacheada', descripcion: '', categoria: 'General', opcional: false, orden: 1 }
      ]);

      const promesa = api.getPreguntas('INACT1');
      await esperarPeticion();

      httpMock
        .expectOne(`${BASE_URL}/tercero/preoperacional/preguntas?estado=ACTIVO&vehiculo=INACT1`)
        .flush(
          { data: 'El vehículo no está activo', code: 400 },
          { status: 400, statusText: 'Bad Request' }
        );

      await expectAsync(promesa).toBeRejectedWithError('El vehículo no está activo');
      expect(dbSpy.getCache).not.toHaveBeenCalled();
    });
  });

  describe('enviarPreoperacional', () => {
    it('retorna success: false cuando el servidor responde 2xx con status: false sin encolar en outbox', async () => {
      const promesa = api.enviarPreoperacional(crearPayloadPrueba());
      await esperarPeticion();

      const req = httpMock.expectOne(`${BASE_URL}/tercero/preoperacional`);
      expect(req.request.method).toBe('POST');
      req.flush({
        status: false,
        message: 'La placa no tiene permiso para preoperacional.'
      });

      const resultado = await promesa;

      expect(resultado).toEqual({
        success: false,
        offline: false,
        message: 'La placa no tiene permiso para preoperacional.'
      });
      expect(dbSpy.outbox_queue.add).not.toHaveBeenCalled();
    });

    it('encola en outbox_queue en modo offline sin persistir X-Client-Secret ni X-Client-Id', async () => {
      networkSpy.getStatus.and.resolveTo({ connected: false, connectionType: 'none' });

      const resultado = await api.enviarPreoperacional(crearPayloadPrueba());

      expect(resultado.success).toBeTrue();
      expect(resultado.offline).toBeTrue();
      expect(dbSpy.outbox_queue.add).toHaveBeenCalledTimes(1);

      const registroEncolado = dbSpy.outbox_queue.add.calls.mostRecent().args[0] as {
        endpoint: string;
        method: string;
        headers?: Record<string, string>;
      };

      expect(registroEncolado.endpoint).toBe(`${BASE_URL}/tercero/preoperacional`);
      expect(registroEncolado.method).toBe('POST');
      expect(registroEncolado.headers?.['X-Client-Secret']).toBeUndefined();
      expect(registroEncolado.headers?.['X-Client-Id']).toBeUndefined();
    });
  });
});
