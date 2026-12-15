import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
} from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { OpcionCatalogo } from '@core/models/opcion-catalogo.model';
import { DatosSolicitudVehiculo, FotoVehiculoClave } from '@core/models/vehiculo.model';
import { AYUDA_PLACA, LARGO_CAMPO_PLACA, normalizarPlaca, placaValidator } from '@shared/validators/placa';
import { FormularioVehiculoVm } from '../../formulario-vehiculo.facade';

const FOTO_YA_CARGADA = 'Ya la cargaste. Tómala de nuevo solo si quieres cambiarla.';

/** Los catálogos viajan por nombre, así que basta el nombre para mostrar un valor ya conocido. */
const comoOpcion = (nombre: string | undefined): OpcionCatalogo | null => (nombre ? { id: '', nombre } : null);

/** Datos y fotos de un vehículo que no existe en Aldia. No inyecta servicios. */
@Component({
  selector: 'app-vehiculo-form',
  templateUrl: './vehiculo-form.component.html',
  styleUrls: ['./vehiculo-form.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VehiculoFormComponent implements OnInit, OnChanges {
  @Input({ required: true }) vm!: FormularioVehiculoVm;
  @Input() inicial: Partial<DatosSolicitudVehiculo> = {};
  @Input() fotosCargadas: readonly FotoVehiculoClave[] = [];
  @Input() guardando = false;
  /** Error del último envío. */
  @Input() error: string | null = null;

  @Output() marcaElegida = new EventEmitter<OpcionCatalogo>();
  @Output() tomarFoto = new EventEmitter<FotoVehiculoClave>();
  /** Lleva el nombre de la marca actual, para traer también sus líneas. */
  @Output() pedirCatalogos = new EventEmitter<string | null>();
  @Output() guardar = new EventEmitter<DatosSolicitudVehiculo>();

  readonly ayudaPlaca = AYUDA_PLACA;
  readonly largoPlaca = LARGO_CAMPO_PLACA;
  readonly sinLista = 'La lista no está disponible. Puedes seguir sin este dato.';
  intentoGuardar = false;

  readonly form = new FormGroup({
    modelo: new FormControl('', { nonNullable: true, validators: Validators.pattern(/^\d{4}$/) }),
    clase: new FormControl<OpcionCatalogo | null>(null),
    carroceria: new FormControl<OpcionCatalogo | null>(null),
    marca: new FormControl<OpcionCatalogo | null>(null),
    linea: new FormControl<OpcionCatalogo | null>(null),
    color: new FormControl<OpcionCatalogo | null>(null),
    llevaRemolque: new FormControl(false, { nonNullable: true }),
    placaRemolque: new FormControl('', {
      nonNullable: true,
      validators: (control) => this.validarRemolque(control),
    }),
    empresaGps: new FormControl<OpcionCatalogo | null>(null),
    usuarioGps: new FormControl('', { nonNullable: true }),
    claveGps: new FormControl('', { nonNullable: true }),
  });

  ngOnInit(): void {
    this.exigirDatos();
    this.form.patchValue({
      modelo: this.inicial.modelo ?? '',
      clase: comoOpcion(this.inicial.clase),
      carroceria: comoOpcion(this.inicial.carroceria),
      marca: comoOpcion(this.inicial.marca),
      linea: comoOpcion(this.inicial.linea),
      color: comoOpcion(this.inicial.color),
      llevaRemolque: !!this.inicial.placaRemolque,
      placaRemolque: this.inicial.placaRemolque ?? '',
      empresaGps: comoOpcion(this.inicial.empresaGps),
      usuarioGps: this.inicial.usuarioGps ?? '',
      claveGps: this.inicial.claveGps ?? '',
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['vm']) {
      const { linea, color, empresaGps } = this.form.controls;
      for (const control of [linea, color, empresaGps]) control.updateValueAndValidity();
    }
  }

  get faltaFoto(): boolean {
    return !this.vm.fotos.frontal && !this.fotosCargadas.includes('frontal');
  }

  ayudaFoto(clave: FotoVehiculoClave, ayuda: string): string {
    return this.fotosCargadas.includes(clave) && !this.vm.fotos[clave] ? FOTO_YA_CARGADA : ayuda;
  }

  recargarCatalogos(): void {
    this.pedirCatalogos.emit(this.form.controls.marca.value?.nombre ?? null);
  }

  alElegirMarca(marca: OpcionCatalogo): void {
    this.form.controls.linea.reset();
    this.marcaElegida.emit(marca);
  }

  alCambiarRemolque(): void {
    this.form.controls.placaRemolque.updateValueAndValidity();
  }

  /** Mayúsculas y sin espacios mientras el conductor escribe. */
  alEscribirRemolque(): void {
    const { placaRemolque } = this.form.controls;
    const normalizada = normalizarPlaca(placaRemolque.value);
    if (normalizada !== placaRemolque.value) {
      placaRemolque.setValue(normalizada);
    }
  }

  /** Mensaje de error de un campo, solo cuando el conductor ya pasó por él o intentó guardar. */
  errorDe(control: AbstractControl, mensaje: string): string | null {
    return (control.touched || this.intentoGuardar) && control.invalid ? mensaje : null;
  }

  enviar(): void {
    this.intentoGuardar = true;
    this.form.markAllAsTouched();
    if (this.guardando || this.faltaFoto || this.form.invalid) {
      return;
    }
    this.guardar.emit(this.datos());
  }

  private datos(): DatosSolicitudVehiculo {
    const valor = this.form.getRawValue();
    return {
      modelo: valor.modelo,
      clase: valor.clase?.nombre ?? '',
      marca: valor.marca?.nombre ?? '',
      linea: valor.linea?.nombre ?? '',
      carroceria: valor.carroceria?.nombre ?? '',
      color: valor.color?.nombre ?? '',
      empresaGps: valor.empresaGps?.nombre ?? '',
      usuarioGps: valor.usuarioGps,
      claveGps: valor.claveGps,
      placaRemolque: valor.llevaRemolque ? valor.placaRemolque : null,
    };
  }

  /** Aldia no conoce el vehículo: se piden los mismos datos que exigía la pantalla anterior. */
  private exigirDatos(): void {
    const { modelo, clase, carroceria, marca, linea, color, empresaGps, usuarioGps, claveGps } = this.form.controls;
    for (const control of [modelo, clase, carroceria, marca, usuarioGps, claveGps]) {
      control.addValidators(Validators.required);
    }
    // Hay marcas sin líneas, y color y GPS pueden no estar publicados en Aldia: exigir lo que no se puede
    // elegir dejaría al conductor sin salida.
    linea.addValidators((control) => (this.vm.catalogos.lineas.length ? Validators.required(control) : null));
    color.addValidators((control) => (this.vm.catalogos.colores.length ? Validators.required(control) : null));
    empresaGps.addValidators((control) =>
      this.vm.catalogos.proveedoresGps.length ? Validators.required(control) : null,
    );
  }

  /** Sin remolque el campo está oculto: lo que haya quedado escrito no puede bloquear el envío. */
  private validarRemolque(control: AbstractControl): ValidationErrors | null {
    const lleva = control.parent?.get('llevaRemolque')?.value === true;
    return lleva ? (Validators.required(control) ?? placaValidator(control)) : null;
  }
}
