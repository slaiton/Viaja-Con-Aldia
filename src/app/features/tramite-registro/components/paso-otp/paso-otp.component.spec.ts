import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, fakeAsync, TestBed, tick } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { PasoOtpComponent } from './paso-otp.component';

describe('PasoOtpComponent', () => {
  let fixture: ComponentFixture<PasoOtpComponent>;
  let component: PasoOtpComponent;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [PasoOtpComponent],
      imports: [ReactiveFormsModule, IonicModule.forRoot()],
      schemas: [NO_ERRORS_SCHEMA]
    });
    fixture = TestBed.createComponent(PasoOtpComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('en el primer paso explica por qué hay que empezar de nuevo', () => {
    fixture.componentRef.setInput('errorMensaje', 'No tienes un registro en curso. Inícialo de nuevo.');
    fixture.detectChanges();

    expect(component.pantallaSolicitud).toBe('CEDULA');
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Inícialo de nuevo');
  });

  it('debe mostrar el paso de datos cuando cambia el Input de aceptación de la cédula', () => {
    component.datosForm.get('cedula')?.setValue('12345678');
    fixture.componentRef.setInput('cedulaHabeasDataAceptada', '12345678');
    fixture.detectChanges();

    expect(component.pantallaSolicitud).toBe('DATOS');
    expect(component.datosForm.get('aceptaHabeasData')?.value).toBeTrue();
  });

  it('debe permitir solicitar el código sin exigir los Términos que aparecen después del OTP', () => {
    component.pantallaSolicitud = 'DATOS';
    component.datosForm.patchValue({
      cedula: '12345678',
      placa: 'SXT482',
      celular: '3001234567',
      aceptaHabeasData: true
    });
    const solicitarOtp = spyOn(component.solicitarOtp, 'emit');

    expect(component.datosForm.valid).toBeTrue();
    component.enviarSolicitud();

    expect(solicitarOtp).toHaveBeenCalledWith({
      cedula: '12345678',
      placa: 'SXT482',
      celular: '3001234567',
      aceptaHabeasData: true
    });
  });

  it('debe repintar el contador OnPush y cancelar el temporizador al destruirse', fakeAsync(() => {
    fixture.autoDetectChanges();
    fixture.componentRef.setInput('reenviarEnSegundos', 3);
    fixture.componentRef.setInput('subpaso', 'VERIFICACION');
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('0:03');
    tick(1000);

    expect(component.tiempoRestanteReenvio).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('0:02');

    fixture.destroy();
    const tiempoAlDestruir = component.tiempoRestanteReenvio;
    tick(2000);

    expect(component.tiempoRestanteReenvio).toBe(tiempoAlDestruir);
  }));
});
