import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { IonicModule } from '@ionic/angular';
import { RegistroPage } from '../../registro.page';
import { DocumentosComponent } from './documentos.component';

/** Componente heredado: solo lo usa RegistroPage, que ninguna ruta carga. */
describe('DocumentosComponent (registro heredado)', () => {
  it('should create', () => {
    TestBed.configureTestingModule({
      declarations: [DocumentosComponent],
      imports: [IonicModule.forRoot(), HttpClientTestingModule, RouterTestingModule],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [{ provide: RegistroPage, useValue: {} }]
    });
    TestBed.overrideTemplate(DocumentosComponent, '');
    expect(TestBed.createComponent(DocumentosComponent).componentInstance).toBeTruthy();
  });
});
