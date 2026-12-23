import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { IonicModule } from '@ionic/angular';
import { RegistroPage } from './registro.page';

/** Pantalla heredada: ninguna ruta la carga. */
describe('RegistroPage', () => {
  it('should create', () => {
    TestBed.configureTestingModule({
      declarations: [RegistroPage],
      imports: [IonicModule.forRoot(), HttpClientTestingModule, ReactiveFormsModule, RouterTestingModule],
      schemas: [NO_ERRORS_SCHEMA]
    });
    TestBed.overrideTemplate(RegistroPage, '');
    expect(TestBed.createComponent(RegistroPage).componentInstance).toBeTruthy();
  });
});
