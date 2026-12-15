import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { FormControl } from '@angular/forms';
import { CondicionesVm } from '../../agregar-vehiculo.vm';

/** Condiciones generales vigentes: Aldia las exige antes de recibir la solicitud. */
@Component({
  selector: 'app-condiciones-generales',
  templateUrl: './condiciones-generales.component.html',
  styleUrls: ['./condiciones-generales.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CondicionesGeneralesComponent {
  @Input({ required: true }) condiciones!: CondicionesVm;
  @Output() aceptar = new EventEmitter<void>();
  @Output() reintentar = new EventEmitter<void>();

  readonly acepta = new FormControl(false, { nonNullable: true });

  get contenido(): string {
    return this.condiciones.documento?.contenido.trim() ?? '';
  }

  /** Terminó de cargar sin error, pero Aldia no tiene publicado el texto. */
  get sinContenido(): boolean {
    return !!this.condiciones.documento && !this.contenido;
  }
}
