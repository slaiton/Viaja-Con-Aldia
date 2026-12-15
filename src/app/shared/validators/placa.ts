import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Regla del backend de Aldia: de 5 a 8 letras o números. Cubre carro, moto, remolque y placas extranjeras. */
const FORMATO_PLACA = /^[A-Z0-9]{5,8}$/;

/** Largo máximo del campo, contando un espacio o un guion que se quitan al normalizar. */
export const LARGO_CAMPO_PLACA = 9;

export const AYUDA_PLACA = 'Escribe la placa completa, por ejemplo ABC123. Lleva de 5 a 8 letras o números.';

/** Placa en mayúsculas y sin espacios ni guiones: " abc-123 " → "ABC123". */
export function normalizarPlaca(valor: unknown): string {
  return String(valor ?? '')
    .toUpperCase()
    .replace(/[\s-]/g, '');
}

/** Valida el formato de la placa después de normalizarla. Un campo vacío lo resuelve `Validators.required`. */
export function placaValidator(control: AbstractControl): ValidationErrors | null {
  const placa = normalizarPlaca(control.value);
  if (!placa) {
    return null;
  }
  return FORMATO_PLACA.test(placa) ? null : { placa: true };
}
