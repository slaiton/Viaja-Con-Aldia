import { Injectable, Optional } from '@angular/core';
import { BehaviorSubject, Observable, combineLatest } from 'rxjs';
import { map } from 'rxjs/operators';
import { PlatformGeolocationService } from '@core/platform/geolocation-platform.service';
import { TurnoApi } from '@domain/turno.api';
import { TurnoMapper, REGIONALES_ALDIA } from '@domain/turno.mapper';
import { VehiculoApi } from '@domain/vehiculo.api';
import { StorageService } from '@core/services/storage.service';
import { AlertService } from '@core/services/alert.service';
import { LocalNotificationService } from '@core/services/local-notification.service';
import { RegistroService } from '@core/services/registro.service';
import { SessionStore } from '@core/session/session.store';
import {
  DestinoSlot,
  RegionalItem,
  RegionalListItem,
  SelectorContext,
  TurnoSubmitResult,
  TurnoWizardState
} from '@core/models/turno.model';

export { REGIONALES_ALDIA };

const INITIAL_STATE: TurnoWizardState = {
  origen: null,
  isLoadingGps: false,
  errorGps: null,
  destinos: [],
  viajaVacio: 'SI',
  tipoRemolque: '',
  esArticulado: false,
  filtroBusqueda: '',
  filtroOrigen: '',
  isSubmitting: false,
  modalEnturnamientoOpen: false,
  modalSelectorDestinosOpen: false,
  modalSelectorOrigenOpen: false,
  selectorContext: 'home',
  regionalesCatalogo: REGIONALES_ALDIA
};

@Injectable({
  providedIn: 'root'
})
export class TurnoFacade {
  private readonly state$ = new BehaviorSubject<TurnoWizardState>(INITIAL_STATE);

  readonly stateView$ = this.state$.asObservable();
  readonly origenGps$ = this.state$.pipe(map(s => s.origen));
  readonly isLoadingGps$ = this.state$.pipe(map(s => s.isLoadingGps));
  readonly errorGps$ = this.state$.pipe(map(s => s.errorGps));
  readonly destinos$ = this.state$.pipe(map(s => s.destinos));
  readonly viajaVacio$ = this.state$.pipe(map(s => s.viajaVacio));
  readonly tipoRemolque$ = this.state$.pipe(map(s => s.tipoRemolque));
  readonly esArticulado$ = this.state$.pipe(map(s => s.esArticulado));
  readonly isSubmitting$ = this.state$.pipe(map(s => s.isSubmitting));
  readonly modalEnturnamientoOpen$ = this.state$.pipe(map(s => s.modalEnturnamientoOpen));
  readonly modalSelectorDestinosOpen$ = this.state$.pipe(
    map(s => s.modalSelectorDestinosOpen && s.selectorContext === 'home')
  );
  readonly modalSelectorDestinosTurnosOpen$ = this.state$.pipe(
    map(s => s.modalSelectorDestinosOpen && s.selectorContext === 'turnos')
  );
  readonly modalSelectorOrigenOpen$ = this.state$.pipe(map(s => s.modalSelectorOrigenOpen));
  readonly filtroBusqueda$ = this.state$.pipe(map(s => s.filtroBusqueda));
  readonly filtroOrigen$ = this.state$.pipe(map(s => s.filtroOrigen));
  readonly regionalesCatalogo$ = this.state$.pipe(map(s => s.regionalesCatalogo));

  readonly slotsDestinos$: Observable<DestinoSlot[]> = this.destinos$.pipe(
    map(destinos => TurnoMapper.calcularSlotsDestinos(destinos))
  );

  readonly regionalesCalculadas$: Observable<RegionalListItem[]> = combineLatest([
    this.destinos$,
    this.filtroBusqueda$,
    this.regionalesCatalogo$
  ]).pipe(
    map(([destinos, query, catalogo]) =>
      TurnoMapper.filtrarRegionalesCalculadas(destinos, query, catalogo)
    )
  );

  readonly regionalesOrigenFiltradas$: Observable<RegionalItem[]> = combineLatest([
    this.regionalesCatalogo$,
    this.filtroOrigen$
  ]).pipe(
    map(([catalogo, query]) => TurnoMapper.filtrarRegionalesOrigen(query, catalogo))
  );

  readonly canSubmit$: Observable<boolean> = this.state$.pipe(
    map(s => {
      const tieneOrigen = !!s.origen && s.origen.trim().length > 0;
      const tiene3Destinos = s.destinos.length === 3;
      const remolqueValido = !s.esArticulado || (s.tipoRemolque === 'CONTENEDOR' || s.tipoRemolque === 'PLANCHA');
      return tieneOrigen && tiene3Destinos && remolqueValido && !s.isSubmitting;
    })
  );

  readonly puedeGuardarDestinos$: Observable<boolean> = this.destinos$.pipe(
    map(destinos => destinos.length === 3)
  );

  constructor(
    private readonly turnoApi: TurnoApi,
    private readonly storage: StorageService,
    private readonly alert: AlertService,
    private readonly localNoti: LocalNotificationService,
    private readonly reg: RegistroService,
    private readonly geoPlatform: PlatformGeolocationService,
    @Optional() private readonly sessionStore?: SessionStore,
    @Optional() private readonly vehiculoApi?: VehiculoApi
  ) {}

  private get snapshot(): TurnoWizardState {
    return this.state$.getValue();
  }

  private updateState(partial: Partial<TurnoWizardState>): void {
    this.state$.next({ ...this.snapshot, ...partial });
  }

  private getPlaca(): string {
    const p = this.sessionStore?.snapshot.placa || this.storage.get<string>('placa') || '';
    return String(p).replace(/^["']|["']$/g, '').trim().toUpperCase();
  }

  async iniciarEnturnamiento(origenPrevio?: string, context: SelectorContext = 'home'): Promise<void> {
    this.updateState({
      modalEnturnamientoOpen: context === 'home',
      modalSelectorDestinosOpen: false,
      modalSelectorOrigenOpen: false,
      selectorContext: context,
      errorGps: null
    });

    if (origenPrevio && !this.snapshot.origen) {
      this.updateState({ origen: origenPrevio });
    }

    const placa = this.getPlaca();
    if (placa) {
      void this.cargarTipologiaVehiculo(placa);
    }

    void this.cargarCatalogoRegionales();

    if (!this.snapshot.origen) {
      void this.detectarUbicacionGps();
    }
  }

  private async cargarTipologiaVehiculo(placa: string): Promise<void> {
    try {
      const cachedOrRemote = this.vehiculoApi
        ? await this.vehiculoApi.getDataVehiculoPorPlaca(placa)
        : (await this.reg.getDataVehiculo(placa))?.data?.[0];
      const tipo = String(cachedOrRemote?.tipoxxVehiculo || '').toUpperCase();
      if (tipo) {
        this.updateState({ esArticulado: tipo === 'ARTICULADO' });
      }
    } catch {
      // Continuar con tipología por defecto
    }
  }

  private async cargarCatalogoRegionales(): Promise<void> {
    try {
      const resp = await this.turnoApi.getZonas(this.snapshot.origen || '');
      if (resp?.data?.length) {
        this.updateState({ regionalesCatalogo: resp.data });
      }
    } catch {
      this.updateState({ regionalesCatalogo: REGIONALES_ALDIA });
    }
  }

  cerrarEnturnamiento(): void {
    this.updateState({
      modalEnturnamientoOpen: false,
      modalSelectorDestinosOpen: false,
      modalSelectorOrigenOpen: false
    });
  }

  abrirSelectorDestinos(context: SelectorContext = 'home'): void {
    this.updateState({
      selectorContext: context,
      modalSelectorDestinosOpen: true,
      modalSelectorOrigenOpen: false,
      filtroBusqueda: ''
    });
  }

  cerrarSelectorDestinos(): void {
    this.updateState({ modalSelectorDestinosOpen: false });
  }

  abrirSelectorOrigen(): void {
    this.updateState({
      modalSelectorOrigenOpen: true,
      modalSelectorDestinosOpen: false,
      filtroOrigen: ''
    });
  }

  cerrarSelectorOrigen(): void {
    this.updateState({ modalSelectorOrigenOpen: false });
  }

  seleccionarOrigen(nombre: string): void {
    const limpio = (nombre || '').trim();
    if (!limpio) {
      return;
    }
    this.updateState({
      origen: limpio,
      isLoadingGps: false,
      errorGps: null,
      modalSelectorOrigenOpen: false
    });
  }

  toggleDestino(nombre: string): void {
    const destinos = [...this.snapshot.destinos];
    const index = destinos.indexOf(nombre);

    if (index !== -1) {
      destinos.splice(index, 1);
      this.updateState({ destinos });
    } else if (destinos.length < 3) {
      destinos.push(nombre);
      this.updateState({ destinos });
    }
  }

  removerDestinoPorIndice(index: number): void {
    const destinos = [...this.snapshot.destinos];
    if (index >= 0 && index < destinos.length) {
      destinos.splice(index, 1);
      this.updateState({ destinos });
    }
  }

  guardarDestinos(): boolean {
    if (this.snapshot.destinos.length === 3) {
      this.cerrarSelectorDestinos();
      return true;
    }
    return false;
  }

  limpiarDestinos(): void {
    this.updateState({ destinos: [] });
  }

  setViajaVacio(val: 'SI' | 'NO'): void {
    this.updateState({ viajaVacio: val });
  }

  setTipoRemolque(val: 'CONTENEDOR' | 'PLANCHA'): void {
    this.updateState({ tipoRemolque: val });
  }

  setFiltro(query: string): void {
    this.updateState({ filtroBusqueda: query });
  }

  setFiltroOrigen(query: string): void {
    this.updateState({ filtroOrigen: query });
  }

  async detectarUbicacionGps(): Promise<string | null> {
    const token3sl = String(this.storage.get<string>('token_3sl') || '')
      .replace(/^["']|["']$/g, '')
      .trim();
    const tokenLegado = String(this.storage.get<string>('token') || '')
      .replace(/^["']|["']$/g, '')
      .trim();
    const tieneSesionAldia = this.sessionStore?.hasAldiaSession() || false;

    if (!token3sl && (tieneSesionAldia || !tokenLegado)) {
      this.updateState({
        isLoadingGps: false,
        errorGps: 'GPS no disponible. Selecciona tu regional de origen.'
      });
      return null;
    }

    this.updateState({ isLoadingGps: true, errorGps: null });

    try {
      const position = await this.geoPlatform.getCurrentPosition({
        enableHighAccuracy: true,
        timeout: 8000
      });

      const zonaGpsResp = await this.turnoApi.getZonaGps(
        position.coords.latitude,
        position.coords.longitude
      );

      const regional = zonaGpsResp?.status && zonaGpsResp?.data?.ciudad_oigen_final
        ? zonaGpsResp.data.ciudad_oigen_final
        : zonaGpsResp?.data?.nombre || '';

      if (regional) {
        this.updateState({ origen: regional, isLoadingGps: false, errorGps: null });
        return regional;
      }

      this.updateState({
        isLoadingGps: false,
        errorGps: 'No se pudo identificar tu regional por GPS. Elígela manualmente.'
      });
      return null;
    } catch {
      this.updateState({
        isLoadingGps: false,
        errorGps: 'GPS no disponible. Selecciona tu regional de origen.'
      });
      return null;
    }
  }

  async confirmarTurno(): Promise<TurnoSubmitResult> {
    const state = this.snapshot;
    const placa = this.getPlaca();

    if (!placa) return { success: false, message: 'No hay placa vinculada al conductor' };
    if (!state.origen) return { success: false, message: 'Debes seleccionar o validar tu regional de origen' };
    if (state.destinos.length !== 3) return { success: false, message: 'Debes seleccionar exactamente tus 3 destinos de preferencia' };
    if (state.esArticulado && !state.tipoRemolque) return { success: false, message: 'Selecciona el tipo de remolque (Contenedor o Plancha)' };

    this.updateState({ isSubmitting: true });
    const payload = TurnoMapper.construirTurnoPayload(state, placa);

    try {
      const resp = await this.turnoApi.crearTurno(payload);

      const codigoRespuesta = String(resp?.code ?? '');
      if (codigoRespuesta !== '200' && codigoRespuesta !== 'QUEUED') {
        const mensaje = String(resp?.data || resp?.message || 'El servidor no confirmó el enturnamiento.');
        this.updateState({ isSubmitting: false });
        this.alert.presentAlert('Enturnamiento no confirmado', '', mensaje, 'Entendido');
        return { success: false, message: mensaje, data: resp };
      }

      this.updateState({
        isSubmitting: false,
        modalEnturnamientoOpen: false,
        modalSelectorDestinosOpen: false,
        modalSelectorOrigenOpen: false
      });

      const mensajeExito = resp?.data || '¡Enturnamiento generado exitosamente!';
      const tituloAlerta = resp?.offline ? 'Turno Guardado Offline' : 'Turno Confirmado';
      this.alert.presentAlert(tituloAlerta, '', mensajeExito, 'Aceptar');
      if (!resp?.offline) {
        this.localNoti.executeNotification(1, 'ENTURNAMIENTO ALDIA', 'Turno generado con éxito', mensajeExito, '');
      }
      return { success: true, message: mensajeExito, data: resp };
    } catch (err: unknown) {
      this.updateState({ isSubmitting: false });
      const errorMsg = this.extraerMensajeError(err);
      this.alert.presentAlert('Novedad en Enturnamiento', 'No fue posible registrar el turno', errorMsg, 'Entendido');
      return { success: false, message: errorMsg, data: err };
    }
  }

  private extraerMensajeError(err: unknown): string {
    if (err && typeof err === 'object') {
      const httpErr = err as { error?: { data?: string; errors?: Record<string, string[]> }; message?: string };
      if (httpErr.error?.data) {
        return httpErr.error.data;
      }
      if (httpErr.error?.errors) {
        const primerCampo = Object.values(httpErr.error.errors)[0];
        if (Array.isArray(primerCampo) && primerCampo.length > 0) {
          return primerCampo[0];
        }
      }
      if (httpErr.message) {
        return httpErr.message;
      }
    }
    return 'Error al procesar el enturnamiento';
  }

  resetWizard(): void {
    this.updateState(INITIAL_STATE);
  }
}
