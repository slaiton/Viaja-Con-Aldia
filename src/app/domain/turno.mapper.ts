import {
  DestinoSlot,
  RegionalItem,
  RegionalListItem,
  ResultadoCargaTurnoInicio,
  TurnoActivo,
  TurnoCreateResponse,
  TurnoInicioResumen,
  Turno,
  TurnoWizardState
} from '@core/models/turno.model';

const RESPUESTA_ENTURNAMIENTO = {
  codigoConfirmado: '200',
  prefijoRespuestaInformativa: 'vehiculo enturnado en la ciudad:',
  prefijoCreacionConfirmada: 'vehiculo enturnado ',
  prefijoReenturnamientoConfirmado:
    'la placa digitada ya se encuentra enturnada, se reenturna con el id de turno '
} as const;

export const REGIONALES_ALDIA: RegionalItem[] = [
  { nombre: 'REGIONAL ARAUCA' },
  { nombre: 'REGIONAL ARMENIA' },
  { nombre: 'REGIONAL BARRANQUILLA' },
  { nombre: 'REGIONAL BOGOTA' },
  { nombre: 'REGIONAL BUCARAMANGA' },
  { nombre: 'REGIONAL BUENAVENTURA' },
  { nombre: 'REGIONAL CALI' },
  { nombre: 'REGIONAL CARTAGENA' },
  { nombre: 'REGIONAL CUCUTA' },
  { nombre: 'REGIONAL FLORENCIA' },
  { nombre: 'REGIONAL IBAGUE' },
  { nombre: 'REGIONAL IPIALES' },
  { nombre: 'REGIONAL MANIZALES' },
  { nombre: 'REGIONAL MEDELLIN' },
  { nombre: 'REGIONAL MONTERIA' },
  { nombre: 'REGIONAL NEIVA' },
  { nombre: 'REGIONAL PASTO' },
  { nombre: 'REGIONAL PEREIRA' },
  { nombre: 'REGIONAL PERU' },
  { nombre: 'REGIONAL POPAYAN' },
  { nombre: 'REGIONAL RIOHACHA' },
  { nombre: 'REGIONAL TUNJA' },
  { nombre: 'REGIONAL SANTA MARTA' },
  { nombre: 'REGIONAL VALLEDUPAR' }
];

export class TurnoMapper {
  private static esRegistro(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
  }

  private static leerTexto(record: Record<string, unknown>, ...keys: string[]): string {
    for (const key of keys) {
      const value = record[key];
      if (typeof value === 'string' && value.trim()) {
        return value.trim();
      }
      if (typeof value === 'number') {
        return String(value);
      }
      if (typeof value === 'boolean') {
        return value ? 'true' : 'false';
      }
    }
    return '';
  }

  static codigoRespuesta(response: unknown): string {
    if (!this.esRegistro(response)) {
      return '';
    }
    const code = response['code'];
    return typeof code === 'string' || typeof code === 'number' ? String(code) : '';
  }

  private static leerPosicion(
    record: Record<string, unknown>,
    key: string
  ): number | string | null {
    const value = record[key];
    if (typeof value === 'number') {
      return value;
    }
    return typeof value === 'string' && value.trim() ? value.trim() : null;
  }

  static mapearRespuestaTurnoInicio(response: unknown): ResultadoCargaTurnoInicio {
    const codigo = this.codigoRespuesta(response);
    if (codigo === '204') {
      return { estado: 'sin-turno' };
    }
    if (codigo !== '200') {
      return { estado: 'sin-cambio' };
    }

    if (!this.esRegistro(response)) {
      return { estado: 'incompleto' };
    }

    const data = response['data'];
    if (!this.esRegistro(data)) {
      return { estado: 'incompleto' };
    }

    const turno = this.mapearTurnoActivo(response);
    if (!turno) {
      return { estado: 'incompleto' };
    }

    const posicionesDestino: TurnoInicioResumen['posicionesDestino'] = [
      this.leerPosicion(data, 'posicionDestino1'),
      this.leerPosicion(data, 'posicionDestino2'),
      this.leerPosicion(data, 'posicionDestino3')
    ];

    return {
      estado: 'activo',
      resumen: {
        turno,
        posicionesDestino,
        tiempoRestante: this.leerTexto(data, 'tiemporestante') || null
      }
    };
  }

  static mapearTurnoActivo(response: unknown): TurnoActivo | null {
    if (!this.esRegistro(response) || this.codigoRespuesta(response) !== '200') {
      return null;
    }

    const data = response['data'];
    if (!this.esRegistro(data)) {
      return null;
    }

    const origen = this.leerTexto(data, 'origen_nombre', 'origen');
    const destino1 = this.leerTexto(data, 'destino1', 'ciudad_destino1');
    const destino2 = this.leerTexto(data, 'destino2', 'ciudad_destino2');
    const destino3 = this.leerTexto(data, 'destino3', 'ciudad_destino3');
    const valorVacio = this.leerTexto(data, 'vacio', 'desacorasado', 'ntrdescarrosado').toUpperCase();
    const viajaVacio = valorVacio === 'SI' || valorVacio === 'TRUE' || valorVacio === '1'
      ? 'SI'
      : valorVacio === 'NO' || valorVacio === 'FALSE' || valorVacio === '0'
        ? 'NO'
        : null;

    if (!origen || !viajaVacio) {
      return null;
    }

    const destinos: [string, string, string] = [
      destino1 || origen,
      destino2 || origen,
      destino3 || origen
    ];

    const rawId = data['idturno'] ?? data['idTurno'] ?? data['id'];
    const id = typeof rawId === 'number' || typeof rawId === 'string' ? rawId : null;
    const tipoRemolqueValor = this.leerTexto(data, 'tiporemolque', 'tipoRemolque', 'estado_trailer').toUpperCase();
    const tipoRemolque = tipoRemolqueValor === 'CONTENEDOR' || tipoRemolqueValor === 'PLANCHA'
      ? tipoRemolqueValor
      : '';

    return {
      id,
      placa: this.leerTexto(data, 'placa').toUpperCase(),
      origen,
      destinos,
      viajaVacio,
      tipoRemolque
    };
  }

  // PENDIENTE-BE-RESULTADO: Solicitar al backend un campo explícito para distinguir confirmación de respuesta informativa. Mientras tanto: se clasifica por code y prefijos normalizados del mensaje.
  // Registro: docs/ARQUITECTURA_APP_Y_FLUJOS.md, sección "Pendientes y brechas conocidas".
  static esConfirmacionEnturnamiento(response: TurnoCreateResponse): boolean {
    if (String(response.code ?? '') !== RESPUESTA_ENTURNAMIENTO.codigoConfirmado) {
      return false;
    }

    const mensaje = String(response.data || response.message || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();

    if (mensaje.startsWith(RESPUESTA_ENTURNAMIENTO.prefijoRespuestaInformativa)) {
      return false;
    }

    return mensaje.startsWith(RESPUESTA_ENTURNAMIENTO.prefijoCreacionConfirmada) ||
      mensaje.startsWith(RESPUESTA_ENTURNAMIENTO.prefijoReenturnamientoConfirmado);
  }

  static calcularSlotsDestinos(destinos: string[]): DestinoSlot[] {
    return [
      {
        index: 0,
        label: '1° Preferencia',
        prioridad: 1,
        regional: destinos[0] || null
      },
      {
        index: 1,
        label: '2° Preferencia',
        prioridad: 2,
        regional: destinos[1] || null
      },
      {
        index: 2,
        label: '3° Preferencia',
        prioridad: 3,
        regional: destinos[2] || null
      }
    ];
  }

  private static normalizarTextoBusqueda(texto: string): string {
    return (texto || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toUpperCase();
  }

  static filtrarRegionalesCalculadas(
    destinos: string[],
    query?: string,
    catalogo: RegionalItem[] = REGIONALES_ALDIA
  ): RegionalListItem[] {
    const q = this.normalizarTextoBusqueda(query || '');
    const cuposLlenos = destinos.length >= 3;
    const baseLista = catalogo.length > 0 ? catalogo : REGIONALES_ALDIA;

    return baseLista
      .filter(r => !q || this.normalizarTextoBusqueda(r.nombre).includes(q))
      .map(r => {
        const indexEnSeleccion = destinos.indexOf(r.nombre);
        const seleccionada = indexEnSeleccion !== -1;
        const prioridad = seleccionada ? indexEnSeleccion + 1 : null;
        const bloqueada = cuposLlenos && !seleccionada;

        return {
          nombre: r.nombre,
          seleccionada,
          prioridad,
          bloqueada
        };
      });
  }

  static filtrarRegionalesOrigen(
    query?: string,
    catalogo: RegionalItem[] = REGIONALES_ALDIA
  ): RegionalItem[] {
    const q = this.normalizarTextoBusqueda(query || '');
    const baseLista = catalogo.length > 0 ? catalogo : REGIONALES_ALDIA;
    return baseLista.filter(r => !q || this.normalizarTextoBusqueda(r.nombre).includes(q));
  }

  private static normalizarNombreCiudad(ciudad: string): string {
    return (ciudad || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f.,/#!$%^&*;:{}=\-_`~()]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/^REGIONAL\s+/i, '')
      .toLowerCase();
  }

  static normalizarCiudadOrigen(origen: string): string {
    return this.normalizarNombreCiudad(origen);
  }

  static normalizarCiudadDestino(destino: string): string {
    return this.normalizarNombreCiudad(destino);
  }

  static destinosCoinciden(destinosEnviados: readonly string[], destinosPersistidos: readonly string[]): boolean {
    return destinosEnviados.length === 3 &&
      destinosPersistidos.length === 3 &&
      destinosEnviados.every((destino, index) =>
        this.normalizarCiudadDestino(destino) === this.normalizarCiudadDestino(destinosPersistidos[index])
      );
  }

  static construirTurnoPayload(state: TurnoWizardState, placa: string): Turno {
    const origenActual = this.normalizarCiudadOrigen(state.origen || '');
    const origenActivo = state.turnoActivo
      ? this.normalizarCiudadOrigen(state.turnoActivo.origen)
      : '';

    return {
      placa: placa.toUpperCase().trim(),
      ciudad_origen: origenActual,
      ciudad_destino1: state.destinos[0] || '',
      ciudad_destino2: state.destinos[1] || '',
      ciudad_destino3: state.destinos[2] || '',
      desacorasado: state.viajaVacio,
      estado_trailer: state.tipoRemolque || 'null',
      nuevo: !!origenActivo && !!origenActual && origenActual !== origenActivo
    };
  }
}

