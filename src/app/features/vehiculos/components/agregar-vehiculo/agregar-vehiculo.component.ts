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
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { Observable, of } from 'rxjs';
import { OpcionCatalogo } from '@core/models/opcion-catalogo.model';
import { DatosSolicitudVehiculo, FotoVehiculoClave } from '@core/models/vehiculo.model';
import { segundosRestantes$ } from '@shared/utils/cuenta-regresiva';
import { fechaCorta } from '@shared/utils/fechas';
import { AYUDA_PLACA, LARGO_CAMPO_PLACA, normalizarPlaca, placaValidator } from '@shared/validators/placa';
import { AgregarVehiculoVm, PasoAgregar, hayPeticionEnCurso } from '../../agregar-vehiculo.vm';
import { FormularioVehiculoVm } from '../../formulario-vehiculo.facade';

const TITULO: Record<PasoAgregar, string> = {
  buscar: 'Agregar vehículo',
  cargando: 'Solicitud del vehículo',
  confirmar: 'Agregar vehículo',
  codigo: 'Código del propietario',
  agregado: 'Vehículo agregado',
  formulario: 'Solicitud del vehículo',
  condiciones: 'Condiciones generales',
  revision: 'Solicitud del vehículo',
};

/** Contenido de la hoja "Agregar vehículo". Muestra el paso que indica el facade. */
@Component({
  selector: 'app-agregar-vehiculo',
  templateUrl: './agregar-vehiculo.component.html',
  styleUrls: ['./agregar-vehiculo.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgregarVehiculoComponent implements OnInit, OnChanges {
  @Input({ required: true }) vm!: AgregarVehiculoVm;
  @Input({ required: true }) formulario!: FormularioVehiculoVm;

  @Output() cerrar = new EventEmitter<void>();
  @Output() volver = new EventEmitter<void>();
  @Output() buscar = new EventEmitter<string>();
  @Output() validar = new EventEmitter<void>();
  @Output() confirmarCodigo = new EventEmitter<string>();
  @Output() usar = new EventEmitter<void>();
  @Output() reintentarApertura = new EventEmitter<void>();
  @Output() marcaElegida = new EventEmitter<OpcionCatalogo>();
  @Output() tomarFoto = new EventEmitter<FotoVehiculoClave>();
  @Output() pedirCatalogos = new EventEmitter<string | null>();
  @Output() enviarSolicitud = new EventEmitter<DatosSolicitudVehiculo>();
  @Output() pedirCondiciones = new EventEmitter<void>();
  @Output() aceptarCondiciones = new EventEmitter<void>();

  readonly largoPlaca = LARGO_CAMPO_PLACA;
  readonly placa = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, placaValidator],
  });
  /** Sin [formGroup], (ngSubmit) no se emite y el navegador envía el formulario con la placa en la URL. */
  readonly busqueda = new FormGroup({ placa: this.placa });
  espera$: Observable<number> = of(0);

  ngOnInit(): void {
    this.placa.setValue(this.vm.placa);
  }

  ngOnChanges(changes: SimpleChanges): void {
    const anterior = changes['vm']?.previousValue as AgregarVehiculoVm | undefined;
    if (anterior?.esperarHasta !== this.vm.esperarHasta) {
      this.espera$ = this.vm.esperarHasta ? segundosRestantes$(this.vm.esperarHasta) : of(0);
    }
  }

  get titulo(): string {
    const { paso, intencion, corrigiendo } = this.vm;
    if (intencion === 'usar' && paso !== 'codigo') return 'Usar vehículo';
    return corrigiendo && paso === 'confirmar' ? 'Corregir solicitud' : TITULO[paso];
  }

  /** Solo se vuelve a la búsqueda si el conductor empezó por ahí. */
  get puedeVolver(): boolean {
    const { paso, intencion, corrigiendo } = this.vm;
    const vinoDeBuscar = intencion === 'agregar' && !corrigiendo;
    return paso === 'condiciones' || (vinoDeBuscar && (paso === 'codigo' || paso === 'confirmar'));
  }

  get ocupado(): boolean {
    return hayPeticionEnCurso(this.vm);
  }

  get errorPlaca(): string {
    return this.placa.hasError('required') ? 'Escribe la placa del vehículo.' : AYUDA_PLACA;
  }

  /** Datos conocidos del vehículo, en una línea. */
  get descripcion(): string | null {
    const ficha = this.vm.ficha;
    return ficha ? [ficha.marca, ficha.linea, ficha.modelo].filter(Boolean).join(' · ') || null : null;
  }

  /** Qué va a pasar al continuar, según el vehículo. */
  get explicacion(): string {
    const { intencion, oficial, corrigiendo } = this.vm;
    if (intencion === 'usar') {
      return 'Otro conductor tiene este vehículo. Para usarlo necesitas el código que el propietario recibe por WhatsApp.';
    }
    if (oficial) {
      return 'Este vehículo ya está registrado en Aldia. Si lo tiene otro conductor, le enviaremos un código por WhatsApp al propietario.';
    }
    return corrigiendo
      ? 'Abriremos una solicitud nueva con los datos que ya habías escrito. Las fotos hay que tomarlas otra vez.'
      : 'Esta placa no está registrada en Aldia. Puedes agregarla con sus datos y una foto, y la usarás cuando Aldia apruebe la solicitud.';
  }

  get fechaEnvio(): string | null {
    return fechaCorta(this.vm.enviadoAt);
  }

  /** Mayúsculas y sin espacios mientras el conductor escribe. */
  alEscribirPlaca(): void {
    const normalizada = normalizarPlaca(this.placa.value);
    if (normalizada !== this.placa.value) {
      this.placa.setValue(normalizada);
    }
  }

  enviarBusqueda(): void {
    this.placa.markAsTouched();
    if (this.placa.invalid || this.vm.ocupado) return;
    this.buscar.emit(this.placa.value);
  }

  textoContinuar(segundos: number): string {
    if (this.vm.ocupado) return 'Un momento…';
    if (segundos > 0) return `Espera ${segundos} s`;
    if (this.vm.intencion === 'usar') return 'Enviar el código';
    return this.vm.corrigiendo && !this.vm.oficial ? 'Corregir la solicitud' : 'Continuar';
  }
}
