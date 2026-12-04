import {
  AceptarConsentimientoResult,
  DocumentoConsentimiento,
  CODIGO_HABEAS_DATA,
} from './consentimiento.model';

import {
  AceptarConsentimientoResponseDto,
  DocumentoConsentimientoDto,
} from './consentimiento.dto';

export class ConsentimientoMapper {
  static mapDocumentoConsentimientoDto(
    dto: DocumentoConsentimientoDto,
  ): DocumentoConsentimiento {
    return {
      id: dto.data.id,
      codigo: CODIGO_HABEAS_DATA,
      nombre: dto.data.nombre,
      contenido: dto.data.contenido ?? '',
      version: dto.data.version,
    };
  }

  static mapAceptarConsentimientoDto(
    dto: AceptarConsentimientoResponseDto,
  ): AceptarConsentimientoResult {
    return {
      success: dto.success,
      yaExistia: dto.ya_existia,
      aceptacionId: dto.aceptacion_id,
      mensaje: dto.mensaje,
    };
  }
}
