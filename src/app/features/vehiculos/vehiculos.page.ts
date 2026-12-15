import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ActionSheetButton, NavController, RefresherCustomEvent } from '@ionic/angular';
import { Observable, combineLatest } from 'rxjs';
import { OpcionCatalogo } from '@core/models/opcion-catalogo.model';
import { DatosSolicitudVehiculo, FotoVehiculoClave, VehiculoListItem } from '@core/models/vehiculo.model';
import { UiFeedbackService } from '@core/ui/ui-feedback.service';
import { CodigoErrorVehiculo, ErrorVehiculo } from '@domain/vehiculo-error.mapper';
import { AgregarVehiculoFacade } from './agregar-vehiculo.facade';
import { AgregarVehiculoVm, PasoAgregar, SalidaAgregar, hayPeticionEnCurso } from './agregar-vehiculo.vm';
import { AccionVehiculo } from './components/vehiculo-card/vehiculo-card.component';
import { FormularioVehiculoFacade, FormularioVehiculoVm } from './formulario-vehiculo.facade';
import { EnvioSolicitudService } from './services/envio-solicitud.service';
import { VehiculosFacade, VehiculosVm } from './vehiculos.facade';

interface Vista {
  lista: VehiculosVm;
  agregar: AgregarVehiculoVm;
  formulario: FormularioVehiculoVm;
}

const ROL_QUITAR = 'destructive';
const RUTA_INICIO = '/home';
const RUTA_REGISTRO = '/registro';

/** Mis vehículos: lista, cambio del vehículo en uso y solicitudes para agregar otros. */
@Component({
  selector: 'app-vehiculos',
  templateUrl: './vehiculos.page.html',
  styleUrls: ['./vehiculos.page.scss'],
  providers: [VehiculosFacade, AgregarVehiculoFacade, FormularioVehiculoFacade, EnvioSolicitudService],
})
export class VehiculosPage implements OnInit {
  readonly vista$: Observable<Vista>;
  readonly esqueletos = [1, 2];
  readonly hayPeticionEnCurso = hayPeticionEnCurso;
  readonly botonesOpciones: ActionSheetButton[] = [
    { text: 'Quitar de mis vehículos', role: ROL_QUITAR, icon: 'trash-outline' },
    { text: 'Cancelar', role: 'cancel' },
  ];

  agregarAbierto = false;
  /** Vehículo cuyo menú "…" está abierto. */
  opcionesDe: VehiculoListItem | null = null;

  constructor(
    private readonly vehiculos: VehiculosFacade,
    private readonly agregar: AgregarVehiculoFacade,
    private readonly formulario: FormularioVehiculoFacade,
    private readonly ui: UiFeedbackService,
    private readonly router: Router,
    private readonly nav: NavController,
  ) {
    this.vista$ = combineLatest({
      lista: this.vehiculos.vm$,
      agregar: this.agregar.vm$,
      formulario: this.formulario.vm$,
    });
  }

  ngOnInit(): void {
    void this.cargar();
  }

  trackByPlaca(_: number, vehiculo: VehiculoListItem): string {
    return vehiculo.placa;
  }

  // ─── Lista ───────────────────────────────────────────────────────────────

  async cargar(): Promise<void> {
    const error = await this.vehiculos.cargar();
    if (error?.codigo === CodigoErrorVehiculo.RegistroPendiente) {
      this.irAlRegistro();
    }
  }

  async refrescar(evento: Event): Promise<void> {
    const error = await this.vehiculos.cargar();
    await (evento as RefresherCustomEvent).target.complete();
    if (error) {
      await this.mostrarError(error);
    }
  }

  async atenderAccion(accion: AccionVehiculo, vehiculo: VehiculoListItem): Promise<void> {
    if (accion === 'usar') {
      await this.usar(vehiculo.placa);
      return;
    }
    this.agregarAbierto = true;
    if (accion === 'corregir') {
      await this.agregar.prepararCorreccion(vehiculo);
      return;
    }
    await this.atenderSalida(await this.agregar.abrir(vehiculo));
  }

  abrirOpciones(vehiculo: VehiculoListItem): void {
    this.opcionesDe = vehiculo;
  }

  async alCerrarOpciones(evento: Event): Promise<void> {
    const vehiculo = this.opcionesDe;
    this.opcionesDe = null;
    const { role } = (evento as CustomEvent<{ role?: string }>).detail;
    if (vehiculo && role === ROL_QUITAR) {
      await this.quitar(vehiculo);
    }
  }

  // ─── Agregar vehículo ────────────────────────────────────────────────────

  abrirAgregar(): void {
    this.agregar.reiniciar();
    this.vehiculos.resaltar(null);
    this.agregarAbierto = true;
  }

  /** La hoja pudo crear, cambiar o enviar una solicitud, así que la lista se vuelve a pedir. */
  alCerrarAgregar(): void {
    this.agregarAbierto = false;
    this.agregar.reiniciar();
    void this.cargar();
  }

  volver(paso: PasoAgregar): void {
    if (paso === 'condiciones') {
      this.agregar.volverAlFormulario();
    } else {
      this.agregar.reiniciar();
    }
  }

  async buscarPlaca(placa: string): Promise<void> {
    await this.atenderSalida(await this.agregar.buscar(placa));
  }

  async validar(): Promise<void> {
    await this.atenderSalida(await this.agregar.validar());
  }

  async confirmarCodigo(codigo: string): Promise<void> {
    await this.atenderSalida(await this.agregar.confirmarCodigo(codigo));
  }

  async reintentarApertura(): Promise<void> {
    await this.atenderSalida(await this.agregar.reintentarApertura());
  }

  async enviarSolicitud(datos: DatosSolicitudVehiculo | null): Promise<void> {
    await this.atenderSalida(await this.agregar.enviarSolicitud(datos));
  }

  async aceptarCondiciones(): Promise<void> {
    await this.atenderSalida(await this.agregar.aceptarCondiciones());
  }

  pedirCondiciones(): void {
    void this.agregar.cargarCondiciones();
  }

  elegirMarca(marca: OpcionCatalogo): void {
    void this.formulario.elegirMarca(marca);
  }

  pedirCatalogos(marcaActual: string | null): void {
    void this.formulario.cargarCatalogos(marcaActual);
  }

  async tomarFoto(clave: FotoVehiculoClave): Promise<void> {
    if ((await this.formulario.tomarFoto(clave)) === 'error') {
      await this.ui.showToast('No pudimos procesar la foto. Inténtalo de nuevo.', 'danger');
    }
  }

  // ─── Apoyo ───────────────────────────────────────────────────────────────

  /** El flujo terminó sin solicitud: cierra la hoja, que recarga la lista, y explica por qué. */
  private async atenderSalida(salida: SalidaAgregar | null): Promise<void> {
    if (!salida) return;
    this.agregarAbierto = false;
    switch (salida.motivo) {
      case 'ya-agregado':
        this.vehiculos.resaltar(salida.placa);
        await this.ui.showToast(`El vehículo ${salida.placa} ya está en tu lista.`, 'primary');
        break;
      case 'limite-intentos':
        await this.ui.showAlert('No puedes validar más códigos por ahora', salida.mensaje);
        break;
      case 'cambio-estado':
        await this.ui.showToast('La solicitud cambió de estado. Actualizamos tu lista.', 'primary');
        break;
      case 'registro-pendiente':
        this.irAlRegistro();
        break;
    }
  }

  /**
   * La sesión sigue abierta, pero las demás pantallas abiertas conservan la placa anterior: volver a
   * Inicio como raíz las descarta, e Inicio se recarga al notar que la placa cambió.
   */
  private async usar(placa: string): Promise<void> {
    const error = await this.vehiculos.usar(placa);
    if (error) {
      await this.mostrarError(error);
      return;
    }
    void this.ui.showToast(`Ahora trabajas con el vehículo ${placa}.`, 'success');
    await this.nav.navigateRoot(RUTA_INICIO);
  }

  private async quitar({ placa, situacion }: VehiculoListItem): Promise<void> {
    const enTramite = situacion === 'sin-terminar' || situacion === 'en-revision';
    const consecuencia = enTramite ? 'También se cancelará su solicitud. ' : '';
    const confirmado = await this.ui.confirm({
      header: `¿Quitar el vehículo ${placa}?`,
      message: `${consecuencia}Para volver a tenerlo tendrás que agregarlo otra vez y esperar la revisión de Aldia.`,
      confirmText: 'Quitar',
      destructive: true,
    });
    if (!confirmado) return;
    const error = await this.vehiculos.quitar(placa);
    if (error) {
      await this.mostrarError(error);
      return;
    }
    await this.ui.showToast(`Quitamos el vehículo ${placa} de tu lista.`, 'success');
  }

  private async mostrarError(error: ErrorVehiculo): Promise<void> {
    if (error.codigo === CodigoErrorVehiculo.RegistroPendiente) {
      this.irAlRegistro();
      return;
    }
    await this.ui.showToast(error.mensaje, 'danger', 4000);
  }

  private irAlRegistro(): void {
    void this.router.navigateByUrl(RUTA_REGISTRO, { replaceUrl: true });
  }
}
