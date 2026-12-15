import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of } from 'rxjs';
import { CatalogosAppApi } from './catalogos-app.api';
import { VehiculoCatalogosApi } from './vehiculo-catalogos.api';

describe('VehiculoCatalogosApi', () => {
  let api: VehiculoCatalogosApi;
  let catalogos: jasmine.SpyObj<CatalogosAppApi>;

  beforeEach(() => {
    catalogos = jasmine.createSpyObj<CatalogosAppApi>('CatalogosAppApi', ['obtenerCatalogo', 'clearCache']);
    catalogos.obtenerCatalogo.and.returnValue(of([{ id: 7, nombre: 'KENWORTH' }]));
    TestBed.configureTestingModule({ providers: [{ provide: CatalogosAppApi, useValue: catalogos }] });
    api = TestBed.inject(VehiculoCatalogosApi);
  });

  it('entrega las opciones con id de texto', async () => {
    expect(await firstValueFrom(api.marcas())).toEqual([{ id: '7', nombre: 'KENWORTH' }]);
    expect(catalogos.obtenerCatalogo).toHaveBeenCalledOnceWith('marcavehiculo', undefined);
  });

  it('pide las líneas con el id numérico de la marca', async () => {
    await firstValueFrom(api.lineasDeMarca('7'));
    expect(catalogos.obtenerCatalogo).toHaveBeenCalledOnceWith('claselinea', 7);
  });
});
