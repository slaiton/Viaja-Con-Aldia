import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonicModule } from '@ionic/angular';
import { LegalConsentDocumentoComponent } from '@shared/ui/legal-consent-documento/legal-consent-documento.component';

@Component({
  selector: 'app-consentimientos-registro',
  standalone: true,
  imports: [CommonModule, IonicModule, LegalConsentDocumentoComponent],
  templateUrl: './consentimientos-registro.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ConsentimientosRegistroComponent {
  @Input() aceptaTerminos = false;
  @Input() aceptaHabeasData = false;

  @Output() aceptaTerminosChange = new EventEmitter<boolean>();
  @Output() aceptaHabeasDataChange = new EventEmitter<boolean>();

  modalTerminosAbierto = false;
  modalHabeasDataAbierto = false;

  actualizarAceptaTerminos(acepta: boolean): void {
    this.aceptaTerminosChange.emit(acepta);
  }

  actualizarAceptaHabeasData(acepta: boolean): void {
    this.aceptaHabeasDataChange.emit(acepta);
  }

  aceptarTerminos(): void {
    this.actualizarAceptaTerminos(true);
    this.modalTerminosAbierto = false;
  }

  aceptarHabeasData(): void {
    this.actualizarAceptaHabeasData(true);
    this.modalHabeasDataAbierto = false;
  }
}
