import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
} from '@angular/core';
import { FormControl, Validators } from '@angular/forms';
import { Observable, of } from 'rxjs';
import { segundosRestantes$ } from '@shared/utils/cuenta-regresiva';
import { CodigoVm } from '../../agregar-vehiculo.vm';

export const LONGITUD_CODIGO = 6;

/** Código que el propietario recibe por WhatsApp y le dicta al conductor. */
@Component({
  selector: 'app-verificacion-codigo',
  templateUrl: './verificacion-codigo.component.html',
  styleUrls: ['./verificacion-codigo.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VerificacionCodigoComponent implements OnChanges {
  @Input({ required: true }) placa = '';
  @Input({ required: true }) codigo!: CodigoVm;
  /** Al confirmar el código también se hace el cambio de vehículo. */
  @Input() paraUsar = false;
  @Output() confirmar = new EventEmitter<string>();
  @Output() reenviar = new EventEmitter<void>();

  readonly longitud = LONGITUD_CODIGO;
  readonly campo = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.minLength(LONGITUD_CODIGO)],
  });
  restantes$: Observable<number> = of(0);

  ngOnChanges(changes: SimpleChanges): void {
    const anterior = changes['codigo']?.previousValue as CodigoVm | undefined;
    if (anterior?.reenviarDesde !== this.codigo.reenviarDesde) {
      this.restantes$ = segundosRestantes$(this.codigo.reenviarDesde);
    }
    // Un código que falló o que ya se reemplazó no se vuelve a enviar: el campo queda listo para otro.
    if (anterior?.confirmando && !this.codigo.confirmando) {
      this.campo.reset();
    }
    const deshabilitar = this.ocupado || !this.codigo.vigente;
    if (deshabilitar && this.campo.enabled) this.campo.disable({ emitEvent: false });
    if (!deshabilitar && this.campo.disabled) this.campo.enable({ emitEvent: false });
  }

  get ocupado(): boolean {
    return this.codigo.confirmando || this.codigo.enviando;
  }

  get explicacion(): string {
    return this.codigo.enviadoA
      ? `Enviamos un código por WhatsApp al propietario (${this.codigo.enviadoA}). Pídeselo y escríbelo aquí.`
      : 'Enviamos un código al propietario. Pídeselo y escríbelo aquí.';
  }

  get intentos(): string | null {
    const restantes = this.codigo.intentosRestantes;
    if (restantes === null || !this.codigo.vigente) return null;
    return restantes === 1 ? 'Te queda 1 intento.' : `Te quedan ${restantes} intentos.`;
  }

  get errorCampo(): string | null {
    return this.campo.touched && this.campo.invalid ? `Escribe los ${LONGITUD_CODIGO} dígitos del código.` : null;
  }

  textoReenviar(segundos: number): string {
    if (this.codigo.enviando) return 'Enviando…';
    if (segundos > 0) return `Puedes pedir otro en ${segundos} s`;
    return this.codigo.vigente ? 'Enviar otro código' : 'Enviar un código nuevo';
  }

  enviar(): void {
    if (this.ocupado || !this.codigo.vigente) return;
    if (this.campo.invalid) {
      this.campo.markAsTouched();
      return;
    }
    this.confirmar.emit(this.campo.value);
  }

  pedirOtro(): void {
    this.campo.reset();
    this.reenviar.emit();
  }
}
