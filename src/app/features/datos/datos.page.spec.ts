import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { AlertController, LoadingController } from '@ionic/angular';
import { DatosPage } from './datos.page';
import { DocumentosFacade } from './documentos.facade';

describe('DatosPage', () => {
  let fixture: ComponentFixture<DatosPage>;
  let facade: jasmine.SpyObj<DocumentosFacade>;
  let router: jasmine.SpyObj<Router>;

  beforeEach(() => {
    facade = jasmine.createSpyObj<DocumentosFacade>('DocumentosFacade', ['getToken', 'getPlaca', 'getDocumentosYVigencias']);
    facade.getPlaca.and.returnValue('ABC123');
    facade.getDocumentosYVigencias.and.resolveTo({
      documentos: [],
      semaforo: { alDia: 3, porVencer: 1, vencidos: 0 }
    } as never);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    TestBed.configureTestingModule({
      declarations: [DatosPage],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: DocumentosFacade, useValue: facade },
        { provide: Router, useValue: router },
        { provide: LoadingController, useValue: {} },
        { provide: AlertController, useValue: {} }
      ]
    });
    TestBed.overrideTemplate(DatosPage, '');
    fixture = TestBed.createComponent(DatosPage);
  });

  it('sin sesión envía al login y no consulta documentos', async () => {
    facade.getToken.and.returnValue('');
    await fixture.componentInstance.ngOnInit();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/login']);
    expect(facade.getDocumentosYVigencias).not.toHaveBeenCalled();
  });

  it('con sesión carga los documentos de la placa en uso', async () => {
    facade.getToken.and.returnValue('token-inventado');
    await fixture.componentInstance.ngOnInit();
    const { placaActual, cargando } = fixture.componentInstance;
    expect([placaActual, cargando]).toEqual(['ABC123', false]);
    expect(facade.getDocumentosYVigencias).toHaveBeenCalledTimes(1);
  });
});
