import { UltimoCodigoStore } from './ultimo-codigo.store';

describe('UltimoCodigoStore', () => {
  let store: UltimoCodigoStore;

  beforeEach(() => (store = new UltimoCodigoStore()));

  it('recuerda el último envío solo para su placa', () => {
    store.recordar('ABC123', '+57 300 *** 4567', 600);
    expect(store.paraPlaca('ABC123')).toEqual({ enviadoA: '+57 300 *** 4567' });
    expect(store.paraPlaca('XYZ789')).toBeNull();
  });

  it('un envío posible no pisa el celular que ya se conocía', () => {
    store.recordar('ABC123', '+57 300 *** 4567', 600);
    store.recordarPosible('ABC123');
    expect(store.paraPlaca('ABC123')?.enviadoA).toBe('+57 300 *** 4567');
    store.recordarPosible('XYZ789');
    expect(store.paraPlaca('XYZ789')).toEqual({ enviadoA: null });
  });

  it('olvida el envío vencido', () => {
    store.recordar('ABC123', null, 0);
    expect(store.paraPlaca('ABC123')).toBeNull();
  });
});
