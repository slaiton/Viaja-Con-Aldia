import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DocumentoConsentimiento } from '@domain/consentimiento.model';
import { PasoCondicionesComponent } from './paso-condiciones.component';

describe('PasoCondicionesComponent', () => {
  let fixture: ComponentFixture<PasoCondicionesComponent>;
  let component: PasoCondicionesComponent;

  const documento: DocumentoConsentimiento = {
    id: 2,
    codigo: 'TERMINOS_CONDICIONES',
    nombre: 'Términos y Condiciones',
    contenido: 'Documento legal para pruebas.',
    version: 1,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [PasoCondicionesComponent],
      schemas: [NO_ERRORS_SCHEMA],
    });
    fixture = TestBed.createComponent(PasoCondicionesComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('sincroniza la aceptación recibida y la comunica cuando cambia', () => {
    const cambios: boolean[] = [];
    component.cambiarAceptacion.subscribe((valor) => cambios.push(valor));

    fixture.componentRef.setInput('documento', documento);
    fixture.componentRef.setInput('aceptacion', true);
    fixture.detectChanges();
    fixture.nativeElement
      .querySelector('ion-checkbox')
      .dispatchEvent(
        new CustomEvent('ionChange', { detail: { checked: false } }),
      );
    fixture.detectChanges();

    expect(component.aceptacion).toBeTrue();
    expect(cambios).toEqual([false]);
  });

  it('solo emite la aceptación si hay documento y aceptación expresa', () => {
    const aceptar = spyOn(component.aceptar, 'emit');

    component.continuar();
    expect(aceptar).not.toHaveBeenCalled();

    fixture.componentRef.setInput('documento', documento);
    fixture.componentRef.setInput('aceptacion', true);
    fixture.detectChanges();
    const boton = fixture.nativeElement.querySelector('button');

    expect(boton.disabled).toBeFalse();
    component.continuar();

    expect(aceptar).toHaveBeenCalledTimes(1);

    fixture.componentRef.setInput('aceptada', true);
    fixture.detectChanges();
    expect(boton.disabled).toBeTrue();
  });

  it('permite reintentar la carga cuando el documento informa un error', () => {
    const reintentar = spyOn(component.reintentar, 'emit');
    fixture.componentRef.setInput(
      'error',
      'No fue posible cargar el documento.',
    );
    fixture.detectChanges();

    fixture.nativeElement.querySelector('ion-button').click();

    expect(reintentar).toHaveBeenCalledTimes(1);
  });

  it('debe mostrar el estado offline cuando no hay documento, no está cargando y no existe error', () => {
    fixture.componentRef.setInput('documento', null);
    fixture.componentRef.setInput('cargando', false);
    fixture.componentRef.setInput('error', null);

    fixture.detectChanges();

    const offline = fixture.nativeElement.querySelector('.conditions-offline');

    expect(offline).toBeTruthy();
  });

  it('no debe mostrar el estado offline cuando existe un error', () => {
    fixture.componentRef.setInput('documento', null);
    fixture.componentRef.setInput('cargando', false);
    fixture.componentRef.setInput('error', 'Error cargando documento');

    fixture.detectChanges();

    const offline = fixture.nativeElement.querySelector('.conditions-offline');

    expect(offline).toBeFalsy();
  });

  it('no debe mostrar el estado offline durante la carga', () => {
    fixture.componentRef.setInput('documento', null);
    fixture.componentRef.setInput('cargando', true);
    fixture.componentRef.setInput('error', null);

    fixture.detectChanges();

    const offline = fixture.nativeElement.querySelector('.conditions-offline');

    expect(offline).toBeFalsy();
  });
});
