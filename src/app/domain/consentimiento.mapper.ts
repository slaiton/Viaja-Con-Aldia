import {
  AceptarConsentimientoResult,
  DocumentoConsentimiento,
  CODIGO_HABEAS_DATA,
  CODIGO_TERMINOS_CONDICIONES,
} from './consentimiento.model';
import {
  AceptarConsentimientoResponseDto,
  DocumentoConsentimientoDto
} from './consentimiento.dto';

export class ConsentimientoMapper {
  static mapDocumentoConsentimientoDto(
    dto: DocumentoConsentimientoDto | null
  ): DocumentoConsentimiento {
    const respuesta = asRecord(dto);
    const data = asRecord(respuesta?.['data']);
    const contenido = data?.['contenido'];
    if (
      respuesta?.['success'] !== true ||
      typeof data?.['id'] !== 'number' ||
      data['codigo'] !== CODIGO_HABEAS_DATA ||
      typeof data['nombre'] !== 'string' ||
      (contenido !== null && typeof contenido !== 'string') ||
      typeof data['version'] !== 'number'
    ) {
      throw new Error('La respuesta del aviso de tratamiento de datos no es válida.');
    }

    return {
      id: data['id'],
      codigo: CODIGO_HABEAS_DATA,
      nombre: data['nombre'],
      contenido: contenido ?? '',
      version: data['version'],
    };
  }

  static mapAceptarConsentimientoDto(
    dto: AceptarConsentimientoResponseDto | null
  ): AceptarConsentimientoResult {
    const respuesta = asRecord(dto);
    if (
      typeof respuesta?.['success'] !== 'boolean' ||
      typeof respuesta['ya_existia'] !== 'boolean' ||
      typeof respuesta['aceptacion_id'] !== 'number' ||
      typeof respuesta['mensaje'] !== 'string'
    ) {
      throw new Error('La respuesta de aceptación de datos no es válida.');
    }

    return {
      success: respuesta['success'],
      yaExistia: respuesta['ya_existia'],
      aceptacionId: respuesta['aceptacion_id'],
      mensaje: respuesta['mensaje'],
    };
  }

  static mapDocumentoCondicionesGeneralesDto(
    dto: DocumentoConsentimientoDto | null
  ): DocumentoConsentimiento {
    const respuesta = asRecord(dto);
    const data = asRecord(respuesta?.['data']);
    const contenido = data?.['contenido'];
    if (
      respuesta?.['success'] !== true ||
      typeof data?.['id'] !== 'number' ||
      data['codigo'] !== CODIGO_TERMINOS_CONDICIONES ||
      typeof data['nombre'] !== 'string' ||
      (contenido !== null && typeof contenido !== 'string') ||
      typeof data['version'] !== 'number'
    ) {
      throw new Error('La respuesta de los Términos y Condiciones no es válida.');
    }

    return {
      id: data['id'],
      codigo: CODIGO_TERMINOS_CONDICIONES,
      nombre: data['nombre'],
      contenido: contenido ?? '',
      version: data['version'],
    };
  }

  static mapAceptarCondicionesGeneralesDto(
    dto: AceptarConsentimientoResponseDto | null
  ): AceptarConsentimientoResult {
    const resultado = ConsentimientoMapper.mapAceptarConsentimientoDto(dto);
    if (!resultado.success) {
      throw new Error('El backend no confirmó la aceptación de los Términos y Condiciones.');
    }
    return resultado;
  }
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object'
    ? value as Record<string, unknown>
    : null;
}
