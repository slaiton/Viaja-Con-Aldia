import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { PlatformGeolocationService, Position } from '@core/platform/geolocation-platform.service';
import { AlertService } from '@core/services/alert.service';
import { CoreLoggerService } from '@core/services/core-logger.service';
import { LocalNotificationService } from '@core/services/local-notification.service';
import { RegistroService } from '@core/services/registro.service';
import { StorageService } from '@core/services/storage.service';
import { SessionStore } from '@core/session/session.store';
import { TurnoActivo } from '@core/models/turno.model';
import { UserService } from '@core/services/user.service';
import { TurnoApi } from '@domain/turno.api';
import { REGIONALES_ALDIA, TurnoMapper } from '@domain/turno.mapper';
import { VehiculoApi } from '@domain/vehiculo.api';
import { TurnoFacade } from './turno.facade';

describe('TurnoFacade', () => {
  let facade: TurnoFacade;
  let turnoApiSpy: jasmine.SpyObj<TurnoApi>;
  let storageSpy: jasmine.SpyObj<StorageService>;
  let alertSpy: jasmine.SpyObj<AlertService>;
  let coreLoggerSpy: jasmine.SpyObj<CoreLoggerService>;
  let localNotiSpy: jasmine.SpyObj<LocalNotificationService>;
  let regSpy: jasmine.SpyObj<RegistroService>;
  let geoSpy: jasmine.SpyObj<PlatformGeolocationService>;
  let userServiceSpy: jasmine.SpyObj<UserService>;
  let vehiculoApiSpy: jasmine.SpyObj<VehiculoApi>;
  let sessionStoreMock: {
    snapshot: { placa: string; estado: 'ACTIVA' | 'REGISTRO' | null };
    hasAldiaSession: jasmine.Spy;
    getAldiaAccessToken: jasmine.Spy;
    isActiveConductorSession: jasmine.Spy;
  };

  beforeEach(() => {
    turnoApiSpy = jasmine.createSpyObj<TurnoApi>('TurnoApi', [
      'getTurnoActual',
      'crearTurno',
      'getZonas',
      'getZonaGps',
      'getRegionalOrigenAldia'
    ]);
    turnoApiSpy.getZonas.and.resolveTo({ status: true, data: REGIONALES_ALDIA });
    turnoApiSpy.getZonaGps.and.resolveTo(null);
    turnoApiSpy.getRegionalOrigenAldia.and.returnValue(of({ success: false }));
    turnoApiSpy.crearTurno.and.resolveTo({ code: 200, data: 'Vehiculo Enturnado 123' });

    storageSpy = jasmine.createSpyObj<StorageService>('StorageService', ['get', 'set', 'remove']);
    storageSpy.get.and.callFake(<T>(key: string): T | null => (key === 'placa' ? ('ABC123' as unknown as T) : null));

    alertSpy = jasmine.createSpyObj<AlertService>('AlertService', ['presentAlert', 'presentAlertButtons']);
    coreLoggerSpy = jasmine.createSpyObj<CoreLoggerService>('CoreLoggerService', ['logSafeError']);
    localNotiSpy = jasmine.createSpyObj<LocalNotificationService>('LocalNotificationService', ['executeNotification']);
    regSpy = jasmine.createSpyObj<RegistroService>('RegistroService', ['getDataVehiculo']);
    userServiceSpy = jasmine.createSpyObj<UserService>('UserService', ['getTurnoUser']);
    userServiceSpy.getTurnoUser.and.resolveTo({ code: '204' });
    geoSpy = jasmine.createSpyObj<PlatformGeolocationService>('PlatformGeolocationService', ['getCurrentPosition']);
    geoSpy.getCurrentPosition.and.rejectWith(new Error('User denied Geolocation'));

    vehiculoApiSpy = jasmine.createSpyObj<VehiculoApi>('VehiculoApi', ['getDataVehiculoPorPlaca']);
    vehiculoApiSpy.getDataVehiculoPorPlaca.and.resolveTo({ tipoxxVehiculo: 'RIGIDO' });
    sessionStoreMock = {
      snapshot: { placa: 'ABC123', estado: null },
      hasAldiaSession: jasmine.createSpy('hasAldiaSession').and.returnValue(false),
      getAldiaAccessToken: jasmine.createSpy('getAldiaAccessToken').and.returnValue(null),
      isActiveConductorSession: jasmine.createSpy('isActiveConductorSession').and.returnValue(false)
    };

    TestBed.configureTestingModule({
      providers: [
        TurnoFacade,
        { provide: TurnoApi, useValue: turnoApiSpy },
        { provide: StorageService, useValue: storageSpy },
        { provide: AlertService, useValue: alertSpy },
        { provide: CoreLoggerService, useValue: coreLoggerSpy },
        { provide: LocalNotificationService, useValue: localNotiSpy },
        { provide: RegistroService, useValue: regSpy },
        { provide: UserService, useValue: userServiceSpy },
        { provide: PlatformGeolocationService, useValue: geoSpy },
        { provide: VehiculoApi, useValue: vehiculoApiSpy },
        { provide: SessionStore, useValue: sessionStoreMock }
      ]
    });

    facade = TestBed.inject(TurnoFacade);
    facade.resetWizard();
  });

  function configurarRelecturaDestinos(destinos: [string, string, string]): void {
    turnoApiSpy.getTurnoActual.and.resolveTo({
      code: '200',
      data: {
        placa: 'ABC123',
        origen_nombre: 'REGIONAL BOGOTA',
        destino1: destinos[0],
        destino2: destinos[1],
        destino3: destinos[2],
        vacio: 'NO',
        tiporemolque: 'PLANCHA'
      }
    });
  }

  function configurarSesionAldiaConGps(): void {
    sessionStoreMock.snapshot.estado = 'ACTIVA';
    sessionStoreMock.hasAldiaSession.and.returnValue(true);
    sessionStoreMock.getAldiaAccessToken.and.returnValue('token-aldia-ficticio');
    sessionStoreMock.isActiveConductorSession.and.returnValue(true);
    geoSpy.getCurrentPosition.and.resolveTo({
      coords: {
        latitude: 4.7,
        longitude: -74.1,
        accuracy: 10,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null
      },
      timestamp: Date.now()
    });
  }

  it('consulta y mapea el turno activo desde el facade', async () => {
    userServiceSpy.getTurnoUser.and.resolveTo({
      code: 200,
      data: {
        idturno: 42,
        placa: 'ABC123',
        origen_nombre: 'REGIONAL BOGOTA',
        destino1: 'REGIONAL CALI',
        destino2: 'REGIONAL MEDELLIN',
        destino3: 'REGIONAL PASTO',
        posicionDestino1: 2,
        posicionDestino2: 5,
        posicionDestino3: 7,
        tiemporestante: '12 horas 30 minutos',
        tiporemolque: 'PLANCHA',
        vacio: 'NO'
      }
    });

    const resultado = await facade.cargarTurnoActivo();

    expect(userServiceSpy.getTurnoUser).toHaveBeenCalledTimes(1);
    expect(resultado).toEqual({
      estado: 'activo',
      resumen: {
        turno: {
          id: 42,
          placa: 'ABC123',
          origen: 'REGIONAL BOGOTA',
          destinos: ['REGIONAL CALI', 'REGIONAL MEDELLIN', 'REGIONAL PASTO'],
          viajaVacio: 'NO',
          tipoRemolque: 'PLANCHA'
        },
        posicionesDestino: [2, 5, 7],
        tiempoRestante: '12 horas 30 minutos'
      }
    });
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

  it('debe resolver el origen con GPS y el endpoint 3SL al abrir con una regional previa', async () => {
    sessionStoreMock.hasAldiaSession.and.returnValue(false);
    storageSpy.get.and.callFake(<T>(key: string): T | null => {
      if (key === 'placa') return 'ABC123' as unknown as T;
      if (key === 'token') return 'token-3sl-ficticio' as unknown as T;
      return null;
    });
    const position = {
      coords: {
        latitude: 4.7,
        longitude: -74.1,
        accuracy: 10,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null
      },
      timestamp: Date.now()
    };
    geoSpy.getCurrentPosition.and.resolveTo(position);
    turnoApiSpy.getZonaGps.and.resolveTo({
      status: true,
      data: { ciudad_oigen_final: 'REGIONAL BOGOTA' }
    });

    await facade.iniciarEnturnamiento('REGIONAL CALI', 'home');
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(geoSpy.getCurrentPosition).toHaveBeenCalled();
    expect(turnoApiSpy.getZonaGps).toHaveBeenCalledWith(4.7, -74.1);
    expect(await firstValueFrom(facade.origenGps$)).toBe('REGIONAL BOGOTA');
  });

  it('debe resolver la respuesta Aldía con el nombre normalizado del catálogo', async () => {
    configurarSesionAldiaConGps();
    turnoApiSpy.getRegionalOrigenAldia.and.returnValue(of({
      success: true,
      data: { cddid: 610, nombre: 'Bogotá' }
    }));

    const regional = await facade.detectarUbicacionGps();

    expect(turnoApiSpy.getRegionalOrigenAldia).toHaveBeenCalledWith(4.7, -74.1);
    expect(turnoApiSpy.getZonaGps).not.toHaveBeenCalled();
    expect(regional).toBe('REGIONAL BOGOTA');
    expect(await firstValueFrom(facade.origenGps$)).toBe('REGIONAL BOGOTA');
  });

  it('no debe reemplazar el origen existente cuando la detección no debe actualizarlo', async () => {
    configurarSesionAldiaConGps();
    facade.seleccionarOrigen('REGIONAL CALI');
    turnoApiSpy.getRegionalOrigenAldia.and.returnValue(of({
      success: true,
      data: { cddid: 610, nombre: 'Bogotá' }
    }));

    const regionalDetectada = await facade.detectarUbicacionGps(false);

    expect(regionalDetectada).toBe('REGIONAL BOGOTA');
    expect(await firstValueFrom(facade.origenGps$)).toBe('REGIONAL CALI');
  });

  it('debe dejar selección manual y registrar cuando el backend no resuelve la regional', async () => {
    configurarSesionAldiaConGps();
    turnoApiSpy.getRegionalOrigenAldia.and.returnValue(of({
      success: false,
      error: 'GEOCODIFICACION_NO_DISPONIBLE',
      message: 'No se pudo consultar la ubicación. Intenta de nuevo.'
    }));
    facade.abrirSelectorOrigen();

    const regional = await facade.detectarUbicacionGps();

    expect(regional).toBeNull();
    expect(await firstValueFrom(facade.errorGps$))
      .toBe('No se pudo consultar la ubicación. Intenta de nuevo.');
    expect(await firstValueFrom(facade.modalSelectorOrigenOpen$)).toBeTrue();
    expect(coreLoggerSpy.logSafeError).toHaveBeenCalled();
  });

  it('debe conservar selección manual si el nombre del backend no está en el catálogo', async () => {
    configurarSesionAldiaConGps();
    turnoApiSpy.getRegionalOrigenAldia.and.returnValue(of({
      success: true,
      data: { cddid: 610, nombre: 'SABANETA' }
    }));

    const regional = await facade.detectarUbicacionGps();

    expect(regional).toBeNull();
    expect(await firstValueFrom(facade.origenGps$)).toBeNull();
    expect(await firstValueFrom(facade.errorGps$))
      .toBe('Ubicación detectada (SABANETA). Selecciona tu regional de origen manualmente.');
    expect(coreLoggerSpy.logSafeError).toHaveBeenCalled();
  });

  it('debe registrar sin datos sensibles un error HTTP de regional de origen y mantener selección manual', async () => {
    configurarSesionAldiaConGps();
    turnoApiSpy.getRegionalOrigenAldia.and.returnValue(
      throwError(() => new Error('fallo de red'))
    );

    const regional = await facade.detectarUbicacionGps();

    expect(regional).toBeNull();
    expect(await firstValueFrom(facade.errorGps$))
      .toBe('GPS no disponible. Selecciona tu regional de origen.');
    expect(coreLoggerSpy.logSafeError).toHaveBeenCalledWith(
      'TurnoFacade.detectarUbicacionGps: fallo al consultar la ubicación o regional'
    );
  });

  it('debe hidratar el reenturnamiento sin invocar GPS ni servicios de zonas', async () => {
    const turnoActivo: TurnoActivo = {
      id: 42,
      placa: 'ABC123',
      origen: 'REGIONAL BOGOTA',
      destinos: ['REGIONAL CALI', 'REGIONAL MEDELLIN', 'REGIONAL PASTO'],
      viajaVacio: 'NO',
      tipoRemolque: 'PLANCHA'
    };

    facade.iniciarReenturnamiento(turnoActivo);
    const state = await firstValueFrom(facade.stateView$);

    expect(state).toEqual(jasmine.objectContaining({
      origen: 'REGIONAL BOGOTA',
      turnoActivo,
      destinos: turnoActivo.destinos,
      viajaVacio: 'NO',
      tipoRemolque: 'PLANCHA',
      esArticulado: true,
      modalEnturnamientoOpen: true
    }));
    expect(geoSpy.getCurrentPosition).not.toHaveBeenCalled();
    expect(turnoApiSpy.getZonaGps).not.toHaveBeenCalled();
    expect(turnoApiSpy.getZonas).not.toHaveBeenCalled();
  });

  it('debe recuperar el GPS en reenturnamiento y pedir confirmación antes de cambiar el origen activo', async () => {
    const turnoActivo: TurnoActivo = {
      id: 42,
      placa: 'ABC123',
      origen: 'REGIONAL BOGOTA',
      destinos: ['REGIONAL CALI', 'REGIONAL MEDELLIN', 'REGIONAL PASTO'],
      viajaVacio: 'NO',
      tipoRemolque: 'PLANCHA'
    };
    const position: Position = {
      coords: {
        latitude: 4.7,
        longitude: -74.1,
        accuracy: 10,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null
      },
      timestamp: Date.now()
    };

    sessionStoreMock.hasAldiaSession.and.returnValue(false);
    storageSpy.get.and.callFake(<T>(key: string): T | null => {
      if (key === 'placa') return 'ABC123' as unknown as T;
      if (key === 'token') return 'token-3sl-ficticio' as unknown as T;
      return null;
    });
    geoSpy.getCurrentPosition.and.resolveTo(position);
    turnoApiSpy.getZonaGps.and.resolveTo({
      status: true,
      data: { ciudad_oigen_final: 'REGIONAL CALI' }
    });

    facade.iniciarReenturnamiento(turnoActivo);
    await new Promise(resolve => setTimeout(resolve, 0));

    expect(geoSpy.getCurrentPosition).toHaveBeenCalled();
    expect(turnoApiSpy.getZonaGps).toHaveBeenCalledWith(4.7, -74.1);
    expect(await firstValueFrom(facade.origenGps$)).toBe('REGIONAL BOGOTA');
    expect(alertSpy.presentAlertButtons).toHaveBeenCalled();

    const acciones = alertSpy.presentAlertButtons.calls.mostRecent().args[4];
    acciones[0].handler();
    expect(await firstValueFrom(facade.origenGps$)).toBe('REGIONAL CALI');
  });

  it('debe conservar el origen manual si el usuario lo elige antes de que responda el GPS', async () => {
    const positionFixture = {
      coords: {
        latitude: 4.7,
        longitude: -74.1,
        accuracy: 10,
        altitude: null,
        altitudeAccuracy: null,
        heading: null,
        speed: null
      },
      timestamp: Date.now()
    };
    storageSpy.get.and.callFake(<T>(key: string): T | null => {
      if (key === 'placa') return 'ABC123' as unknown as T;
      if (key === 'token') return 'token-3sl-ficticio' as unknown as T;
      return null;
    });
    sessionStoreMock.hasAldiaSession.and.returnValue(false);
    let resolvePosition: ((position: Position) => void) | undefined;
    geoSpy.getCurrentPosition.and.returnValue(
      new Promise(resolve => {
        resolvePosition = resolve;
      })
    );

    const gpsRequest = facade.detectarUbicacionGps();
    facade.seleccionarOrigen('REGIONAL CALI');
    resolvePosition?.(positionFixture);
    await gpsRequest;

    expect(turnoApiSpy.getZonaGps).not.toHaveBeenCalled();
    expect(await firstValueFrom(facade.origenGps$)).toBe('REGIONAL CALI');
    expect(await firstValueFrom(facade.isLoadingGps$)).toBeFalse();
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

  it('debe enviar los destinos editados y nuevo=true al cambiar manualmente de origen', async () => {
    const turnoActivo: TurnoActivo = {
      id: 42,
      placa: 'ABC123',
      origen: 'REGIONAL BOGOTA',
      destinos: ['REGIONAL CALI', 'REGIONAL MEDELLIN', 'REGIONAL PASTO'],
      viajaVacio: 'NO',
      tipoRemolque: 'PLANCHA'
    };
    facade.iniciarReenturnamiento(turnoActivo);
    facade.seleccionarOrigen('REGIONAL ARMENIA');
    facade.removerDestinoPorIndice(2);
    facade.toggleDestino('REGIONAL BARRANQUILLA');

    const resultado = await facade.confirmarTurno();

    expect(resultado.success).toBeTrue();
    expect(turnoApiSpy.crearTurno).toHaveBeenCalledWith(
      jasmine.objectContaining({
        ciudad_origen: 'armenia',
        ciudad_destino1: 'REGIONAL CALI',
        ciudad_destino2: 'REGIONAL MEDELLIN',
        ciudad_destino3: 'REGIONAL BARRANQUILLA',
        nuevo: true
      })
    );
  });

  it('debe confirmar sin advertencia cuando la relectura devuelve los destinos enviados normalizados', async () => {
    const turnoActivo: TurnoActivo = {
      id: 42,
      placa: 'ABC123',
      origen: 'REGIONAL BOGOTA',
      destinos: ['REGIONAL CALI', 'REGIONAL MEDELLIN', 'REGIONAL PASTO'],
      viajaVacio: 'NO',
      tipoRemolque: 'PLANCHA'
    };
    turnoApiSpy.crearTurno.and.resolveTo({
      code: 200,
      data: 'La placa digitada ya se encuentra enturnada, se reenturna con el ID de turno 42'
    });
    configurarRelecturaDestinos(['Regional Cali', 'REGIONAL MEDELLIN', 'REGIONAL PASTO']);
    facade.iniciarReenturnamiento(turnoActivo);

    const resultado = await facade.confirmarTurno();

    expect(resultado.success).toBeTrue();
    expect(turnoApiSpy.getTurnoActual).toHaveBeenCalledWith('ABC123');
    expect(alertSpy.presentAlert).toHaveBeenCalledWith(
      'Turno Confirmado',
      '',
      jasmine.stringMatching(/reenturna con el ID de turno 42/),
      'Aceptar'
    );
  });

  it('debe advertir cuando la relectura no coincide con los destinos enviados', async () => {
    const turnoActivo: TurnoActivo = {
      id: 42,
      placa: 'ABC123',
      origen: 'REGIONAL BOGOTA',
      destinos: ['REGIONAL CALI', 'REGIONAL MEDELLIN', 'REGIONAL PASTO'],
      viajaVacio: 'NO',
      tipoRemolque: 'PLANCHA'
    };
    turnoApiSpy.crearTurno.and.resolveTo({
      code: 200,
      data: 'La placa digitada ya se encuentra enturnada, se reenturna con el ID de turno 42'
    });
    configurarRelecturaDestinos(['REGIONAL CALI', 'REGIONAL MEDELLIN', 'REGIONAL PASTO']);
    facade.iniciarReenturnamiento(turnoActivo);
    facade.removerDestinoPorIndice(2);
    facade.toggleDestino('REGIONAL BARRANQUILLA');

    const resultado = await facade.confirmarTurno();

    expect(resultado.success).toBeTrue();
    expect(turnoApiSpy.crearTurno).toHaveBeenCalledWith(
      jasmine.objectContaining({
        ciudad_destino3: 'REGIONAL BARRANQUILLA',
        nuevo: false
      })
    );
    expect(alertSpy.presentAlert).toHaveBeenCalledWith(
      'Reenturnamiento parcial',
      '',
      jasmine.stringMatching(/los destinos enviados no quedaron guardados/),
      'Aceptar'
    );
    expect(localNotiSpy.executeNotification).toHaveBeenCalledWith(
      1,
      'REENTURNAMIENTO PARCIAL',
      'Turno reenturnado; revisa el aviso sobre los destinos.',
      jasmine.stringMatching(/los destinos enviados no quedaron guardados/),
      ''
    );
  });

  it('debe confirmar el reenturnamiento sin afirmar si se guardaron destinos cuando falla la relectura', async () => {
    const turnoActivo: TurnoActivo = {
      id: 42,
      placa: 'ABC123',
      origen: 'REGIONAL BOGOTA',
      destinos: ['REGIONAL CALI', 'REGIONAL MEDELLIN', 'REGIONAL PASTO'],
      viajaVacio: 'NO',
      tipoRemolque: 'PLANCHA'
    };
    turnoApiSpy.crearTurno.and.resolveTo({
      code: 200,
      data: 'La placa digitada ya se encuentra enturnada, se reenturna con el ID de turno 42'
    });
    turnoApiSpy.getTurnoActual.and.rejectWith(new Error('Error de red'));
    facade.iniciarReenturnamiento(turnoActivo);
    facade.removerDestinoPorIndice(2);
    facade.toggleDestino('REGIONAL BARRANQUILLA');

    const resultado = await facade.confirmarTurno();

    expect(resultado.success).toBeTrue();
    expect(resultado.message).toContain('No se pudo confirmar si los destinos quedaron guardados');
    expect(alertSpy.presentAlert).toHaveBeenCalledWith(
      'Turno Confirmado',
      '',
      jasmine.stringMatching(/No se pudo confirmar si los destinos quedaron guardados/),
      'Aceptar'
    );
    expect(localNotiSpy.executeNotification).toHaveBeenCalledWith(
      1,
      'ENTURNAMIENTO ALDIA',
      'Turno reenturnado; no se pudo confirmar si se guardaron los destinos.',
      jasmine.stringMatching(/No se pudo confirmar si los destinos quedaron guardados/),
      ''
    );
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

  it('no debe aceptar como éxito el code 200 informativo de vehículo enturnado en otro origen', async () => {
    turnoApiSpy.crearTurno.and.resolveTo({
      code: 200,
      data: 'Vehiculo enturnado en la ciudad: BOGOTA'
    });

    await facade.iniciarEnturnamiento(undefined, 'home');
    facade.seleccionarOrigen('REGIONAL CALI');
    facade.toggleDestino('REGIONAL BOGOTA');
    facade.toggleDestino('REGIONAL MEDELLIN');
    facade.toggleDestino('REGIONAL PASTO');

    const resultado = await facade.confirmarTurno();

    expect(resultado.success).toBeFalse();
    expect(await firstValueFrom(facade.modalEnturnamientoOpen$)).toBeTrue();
    expect(await firstValueFrom(facade.isSubmitting$)).toBeFalse();
    expect(alertSpy.presentAlert).toHaveBeenCalledWith(
      'Enturnamiento no confirmado',
      '',
      'Vehiculo enturnado en la ciudad: BOGOTA',
      'Entendido'
    );
    expect(localNotiSpy.executeNotification).not.toHaveBeenCalled();
  });
});
