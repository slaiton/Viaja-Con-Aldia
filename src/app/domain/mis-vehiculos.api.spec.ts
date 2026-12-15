import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API_CONFIG } from '@core/config/api.config';
import { AldiaDatabase } from '@core/offline/database';
import { SessionStore } from '@core/session/session.store';
import { MisVehiculosApi } from './mis-vehiculos.api';

/** Datos inventados. */
const CEDULA = '1000000001';
const BASE = 'https://aldia.test/api';

describe('MisVehiculosApi', () => {
  let api: MisVehiculosApi;
  let http: HttpTestingController;
  let db: jasmine.SpyObj<AldiaDatabase>;

  beforeEach(() => {
    db = jasmine.createSpyObj<AldiaDatabase>('AldiaDatabase', ['getCache', 'setCache']);
    db.setCache.and.resolveTo();
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [
        { provide: API_CONFIG, useValue: { baseUrlAldia: `${BASE}/`, baseUrl3SL: 'https://3sl.test', urlCapacitaciones: '' } },
        { provide: AldiaDatabase, useValue: db },
        { provide: SessionStore, useValue: { getCedulaConductor: () => CEDULA } },
      ],
    });
    api = TestBed.inject(MisVehiculosApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lista los vehículos y guarda la copia para cuando no haya conexión', async () => {
    const promesa = firstValueFrom(api.listar());
    http
      .expectOne(`${BASE}/app/conductor/vehiculos`)
      .flush({ success: true, data: [{ placa: 'ABC123', estado: 'APROBADO', actual: true, tramite_id: null, tramite: null, vehiculo: null, documentos: null }] });
    const lista = await promesa;
    expect(lista[0].situacion).toBe('en-uso');
    expect(db.setCache).toHaveBeenCalledOnceWith(`mis_vehiculos_${CEDULA}`, lista, 24 * 60 * 60 * 1000);
  });

  it('repite una consulta una sola vez si el fallo es pasajero', fakeAsync(() => {
    let fallo = false;
    api.listar().subscribe({ error: () => (fallo = true) });
    http.expectOne(`${BASE}/app/conductor/vehiculos`).flush(null, { status: 503, statusText: 'x' });
    tick(500);
    http.expectOne(`${BASE}/app/conductor/vehiculos`).flush(null, { status: 503, statusText: 'x' });
    tick(500);
    expect(fallo).toBeTrue();
  }));

  it('no repite la ficha de una placa que no existe', fakeAsync(() => {
    let fallo = false;
    api.consultarFicha('abc 123').subscribe({ error: () => (fallo = true) });
    http
      .expectOne(`${BASE}/app/vehiculos/ABC123`)
      .flush({ success: false, error: 'VEHICULO_NO_ENCONTRADO' }, { status: 404, statusText: 'x' });
    tick(500);
    expect(fallo).toBeTrue();
  }));

  it('validar no envía la cédula ni se repite si falla', fakeAsync(() => {
    let fallo = false;
    api.validar('abc-123').subscribe({ error: () => (fallo = true) });
    const peticion = http.expectOne(`${BASE}/app/conductor/vehiculos/validar`);
    expect(peticion.request.body).toEqual({ placa: 'ABC123' });
    peticion.error(new ProgressEvent('error'));
    tick(1000);
    expect(fallo).toBeTrue();
  }));

  it('manda el código como texto, porque puede empezar por cero', () => {
    api.validarCodigo('ABC123', '012345').subscribe({ error: () => undefined });
    const peticion = http.expectOne(`${BASE}/app/conductor/vehiculos/validar/codigo`);
    expect(peticion.request.body).toEqual({ placa: 'ABC123', codigo: '012345' });
    peticion.flush({ success: true, data: { requiere_codigo: true, placa: 'ABC123' } });
  });

  it('quita por placa y usa por cuerpo', async () => {
    const quitar = firstValueFrom(api.quitar('XYZ789'));
    const borrado = http.expectOne(`${BASE}/app/conductor/vehiculos/XYZ789`);
    expect(borrado.request.method).toBe('DELETE');
    borrado.flush({ success: true, data: { placa: 'XYZ789', estado: 'RETIRADO', tramite_cancelado: 502 } });
    await quitar;

    const usar = firstValueFrom(api.usar('ABC123'));
    const actual = http.expectOne(`${BASE}/app/conductor/vehiculo-actual`);
    expect(actual.request.body).toEqual({ placa: 'ABC123' });
    actual.flush({ success: true, data: { placa: 'ABC123' } });
    expect(await usar).toBe('ABC123');
  });
});
