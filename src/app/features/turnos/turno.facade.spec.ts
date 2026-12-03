import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { PlatformGeolocationService } from '@core/platform/geolocation-platform.service';
import { AlertService } from '@core/services/alert.service';
import { LocalNotificationService } from '@core/services/local-notification.service';
import { RegistroService } from '@core/services/registro.service';
import { StorageService } from '@core/services/storage.service';
import { SessionStore } from '@core/session/session.store';
import { TurnoApi } from '@domain/turno.api';
import { REGIONALES_ALDIA, TurnoMapper } from '@domain/turno.mapper';
import { VehiculoApi } from '@domain/vehiculo.api';
import { TurnoFacade } from './turno.facade';

describe('TurnoFacade', () => {
  let facade: TurnoFacade;
  let turnoApiSpy: jasmine.SpyObj<TurnoApi>;
  let storageSpy: jasmine.SpyObj<StorageService>;
  let alertSpy: jasmine.SpyObj<AlertService>;
  let localNotiSpy: jasmine.SpyObj<LocalNotificationService>;
  let regSpy: jasmine.SpyObj<RegistroService>;
  let geoSpy: jasmine.SpyObj<PlatformGeolocationService>;
  let vehiculoApiSpy: jasmine.SpyObj<VehiculoApi>;

  beforeEach(() => {
    turnoApiSpy = jasmine.createSpyObj<TurnoApi>('TurnoApi', [
      'getTurnoActual',
      'crearTurno',
      'getZonas',
      'getZonaGps'
    ]);
    turnoApiSpy.getZonas.and.resolveTo({ status: true, data: REGIONALES_ALDIA });
    turnoApiSpy.getZonaGps.and.resolveTo(null);
    turnoApiSpy.crearTurno.and.resolveTo({ code: 200, data: 'Turno #123 creado' });

    storageSpy = jasmine.createSpyObj<StorageService>('StorageService', ['get', 'set', 'remove']);
    storageSpy.get.and.callFake(<T>(key: string): T | null => (key === 'placa' ? ('ABC123' as unknown as T) : null));

    alertSpy = jasmine.createSpyObj<AlertService>('AlertService', ['presentAlert']);
    localNotiSpy = jasmine.createSpyObj<LocalNotificationService>('LocalNotificationService', ['executeNotification']);
    regSpy = jasmine.createSpyObj<RegistroService>('RegistroService', ['getDataVehiculo']);
    geoSpy = jasmine.createSpyObj<PlatformGeolocationService>('PlatformGeolocationService', ['getCurrentPosition']);
    geoSpy.getCurrentPosition.and.rejectWith(new Error('User denied Geolocation'));

    vehiculoApiSpy = jasmine.createSpyObj<VehiculoApi>('VehiculoApi', ['getDataVehiculoPorPlaca']);
    vehiculoApiSpy.getDataVehiculoPorPlaca.and.resolveTo({ tipoxxVehiculo: 'RIGIDO' });

    TestBed.configureTestingModule({
      providers: [
        TurnoFacade,
        { provide: TurnoApi, useValue: turnoApiSpy },
        { provide: StorageService, useValue: storageSpy },
        { provide: AlertService, useValue: alertSpy },
        { provide: LocalNotificationService, useValue: localNotiSpy },
        { provide: RegistroService, useValue: regSpy },
        { provide: PlatformGeolocationService, useValue: geoSpy },
        { provide: VehiculoApi, useValue: vehiculoApiSpy },
        {
          provide: SessionStore,
          useValue: {
            snapshot: { placa: 'ABC123' },
            hasAldiaSession: () => true
          }
        }
      ]
    });

    facade = TestBed.inject(TurnoFacade);
    facade.resetWizard();
  });

  it('debe cargar las regionales y permitir el fallback inmediato sin token 3SL', async () => {
    await facade.iniciarEnturnamiento(undefined, 'turnos');

    const modalHome = await firstValueFrom(facade.modalEnturnamientoOpen$);
    const regionales = await firstValueFrom(facade.regionalesCalculadas$);
    const errorGps = await firstValueFrom(facade.errorGps$);
    const isLoadingGps = await firstValueFrom(facade.isLoadingGps$);

    expect(modalHome).toBeFalse();
    expect(regionales.length).toBe(REGIONALES_ALDIA.length);
    expect(errorGps).toContain('Selecciona tu regional');
    expect(isLoadingGps).toBeFalse();
    expect(geoSpy.getCurrentPosition).not.toHaveBeenCalled();
  });

  it('debe aislar el selector de destinos de /turnos respecto al de /home', async () => {
    facade.abrirSelectorDestinos('turnos');

    expect(await firstValueFrom(facade.modalSelectorDestinosTurnosOpen$)).toBeTrue();
    expect(await firstValueFrom(facade.modalSelectorDestinosOpen$)).toBeFalse();

    facade.cerrarSelectorDestinos();
    expect(await firstValueFrom(facade.modalSelectorDestinosTurnosOpen$)).toBeFalse();
  });

  it('debe filtrar regionales sin importar tildes y permitir elegir 3 destinos bloqueando los restantes', async () => {
    facade.setFiltro('Bogotá');
    const filtradas = await firstValueFrom(facade.regionalesCalculadas$);
    expect(filtradas.map(r => r.nombre)).toEqual(['REGIONAL BOGOTA']);

    facade.setFiltro('');
    facade.toggleDestino('REGIONAL BOGOTA');
    facade.toggleDestino('REGIONAL CALI');
    facade.toggleDestino('REGIONAL MEDELLIN');

    const calculadas = await firstValueFrom(facade.regionalesCalculadas$);
    const bogota = calculadas.find(r => r.nombre === 'REGIONAL BOGOTA');
    const barranquilla = calculadas.find(r => r.nombre === 'REGIONAL BARRANQUILLA');

    expect(bogota?.seleccionada).toBeTrue();
    expect(bogota?.prioridad).toBe(1);
    expect(barranquilla?.bloqueada).toBeTrue();
    expect(await firstValueFrom(facade.puedeGuardarDestinos$)).toBeTrue();

    facade.toggleDestino('REGIONAL CALI');
    expect(await firstValueFrom(facade.destinos$)).toEqual(['REGIONAL BOGOTA', 'REGIONAL MEDELLIN']);
    expect(await firstValueFrom(facade.puedeGuardarDestinos$)).toBeFalse();
  });

  it('debe habilitar el envío al elegir origen manual + 3 destinos y normalizar ciudad_origen sin guiones', async () => {
    await facade.iniciarEnturnamiento(undefined, 'turnos');
    expect(await firstValueFrom(facade.canSubmit$)).toBeFalse();

    facade.seleccionarOrigen('REGIONAL SANTA MARTA');
    facade.toggleDestino('REGIONAL BOGOTA');
    facade.toggleDestino('REGIONAL CALI');
    facade.toggleDestino('REGIONAL MEDELLIN');

    expect(await firstValueFrom(facade.canSubmit$)).toBeTrue();

    const resultado = await facade.confirmarTurno();
    expect(resultado.success).toBeTrue();
    expect(turnoApiSpy.crearTurno).toHaveBeenCalledWith(
      jasmine.objectContaining({
        placa: 'ABC123',
        ciudad_origen: 'santa marta',
        ciudad_destino1: 'REGIONAL BOGOTA',
        ciudad_destino2: 'REGIONAL CALI',
        ciudad_destino3: 'REGIONAL MEDELLIN'
      })
    );
    expect(TurnoMapper.normalizarCiudadOrigen('REGIONAL BOGOTA')).toBe('bogota');
  });

  it('debe reportar éxito informativo cuando TurnoApi encola el turno offline (QUEUED)', async () => {
    turnoApiSpy.crearTurno.and.resolveTo({
      code: 'QUEUED',
      offline: true,
      data: 'Sin conexión. Tu turno quedó guardado.'
    });

    facade.seleccionarOrigen('REGIONAL BOGOTA');
    facade.toggleDestino('REGIONAL CALI');
    facade.toggleDestino('REGIONAL MEDELLIN');
    facade.toggleDestino('REGIONAL BARRANQUILLA');

    const resultado = await facade.confirmarTurno();
    expect(resultado.success).toBeTrue();
    expect(alertSpy.presentAlert).toHaveBeenCalledWith(
      'Turno Guardado Offline',
      '',
      'Sin conexión. Tu turno quedó guardado.',
      'Aceptar'
    );
  });

  it('no debe cerrar el modal ni reportar éxito cuando el backend responde code 204 en HTTP 200', async () => {
    turnoApiSpy.crearTurno.and.resolveTo({
      code: 204,
      data: 'Token Inválido'
    });

    await facade.iniciarEnturnamiento(undefined, 'home');
    facade.seleccionarOrigen('REGIONAL BOGOTA');
    facade.toggleDestino('REGIONAL CALI');
    facade.toggleDestino('REGIONAL MEDELLIN');
    facade.toggleDestino('REGIONAL BARRANQUILLA');

    const resultado = await facade.confirmarTurno();

    expect(resultado.success).toBeFalse();
    expect(resultado.message).toBe('Token Inválido');
    expect(await firstValueFrom(facade.modalEnturnamientoOpen$)).toBeTrue();
    expect(await firstValueFrom(facade.isSubmitting$)).toBeFalse();
    expect(alertSpy.presentAlert).toHaveBeenCalledWith(
      'Enturnamiento no confirmado',
      '',
      'Token Inválido',
      'Entendido'
    );
    expect(localNotiSpy.executeNotification).not.toHaveBeenCalled();
  });
});
