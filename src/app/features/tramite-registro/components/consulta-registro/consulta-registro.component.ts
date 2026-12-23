import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';

/** Carga y error de la consulta del registro, antes de saber qué pantalla le corresponde a la persona. */
@Component({
  selector: 'app-consulta-registro',
  templateUrl: './consulta-registro.component.html',
  styleUrls: ['./consulta-registro.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ConsultaRegistroComponent {
  /** Mensaje si la consulta falló; null mientras carga. */
  @Input() error: string | null = null;

  @Output() reintentar = new EventEmitter<void>();
  @Output() cerrarSesion = new EventEmitter<void>();
}
