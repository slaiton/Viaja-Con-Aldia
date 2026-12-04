import {
  AceptarConsentimientoResult,
  DocumentoConsentimiento,
  CODIGO_HABEAS_DATA,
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
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object'
    ? value as Record<string, unknown>
    : null;
}
