import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, firstValueFrom } from 'rxjs';
import { TramiteDetalle } from '@core/models/tramite-registro.model';
import { DatosSolicitudVehiculo, ResultadoValidacion, VehiculoListItem } from '@core/models/vehiculo.model';
import { MisVehiculosApi } from '@domain/mis-vehiculos.api';
import { CodigoErrorVehiculo, ErrorVehiculo, toErrorVehiculo } from '@domain/vehiculo-error.mapper';
import { datosDeFicha, datosDeTramite, fotosDeTramite } from '@domain/vehiculo.mapper';
import { normalizarPlaca } from '@shared/validators/placa';
import {
  AGREGAR_INICIAL,
  AgregarVehiculoVm,
  CODIGO_INICIAL,
  CODIGO_INSERVIBLE,
  CONDICIONES_INICIALES,
  CodigoVm,
  CondicionesVm,
  MensajeCodigo,
  SIN_REINTENTO,
  SalidaAgregar,
  salidaComun,
} from './agregar-vehiculo.vm';
import { FormularioVehiculoFacade } from './formulario-vehiculo.facade';
import { EnvioSolicitudService } from './services/envio-solicitud.service';
import { UltimoCodigoStore } from './services/ultimo-codigo.store';

const Codigo = CodigoErrorVehiculo;
const REENVIO_POR_DEFECTO_S = 60;

const enSegundos = (segundos: number): number => Date.now() + segundos * 1000;

/**
 * Flujo "Agregar vehículo". La app no decide si hace falta el código del propietario: lo dice el
 * backend en validar. Los métodos devuelven una salida solo cuando hay que cerrar la hoja.
 */
@Injectable()
export class AgregarVehiculoFacade implements OnDestroy {
  private readonly estado$ = new BehaviorSubject<AgregarVehiculoVm>(AGREGAR_INICIAL);
  private tramite: TramiteDetalle | null = null;
  /** Trámite que se está abriendo desde la lista, para poder reintentar. */
  private tramitePorAbrir: number | null = null;

  readonly vm$: Observable<AgregarVehiculoVm> = this.estado$.asObservable();

  constructor(
    private readonly api: MisVehiculosApi,
    private readonly formulario: FormularioVehiculoFacade,
    private readonly envio: EnvioSolicitudService,
    private readonly ultimoCodigo: UltimoCodigoStore,
  ) {}

  ngOnDestroy(): void {
    this.estado$.complete();
  }

  // ─── Entradas ────────────────────────────────────────────────────────────

  reiniciar(): void {
    this.tramite = null;
    this.tramitePorAbrir = null;
    this.envio.reiniciar();
    this.formulario.reiniciar();
    this.estado$.next(AGREGAR_INICIAL);
  }

  /** Consulta la ficha. Que la placa no exista no es un fallo: se puede agregar igual. */
  async buscar(placaEscrita: string): Promise<SalidaAgregar | null> {
    const placa = normalizarPlaca(placaEscrita);
    // Se parte de cero: al volver de otra placa no debe quedar nada de la anterior.
    this.estado$.next({ ...AGREGAR_INICIAL, placa, ocupado: true });
    try {
      const ficha = await firstValueFrom(this.api.consultarFicha(placa));
      this.actualizar({ paso: 'confirmar', ocupado: false, ficha, oficial: true, datosIniciales: datosDeFicha(ficha) });
      return null;
    } catch (motivo: unknown) {
      const error = toErrorVehiculo(motivo);
      if (error.codigo === Codigo.VehiculoNoEncontrado) {
        this.actualizar({ paso: 'confirmar', ocupado: false });
        return null;
      }
      this.actualizar({ ocupado: false, error: error.mensaje });
      return salidaComun(error);
    }
  }

  /** Continuar o Ver: abre el trámite que ya tiene el vehículo. */
  async abrir(vehiculo: VehiculoListItem): Promise<SalidaAgregar | null> {
    this.reiniciar();
    this.actualizar({ paso: 'cargando', placa: vehiculo.placa, oficial: vehiculo.oficial });
    this.tramitePorAbrir = vehiculo.tramiteId;
    return vehiculo.tramiteId ? this.reintentarApertura() : this.validar();
  }

  async reintentarApertura(): Promise<SalidaAgregar | null> {
    if (!this.tramitePorAbrir) {
      return null;
    }
    this.actualizar({ ocupado: true, error: null });
    try {
      return this.abrirTramite(await this.envio.leer(this.tramitePorAbrir));
    } catch (motivo: unknown) {
      const error = toErrorVehiculo(motivo);
      this.actualizar({ error: error.mensaje });
      return salidaComun(error);
    } finally {
      this.actualizar({ ocupado: false });
    }
  }

  /** Corregir: muestra el motivo y recupera lo que se había escrito. Todavía no abre otra solicitud. */
  async prepararCorreccion(vehiculo: VehiculoListItem): Promise<void> {
    this.reiniciar();
    this.actualizar({
      paso: 'confirmar',
      placa: vehiculo.placa,
      oficial: vehiculo.oficial,
      corrigiendo: true,
      motivoRechazo: vehiculo.motivoRechazo,
      ocupado: !!vehiculo.tramiteId,
    });
    if (!vehiculo.tramiteId) {
      return;
    }
    try {
      const anterior = await this.envio.leer(vehiculo.tramiteId);
      this.actualizar({ ocupado: false, datosIniciales: datosDeTramite(anterior) });
    } catch {
      // Sin los datos anteriores el conductor igual puede corregir: los escribe de nuevo.
      this.actualizar({ ocupado: false });
    }
  }

  // ─── Validación y código del propietario ─────────────────────────────────

  /** Abre la solicitud de la placa o envía el código al propietario. También sirve para reenviarlo. */
  async validar(): Promise<SalidaAgregar | null> {
    const { placa, paso } = this.estado;
    this.actualizar({ ocupado: true, error: null, esperarHasta: null });
    if (paso === 'codigo') {
      this.actualizarCodigo({ enviando: true, error: null, aviso: null });
    }
    try {
      return this.aplicarValidacion(await firstValueFrom(this.api.validar(placa)));
    } catch (motivo: unknown) {
      return this.atenderErrorValidar(toErrorVehiculo(motivo));
    } finally {
      this.actualizar({ ocupado: false });
      this.actualizarCodigo({ enviando: false });
    }
  }

  async confirmarCodigo(codigo: string): Promise<SalidaAgregar | null> {
    this.actualizarCodigo({ confirmando: true, error: null, aviso: null });
    try {
      return this.aplicarValidacion(await firstValueFrom(this.api.validarCodigo(this.estado.placa, codigo)));
    } catch (motivo: unknown) {
      return await this.atenderErrorCodigo(toErrorVehiculo(motivo));
    } finally {
      this.actualizarCodigo({ confirmando: false });
    }
  }

  private aplicarValidacion(resultado: ResultadoValidacion): SalidaAgregar | null {
    if (resultado.requiereCodigo) {
      const { enviadoA, expiraEnSegundos, reenviarEnSegundos } = resultado;
      this.ultimoCodigo.recordar(this.estado.placa, enviadoA || null, expiraEnSegundos);
      this.mostrarCodigo(enviadoA || null, reenviarEnSegundos);
      return null;
    }
    this.ultimoCodigo.olvidar();
    return this.abrirTramite(resultado.tramite);
  }

  private atenderErrorValidar(error: ErrorVehiculo): SalidaAgregar | null {
    const salida = this.salidaDe(error);
    if (salida) {
      return salida;
    }
    if (error.codigo === Codigo.EsperaReenvio) {
      this.atenderEspera(error);
      return null;
    }
    if (error.codigo === Codigo.SinRespuesta) {
      this.ultimoCodigo.recordarPosible(this.estado.placa);
    }
    if (this.estado.paso === 'codigo') {
      this.actualizarCodigo({
        error: error.mensaje,
        reenvioBloqueado: this.estado.codigo.reenvioBloqueado || SIN_REINTENTO.has(error.codigo),
        // Si WhatsApp falló, se puede reintentar sin esperar.
        reenviarDesde: error.codigo === Codigo.EnvioFallido ? 0 : this.estado.codigo.reenviarDesde,
      });
      return null;
    }
    this.actualizar({
      paso: error.codigo === Codigo.PlacaInvalida ? 'buscar' : 'confirmar',
      error: error.mensaje,
      puedeContinuar: !SIN_REINTENTO.has(error.codigo),
    });
    return null;
  }

  /** La espera es por conductor: puede venir de un código pedido para otro vehículo. */
  private atenderEspera(error: ErrorVehiculo): void {
    const segundos = error.reenviarEnSegundos ?? REENVIO_POR_DEFECTO_S;
    const envio = this.ultimoCodigo.paraPlaca(this.estado.placa);
    if (this.estado.paso === 'codigo') {
      this.actualizarCodigo({ reenviarDesde: enSegundos(segundos) });
    } else if (envio) {
      this.mostrarCodigo(envio.enviadoA, segundos);
    } else {
      this.actualizar({ paso: 'confirmar', error: error.mensaje, esperarHasta: enSegundos(segundos) });
    }
  }

  private async atenderErrorCodigo(error: ErrorVehiculo): Promise<SalidaAgregar | null> {
    if (error.codigo === Codigo.SinRespuesta) {
      return this.recuperarConfirmacion();
    }
    const salida = this.salidaDe(error);
    if (!salida) {
      this.actualizarCodigo({
        error: error.mensaje,
        vigente: !CODIGO_INSERVIBLE.has(error.codigo),
        intentosRestantes: error.intentosRestantes,
      });
    }
    return salida;
  }

  /**
   * Se perdió la respuesta al confirmar. Validar la misma placa aclara qué pasó: si el código quedó
   * aceptado devuelve el trámite; si no, envía otro o responde que hay que esperar.
   */
  private async recuperarConfirmacion(): Promise<SalidaAgregar | null> {
    try {
      const resultado = await firstValueFrom(this.api.validar(this.estado.placa));
      const salida = this.aplicarValidacion(resultado);
      if (resultado.requiereCodigo) {
        this.actualizarCodigo({ aviso: MensajeCodigo.Nuevo });
      }
      return salida;
    } catch (motivo: unknown) {
      const error = toErrorVehiculo(motivo);
      const salida = this.atenderErrorValidar(error);
      if (error.codigo === Codigo.EsperaReenvio) {
        this.actualizarCodigo({ aviso: MensajeCodigo.SinConfirmar });
      }
      return salida;
    }
  }

  private mostrarCodigo(enviadoA: string | null, reenviarEnSegundos: number): void {
    this.actualizar({
      paso: 'codigo',
      error: null,
      codigo: { ...CODIGO_INICIAL, enviadoA, reenviarDesde: enSegundos(reenviarEnSegundos) },
    });
  }

  // ─── Trámite ─────────────────────────────────────────────────────────────

  /** Guarda los datos, sube las fotos y envía. `datos` es null si Aldia ya los tiene y no cambian. */
  async enviarSolicitud(datos: DatosSolicitudVehiculo | null): Promise<SalidaAgregar | null> {
    const tramite = this.tramite;
    if (!tramite || this.estado.enviando) {
      return null;
    }
    // Si hay que volver desde las condiciones, el formulario aparece con lo que el conductor escribió.
    this.actualizar({ enviando: true, error: null, datosIniciales: { ...this.estado.datosIniciales, ...datos } });
    try {
      await this.envio.guardar(tramite.id, datos, this.formulario.fotos);
      return this.abrirTramite(await this.envio.enviar(tramite.id));
    } catch (motivo: unknown) {
      return await this.atenderErrorEnvio(toErrorVehiculo(motivo), tramite.id);
    } finally {
      this.actualizar({ enviando: false });
    }
  }

  volverAlFormulario(): void {
    this.actualizar({ paso: 'formulario', error: null });
  }

  async cargarCondiciones(): Promise<void> {
    this.actualizarCondiciones({ cargando: true, error: null });
    try {
      this.actualizarCondiciones({ documento: await this.envio.condiciones(), cargando: false });
    } catch (motivo: unknown) {
      this.actualizarCondiciones({ cargando: false, error: toErrorVehiculo(motivo).mensaje });
    }
  }

  /** Acepta las condiciones y vuelve a enviar; los datos y las fotos ya estaban guardados. */
  async aceptarCondiciones(): Promise<SalidaAgregar | null> {
    const tramite = this.tramite;
    if (!tramite) {
      return null;
    }
    this.actualizarCondiciones({ aceptando: true, error: null });
    try {
      await this.envio.aceptarCondiciones();
      return this.abrirTramite(await this.envio.enviar(tramite.id));
    } catch (motivo: unknown) {
      const error = toErrorVehiculo(motivo);
      this.actualizarCondiciones({ error: error.mensaje });
      return await this.revisarSiQuedoEnviado(error, tramite.id);
    } finally {
      this.actualizarCondiciones({ aceptando: false });
    }
  }

  private async atenderErrorEnvio(error: ErrorVehiculo, tramiteId: number): Promise<SalidaAgregar | null> {
    if (error.codigo === Codigo.CondicionesNoAceptadas) {
      this.actualizar({ paso: 'condiciones', condiciones: CONDICIONES_INICIALES });
      void this.cargarCondiciones();
      return null;
    }
    this.actualizar({ error: error.mensaje });
    return this.revisarSiQuedoEnviado(error, tramiteId);
  }

  /** Sin respuesta, o si el trámite ya no se puede editar, el envío pudo haber llegado: se confirma leyéndolo. */
  private async revisarSiQuedoEnviado(error: ErrorVehiculo, tramiteId: number): Promise<SalidaAgregar | null> {
    if (error.codigo !== Codigo.SinRespuesta && error.codigo !== Codigo.TramiteNoEditable) {
      return salidaComun(error);
    }
    try {
      const actual = await this.envio.leer(tramiteId);
      return actual.estado === 'BORRADOR' ? null : this.abrirTramite(actual);
    } catch {
      return null;
    }
  }

  private abrirTramite(tramite: TramiteDetalle): SalidaAgregar | null {
    this.tramite = tramite;
    if (tramite.estado === 'ENVIADO') {
      this.actualizar({ paso: 'revision', error: null, enviadoAt: tramite.enviadoAt });
      return null;
    }
    if (tramite.estado !== 'BORRADOR') {
      return { motivo: 'cambio-estado' };
    }
    const datosIniciales = { ...this.estado.datosIniciales, ...datosDeTramite(tramite) };
    this.actualizar({ paso: 'formulario', error: null, datosIniciales, fotosCargadas: fotosDeTramite(tramite) });
    if (!this.estado.oficial || this.estado.corrigiendo) {
      void this.formulario.cargarCatalogos(datosIniciales.marca ?? null);
    }
    return null;
  }

  // ─── Apoyo ───────────────────────────────────────────────────────────────

  private salidaDe(error: ErrorVehiculo): SalidaAgregar | null {
    if (error.codigo === Codigo.VehiculoYaAgregado) {
      return { motivo: 'ya-agregado', placa: this.estado.placa };
    }
    if (error.codigo === Codigo.LimiteIntentos) {
      return { motivo: 'limite-intentos', mensaje: error.mensaje };
    }
    return salidaComun(error);
  }

  private get estado(): AgregarVehiculoVm {
    return this.estado$.getValue();
  }

  private actualizar(cambios: Partial<AgregarVehiculoVm>): void {
    this.estado$.next({ ...this.estado, ...cambios });
  }

  private actualizarCodigo(cambios: Partial<CodigoVm>): void {
    this.actualizar({ codigo: { ...this.estado.codigo, ...cambios } });
  }

  private actualizarCondiciones(cambios: Partial<CondicionesVm>): void {
    this.actualizar({ condiciones: { ...this.estado.condiciones, ...cambios } });
  }
}
