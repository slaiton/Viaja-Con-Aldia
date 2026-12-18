import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { TramiteDetalle } from '@core/models/tramite-registro.model';
import { DatosSolicitudVehiculo } from '@core/models/vehiculo.model';
import { CodigoErrorVehiculo as Codigo } from '@domain/vehiculo-error.mapper';
import { AgregarVehiculoVm } from './agregar-vehiculo.vm';
import { FormularioVehiculoFacade } from './formulario-vehiculo.facade';
import { AgregarVehiculoStore } from './services/agregar-vehiculo.store';
import { EnvioSolicitudService } from './services/envio-solicitud.service';
import { SolicitudVehiculoFacade } from './solicitud-vehiculo.facade';

/** Datos inventados. */
const PLACA = 'ABC123';

const tramite = (cambios: Partial<TramiteDetalle> = {}): TramiteDetalle => ({
  id: 501,
  tipo: 'NUEVO_VEHICULO',
  estado: 'BORRADOR',
  placa: PLACA,
  enviadoAt: null,
  revisadoAt: null,
  motivoRechazo: null,
  correcciones: [],
  items: [],
  archivos: [],
  eventos: [],
  ...cambios,
});

const datos: DatosSolicitudVehiculo = {
  modelo: '2018',
  clase: 'TRACTOCAMION',
  marca: 'KENWORTH',
  linea: 'T800',
  carroceria: 'ESTACAS',
  color: 'BLANCO',
  empresaGps: 'GPS PRUEBA',
  usuarioGps: 'usuario',
  claveGps: 'clave',
  placaRemolque: null,
};

const errorHttp = (status: number, error?: string): HttpErrorResponse =>
  new HttpErrorResponse({ status, error: error ? { success: false, error, message: `Texto de ${error}` } : null });

describe('SolicitudVehiculoFacade', () => {
  let facade: SolicitudVehiculoFacade;
  let store: AgregarVehiculoStore;
  let envio: jasmine.SpyObj<EnvioSolicitudService>;
  let formulario: jasmine.SpyObj<FormularioVehiculoFacade>;

  const vm = (): AgregarVehiculoVm => store.estado;

  beforeEach(() => {
    envio = jasmine.createSpyObj<EnvioSolicitudService>('EnvioSolicitudService', [
      'reiniciar',
      'leer',
      'guardar',
      'enviar',
      'condiciones',
      'aceptarCondiciones',
    ]);
    formulario = jasmine.createSpyObj<FormularioVehiculoFacade>(
      'FormularioVehiculoFacade',
      ['reiniciar', 'cargarCatalogos'],
      { fotos: { frontal: 'data:image/webp;base64,AAAA' } },
    );
    formulario.cargarCatalogos.and.resolveTo();
    envio.guardar.and.resolveTo();
    envio.aceptarCondiciones.and.resolveTo();
    TestBed.configureTestingModule({
      providers: [
        SolicitudVehiculoFacade,
        AgregarVehiculoStore,
        { provide: EnvioSolicitudService, useValue: envio },
        { provide: FormularioVehiculoFacade, useValue: formulario },
      ],
    });
    facade = TestBed.inject(SolicitudVehiculoFacade);
    store = TestBed.inject(AgregarVehiculoStore);
  });

  describe('abrir', () => {
    it('recupera lo escrito y las fotos ya cargadas', async () => {
      envio.leer.and.resolveTo(
        tramite({
          items: [{ entidad: 'VEHICULO', accion: 'CREAR', llave: PLACA, datos: { marca: 'KENWORTH' } }],
          archivos: [
            { id: 1, entidad: 'VEHICULO', tipo: 'vista_frontal', mime: 'image/webp', tamano: 1, subidoAt: '' },
          ],
        }),
      );
      await facade.abrir(501);
      expect([vm().paso, vm().datosIniciales.marca]).toEqual(['formulario', 'KENWORTH']);
      expect(vm().fotosCargadas).toEqual(['frontal']);
      expect(formulario.cargarCatalogos).toHaveBeenCalledOnceWith('KENWORTH');
    });

    it('si ya se envió muestra que está en revisión', async () => {
      envio.leer.and.resolveTo(tramite({ estado: 'ENVIADO', enviadoAt: '2026-12-10 08:00:00' }));
      await facade.abrir(501);
      expect(vm()).toEqual(jasmine.objectContaining({ paso: 'revision', enviadoAt: '2026-12-10 08:00:00' }));
    });

    it('si no puede abrirla ofrece reintentar', async () => {
      store.iniciar({ paso: 'cargando', placa: PLACA });
      envio.leer.and.rejectWith(errorHttp(500));
      await facade.abrir(501);
      expect([vm().paso, vm().ocupado]).toEqual(['cargando', false]);
      expect(vm().error).toBeTruthy();

      envio.leer.and.resolveTo(tramite());
      await facade.reintentarApertura();
      expect(vm().paso).toBe('formulario');
    });

    it('si ya la aprobaron o rechazaron cierra para actualizar la lista', async () => {
      envio.leer.and.resolveTo(tramite({ estado: 'RECHAZADO' }));
      expect(await facade.abrir(501)).toEqual({ motivo: 'cambio-estado' });
    });
  });

  describe('enviar', () => {
    beforeEach(() => {
      facade.mostrar(tramite());
    });

    it('guarda, envía y muestra la revisión', async () => {
      envio.enviar.and.resolveTo(tramite({ estado: 'ENVIADO', enviadoAt: '2026-12-15 10:00:00' }));
      await facade.enviar(datos);
      expect(envio.guardar).toHaveBeenCalledOnceWith(501, datos, { frontal: 'data:image/webp;base64,AAAA' });
      const { paso, enviando } = vm();
      expect([paso, enviando]).toEqual(['revision', false]);
    });

    it('solo si Aldia exige las condiciones las muestra, y al aceptarlas envía sin guardar otra vez', async () => {
      envio.condiciones.and.resolveTo({ titulo: 'Condiciones' } as never);
      envio.enviar.and.rejectWith(errorHttp(422, Codigo.CondicionesNoAceptadas));
      await facade.enviar(datos);
      expect(vm().paso).toBe('condiciones');

      envio.enviar.and.resolveTo(tramite({ estado: 'ENVIADO' }));
      await facade.aceptarCondiciones();
      expect(envio.aceptarCondiciones).toHaveBeenCalledTimes(1);
      expect(envio.guardar).toHaveBeenCalledTimes(1);
      expect(vm().paso).toBe('revision');
    });

    it('CONDICIONES_NO_CONFIGURADAS deja el formulario con el mensaje', async () => {
      envio.enviar.and.rejectWith(errorHttp(422, 'CONDICIONES_NO_CONFIGURADAS'));
      await facade.enviar(datos);
      expect(vm()).toEqual(
        jasmine.objectContaining({ paso: 'formulario', error: 'Texto de CONDICIONES_NO_CONFIGURADAS' }),
      );
    });

    it('sin respuesta revisa si el envío alcanzó a llegar', async () => {
      envio.enviar.and.rejectWith(errorHttp(0));
      envio.leer.and.resolveTo(tramite({ estado: 'ENVIADO' }));
      await facade.enviar(datos);
      expect(vm().paso).toBe('revision');
    });

    it('sin respuesta y con el trámite en borrador deja reintentar sin perder lo escrito', async () => {
      envio.guardar.and.rejectWith(errorHttp(0));
      envio.leer.and.resolveTo(tramite());
      await facade.enviar(datos);
      const { paso, error, enviando, datosIniciales } = vm();
      expect([paso, enviando, datosIniciales.color]).toEqual(['formulario', false, 'BLANCO']);
      expect(error).toBeTruthy();
    });
  });
});
