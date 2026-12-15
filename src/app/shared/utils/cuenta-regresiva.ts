import { Observable, timer } from 'rxjs';
import { map, takeWhile } from 'rxjs/operators';

const SEGUNDO_MS = 1000;

/**
 * Segundos que faltan para `hasta` (en milisegundos, como Date.now()). Emite cada segundo y termina
 * en 0. Se calcula contra el reloj, así que no se atrasa si la app estuvo en segundo plano.
 */
export function segundosRestantes$(hasta: number): Observable<number> {
  return timer(0, SEGUNDO_MS).pipe(
    map(() => Math.max(0, Math.ceil((hasta - Date.now()) / SEGUNDO_MS))),
    takeWhile((segundos) => segundos > 0, true),
  );
}
