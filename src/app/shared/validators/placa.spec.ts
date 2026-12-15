import { FormControl } from '@angular/forms';
import { normalizarPlaca, placaValidator } from './placa';

describe('placa', () => {
  describe('normalizarPlaca', () => {
    it('pasa a mayúsculas y quita espacios y guiones', () => {
      expect(normalizarPlaca(' abc-123 ')).toBe('ABC123');
      expect(normalizarPlaca('abc 123')).toBe('ABC123');
    });

    it('devuelve cadena vacía para null', () => {
      expect(normalizarPlaca(null)).toBe('');
    });
  });

  describe('placaValidator', () => {
    const validar = (valor: string | null) => placaValidator(new FormControl(valor));

    it('acepta placas de carro, moto y remolque', () => {
      expect(validar('ABC123')).toBeNull();
      expect(validar('abc 12d')).toBeNull();
      expect(validar('R12345')).toBeNull();
    });

    it('acepta de 5 a 8 letras o números, como el backend', () => {
      expect(validar('AB123')).toBeNull();
      expect(validar('ABCD1234')).toBeNull();
    });

    it('rechaza placas incompletas o con caracteres de más', () => {
      expect(validar('AB12')).toEqual({ placa: true });
      expect(validar('ABCD12345')).toEqual({ placa: true });
      expect(validar('ABC12*')).toEqual({ placa: true });
    });

    it('no marca error en un campo vacío', () => {
      expect(validar('')).toBeNull();
      expect(validar(null)).toBeNull();
    });
  });
});
