import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { TramiteDetalle } from '@core/models/tramite-registro.model';
import { DatosSolicitudVehiculo } from '@core/models/vehiculo.model';
import { DevicePlatformService } from '@core/platform/device-platform.service';
import { AceptarConsentimientoResult } from '@domain/consentimiento.model';
import { ConsentimientosApi } from '@domain/consentimientos.api';
import { TramiteRegistroApi } from '@domain/tramite-registro.api';
import { EnvioSolicitudService } from './envio-solicitud.service';

const FRONTAL = 'data:image/webp;base64,AAAA';
const REMOLQUE = 'data:image/webp;base64,BBBB';

const detalle = (entidades: string[] = ['VEHICULO']): TramiteDetalle =>
  ({ id: 501, estado: 'BORRADOR', items: entidades.map((entidad) => ({ entidad, datos: {} })), archivos: [] }) as unknown as TramiteDetalle;

const datos = (placaRemolque: string | null): DatosSolicitudVehiculo => ({
  modelo: '2018',
  clase: 'TRACTOCAMION',
  marca: '',
  linea: '',
  carroceria: '',
  color: '',
  empresaGps: '',
  usuarioGps: '',
  claveGps: '',
  placaRemolque,
});

describe('EnvioSolicitudService', () => {
  let servicio: EnvioSolicitudService;
  let tramites: jasmine.SpyObj<TramiteRegistroApi>;
  let consentimientos: jasmine.SpyObj<ConsentimientosApi>;

  beforeEach(() => {
    tramites = jasmine.createSpyObj<TramiteRegistroApi>('TramiteRegistroApi', [
      'obtenerDetalleTramite',
      'guardarItemTramite',
      'eliminarItemTramite',
      'subirArchivoTramite',
      'enviarTramite',
    ]);
    tramites.guardarItemTramite.and.returnValue(of(detalle()));
    tramites.eliminarItemTramite.and.returnValue(of(detalle()));
    tramites.subirArchivoTramite.and.returnValue(of(detalle()));
    consentimientos = jasmine.createSpyObj<ConsentimientosApi>('ConsentimientosApi', [
      'obtenerCondicionesGenerales',
      'aceptarCondicionesGenerales',
    ]);
    TestBed.configureTestingModule({
      providers: [
        EnvioSolicitudService,
        { provide: TramiteRegistroApi, useValue: tramites },
        { provide: ConsentimientosApi, useValue: consentimientos },
        { provide: DevicePlatformService, useValue: { getDeviceMetadata: async () => ({ plataforma: 'android' }) } },
      ],
    });
    servicio = TestBed.inject(EnvioSolicitudService);
  });

  it('guarda el ítem del vehículo: sin él quedaría pendiente para siempre', async () => {
    await servicio.guardar(501, datos(null), {});
    expect(tramites.guardarItemTramite).toHaveBeenCalledOnceWith(501, 'vehiculo', {
      modelo: '2018',
      clase_vehiculo: 'TRACTOCAMION',
    });
    expect(tramites.subirArchivoTramite).not.toHaveBeenCalled();
  });

  it('con remolque guarda su ítem antes de subir las fotos', async () => {
    await servicio.guardar(501, datos('R12345'), { frontal: FRONTAL, remolque: REMOLQUE });
    expect(tramites.guardarItemTramite).toHaveBeenCalledWith(501, 'trailer', { placa_trailer: 'R12345' });
    expect(tramites.subirArchivoTramite.calls.allArgs()).toEqual([
      [501, { entidad: 'vehiculo', tipo: 'vista_frontal', data64: FRONTAL }],
      [501, { entidad: 'trailer', tipo: 'foto_trailer', data64: REMOLQUE }],
    ]);
    expect(tramites.guardarItemTramite).toHaveBeenCalledBefore(tramites.subirArchivoTramite);
  });

  it('si ya no lleva remolque quita el que estaba y no sube su foto', async () => {
    tramites.guardarItemTramite.and.returnValue(of(detalle(['VEHICULO', 'TRAILER'])));
    await servicio.guardar(501, datos(null), { remolque: REMOLQUE });
    expect(tramites.eliminarItemTramite).toHaveBeenCalledOnceWith(501, 'trailer');
    expect(tramites.subirArchivoTramite).not.toHaveBeenCalled();
  });

  it('al reintentar no vuelve a subir la foto que ya llegó', async () => {
    await servicio.guardar(501, datos(null), { frontal: FRONTAL });
    await servicio.guardar(501, datos(null), { frontal: FRONTAL });
    expect(tramites.subirArchivoTramite).toHaveBeenCalledTimes(1);

    servicio.reiniciar();
    await servicio.guardar(502, datos(null), { frontal: FRONTAL });
    expect(tramites.subirArchivoTramite).toHaveBeenCalledTimes(2);
  });

  it('si la foto falla la vuelve a subir en el siguiente intento', async () => {
    tramites.subirArchivoTramite.and.returnValue(throwError(() => new Error('x')));
    await expectAsync(servicio.guardar(501, datos(null), { frontal: FRONTAL })).toBeRejected();
    tramites.subirArchivoTramite.and.returnValue(of(detalle()));
    await servicio.guardar(501, datos(null), { frontal: FRONTAL });
    expect(tramites.subirArchivoTramite).toHaveBeenCalledTimes(2);
  });

  it('acepta las condiciones con la plataforma en mayúsculas', async () => {
    consentimientos.aceptarCondicionesGenerales.and.returnValue(of({} as AceptarConsentimientoResult));
    await servicio.aceptarCondiciones();
    expect(consentimientos.aceptarCondicionesGenerales).toHaveBeenCalledOnceWith({ plataforma: 'ANDROID' });
  });
});
