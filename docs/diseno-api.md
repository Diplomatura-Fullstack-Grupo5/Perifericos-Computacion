# PuntoTech · Diseño de la API y tabla de endpoints

Trabajo Grupal · Proyecto Integrador · Borrador del 19/12/2026

La API de PuntoTech tiene 22 endpoints REST bajo `/api`, agrupados por módulo del backend. Cada tabla lista los endpoints de un módulo y, arriba, por qué tiene esos endpoints.

En la columna Auth: **No** = cualquiera; **Opcional** = con o sin sesión; **Dueño** = el usuario del token, sea cliente o administrador, solo sobre sus propios datos; **Admin** = rol `administrador`. El formato de los errores y sus códigos está en la sección Errores, al final.

## Productos

- Un solo `GET /api/productos` con filtros por query atiende al catálogo, al buscador y sus sugerencias, a los más vendidos de la página de inicio y a la lista del panel. Los filtros son los mismos parámetros que ya usa la URL del catálogo.
- El alta, la modificación y la baja son solo de admin. `PUT` reemplaza el producto completo, porque el formulario del panel manda el producto entero con sus specs.
- `DELETE` no borra la fila: pone `activo = false`, porque un producto con ventas sigue en el historial y en las métricas. Para el frontend, un producto inactivo es como uno borrado: no aparece en los listados ni en `?ids=`, y pedirlo por id responde 404.

| Método | Endpoint | Funcionalidad | Body | Respuesta OK | Errores | Auth |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/productos` | Lista productos activos filtrados, ordenados y paginados. Query: `categoria`, `marca`, `precio_min`, `precio_max`, `<spec>`, `<spec>_min`, `<spec>_max`, `busqueda`, `orden`, `ids`, `pagina`, `limite` | — | 200 + `{ products, total }` | 400 | No |
| GET | `/api/productos/:id` | Ficha de un producto con su tabla de specs; uno inactivo responde 404 | — | 200 + producto | 400, 404 | No |
| POST | `/api/productos` | Crea un producto con sus specs | `{ name, description?, category, brand, price, stock, image?, specs }` | 201 + producto | 400, 401, 403 | Admin |
| PUT | `/api/productos/:id` | Reemplaza un producto completo | Los mismos campos que el POST | 200 + producto | 400, 401, 403, 404 | Admin |
| DELETE | `/api/productos/:id` | Da de baja un producto | — | 204 | 401, 403, 404 | Admin |

`orden` acepta `price_asc`, `price_desc`, `name_asc`, `name_desc`, `stock_asc`, `stock_desc` y `mas_vendidos`.

## Comparador

El comparador no tiene un endpoint propio, y es una decisión intencional. Para comparar de 2 a 4 productos, el frontend hace una sola consulta al endpoint de productos que ya existe, `GET /api/productos?ids=3,7,12`, y con las definiciones de specs de `GET /api/categorias` arma la comparación: qué specs difieren y cuál es el mejor valor de cada una según su regla.

- Se reutiliza el mismo endpoint en dos casos de uso, la consulta de productos y el comparador, en lugar de mantener uno nuevo.
- Hay menos código en el backend y menos para mantener y probar.
- Marcar diferencias y mejor valor es cómo se muestran los datos, no una regla que modifique nada, así que puede vivir en el frontend, donde esa lógica ya está desarrollada.

## Catálogo

- Las categorías traen la definición de sus specs (etiqueta, tipo, unidad, regla, filtro). Con eso el frontend arma la tabla de la ficha, los filtros del catálogo y el formulario del panel.
- Los filtros de una categoría tienen su propio endpoint porque sus opciones salen de los productos que existen: las marcas, el rango de precios y los valores de cada spec.
- Las marcas tienen ABM para que el admin las cargue desde el panel, en lugar de editarlas a mano.
- La categoría se identifica siempre por su nombre, que es único (`Mouses`): en la ruta de filtros y en `?categoria=` de productos y marcas. Es lo que ya usan las URLs del catálogo.

| Método | Endpoint | Funcionalidad | Body | Respuesta OK | Errores | Auth |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/categorias` | Lista las categorías con la definición de sus specs | — | 200 + lista | — | No |
| GET | `/api/categorias/:nombre/filtros` | Opciones de filtro de una categoría | — | 200 + `{ brands, price, specs }` | 400, 404 | No |
| GET | `/api/marcas` | Lista las marcas; con `?categoria=`, solo las de esa categoría | — | 200 + lista | — | No |
| POST | `/api/marcas` | Crea una marca | `{ name }` | 201 + marca | 400, 401, 403, 409 | Admin |
| PUT | `/api/marcas/:id` | Cambia el nombre de una marca | `{ name }` | 200 + marca | 400, 401, 403, 404, 409 | Admin |
| DELETE | `/api/marcas/:id` | Elimina una marca sin productos | — | 204 | 401, 403, 404, 409 | Admin |

## Pedidos

- `POST /api/pedidos` recibe solo qué productos y cuántos. El servidor revisa precio y stock, copia nombre y precio, calcula el total y descuenta el stock en una transacción; si algo cambió, responde 409 con una causa por cada producto afectado y sus datos actuales, para que el front corrija el carrito de una vez. El usuario sale del token, porque no se puede confiar en lo que manda el navegador.
- El estado es un sub-recurso con `PATCH`, porque es lo único que el panel cambia de un pedido. Avanza pendiente → enviado → entregado, y se puede cancelar mientras no se entregó.
- Los medios de pago vienen de la API porque la tienda puede desactivar uno sin tocar el código.

| Método | Endpoint | Funcionalidad | Body | Respuesta OK | Errores | Auth |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/medios-pago` | Medios de pago activos para “Finalizar compra” | — | 200 + lista | — | No |
| POST | `/api/pedidos` | Confirma la compra y crea el pedido | `{ customer, email, phone, shipping: { address, city, province, postalCode }, paymentMethod, items: [{ productId, quantity }] }` | 201 + pedido | 400, 404, 409 | Opcional |
| GET | `/api/pedidos` | Lista los pedidos del panel. Query: `busqueda`, `estado`, `pago`, `pagina` | — | 200 + `{ orders, total, countByStatus }` | 400, 401, 403 | Admin |
| PATCH | `/api/pedidos/:id/estado` | Cambia el estado de un pedido | `{ status }` | 200 + pedido | 400, 401, 403, 404, 409 | Admin |

## Usuarios

- Registrarse es crear un usuario: `POST /api/usuarios`, siempre con rol `cliente`. Iniciar sesión devuelve el token JWT que el frontend manda después en `Authorization: Bearer <token>`.
- “Mi cuenta” y “Mis pedidos” cuelgan del usuario (`/api/usuarios/:id/...`). La API verifica que el `:id` sea el del token, así nadie ve ni edita datos de otro.
- El rol es un sub-recurso que solo cambia un admin. La API no deja quitarle el rol al último administrador.

| Método | Endpoint | Funcionalidad | Body | Respuesta OK | Errores | Auth |
| --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/usuarios` | Registro de un usuario nuevo | `{ name, email, password }` | 201 + usuario | 400, 409 | No |
| POST | `/api/auth/login` | Inicio de sesión | `{ email, password }` | 200 + `{ token, user }` | 400, 401 | No |
| GET | `/api/usuarios` | Lista los usuarios del panel. Query: `busqueda`, `rol`, `pagina` | — | 200 + `{ users, total, countByRole, adminCount }` | 400, 401, 403 | Admin |
| PATCH | `/api/usuarios/:id/perfil` | Actualiza los datos de “Mi cuenta” | `{ name, phone, shippingAddress: { street, city, province, postalCode } }` | 200 + usuario | 400, 401, 403, 404 | Dueño |
| PATCH | `/api/usuarios/:id/rol` | Cambia el rol de un usuario | `{ role }` | 200 + usuario | 400, 401, 403, 404, 409 | Admin |
| GET | `/api/usuarios/:id/pedidos` | Historial de pedidos del usuario | — | 200 + lista | 401, 403 | Dueño o Admin |

## Dashboard

- Un único endpoint de solo lectura, porque todas las métricas se calculan con consultas sobre los pedidos y sus detalles. Los pedidos cancelados no suman ventas.

| Método | Endpoint | Funcionalidad | Body | Respuesta OK | Errores | Auth |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/dashboard?dias=30` | TPV, TPN, ticket promedio, ventas por categoría y medio de pago, más vendidos y stock bajo, contra el período anterior | — | 200 + métricas | 400, 401, 403 | Admin |

## Errores

Todos los errores tienen la misma forma, y un error puede traer varias causas:

```json
{
  "message": "Hubo cambios en los productos de este carrito",
  "error": "conflict",
  "status": 409,
  "cause": [
    { "code": 3001, "description": "El precio del producto cambió", "data": { "productId": 456, "price": 10000 } },
    { "code": 3002, "description": "No hay stock suficiente", "data": { "productId": 789, "stock": 1 } },
    { "code": 3004, "description": "El producto ya no está disponible", "data": { "productId": 12 } }
  ]
}
```

| Campo | Qué trae |
| --- | --- |
| `message` | Mensaje general para mostrar al usuario |
| `error` | Nombre del status: `bad_request`, `unauthorized`, `forbidden`, `not_found`, `conflict`, `internal_server_error` |
| `status` | El mismo status HTTP de la respuesta |
| `cause` | Lista de causas. Cada una tiene `code` (el contrato con el front, no cambia), `description` (texto legible, puede cambiar) y `data` (objeto con los datos que necesita el front, o `null`) |

- Todo error 4xx trae al menos una causa. Si un mismo problema afecta a varios elementos, como varios productos del carrito, hay una causa por cada uno.
- El código **1000** cubre los errores del cliente que no tienen un código propio, por ejemplo un 400 inesperado de una integración externa. El front tiene un caso para ellos y no se rompe ante un error nuevo.
- Un error 500 responde `"message": "Algo falló en el servidor"` y `"cause": []`, sin detalles internos.

| code | Status | Significado | data |
| --- | --- | --- | --- |
| 1000 | 4xx | Error del cliente no mapeado | `null` |
| 1001 | 400 | Dato inválido o faltante | `{ field }` |
| 1002 | 401 | Sin sesión, o token inválido o vencido | `null` |
| 1003 | 403 | Sin permiso para la acción | `null` |
| 1004 | 404 | El recurso no existe | `null` |
| 2001 | 409 | Ya existe una cuenta con ese correo | `null` |
| 2002 | 401 | Correo o contraseña incorrectos | `null` |
| 2003 | 409 | No se puede quitar el rol al último administrador | `null` |
| 3001 | 409 | El precio de un producto del carrito cambió | `{ productId, price }` |
| 3002 | 409 | No hay stock suficiente | `{ productId, stock }` |
| 3003 | 409 | Transición de estado de pedido no permitida | `{ status, allowed }` |
| 3004 | 409 | Un producto del carrito ya no está disponible | `{ productId }` |
| 4001 | 409 | Ya existe una marca con ese nombre | `null` |
| 4002 | 409 | La marca tiene productos y no se puede eliminar | `null` |

Los códigos se agrupan por módulo: 1xxx generales, 2xxx usuarios, 3xxx pedidos, 4xxx catálogo. Un caso nuevo suma un código en su grupo.
