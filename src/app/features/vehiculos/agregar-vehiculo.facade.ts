import { Injectable } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { ResultadoValidacion, VehiculoListItem } from '@core/models/vehiculo.model';
import { MisVehiculosApi } from '@domain/mis-vehiculos.api';
import { CodigoErrorVehiculo, ErrorVehiculo, toErrorVehiculo } from '@domain/vehiculo-error.mapper';
import { normalizarPlaca } from '@shared/validators/placa';
import {
  AgregarVehiculoVm,
  CODIGO_INICIAL,
  CODIGO_INSERVIBLE,
  MensajeCodigo,
  SIN_REINTENTO,
  SalidaAgregar,
  salidaComun,
} from './agregar-vehiculo.vm';
import { AgregarVehiculoStore } from './services/agregar-vehiculo.store';
import { UltimoCodigoStore } from './services/ultimo-codigo.store';
import { SolicitudVehiculoFacade } from './solicitud-vehiculo.facade';
import { VehiculosFacade } from './vehiculos.facade';

const Codigo = CodigoErrorVehiculo;
const REENVIO_POR_DEFECTO_S = 60;

const enSegundos = (segundos: number): number => Date.now() + segundos * 1000;

/**
 * Agregar un vehículo o autorizar el uso de uno que tiene otro conductor. La app no decide si hace falta
 * el código del propietario: lo dice el backend. Los métodos devuelven una salida solo cuando hay que
 * cerrar la hoja.
 */
@Injectable()
export class AgregarVehiculoFacade {
  readonly vm$: Observable<AgregarVehiculoVm>;

  constructor(
    private readonly api: MisVehiculosApi,
    private readonly store: AgregarVehiculoStore,
    private readonly solicitud: SolicitudVehiculoFacade,
    private readonly vehiculos: VehiculosFacade,
    private readonly ultimoCodigo: UltimoCodigoStore,
  ) {
    this.vm$ = this.store.vm$;
  }

  // ─── Entradas ────────────────────────────────────────────────────────────

  reiniciar(cambios: Partial<AgregarVehiculoVm> = {}): void {
    this.solicitud.reiniciar();
    this.store.iniciar(cambios);
  }

  /** Consulta la ficha. Que la placa no exista no es un fallo: se puede agregar igual. */
  async buscar(placaEscrita: string): Promise<SalidaAgregar | null> {
    const placa = normalizarPlaca(placaEscrita);
    this.store.iniciar({ placa, ocupado: true });
    try {
      const ficha = await firstValueFrom(this.api.consultarFicha(placa));
      this.store.actualizar({ paso: 'confirmar', ocupado: false, ficha, oficial: true });
      return null;
    } catch (motivo: unknown) {
      const error = toErrorVehiculo(motivo);
      if (error.codigo === Codigo.VehiculoNoEncontrado) {
        this.store.actualizar({ paso: 'confirmar', ocupado: false });
        return null;
      }
      this.store.actualizar({ ocupado: false, error: error.mensaje });
      return salidaComun(error);
    }
  }

  /** Continuar o Ver. Si el vehículo ya existe en Aldia, su borrador sobra: se agrega como cualquier otro. */
  async abrir({ placa, oficial, situacion, tramiteId }: VehiculoListItem): Promise<SalidaAgregar | null> {
    this.reiniciar();
    if (!tramiteId || (oficial && situacion === 'sin-terminar')) {
      return this.buscar(placa);
    }
    this.store.iniciar({ paso: 'cargando', placa, oficial });
    return this.solicitud.abrir(tramiteId);
  }

  /** Corregir: muestra el motivo y recupera lo que se había escrito. Todavía no valida la placa. */
  async prepararCorreccion({ placa, oficial, motivoRechazo, tramiteId }: VehiculoListItem): Promise<void> {
    // Un vehículo que ya existe en Aldia se agrega sin solicitud: no hay nada que volver a escribir.
    const leerDe = oficial ? null : tramiteId;
    this.reiniciar({ paso: 'confirmar', placa, oficial, motivoRechazo, corrigiendo: true, ocupado: !!leerDe });
    if (leerDe) {
      const datosIniciales = await this.solicitud.datosAnteriores(leerDe);
      this.store.actualizar({ ocupado: false, datosIniciales });
    }
  }

  /** Usar un vehículo que tiene otro conductor: pide el código al propietario y luego completa el cambio. */
  async autorizarUso(placa: string): Promise<SalidaAgregar | null> {
    this.reiniciar({ paso: 'confirmar', intencion: 'usar', placa, oficial: true });
    return this.validar();
  }

  // ─── Validación y código del propietario ─────────────────────────────────

  /** Agrega la placa, envía el código al propietario o abre la solicitud. También sirve para reenviar el código. */
  async validar(): Promise<SalidaAgregar | null> {
    const { placa, paso } = this.store.estado;
    this.store.actualizar({ ocupado: true, error: null, esperarHasta: null });
    if (paso === 'codigo') {
      this.store.actualizarCodigo({ enviando: true, error: null, aviso: null });
    }
    try {
      return await this.aplicarValidacion(await firstValueFrom(this.api.validar(placa)));
    } catch (motivo: unknown) {
      return this.atenderErrorValidar(toErrorVehiculo(motivo));
    } finally {
      this.store.actualizar({ ocupado: false });
      this.store.actualizarCodigo({ enviando: false });
    }
  }

  async confirmarCodigo(codigo: string): Promise<SalidaAgregar | null> {
    const { placa } = this.store.estado;
    this.store.actualizarCodigo({ confirmando: true, error: null, aviso: null });
    try {
      return await this.aplicarValidacion(await firstValueFrom(this.api.validarCodigo(placa, codigo)));
    } catch (motivo: unknown) {
      return await this.atenderErrorCodigo(toErrorVehiculo(motivo));
    } finally {
      this.store.actualizarCodigo({ confirmando: false });
    }
  }

  /** Empieza a usar el vehículo recién agregado o autorizado. */
  async usar(): Promise<SalidaAgregar | null> {
    const { placa } = this.store.estado;
    this.store.actualizar({ ocupado: true, error: null });
    const error = await this.vehiculos.usar(placa);
    this.store.actualizar({ ocupado: false });
    if (!error) {
      return { motivo: 'en-uso', placa };
    }
    if (error.codigo === Codigo.CodigoPropietarioRequerido) {
      // Otro conductor lo tomó, o la autorización venció a medianoche. No se envía otro código sin que lo pida.
      this.store.actualizar({ paso: 'confirmar', intencion: 'usar' });
      return null;
    }
    this.store.actualizar({ error: error.mensaje });
    return salidaComun(error);
  }

  private async aplicarValidacion(resultado: ResultadoValidacion): Promise<SalidaAgregar | null> {
    if (resultado.tipo === 'codigo') {
      const { enviadoA, expiraEnSegundos, reenviarEnSegundos } = resultado;
      this.ultimoCodigo.recordar(this.store.estado.placa, enviadoA || null, expiraEnSegundos);
      this.mostrarCodigo(enviadoA || null, reenviarEnSegundos);
      return null;
    }
    this.ultimoCodigo.olvidar();
    if (resultado.tipo === 'tramite') {
      return this.solicitud.mostrar(resultado.tramite);
    }
    this.store.actualizar({ paso: 'agregado', error: null });
    // Si venía de "Usar este vehículo" ya lo decidió: no se le vuelve a preguntar.
    return this.store.estado.intencion === 'usar' ? this.usar() : null;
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
    const { placa, paso, codigo } = this.store.estado;
    if (error.codigo === Codigo.SinRespuesta) {
      this.ultimoCodigo.recordarPosible(placa);
    }
    if (paso === 'codigo') {
      this.store.actualizarCodigo({
        error: error.mensaje,
        reenvioBloqueado: codigo.reenvioBloqueado || SIN_REINTENTO.has(error.codigo),
        // Si WhatsApp falló, se puede reintentar sin esperar.
        reenviarDesde: error.codigo === Codigo.EnvioFallido ? 0 : codigo.reenviarDesde,
      });
      return null;
    }
    this.store.actualizar({
      paso: error.codigo === Codigo.PlacaInvalida ? 'buscar' : 'confirmar',
      error: error.mensaje,
      puedeContinuar: !SIN_REINTENTO.has(error.codigo),
    });
    return null;
  }

  /** La espera es por conductor: puede venir de un código pedido para otro vehículo. */
  private atenderEspera(error: ErrorVehiculo): void {
    const segundos = error.reenviarEnSegundos ?? REENVIO_POR_DEFECTO_S;
    const { placa, paso } = this.store.estado;
    const envio = this.ultimoCodigo.paraPlaca(placa);
    if (paso === 'codigo') {
      this.store.actualizarCodigo({ reenviarDesde: enSegundos(segundos) });
    } else if (envio) {
      this.mostrarCodigo(envio.enviadoA, segundos);
    } else {
      this.store.actualizar({ paso: 'confirmar', error: error.mensaje, esperarHasta: enSegundos(segundos) });
    }
  }

  private async atenderErrorCodigo(error: ErrorVehiculo): Promise<SalidaAgregar | null> {
    if (error.codigo === Codigo.SinRespuesta) {
      return this.recuperarConfirmacion();
    }
    const salida = this.salidaDe(error);
    if (!salida) {
      this.store.actualizarCodigo({
        error: error.mensaje,
        vigente: !CODIGO_INSERVIBLE.has(error.codigo),
        intentosRestantes: error.intentosRestantes,
      });
    }
    return salida;
  }

  /**
   * Se perdió la respuesta al confirmar. Validar la misma placa aclara qué pasó: si el código quedó
   * aceptado la da por agregada; si no, envía otro o responde que hay que esperar.
   */
  private async recuperarConfirmacion(): Promise<SalidaAgregar | null> {
    try {
      const resultado = await firstValueFrom(this.api.validar(this.store.estado.placa));
      const salida = await this.aplicarValidacion(resultado);
      if (resultado.tipo === 'codigo') {
        this.store.actualizarCodigo({ aviso: MensajeCodigo.Nuevo });
      }
      return salida;
    } catch (motivo: unknown) {
      const error = toErrorVehiculo(motivo);
      const salida = this.atenderErrorValidar(error);
      if (error.codigo === Codigo.EsperaReenvio) {
        this.store.actualizarCodigo({ aviso: MensajeCodigo.SinConfirmar });
      }
      return salida;
    }
  }

  private mostrarCodigo(enviadoA: string | null, reenviarEnSegundos: number): void {
    this.store.actualizar({
      paso: 'codigo',
      error: null,
      codigo: { ...CODIGO_INICIAL, enviadoA, reenviarDesde: enSegundos(reenviarEnSegundos) },
    });
  }

  private salidaDe(error: ErrorVehiculo): SalidaAgregar | null {
    const { placa } = this.store.estado;
    switch (error.codigo) {
      case Codigo.YaEsActual:
        return { motivo: 'ya-en-uso', placa };
      case Codigo.VehiculoYaAgregado:
        return { motivo: 'ya-agregado', placa };
      case Codigo.LimiteIntentos:
        return { motivo: 'limite-intentos', mensaje: error.mensaje };
      default:
        return salidaComun(error);
    }
  }
}
