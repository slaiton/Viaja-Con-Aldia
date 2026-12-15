import { Injectable, Optional } from '@angular/core';
import { BehaviorSubject, combineLatest, firstValueFrom, Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { PlatformGeolocationService } from '@core/platform/geolocation-platform.service';
import { TurnoApi } from '@domain/turno.api';
import { TurnoMapper, REGIONALES_ALDIA } from '@domain/turno.mapper';
import { VehiculoApi } from '@domain/vehiculo.api';
import { StorageService } from '@core/services/storage.service';
import { AlertService } from '@core/services/alert.service';
import { CoreLoggerService } from '@core/services/core-logger.service';
import { LocalNotificationService } from '@core/services/local-notification.service';
import { RegistroService } from '@core/services/registro.service';
import { SessionStore } from '@core/session/session.store';
import { UserService } from '@core/services/user.service';
import {
  DestinoSlot,
  ResultadoCargaTurnoInicio,
  RegionalItem,
  RegionalListItem,
  RegionalOrigenResponse,
  SelectorContext,
  TurnoActivo,
  TurnoSubmitResult,
  TurnoWizardState
} from '@core/models/turno.model';

export { REGIONALES_ALDIA };

type EstadoVerificacionDestinos = 'coinciden' | 'no-coinciden' | 'no-confirmada';

interface ResultadoOrigenDetectado {
  regional: string | null;
  errorGps?: string;
}

const INITIAL_STATE: TurnoWizardState = {
  origen: null,
  turnoActivo: null,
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
  private gpsRequestId = 0;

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
    private readonly userService: UserService,
    private readonly coreLogger: CoreLoggerService,
    @Optional() private readonly sessionStore?: SessionStore,
    @Optional() private readonly vehiculoApi?: VehiculoApi
  ) {}

  private get snapshot(): TurnoWizardState {
    return this.state$.getValue();
  }

  private updateState(partial: Partial<TurnoWizardState>): void {
    this.state$.next({ ...this.snapshot, ...partial });
  }

  async cargarTurnoActivo(): Promise<ResultadoCargaTurnoInicio> {
    const respuesta: unknown = await this.userService.getTurnoUser();
    return TurnoMapper.mapearRespuestaTurnoInicio(respuesta);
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
      turnoActivo: null,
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
    void this.detectarUbicacionGps();
  }

  iniciarReenturnamiento(turno: TurnoActivo): void {
    this.updateState({
      origen: turno.origen,
      turnoActivo: turno,
      destinos: [...turno.destinos],
      viajaVacio: turno.viajaVacio,
      tipoRemolque: turno.tipoRemolque,
      esArticulado: !!turno.tipoRemolque,
      isLoadingGps: false,
      errorGps: null,
      isSubmitting: false,
      filtroBusqueda: '',
      filtroOrigen: '',
      modalEnturnamientoOpen: true,
      modalSelectorDestinosOpen: false,
      modalSelectorOrigenOpen: false,
      selectorContext: 'home'
    });

    this.detectarOrigenParaReenturnamiento(turno);
  }

  private detectarOrigenParaReenturnamiento(turno: TurnoActivo): void {
    const deteccion = this.detectarUbicacionGps(false);
    const requestId = this.gpsRequestId;

    void deteccion.then(origenGps => {
      if (
        !origenGps ||
        requestId !== this.gpsRequestId ||
        !this.snapshot.modalEnturnamientoOpen ||
        this.snapshot.turnoActivo !== turno ||
        TurnoMapper.normalizarCiudadOrigen(origenGps) === TurnoMapper.normalizarCiudadOrigen(turno.origen)
      ) {
        return;
      }

      void this.alert.presentAlertButtons(
        'Novedad GPS',
        '',
        `Tienes un turno activo en ${turno.origen} y tu ubicación actual corresponde a ${origenGps}. ¿Quieres solicitar un nuevo turno en esta regional?`,
        '',
        [
          { text: 'Nuevo turno', handler: () => this.seleccionarOrigen(origenGps) },
          { text: 'Mantener origen', handler: () => this.seleccionarOrigen(turno.origen) }
        ]
      );
    });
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
    this.gpsRequestId += 1;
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

  private buscarRegionalCatalogada(nombre: string): RegionalItem | null {
    const nombreNormalizado = TurnoMapper.normalizarCiudadOrigen(nombre);
    const catalogo = this.snapshot.regionalesCatalogo.length > 0
      ? this.snapshot.regionalesCatalogo
      : REGIONALES_ALDIA;

    return catalogo.find(regional =>
      TurnoMapper.normalizarCiudadOrigen(regional.nombre) === nombreNormalizado
    ) || null;
  }

  private obtenerModoDeteccionGps(): {
    tieneSesionAldia: boolean;
    puedeUsarToken3SL: boolean;
  } {
    const token3sl = String(this.storage.get<string>('token_3sl') || '')
      .replace(/^["']|["']$/g, '')
      .trim();
    const tokenLegado = String(this.storage.get<string>('token') || '')
      .replace(/^["']|["']$/g, '')
      .trim();
    const haySesionAldia = this.sessionStore?.hasAldiaSession() || false;
    const tieneSesionAldia = Boolean(this.sessionStore?.getAldiaAccessToken()) ||
      (haySesionAldia && (this.sessionStore?.isActiveConductorSession() || false));

    return {
      tieneSesionAldia,
      puedeUsarToken3SL: Boolean(token3sl) || (!haySesionAldia && Boolean(tokenLegado))
    };
  }

  private async resolverRegionalPorCoordenadas(
    latitud: number,
    longitud: number,
    usarSesionAldia: boolean
  ): Promise<ResultadoOrigenDetectado> {
    if (usarSesionAldia) {
      return this.resolverRegionalAldia(latitud, longitud);
    }

    const respuesta = await this.turnoApi.getZonaGps(latitud, longitud);
    const regional = respuesta?.status && respuesta.data?.ciudad_oigen_final
      ? respuesta.data.ciudad_oigen_final
      : respuesta?.data?.nombre || '';

    return { regional: regional || null };
  }

  private async resolverRegionalAldia(
    latitud: number,
    longitud: number
  ): Promise<ResultadoOrigenDetectado> {
    const respuesta = await firstValueFrom(
      this.turnoApi.getRegionalOrigenAldia(latitud, longitud)
    );
    return this.mapearRespuestaRegionalAldia(respuesta);
  }

  private mapearRespuestaRegionalAldia(
    respuesta: RegionalOrigenResponse
  ): ResultadoOrigenDetectado {
    if (!respuesta.success) {
      return this.errorRegionalAldia(
        'TurnoFacade.detectarUbicacionGps: el backend no pudo resolver la regional',
        respuesta.message || 'GPS no disponible. Selecciona tu regional de origen.'
      );
    }

    const nombre = String(respuesta.data?.nombre || '').trim();
    if (!nombre) {
      return this.errorRegionalAldia(
        'TurnoFacade.detectarUbicacionGps: respuesta de regional sin nombre',
        'No se pudo identificar tu regional por GPS. Elígela manualmente.'
      );
    }

    const regional = this.buscarRegionalCatalogada(nombre);
    if (!regional) {
      return this.errorRegionalAldia(
        'TurnoFacade.detectarUbicacionGps: ubicación sin coincidencia en el catálogo',
        `Ubicación detectada (${nombre}). Selecciona tu regional de origen manualmente.`
      );
    }

    return { regional: regional.nombre };
  }

  private errorRegionalAldia(contexto: string, errorGps: string): ResultadoOrigenDetectado {
    this.coreLogger.logSafeError(contexto);
    return { regional: null, errorGps };
  }

  private actualizarErrorGps(errorGps: string): null {
    this.updateState({ isLoadingGps: false, errorGps });
    return null;
  }

  private async obtenerRegionalGps(
    requestId: number,
    tieneSesionAldia: boolean
  ): Promise<ResultadoOrigenDetectado | null> {
    const position = await this.geoPlatform.getCurrentPosition({
      enableHighAccuracy: true,
      timeout: 8000
    });

    if (requestId !== this.gpsRequestId) {
      return null;
    }

    return this.resolverRegionalPorCoordenadas(
      position.coords.latitude,
      position.coords.longitude,
      tieneSesionAldia
    );
  }

  private async ejecutarDeteccionGps(
    requestId: number,
    actualizarOrigen: boolean,
    tieneSesionAldia: boolean
  ): Promise<string | null> {
    this.updateState({ isLoadingGps: true, errorGps: null });

    try {
      const resultado = await this.obtenerRegionalGps(requestId, tieneSesionAldia);
      if (!resultado || requestId !== this.gpsRequestId) {
        return this.snapshot.origen;
      }

      if (!resultado.regional) {
        return this.actualizarErrorGps(
          resultado.errorGps || 'No se pudo identificar tu regional por GPS. Elígela manualmente.'
        );
      }

      this.updateState({
        ...(actualizarOrigen ? { origen: resultado.regional } : {}),
        isLoadingGps: false,
        errorGps: null
      });
      return resultado.regional;
    } catch {
      if (requestId !== this.gpsRequestId) {
        return this.snapshot.origen;
      }
      this.coreLogger.logSafeError(
        'TurnoFacade.detectarUbicacionGps: fallo al consultar la ubicación o regional'
      );
      return this.actualizarErrorGps('GPS no disponible. Selecciona tu regional de origen.');
    }
  }

  async detectarUbicacionGps(actualizarOrigen = true): Promise<string | null> {
    const requestId = ++this.gpsRequestId;
    const { tieneSesionAldia, puedeUsarToken3SL } = this.obtenerModoDeteccionGps();

    if (!tieneSesionAldia && !puedeUsarToken3SL) {
      return this.actualizarErrorGps('GPS no disponible. Selecciona tu regional de origen.');
    }

    return this.ejecutarDeteccionGps(requestId, actualizarOrigen, tieneSesionAldia);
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
      const esColaOffline = codigoRespuesta === 'QUEUED';
      const confirmadoPorBackend = TurnoMapper.esConfirmacionEnturnamiento(resp);
      if (!esColaOffline && !confirmadoPorBackend) {
        const mensaje = String(resp?.data || resp?.message || 'El servidor no confirmó el enturnamiento.');
        this.updateState({ isSubmitting: false });
        this.alert.presentAlert('Enturnamiento no confirmado', '', mensaje, 'Entendido');
        return { success: false, message: mensaje, data: resp };
      }

      const mismoOrigenActivo = !!state.turnoActivo &&
        TurnoMapper.normalizarCiudadOrigen(state.origen || '') ===
        TurnoMapper.normalizarCiudadOrigen(state.turnoActivo.origen);
      const verificacionDestinos = !esColaOffline && !resp?.offline && mismoOrigenActivo
        ? await this.verificarDestinosPersistidos(placa, state.destinos)
        : null;

      this.updateState({
        isSubmitting: false,
        modalEnturnamientoOpen: false,
        modalSelectorDestinosOpen: false,
        modalSelectorOrigenOpen: false
      });

      const mensajeBackend = resp?.data || '¡Enturnamiento generado exitosamente!';
      const avisoDestinos = verificacionDestinos === 'no-coinciden'
        ? ' El reenturnamiento fue confirmado, pero los destinos enviados no quedaron guardados: la relectura del turno activo no coincide.'
        : verificacionDestinos === 'no-confirmada'
          ? ' No se pudo confirmar si los destinos quedaron guardados porque la relectura del turno activo no devolvió datos verificables.'
          : '';
      const mensajeExito = `${mensajeBackend}${avisoDestinos}`;
      const destinosNoGuardados = verificacionDestinos === 'no-coinciden';
      const tituloAlerta = esColaOffline || resp?.offline
        ? 'Turno Guardado Offline'
        : destinosNoGuardados
          ? 'Reenturnamiento parcial'
          : 'Turno Confirmado';
      this.alert.presentAlert(tituloAlerta, '', mensajeExito, 'Aceptar');
      if (!esColaOffline && !resp?.offline) {
        const tituloNotificacion = destinosNoGuardados ? 'REENTURNAMIENTO PARCIAL' : 'ENTURNAMIENTO ALDIA';
        const cuerpoNotificacion = destinosNoGuardados
          ? 'Turno reenturnado; revisa el aviso sobre los destinos.'
          : verificacionDestinos === 'no-confirmada'
            ? 'Turno reenturnado; no se pudo confirmar si se guardaron los destinos.'
            : 'Turno generado con éxito';
        this.localNoti.executeNotification(1, tituloNotificacion, cuerpoNotificacion, mensajeExito, '');
      }
      return { success: true, message: mensajeExito, data: resp };
    } catch (err: unknown) {
      this.updateState({ isSubmitting: false });
      const errorMsg = this.extraerMensajeError(err);
      this.alert.presentAlert('Novedad en Enturnamiento', 'No fue posible registrar el turno', errorMsg, 'Entendido');
      return { success: false, message: errorMsg, data: err };
    }
  }

  // PENDIENTE-BE-DESTINOS: Confirmar en vivo si el backend persiste destinos al reenturnar con el mismo origen (EnturnamientoController.php:882). Mientras tanto: se relee el turno y se comparan los destinos.
  // Registro: docs/ARQUITECTURA_APP_Y_FLUJOS.md, sección "Pendientes y brechas conocidas".
  private async verificarDestinosPersistidos(
    placa: string,
    destinosEnviados: string[]
  ): Promise<EstadoVerificacionDestinos> {
    try {
      const respuestaTurno = await this.turnoApi.getTurnoActual(placa);
      const turnoPersistido = TurnoMapper.mapearTurnoActivo(respuestaTurno);
      if (!turnoPersistido) {
        return 'no-confirmada';
      }

      return TurnoMapper.destinosCoinciden(destinosEnviados, turnoPersistido.destinos)
        ? 'coinciden'
        : 'no-coinciden';
    } catch {
      return 'no-confirmada';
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
