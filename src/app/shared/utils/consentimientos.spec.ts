import { consentimientosRegistroAceptados } from './consentimientos';

describe('consentimientosRegistroAceptados', () => {
  it('solo considera válido el consentimiento cuando ambos están aceptados', () => {
    expect(consentimientosRegistroAceptados({ terminos: true, habeasData: true })).toBeTrue();
    expect(consentimientosRegistroAceptados({ terminos: true, habeasData: false })).toBeFalse();
    expect(consentimientosRegistroAceptados({ terminos: false, habeasData: true })).toBeFalse();
  });
});
