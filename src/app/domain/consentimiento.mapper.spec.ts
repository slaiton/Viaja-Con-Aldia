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
      ConsentimientoMapper.mapDocumentoConsentimientoDto(null)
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
      ConsentimientoMapper.mapAceptarConsentimientoDto(null)
    ).toThrowError('La respuesta de aceptación de datos no es válida.');
  });

  it('debe mapear Términos y Condiciones con su código propio', () => {
    const documento = ConsentimientoMapper.mapDocumentoCondicionesGeneralesDto({
      success: true,
      data: {
        id: 9,
        codigo: 'TERMINOS_CONDICIONES',
        nombre: 'Términos y Condiciones',
        contenido: 'Contenido vigente',
        version: 2
      }
    });

    expect(documento.codigo).toBe('TERMINOS_CONDICIONES');
    expect(documento.contenido).toBe('Contenido vigente');
  });

  it('debe rechazar una respuesta vacía de Términos y Condiciones', () => {
    expect(() =>
      ConsentimientoMapper.mapDocumentoCondicionesGeneralesDto({
        success: true,
        data: null as unknown as { id: number; codigo: string; nombre: string; contenido: string | null; version: number }
      })
    ).toThrowError('La respuesta de los Términos y Condiciones no es válida.');
  });

  it('debe rechazar documentos que no tengan el código de Términos y Condiciones', () => {
    expect(() =>
      ConsentimientoMapper.mapDocumentoCondicionesGeneralesDto({
        success: true,
        data: {
          id: 9,
          codigo: 'HABEAS_DATA',
          nombre: 'Términos y Condiciones',
          contenido: 'Contenido vigente',
          version: 2
        }
      })
    ).toThrowError('La respuesta de los Términos y Condiciones no es válida.');
  });
});
