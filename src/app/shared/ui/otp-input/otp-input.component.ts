import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  Output,
  forwardRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Código de verificación de N dígitos con casillas. Un solo input numérico debajo de las
 * casillas recibe el teclado, el pegado y el autocompletado del SMS (one-time-code).
 */
@Component({
  selector: 'app-otp-input',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './otp-input.component.html',
  styleUrls: ['./otp-input.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => OtpInputComponent),
      multi: true,
    },
  ],
})
export class OtpInputComponent implements ControlValueAccessor {
  @Input() etiqueta = 'Código de verificación';
  @Input() error: string | null = null;
  @Input() set longitud(valor: number) {
    this.casillas = Array.from({ length: valor }, (_, indice) => indice);
  }
  get longitud(): number {
    return this.casillas.length;
  }
  /** Se emite cuando el conductor completa todos los dígitos. */
  @Output() completo = new EventEmitter<string>();

  casillas: number[] = [0, 1, 2, 3, 4, 5];
  valor = '';
  deshabilitado = false;

  private onChange: (valor: string) => void = () => undefined;
  onTouched: () => void = () => undefined;

  constructor(private readonly cdr: ChangeDetectorRef) {}

  alEscribir(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const limpio = input.value.replace(/\D/g, '').slice(0, this.longitud);
    input.value = limpio;
    this.valor = limpio;
    this.onChange(limpio);
    if (limpio.length === this.longitud) {
      this.completo.emit(limpio);
    }
  }

  writeValue(valor: string | null): void {
    this.valor = String(valor ?? '').replace(/\D/g, '').slice(0, this.longitud);
    this.cdr.markForCheck();
  }

  registerOnChange(fn: (valor: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(deshabilitado: boolean): void {
    this.deshabilitado = deshabilitado;
    this.cdr.markForCheck();
  }
}
