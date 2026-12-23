import { Location } from '@angular/common';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonicModule } from '@ionic/angular';
import { of, throwError } from 'rxjs';
import { DevicePlatformService } from '@core/platform/device-platform.service';
import { AlertService } from '@core/services/alert.service';
import { CIERRE_DEL_SERVIDOR } from '@core/session/cierre-sesion';
import { SessionStore } from '@core/session/session.store';
import { AuthFacadeService } from '../services/auth-facade.service';
import { LoginPage } from './login.page';

describe('LoginPage', () => {
  let page: LoginPage;
  let fixture: ComponentFixture<LoginPage>;
  let facade: jasmine.SpyObj<AuthFacadeService>;
  let session: jasmine.SpyObj<SessionStore>;
  let router: jasmine.SpyObj<Router>;
  let alert: jasmine.SpyObj<AlertService>;
  let estadoNavegacion: unknown;

  beforeEach(() => {
    estadoNavegacion = null;
    facade = jasmine.createSpyObj<AuthFacadeService>('AuthFacadeService', ['verificarCodigoOtp', 'solicitarCodigoOtp', 'validateSession']);
    session = jasmine.createSpyObj<SessionStore>('SessionStore', ['isSessionValid', 'isRegistroSession', 'isActiveConductorSession']);
    session.isSessionValid.and.returnValue(false);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    router.navigate.and.resolveTo(true);
    alert = jasmine.createSpyObj<AlertService>('AlertService', ['presentAlert', 'presentAlertButtons']);
    TestBed.configureTestingModule({
      declarations: [LoginPage],
      imports: [IonicModule.forRoot(), ReactiveFormsModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: AuthFacadeService, useValue: facade },
        { provide: SessionStore, useValue: session },
        { provide: Router, useValue: router },
        { provide: AlertService, useValue: alert },
        { provide: DevicePlatformService, useValue: jasmine.createSpyObj('DevicePlatformService', ['exitApp']) },
        { provide: Location, useValue: { getState: () => estadoNavegacion } }
      ]
    });
    fixture = TestBed.createComponent(LoginPage);
    page = fixture.componentInstance;
    fixture.detectChanges();
  });

  const verificar = (): void => {
    page.loginForm.setValue({ username: '1000000001', password: 'ABC 123' });
    page.codigoOtpControl.setValue('123456');
    page.verificarCodigo();
  };

  it('un conductor activo entra a Inicio', () => {
    facade.verificarCodigoOtp.and.returnValue(of({ success: true, conductorNombre: 'PRUEBA', placa: 'ABC123' }));
    session.isRegistroSession.and.returnValue(false);
    verificar();
    expect(facade.verificarCodigoOtp).toHaveBeenCalledOnceWith('1000000001', 'ABC123', '123456');
    expect(router.navigate).toHaveBeenCalledOnceWith(['/home']);
  });

  it('un registro pendiente entra a su registro y no a Inicio', () => {
    facade.verificarCodigoOtp.and.returnValue(of({ success: true, conductorNombre: '', placa: 'ABC123' }));
    session.isRegistroSession.and.returnValue(true);
    verificar();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/registro'], { replaceUrl: true });
  });

  it('si falta el trámite se queda en el login y muestra el motivo', () => {
    const message = 'No encontramos tu solicitud de registro.';
    facade.verificarCodigoOtp.and.returnValue(throwError(() => ({ code: 'REGISTRO_SIN_TRAMITE', message })));
    verificar();
    expect(router.navigate).not.toHaveBeenCalled();
    expect([page.errorMensajeOtp, page.loadingPaso2]).toEqual([message, false]);
    expect(alert.presentAlert).toHaveBeenCalledOnceWith('Error de Verificación', '', message, 'Cerrar');
  });

  it('explica el cierre de sesión solo cuando la cerró el servidor', () => {
    const aviso = (): Element | null => fixture.nativeElement.querySelector('.login-aviso-sesion');
    page.ionViewWillEnter();
    fixture.detectChanges();
    expect(aviso()).toBeNull();

    estadoNavegacion = CIERRE_DEL_SERVIDOR;
    page.ionViewWillEnter();
    fixture.detectChanges();
    expect(aviso()?.textContent).toContain('Tu sesión terminó');
  });
});
