import { Injectable } from '@angular/core';
import { TramiteDetalle } from '@core/models/tramite-registro.model';
import { DatosSolicitudVehiculo } from '@core/models/vehiculo.model';
import { CodigoErrorVehiculo, ErrorVehiculo, toErrorVehiculo } from '@domain/vehiculo-error.mapper';
import { datosDeTramite, fotosDeTramite } from '@domain/vehiculo.mapper';
import { CONDICIONES_INICIALES, SalidaAgregar, salidaComun } from './agregar-vehiculo.vm';
import { FormularioVehiculoFacade } from './formulario-vehiculo.facade';
import { AgregarVehiculoStore } from './services/agregar-vehiculo.store';
import { EnvioSolicitudService } from './services/envio-solicitud.service';

/**
 * Solicitud de un vehículo que no existe en Aldia: es el único caso con formulario y revisión.
 * Los métodos devuelven una salida solo cuando hay que cerrar la hoja.
 */
@Injectable()
export class SolicitudVehiculoFacade {
  private tramite: TramiteDetalle | null = null;
  /** Trámite que se está abriendo desde la lista, para poder reintentar. */
  private tramitePorAbrir: number | null = null;

  constructor(
    private readonly store: AgregarVehiculoStore,
    private readonly formulario: FormularioVehiculoFacade,
    private readonly envio: EnvioSolicitudService,
  ) {}

  reiniciar(): void {
    this.tramite = null;
    this.tramitePorAbrir = null;
    this.envio.reiniciar();
    this.formulario.reiniciar();
  }

  /** Abre una solicitud de la lista. */
  async abrir(tramiteId: number): Promise<SalidaAgregar | null> {
    this.tramitePorAbrir = tramiteId;
    return this.reintentarApertura();
  }

  async reintentarApertura(): Promise<SalidaAgregar | null> {
    if (!this.tramitePorAbrir) {
      return null;
    }
    this.store.actualizar({ ocupado: true, error: null });
    try {
      return this.mostrar(await this.envio.leer(this.tramitePorAbrir));
    } catch (motivo: unknown) {
      const error = toErrorVehiculo(motivo);
      this.store.actualizar({ error: error.mensaje });
      return salidaComun(error);
    } finally {
      this.store.actualizar({ ocupado: false });
    }
  }

  /** Lo que el conductor había escrito en una solicitud rechazada; vacío si no se pudo leer. */
  async datosAnteriores(tramiteId: number): Promise<Partial<DatosSolicitudVehiculo>> {
    try {
      return datosDeTramite(await this.envio.leer(tramiteId));
    } catch {
      // El conductor igual puede corregir: los escribe de nuevo.
      return {};
    }
  }

  /** Muestra el formulario, o la revisión si ya se había enviado. */
  mostrar(tramite: TramiteDetalle): SalidaAgregar | null {
    this.tramite = tramite;
    if (tramite.estado === 'ENVIADO') {
      this.store.actualizar({ paso: 'revision', error: null, enviadoAt: tramite.enviadoAt });
      return null;
    }
    if (tramite.estado !== 'BORRADOR') {
      return { motivo: 'cambio-estado' };
    }
    const datosIniciales = { ...this.store.estado.datosIniciales, ...datosDeTramite(tramite) };
    this.store.actualizar({ paso: 'formulario', error: null, datosIniciales, fotosCargadas: fotosDeTramite(tramite) });
    void this.formulario.cargarCatalogos(datosIniciales.marca ?? null);
    return null;
  }

  /** Guarda los datos, sube las fotos y envía la solicitud a revisión. */
  async enviar(datos: DatosSolicitudVehiculo): Promise<SalidaAgregar | null> {
    const tramite = this.tramite;
    if (!tramite || this.store.estado.enviando) {
      return null;
    }
    // Si hay que volver desde las condiciones, el formulario aparece con lo que el conductor escribió.
    this.store.actualizar({ enviando: true, error: null, datosIniciales: datos });
    try {
      await this.envio.guardar(tramite.id, datos, this.formulario.fotos);
      return this.mostrar(await this.envio.enviar(tramite.id));
    } catch (motivo: unknown) {
      return await this.atenderErrorEnvio(toErrorVehiculo(motivo), tramite.id);
    } finally {
      this.store.actualizar({ enviando: false });
    }
  }

  // ─── Condiciones generales ───────────────────────────────────────────────
  // Agregar o usar un vehículo no las pide. Solo aparecen si Aldia rechaza el envío porque faltan.

  volverAlFormulario(): void {
    this.store.actualizar({ paso: 'formulario', error: null });
  }

  async cargarCondiciones(): Promise<void> {
    this.store.actualizarCondiciones({ cargando: true, error: null });
    try {
      this.store.actualizarCondiciones({ documento: await this.envio.condiciones(), cargando: false });
    } catch (motivo: unknown) {
      this.store.actualizarCondiciones({ cargando: false, error: toErrorVehiculo(motivo).mensaje });
    }
  }

  /** Acepta las condiciones y vuelve a enviar; los datos y las fotos ya estaban guardados. */
  async aceptarCondiciones(): Promise<SalidaAgregar | null> {
    const tramite = this.tramite;
    if (!tramite) {
      return null;
    }
    this.store.actualizarCondiciones({ aceptando: true, error: null });
    try {
      await this.envio.aceptarCondiciones();
      return this.mostrar(await this.envio.enviar(tramite.id));
    } catch (motivo: unknown) {
      const error = toErrorVehiculo(motivo);
      this.store.actualizarCondiciones({ error: error.mensaje });
      return await this.revisarSiQuedoEnviada(error, tramite.id);
    } finally {
      this.store.actualizarCondiciones({ aceptando: false });
    }
  }

  private async atenderErrorEnvio(error: ErrorVehiculo, tramiteId: number): Promise<SalidaAgregar | null> {
    if (error.codigo === CodigoErrorVehiculo.CondicionesNoAceptadas) {
      this.store.actualizar({ paso: 'condiciones', condiciones: CONDICIONES_INICIALES });
      void this.cargarCondiciones();
      return null;
    }
    this.store.actualizar({ error: error.mensaje });
    return this.revisarSiQuedoEnviada(error, tramiteId);
  }

  /** Sin respuesta, o si el trámite ya no se puede editar, el envío pudo haber llegado: se confirma leyéndolo. */
  private async revisarSiQuedoEnviada(error: ErrorVehiculo, tramiteId: number): Promise<SalidaAgregar | null> {
    if (error.codigo !== CodigoErrorVehiculo.SinRespuesta && error.codigo !== CodigoErrorVehiculo.TramiteNoEditable) {
      return salidaComun(error);
    }
    try {
      const actual = await this.envio.leer(tramiteId);
      return actual.estado === 'BORRADOR' ? null : this.mostrar(actual);
    } catch {
      return null;
    }
  }
}
