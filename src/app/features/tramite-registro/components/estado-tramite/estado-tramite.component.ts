import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { EntidadTramiteSlug, EstadoTramite, TramiteDetalle } from '@core/models/tramite-registro.model';

const NOMBRES_PASO: Record<EntidadTramiteSlug, string> = {
  conductor: 'Conductor',
  vehiculo: 'Vehículo',
  trailer: 'Tráiler',
  propietario: 'Propietario',
  tenedor: 'Tenedor'
};

@Component({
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

  /** Nombre del paso para el conductor ("vehiculo" -> "Vehículo"). */
  public nombrePaso(paso: EntidadTramiteSlug): string {
    return NOMBRES_PASO[paso] ?? paso;
  }
}
