export interface ConsentimientosRegistro {
  terminos: boolean;
  habeasData: boolean;
}

export function consentimientosRegistroAceptados(
  consentimientos: ConsentimientosRegistro
): boolean {
  return consentimientos.terminos && consentimientos.habeasData;
}
