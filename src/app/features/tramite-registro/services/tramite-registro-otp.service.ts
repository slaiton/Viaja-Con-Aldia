import { Injectable } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  CODIGO_TERMINOS_CONDICIONES,
  DocumentoConsentimiento
} from '@domain/consentimiento.model';
import { ConsentimientosApi } from '@domain/consentimientos.api';
import { TramiteRegistroApi } from '@domain/tramite-registro.api';
import { DevicePlatformService } from '@core/platform/device-platform.service';
import { CoreLoggerService } from '@core/services/core-logger.service';
import { SessionStore } from '@core/session/session.store';
import { UiFeedbackService } from '@core/ui/ui-feedback.service';
import {
  normalizarOtpInput,
  parsearErrorTramite
} from './tramite-registro-error.helper';
import { TramiteRegistroStateStore } from './tramite-registro-state.store';

@Injectable()
export class TramiteRegistroOtpService {
  constructor(
    private readonly tramiteApi: TramiteRegistroApi,
    private readonly consentimientosApi: ConsentimientosApi,
    private readonly sessionStore: SessionStore,
    private readonly devicePlatform: DevicePlatformService,
    private readonly coreLogger: CoreLoggerService,
    private readonly ui: UiFeedbackService,
    private readonly router: Router,
    private readonly stateStore: TramiteRegistroStateStore
  ) {}

  limpiarErrorOtp(): void {
    this.stateStore.patchState({ errorMensaje: null, intentosRestantesOtp: null });
  }

  volverASolicitudOtp(): void {
    this.stateStore.patchState({
      subpasoOtp: 'SOLICITUD',
      errorMensaje: null,
      intentosRestantesOtp: null,
      reenviarEnSegundos: 0
    });
  }

  async cargarHabeasData(): Promise<void> {
    const state = this.stateStore.snapshot;
    if (state.documentoHabeasData || state.cargandoHabeasData) {
      return;
    }

    this.stateStore.patchState({ cargandoHabeasData: true, errorHabeasData: null });
    try {
      const documento = await firstValueFrom(this.consentimientosApi.obtenerHabeasData());
      if (!documento.contenido.trim()) {
        this.stateStore.patchState({
          cargandoHabeasData: false,
          errorHabeasData: 'El aviso de tratamiento de datos no está disponible por ahora.'
        });
        return;
      }

      this.stateStore.patchState({
        documentoHabeasData: documento,
        cargandoHabeasData: false,
        errorHabeasData: null
      });
    } catch {
      this.coreLogger.logSafeError('TramiteRegistroOtpService.cargarHabeasData fallo');
      this.stateStore.patchState({
        cargandoHabeasData: false,
        errorHabeasData: 'No fue posible cargar el aviso de tratamiento de datos. Inténtalo nuevamente.'
      });
    }
  }

  async cargarCondicionesGenerales(): Promise<void> {
    const state = this.stateStore.snapshot;
    if (!this.sessionStore.isRegistroSession() || state.cargandoCondicionesGenerales) {
      return;
    }

    this.stateStore.patchState({
      cargandoCondicionesGenerales: true,
      errorCondicionesGenerales: null
    });
    try {
      const documento = await firstValueFrom(
        this.consentimientosApi.obtenerCondicionesGenerales()
      );
      this.aplicarDocumentoCondiciones(documento, state.documentoCondicionesGenerales);
    } catch (error: unknown) {
      this.manejarErrorCargaCondiciones(error);
    }
  }

  private aplicarDocumentoCondiciones(
    documento: DocumentoConsentimiento,
    anterior: DocumentoConsentimiento | null
  ): void {
    if (
      documento.codigo !== CODIGO_TERMINOS_CONDICIONES ||
      !documento.contenido.trim()
    ) {
      this.stateStore.patchState({
        documentoCondicionesGenerales: null,
        cargandoCondicionesGenerales: false,
        aceptaCondicionesGenerales: false,
        condicionesGeneralesAceptadas: false,
        errorCondicionesGenerales:
          'Los Términos y Condiciones no están disponibles por el momento. Inténtalo nuevamente.'
      });
      return;
    }

    const documentoCambio =
      !anterior ||
      anterior.id !== documento.id ||
      anterior.version !== documento.version;
    this.stateStore.patchState({
      documentoCondicionesGenerales: documento,
      cargandoCondicionesGenerales: false,
      errorCondicionesGenerales: null,
      ...(documentoCambio
        ? {
            aceptaCondicionesGenerales: false,
            condicionesGeneralesAceptadas: false
          }
        : {})
    });
  }

  private manejarErrorCargaCondiciones(error: unknown): void {
    const parsed = parsearErrorTramite(
      error,
      'Los Términos y Condiciones no están disponibles por el momento. Inténtalo nuevamente.'
    );
    this.coreLogger.logSafeError('TramiteRegistroOtpService.cargarCondicionesGenerales fallo');
    this.stateStore.patchState({
      cargandoCondicionesGenerales: false,
      errorCondicionesGenerales: parsed.message
    });
  }

  establecerAceptacionCondiciones(expresamenteAceptada: boolean): void {
    if (!this.stateStore.snapshot.documentoCondicionesGenerales?.contenido.trim()) {
      return;
    }
    this.stateStore.patchState({
      aceptaCondicionesGenerales: expresamenteAceptada,
      condicionesGeneralesAceptadas: false,
      errorCondicionesGenerales: null
    });
  }

  async aceptarCondicionesGenerales(): Promise<boolean> {
    const state = this.stateStore.snapshot;
    if (!this.puedeAceptarCondiciones(state)) {
      this.stateStore.patchState({ errorCondicionesGenerales: 'Debes leer y aceptar expresamente los Términos y Condiciones para continuar.' });
      return false;
    }

    this.stateStore.patchState({
      aceptandoCondicionesGenerales: true,
      errorCondicionesGenerales: null
    });
    try {
      const error = await this.registrarAceptacionCondiciones();
      if (error) {
        this.stateStore.patchState({
          aceptandoCondicionesGenerales: false,
          condicionesGeneralesAceptadas: false,
          errorCondicionesGenerales: error
        });
        return false;
      }

      this.stateStore.patchState({ aceptandoCondicionesGenerales: false, condicionesGeneralesAceptadas: true, errorCondicionesGenerales: null });
      return true;
    } catch (error: unknown) {
      this.manejarErrorAceptacionCondiciones(error);
      return false;
    }
  }

  private puedeAceptarCondiciones(state: TramiteRegistroStateStore['snapshot']): boolean {
    return Boolean(
      this.sessionStore.isRegistroSession() &&
      state.documentoCondicionesGenerales?.contenido.trim() &&
      state.aceptaCondicionesGenerales &&
      !state.aceptandoCondicionesGenerales &&
      !state.condicionesGeneralesAceptadas
    );
  }

  private async registrarAceptacionCondiciones(): Promise<string | null> {
    const meta = await this.devicePlatform.getDeviceMetadata();
    const resultado = await firstValueFrom(
      this.consentimientosApi.aceptarCondicionesGenerales({
        plataforma: meta.plataforma.trim().toUpperCase()
      })
    );
    return resultado.success ? null : resultado.mensaje || 'No fue posible registrar tu aceptación.';
  }

  private manejarErrorAceptacionCondiciones(error: unknown): void {
    const parsed = parsearErrorTramite(error, 'No fue posible registrar tu aceptación. Inténtalo nuevamente.');
    this.coreLogger.logSafeError('TramiteRegistroOtpService.aceptarCondicionesGenerales fallo');
    this.stateStore.patchState({
      aceptandoCondicionesGenerales: false,
      condicionesGeneralesAceptadas: false,
      errorCondicionesGenerales: parsed.message
    });
  }

  async iniciarSolicitudOtp(payload: {
    cedula: string;
    placa: string;
    celular: string;
    aceptaHabeasData: boolean;
  }): Promise<void> {
    const datos = normalizarOtpInput(payload);
    if (!this.puedeSolicitarOtp(payload, datos.cedula)) {
      this.stateStore.patchState({ errorMensaje: 'Lee y acepta el aviso de tratamiento de datos antes de continuar.' });
      return;
    }

    this.stateStore.patchState({ cargando: true, errorMensaje: null, erroresCampo: {} });
    try {
      await this.solicitarOtp(datos.cedula, datos.placa, datos.celular);
    } catch (err: unknown) {
      await this.manejarErrorSolicitudOtp(err);
    }
  }

  private puedeSolicitarOtp(
    payload: { aceptaHabeasData: boolean },
    cedula: string
  ): boolean {
    const state = this.stateStore.snapshot;
    return Boolean(
      payload.aceptaHabeasData &&
      state.cedulaHabeasDataAceptada === cedula &&
      state.documentoHabeasData?.contenido.trim()
    );
  }

  private async solicitarOtp(cedula: string, placa: string, celular: string): Promise<void> {
    const res = await firstValueFrom(this.tramiteApi.iniciarRegistro({ cedula, placa, celular }));
    this.stateStore.patchState({
      cargando: false,
      subpasoOtp: 'VERIFICACION',
      celularEnmascarado: res.celular || celular.slice(-4),
      reenviarEnSegundos: res.reenviarEnSegundos || 60,
      intentosRestantesOtp: null
    });
  }

  private async manejarErrorSolicitudOtp(error: unknown): Promise<void> {
    const parsed = parsearErrorTramite(
      error,
      'No fue posible registrar tu autorización o enviar el código. Inténtalo nuevamente.'
    );
    this.coreLogger.logSafeError('TramiteRegistroOtpService.iniciarSolicitudOtp fallo');
    if (parsed.code === 'YA_REGISTRADO') {
      this.stateStore.patchState({ cargando: false, errorMensaje: parsed.message });
      const irLogin = await this.ui.confirm({
        header: 'Conductor Ya Registrado',
        message: parsed.message,
        confirmText: 'Ir a Iniciar Sesión',
        cancelText: 'Cerrar'
      });
      if (irLogin) {
        await this.router.navigate(['/login'], { replaceUrl: true });
      }
      return;
    }

    const irAVerif = parsed.code === 'ESPERA_REENVIO' && (parsed.reenviarEnSegundos ?? 0) > 0;
    const actual = this.stateStore.snapshot;
    this.stateStore.patchState({
      cargando: false,
      errorMensaje: parsed.message,
      erroresCampo: parsed.erroresCampo,
      subpasoOtp: irAVerif ? 'VERIFICACION' : actual.subpasoOtp,
      reenviarEnSegundos: irAVerif ? parsed.reenviarEnSegundos ?? 0 : actual.reenviarEnSegundos
    });
  }

  async aceptarHabeasData(cedulaEntrada: string): Promise<void> {
    const cedula = cedulaEntrada.replace(/\D/g, '').trim();
    if (!/^[0-9]{5,15}$/.test(cedula) || !this.stateStore.snapshot.documentoHabeasData?.contenido.trim()) {
      this.stateStore.patchState({
        errorMensaje: 'Verifica la cédula y lee el aviso de tratamiento de datos antes de aceptar.'
      });
      return;
    }

    this.stateStore.patchState({ cargando: true, errorMensaje: null });
    try {
      const meta = await this.devicePlatform.getDeviceMetadata();
      const consentimiento = await firstValueFrom(
        this.consentimientosApi.aceptarHabeasData({
          cedula,
          plataforma: meta.plataforma.trim().toUpperCase()
        })
      );
      if (!consentimiento.success) {
        this.stateStore.patchState({
          cargando: false,
          errorMensaje: consentimiento.mensaje || 'No fue posible registrar tu autorización.'
        });
        return;
      }

      this.stateStore.patchState({
        cargando: false,
        cedulaHabeasDataAceptada: cedula,
        errorMensaje: null
      });
    } catch (err: unknown) {
      const parsed = parsearErrorTramite(err, 'No fue posible registrar tu autorización. Inténtalo nuevamente.');
      this.coreLogger.logSafeError('TramiteRegistroOtpService.aceptarHabeasData fallo');
      this.stateStore.patchState({ cargando: false, errorMensaje: parsed.message });
    }
  }

  limpiarAceptacionHabeasData(): void {
    this.stateStore.patchState({ cedulaHabeasDataAceptada: null, errorMensaje: null });
  }

  async verificarSolicitudOtp(payload: {
    cedula: string;
    placa: string;
    celular: string;
    codigo: string;
  }): Promise<void> {
    const datos = normalizarOtpInput(payload);
    this.stateStore.patchState({
      cargando: true,
      errorMensaje: null,
      erroresCampo: {},
      intentosRestantesOtp: null
    });
    try {
      await this.verificarOtpEnBackend(datos);
    } catch (err: unknown) {
      this.manejarErrorVerificacionOtp(err);
    }
  }

  private async verificarOtpEnBackend(datos: {
    cedula: string;
    placa: string;
    celular: string;
    codigo: string;
  }): Promise<void> {
    const meta = await this.devicePlatform.getDeviceMetadata();
    const res = await firstValueFrom(
      this.tramiteApi.verificarRegistro({
        ...datos,
        dispositivoId: meta.dispositivo_id,
        plataforma: meta.plataforma,
        versionApp: meta.version_app,
        pushToken: meta.push_token
      })
    );
    this.sessionStore.setAldiaRegistroSession(res, datos.cedula, datos.placa);
    this.stateStore.patchState({
      cargando: false,
      subpasoOtp: 'CONDICIONES',
      errorMensaje: null,
      documentoCondicionesGenerales: null,
      cargandoCondicionesGenerales: false,
      errorCondicionesGenerales: null,
      aceptandoCondicionesGenerales: false,
      aceptaCondicionesGenerales: false,
      condicionesGeneralesAceptadas: false
    });
    await this.cargarCondicionesGenerales();
  }

  private manejarErrorVerificacionOtp(error: unknown): void {
    const parsed = parsearErrorTramite(error, 'Código incorrecto o expirado.');
    this.coreLogger.logSafeError('TramiteRegistroOtpService.verificarSolicitudOtp fallo');
    const subpasoOtp = parsed.code === 'CODIGO_BLOQUEADO'
      ? 'SOLICITUD'
      : this.stateStore.snapshot.subpasoOtp;
    this.stateStore.patchState({
      cargando: false,
      errorMensaje: parsed.message,
      erroresCampo: parsed.erroresCampo,
      intentosRestantesOtp: parsed.intentosRestantes ?? null,
      subpasoOtp
    });
  }
}
