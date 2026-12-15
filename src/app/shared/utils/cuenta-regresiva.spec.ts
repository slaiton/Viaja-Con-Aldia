import { fakeAsync, tick } from '@angular/core/testing';
import { segundosRestantes$ } from './cuenta-regresiva';

describe('segundosRestantes$', () => {
  it('cuenta cada segundo y termina en 0', fakeAsync(() => {
    const vistos: number[] = [];
    let termino = false;
    segundosRestantes$(Date.now() + 2000).subscribe({ next: (s) => vistos.push(s), complete: () => (termino = true) });
    tick(0);
    tick(2000);
    expect(vistos).toEqual([2, 1, 0]);
    expect(termino).toBeTrue();
  }));

  it('da 0 de una vez si el momento ya pasó', fakeAsync(() => {
    const vistos: number[] = [];
    segundosRestantes$(Date.now() - 1000).subscribe((s) => vistos.push(s));
    tick(0);
    expect(vistos).toEqual([0]);
  }));
});
