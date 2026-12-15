import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, firstValueFrom, of, throwError } from 'rxjs';
import { VehiculoListItem } from '@core/models/vehiculo.model';
import { PlatformNetworkService } from '@core/platform/network-platform.service';
import { SessionStore } from '@core/session/session.store';
import { ConductorApi } from '@domain/conductor.api';
import { MisVehiculosApi } from '@domain/mis-vehiculos.api';
import { CodigoErrorVehiculo } from '@domain/vehiculo-error.mapper';
import { VehiculosFacade, VehiculosVm } from './vehiculos.facade';

/** Datos inventados: ninguna placa corresponde a un vehículo real. */
const vehiculo = (placa: string, cambios: Partial<VehiculoListItem> = {}): VehiculoListItem => ({
  placa,
  situacion: 'disponible',
  oficial: true,
  clase: null,
  marca: null,
  modelo: null,
  documentos: null,
  tramiteId: null,
  motivoRechazo: null,
  ...cambios,
});

const fallo = (status: number, error?: string) =>
  throwError(() => new HttpErrorResponse({ status, error: error ? { success: false, error, message: `Texto de ${error}` } : null }));

describe('VehiculosFacade', () => {
  let facade: VehiculosFacade;
  let api: jasmine.SpyObj<MisVehiculosApi>;
  let session: jasmine.SpyObj<SessionStore>;
  let conductor: jasmine.SpyObj<ConductorApi>;
  let online$: BehaviorSubject<boolean>;

  const vm = (): Promise<VehiculosVm> => firstValueFrom(facade.vm$);

  beforeEach(() => {
    api = jasmine.createSpyObj<MisVehiculosApi>('MisVehiculosApi', ['listar', 'listaGuardada', 'usar', 'quitar']);
    session = jasmine.createSpyObj<SessionStore>('SessionStore', ['actualizarPlacaActiva', 'clearSession']);
    conductor = jasmine.createSpyObj<ConductorApi>('ConductorApi', ['clearMemoryCache']);
    online$ = new BehaviorSubject<boolean>(true);
    api.listar.and.returnValue(of([vehiculo('AAA111', { situacion: 'en-uso' }), vehiculo('BBB222')]));
    api.listaGuardada.and.resolveTo(null);
    TestBed.configureTestingModule({
      providers: [
        VehiculosFacade,
        { provide: MisVehiculosApi, useValue: api },
        { provide: SessionStore, useValue: session },
        { provide: ConductorApi, useValue: conductor },
        { provide: PlatformNetworkService, useValue: { isOnline$: online$ } },
      ],
    });
    facade = TestBed.inject(VehiculosFacade);
  });

  describe('cargar', () => {
    it('pasa de cargando a listo', async () => {
      expect((await vm()).estado).toBe('cargando');
      expect(await facade.cargar()).toBeNull();
      const { estado, vehiculos, soloLectura } = await vm();
      expect(estado).toBe('listo');
      expect(vehiculos.length).toBe(2);
      expect(soloLectura).toBeFalse();
    });

    it('sin respuesta muestra la copia guardada en modo de solo lectura', async () => {
      api.listar.and.returnValue(fallo(0));
      api.listaGuardada.and.resolveTo([vehiculo('AAA111')]);
      expect((await facade.cargar())?.codigo).toBe(CodigoErrorVehiculo.SinRespuesta);
      const { estado, desactualizada, soloLectura } = await vm();
      expect([estado, desactualizada, soloLectura]).toEqual(['listo', true, true]);
    });

    it('sin copia guardada muestra el error', async () => {
      api.listar.and.returnValue(fallo(0));
      await facade.cargar();
      expect((await vm()).estado).toBe('error');
    });

    it('un fallo del servidor no usa la copia, pero conserva la lista que ya se veía', async () => {
      await facade.cargar();
      api.listar.and.returnValue(fallo(500));
      await facade.cargar();
      const { estado, vehiculos, desactualizada } = await vm();
      expect([estado, vehiculos.length, desactualizada]).toEqual(['listo', 2, false]);
      expect(api.listaGuardada).not.toHaveBeenCalled();
    });

    it('al volver la señal reemplaza la copia guardada', async () => {
      online$.next(false);
      api.listar.and.returnValue(fallo(0));
      api.listaGuardada.and.resolveTo([vehiculo('AAA111')]);
      await facade.cargar();
      api.listar.and.returnValue(of([vehiculo('AAA111'), vehiculo('BBB222')]));
      online$.next(true);
      await Promise.resolve();
      const { vehiculos, soloLectura } = await vm();
      expect([vehiculos.length, soloLectura]).toEqual([2, false]);
    });

    it('queda en solo lectura mientras el teléfono no tenga conexión', async () => {
      await facade.cargar();
      online$.next(false);
      expect((await vm()).soloLectura).toBeTrue();
    });
  });

  describe('usar', () => {
    beforeEach(() => facade.cargar());

    it('cambia la placa de la sesión sin cerrarla y recarga', async () => {
      api.usar.and.returnValue(of('BBB222'));
      expect(await facade.usar('BBB222')).toBeNull();
      expect(session.actualizarPlacaActiva).toHaveBeenCalledOnceWith('BBB222');
      expect(conductor.clearMemoryCache).toHaveBeenCalledTimes(1);
      expect(session.clearSession).not.toHaveBeenCalled();
      expect(api.listar).toHaveBeenCalledTimes(2);
      expect((await vm()).placaOcupada).toBeNull();
    });

    it('YA_ES_ACTUAL se toma como hecho', async () => {
      api.usar.and.returnValue(fallo(409, CodigoErrorVehiculo.YaEsActual));
      expect(await facade.usar('BBB222')).toBeNull();
      expect(session.actualizarPlacaActiva).toHaveBeenCalledOnceWith('BBB222');
    });

    it('si falta el código del propietario lo avisa sin tocar la sesión ni recargar', async () => {
      api.usar.and.returnValue(fallo(403, CodigoErrorVehiculo.CodigoPropietarioRequerido));
      expect((await facade.usar('BBB222'))?.codigo).toBe(CodigoErrorVehiculo.CodigoPropietarioRequerido);
      expect(session.actualizarPlacaActiva).not.toHaveBeenCalled();
      expect(api.listar).toHaveBeenCalledTimes(1);
      expect((await vm()).placaOcupada).toBeNull();
    });

    it('VEHICULO_OCUPADO devuelve el mensaje y no toca la sesión', async () => {
      api.usar.and.returnValue(fallo(409, 'VEHICULO_OCUPADO'));
      expect((await facade.usar('BBB222'))?.mensaje).toBe('Texto de VEHICULO_OCUPADO');
      expect(session.actualizarPlacaActiva).not.toHaveBeenCalled();
    });

    it('sin respuesta confirma con la lista si el cambio alcanzó a hacerse', async () => {
      api.usar.and.returnValue(fallo(0));
      api.listar.and.returnValue(of([vehiculo('AAA111'), vehiculo('BBB222', { situacion: 'en-uso' })]));
      expect(await facade.usar('BBB222')).toBeNull();
      expect(session.actualizarPlacaActiva).toHaveBeenCalledOnceWith('BBB222');
    });

    it('sin respuesta y sin lista nueva no da el cambio por hecho', async () => {
      api.usar.and.returnValue(fallo(0));
      api.listar.and.returnValue(fallo(0));
      expect((await facade.usar('BBB222'))?.codigo).toBe(CodigoErrorVehiculo.SinRespuesta);
      expect(session.actualizarPlacaActiva).not.toHaveBeenCalled();
    });
  });

  describe('quitar', () => {
    beforeEach(() => facade.cargar());

    it('saca el vehículo de la lista aunque la recarga falle', async () => {
      api.quitar.and.returnValue(of(undefined));
      api.listar.and.returnValue(fallo(0));
      expect(await facade.quitar('BBB222')).toBeNull();
      expect((await vm()).vehiculos.map((v) => v.placa)).toEqual(['AAA111']);
    });

    it('VEHICULO_NO_EN_LISTA refresca sin mostrar error', async () => {
      api.quitar.and.returnValue(fallo(404, CodigoErrorVehiculo.VehiculoNoEnLista));
      expect(await facade.quitar('BBB222')).toBeNull();
      expect(api.listar).toHaveBeenCalledTimes(2);
    });

    it('ES_VEHICULO_ACTUAL devuelve el mensaje y refresca', async () => {
      api.quitar.and.returnValue(fallo(409, CodigoErrorVehiculo.EsVehiculoActual));
      expect((await facade.quitar('AAA111'))?.codigo).toBe(CodigoErrorVehiculo.EsVehiculoActual);
      expect(api.listar).toHaveBeenCalledTimes(2);
    });

    it('sin respuesta y con la copia vieja no afirma que se quitó', async () => {
      api.quitar.and.returnValue(fallo(0));
      api.listar.and.returnValue(fallo(0));
      expect((await facade.quitar('BBB222'))?.codigo).toBe(CodigoErrorVehiculo.SinRespuesta);
    });
  });
});
