import { pedir } from "../../../api/cliente";
import { ENDPOINTS } from "../../../api/endpoints";
import { obtenerDefinicionesCategoria } from "../../catalogo";

/**
 * Obtiene varios productos por sus ids, en el mismo orden. Los ids que no existen se omiten.
 * Simula `GET /api/productos?ids=3,7,12`.
 * @param {number[]} ids
 * @returns {Promise<object[]>}
 */
export async function obtenerProductosPorIds(ids) {
  const data = await pedir(ENDPOINTS.productos);
  return ids
    .map((id) => data.find((product) => product.id === id))
    .filter(Boolean);
}

/**
 * Se queda con los productos de la misma categoría que el primero, para no mezclar categorías en
 * la comparación aunque alguno haya cambiado de categoría después de elegirse.
 * @param {object[]} productos En el orden en que se eligieron.
 * @returns {object[]}
 */
function soloMismaCategoria(productos) {
  const categoria = productos[0]?.category;
  return productos.filter((producto) => producto.category === categoria);
}

/**
 * Obtiene los productos elegidos que todavía se pueden comparar y las definiciones de specs de su
 * categoría real (no la guardada en la selección, que puede haber quedado vieja).
 * Simula `GET /api/comparar?ids=`.
 * @param {number[]} ids
 * @returns {Promise<[object[], Object<string, object>]>} Los productos y sus definiciones.
 */
export async function obtenerComparacion(ids) {
  const productos = soloMismaCategoria(await obtenerProductosPorIds(ids));
  if (productos.length === 0) return [productos, {}];
  return [productos, await obtenerDefinicionesCategoria(productos[0].category)];
}
