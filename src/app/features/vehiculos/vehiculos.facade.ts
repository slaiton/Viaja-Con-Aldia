import { Injectable, OnDestroy } from '@angular/core';
import { BehaviorSubject, Observable, Subject, combineLatest, firstValueFrom } from 'rxjs';
import { distinctUntilChanged, filter, map, takeUntil } from 'rxjs/operators';
import { SituacionVehiculo, VehiculoListItem } from '@core/models/vehiculo.model';
import { PlatformNetworkService } from '@core/platform/network-platform.service';
import { SessionStore } from '@core/session/session.store';
import { ConductorApi } from '@domain/conductor.api';
import { MisVehiculosApi } from '@domain/mis-vehiculos.api';
import { CodigoErrorVehiculo, ErrorVehiculo, toErrorVehiculo } from '@domain/vehiculo-error.mapper';

export type EstadoCarga = 'cargando' | 'listo' | 'error';

interface EstadoVehiculos {
  estado: EstadoCarga;
  vehiculos: VehiculoListItem[];
  /** La lista viene de la copia guardada porque no hubo conexión. */
  desactualizada: boolean;
  /** Placa con una operación en curso (usar o quitar); bloquea las demás acciones. */
  placaOcupada: string | null;
  /** Vehículo que se resalta porque el conductor intentó agregarlo y ya lo tenía. */
  placaResaltada: string | null;
}

export interface VehiculosVm extends EstadoVehiculos {
  sinConexion: boolean;
  /** Sin conexión la lista se puede ver, pero no se puede hacer nada con ella. */
  soloLectura: boolean;
}

const ESTADO_INICIAL: EstadoVehiculos = {
  estado: 'cargando',
  vehiculos: [],
  desactualizada: false,
  placaOcupada: null,
  placaResaltada: null,
};

/**
 * Lista de vehículos del conductor: cargar, usar y quitar. Se provee en la página.
 * Los métodos devuelven el error que hay que mostrar, o null si todo salió bien.
 */
@Injectable()
export class VehiculosFacade implements OnDestroy {
  private readonly estado$ = new BehaviorSubject<EstadoVehiculos>(ESTADO_INICIAL);
  private readonly destroy$ = new Subject<void>();

  readonly vm$: Observable<VehiculosVm>;

  constructor(
    private readonly api: MisVehiculosApi,
    private readonly session: SessionStore,
    private readonly conductor: ConductorApi,
    network: PlatformNetworkService,
  ) {
    this.vm$ = combineLatest([this.estado$, network.isOnline$]).pipe(
      map(([estado, online]) => ({
        ...estado,
        sinConexion: !online,
        soloLectura: !online || estado.desactualizada,
      })),
      takeUntil(this.destroy$),
    );
    // Al volver la señal se reemplaza la copia guardada sin que el conductor tenga que pedirlo.
    network.isOnline$
      .pipe(
        distinctUntilChanged(),
        filter((online) => online && (this.estado.desactualizada || this.estado.estado === 'error')),
        takeUntil(this.destroy$),
      )
      .subscribe(() => void this.cargar());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.estado$.complete();
  }

  /** Carga la lista. Sin conexión usa la copia guardada; con otro error conserva la que ya se veía. */
  async cargar(): Promise<ErrorVehiculo | null> {
    const tieneLista = this.estado.estado === 'listo';
    if (!tieneLista) {
      this.actualizar({ estado: 'cargando' });
    }
    try {
      const vehiculos = await firstValueFrom(this.api.listar());
      this.actualizar({ estado: 'listo', vehiculos, desactualizada: false });
      return null;
    } catch (motivo: unknown) {
      const error = toErrorVehiculo(motivo);
      if (error.codigo === CodigoErrorVehiculo.SinRespuesta) {
        const guardada = tieneLista ? this.estado.vehiculos : await this.api.listaGuardada();
        if (guardada) {
          this.actualizar({ estado: 'listo', vehiculos: guardada, desactualizada: true });
          return error;
        }
      }
      this.actualizar({ estado: tieneLista ? 'listo' : 'error' });
      return error;
    }
  }

  /**
   * Deja el vehículo como el actual. La sesión sigue abierta: solo cambia la placa activa. Si lo tiene otro
   * conductor devuelve CODIGO_PROPIETARIO_REQUERIDO, y hay que autorizarlo antes de repetir.
   */
  async usar(placa: string): Promise<ErrorVehiculo | null> {
    return this.conPlacaOcupada(placa, async () => {
      try {
        this.activar(await firstValueFrom(this.api.usar(placa)));
        await this.cargar();
        return null;
      } catch (motivo: unknown) {
        const error = toErrorVehiculo(motivo);
        if (error.codigo === CodigoErrorVehiculo.CodigoPropietarioRequerido) {
          return error;
        }
        await this.cargar();
        const quedoEnUso =
          error.codigo === CodigoErrorVehiculo.YaEsActual ||
          (error.codigo === CodigoErrorVehiculo.SinRespuesta && this.situacionDe(placa) === 'en-uso');
        if (!quedoEnUso) {
          return error;
        }
        this.activar(placa);
        return null;
      }
    });
  }

  /** Saca el vehículo de la lista. Si ya no estaba, para el conductor el resultado es el mismo. */
  async quitar(placa: string): Promise<ErrorVehiculo | null> {
    return this.conPlacaOcupada(placa, async () => {
      try {
        await firstValueFrom(this.api.quitar(placa));
        this.actualizar({ vehiculos: this.estado.vehiculos.filter((vehiculo) => vehiculo.placa !== placa) });
        await this.cargar();
        return null;
      } catch (motivo: unknown) {
        const error = toErrorVehiculo(motivo);
        await this.cargar();
        const yaNoEsta =
          error.codigo === CodigoErrorVehiculo.VehiculoNoEnLista ||
          (error.codigo === CodigoErrorVehiculo.SinRespuesta && !this.estado.desactualizada && !this.situacionDe(placa));
        return yaNoEsta ? null : error;
      }
    });
  }

  resaltar(placa: string | null): void {
    this.actualizar({ placaResaltada: placa });
  }

  /** Cambia la placa de la sesión y olvida el perfil en memoria, para que se pida con el vehículo nuevo. */
  private activar(placa: string): void {
    this.session.actualizarPlacaActiva(placa);
    this.conductor.clearMemoryCache();
  }

  private async conPlacaOcupada<T>(placa: string, accion: () => Promise<T>): Promise<T> {
    this.actualizar({ placaOcupada: placa, placaResaltada: null });
    try {
      return await accion();
    } finally {
      this.actualizar({ placaOcupada: null });
    }
  }

  private situacionDe(placa: string): SituacionVehiculo | undefined {
    return this.estado.vehiculos.find((vehiculo) => vehiculo.placa === placa)?.situacion;
  }

  private get estado(): EstadoVehiculos {
    return this.estado$.getValue();
  }

  private actualizar(cambios: Partial<EstadoVehiculos>): void {
    this.estado$.next({ ...this.estado, ...cambios });
  }
}
