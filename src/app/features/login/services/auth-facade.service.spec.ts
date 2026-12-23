import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom, of, throwError } from 'rxjs';
import { OtpErrorResult, VerificarCodigoData, VerificarCodigoResponse } from '@core/models/auth-conductor.model';
import { DevicePlatformService } from '@core/platform/device-platform.service';
import { AlertService } from '@core/services/alert.service';
import { AuthService } from '@core/services/auth.service';
import { CoreLoggerService } from '@core/services/core-logger.service';
import { StorageService } from '@core/services/storage.service';
import { SessionStore } from '@core/session/session.store';
import { AuthConductorApi } from '@domain/auth-conductor.api';
import { AuthFacadeService } from './auth-facade.service';
import { VersionService } from './version.service';

/** Datos inventados. */
const CEDULA = '1000000001';
const PLACA = 'ABC123';
const NOMBRE = 'CONDUCTOR PRUEBA';

const respuesta = (cambios: Partial<VerificarCodigoData> = {}): VerificarCodigoResponse => ({
  success: true,
  data: {
    access_token: 'token-inventado',
    token_type: 'Bearer',
    expira_at: '2099-01-01T00:00:00Z',
    refresh_token: 'refresh-inventado',
    refresh_expira_at: '2099-01-02T00:00:00Z',
    sesion_id: 7,
    conductor: { nombre: NOMBRE, placa: PLACA },
    ...cambios
  }
});
const registro = (cambios: Partial<VerificarCodigoData> = {}): VerificarCodigoResponse =>
  respuesta({ estado: 'REGISTRO', tramite_id: 45, conductor: { nombre: null, placa: PLACA }, ...cambios });

describe('AuthFacadeService', () => {
  let facade: AuthFacadeService;
  let api: jasmine.SpyObj<AuthConductorApi>;
  let version: jasmine.SpyObj<VersionService>;
  let session: SessionStore;
  let logger: CoreLoggerService;

  const verificar = () => firstValueFrom(facade.verificarCodigoOtp('1.000.000.001', 'abc 123', '12-34-56'));
  const errorAlVerificar = (): Promise<OtpErrorResult> => verificar().then(
    () => fail('Debía fallar') as never,
    (error: OtpErrorResult) => error
  );

  beforeEach(() => {
    localStorage.clear();
    api = jasmine.createSpyObj<AuthConductorApi>('AuthConductorApi', ['solicitarCodigo', 'verificarCodigo', 'cerrarSesion']);
    version = jasmine.createSpyObj<VersionService>('VersionService', ['validateVersion']);
    version.validateVersion.and.returnValue(of(true) as never);
    TestBed.configureTestingModule({
      providers: [
        AuthFacadeService,
        { provide: AuthConductorApi, useValue: api },
        { provide: VersionService, useValue: version },
        {
          provide: DevicePlatformService,
          useValue: {
            getDeviceMetadata: () => Promise.resolve({ dispositivo_id: 'dev-1', plataforma: 'android', version_app: '9' })
          }
        },
        { provide: Router, useValue: jasmine.createSpyObj<Router>('Router', ['navigate']) },
        { provide: AlertService, useValue: {} },
        { provide: AuthService, useValue: {} },
        StorageService
      ]
    });
    facade = TestBed.inject(AuthFacadeService);
    session = TestBed.inject(SessionStore);
    logger = TestBed.inject(CoreLoggerService);
  });

  afterEach(() => localStorage.clear());

  describe('conductor activo', () => {
    it('envía los datos limpios y abre la sesión de conductor', async () => {
      api.verificarCodigo.and.returnValue(of(respuesta()));
      expect(await verificar()).toEqual({ success: true, conductorNombre: NOMBRE, placa: PLACA });
      expect(api.verificarCodigo).toHaveBeenCalledOnceWith(
        jasmine.objectContaining({ cedula: CEDULA, placa: PLACA, codigo: '123456', dispositivo_id: 'dev-1' })
      );
      expect([session.isActiveConductorSession(), session.isRegistroSession()]).toEqual([true, false]);
    });

    it('con estado ACTIVA explícito hace lo mismo', async () => {
      api.verificarCodigo.and.returnValue(of(respuesta({ estado: 'ACTIVA' })));
      await verificar();
      expect(session.isActiveConductorSession()).toBeTrue();
    });
  });

  describe('registro pendiente', () => {
    it('abre la sesión temporal con su trámite, sin guardarla en el teléfono', async () => {
      api.verificarCodigo.and.returnValue(of(registro()));
      expect(await verificar()).toEqual({ success: true, conductorNombre: '', placa: PLACA });
      expect([session.isRegistroSession(), session.isActiveConductorSession()]).toEqual([true, false]);
      expect(session.snapshot).toEqual(
        jasmine.objectContaining({ estado: 'REGISTRO', tramiteId: 45, cedula: CEDULA, placa: PLACA })
      );
      expect(localStorage.length).toBe(0);
    });

    for (const [caso, tramite_id] of [['null', null], ['ausente', undefined], ['0', 0]] as const) {
      it(`con el trámite ${caso} falla con un mensaje claro y no abre la sesión`, async () => {
        api.verificarCodigo.and.returnValue(of(registro({ tramite_id })));
        const error = await errorAlVerificar();
        expect(error.code).toBe('REGISTRO_SIN_TRAMITE');
        expect(error.message).toContain('Inicia el registro de nuevo');
        expect([session.isSessionValid(), session.snapshot.tramiteId]).toEqual([false, null]);
      });
    }
  });

  it('el log no lleva nombre, cédula, placa, token ni código', async () => {
    for (const res of [respuesta(), registro(), registro({ tramite_id: null })]) {
      api.verificarCodigo.and.returnValue(of(res));
      await verificar().catch(() => undefined);
    }
    const textos = logger.getRecentErrors().map((entrada) => entrada.context).join(' ');
    expect(logger.getRecentErrors().length).toBe(3);
    for (const dato of [NOMBRE, CEDULA, PLACA, 'inventado', '123456']) {
      expect(textos).not.toContain(dato);
    }
  });

  describe('errores del backend', () => {
    it('conserva el código y los intentos restantes', async () => {
      api.verificarCodigo.and.returnValue(throwError(() => new HttpErrorResponse({
        status: 422,
        error: { success: false, error: 'CODIGO_INCORRECTO', message: 'El código no es correcto.', intentos_restantes: 3 }
      })));
      expect(await errorAlVerificar()).toEqual(
        { code: 'CODIGO_INCORRECTO', message: 'El código no es correcto.', status: 422, intentosRestantes: 3 }
      );
      expect(session.isSessionValid()).toBeFalse();
    });

    it('sin conexión lo distingue de un código incorrecto', async () => {
      api.verificarCodigo.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
      expect((await errorAlVerificar()).code).toBe('NETWORK_ERROR');
    });
  });

  describe('solicitarCodigoOtp', () => {
    it('envía cédula y placa limpias y devuelve a qué celular se envió', async () => {
      api.solicitarCodigo.and.returnValue(of({
        success: true,
        data: { id: 1, celular: '+57 300 *** 4567', expira_at: '', expira_en_segundos: 600, reenviar_en_segundos: 60 }
      }));
      expect(await firstValueFrom(facade.solicitarCodigoOtp('1.000.000.001', 'abc 123'))).toEqual(
        { success: true, celular: '+57 300 *** 4567', expiraEnSegundos: 600, reenviarEnSegundos: 60 }
      );
      expect(api.solicitarCodigo).toHaveBeenCalledOnceWith(CEDULA, PLACA);
    });

    it('con una versión vencida no pide el código', async () => {
      version.validateVersion.and.returnValue(throwError(() => new Error('Version outdated')) as never);
      await expectAsync(firstValueFrom(facade.solicitarCodigoOtp(CEDULA, PLACA)))
        .toBeRejectedWith(jasmine.objectContaining({ code: 'VERSION_OUTDATED' }));
      expect(api.solicitarCodigo).not.toHaveBeenCalled();
    });
  });
});
