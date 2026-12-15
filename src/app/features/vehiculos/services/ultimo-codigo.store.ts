import { Injectable } from '@angular/core';

interface EnvioCodigo {
  placa: string;
  enviadoA: string | null;
  expiraEn: number;
}

/** Vigencia del código en el backend, para cuando no llegó la respuesta que la traía. */
const VIGENCIA_CODIGO_S = 600;

/**
 * Último código enviado a un propietario. Solo en memoria: ESPERA_REENVIO no dice para qué placa ni a
 * qué celular salió, y la app lo necesita para volver a la pantalla correcta aunque el conductor haya
 * salido de Mis vehículos. Nunca guarda el código.
 */
@Injectable({ providedIn: 'root' })
export class UltimoCodigoStore {
  private ultimo: EnvioCodigo | null = null;

  recordar(placa: string, enviadoA: string | null, vigenciaSegundos: number): void {
    this.ultimo = { placa, enviadoA, expiraEn: Date.now() + vigenciaSegundos * 1000 };
  }

  /** Validar se quedó sin respuesta: el código pudo salir, pero no se sabe a qué celular. */
  recordarPosible(placa: string): void {
    if (!this.paraPlaca(placa)) {
      this.recordar(placa, null, VIGENCIA_CODIGO_S);
    }
  }

  /** Envío vigente de esa placa, o null si el último fue para otra o ya venció. */
  paraPlaca(placa: string): { enviadoA: string | null } | null {
    const envio = this.ultimo;
    return envio && envio.placa === placa && envio.expiraEn > Date.now() ? { enviadoA: envio.enviadoA } : null;
  }

  olvidar(): void {
    this.ultimo = null;
  }
}
