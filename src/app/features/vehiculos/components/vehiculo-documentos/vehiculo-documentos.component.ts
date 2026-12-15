import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { DocumentosVehiculo, SatelitalVehiculo, VigenciaDocumento } from '@core/models/vehiculo.model';
import { fechaCorta } from '@shared/utils/fechas';

type Tono = 'al-dia' | 'vencido' | 'sin-dato';

interface FilaDocumento {
  nombre: string;
  tono: Tono;
  texto: string;
}

const ICONO: Record<Tono, string> = {
  'al-dia': 'checkmark-circle',
  vencido: 'alert-circle',
  'sin-dato': 'help-circle-outline',
};

const SIN_DATO = 'Sin información';

/** Se decide por `vigente`, que calcula el backend: sin dato no es lo mismo que vencido. */
function describirVigencia({ vigente, hasta }: VigenciaDocumento): Omit<FilaDocumento, 'nombre'> {
  const fecha = fechaCorta(hasta);
  if (vigente === null) {
    return { tono: 'sin-dato', texto: SIN_DATO };
  }
  return vigente
    ? { tono: 'al-dia', texto: fecha ? `Vigente hasta el ${fecha}` : 'Vigente' }
    : { tono: 'vencido', texto: fecha ? `Venció el ${fecha}` : 'Vencido' };
}

function describirSatelital(satelital: SatelitalVehiculo): Omit<FilaDocumento, 'nombre'> {
  if (satelital.tiene === null) {
    return { tono: 'sin-dato', texto: SIN_DATO };
  }
  if (!satelital.tiene) {
    return { tono: 'sin-dato', texto: 'No tiene' };
  }
  if (satelital.vigente !== null) {
    return describirVigencia(satelital);
  }
  return { tono: 'al-dia', texto: satelital.proveedor ? `Tiene, con ${satelital.proveedor}` : 'Tiene' };
}

/** SOAT, técnico-mecánica y GPS de un vehículo, con texto además de color. */
@Component({
  selector: 'app-vehiculo-documentos',
  templateUrl: './vehiculo-documentos.component.html',
  styleUrls: ['./vehiculo-documentos.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehiculoDocumentosComponent {
  readonly icono = ICONO;
  filas: FilaDocumento[] = [];

  @Input({ required: true }) set documentos(documentos: DocumentosVehiculo) {
    this.filas = [
      { nombre: 'SOAT', ...describirVigencia(documentos.soat) },
      { nombre: 'Técnico-mecánica', ...describirVigencia(documentos.tecnomecanica) },
      { nombre: 'GPS', ...describirSatelital(documentos.satelital) },
    ];
  }

  trackByNombre(_: number, fila: FilaDocumento): string {
    return fila.nombre;
  }
}
