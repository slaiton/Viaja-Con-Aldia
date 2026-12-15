import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { TramiteDetalle } from '@core/models/tramite-registro.model';
import { FichaVehiculo, ResultadoValidacion, VehiculoListItem } from '@core/models/vehiculo.model';
import { MisVehiculosApi } from '@domain/mis-vehiculos.api';
import { CodigoErrorVehiculo as Codigo, ErrorVehiculo } from '@domain/vehiculo-error.mapper';
import { AgregarVehiculoFacade } from './agregar-vehiculo.facade';
import { AgregarVehiculoVm, MensajeCodigo } from './agregar-vehiculo.vm';
import { AgregarVehiculoStore } from './services/agregar-vehiculo.store';
import { UltimoCodigoStore } from './services/ultimo-codigo.store';
import { SolicitudVehiculoFacade } from './solicitud-vehiculo.facade';
import { VehiculosFacade } from './vehiculos.facade';

/** Datos inventados. */
const PLACA = 'ABC123';
const CELULAR = '+57 300 *** 4567';

const tramite = { id: 501, placa: PLACA } as TramiteDetalle;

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

const conCodigo: ResultadoValidacion = {
  tipo: 'codigo',
  placa: PLACA,
  enviadoA: CELULAR,
  expiraEnSegundos: 600,
  reenviarEnSegundos: 60,
};
const agregado: ResultadoValidacion = { tipo: 'agregado', placa: PLACA };
const conTramite: ResultadoValidacion = { tipo: 'tramite', placa: PLACA, tramite };

const errorUso = (codigo: string): ErrorVehiculo =>
  ({ codigo, mensaje: `Texto de ${codigo}` }) as ErrorVehiculo;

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
  let solicitud: jasmine.SpyObj<SolicitudVehiculoFacade>;
  let vehiculos: jasmine.SpyObj<VehiculosFacade>;

  const vm = (): Promise<AgregarVehiculoVm> => firstValueFrom(facade.vm$);

  beforeEach(() => {
    api = jasmine.createSpyObj<MisVehiculosApi>('MisVehiculosApi', ['consultarFicha', 'validar', 'validarCodigo']);
    solicitud = jasmine.createSpyObj<SolicitudVehiculoFacade>('SolicitudVehiculoFacade', [
      'reiniciar',
      'abrir',
      'mostrar',
      'datosAnteriores',
    ]);
    solicitud.abrir.and.resolveTo(null);
    solicitud.mostrar.and.returnValue(null);
    vehiculos = jasmine.createSpyObj<VehiculosFacade>('VehiculosFacade', ['usar']);
    vehiculos.usar.and.resolveTo(null);
    api.consultarFicha.and.returnValue(of(ficha));
    TestBed.configureTestingModule({
      providers: [
        AgregarVehiculoFacade,
        AgregarVehiculoStore,
        { provide: MisVehiculosApi, useValue: api },
        { provide: SolicitudVehiculoFacade, useValue: solicitud },
        { provide: VehiculosFacade, useValue: vehiculos },
      ],
    });
    facade = TestBed.inject(AgregarVehiculoFacade);
  });

  describe('buscar', () => {
    it('con ficha pasa a confirmar con los datos de Aldia', async () => {
      await facade.buscar('abc-123');
      const estado = await vm();
      expect(api.consultarFicha).toHaveBeenCalledOnceWith(PLACA);
      expect([estado.paso, estado.oficial, estado.ficha?.marca]).toEqual(['confirmar', true, 'KENWORTH']);
    });

    it('que no exista no es un error y no conserva la ficha de otra placa', async () => {
      await facade.buscar(PLACA);
      api.consultarFicha.and.returnValue(fallo(404, Codigo.VehiculoNoEncontrado));
      await facade.buscar('XYZ789');
      expect(await vm()).toEqual(
        jasmine.objectContaining({ paso: 'confirmar', ficha: null, oficial: false, error: null }),
      );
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

    it('si quedó agregado pregunta si lo quiere usar, sin abrir una solicitud ni usarlo', async () => {
      api.validar.and.returnValue(of(agregado));
      expect(await facade.validar()).toBeNull();
      expect(await vm()).toEqual(jasmine.objectContaining({ paso: 'agregado', intencion: 'agregar', ocupado: false }));
      expect(solicitud.mostrar).not.toHaveBeenCalled();
      expect(vehiculos.usar).not.toHaveBeenCalled();
    });

    it('si no existe en Aldia abre la solicitud', async () => {
      api.validar.and.returnValue(of(conTramite));
      await facade.validar();
      expect(solicitud.mostrar).toHaveBeenCalledOnceWith(tramite);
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

    it('YA_ES_ACTUAL cierra el flujo: ya lo está usando', async () => {
      api.validar.and.returnValue(fallo(409, Codigo.YaEsActual));
      expect(await facade.validar()).toEqual({ motivo: 'ya-en-uso', placa: PLACA });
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

    it('correcto lo agrega sin solicitud', async () => {
      api.validarCodigo.and.returnValue(of(agregado));
      await facade.confirmarCodigo('012345');
      expect(api.validarCodigo).toHaveBeenCalledOnceWith(PLACA, '012345');
      expect((await vm()).paso).toBe('agregado');
      expect(vehiculos.usar).not.toHaveBeenCalled();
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

    it('si se pierde la respuesta, validar la misma placa aclara que ya quedó agregado', async () => {
      api.validarCodigo.and.returnValue(fallo(0));
      api.validar.and.returnValue(of(agregado));
      await facade.confirmarCodigo('123456');
      expect(api.validar).toHaveBeenCalledOnceWith(PLACA);
      expect((await vm()).paso).toBe('agregado');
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

  describe('usar el que acaba de agregar', () => {
    beforeEach(async () => {
      await facade.buscar(PLACA);
      api.validar.and.returnValue(of(agregado));
      await facade.validar();
    });

    it('termina el flujo con el vehículo en uso', async () => {
      expect(await facade.usar()).toEqual({ motivo: 'en-uso', placa: PLACA });
      expect(vehiculos.usar).toHaveBeenCalledOnceWith(PLACA);
      expect((await vm()).ocupado).toBeFalse();
    });

    it('si falla muestra el mensaje y deja reintentar', async () => {
      vehiculos.usar.and.resolveTo(errorUso('VEHICULO_OCUPADO'));
      expect(await facade.usar()).toBeNull();
      expect(await vm()).toEqual(
        jasmine.objectContaining({ paso: 'agregado', error: 'Texto de VEHICULO_OCUPADO', ocupado: false }),
      );
    });

    it('si otro conductor lo tomó mientras tanto explica que falta el código, sin enviarlo todavía', async () => {
      api.validar.calls.reset();
      vehiculos.usar.and.resolveTo(errorUso(Codigo.CodigoPropietarioRequerido));
      expect(await facade.usar()).toBeNull();
      expect(await vm()).toEqual(jasmine.objectContaining({ paso: 'confirmar', intencion: 'usar' }));
      expect(api.validar).not.toHaveBeenCalled();
    });
  });

  describe('autorizarUso', () => {
    it('pide el código y, al confirmarlo, completa el cambio sin volver a preguntar', async () => {
      api.validar.and.returnValue(of(conCodigo));
      expect(await facade.autorizarUso(PLACA)).toBeNull();
      expect(await vm()).toEqual(jasmine.objectContaining({ paso: 'codigo', intencion: 'usar' }));
      expect(vehiculos.usar).not.toHaveBeenCalled();

      api.validarCodigo.and.returnValue(of(agregado));
      expect(await facade.confirmarCodigo('123456')).toEqual({ motivo: 'en-uso', placa: PLACA });
      expect(vehiculos.usar).toHaveBeenCalledOnceWith(PLACA);
    });

    it('si ya no hacía falta el código completa el cambio de una vez', async () => {
      api.validar.and.returnValue(of(agregado));
      expect(await facade.autorizarUso(PLACA)).toEqual({ motivo: 'en-uso', placa: PLACA });
    });

    it('con el código aceptado y el cambio fallido no vuelve a pedir el código', async () => {
      api.validar.and.returnValue(of(agregado));
      vehiculos.usar.and.resolveTo(errorUso(Codigo.SinRespuesta));
      expect(await facade.autorizarUso(PLACA)).toBeNull();
      expect((await vm()).paso).toBe('agregado');
      vehiculos.usar.and.resolveTo(null);
      expect((await facade.usar())?.motivo).toBe('en-uso');
      expect(api.validar).toHaveBeenCalledTimes(1);
    });

    it('si no se puede enviar el código lo explica', async () => {
      api.validar.and.returnValue(fallo(422, Codigo.PropietarioSinCelular));
      await facade.autorizarUso(PLACA);
      expect(await vm()).toEqual(
        jasmine.objectContaining({
          paso: 'confirmar',
          intencion: 'usar',
          error: 'Texto de PROPIETARIO_SIN_CELULAR',
          puedeContinuar: false,
        }),
      );
    });
  });

  describe('desde la lista', () => {
    it('Continuar abre la solicitud de un vehículo que no existe en Aldia', async () => {
      await facade.abrir(enLista());
      expect(solicitud.abrir).toHaveBeenCalledOnceWith(501);
      expect((await vm()).paso).toBe('cargando');
      expect(api.validar).not.toHaveBeenCalled();
    });

    it('un borrador de un vehículo que ya existe en Aldia se agrega sin solicitud', async () => {
      await facade.abrir(enLista({ oficial: true }));
      expect(solicitud.abrir).not.toHaveBeenCalled();
      expect(await vm()).toEqual(jasmine.objectContaining({ paso: 'confirmar', oficial: true }));
    });

    it('Ver abre la solicitud en revisión aunque el vehículo ya exista', async () => {
      await facade.abrir(enLista({ oficial: true, situacion: 'en-revision' }));
      expect(solicitud.abrir).toHaveBeenCalledOnceWith(501);
    });

    it('Corregir muestra el motivo, precarga lo anterior y no valida hasta que el conductor siga', async () => {
      solicitud.datosAnteriores.and.resolveTo({ color: 'BLANCO' });
      await facade.prepararCorreccion(enLista({ situacion: 'rechazado', motivoRechazo: 'Foto borrosa' }));
      const { paso, motivoRechazo, corrigiendo, ocupado, datosIniciales } = await vm();
      expect([paso, motivoRechazo, corrigiendo, ocupado]).toEqual(['confirmar', 'Foto borrosa', true, false]);
      expect(datosIniciales).toEqual({ color: 'BLANCO' });
      expect(api.validar).not.toHaveBeenCalled();
    });

    it('Corregir uno que ya existe en Aldia no lee la solicitud anterior', async () => {
      await facade.prepararCorreccion(enLista({ situacion: 'rechazado', oficial: true }));
      expect(solicitud.datosAnteriores).not.toHaveBeenCalled();
      expect((await vm()).ocupado).toBeFalse();
    });
  });
});
