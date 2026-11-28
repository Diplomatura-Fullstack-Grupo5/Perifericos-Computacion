/**
 * Elige el mensaje a mostrarle al usuario cuando falla una acción.
 * Los errores de las reglas de negocio (un `Error` común sin `status`, ej. "El precio tiene que
 * ser un número entero mayor a 0.") ya traen un mensaje pensado para el usuario. Los del servidor
 * (con `status` HTTP), los de red (`TypeError` de fetch) y cualquier otro son técnicos: para esos
 * se muestra el mensaje genérico.
 * @param {unknown} err El error capturado.
 * @param {string} generico Mensaje para los errores técnicos.
 * @returns {string}
 */
export function mensajeDeError(err, generico) {
  const esDeNegocio = err instanceof Error && err.name === "Error" && err.status === undefined;
  return esDeNegocio ? err.message : generico;
}
