import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { useCarrito } from "../hooks/useCarrito";
import { ItemPanelCarrito } from "./ItemPanelCarrito";
import { formatearPrecio } from "../../../shared/utils/formatearPrecio";
import { ModalConfirmacion } from "../../../shared/components/molecules/ModalConfirmacion";
import "./PanelCarrito.css";

/**
 * Panel lateral del carrito (offcanvas de Bootstrap controlado por React, sin su JS).
 * Lista los productos con su cantidad, el subtotal y los botones para seguir con la compra.
 * Se cierra con la ×, con Escape o haciendo clic fuera del panel.
 * @returns {JSX.Element | null}
 */
export function PanelCarrito() {
  const {
    items,
    cantidad,
    subtotal,
    cambiarCantidad,
    quitar,
    vaciar,
    panelAbierto,
    cerrarPanel,
  } = useCarrito();
  const [confirmarVaciar, setConfirmarVaciar] = useState(false);
  const idTitulo = useId();
  const botonCerrar = useRef(null);

  useEffect(() => {
    if (!panelAbierto) return;

    function cerrarConEscape(e) {
      // Con la confirmación de vaciar abierta, Escape cierra solo esa ventana.
      if (e.key === "Escape" && !confirmarVaciar) cerrarPanel();
    }

    document.addEventListener("keydown", cerrarConEscape);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", cerrarConEscape);
      document.body.style.overflow = "";
    };
  }, [panelAbierto, confirmarVaciar, cerrarPanel]);

  useEffect(() => {
    if (panelAbierto) botonCerrar.current?.focus();
  }, [panelAbierto]);

  if (!panelAbierto) return null;

  const vacio = items.length === 0;

  return createPortal(
    <>
      <aside
        className="offcanvas offcanvas-end show panel-carrito"
        role="dialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
      >
        <div className="offcanvas-header border-bottom">
          <h2 id={idTitulo} className="offcanvas-title fs-5 d-flex align-items-center gap-2">
            Tu carrito
            {!vacio && (
              <span className="badge rounded-pill bg-primary-subtle text-primary-emphasis fw-semibold">
                {cantidad} {cantidad === 1 ? "producto" : "productos"}
              </span>
            )}
          </h2>
          <button
            ref={botonCerrar}
            type="button"
            className="btn-close"
            aria-label="Cerrar carrito"
            onClick={cerrarPanel}
          />
        </div>

        <div className="offcanvas-body d-flex flex-column">
          {vacio ? (
            <div className="m-auto text-center">
              <span className="panel-carrito-vacio-icono" aria-hidden="true">
                <i className="bi bi-cart3" />
              </span>
              <p className="fw-semibold mt-3 mb-1">Tu carrito está vacío</p>
              <p className="small text-secondary mb-3">Agregá productos desde el catálogo.</p>
              <Link to="/catalogo" className="btn btn-primary" onClick={cerrarPanel}>
                Ver catálogo
              </Link>
            </div>
          ) : (
            <>
              <ul className="list-unstyled mb-3">
                {items.map((item) => (
                  <ItemPanelCarrito
                    key={item.id}
                    item={item}
                    onCambiarCantidad={cambiarCantidad}
                    onQuitar={quitar}
                    onIrAProducto={cerrarPanel}
                  />
                ))}
              </ul>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary panel-carrito-vaciar align-self-start"
                onClick={() => setConfirmarVaciar(true)}
              >
                <i className="bi bi-trash3 me-1" aria-hidden="true" />
                Vaciar carrito
              </button>
            </>
          )}
        </div>

        {!vacio && (
          <div className="panel-carrito-resumen">
            <div className="d-flex justify-content-between align-items-baseline mb-3">
              <span>
                <span className="fw-semibold">Subtotal</span>
                <span className="small text-secondary ms-1">
                  ({cantidad} {cantidad === 1 ? "unidad" : "unidades"})
                </span>
              </span>
              <span className="panel-carrito-total">{formatearPrecio(subtotal)}</span>
            </div>
            <Link
              to="/finalizar-compra"
              className="btn btn-primary btn-lg fw-semibold w-100"
              onClick={cerrarPanel}
            >
              Finalizar compra · {formatearPrecio(subtotal)}
            </Link>
            <button
              type="button"
              className="btn btn-link btn-sm w-100 mt-1 panel-carrito-seguir"
              onClick={cerrarPanel}
            >
              Seguir comprando
            </button>
          </div>
        )}
      </aside>
      <div className="offcanvas-backdrop fade show" onClick={cerrarPanel} />

      <ModalConfirmacion
        abierto={confirmarVaciar}
        titulo="Vaciar carrito"
        textoConfirmar="Vaciar"
        onConfirmar={() => {
          vaciar();
          setConfirmarVaciar(false);
        }}
        onCancelar={() => setConfirmarVaciar(false)}
      >
        ¿Querés quitar {cantidad === 1 ? "el producto" : `los ${cantidad} productos`} del carrito?
      </ModalConfirmacion>
    </>,
    document.body,
  );
}
