import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import { IonicModule } from '@ionic/angular';
import { OpcionCatalogo } from '@core/models/opcion-catalogo.model';
import { CatalogPickerComponent } from './catalog-picker.component';

@Component({
  standalone: true,
  imports: [CatalogPickerComponent, ReactiveFormsModule],
  template: `<app-catalog-picker etiqueta="Marca" [opciones]="opciones" [formControl]="control"></app-catalog-picker>`,
})
class AnfitrionComponent {
  opciones: OpcionCatalogo[] = [
    { id: '1', nombre: 'KENWORTH' },
    { id: '2', nombre: 'Mercedes-Benz' },
    { id: '3', nombre: 'CHEVROLET' },
  ];
  control = new FormControl<OpcionCatalogo | null>(null);
}

describe('CatalogPickerComponent', () => {
  let fixture: ComponentFixture<AnfitrionComponent>;
  let anfitrion: AnfitrionComponent;
  let picker: CatalogPickerComponent;

  const buscarTexto = (valor: string): void =>
    picker.buscar(new CustomEvent('ionInput', { detail: { value: valor } }));

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AnfitrionComponent, IonicModule.forRoot()],
    }).compileComponents();
    fixture = TestBed.createComponent(AnfitrionComponent);
    anfitrion = fixture.componentInstance;
    fixture.detectChanges();
    picker = fixture.debugElement.query(By.directive(CatalogPickerComponent)).componentInstance;
  });

  it('muestra el valor del formulario', () => {
    anfitrion.control.setValue({ id: '3', nombre: 'CHEVROLET' });
    fixture.detectChanges();
    const texto = fixture.nativeElement.querySelector('.picker-valor').textContent;
    expect(texto).toContain('CHEVROLET');
  });

  it('filtra sin importar mayúsculas ni tildes', () => {
    picker.abrir();
    buscarTexto('mercedes');
    expect(picker.filtradas.map((o) => o.id)).toEqual(['2']);
    buscarTexto('');
    expect(picker.filtradas.length).toBe(3);
  });

  it('al elegir actualiza el formulario, emite la opción y se cierra', () => {
    const emitidas: OpcionCatalogo[] = [];
    picker.seleccion.subscribe((opcion: OpcionCatalogo) => emitidas.push(opcion));
    picker.abrir();

    picker.elegir(anfitrion.opciones[0]);

    expect(anfitrion.control.value).toEqual({ id: '1', nombre: 'KENWORTH' });
    expect(emitidas).toEqual([anfitrion.opciones[0]]);
    expect(picker.abierto).toBeFalse();
    expect(anfitrion.control.touched).toBeTrue();
  });

  it('no se abre si el control está deshabilitado', () => {
    anfitrion.control.disable();
    fixture.detectChanges();
    picker.abrir();
    expect(picker.abierto).toBeFalse();
  });

  it('actualiza el filtro si llegan opciones nuevas con la lista abierta', () => {
    picker.abrir();
    buscarTexto('t');
    anfitrion.opciones = [{ id: '9', nombre: 'T800' }];
    fixture.detectChanges();
    expect(picker.filtradas.map((o) => o.id)).toEqual(['9']);
  });
});
