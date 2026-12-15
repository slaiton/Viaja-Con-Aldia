import { TestBed } from '@angular/core/testing';
import { Observable, Subject, firstValueFrom, of, throwError } from 'rxjs';
import { OpcionCatalogo } from '@core/models/opcion-catalogo.model';
import { PlatformCameraService } from '@core/platform/camera-platform.service';
import { ImageCompressionService } from '@core/services/image-compression.service';
import { VehiculoCatalogosApi } from '@domain/vehiculo-catalogos.api';
import { FormularioVehiculoFacade, FormularioVehiculoVm } from './formulario-vehiculo.facade';

const opciones = (nombre: string, id = '1'): Observable<OpcionCatalogo[]> => of([{ id, nombre }]);

describe('FormularioVehiculoFacade', () => {
  let facade: FormularioVehiculoFacade;
  let catalogos: jasmine.SpyObj<VehiculoCatalogosApi>;
  let camera: jasmine.SpyObj<PlatformCameraService>;
  let compresor: jasmine.SpyObj<ImageCompressionService>;

  const vm = (): Promise<FormularioVehiculoVm> => firstValueFrom(facade.vm$);

  beforeEach(() => {
    catalogos = jasmine.createSpyObj<VehiculoCatalogosApi>('VehiculoCatalogosApi', [
      'clases',
      'marcas',
      'colores',
      'carrocerias',
      'proveedoresGps',
      'lineasDeMarca',
      'limpiarCache',
    ]);
    catalogos.clases.and.returnValue(opciones('TRACTOCAMION'));
    catalogos.marcas.and.returnValue(opciones('KENWORTH', '7'));
    catalogos.colores.and.returnValue(opciones('BLANCO'));
    catalogos.carrocerias.and.returnValue(opciones('ESTACAS'));
    catalogos.proveedoresGps.and.returnValue(opciones('GPS PRUEBA'));
    catalogos.lineasDeMarca.and.returnValue(opciones('T800'));
    camera = jasmine.createSpyObj<PlatformCameraService>('PlatformCameraService', ['getPhoto', 'fuentePorDefecto']);
    compresor = jasmine.createSpyObj<ImageCompressionService>('ImageCompressionService', ['compressImage']);
    TestBed.configureTestingModule({
      providers: [
        FormularioVehiculoFacade,
        { provide: VehiculoCatalogosApi, useValue: catalogos },
        { provide: PlatformCameraService, useValue: camera },
        { provide: ImageCompressionService, useValue: compresor },
      ],
    });
    facade = TestBed.inject(FormularioVehiculoFacade);
  });

  it('carga los catálogos y las líneas de la marca que ya estaba puesta', async () => {
    await facade.cargarCatalogos('Kenworth');
    const { catalogos: cargados, cargando, errorCatalogos } = await vm();
    expect(catalogos.lineasDeMarca).toHaveBeenCalledOnceWith('7');
    expect(cargados.lineas.map((l) => l.nombre)).toEqual(['T800']);
    expect(cargando).toEqual({ base: false, lineas: false });
    expect(errorCatalogos).toBeFalse();
  });

  it('un catálogo vacío se avisa como fallo y al reintentar se limpia la caché', async () => {
    catalogos.clases.and.returnValue(of([]));
    await facade.cargarCatalogos();
    expect((await vm()).errorCatalogos).toBeTrue();
    catalogos.clases.and.returnValue(opciones('TRACTOCAMION'));
    await facade.cargarCatalogos();
    expect(catalogos.limpiarCache).toHaveBeenCalledTimes(1);
    expect((await vm()).errorCatalogos).toBeFalse();
  });

  it('color y GPS sin publicar en Aldia no son un fallo', async () => {
    catalogos.colores.and.returnValue(of([]));
    catalogos.proveedoresGps.and.returnValue(of([]));
    await facade.cargarCatalogos();
    expect((await vm()).errorCatalogos).toBeFalse();
  });

  it('si el conductor cambia de marca rápido gana la última', async () => {
    const lenta$ = new Subject<OpcionCatalogo[]>();
    catalogos.lineasDeMarca.withArgs('1').and.returnValue(lenta$);
    const primera = facade.elegirMarca({ id: '1', nombre: 'LENTA' });
    await facade.elegirMarca({ id: '7', nombre: 'KENWORTH' });
    lenta$.next([{ id: '9', nombre: 'DE OTRA MARCA' }]);
    await primera;
    expect((await vm()).catalogos.lineas.map((l) => l.nombre)).toEqual(['T800']);
  });

  it('si las líneas fallan deja la lista vacía y no se queda cargando', async () => {
    catalogos.lineasDeMarca.and.returnValue(throwError(() => new Error('x')));
    await facade.elegirMarca({ id: '7', nombre: 'KENWORTH' });
    const { catalogos: cargados, cargando } = await vm();
    expect([cargados.lineas.length, cargando.lineas]).toEqual([0, false]);
  });

  it('guarda la foto comprimida y la olvida al reiniciar', async () => {
    camera.getPhoto.and.resolveTo({ dataUrl: 'data:original' } as never);
    compresor.compressImage.and.resolveTo({ dataUrl: 'data:comprimida' } as never);
    expect(await facade.tomarFoto('frontal')).toBe('ok');
    expect(facade.fotos).toEqual({ frontal: 'data:comprimida' });
    facade.reiniciar();
    expect(facade.fotos).toEqual({});
  });

  it('distingue cerrar la cámara de un fallo', async () => {
    camera.getPhoto.and.rejectWith(new Error('User cancelled photos app'));
    expect(await facade.tomarFoto('frontal')).toBe('cancelada');
    camera.getPhoto.and.rejectWith(new Error('Sin permiso'));
    expect(await facade.tomarFoto('frontal')).toBe('error');
    expect((await vm()).fotoEnProceso).toBeNull();
  });
});
