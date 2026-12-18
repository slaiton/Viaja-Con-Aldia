import { TramiteDetalle } from '@core/models/tramite-registro.model';
import { DatosSolicitudVehiculo } from '@core/models/vehiculo.model';
import { VehiculoConductorDto } from './vehiculo.dto';
import {
  datosDeTramite,
  fotosDeTramite,
  toFichaVehiculo,
  toItemTrailer,
  toItemVehiculo,
  toResultadoValidacion,
  toSituacion,
  toVehiculosLista,
} from './vehiculo.mapper';

/** Datos inventados: ninguna placa corresponde a un vehículo real. */
const item = (cambios: Partial<VehiculoConductorDto> = {}): VehiculoConductorDto => ({
  placa: 'ABC123',
  estado: 'APROBADO',
  actual: false,
  tramite_id: null,
  tramite: null,
  vehiculo: null,
  documentos: null,
  ...cambios,
});

const tramite = (cambios: Partial<TramiteDetalle> = {}): TramiteDetalle => ({
  id: 501,
  tipo: 'NUEVO_VEHICULO',
  estado: 'BORRADOR',
  placa: 'ABC123',
  enviadoAt: null,
  revisadoAt: null,
  motivoRechazo: null,
  correcciones: [],
  items: [],
  archivos: [],
  eventos: [],
  ...cambios,
});

describe('vehiculo.mapper', () => {
  describe('toSituacion', () => {
    const conTramite = (estado: 'BORRADOR' | 'ENVIADO' | 'RECHAZADO') => ({ id: 1, tipo: 'NUEVO_VEHICULO', estado });

    it('aprobado: en uso si es el actual y disponible si no', () => {
      expect(toSituacion(item({ actual: true }))).toBe('en-uso');
      expect(toSituacion(item())).toBe('disponible');
      // El trámite no cambia lo que se puede hacer con un vehículo aprobado.
      expect(toSituacion(item({ tramite: conTramite('ENVIADO') }))).toBe('disponible');
    });

    it('pendiente: sin terminar en borrador y en revisión si ya se envió', () => {
      expect(toSituacion(item({ estado: 'PENDIENTE', tramite: conTramite('BORRADOR') }))).toBe('sin-terminar');
      expect(toSituacion(item({ estado: 'PENDIENTE', tramite: conTramite('ENVIADO') }))).toBe('en-revision');
      expect(toSituacion(item({ estado: 'PENDIENTE' }))).toBe('sin-terminar');
    });

    it('rechazado', () => {
      expect(toSituacion(item({ estado: 'RECHAZADO', tramite: conTramite('RECHAZADO') }))).toBe('rechazado');
    });
  });

  describe('toVehiculosLista', () => {
    it('sube el vehículo en uso y conserva el orden del backend en los demás', () => {
      const lista = toVehiculosLista([item({ placa: 'AAA111' }), item({ placa: 'BBB222' }), item({ placa: 'CCC333', actual: true })]);
      expect(lista.map((v) => v.placa)).toEqual(['CCC333', 'AAA111', 'BBB222']);
    });

    it('marca como oficial solo el vehículo que Aldia ya conoce', () => {
      const [oficial, nuevo] = toVehiculosLista([
        item({ placa: 'AAA111', vehiculo: { clase: 'TRACTOCAMION', marca: 'KENWORTH', modelo: '2018' } }),
        item({
          placa: 'BBB222',
          estado: 'RECHAZADO',
          tramite_id: 502,
          tramite: { id: 502, tipo: 'NUEVO_VEHICULO', estado: 'RECHAZADO', motivo_rechazo: 'La foto no es legible' },
        }),
      ]);
      expect(oficial).toEqual(jasmine.objectContaining({ oficial: true, clase: 'TRACTOCAMION', marca: 'KENWORTH', modelo: '2018' }));
      expect(nuevo).toEqual(
        jasmine.objectContaining({ oficial: false, documentos: null, tramiteId: 502, motivoRechazo: 'La foto no es legible' }),
      );
    });

    it('devuelve una lista vacía si no llegan datos', () => {
      expect(toVehiculosLista(null)).toEqual([]);
    });
  });

  it('toFichaVehiculo conserva null como "sin dato" y no como vencido', () => {
    const ficha = toFichaVehiculo({
      placa: 'ABC123',
      clase: 'TRACTOCAMION',
      marca: null,
      linea: 'T800',
      modelo: 2018,
      carroceria: 'ESTACAS',
      color: null,
      remolque: 'R12345',
      documentos: {
        soat: { vigente: true, hasta: '2027-03-10' },
        tecnomecanica: { vigente: false, hasta: '2026-10-01' },
        satelital: { tiene: true, vigente: null, hasta: null, proveedor: null },
      },
    });
    expect(ficha).toEqual(jasmine.objectContaining({ marca: null, color: null, modelo: '2018', remolque: 'R12345' }));
    expect(ficha.documentos.tecnomecanica.vigente).toBeFalse();
    expect(ficha.documentos.satelital).toEqual({ tiene: true, vigente: null, hasta: null, proveedor: null });
  });

  describe('toResultadoValidacion', () => {
    it('con código: pasa el celular enmascarado y los tiempos', () => {
      expect(
        toResultadoValidacion({
          requiere_codigo: true,
          placa: 'ABC123',
          enviado_a: '+57 300 *** 4567',
          expira_en_segundos: 600,
          reenviar_en_segundos: 60,
        }),
      ).toEqual({
        tipo: 'codigo',
        placa: 'ABC123',
        enviadoA: '+57 300 *** 4567',
        expiraEnSegundos: 600,
        reenviarEnSegundos: 60,
      });
    });

    it('agregado: el vehículo ya quedó en la lista, sin trámite', () => {
      expect(
        toResultadoValidacion({
          requiere_codigo: false,
          placa: 'ABC123',
          agregado: true,
          estado: 'APROBADO',
          tramite_id: null,
          tramite: null,
        }),
      ).toEqual({ tipo: 'agregado', placa: 'ABC123' });
    });

    it('una respuesta sin código, sin trámite y sin agregar es un error, no una solicitud vacía', () => {
      expect(() =>
        toResultadoValidacion({ requiere_codigo: false, placa: 'ABC123', agregado: false, tramite: null }),
      ).toThrowError();
    });

    it('no existe en Aldia: entrega el trámite', () => {
      const resultado = toResultadoValidacion({
        requiere_codigo: false,
        placa: 'ABC123',
        agregado: false,
        estado: 'PENDIENTE',
        tramite_id: 501,
        tramite: {
          id: 501,
          tipo: 'NUEVO_VEHICULO',
          estado: 'BORRADOR',
          placa: 'ABC123',
          enviado_at: null,
          revisado_at: null,
          motivo_rechazo: null,
          items: [],
          archivos: [],
          eventos: [],
        },
      });
      expect(resultado).toEqual({ tipo: 'tramite', placa: 'ABC123', tramite: tramite() });
    });
  });

  describe('ítems del trámite', () => {
    const datos: DatosSolicitudVehiculo = {
      modelo: '2018',
      clase: 'TRACTOCAMION',
      marca: 'KENWORTH',
      linea: 'T800',
      carroceria: 'ESTACAS',
      color: '',
      empresaGps: 'GPS PRUEBA',
      usuarioGps: 'usuario',
      claveGps: ' clave con espacios ',
      placaRemolque: 'r-12345',
    };

    it('usa los nombres del backend y no manda campos vacíos, que borrarían el dato', () => {
      expect(toItemVehiculo(datos)).toEqual({
        modelo: '2018',
        clase_vehiculo: 'TRACTOCAMION',
        marca: 'KENWORTH',
        clase_linea: 'T800',
        carroceria: 'ESTACAS',
        proveedor_gps: 'GPS PRUEBA',
        usuario_gps: 'usuario',
        clave_gps: ' clave con espacios ',
      });
    });

    it('normaliza la placa del remolque', () => {
      expect(toItemTrailer('r-12345')).toEqual({ placa_trailer: 'R12345' });
    });

    it('recupera lo escrito y las fotos de un trámite', () => {
      const abierto = tramite({
        items: [
          { entidad: 'VEHICULO', accion: 'CREAR', llave: 'ABC123', datos: { clase_vehiculo: 'TRACTOCAMION', clase_linea: 'T800', color: null } },
          { entidad: 'TRAILER', accion: 'CREAR', llave: 'R12345', datos: { placa_trailer: 'R12345' } },
        ],
        archivos: [
          { id: 1, entidad: 'VEHICULO', tipo: 'vista_frontal', mime: 'image/webp', tamano: 10, subidoAt: '' },
          { id: 2, entidad: 'VEHICULO', tipo: 'foto_trailer', mime: 'image/webp', tamano: 10, subidoAt: '' },
        ],
      });
      expect(datosDeTramite(abierto)).toEqual({ clase: 'TRACTOCAMION', linea: 'T800', placaRemolque: 'R12345' });
      expect(fotosDeTramite(abierto)).toEqual(['frontal']);
    });
  });
});
