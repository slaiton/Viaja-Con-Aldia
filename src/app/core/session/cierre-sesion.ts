/**
 * Estado de navegación con que se llega al login cuando la sesión la cerró el servidor: venció, o el
 * vehículo pasó a otro conductor. El servidor no dice cuál de las dos, así que el aviso sirve para ambas.
 */
export interface EstadoCierreSesion {
  sesionTerminada: true;
}

export const CIERRE_DEL_SERVIDOR: EstadoCierreSesion = { sesionTerminada: true };

export function esCierreDelServidor(estado: unknown): boolean {
  return (estado as Partial<EstadoCierreSesion> | null)?.sesionTerminada === true;
}
