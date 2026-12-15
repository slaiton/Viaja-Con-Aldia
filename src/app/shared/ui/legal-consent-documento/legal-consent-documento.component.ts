import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

export type TipoDocumentoLegal = 'terminos' | 'habeasData';

@Component({
  selector: 'app-legal-consent-documento',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './legal-consent-documento.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LegalConsentDocumentoComponent {
  @Input() tipo: TipoDocumentoLegal = 'terminos';
}
