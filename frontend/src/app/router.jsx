import { createBrowserRouter, redirect } from "react-router";
import { LayoutPublico } from "./layouts/LayoutPublico";
import { LayoutPrivado } from "./layouts/LayoutPrivado";
import { InicioPage } from "../features/inicio";
import { CatalogoPage, obtenerDefinicionesSpecs } from "../features/catalogo";
import { InicioSesionPage, MiCuentaPage, RegistroPage } from "../features/auth";
import { MensajeVacio } from "../shared/components/molecules/MensajeVacio";
import { PaginaError } from "../shared/components/molecules/PaginaError";
import { Spinner } from "../shared/components/atoms/Spinner";
import { Legales } from "../features/legal";
import { ComparadorPage } from "../features/comparador";
import { NosotrosPage } from "../features/nosotros";
import { ContactoPage } from "../features/contacto";
import {
  ProductoPage,
  AdminProductosPage,
  AdminFormularioProductoPage,
} from "../features/productos";
import { AdminDashboardPage } from "../features/dashboard";
import { AdminPedidosPage, FinalizarCompraPage } from "../features/pedidos";
import { AdminUsuariosPage } from "../features/usuarios";
import { obtenerSesion } from "../features/auth";

/**
 * Impide abrir el panel sin sesión de administrador.
 * @returns {null}
 */
function protegerRutaAdmin() {
  const usuario = obtenerSesion();
  if (!usuario) throw redirect("/iniciar-sesion");
  if (usuario.role !== "administrador") throw redirect("/");
  return null;
}

/**
 * Limita la página de cuenta a usuarios con rol cliente.
 * @returns {null}
 */
function protegerCuentaCliente() {
  const usuario = obtenerSesion();
  if (!usuario) throw redirect("/iniciar-sesion");
  if (usuario.role !== "cliente") throw redirect("/admin");
  return null;
}

/**
 * Evita mostrar login o registro a quien ya inició sesión.
 * @returns {null}
 */
function redirigirSiHaySesion() {
  const usuario = obtenerSesion();
  if (usuario) throw redirect(usuario.role === "administrador" ? "/admin" : "/");
  return null;
}

/**
 * Loader del layout público: trae las categorías y sus definiciones de specs una sola vez, para el
 * Navbar y las páginas hijas (que las leen con `useRouteLoaderData("publico")`). Si falla, devuelve
 * datos vacíos para que el sitio siga funcionando sin el menú de categorías.
 * @returns {Promise<{ categorias: string[], definiciones: Object<string, object> }>}
 */
async function cargarLayoutPublico() {
  try {
    const definiciones = await obtenerDefinicionesSpecs();
    return { categorias: Object.keys(definiciones), definiciones };
  } catch (err) {
    console.error("Error al cargar las categorías:", err);
    return { categorias: [], definiciones: {} };
  }
}

/**
 * Rutas que todavía no tienen página: muestran "Página en construcción".
 * Al crear la página real, quitarla de esta lista y agregar su ruta abajo.
 */
const PAGINAS_EN_CONSTRUCCION = ["mis-pedidos"];

/**
 * Rutas de la aplicación. Cada página de una feature se agrega como hija del layout que le corresponde.
 * Las páginas van dentro de una ruta sin `path` con `errorElement`, para que un error se muestre
 * dentro del layout (con su barra y pie); el `errorElement` de cada raíz cubre los errores del layout.
 */
export const router = createBrowserRouter([
  {
    id: "publico",
    path: "/",
    element: <LayoutPublico />,
    errorElement: <PaginaError />,
    loader: cargarLayoutPublico,
    hydrateFallbackElement: <Spinner />,
    // Las categorías no cambian al navegar: sin esto se volverían a pedir con cada filtro del catálogo.
    shouldRevalidate: () => false,
    children: [
      {
        errorElement: <PaginaError />,
        children: [
          { index: true, element: <InicioPage /> },
          { path: "catalogo", element: <CatalogoPage /> },
          { path: "producto/:id", element: <ProductoPage /> },
          { path: "comparador", element: <ComparadorPage /> },
          { path: "finalizar-compra", element: <FinalizarCompraPage /> },
          { path: "legales", element: <Legales /> },
          { path: "nosotros", element: <NosotrosPage /> },
          { path: "contacto", element: <ContactoPage /> },
          {
            path: "mi-cuenta",
            element: <MiCuentaPage />,
            loader: protegerCuentaCliente,
          },
          ...PAGINAS_EN_CONSTRUCCION.map((path) => ({
            path,
            element: <MensajeVacio>Página en construcción.</MensajeVacio>,
          })),
          {
            path: "iniciar-sesion",
            element: <InicioSesionPage />,
            loader: redirigirSiHaySesion,
          },
          {
            path: "registrarse",
            element: <RegistroPage />,
            loader: redirigirSiHaySesion,
          },
          { path: "*", element: <MensajeVacio>Página no encontrada.</MensajeVacio> },
        ],
      },
    ],
  },
  {
    // Panel de administración. Cada sección vive en la feature de su dominio (productos, pedidos…)
    // y sus páginas llevan el prefijo `Admin`.
    path: "/admin",
    element: <LayoutPrivado />,
    errorElement: <PaginaError />,
    loader: protegerRutaAdmin,
    children: [
      {
        errorElement: <PaginaError />,
        children: [
          { index: true, element: <AdminDashboardPage /> },
          { path: "productos", element: <AdminProductosPage /> },
          { path: "productos/nuevo", element: <AdminFormularioProductoPage /> },
          { path: "productos/:id/editar", element: <AdminFormularioProductoPage /> },
          { path: "pedidos", element: <AdminPedidosPage /> },
          { path: "usuarios", element: <AdminUsuariosPage /> },
          { path: "*", element: <MensajeVacio>Página no encontrada.</MensajeVacio> },
        ],
      },
    ],
  },
]);
