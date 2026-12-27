import { useState } from "react";
import { MEDIOS_DE_PAGO } from "../services/pedidosService";
import { formatearPrecio } from "../../../shared/utils/formatearPrecio";

const FORMULARIO_VACIO = {
  name: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  province: "",
  postalCode: "",
  paymentMethod: "",
};

/**
 * Arma los valores iniciales del formulario. Con sesión iniciada, completa el nombre, el email, el
 * teléfono y la dirección de envío con los del perfil (en el perfil, la calle se llama `street`).
 * @param {{ name: string, email: string, phone?: string, shippingAddress?: { street?: string, city?: string, province?: string, postalCode?: string } } | null} usuario
 * @returns {typeof FORMULARIO_VACIO}
 */
function armarFormularioInicial(usuario) {
  const direccion = usuario?.shippingAddress ?? {};
  return {
    ...FORMULARIO_VACIO,
    name: usuario?.name ?? "",
    email: usuario?.email ?? "",
    phone: usuario?.phone ?? "",
    address: direccion.street ?? "",
    city: direccion.city ?? "",
    province: direccion.province ?? "",
    postalCode: direccion.postalCode ?? "",
  };
}

/**
 * Patrones de validación (atributo `pattern`, que el navegador aplica a todo el valor).
 * - `nombre`: letras de cualquier idioma, espacios, apóstrofos y guiones, con al menos una letra.
 * - `texto`: al menos un carácter que no sea espacio.
 * - `telefono`: de 8 a 15 dígitos, con un `+` opcional al principio y un espacio o guion entre dígitos.
 * - `codigoPostal`: 4 dígitos (1425) o el formato CPA (C1425ABC).
 */
const PATRONES = {
  nombre: String.raw`[\p{L}' \-]*\p{L}[\p{L}' \-]*`,
  texto: String.raw`.*\S.*`,
  telefono: String.raw`\+?[0-9](?:[ \-]?[0-9]){7,14}`,
  codigoPostal: "[0-9]{4}|[A-Za-z][0-9]{4}[A-Za-z]{3}",
};

/**
 * Formulario con los datos del comprador: contacto, envío y medio de pago.
 * Valida con la validación nativa del navegador y muestra los errores junto a cada campo
 * recién al intentar confirmar. Los largos máximos (`maxLength`) son los de las columnas de la
 * tabla `pedidos` en `backend/db/esquema.sql`: si cambian ahí, se cambian acá.
 * @param {object} props
 * @param {Parameters<typeof armarFormularioInicial>[0]} [props.usuario] Usuario con sesión iniciada:
 *   sus datos de contacto y de envío completan el formulario al abrirlo (se pueden cambiar).
 * @param {number} props.total Total del pedido, para mostrar junto al botón.
 * @param {boolean} [props.enviando] Deshabilita el botón mientras se guarda el pedido.
 * @param {(datos: typeof FORMULARIO_VACIO) => void} props.onConfirmar Recibe los datos sin espacios
 *   de más.
 * @returns {JSX.Element}
 */
export function FormularioComprador({ usuario = null, total, enviando = false, onConfirmar }) {
  const [formulario, setFormulario] = useState(() => armarFormularioInicial(usuario));
  const [validado, setValidado] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;
    setFormulario((prev) => ({ ...prev, [name]: value }));
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!e.currentTarget.checkValidity()) {
      setValidado(true);
      return;
    }

    const datos = Object.fromEntries(
      Object.entries(formulario).map(([clave, valor]) => [clave, valor.trim()]),
    );
    onConfirmar(datos);
  }

  return (
    <form className={`card card-body ${validado ? "was-validated" : ""}`} noValidate onSubmit={handleSubmit}>
      <p className="form-text mt-0">Todos los datos son obligatorios.</p>

      <fieldset className="row g-3 mb-4">
        <legend className="fs-5">Datos de contacto</legend>

        <div className="col-12">
          <label htmlFor="comprador-name" className="form-label">
            Nombre y apellido
          </label>
          <input
            id="comprador-name"
            name="name"
            type="text"
            className="form-control"
            autoComplete="name"
            required
            minLength={3}
            maxLength={100}
            pattern={PATRONES.nombre}
            value={formulario.name}
            onChange={handleChange}
          />
          <div className="invalid-feedback">
            Ingresá tu nombre y apellido, solo con letras (podés usar espacios, apóstrofos y guiones).
          </div>
        </div>

        <div className="col-md-6">
          <label htmlFor="comprador-email" className="form-label">
            Email
          </label>
          <input
            id="comprador-email"
            name="email"
            type="email"
            className="form-control"
            autoComplete="email"
            required
            maxLength={255}
            value={formulario.email}
            onChange={handleChange}
          />
          <div className="invalid-feedback">Ingresá un email válido, por ejemplo nombre@mail.com.</div>
        </div>

        <div className="col-md-6">
          <label htmlFor="comprador-phone" className="form-label">
            Teléfono
          </label>
          <input
            id="comprador-phone"
            name="phone"
            type="tel"
            className="form-control"
            autoComplete="tel"
            required
            pattern={PATRONES.telefono}
            maxLength={30}
            value={formulario.phone}
            onChange={handleChange}
          />
          <div className="invalid-feedback">
            Ingresá un teléfono de 8 a 15 dígitos (podés separarlos con espacios o guiones y empezar
            con +).
          </div>
        </div>
      </fieldset>

      <fieldset className="row g-3 mb-4">
        <legend className="fs-5">Envío</legend>

        <div className="col-12">
          <label htmlFor="comprador-address" className="form-label">
            Dirección
          </label>
          <input
            id="comprador-address"
            name="address"
            type="text"
            className="form-control"
            autoComplete="street-address"
            placeholder="Calle, número, piso y depto."
            required
            minLength={5}
            maxLength={150}
            pattern={PATRONES.texto}
            value={formulario.address}
            onChange={handleChange}
          />
          <div className="invalid-feedback">Ingresá la calle y el número.</div>
        </div>

        <div className="col-md-5">
          <label htmlFor="comprador-city" className="form-label">
            Ciudad
          </label>
          <input
            id="comprador-city"
            name="city"
            type="text"
            className="form-control"
            autoComplete="address-level2"
            required
            maxLength={100}
            pattern={PATRONES.texto}
            value={formulario.city}
            onChange={handleChange}
          />
          <div className="invalid-feedback">Ingresá la ciudad.</div>
        </div>

        <div className="col-md-4">
          <label htmlFor="comprador-province" className="form-label">
            Provincia
          </label>
          <input
            id="comprador-province"
            name="province"
            type="text"
            className="form-control"
            autoComplete="address-level1"
            required
            maxLength={100}
            pattern={PATRONES.nombre}
            value={formulario.province}
            onChange={handleChange}
          />
          <div className="invalid-feedback">Ingresá la provincia, solo con letras.</div>
        </div>

        <div className="col-md-3">
          <label htmlFor="comprador-postalCode" className="form-label">
            Código postal
          </label>
          <input
            id="comprador-postalCode"
            name="postalCode"
            type="text"
            className="form-control"
            autoComplete="postal-code"
            required
            pattern={PATRONES.codigoPostal}
            maxLength={8}
            value={formulario.postalCode}
            onChange={handleChange}
          />
          <div className="invalid-feedback">Usá 4 dígitos (1425) o el formato C1425ABC.</div>
        </div>
      </fieldset>

      <fieldset className="mb-4">
        <legend className="fs-5">Medio de pago</legend>
        {MEDIOS_DE_PAGO.map((medio, indice) => (
          <div key={medio} className="form-check">
            <input
              id={`comprador-pago-${indice}`}
              name="paymentMethod"
              type="radio"
              className="form-check-input"
              required
              value={medio}
              checked={formulario.paymentMethod === medio}
              onChange={handleChange}
            />
            <label htmlFor={`comprador-pago-${indice}`} className="form-check-label">
              {medio}
            </label>
            {indice === MEDIOS_DE_PAGO.length - 1 && (
              <div className="invalid-feedback">Elegí cómo vas a pagar.</div>
            )}
          </div>
        ))}
      </fieldset>

      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 border-top pt-3">
        <div>
          <span className="text-secondary me-2">Total</span>
          <span className="fs-4 fw-bold text-primary">{formatearPrecio(total)}</span>
        </div>
        <button type="submit" className="btn btn-primary btn-lg fw-semibold" disabled={enviando}>
          {enviando ? "Confirmando..." : "Confirmar pedido"}
        </button>
      </div>
    </form>
  );
}
