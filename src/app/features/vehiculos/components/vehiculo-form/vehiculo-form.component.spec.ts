import { NO_ERRORS_SCHEMA, SimpleChange } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DatosSolicitudVehiculo } from '@core/models/vehiculo.model';
import { FormularioVehiculoVm } from '../../formulario-vehiculo.facade';
import { VehiculoFormComponent } from './vehiculo-form.component';

const vm = (cambios: Partial<FormularioVehiculoVm> = {}): FormularioVehiculoVm => ({
  catalogos: { clases: [], marcas: [], colores: [], carrocerias: [], proveedoresGps: [], lineas: [] },
  cargando: { base: false, lineas: false },
  errorCatalogos: false,
  fotos: {},
  fotoEnProceso: null,
  ...cambios,
});

const completos: DatosSolicitudVehiculo = {
  modelo: '2018',
  clase: 'TRACTOCAMION',
  marca: 'KENWORTH',
  linea: '',
  carroceria: 'ESTACAS',
  color: 'BLANCO',
  empresaGps: 'GPS PRUEBA',
  usuarioGps: 'usuario',
  claveGps: 'clave',
  placaRemolque: null,
};

describe('VehiculoFormComponent', () => {
  let componente: VehiculoFormComponent;
  let guardados: DatosSolicitudVehiculo[];

  const iniciar = (entradas: Partial<VehiculoFormComponent>): void => {
    Object.assign(componente, { vm: vm(), ...entradas });
    componente.ngOnInit();
    componente.guardar.subscribe((valor) => guardados.push(valor));
  };

  beforeEach(() => {
    guardados = [];
    TestBed.configureTestingModule({ declarations: [VehiculoFormComponent], schemas: [NO_ERRORS_SCHEMA] });
    TestBed.overrideTemplate(VehiculoFormComponent, '');
    componente = TestBed.createComponent(VehiculoFormComponent).componentInstance;
  });

  it('exige los datos y la foto frontal', () => {
    iniciar({});
    componente.enviar();
    expect(guardados).toEqual([]);
    expect(componente.form.controls.clase.hasError('required')).toBeTrue();
    expect(componente.faltaFoto).toBeTrue();
  });

  it('acepta la foto que ya estaba cargada en la solicitud', () => {
    iniciar({ inicial: completos, fotosCargadas: ['frontal'] });
    componente.enviar();
    expect(guardados).toEqual([completos]);
  });

  it('exige la línea solo si la marca tiene líneas', () => {
    iniciar({ inicial: completos, fotosCargadas: ['frontal'] });
    componente.vm = vm({ catalogos: { ...vm().catalogos, lineas: [{ id: '1', nombre: 'T800' }] } });
    componente.form.controls.linea.updateValueAndValidity();
    componente.enviar();
    expect(guardados).toEqual([]);
  });

  it('exige color y empresa de GPS solo si Aldia tiene sus listas', () => {
    iniciar({ inicial: { ...completos, color: '', empresaGps: '' }, fotosCargadas: ['frontal'] });
    componente.enviar();
    expect(guardados.length).toBe(1);

    componente.vm = vm({ catalogos: { ...vm().catalogos, colores: [{ id: '1', nombre: 'BLANCO' }] } });
    componente.ngOnChanges({ vm: new SimpleChange(null, componente.vm, false) });
    componente.enviar();
    expect(guardados.length).toBe(1);
    expect(componente.form.controls.color.hasError('required')).toBeTrue();
  });

  it('pide la placa del remolque solo si lleva remolque', () => {
    iniciar({ inicial: completos, fotosCargadas: ['frontal'] });
    componente.form.controls.llevaRemolque.setValue(true);
    componente.alCambiarRemolque();
    componente.enviar();
    expect(guardados).toEqual([]);

    componente.form.controls.placaRemolque.setValue('R12345');
    componente.enviar();
    expect(guardados[0]?.placaRemolque).toBe('R12345');
  });

  it('al quitar el remolque ya no exige su placa', () => {
    iniciar({ inicial: { ...completos, placaRemolque: 'R12345' }, fotosCargadas: ['frontal'] });
    componente.form.patchValue({ llevaRemolque: false, placaRemolque: 'R1' });
    componente.alCambiarRemolque();
    componente.enviar();
    expect(guardados[0]?.placaRemolque).toBeNull();
  });
});
