import { TestBed } from '@angular/core/testing';
import { VerificarCodigoData } from '@core/models/auth-conductor.model';
import { VerificarRegistroResult } from '@core/models/tramite-registro.model';
import { StorageService } from '@core/services/storage.service';
import { SessionStore } from './session.store';

describe('SessionStore (sesión REGISTRO en memoria y aislamiento)', () => {
  let store: SessionStore;
  let storageService: StorageService;
  let setSpy: jasmine.Spy;

  const FICTITIOUS_CONDUCTOR_NAME = 'CONDUCTOR FICTICIO PRUEBA';
  const FICTITIOUS_CEDULA = '0000000001';
  const FICTITIOUS_PLACA = 'AAA000';
  const FICTITIOUS_PLACA_RAW = 'aaa 000';
  const FICTITIOUS_ACCESS_TOKEN = 'dummy-test-access-token';
  const FICTITIOUS_REFRESH_TOKEN = 'dummy-test-refresh-token';
  const FICTITIOUS_ROTATED_ACCESS_TOKEN = 'dummy-test-rotated-access-token';
  const FICTITIOUS_ROTATED_REFRESH_TOKEN = 'dummy-test-rotated-refresh-token';
  const FICTITIOUS_LEGACY_TOKEN = 'dummy-test-legacy-token';
  const FICTITIOUS_LEGACY_CONDUCTOR = '0000000002';
  const FICTITIOUS_LEGACY_PLACA = 'ZZZ999';
  const FICTITIOUS_LEGACY_3SL = 'dummy-test-3sl-token';

  const futureIso = (minutes: number): string => new Date(Date.now() + minutes * 60_000).toISOString();

  const buildRegistroResult = (): VerificarRegistroResult => ({
    accessToken: FICTITIOUS_ACCESS_TOKEN,
    tokenType: 'Bearer',
    expiraAt: futureIso(15),
    refreshToken: FICTITIOUS_REFRESH_TOKEN,
    refreshExpiraAt: futureIso(120),
    sesionId: 77,
    estado: 'REGISTRO',
    tramiteId: 45
  });

  beforeEach(() => {
    localStorage.clear();

    TestBed.configureTestingModule({
      providers: [StorageService, SessionStore]
    });

    storageService = TestBed.inject(StorageService);
    setSpy = spyOn(storageService, 'set').and.callThrough();
    store = TestBed.inject(SessionStore);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('setAldiaRegistroSession debe guardar en memoria, limpiar claves operativas y preservar token_3sl', () => {
    localStorage.setItem('token', FICTITIOUS_LEGACY_TOKEN);
    localStorage.setItem('conductor', FICTITIOUS_LEGACY_CONDUCTOR);
    localStorage.setItem('placa', FICTITIOUS_LEGACY_PLACA);
    localStorage.setItem('aldia_access_token', 'dummy-old-access');
    localStorage.setItem('aldia_tramite_id', '12');
    localStorage.setItem('token_3sl', FICTITIOUS_LEGACY_3SL);

    store.setAldiaRegistroSession(buildRegistroResult(), FICTITIOUS_CEDULA, FICTITIOUS_PLACA_RAW);

    expect(store.hasAldiaSession()).toBeTrue();
    expect(store.isSessionValid()).toBeTrue();
    expect(store.isRegistroSession()).toBeTrue();
    expect(store.isActiveConductorSession()).toBeFalse();

    expect(store.snapshot.cedula).toBe(FICTITIOUS_CEDULA);
    expect(store.snapshot.placa).toBe(FICTITIOUS_PLACA);
    expect(store.snapshot.tramiteId).toBe(45);
    expect(store.accessToken).toBe(FICTITIOUS_ACCESS_TOKEN);
    expect(store.refreshToken).toBe(FICTITIOUS_REFRESH_TOKEN);

    expect(setSpy).not.toHaveBeenCalled();
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('conductor')).toBeNull();
    expect(localStorage.getItem('placa')).toBeNull();
    expect(localStorage.getItem('aldia_access_token')).toBeNull();
    expect(localStorage.getItem('aldia_tramite_id')).toBeNull();
    expect(localStorage.getItem('token_3sl')).toBe(FICTITIOUS_LEGACY_3SL);
    expect(store.getLegacy3slToken()).toBe(FICTITIOUS_LEGACY_3SL);
    expect(localStorage.length).toBe(1);
  });

  it('updateRotatedTokens durante sesión REGISTRO debe actualizar tokens en memoria sin escribir en localStorage', () => {
    store.setAldiaRegistroSession(buildRegistroResult(), FICTITIOUS_CEDULA, FICTITIOUS_PLACA);

    const newExp = futureIso(20);
    const newRefExp = futureIso(240);
    store.updateRotatedTokens(FICTITIOUS_ROTATED_ACCESS_TOKEN, newExp, FICTITIOUS_ROTATED_REFRESH_TOKEN, newRefExp);

    expect(store.accessToken).toBe(FICTITIOUS_ROTATED_ACCESS_TOKEN);
    expect(store.refreshToken).toBe(FICTITIOUS_ROTATED_REFRESH_TOKEN);
    expect(store.isRegistroSession()).toBeTrue();
    expect(setSpy).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
  });

  it('clearRegistroSession debe limpiar la sesión temporal en memoria preservando token_3sl y sin tocar localStorage', () => {
    localStorage.setItem('token_3sl', FICTITIOUS_LEGACY_3SL);
    store.setAldiaRegistroSession(buildRegistroResult(), FICTITIOUS_CEDULA, FICTITIOUS_PLACA);

    expect(store.hasAldiaSession()).toBeTrue();
    expect(store.isRegistroSession()).toBeTrue();

    store.clearRegistroSession();

    expect(store.hasAldiaSession()).toBeFalse();
    expect(store.isSessionValid()).toBeFalse();
    expect(store.isRegistroSession()).toBeFalse();
    expect(store.isActiveConductorSession()).toBeFalse();
    expect(store.snapshot).toEqual({
      accessToken: null,
      refreshToken: null,
      expiraAt: null,
      refreshExpiraAt: null,
      sesionId: null,
      cedula: null,
      placa: null,
      nombreConductor: null,
      estado: null,
      tramiteId: null
    });
    expect(localStorage.getItem('token_3sl')).toBe(FICTITIOUS_LEGACY_3SL);
    expect(setSpy).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(1);
  });

  it('setAldiaSession debe persistir en localStorage el estado ACTIVA y claves operativas sin divergencia y sobrevivir a recarga', () => {
    const loginData: VerificarCodigoData = {
      access_token: FICTITIOUS_ACCESS_TOKEN,
      token_type: 'Bearer',
      expira_at: futureIso(60),
      refresh_token: FICTITIOUS_REFRESH_TOKEN,
      refresh_expira_at: futureIso(360),
      sesion_id: 88,
      conductor: { nombre: FICTITIOUS_CONDUCTOR_NAME, placa: FICTITIOUS_PLACA }
    };

    store.setAldiaSession(loginData, FICTITIOUS_CEDULA, FICTITIOUS_PLACA_RAW);

    expect(store.hasAldiaSession()).toBeTrue();
    expect(store.isSessionValid()).toBeTrue();
    expect(store.isRegistroSession()).toBeFalse();
    expect(store.isActiveConductorSession()).toBeTrue();

    expect(localStorage.getItem('aldia_estado')).toBe('ACTIVA');
    expect(localStorage.getItem('aldia_access_token')).toBe(FICTITIOUS_ACCESS_TOKEN);
    expect(localStorage.getItem('aldia_refresh_token')).toBe(FICTITIOUS_REFRESH_TOKEN);
    expect(localStorage.getItem('aldia_sesion_id')).toBe('88');
    expect(localStorage.getItem('token')).toBe(FICTITIOUS_ACCESS_TOKEN);
    expect(localStorage.getItem('conductor')).toBe(FICTITIOUS_CEDULA);
    expect(localStorage.getItem('placa')).toBe(FICTITIOUS_PLACA);
    expect(localStorage.getItem('aldia_conductor_nombre')).toBe(FICTITIOUS_CONDUCTOR_NAME);
    expect(localStorage.getItem('aldia_tramite_id')).toBeNull();

    const reloadedStore = new SessionStore(storageService);

    expect(reloadedStore.isActiveConductorSession()).toBeTrue();
    expect(reloadedStore.isSessionValid()).toBeTrue();
    expect(reloadedStore.accessToken).toBe(FICTITIOUS_ACCESS_TOKEN);
    expect(reloadedStore.refreshToken).toBe(FICTITIOUS_REFRESH_TOKEN);
    expect(reloadedStore.snapshot.cedula).toBe(FICTITIOUS_CEDULA);
    expect(reloadedStore.snapshot.placa).toBe(FICTITIOUS_PLACA);
    expect(reloadedStore.snapshot.nombreConductor).toBe(FICTITIOUS_CONDUCTOR_NAME);
    expect(reloadedStore.snapshot.estado).toBe('ACTIVA');
    expect(reloadedStore.snapshot.tramiteId).toBeNull();
  });

  it('clearSession debe limpiar memoria y todas las claves persistidas, incluyendo token_3sl', () => {
    localStorage.setItem('token_3sl', FICTITIOUS_LEGACY_3SL);
    store.setAldiaRegistroSession(buildRegistroResult(), FICTITIOUS_CEDULA, FICTITIOUS_PLACA);

    store.clearSession();

    expect(store.hasAldiaSession()).toBeFalse();
    expect(store.isSessionValid()).toBeFalse();
    expect(store.isRegistroSession()).toBeFalse();
    expect(store.isActiveConductorSession()).toBeFalse();
    expect(localStorage.getItem('token_3sl')).toBeNull();
    expect(localStorage.length).toBe(0);
    expect(store.snapshot).toEqual({
      accessToken: null,
      refreshToken: null,
      expiraAt: null,
      refreshExpiraAt: null,
      sesionId: null,
      cedula: null,
      placa: null,
      nombreConductor: null,
      estado: null,
      tramiteId: null
    });
  });

  describe('getCedulaConductor y getPlacaActiva', () => {
    it('sin sesión Aldia leen las claves heredadas de 3SL, sin comillas y la placa en mayúsculas', () => {
      localStorage.setItem('conductor', `"${FICTITIOUS_LEGACY_CONDUCTOR}"`);
      localStorage.setItem('placa', '"zzz999"');

      expect(store.getCedulaConductor()).toBe(FICTITIOUS_LEGACY_CONDUCTOR);
      expect(store.getPlacaActiva()).toBe(FICTITIOUS_LEGACY_PLACA);
    });

    it('con sesión Aldia usan la cédula y la placa de la sesión', () => {
      localStorage.setItem('conductor', FICTITIOUS_LEGACY_CONDUCTOR);
      localStorage.setItem('placa', FICTITIOUS_LEGACY_PLACA);

      store.setAldiaRegistroSession(buildRegistroResult(), FICTITIOUS_CEDULA, FICTITIOUS_PLACA_RAW);

      expect(store.getCedulaConductor()).toBe(FICTITIOUS_CEDULA);
      expect(store.getPlacaActiva()).toBe(FICTITIOUS_PLACA);
    });

    it('devuelven cadena vacía si no hay datos', () => {
      expect(store.getCedulaConductor()).toBe('');
      expect(store.getPlacaActiva()).toBe('');
    });
  });

  describe('actualizarPlacaActiva', () => {
    const datosActiva = (): VerificarCodigoData => ({
      access_token: FICTITIOUS_ACCESS_TOKEN,
      token_type: 'Bearer',
      expira_at: futureIso(60),
      refresh_token: FICTITIOUS_REFRESH_TOKEN,
      refresh_expira_at: futureIso(360),
      sesion_id: 88,
      conductor: { nombre: FICTITIOUS_CONDUCTOR_NAME, placa: FICTITIOUS_PLACA }
    });

    it('cambia solo la placa y la sesión sigue abierta', () => {
      store.setAldiaSession(datosActiva(), FICTITIOUS_CEDULA, FICTITIOUS_PLACA_RAW);

      store.actualizarPlacaActiva('zzz-999');

      expect(store.getPlacaActiva()).toBe('ZZZ999');
      expect(localStorage.getItem('placa')).toBe('ZZZ999');
      expect(store.accessToken).toBe(FICTITIOUS_ACCESS_TOKEN);
      expect(store.isActiveConductorSession()).toBeTrue();
      expect(new SessionStore(storageService).getPlacaActiva()).toBe('ZZZ999');
    });

    it('no hace nada en una sesión de registro', () => {
      store.setAldiaRegistroSession(buildRegistroResult(), FICTITIOUS_CEDULA, FICTITIOUS_PLACA_RAW);

      store.actualizarPlacaActiva('ZZZ999');

      expect(store.getPlacaActiva()).toBe(FICTITIOUS_PLACA);
      expect(localStorage.getItem('placa')).toBeNull();
    });
  });
});
