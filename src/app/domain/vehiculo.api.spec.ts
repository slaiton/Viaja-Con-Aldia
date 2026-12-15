import { HttpErrorResponse } from '@angular/common/http';
import { HttpClientTestingModule, HttpTestingController, TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AldiaDatabase } from '@core/offline/database';
import { CoreLoggerService } from '@core/services/core-logger.service';
import { StorageService } from '@core/services/storage.service';
import { SessionStore } from '@core/session/session.store';
import { VehiculoApi } from './vehiculo.api';

describe('VehiculoApi', () => {
  const URL_VEHICULO = 'https://api.3slogistica.com/api/vehiculo';

  let api: VehiculoApi;
  let httpMock: HttpTestingController;
  let dbSpy: jasmine.SpyObj<AldiaDatabase>;

  /** Las APIs consultan Dexie antes de pedir a la red: se deja correr esa promesa. */
  const esperarPeticion = (): Promise<void> => new Promise((resolve) => setTimeout(resolve));

  const peticionVehiculo = (): TestRequest =>
    httpMock.expectOne((req) => req.url === URL_VEHICULO);

  beforeEach(() => {
    dbSpy = jasmine.createSpyObj<AldiaDatabase>('AldiaDatabase', ['getCache', 'setCache']);
    dbSpy.getCache.and.resolveTo(null);
    dbSpy.setCache.and.resolveTo();

    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        VehiculoApi,
        { provide: AldiaDatabase, useValue: dbSpy },
        { provide: StorageService, useValue: { get: () => null } },
        { provide: SessionStore, useValue: { hasAldiaSession: () => false } },
        { provide: CoreLoggerService, useValue: jasmine.createSpyObj<CoreLoggerService>('CoreLoggerService', ['log']) }
      ]
    });

    api = TestBed.inject(VehiculoApi);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('consultarVehiculoPorPlaca', () => {
    it('devuelve "encontrado" con la placa normalizada y guarda el resultado en caché', async () => {
      const promesa = api.consultarVehiculoPorPlaca(' abc123 ');
      await esperarPeticion();

      const req = peticionVehiculo();
      expect(req.request.params.get('placa')).toBe('ABC123');
      req.flush({ status: true, data: [{ numeroPlacaxxx: 'ABC123', nombreClaseVeh: 'TRACTOCAMION' }] });

      const resultado = await promesa;
      expect(resultado).toEqual({
        estado: 'encontrado',
        datos: { numeroPlacaxxx: 'ABC123', nombreClaseVeh: 'TRACTOCAMION' }
      });
      expect(dbSpy.setCache).toHaveBeenCalledWith(
        'vehiculo_data_ABC123',
        { numeroPlacaxxx: 'ABC123', nombreClaseVeh: 'TRACTOCAMION' },
        30 * 60 * 1000
      );
    });

    it('devuelve "no-existe" cuando 3SL responde sin datos', async () => {
      const promesa = api.consultarVehiculoPorPlaca('ABC123');
      await esperarPeticion();
      peticionVehiculo().flush({ status: false, data: [] });

      expect(await promesa).toEqual({ estado: 'no-existe' });
      expect(dbSpy.setCache).not.toHaveBeenCalled();
    });

    it('devuelve "no-existe" ante un 404', async () => {
      const promesa = api.consultarVehiculoPorPlaca('ABC123');
      await esperarPeticion();
      peticionVehiculo().flush('', { status: 404, statusText: 'Not Found' });

      expect(await promesa).toEqual({ estado: 'no-existe' });
    });

    it('devuelve "no-existe" ante un 400 con status false, que es lo que responde 3SL', async () => {
      const promesa = api.consultarVehiculoPorPlaca('ZZZ000');
      await esperarPeticion();
      peticionVehiculo().flush({ status: false, data: [] }, { status: 400, statusText: 'Bad Request' });

      expect(await promesa).toEqual({ estado: 'no-existe' });
    });

    it('devuelve "error" ante un 400 sin status false', async () => {
      const promesa = api.consultarVehiculoPorPlaca('ABC123');
      await esperarPeticion();
      peticionVehiculo().flush({ message: 'Solicitud inválida' }, { status: 400, statusText: 'Bad Request' });

      expect(await promesa).toEqual({ estado: 'error', noAutorizado: false });
    });

    it('devuelve "error" sin conexión, para no confundirlo con una placa inexistente', async () => {
      const promesa = api.consultarVehiculoPorPlaca('ABC123');
      await esperarPeticion();
      peticionVehiculo().error(new ProgressEvent('error'));

      expect(await promesa).toEqual({ estado: 'error', noAutorizado: false });
    });

    it('marca "noAutorizado" ante un 401', async () => {
      const promesa = api.consultarVehiculoPorPlaca('ABC123');
      await esperarPeticion();
      peticionVehiculo().flush('', { status: 401, statusText: 'Unauthorized' });

      expect(await promesa).toEqual({ estado: 'error', noAutorizado: true });
    });

    it('usa la caché sin pedir a la red', async () => {
      dbSpy.getCache.and.resolveTo({ numeroPlacaxxx: 'ABC123' });

      const resultado = await api.consultarVehiculoPorPlaca('ABC123');

      expect(resultado).toEqual({ estado: 'encontrado', datos: { numeroPlacaxxx: 'ABC123' } });
      httpMock.expectNone((req) => req.url === URL_VEHICULO);
    });
  });

  describe('getDataVehiculoPorPlaca', () => {
    it('conserva su contrato: null sin conexión', async () => {
      const promesa = api.getDataVehiculoPorPlaca('ABC123');
      await esperarPeticion();
      peticionVehiculo().error(new ProgressEvent('error'));

      expect(await promesa).toBeNull();
    });

    it('conserva su contrato: lanza un error con status 401', async () => {
      const promesa = api.getDataVehiculoPorPlaca('ABC123');
      await esperarPeticion();
      peticionVehiculo().flush('', { status: 401, statusText: 'Unauthorized' });

      await expectAsync(promesa).toBeRejectedWith(jasmine.objectContaining({ status: 401 }));
      await promesa.catch((err: unknown) => expect(err instanceof HttpErrorResponse).toBeTrue());
    });
  });
});
