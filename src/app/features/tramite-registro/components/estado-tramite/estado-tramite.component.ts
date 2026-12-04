import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { EstadoTramite, TramiteDetalle } from '@core/models/tramite-registro.model';

@Component({
  standalone: false,
  selector: 'app-estado-tramite',
  templateUrl: './estado-tramite.component.html',
  styleUrls: ['./estado-tramite.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EstadoTramiteComponent {
  @Input() tramite?: TramiteDetalle | null;
  @Input() estado?: EstadoTramite | 'SIN_SESION' | null;
  @Input() placa?: string | null;
  @Input() cargando = false;

  @Output() reabrir = new EventEmitter<void>();
  @Output() actualizarEstado = new EventEmitter<void>();
  @Output() cerrarSesion = new EventEmitter<void>();
  @Output() irALogin = new EventEmitter<void>();
}
