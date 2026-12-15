/** Minúsculas y sin tildes, para comparar lo que escribe el conductor con un catálogo. */
export function normalizarTexto(valor: string | null | undefined): string {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();
}

/** Filtra opciones cuyo nombre contiene la búsqueda, sin importar tildes ni mayúsculas. */
export function filtrarPorNombre<T extends { nombre: string }>(
  opciones: readonly T[],
  busqueda: string | null | undefined,
): T[] {
  const termino = normalizarTexto(busqueda);
  if (!termino) {
    return [...opciones];
  }
  return opciones.filter((opcion) => normalizarTexto(opcion.nombre).includes(termino));
}
