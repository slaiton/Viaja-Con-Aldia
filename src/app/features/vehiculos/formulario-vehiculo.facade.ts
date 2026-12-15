import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, firstValueFrom, forkJoin } from 'rxjs';
import { OpcionCatalogo } from '@core/models/opcion-catalogo.model';
import { CatalogosVehiculo, FotoVehiculoClave } from '@core/models/vehiculo.model';
import { CameraDirection, CameraResultType, PlatformCameraService } from '@core/platform/camera-platform.service';
import { ImageCompressionService } from '@core/services/image-compression.service';
import { VehiculoCatalogosApi } from '@domain/vehiculo-catalogos.api';
import { FotosVehiculo } from './services/envio-solicitud.service';

export type ResultadoFoto = 'ok' | 'cancelada' | 'error';

export interface CargaCatalogos {
  base: boolean;
  lineas: boolean;
}

export interface FormularioVehiculoVm {
  catalogos: CatalogosVehiculo;
  cargando: CargaCatalogos;
  errorCatalogos: boolean;
  /** Fotos tomadas, como data URL comprimida. */
  fotos: FotosVehiculo;
  fotoEnProceso: FotoVehiculoClave | null;
}

const ESTADO_INICIAL: FormularioVehiculoVm = {
  catalogos: { clases: [], marcas: [], colores: [], carrocerias: [], proveedoresGps: [], lineas: [] },
  cargando: { base: false, lineas: false },
  errorCatalogos: false,
  fotos: {},
  fotoEnProceso: null,
};

const COMPRESION_FOTO = { maxDimension: 1024, quality: 0.8, preferredFormat: 'image/webp' } as const;

/** Catálogos y fotos del formulario de vehículo. Se provee en la página. */
@Injectable()
export class FormularioVehiculoFacade implements OnDestroy {
  private readonly estado$ = new BehaviorSubject<FormularioVehiculoVm>(ESTADO_INICIAL);
  /** Última petición de líneas: si el conductor cambia de marca rápido, gana la última. */
  private peticionLineas = 0;

  readonly vm$: Observable<FormularioVehiculoVm> = this.estado$.asObservable();

  constructor(
    private readonly catalogosApi: VehiculoCatalogosApi,
    private readonly camera: PlatformCameraService,
    private readonly compresor: ImageCompressionService,
  ) {}

  ngOnDestroy(): void {
    this.estado$.complete();
  }

  get fotos(): FotosVehiculo {
    return this.estado.fotos;
  }

  /** Deja el formulario sin fotos ni líneas. Los demás catálogos sirven para el siguiente vehículo. */
  reiniciar(): void {
    this.peticionLineas++;
    this.estado$.next({ ...ESTADO_INICIAL, catalogos: { ...this.estado.catalogos, lineas: [] } });
  }

  /**
   * Carga los catálogos base y las líneas de la marca que ya esté puesta, que llega por nombre.
   * Si uno indispensable llega vacío se toma como fallo y se vuelve a pedir al reintentar. Color y empresa
   * de GPS pueden no estar publicados en Aldia: sin ellos el formulario igual se puede enviar.
   */
  async cargarCatalogos(marcaActual: string | null = null): Promise<void> {
    if (this.estado.cargando.base) {
      return;
    }
    if (this.estado.errorCatalogos) {
      this.catalogosApi.limpiarCache();
    }
    const lineasAntes = this.peticionLineas;
    this.actualizar({ cargando: { ...this.estado.cargando, base: true }, errorCatalogos: false });
    try {
      const base = await firstValueFrom(
        forkJoin({
          clases: this.catalogosApi.clases(),
          marcas: this.catalogosApi.marcas(),
          colores: this.catalogosApi.colores(),
          carrocerias: this.catalogosApi.carrocerias(),
          proveedoresGps: this.catalogosApi.proveedoresGps(),
        }),
      );
      this.actualizar({
        catalogos: { ...this.estado.catalogos, ...base },
        cargando: { ...this.estado.cargando, base: false },
        errorCatalogos: [base.clases, base.marcas, base.carrocerias].some((opciones) => opciones.length === 0),
      });
      const nombre = marcaActual?.toUpperCase();
      const marca = base.marcas.find((opcion) => opcion.nombre.toUpperCase() === nombre);
      // Si el conductor ya eligió otra marca mientras cargaban, sus líneas mandan.
      if (marca && lineasAntes === this.peticionLineas) {
        await this.elegirMarca(marca);
      }
    } catch {
      this.actualizar({ cargando: { ...this.estado.cargando, base: false }, errorCatalogos: true });
    }
  }

  async elegirMarca(marca: OpcionCatalogo): Promise<void> {
    const peticion = ++this.peticionLineas;
    this.actualizarLineas([], true);
    let lineas: OpcionCatalogo[] = [];
    try {
      lineas = await firstValueFrom(this.catalogosApi.lineasDeMarca(marca.id));
    } catch {
      lineas = [];
    }
    if (peticion === this.peticionLineas) {
      this.actualizarLineas(lineas, false);
    }
  }

  async tomarFoto(clave: FotoVehiculoClave): Promise<ResultadoFoto> {
    this.actualizar({ fotoEnProceso: clave });
    try {
      const foto = await this.camera.getPhoto({
        quality: 80,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: this.camera.fuentePorDefecto(),
        direction: CameraDirection.Rear,
      });
      if (!foto.dataUrl) {
        return 'cancelada';
      }
      const { dataUrl } = await this.compresor.compressImage(foto.dataUrl, COMPRESION_FOTO);
      this.actualizar({ fotos: { ...this.estado.fotos, [clave]: dataUrl } });
      return 'ok';
    } catch (error: unknown) {
      return esCancelacion(error) ? 'cancelada' : 'error';
    } finally {
      this.actualizar({ fotoEnProceso: null });
    }
  }

  private actualizarLineas(lineas: OpcionCatalogo[], cargando: boolean): void {
    this.actualizar({
      catalogos: { ...this.estado.catalogos, lineas },
      cargando: { ...this.estado.cargando, lineas: cargando },
    });
  }

  private get estado(): FormularioVehiculoVm {
    return this.estado$.getValue();
  }

  private actualizar(cambios: Partial<FormularioVehiculoVm>): void {
    this.estado$.next({ ...this.estado, ...cambios });
  }
}

/** El plugin de cámara rechaza con "User cancelled photos app" cuando el conductor cierra la cámara. */
function esCancelacion(error: unknown): boolean {
  const mensaje = error instanceof Error ? error.message : String(error ?? '');
  return /cancel/i.test(mensaje);
}
