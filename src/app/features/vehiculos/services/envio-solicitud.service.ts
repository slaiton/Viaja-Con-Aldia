import { Injectable } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { timeout } from 'rxjs/operators';
import { TramiteDetalle } from '@core/models/tramite-registro.model';
import { DatosSolicitudVehiculo, FotoVehiculoClave } from '@core/models/vehiculo.model';
import { DevicePlatformService } from '@core/platform/device-platform.service';
import { DocumentoConsentimiento } from '@domain/consentimiento.model';
import { ConsentimientosApi } from '@domain/consentimientos.api';
import { TramiteRegistroApi } from '@domain/tramite-registro.api';
import { ARCHIVO_FOTO, toItemTrailer, toItemVehiculo } from '@domain/vehiculo.mapper';

const ESPERA_CONSULTA_MS = 10_000;
/** Holgada por las fotos con señal débil. Repetir estos pasos no duplica nada: el backend fusiona o reemplaza. */
const ESPERA_ENVIO_MS = 60_000;

function respuesta<T>(peticion$: Observable<T>, esperaMs = ESPERA_ENVIO_MS): Promise<T> {
  return firstValueFrom(peticion$.pipe(timeout(esperaMs)));
}

export type FotosVehiculo = Partial<Record<FotoVehiculoClave, string>>;

/** Pasos de la solicitud de un vehículo sobre los endpoints de trámites. Se provee en la página. */
@Injectable()
export class EnvioSolicitudService {
  /** Última foto subida de cada tipo: al reintentar no se vuelven a subir las que ya llegaron. */
  private subidas: FotosVehiculo = {};

  constructor(
    private readonly tramites: TramiteRegistroApi,
    private readonly consentimientos: ConsentimientosApi,
    private readonly device: DevicePlatformService,
  ) {}

  /** Olvida las fotos subidas. Se llama al empezar con otro trámite. */
  reiniciar(): void {
    this.subidas = {};
  }

  leer(tramiteId: number): Promise<TramiteDetalle> {
    return respuesta(this.tramites.obtenerDetalleTramite(tramiteId), ESPERA_CONSULTA_MS);
  }

  /**
   * Guarda los datos y sube las fotos. El ítem `vehiculo` se guarda siempre, aunque vaya vacío: si el
   * trámite no lo tiene, Aldia lo aprueba pero el vehículo se queda pendiente en la lista, y el
   * servidor no avisa. Además, las fotos necesitan que el ítem exista.
   */
  async guardar(tramiteId: number, datos: DatosSolicitudVehiculo | null, fotos: FotosVehiculo): Promise<void> {
    const { items } = await respuesta(
      this.tramites.guardarItemTramite(tramiteId, 'vehiculo', toItemVehiculo(datos)),
    );
    if (datos?.placaRemolque) {
      await respuesta(this.tramites.guardarItemTramite(tramiteId, 'trailer', toItemTrailer(datos.placaRemolque)));
    } else if (datos && items.some((item) => item.entidad === 'TRAILER')) {
      // Lo había puesto antes y ahora dice que no lleva remolque.
      await respuesta(this.tramites.eliminarItemTramite(tramiteId, 'trailer'));
      this.subidas = { frontal: this.subidas.frontal };
    }
    await this.subirFoto(tramiteId, 'frontal', fotos.frontal);
    if (datos?.placaRemolque) {
      await this.subirFoto(tramiteId, 'remolque', fotos.remolque);
    }
  }

  enviar(tramiteId: number): Promise<TramiteDetalle> {
    return respuesta(this.tramites.enviarTramite(tramiteId));
  }

  condiciones(): Promise<DocumentoConsentimiento> {
    return respuesta(this.consentimientos.obtenerCondicionesGenerales(), ESPERA_CONSULTA_MS);
  }

  async aceptarCondiciones(): Promise<void> {
    const { plataforma } = await this.device.getDeviceMetadata();
    await respuesta(
      this.consentimientos.aceptarCondicionesGenerales({ plataforma: plataforma.trim().toUpperCase() }),
    );
  }

  private async subirFoto(tramiteId: number, clave: FotoVehiculoClave, data64: string | undefined): Promise<void> {
    if (!data64 || this.subidas[clave] === data64) {
      return;
    }
    const { entidad, tipo } = ARCHIVO_FOTO[clave];
    await respuesta(this.tramites.subirArchivoTramite(tramiteId, { entidad, tipo, data64 }));
    this.subidas = { ...this.subidas, [clave]: data64 };
  }
}
