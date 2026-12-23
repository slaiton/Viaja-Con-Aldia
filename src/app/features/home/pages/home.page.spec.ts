import { HttpClientTestingModule } from '@angular/common/http/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterTestingModule } from '@angular/router/testing';
import { IonicModule } from '@ionic/angular';
import { HomePage } from './home.page';

describe('HomePage', () => {
  // La ruta exige sesión y toda sesión guarda la placa: la página cuenta con ella al construirse.
  beforeEach(() => localStorage.setItem('placa', JSON.stringify('ABC123')));
  afterEach(() => localStorage.removeItem('placa'));

  it('separa letras y números de la placa en uso', () => {
    TestBed.configureTestingModule({
      declarations: [HomePage],
      imports: [IonicModule.forRoot(), HttpClientTestingModule, ReactiveFormsModule, RouterTestingModule],
      schemas: [NO_ERRORS_SCHEMA]
    });
    TestBed.overrideTemplate(HomePage, '');
    const page = TestBed.createComponent(HomePage).componentInstance;
    expect([page.placaLetras, page.placaNum]).toEqual(['ABC', '123']);
  });
});
