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
});
