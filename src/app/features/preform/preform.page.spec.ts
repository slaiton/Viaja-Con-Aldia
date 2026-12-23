import { TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ActionSheetController, AlertController } from '@ionic/angular';
import { BehaviorSubject } from 'rxjs';
import { PreformPage } from './preform.page';
import { PreoperacionalFacade } from './preoperacional.facade';

describe('PreformPage', () => {
  it('prepara el preoperacional de la placa recibida, o de la que está en uso', async () => {
    const queryParams = new BehaviorSubject<Record<string, string>>({ placa: 'ABC123' });
    const facade = jasmine.createSpyObj<PreoperacionalFacade>('PreoperacionalFacade', ['inicializar']);
    facade.inicializar.and.resolveTo();
    TestBed.configureTestingModule({
      declarations: [PreformPage],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: PreoperacionalFacade, useValue: facade },
        { provide: ActivatedRoute, useValue: { queryParams } },
        { provide: Router, useValue: {} },
        { provide: AlertController, useValue: {} },
        { provide: ActionSheetController, useValue: {} }
      ]
    });
    TestBed.overrideTemplate(PreformPage, '');
    TestBed.createComponent(PreformPage).detectChanges();
    expect(facade.inicializar).toHaveBeenCalledOnceWith('ABC123');

    queryParams.next({});
    expect(facade.inicializar.calls.mostRecent().args).toEqual([undefined]);
  });
});
