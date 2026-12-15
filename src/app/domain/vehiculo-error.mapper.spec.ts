import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { TimeoutError } from 'rxjs';
import { CodigoErrorVehiculo, esPasajero, toErrorVehiculo } from './vehiculo-error.mapper';

const http = (status: number, error: unknown = null, headers?: Record<string, string>): HttpErrorResponse =>
  new HttpErrorResponse({ status, error, headers: new HttpHeaders(headers) });

describe('vehiculo-error.mapper', () => {
  it('toma el código, el mensaje y los datos extra del error de negocio', () => {
    const error = toErrorVehiculo(
      http(422, { success: false, error: 'CODIGO_INCORRECTO', message: 'El código no es correcto.', intentos_restantes: 3 }),
    );
    expect(error).toEqual({
      codigo: CodigoErrorVehiculo.CodigoIncorrecto,
      mensaje: 'El código no es correcto.',
      intentosRestantes: 3,
      reenviarEnSegundos: null,
    });
  });

  it('distingue el 429 de negocio del 429 de Laravel', () => {
    const negocio = toErrorVehiculo(http(429, { error: 'ESPERA_REENVIO', message: 'Espera.', reenviar_en_segundos: 42 }));
    expect(negocio.codigo).toBe(CodigoErrorVehiculo.EsperaReenvio);
    expect(negocio.reenviarEnSegundos).toBe(42);

    const laravel = toErrorVehiculo(http(429, { message: 'Too Many Attempts.' }, { 'Retry-After': '30' }));
    expect(laravel.codigo).toBe(CodigoErrorVehiculo.DemasiadasPeticiones);
    expect(laravel.mensaje).toContain('Espera 30 segundos');
  });

  it('no muestra los textos de validación de Laravel', () => {
    const error = toErrorVehiculo(http(422, { message: 'The placa field is required.', errors: { placa: ['x'] } }));
    expect(error.codigo).toBe(CodigoErrorVehiculo.DatosInvalidos);
    expect(error.mensaje).not.toContain('field');
  });

  it('trata igual la falta de conexión y el tiempo agotado', () => {
    expect(toErrorVehiculo(http(0)).codigo).toBe(CodigoErrorVehiculo.SinRespuesta);
    expect(toErrorVehiculo(new TimeoutError()).codigo).toBe(CodigoErrorVehiculo.SinRespuesta);
  });

  it('no filtra la URL, que puede llevar la placa', () => {
    const error = new HttpErrorResponse({ status: 500, url: 'https://ejemplo.test/app/vehiculos/ABC123' });
    expect(toErrorVehiculo(error).mensaje).not.toContain('ABC123');
  });

  it('solo reintenta fallos pasajeros', () => {
    expect(esPasajero(http(0))).toBeTrue();
    expect(esPasajero(http(503))).toBeTrue();
    expect(esPasajero(http(404, { error: 'VEHICULO_NO_ENCONTRADO' }))).toBeFalse();
    expect(esPasajero(http(429))).toBeFalse();
  });
});
