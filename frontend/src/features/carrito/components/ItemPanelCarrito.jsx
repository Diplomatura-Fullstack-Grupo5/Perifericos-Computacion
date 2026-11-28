import { useState } from "react";
import { Link } from "react-router";
import { formatearPrecio } from "../../../shared/utils/formatearPrecio";

/**
 * Un producto dentro del panel del carrito: miniatura, nombre, total de la línea, selector de
 * cantidad y botón para quitarlo.
 * @param {object} props
 * @param {import("../hooks/useCarrito").ItemCarrito} props.item
 * @param {(id: number, cantidad: number) => void} props.onCambiarCantidad
 * @param {(id: number) => void} props.onQuitar
 * @param {() => void} props.onIrAProducto Se llama al tocar el nombre o la imagen (para cerrar el panel).
 * @returns {JSX.Element}
 */
export function ItemPanelCarrito({ item, onCambiarCantidad, onQuitar, onIrAProducto }) {
  const { id, name, price, image, stock, quantity } = item;
  const [imageFailed, setImageFailed] = useState(false);
  const llegoAlStock = quantity >= stock;

  return (
    <li className="panel-carrito-item">
      <Link
        to={`/producto/${id}`}
        className="panel-carrito-miniatura"
        onClick={onIrAProducto}
        tabIndex={-1}
        aria-hidden="true"
      >
        {image && !imageFailed ? (
          <img src={image} alt="" onError={() => setImageFailed(true)} />
        ) : (
          <i className="bi bi-image text-secondary fs-4" />
        )}
      </Link>

      <div className="panel-carrito-detalle">
        <div className="d-flex justify-content-between align-items-start gap-2">
          <Link to={`/producto/${id}`} className="panel-carrito-nombre" onClick={onIrAProducto}>
            {name}
          </Link>
          <div className="text-end flex-shrink-0">
            <p className="fw-bold mb-0">{formatearPrecio(price * quantity)}</p>
            {quantity > 1 && (
              <p className="small text-secondary mb-0">
                {quantity} × {formatearPrecio(price)}
              </p>
            )}
          </div>
        </div>

        <div className="d-flex justify-content-between align-items-center mt-2">
          <div
            className="d-inline-flex align-items-center border rounded-pill p-1"
            role="group"
            aria-label={`Cantidad de ${name}`}
          >
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary border-0 rounded-circle panel-carrito-cantidad-boton"
              aria-label={`Restar una unidad de ${name}`}
              disabled={quantity <= 1}
              onClick={() => onCambiarCantidad(id, quantity - 1)}
            >
              <i className="bi bi-dash" aria-hidden="true" />
            </button>
            <span className="fw-semibold text-center panel-carrito-cantidad-valor" aria-live="polite">
              {quantity}
            </span>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary border-0 rounded-circle panel-carrito-cantidad-boton"
              aria-label={`Sumar una unidad de ${name}`}
              disabled={llegoAlStock}
              onClick={() => onCambiarCantidad(id, quantity + 1)}
            >
              <i className="bi bi-plus" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            className="btn btn-sm btn-link text-decoration-none panel-carrito-quitar"
            aria-label={`Quitar ${name} del carrito`}
            onClick={() => onQuitar(id)}
          >
            Quitar
          </button>
        </div>

        {llegoAlStock && (
          <p className="small text-secondary mt-1 mb-0">
            {stock === 1 ? "Única unidad disponible" : `Máximo disponible: ${stock} unidades`}
          </p>
        )}
      </div>
    </li>
  );
}
