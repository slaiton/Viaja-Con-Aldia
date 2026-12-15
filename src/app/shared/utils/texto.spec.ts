import { filtrarPorNombre, normalizarTexto } from './texto';

describe('texto', () => {
  describe('normalizarTexto', () => {
    it('quita tildes, pasa a minúsculas y recorta espacios', () => {
      expect(normalizarTexto('  Camión Sencillo ')).toBe('camion sencillo');
    });

    it('devuelve cadena vacía para null o undefined', () => {
      expect(normalizarTexto(null)).toBe('');
      expect(normalizarTexto(undefined)).toBe('');
    });
  });

  describe('filtrarPorNombre', () => {
    const opciones = [
      { id: '1', nombre: 'TRACTOCAMIÓN' },
      { id: '2', nombre: 'Camión sencillo' },
      { id: '3', nombre: 'Volqueta' },
    ];

    it('encuentra coincidencias sin importar tildes ni mayúsculas', () => {
      expect(filtrarPorNombre(opciones, 'camion').map((o) => o.id)).toEqual(['1', '2']);
    });

    it('devuelve todas las opciones si la búsqueda está vacía', () => {
      expect(filtrarPorNombre(opciones, '  ')).toEqual(opciones);
    });

    it('devuelve una copia, no el arreglo original', () => {
      expect(filtrarPorNombre(opciones, '')).not.toBe(opciones);
    });

    it('devuelve vacío si nada coincide', () => {
      expect(filtrarPorNombre(opciones, 'grúa')).toEqual([]);
    });
  });
});
