/**
 * Arma la dirección de envío de un pedido en una línea, con los datos que tenga.
 * Ej: `{ address: "Av. Colón 1234", city: "Córdoba", province: "Córdoba", postalCode: "5000" }`
 * → "Av. Colón 1234, Córdoba, Córdoba (5000)".
 * @param {{ address?: string, city?: string, province?: string, postalCode?: string } | undefined} shipping
 * @returns {string} Vacío si el pedido no tiene datos de envío.
 */
export function formatearDireccionEnvio(shipping) {
  if (!shipping) return "";
  const lugar = [shipping.address, shipping.city, shipping.province].filter(Boolean).join(", ");
  return shipping.postalCode ? `${lugar} (${shipping.postalCode})` : lugar;
}
