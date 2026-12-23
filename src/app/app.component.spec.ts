import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { ActionSheetController, Platform } from '@ionic/angular';
import { EMPTY, of } from 'rxjs';
import { PlatformNetworkService } from '@core/platform/network-platform.service';
import { AuthService } from '@core/services/auth.service';
import { PhotoService } from '@core/services/photo.service';
import { UserService } from '@core/services/user.service';
import { AppComponent } from './app.component';
import { DocumentosFacade } from './features/datos/documentos.facade';

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;
  let auth: { onChange: typeof EMPTY; getToken: jasmine.Spy; getUser3sL: jasmine.Spy };
  let docs: jasmine.SpyObj<DocumentosFacade>;

  const barra = (): HTMLElement | null => fixture.nativeElement.querySelector('.aldia-bottom-bar');

  beforeEach(() => {
    auth = {
      onChange: EMPTY,
      getToken: jasmine.createSpy('getToken').and.returnValue(null),
      getUser3sL: jasmine.createSpy('getUser3sL').and.resolveTo({ data: [] })
    };
    docs = jasmine.createSpyObj<DocumentosFacade>('DocumentosFacade', ['verificarAlertasVencimiento'], {
      tieneAlertasVencimiento$: of(true),
      totalAlertas$: of(2)
    });
    docs.verificarAlertasVencimiento.and.resolveTo();
    TestBed.configureTestingModule({
      declarations: [AppComponent],
      imports: [RouterTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: UserService, useValue: {} },
        { provide: PhotoService, useValue: {} },
        { provide: Platform, useValue: { is: () => false } },
        { provide: ActionSheetController, useValue: {} },
        { provide: DocumentosFacade, useValue: docs },
        { provide: PlatformNetworkService, useValue: { isOnline$: of(true) } }
      ]
    });
    fixture = TestBed.createComponent(AppComponent);
  });

  it('sin sesión no muestra la barra de navegación ni consulta documentos', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    expect(barra()).toBeNull();
    expect(docs.verificarAlertasVencimiento).not.toHaveBeenCalled();
  });

  it('con sesión muestra las cuatro opciones y las alertas de documentos', async () => {
    auth.getToken.and.returnValue('token-inventado');
    fixture.detectChanges();
    await fixture.whenStable();
    const opciones = Array.from(barra()?.querySelectorAll('.tab-label') ?? [], (opcion) => opcion.textContent?.trim());
    expect(opciones).toEqual(['Inicio', 'Preoperac.', 'Documentos', 'Perfil']);
    expect(barra()?.querySelector('.nav-alert-badge')?.textContent?.trim()).toBe('2');
    expect(docs.verificarAlertasVencimiento).toHaveBeenCalledTimes(1);
  });
});
