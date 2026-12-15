import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { CatalogPickerComponent } from '@shared/ui/catalog-picker/catalog-picker.component';
import { OtpInputComponent } from '@shared/ui/otp-input/otp-input.component';
import { PhotoPickerComponent } from '@shared/ui/photo-picker/photo-picker.component';
import { PlateBadgeComponent } from '@shared/ui/plate-badge/plate-badge.component';
import { AgregarVehiculoComponent } from './components/agregar-vehiculo/agregar-vehiculo.component';
import { CondicionesGeneralesComponent } from './components/condiciones-generales/condiciones-generales.component';
import { VehiculoCardComponent } from './components/vehiculo-card/vehiculo-card.component';
import { VehiculoDocumentosComponent } from './components/vehiculo-documentos/vehiculo-documentos.component';
import { VehiculoFormComponent } from './components/vehiculo-form/vehiculo-form.component';
import { VerificacionCodigoComponent } from './components/verificacion-codigo/verificacion-codigo.component';
import { VehiculosRoutingModule } from './vehiculos-routing.module';
import { VehiculosPage } from './vehiculos.page';

@NgModule({
  imports: [
    CommonModule,
    ReactiveFormsModule,
    IonicModule,
    VehiculosRoutingModule,
    PlateBadgeComponent,
    CatalogPickerComponent,
    OtpInputComponent,
    PhotoPickerComponent,
  ],
  declarations: [
    VehiculosPage,
    VehiculoCardComponent,
    AgregarVehiculoComponent,
    VehiculoFormComponent,
    VerificacionCodigoComponent,
    VehiculoDocumentosComponent,
    CondicionesGeneralesComponent,
  ],
})
export class VehiculosModule {}
