import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConsultaRegistroComponent } from './consulta-registro.component';

describe('ConsultaRegistroComponent', () => {
  let fixture: ComponentFixture<ConsultaRegistroComponent>;
  const texto = (): string => fixture.nativeElement.textContent;

  beforeEach(() => {
    TestBed.configureTestingModule({ declarations: [ConsultaRegistroComponent], schemas: [NO_ERRORS_SCHEMA] });
    fixture = TestBed.createComponent(ConsultaRegistroComponent);
    fixture.detectChanges();
  });

  it('mientras consulta no ofrece acciones', () => {
    expect(texto()).toContain('Consultando tu registro');
    expect(fixture.nativeElement.querySelector('ion-button')).toBeNull();
  });

  it('si falla muestra el motivo y deja reintentar o salir', () => {
    const eventos: string[] = [];
    fixture.componentInstance.reintentar.subscribe(() => eventos.push('reintentar'));
    fixture.componentInstance.cerrarSesion.subscribe(() => eventos.push('cerrar'));
    fixture.componentRef.setInput('error', 'Sin conexión');
    fixture.detectChanges();
    expect(texto()).toContain('Sin conexión');
    fixture.nativeElement.querySelectorAll('ion-button').forEach((boton: HTMLElement) => boton.click());
    expect(eventos).toEqual(['reintentar', 'cerrar']);
  });
});
