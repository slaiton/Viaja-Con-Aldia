import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';

/** Campo para tomar una foto: muestra la miniatura cuando ya hay una y permite cambiarla. */
@Component({
  selector: 'app-photo-picker',
  standalone: true,
  imports: [CommonModule, IonicModule],
  templateUrl: './photo-picker.component.html',
  styleUrls: ['./photo-picker.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhotoPickerComponent {
  @Input({ required: true }) etiqueta = '';
  @Input() ayuda: string | null = null;
  /** Foto como data URL; null si todavía no hay. */
  @Input() foto: string | null | undefined = null;
  @Input() procesando = false;
  @Input() deshabilitado = false;
  @Input() error: string | null = null;
  @Output() tomar = new EventEmitter<void>();
}
