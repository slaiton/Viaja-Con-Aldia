import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { DocumentoConsentimiento } from '@domain/consentimiento.model';

@Component({
  selector: 'app-paso-condiciones',
  templateUrl: './paso-condiciones.component.html',
  styleUrls: ['./paso-condiciones.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PasoCondicionesComponent {
  @Input() documento: DocumentoConsentimiento | null = null;
  @Input() cargando = false;
  @Input() error: string | null = null;
  @Input() aceptando = false;
  @Input() aceptacion = false;
  @Input() aceptada = false;

  @Output() reintentar = new EventEmitter<void>();
  @Output() cambiarAceptacion = new EventEmitter<boolean>();
  @Output() aceptar = new EventEmitter<void>();

  get documentoDisponible(): boolean {
    return Boolean(this.documento?.contenido.trim());
  }

  cambiarEstadoAceptacion(event: Event): void {
    const detalle = (event as CustomEvent<{ checked: boolean }>).detail;
    this.cambiarAceptacion.emit(detalle.checked);
  }

  continuar(): void {
    if (
      !this.documentoDisponible ||
      !this.aceptacion ||
      this.cargando ||
      this.aceptando ||
      this.aceptada
    ) {
      return;
    }
    this.aceptar.emit();
  }
}
