import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import { AGREGAR_INICIAL, AgregarVehiculoVm, CodigoVm, CondicionesVm } from '../agregar-vehiculo.vm';

/** Estado de la hoja "Agregar vehículo", que comparten la validación de la placa y la solicitud. */
@Injectable()
export class AgregarVehiculoStore implements OnDestroy {
  private readonly estado$ = new BehaviorSubject<AgregarVehiculoVm>(AGREGAR_INICIAL);

  readonly vm$: Observable<AgregarVehiculoVm> = this.estado$.asObservable();

  ngOnDestroy(): void {
    this.estado$.complete();
  }

  get estado(): AgregarVehiculoVm {
    return this.estado$.getValue();
  }

  /** Empieza de cero con los valores indicados: no queda nada de la placa anterior. */
  iniciar(cambios: Partial<AgregarVehiculoVm> = {}): void {
    this.estado$.next({ ...AGREGAR_INICIAL, ...cambios });
  }

  actualizar(cambios: Partial<AgregarVehiculoVm>): void {
    this.estado$.next({ ...this.estado, ...cambios });
  }

  actualizarCodigo(cambios: Partial<CodigoVm>): void {
    this.actualizar({ codigo: { ...this.estado.codigo, ...cambios } });
  }

  actualizarCondiciones(cambios: Partial<CondicionesVm>): void {
    this.actualizar({ condiciones: { ...this.estado.condiciones, ...cambios } });
  }
}
