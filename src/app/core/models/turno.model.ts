export interface Turno {
  placa: string;
  ciudad_origen: string;
  ciudad_destino1: string;
  ciudad_destino2: string;
  ciudad_destino3: string;
  desacorasado: 'SI' | 'NO' | boolean | string;
  estado_trailer: string;
  nuevo: boolean | string;
}

export interface TurnoDetalle {
  id?: number;
  placa: string;
  origen_nombre: string;
  destino1?: string;
  destino2?: string;
  destino3?: string;
  posicionDestino1?: number | string;
  posicionDestino2?: number | string;
  posicionDestino3?: number | string;
  fechaEnturnamiento?: string;
  estado?: string;
  tiemporestante?: string;
  tiporemolque?: string;
  vacio?: string;
}

export interface TurnoActivo {
  id: number | string | null;
  placa: string;
  origen: string;
  destinos: [string, string, string];
  viajaVacio: 'SI' | 'NO';
  tipoRemolque: 'CONTENEDOR' | 'PLANCHA' | '';
}

export interface TurnoInicioResumen {
  turno: TurnoActivo;
  posicionesDestino: [number | string | null, number | string | null, number | string | null];
  tiempoRestante: string | null;
}

export type ResultadoCargaTurnoInicio =
  | { estado: 'activo'; resumen: TurnoInicioResumen }
  | { estado: 'sin-turno' }
  | { estado: 'incompleto' }
  | { estado: 'sin-cambio' };

export interface TurnoResponse {
  code: '200' | '204' | 'QUEUED' | string;
  data: TurnoDetalle | null;
  message?: string;
}

export interface TurnoCreateResponse {
  code?: string | number;
  data?: string;
  message?: string;
  offline?: boolean;
}

export interface ZonaGpsResponse {
  status?: boolean;
  data?: {
    ciudad_oigen_final?: string;
    nombre?: string;
  } | null;
}

export interface RegionalOrigenRequest {
  latitud: number;
  longitud: number;
}

export interface RegionalOrigenData {
  cddid: number;
  nombre: string;
}

export interface RegionalOrigenResponse {
  success: boolean;
  data?: RegionalOrigenData;
  error?: string;
  message?: string;
}

export interface RegionalItem {
  nombre: string;
}

export type SelectorContext = 'home' | 'turnos';

export interface DestinoSlot {
  index: number;
  label: string; // "1° Preferencia", "2° Preferencia", "3° Preferencia"
  prioridad: number; // 1, 2, 3
  regional: string | null;
}

export interface RegionalListItem {
  nombre: string;
  seleccionada: boolean;
  prioridad: number | null; // 1, 2, 3 o null
  bloqueada: boolean; // true si ya hay 3 elegidas y esta no está seleccionada
}

export interface TurnoWizardState {
  origen: string | null;
  turnoActivo: TurnoActivo | null;
  isLoadingGps: boolean;
  errorGps: string | null;
  destinos: string[]; // Máximo 3
  viajaVacio: 'SI' | 'NO';
  tipoRemolque: 'CONTENEDOR' | 'PLANCHA' | '';
  esArticulado: boolean;
  filtroBusqueda: string;
  filtroOrigen: string;
  isSubmitting: boolean;
  modalEnturnamientoOpen: boolean;
  modalSelectorDestinosOpen: boolean;
  modalSelectorOrigenOpen: boolean;
  selectorContext: SelectorContext;
  regionalesCatalogo: RegionalItem[];
}

export interface TurnoSubmitResult {
  success: boolean;
  message: string;
  data?: unknown;
}
