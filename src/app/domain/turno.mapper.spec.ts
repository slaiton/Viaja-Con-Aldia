import { TurnoActivo, TurnoWizardState } from '@core/models/turno.model';
import { TurnoMapper } from './turno.mapper';

describe('TurnoMapper', () => {
  const turnoActivo: TurnoActivo = {
    id: 42,
    placa: 'ABC123',
    origen: 'REGIONAL BOGOTA',
    destinos: ['REGIONAL CALI', 'REGIONAL MEDELLIN', 'REGIONAL PASTO'],
    viajaVacio: 'NO',
    tipoRemolque: 'PLANCHA'
  };

  function crearEstado(origen: string, turno: TurnoActivo | null): TurnoWizardState {
    return {
      origen,
      turnoActivo: turno,
      isLoadingGps: false,
      errorGps: null,
      destinos: [...turnoActivo.destinos],
      viajaVacio: 'NO',
      tipoRemolque: 'PLANCHA',
      esArticulado: true,
      filtroBusqueda: '',
      filtroOrigen: '',
      isSubmitting: false,
      modalEnturnamientoOpen: true,
      modalSelectorDestinosOpen: false,
      modalSelectorOrigenOpen: false,
      selectorContext: 'home',
      regionalesCatalogo: []
    };
  }

  it('mapea los datos reales del turno activo para hidratar el wizard', () => {
    const turno = TurnoMapper.mapearTurnoActivo({
      code: 200,
      data: {
        idturno: 42,
        placa: 'abc123',
        origen_nombre: 'REGIONAL BOGOTA',
        destino1: 'REGIONAL CALI',
        destino2: 'REGIONAL MEDELLIN',
        destino3: 'REGIONAL PASTO',
        tiporemolque: 'PLANCHA',
        vacio: 'NO'
      }
    });

    expect(turno).toEqual(turnoActivo);
  });

  it('envía nuevo=false si conserva el origen y nuevo=true si selecciona otro', () => {
    const mismoOrigen = TurnoMapper.construirTurnoPayload(
      crearEstado('BOGOTA', turnoActivo),
      'abc123'
    );
    const nuevoOrigen = TurnoMapper.construirTurnoPayload(
      crearEstado('REGIONAL CALI', turnoActivo),
      'abc123'
    );

    expect(mismoOrigen.nuevo).toBeFalse();
    expect(nuevoOrigen.nuevo).toBeTrue();
  });

  it('reconoce la confirmación del backend y rechaza su respuesta informativa code 200', () => {
    expect(TurnoMapper.esConfirmacionEnturnamiento({
      code: 200,
      data: 'La placa digitada ya se encuentra enturnada, se reenturna con el ID de turno 42'
    })).toBeTrue();

    expect(TurnoMapper.esConfirmacionEnturnamiento({
      code: 200,
      data: 'Vehiculo enturnado en la ciudad: BOGOTA'
    })).toBeFalse();
  });
});
