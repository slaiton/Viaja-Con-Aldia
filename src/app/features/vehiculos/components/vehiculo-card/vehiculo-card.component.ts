import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
} from '@angular/core';
import { SituacionVehiculo, VehiculoListItem } from '@core/models/vehiculo.model';

export type AccionVehiculo = 'usar' | 'continuar' | 'ver' | 'corregir';

interface Presentacion {
  etiqueta: string;
  icono: string;
  tono: 'ok' | 'info' | 'atencion' | 'bloqueo';
  accion: { tipo: AccionVehiculo; texto: string } | null;
}

const PRESENTACION: Record<SituacionVehiculo, Presentacion> = {
  'en-uso': { etiqueta: 'En uso', icono: 'checkmark-circle', tono: 'ok', accion: null },
  disponible: {
    etiqueta: 'Disponible',
    icono: 'ellipse-outline',
    tono: 'info',
    accion: { tipo: 'usar', texto: 'Usar este vehículo' },
  },
  'sin-terminar': {
    etiqueta: 'Sin terminar',
    icono: 'create-outline',
    tono: 'atencion',
    accion: { tipo: 'continuar', texto: 'Continuar la solicitud' },
  },
  'en-revision': {
    etiqueta: 'En revisión',
    icono: 'time-outline',
    tono: 'info',
    accion: { tipo: 'ver', texto: 'Ver la solicitud' },
  },
  rechazado: {
    etiqueta: 'Rechazado',
    icono: 'close-circle',
    tono: 'bloqueo',
    accion: { tipo: 'corregir', texto: 'Corregir la solicitud' },
  },
};

/** Tarjeta de un vehículo de la lista. El vehículo en uso no ofrece acciones. */
@Component({
  selector: 'app-vehiculo-card',
  templateUrl: './vehiculo-card.component.html',
  styleUrls: ['./vehiculo-card.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehiculoCardComponent implements OnChanges {
  @Input({ required: true }) vehiculo!: VehiculoListItem;
  /** Hay una operación en curso sobre este vehículo. */
  @Input() ocupado = false;
  /** Las acciones no están disponibles: hay otra operación en curso o no hay conexión. */
  @Input() bloqueado = false;
  /** El conductor intentó agregarlo y ya lo tenía. */
  @Input() resaltado = false;
  @Output() accion = new EventEmitter<AccionVehiculo>();
  @Output() opciones = new EventEmitter<VehiculoListItem>();

  constructor(private readonly host: ElementRef<HTMLElement>) {}

  /** La tarjeta resaltada puede estar fuera de la vista: se trae al centro de la pantalla. */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes['resaltado'] && this.resaltado) {
      this.host.nativeElement.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }

  get presentacion(): Presentacion {
    return PRESENTACION[this.vehiculo.situacion];
  }

  /** Los datos del vehículo, o null mientras no sea oficial en Aldia. */
  get titulo(): string | null {
    return [this.vehiculo.marca, this.vehiculo.modelo].filter(Boolean).join(' · ') || null;
  }
}
