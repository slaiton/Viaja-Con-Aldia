import { PreguntaPreoperacional, PreguntaPreoperacionalRaw } from '@core/models/preoperacional.model';

/**
 * Ordena las preguntas por `subpreope_orden` ascendente y las mapea al modelo de dominio.
 */
export function mapearPreguntasPreoperacional(
  rawPreguntas: readonly PreguntaPreoperacionalRaw[]
): PreguntaPreoperacional[] {
  const ordenadas = [...rawPreguntas].sort(
    (a, b) => (a.subpreope_orden || 0) - (b.subpreope_orden || 0)
  );

  return ordenadas.map((item) => ({
    id: item.subpreope_codigo,
    texto: item.subpreope_nombre,
    descripcion: item.subpreope_descripcion || '',
    categoria: item.subpreope_categoria || 'General',
    opcional: String(item.subpreope_restrictivo).toUpperCase() === 'SI',
    orden: item.subpreope_orden || 0,
    crrid: item.crrid ?? null
  }));
}
