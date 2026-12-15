import { fechaCorta } from './fechas';

describe('fechaCorta', () => {
  it('escribe la fecha del backend sin correr el día por la zona horaria', () => {
    expect(fechaCorta('2027-03-01')).toBe('1 mar 2027');
    expect(fechaCorta('2026-12-15 23:59:59')).toBe('15 dic 2026');
  });

  it('devuelve null si no hay una fecha válida', () => {
    expect(fechaCorta(null)).toBeNull();
    expect(fechaCorta('')).toBeNull();
    expect(fechaCorta('2027-13-01')).toBeNull();
    expect(fechaCorta('10/03/2027')).toBeNull();
  });
});
