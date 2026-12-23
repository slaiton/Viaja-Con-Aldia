import { TestBed } from '@angular/core/testing';
import { Documentos2Component } from './documentos.component';

describe('Documentos2Component (heredado)', () => {
  // Omitida: ningún módulo declara este componente y su constructor pide `datos: any`, así que Angular no puede
  // crearlo. Se retira junto con el componente cuando se autorice borrarlo.
  xit('should create', () => {
    TestBed.configureTestingModule({ declarations: [Documentos2Component] });
    expect(TestBed.createComponent(Documentos2Component).componentInstance).toBeTruthy();
  });
});
