import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { UserService } from '@core/services/user.service';
import { SessionStore } from '@core/session/session.store';
import { TurnoFacade } from './turno.facade';
import { TurnosPage } from './turnos.page';

describe('TurnosPage', () => {
  let fixture: ComponentFixture<TurnosPage>;
  let turnos: jasmine.SpyObj<TurnoFacade>;
  let router: jasmine.SpyObj<Router>;
  let sesionValida: boolean;

  beforeEach(() => {
    sesionValida = false;
    turnos = jasmine.createSpyObj<TurnoFacade>('TurnoFacade', ['iniciarEnturnamiento', 'cerrarSelectorDestinos', 'cerrarSelectorOrigen']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    TestBed.configureTestingModule({
      declarations: [TurnosPage],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: TurnoFacade, useValue: turnos },
        { provide: Router, useValue: router },
        { provide: UserService, useValue: { getToken: () => null } },
        { provide: SessionStore, useValue: { isSessionValid: () => sesionValida } }
      ]
    });
    TestBed.overrideTemplate(TurnosPage, '');
    fixture = TestBed.createComponent(TurnosPage);
  });

  it('sin sesión envía al login y no inicia el enturnamiento', async () => {
    await fixture.componentInstance.ngOnInit();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/login']);
    expect(turnos.iniciarEnturnamiento).not.toHaveBeenCalled();
  });

  it('con sesión de Aldia inicia el enturnamiento aunque no haya token de 3SL', async () => {
    sesionValida = true;
    await fixture.componentInstance.ngOnInit();
    expect(turnos.iniciarEnturnamiento).toHaveBeenCalledOnceWith(undefined, 'turnos');
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
