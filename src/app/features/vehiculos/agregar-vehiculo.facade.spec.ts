import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { TramiteDetalle } from '@core/models/tramite-registro.model';
import {
  DatosSolicitudVehiculo,
  FichaVehiculo,
  ResultadoValidacion,
  VehiculoListItem,
} from '@core/models/vehiculo.model';
import { MisVehiculosApi } from '@domain/mis-vehiculos.api';
import { CodigoErrorVehiculo as Codigo } from '@domain/vehiculo-error.mapper';
import { AgregarVehiculoFacade } from './agregar-vehiculo.facade';
import { AgregarVehiculoVm, MensajeCodigo } from './agregar-vehiculo.vm';
import { FormularioVehiculoFacade } from './formulario-vehiculo.facade';
import { EnvioSolicitudService } from './services/envio-solicitud.service';
import { UltimoCodigoStore } from './services/ultimo-codigo.store';

/** Datos inventados. */
const PLACA = 'ABC123';
const CELULAR = '+57 300 *** 4567';

const tramite = (cambios: Partial<TramiteDetalle> = {}): TramiteDetalle => ({
  id: 501,
  tipo: 'NUEVO_VEHICULO',
  estado: 'BORRADOR',
  placa: PLACA,
  enviadoAt: null,
  revisadoAt: null,
  motivoRechazo: null,
  items: [],
  archivos: [],
  eventos: [],
  ...cambios,
});

const ficha: FichaVehiculo = {
  placa: PLACA,
  clase: 'TRACTOCAMION',
  marca: 'KENWORTH',
  linea: 'T800',
  modelo: '2018',
  carroceria: null,
  color: null,
  remolque: null,
  documentos: {
    soat: { vigente: true, hasta: '2027-03-10' },
    tecnomecanica: { vigente: null, hasta: null },
    satelital: { tiene: false, vigente: null, hasta: null, proveedor: null },
  },
};

const enLista = (cambios: Partial<VehiculoListItem> = {}): VehiculoListItem => ({
  placa: PLACA,
  situacion: 'sin-terminar',
  oficial: false,
  clase: null,
  marca: null,
  modelo: null,
  documentos: null,
  tramiteId: 501,
  motivoRechazo: null,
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

const conCodigo: ResultadoValidacion = {
  requiereCodigo: true,
  placa: PLACA,
  enviadoA: CELULAR,
  expiraEnSegundos: 600,
  reenviarEnSegundos: 60,
};
const sinCodigo = (detalle = tramite()): ResultadoValidacion => ({
  requiereCodigo: false,
  placa: PLACA,
  tramite: detalle,
});

const errorHttp = (status: number, error?: string, extra: object = {}): HttpErrorResponse =>
  new HttpErrorResponse({
    status,
    error: error ? { success: false, error, message: `Texto de ${error}`, ...extra } : null,
  });
const fallo = (status: number, error?: string, extra?: object): Observable<never> =>
  throwError(() => errorHttp(status, error, extra));

describe('AgregarVehiculoFacade', () => {
  let facade: AgregarVehiculoFacade;
  let api: jasmine.SpyObj<MisVehiculosApi>;
  let envio: jasmine.SpyObj<EnvioSolicitudService>;
  let formulario: jasmine.SpyObj<FormularioVehiculoFacade>;

  const vm = (): Promise<AgregarVehiculoVm> => firstValueFrom(facade.vm$);

  beforeEach(() => {
    api = jasmine.createSpyObj<MisVehiculosApi>('MisVehiculosApi', ['consultarFicha', 'validar', 'validarCodigo']);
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
    api.consultarFicha.and.returnValue(of(ficha));
    TestBed.configureTestingModule({
      providers: [
        AgregarVehiculoFacade,
        { provide: MisVehiculosApi, useValue: api },
        { provide: EnvioSolicitudService, useValue: envio },
        { provide: FormularioVehiculoFacade, useValue: formulario },
      ],
    });
    facade = TestBed.inject(AgregarVehiculoFacade);
  });

  describe('buscar', () => {
    it('con ficha pasa a confirmar con los datos de Aldia', async () => {
      await facade.buscar('abc-123');
      const { paso, oficial, datosIniciales } = await vm();
      expect(api.consultarFicha).toHaveBeenCalledOnceWith(PLACA);
      expect([paso, oficial]).toEqual(['confirmar', true]);
      expect(datosIniciales.marca).toBe('KENWORTH');
    });

    it('que no exista no es un error y no conserva la ficha de otra placa', async () => {
      await facade.buscar(PLACA);
      api.consultarFicha.and.returnValue(fallo(404, Codigo.VehiculoNoEncontrado));
      await facade.buscar('XYZ789');
      const estado = await vm();
      expect(estado).toEqual(
        jasmine.objectContaining({ paso: 'confirmar', ficha: null, oficial: false, error: null }),
      );
      expect(estado.datosIniciales).toEqual({});
    });

    it('con otro error se queda en la búsqueda', async () => {
      api.consultarFicha.and.returnValue(fallo(0));
      await facade.buscar(PLACA);
      const { paso, error } = await vm();
      expect(paso).toBe('buscar');
      expect(error).toContain('conexión');
    });
  });

  describe('validar', () => {
    beforeEach(() => facade.buscar(PLACA));

    it('sin código abre el formulario', async () => {
      api.validar.and.returnValue(of(sinCodigo()));
      expect(await facade.validar()).toBeNull();
      expect((await vm()).paso).toBe('formulario');
      // Aldia ya tiene los datos: los catálogos se piden solo si el conductor quiere cambiarlos.
      expect(formulario.cargarCatalogos).not.toHaveBeenCalled();
    });

    it('si el trámite retomado ya se envió, muestra que está en revisión', async () => {
      api.validar.and.returnValue(of(sinCodigo(tramite({ estado: 'ENVIADO', enviadoAt: '2026-12-10 08:00:00' }))));
      await facade.validar();
      expect(await vm()).toEqual(jasmine.objectContaining({ paso: 'revision', enviadoAt: '2026-12-10 08:00:00' }));
    });

    it('con código pasa a pedirlo y muestra el celular enmascarado', async () => {
      api.validar.and.returnValue(of(conCodigo));
      await facade.validar();
      const { paso, codigo, ocupado } = await vm();
      expect([paso, codigo.enviadoA, ocupado]).toEqual(['codigo', CELULAR, false]);
      expect(codigo.reenviarDesde).toBeGreaterThan(Date.now() + 50_000);
    });

    it('VEHICULO_YA_AGREGADO cierra el flujo con la placa para resaltarla', async () => {
      api.validar.and.returnValue(fallo(409, Codigo.VehiculoYaAgregado));
      expect(await facade.validar()).toEqual({ motivo: 'ya-agregado', placa: PLACA });
    });

    for (const codigo of [Codigo.PropietarioSinCelular, Codigo.LlaveDuplicada, Codigo.LimiteEmision]) {
      it(`${codigo} muestra el mensaje y no ofrece reintentar`, async () => {
        api.validar.and.returnValue(fallo(422, codigo));
        await facade.validar();
        expect(await vm()).toEqual(
          jasmine.objectContaining({ paso: 'confirmar', error: `Texto de ${codigo}`, puedeContinuar: false }),
        );
      });
    }

    it('ENVIO_FALLIDO permite reintentar de inmediato', async () => {
      api.validar.and.returnValue(fallo(502, Codigo.EnvioFallido));
      await facade.validar();
      expect(await vm()).toEqual(jasmine.objectContaining({ puedeContinuar: true, esperarHasta: null }));
    });

    it('PLACA_INVALIDA devuelve al campo de la placa', async () => {
      api.validar.and.returnValue(fallo(422, Codigo.PlacaInvalida));
      await facade.validar();
      expect((await vm()).paso).toBe('buscar');
    });

    it('REGISTRO_PENDIENTE y LIMITE_INTENTOS cierran el flujo', async () => {
      api.validar.and.returnValue(fallo(403, Codigo.RegistroPendiente));
      expect(await facade.validar()).toEqual({ motivo: 'registro-pendiente' });
      api.validar.and.returnValue(fallo(429, Codigo.LimiteIntentos));
      expect(await facade.validar()).toEqual({ motivo: 'limite-intentos', mensaje: 'Texto de LIMITE_INTENTOS' });
    });
  });

  describe('ESPERA_REENVIO', () => {
    const espera = (): Observable<never> => fallo(429, Codigo.EsperaReenvio, { reenviar_en_segundos: 40 });

    it('vuelve a la pantalla del código si el último fue para la misma placa', async () => {
      await facade.buscar(PLACA);
      api.validar.and.returnValue(of(conCodigo));
      await facade.validar();
      facade.reiniciar();
      await facade.buscar(PLACA);
      api.validar.and.returnValue(espera());
      await facade.validar();
      const { paso, codigo } = await vm();
      expect([paso, codigo.enviadoA]).toEqual(['codigo', CELULAR]);
    });

    it('solo muestra la espera si el último código fue para otra placa', async () => {
      TestBed.inject(UltimoCodigoStore).recordar('XYZ789', CELULAR, 600);
      await facade.buscar(PLACA);
      api.validar.and.returnValue(espera());
      await facade.validar();
      const { paso, esperarHasta, codigo } = await vm();
      expect([paso, codigo.enviadoA]).toEqual(['confirmar', null]);
      expect(esperarHasta).toBeGreaterThan(Date.now() + 30_000);
    });

    it('tras perder la respuesta de validar muestra el código sin saber el celular', async () => {
      await facade.buscar(PLACA);
      api.validar.and.returnValue(fallo(0));
      await facade.validar();
      expect((await vm()).paso).toBe('confirmar');
      api.validar.and.returnValue(espera());
      await facade.validar();
      const { paso, codigo } = await vm();
      expect([paso, codigo.enviadoA]).toEqual(['codigo', null]);
    });
  });

  describe('confirmarCodigo', () => {
    beforeEach(async () => {
      await facade.buscar(PLACA);
      api.validar.and.returnValue(of(conCodigo));
      await facade.validar();
      api.validar.calls.reset();
    });

    it('correcto abre el formulario', async () => {
      api.validarCodigo.and.returnValue(of(sinCodigo()));
      await facade.confirmarCodigo('012345');
      expect(api.validarCodigo).toHaveBeenCalledOnceWith(PLACA, '012345');
      expect((await vm()).paso).toBe('formulario');
    });

    it('incorrecto muestra los intentos que quedan y sigue vigente', async () => {
      api.validarCodigo.and.returnValue(fallo(422, Codigo.CodigoIncorrecto, { intentos_restantes: 3 }));
      await facade.confirmarCodigo('111111');
      const { codigo } = await vm();
      expect([codigo.intentosRestantes, codigo.vigente, codigo.confirmando]).toEqual([3, true, false]);
    });

    for (const codigo of [Codigo.SinCodigo, Codigo.CodigoExpirado, Codigo.CodigoBloqueado]) {
      it(`${codigo} obliga a pedir otro`, async () => {
        api.validarCodigo.and.returnValue(fallo(410, codigo));
        await facade.confirmarCodigo('111111');
        expect((await vm()).codigo.vigente).toBeFalse();
      });
    }

    it('LIMITE_INTENTOS cierra el flujo', async () => {
      api.validarCodigo.and.returnValue(fallo(429, Codigo.LimiteIntentos));
      expect((await facade.confirmarCodigo('111111'))?.motivo).toBe('limite-intentos');
    });

    it('LIMITE_EMISION al reenviar bloquea el reenvío, pero el código anterior sigue sirviendo', async () => {
      api.validar.and.returnValue(fallo(429, Codigo.LimiteEmision));
      await facade.validar();
      const { paso, codigo } = await vm();
      expect([paso, codigo.reenvioBloqueado, codigo.vigente]).toEqual(['codigo', true, true]);
    });

    it('si se pierde la respuesta, recupera el trámite validando la misma placa', async () => {
      api.validarCodigo.and.returnValue(fallo(0));
      api.validar.and.returnValue(of(sinCodigo()));
      await facade.confirmarCodigo('123456');
      expect(api.validar).toHaveBeenCalledOnceWith(PLACA);
      expect((await vm()).paso).toBe('formulario');
    });

    it('si se pierde la respuesta y sale un código nuevo, lo avisa', async () => {
      api.validarCodigo.and.returnValue(fallo(0));
      api.validar.and.returnValue(of(conCodigo));
      await facade.confirmarCodigo('123456');
      expect((await vm()).codigo.aviso).toBe(MensajeCodigo.Nuevo);
    });

    it('si se pierde la respuesta y hay que esperar, pide escribirlo de nuevo', async () => {
      api.validarCodigo.and.returnValue(fallo(0));
      api.validar.and.returnValue(fallo(429, Codigo.EsperaReenvio, { reenviar_en_segundos: 20 }));
      await facade.confirmarCodigo('123456');
      const { paso, codigo } = await vm();
      expect([paso, codigo.aviso]).toEqual(['codigo', MensajeCodigo.SinConfirmar]);
    });
  });

  describe('desde la lista', () => {
    it('Continuar recupera lo escrito sin volver a validar', async () => {
      envio.leer.and.resolveTo(
        tramite({
          items: [{ entidad: 'VEHICULO', accion: 'CREAR', llave: PLACA, datos: { marca: 'KENWORTH' } }],
          archivos: [
            { id: 1, entidad: 'VEHICULO', tipo: 'vista_frontal', mime: 'image/webp', tamano: 1, subidoAt: '' },
          ],
        }),
      );
      await facade.abrir(enLista());
      const { paso, datosIniciales, fotosCargadas } = await vm();
      expect([paso, datosIniciales.marca]).toEqual(['formulario', 'KENWORTH']);
      expect(fotosCargadas).toEqual(['frontal']);
      expect(formulario.cargarCatalogos).toHaveBeenCalledOnceWith('KENWORTH');
      expect(api.validar).not.toHaveBeenCalled();
    });

    it('si no puede abrirlo ofrece reintentar', async () => {
      envio.leer.and.rejectWith(errorHttp(500));
      await facade.abrir(enLista());
      const fallido = await vm();
      expect([fallido.paso, fallido.ocupado]).toEqual(['cargando', false]);
      expect(fallido.error).toBeTruthy();

      envio.leer.and.resolveTo(tramite());
      await facade.reintentarApertura();
      expect((await vm()).paso).toBe('formulario');
    });

    it('si ya la aprobaron o rechazaron cierra para actualizar la lista', async () => {
      envio.leer.and.resolveTo(tramite({ estado: 'RECHAZADO' }));
      expect(await facade.abrir(enLista())).toEqual({ motivo: 'cambio-estado' });
    });

    it('Corregir muestra el motivo, precarga lo anterior y no valida hasta que el conductor siga', async () => {
      envio.leer.and.resolveTo(
        tramite({
          estado: 'RECHAZADO',
          items: [{ entidad: 'VEHICULO', accion: 'CREAR', llave: PLACA, datos: { color: 'BLANCO' } }],
        }),
      );
      await facade.prepararCorreccion(
        enLista({ situacion: 'rechazado', oficial: true, motivoRechazo: 'Foto borrosa' }),
      );
      expect(await vm()).toEqual(
        jasmine.objectContaining({ paso: 'confirmar', motivoRechazo: 'Foto borrosa', corrigiendo: true }),
      );
      expect(api.validar).not.toHaveBeenCalled();

      api.validar.and.returnValue(of(sinCodigo(tramite({ id: 777 }))));
      await facade.validar();
      const { paso, datosIniciales } = await vm();
      expect([paso, datosIniciales.color]).toEqual(['formulario', 'BLANCO']);
      expect(formulario.cargarCatalogos).toHaveBeenCalled();
    });
  });

  describe('enviarSolicitud', () => {
    beforeEach(async () => {
      await facade.buscar(PLACA);
      api.validar.and.returnValue(of(sinCodigo()));
      await facade.validar();
    });

    it('guarda, envía y muestra la revisión', async () => {
      envio.enviar.and.resolveTo(tramite({ estado: 'ENVIADO', enviadoAt: '2026-12-15 10:00:00' }));
      await facade.enviarSolicitud(datos);
      expect(envio.guardar).toHaveBeenCalledOnceWith(501, datos, { frontal: 'data:image/webp;base64,AAAA' });
      const { paso, enviando } = await vm();
      expect([paso, enviando]).toEqual(['revision', false]);
    });

    it('sin cambios de datos también guarda el ítem del vehículo', async () => {
      envio.enviar.and.resolveTo(tramite({ estado: 'ENVIADO' }));
      await facade.enviarSolicitud(null);
      expect(envio.guardar).toHaveBeenCalledOnceWith(501, null, jasmine.anything());
    });

    it('si faltan las condiciones las muestra, y al aceptarlas envía sin guardar otra vez', async () => {
      envio.condiciones.and.resolveTo({ titulo: 'Condiciones' } as never);
      envio.enviar.and.rejectWith(errorHttp(422, Codigo.CondicionesNoAceptadas));
      await facade.enviarSolicitud(datos);
      expect((await vm()).paso).toBe('condiciones');

      envio.enviar.and.resolveTo(tramite({ estado: 'ENVIADO' }));
      await facade.aceptarCondiciones();
      expect(envio.aceptarCondiciones).toHaveBeenCalledTimes(1);
      expect(envio.guardar).toHaveBeenCalledTimes(1);
      expect((await vm()).paso).toBe('revision');
    });

    it('CONDICIONES_NO_CONFIGURADAS deja el formulario con el mensaje', async () => {
      envio.enviar.and.rejectWith(errorHttp(422, 'CONDICIONES_NO_CONFIGURADAS'));
      await facade.enviarSolicitud(datos);
      expect(await vm()).toEqual(
        jasmine.objectContaining({ paso: 'formulario', error: 'Texto de CONDICIONES_NO_CONFIGURADAS' }),
      );
    });

    it('sin respuesta revisa si el envío alcanzó a llegar', async () => {
      envio.enviar.and.rejectWith(errorHttp(0));
      envio.leer.and.resolveTo(tramite({ estado: 'ENVIADO' }));
      await facade.enviarSolicitud(datos);
      expect((await vm()).paso).toBe('revision');
    });

    it('sin respuesta y con el trámite en borrador deja reintentar sin perder lo escrito', async () => {
      envio.guardar.and.rejectWith(errorHttp(0));
      envio.leer.and.resolveTo(tramite());
      await facade.enviarSolicitud(datos);
      const { paso, error, enviando, datosIniciales } = await vm();
      expect([paso, enviando, datosIniciales.color]).toEqual(['formulario', false, 'BLANCO']);
      expect(error).toBeTruthy();
    });
  });
});
