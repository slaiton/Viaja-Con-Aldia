import { CIERRE_DEL_SERVIDOR, esCierreDelServidor } from './cierre-sesion';

describe('esCierreDelServidor', () => {
  it('reconoce el estado que deja el interceptor al enviar al login', () => {
    expect(esCierreDelServidor({ ...CIERRE_DEL_SERVIDOR, navigationId: 3 })).toBeTrue();
  });

  it('una entrada normal al login no muestra el aviso', () => {
    for (const estado of [null, undefined, {}, { navigationId: 1 }, 'texto']) {
      expect(esCierreDelServidor(estado)).toBeFalse();
    }
  });
});
