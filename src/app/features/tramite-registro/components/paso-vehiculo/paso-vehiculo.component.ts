import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { OpcionCatalogo } from '@core/models/opcion-catalogo.model';
import {
  CatalogoItem,
  DatosVehiculoTramite,
  TramiteDetalle
} from '@core/models/tramite-registro.model';

type CampoCatalogoVehiculo =
  | 'clase_vehiculo'
  | 'marca'
  | 'clase_linea'
  | 'carroceria'
  | 'color'
  | 'proveedor_gps';

@Component({
  selector: 'app-paso-vehiculo',
  templateUrl: './paso-vehiculo.component.html',
  styleUrls: ['./paso-vehiculo.component.scss']
})
export class PasoVehiculoComponent implements OnInit, OnChanges {
  @Input() tramite: TramiteDetalle | null = null;
  @Input() cedulaConductor: string | null = null;
  @Input() guardando = false;
  @Input() cargandoCatalogos = false;
  @Input() cargandoLineas = false;
  @Input() clasesVehiculo: CatalogoItem[] = [];
  @Input() marcas: CatalogoItem[] = [];
  @Input() lineas: CatalogoItem[] = [];
  @Input() carrocerias: CatalogoItem[] = [];
  @Input() aseguradoras: CatalogoItem[] = [];
  @Input() colores: CatalogoItem[] = [];
  @Input() proveedoresGps: CatalogoItem[] = [];

  @Output() guardar = new EventEmitter<DatosVehiculoTramite>();
  @Output() marcaCambio = new EventEmitter<number>();
  @Output() formularioInvalido = new EventEmitter<string>();

  form!: FormGroup;

  readonly pickerControls: Record<CampoCatalogoVehiculo, FormControl<OpcionCatalogo | null>> = {
    clase_vehiculo: new FormControl<OpcionCatalogo | null>(null),
    marca: new FormControl<OpcionCatalogo | null>(null),
    clase_linea: new FormControl<OpcionCatalogo | null>(null),
    carroceria: new FormControl<OpcionCatalogo | null>(null),
    color: new FormControl<OpcionCatalogo | null>(null),
    proveedor_gps: new FormControl<OpcionCatalogo | null>(null)
  };

  opcionesPorCampo: Record<CampoCatalogoVehiculo, OpcionCatalogo[]> = {
    clase_vehiculo: [],
    marca: [],
    clase_linea: [],
    carroceria: [],
    color: [],
    proveedor_gps: []
  };

  constructor(private readonly fb: FormBuilder) {
    this.buildForm();
  }

  ngOnInit(): void {
    this.actualizarOpcionesCatalogos();
    this.hidratarDesdeTramite();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (
      changes['clasesVehiculo'] ||
      changes['marcas'] ||
      changes['lineas'] ||
      changes['carrocerias'] ||
      changes['colores'] ||
      changes['proveedoresGps']
    ) {
      this.actualizarOpcionesCatalogos();
      this.sincronizarPickers();
    }
    if ((changes['tramite'] || changes['cedulaConductor']) && this.form) {
      this.hidratarDesdeTramite();
    }
  }

  private buildForm(): void {
    this.form = this.fb.group({
      placa: [{ value: '', disabled: true }],
      pais: ['COLOMBIA'],
      tarjeta_propiedad: [''],
      fecha_matricula: [''],
      tipo_servicio: ['PÚBLICO'],
      cedula_propietario: ['', [Validators.required]],
      cedula_poseedor: [''],
      clase_vehiculo: ['', [Validators.required]],
      marca: ['', [Validators.required]],
      clase_linea: [''],
      carroceria: [''],
      color: [''],
      modelo: [''],
      numero_ejes: [''],
      numero_motor: [''],
      numero_chasis: [''],
      capacidad: [''],
      peso_bruto: [''],
      peso_vacio: [''],
      alto: [''],
      largo: [''],
      ancho: [''],
      aseguradora: [''],
      soat: [''],
      vigencia_soat: [''],
      poliza: [''],
      tecnomecanica: [''],
      vigencia_tecnomecanica: [''],
      posee_gps: [''],
      proveedor_gps: [''],
      usuario_gps: [''],
      clave_gps: [''],
      cuenta_gps: [''],
      vencimiento_gps: [''],
      observacion: ['']
    });
  }

  onMarcaChange(marcaNombre: string): void {
    this.form.patchValue({ clase_linea: '' }, { emitEvent: false });
    this.pickerControls.clase_linea.setValue(null, { emitEvent: false });
    const encontrada = this.marcas.find((m) => m.nombre === marcaNombre);
    if (encontrada) {
      this.marcaCambio.emit(encontrada.id);
    }
  }

  onCatalogoSeleccionado(campo: CampoCatalogoVehiculo, opcion: OpcionCatalogo): void {
    const control = this.form.get(campo);
    if (control) {
      control.setValue(opcion.nombre);
      control.markAsTouched();
    }
    if (campo === 'marca') {
      this.onMarcaChange(opcion.nombre);
    }
  }

  errorCampo(campo: 'clase_vehiculo' | 'marca', mensaje: string): string | null {
    const control = this.form.get(campo);
    return control && control.touched && control.invalid ? mensaje : null;
  }

  private actualizarOpcionesCatalogos(): void {
    this.opcionesPorCampo = {
      clase_vehiculo: this.toOpciones(this.clasesVehiculo),
      marca: this.toOpciones(this.marcas),
      clase_linea: this.toOpciones(this.lineas),
      carroceria: this.toOpciones(this.carrocerias),
      color: this.toOpciones(this.colores),
      proveedor_gps: this.toOpciones(this.proveedoresGps)
    };
  }

  private toOpciones(items: readonly CatalogoItem[]): OpcionCatalogo[] {
    return items.map((item) => ({
      id: String(item.id),
      nombre: item.nombre
    }));
  }

  private sincronizarPickers(): void {
    const campos: CampoCatalogoVehiculo[] = [
      'clase_vehiculo',
      'marca',
      'clase_linea',
      'carroceria',
      'color',
      'proveedor_gps'
    ];
    for (const campo of campos) {
      const valor = String(this.form.get(campo)?.value || '').trim();
      if (!valor) {
        this.pickerControls[campo].setValue(null, { emitEvent: false });
        continue;
      }
      const encontrada = this.opcionesPorCampo[campo].find(
        (opt) => opt.nombre.trim().toLowerCase() === valor.toLowerCase()
      );
      this.pickerControls[campo].setValue(
        encontrada ?? { id: valor, nombre: valor },
        { emitEvent: false }
      );
    }
  }

  private hidratarDesdeTramite(): void {
    const item = this.tramite?.items?.find((i) => i.entidad === 'VEHICULO');
    const conductorItem = this.tramite?.items?.find((i) => i.entidad === 'CONDUCTOR');
    const d = (item?.datos || {}) as Partial<DatosVehiculoTramite>;
    const docConductorFallback =
      d.cedula_conductor ||
      (conductorItem?.datos?.['documento'] as string | undefined) ||
      this.cedulaConductor ||
      '';

    this.form.patchValue(
      {
        placa: d.placa ?? item?.llave ?? this.tramite?.placa ?? '',
        pais: d.pais ?? 'COLOMBIA',
        tarjeta_propiedad: d.tarjeta_propiedad ?? '',
        fecha_matricula: d.fecha_matricula ?? '',
        tipo_servicio: d.tipo_servicio ?? 'PÚBLICO',
        cedula_propietario: d.cedula_propietario ?? docConductorFallback,
        cedula_poseedor: d.cedula_poseedor ?? '',
        clase_vehiculo: d.clase_vehiculo ?? '',
        marca: d.marca ?? '',
        clase_linea: d.clase_linea ?? '',
        carroceria: d.carroceria ?? '',
        color: d.color ?? '',
        modelo: d.modelo ?? '',
        numero_ejes: d.numero_ejes !== undefined && d.numero_ejes !== null ? String(d.numero_ejes) : '',
        numero_motor: d.numero_motor ?? '',
        numero_chasis: d.numero_chasis ?? '',
        capacidad: d.capacidad !== undefined && d.capacidad !== null ? String(d.capacidad) : '',
        peso_bruto: d.peso_bruto !== undefined && d.peso_bruto !== null ? String(d.peso_bruto) : '',
        peso_vacio: d.peso_vacio !== undefined && d.peso_vacio !== null ? String(d.peso_vacio) : '',
        alto: d.alto !== undefined && d.alto !== null ? String(d.alto) : '',
        largo: d.largo !== undefined && d.largo !== null ? String(d.largo) : '',
        ancho: d.ancho !== undefined && d.ancho !== null ? String(d.ancho) : '',
        aseguradora: d.aseguradora ?? '',
        soat: d.soat ?? '',
        vigencia_soat: d.vigencia_soat ?? '',
        poliza: d.poliza ?? '',
        tecnomecanica: d.tecnomecanica ?? '',
        vigencia_tecnomecanica: d.vigencia_tecnomecanica ?? '',
        posee_gps: d.posee_gps ?? '',
        proveedor_gps: d.proveedor_gps ?? '',
        usuario_gps: d.usuario_gps ?? '',
        clave_gps: d.clave_gps ?? '',
        cuenta_gps: d.cuenta_gps ?? '',
        vencimiento_gps: d.vencimiento_gps ?? '',
        observacion: d.observacion ?? ''
      },
      { emitEvent: false }
    );
    this.sincronizarPickers();
  }

  submit(): void {
    if (this.guardando) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.formularioInvalido.emit('Completa Clase, Marca y Propietario antes de continuar');
      return;
    }

    const raw = this.form.getRawValue() as Record<string, string>;
    const payload: DatosVehiculoTramite = {};

    const camposTexto: (keyof DatosVehiculoTramite)[] = [
      'pais',
      'tarjeta_propiedad',
      'fecha_matricula',
      'tipo_servicio',
      'cedula_propietario',
      'cedula_poseedor',
      'clase_vehiculo',
      'marca',
      'clase_linea',
      'carroceria',
      'color',
      'modelo',
      'numero_ejes',
      'numero_motor',
      'numero_chasis',
      'aseguradora',
      'soat',
      'vigencia_soat',
      'poliza',
      'tecnomecanica',
      'vigencia_tecnomecanica',
      'posee_gps',
      'proveedor_gps',
      'usuario_gps',
      'clave_gps',
      'cuenta_gps',
      'vencimiento_gps',
      'observacion'
    ];

    for (const campo of camposTexto) {
      const val = (raw[campo as string] || '').toString().trim();
      if (val !== '') {
        (payload as Record<string, string>)[campo as string] = val;
      }
    }

    // Backend exige aseguradora existente en catálogo al crear vehículo nuevo.
    if (!payload.aseguradora && this.aseguradoras.length > 0) {
      payload.aseguradora = this.aseguradoras[0].nombre;
    }

    const camposNumericos: (keyof DatosVehiculoTramite)[] = [
      'capacidad',
      'peso_bruto',
      'peso_vacio',
      'alto',
      'largo',
      'ancho'
    ];

    for (const campo of camposNumericos) {
      const val = (raw[campo as string] || '').toString().trim();
      if (val !== '' && !isNaN(Number(val))) {
        (payload as Record<string, number>)[campo as string] = Number(val);
      }
    }

    this.guardar.emit(payload);
  }
}
