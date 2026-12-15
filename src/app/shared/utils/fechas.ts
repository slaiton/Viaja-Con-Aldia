const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

const FECHA_BACKEND = /^(\d{4})-(\d{2})-(\d{2})/;

/**
 * "2027-03-10" o "2027-03-10 10:00:00" → "10 mar 2027". Lee el texto en lugar de crear un Date para
 * que la zona horaria no corra el día. Devuelve null si no es una fecha.
 */
export function fechaCorta(valor: string | null | undefined): string | null {
  const partes = FECHA_BACKEND.exec(valor ?? '');
  const mes = partes ? MESES[Number(partes[2]) - 1] : undefined;
  return partes && mes ? `${Number(partes[3])} ${mes} ${partes[1]}` : null;
}
