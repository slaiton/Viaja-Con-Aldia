import { ConsentimientoMapper } from './consentimiento.mapper';

describe('ConsentimientoMapper', () => {
  it('debe convertir el aviso al modelo de dominio y normalizar contenido nulo', () => {
    const aviso = ConsentimientoMapper.mapDocumentoConsentimientoDto({
      success: true,
      data: {
        id: 8,
        codigo: 'HABEAS_DATA',
        nombre: 'Tratamiento de datos',
        contenido: null,
        version: 3
      }
    });

    expect(aviso).toEqual({
      id: 8,
      codigo: 'HABEAS_DATA',
      nombre: 'Tratamiento de datos',
      contenido: '',
      version: 3
    });
  });

  it('debe rechazar avisos con estructura incompleta', () => {
    expect(() =>
      ConsentimientoMapper.mapDocumentoConsentimientoDto({
        success: true
      })
    ).toThrowError('La respuesta del aviso de tratamiento de datos no es válida.');
  });

  it('debe mapear la respuesta de aceptación del backend al modelo de dominio', () => {
    const resultado = ConsentimientoMapper.mapAceptarConsentimientoDto({
      success: true,
      ya_existia: true,
      aceptacion_id: 24,
      mensaje: 'Autorización registrada.'
    });

    expect(resultado).toEqual({
      success: true,
      yaExistia: true,
      aceptacionId: 24,
      mensaje: 'Autorización registrada.'
    });
  });

  it('debe rechazar respuestas de aceptación incompletas', () => {
    expect(() =>
      ConsentimientoMapper.mapAceptarConsentimientoDto({
        success: true,
        ya_existia: false,
        aceptacion_id: 0,
        mensaje: null
      })
    ).toThrowError('La respuesta de aceptación de datos no es válida.');
  });
});
