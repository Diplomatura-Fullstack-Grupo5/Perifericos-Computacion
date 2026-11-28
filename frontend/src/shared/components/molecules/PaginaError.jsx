import { Link, useRouteError } from "react-router";
import { MensajeVacio } from "./MensajeVacio";

/**
 * Pantalla que muestra el router (`errorElement`) cuando una página falla al cargar o mostrarse,
 * en lugar del error técnico de React Router. El detalle queda en la consola para depurar.
 * @returns {JSX.Element}
 */
export function PaginaError() {
  const error = useRouteError();
  console.error(error);

  return (
    <div className="container">
      <MensajeVacio>
        Ocurrió un error al mostrar esta página. <Link to="/">Volver al inicio</Link>
      </MensajeVacio>
    </div>
  );
}
