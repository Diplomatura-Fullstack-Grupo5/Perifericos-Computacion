# PuntoTech

E-commerce de periféricos de computación: teclados, mouses, monitores, auriculares, webcams y más.
Proyecto Integrador del Grupo 5.

## El problema

Quien compra periféricos suele decidir por especificaciones técnicas. Un mouse gamer se elige por
sensor y peso, y un monitor por panel y tasa de refresco. En la mayoría de las tiendas esos datos
aparecen como texto libre en la descripción, así que hay que abrir varias pestañas y comparar a mano.

PuntoTech guarda las especificaciones de cada producto (DPI, switches, tasa de refresco,
conectividad, latencia, etc.) como **datos estructurados**. Con eso se puede filtrar el catálogo por
especificaciones y comparar productos automáticamente, en un **comparador lado a lado** que resalta
las diferencias.

## Público objetivo

- **Clientes:** gamers, estudiantes y profesionales que arman o mejoran su puesto de trabajo y
  quieren comparar opciones técnicas antes de comprar.
- **Administradores:** personal de la tienda que carga productos, mantiene stock y precios y
  gestiona los pedidos.

## Funcionalidades

### Sitio público

- Catálogo con filtros por categoría, marca, precio y especificaciones.
- Ficha de producto con imagen, precio, stock y tabla de especificaciones técnicas.
- Comparador de hasta 4 productos de la misma categoría, que resalta las diferencias y el mejor
  valor de cada especificación.
- Carrito de compras y confirmación de pedido.
- Registro, inicio de sesión e historial de pedidos.

### Panel de administración

- Dashboard con ventas, pedidos, ticket promedio, ventas por categoría y medio de pago, productos
  más vendidos y alertas de stock bajo.
- Alta, baja y modificación de productos con sus especificaciones.
- Alta, baja y modificación de marcas (pendiente).
- Gestión de pedidos y cambio de estado.
- Gestión de usuarios y roles (cliente / administrador).

## Tecnologías

| Capa          | Tecnología                                            |
| ------------- | ----------------------------------------------------- |
| Frontend      | React + Vite (sitio público y panel admin en una SPA) |
| Backend       | API REST en Node.js + Express                         |
| Base de datos | PostgreSQL                                            |
| Autenticación | JWT y contraseñas hasheadas con bcrypt                |

## Arquitectura

Cliente-servidor en tres niveles:

```
Frontend (React + Vite)  ──HTTP/JSON──▶  API REST (Node.js + Express)  ──SQL──▶  PostgreSQL
```

El backend es un **monolito modular por dominio**: un módulo por área (productos, comparador,
catálogo, pedidos, usuarios, dashboard), y dentro de cada uno, cuatro capas:

- **routes:** define los endpoints.
- **controller:** traduce entre HTTP y datos.
- **service:** aplica las reglas de negocio.
- **repository:** hace las consultas SQL.

Con esta organización, cada integrante puede trabajar en un módulo con pocos conflictos y todo lo de
un dominio queda en un solo lugar. Además, hay un único despliegue y una única base de datos.

## Estructura del repositorio

| Carpeta     | Contenido                                                           |
| ----------- | ------------------------------------------------------------------- |
| `frontend/` | Aplicación React + Vite                                             |
| `backend/`  | API REST (en preparación)                                           |
| `database/` | Datos de práctica en JSON, que hacen de API mientras no hay backend |

## Cómo ejecutar el frontend

Requiere Node.js. Desde la carpeta `frontend/`:

```bash
npm install
npm run dev
```

Abrir la dirección que muestra la consola (por defecto http://localhost:5173).

## Datos de práctica

Mientras no exista el backend, el frontend lee y guarda los datos en los archivos de `database/`
(productos, categorías, marcas, pedidos y usuarios):

- Los datos **solo se sirven con `npm run dev` o `npm run preview`**. Un `npm run build` publicado
  como sitio estático queda sin datos.
- **Usar el sitio modifica esos archivos**: crear un pedido descuenta stock, el panel edita
  productos, el registro agrega usuarios, etc. Para volver a los datos originales, desde la raíz
  del repositorio:

  ```bash
  git checkout database/
  ```
- La secuencia de IDs se guarda aparte en `frontend/.database-secuencias.json` (archivo local
  ignorado por Git), por lo que restaurar `database/` no la reinicia: los próximos IDs continúan
  desde el último asignado. Si el archivo aún no existe, la secuencia comienza a partir de los IDs
  presentes en los JSON.

### Usuarios de prueba

| Rol           | Correo                     | Contraseña      |
| ------------- | -------------------------- | --------------- |
| Administrador | `admin@puntotech.com.ar`   | `PuntoTech2026` |
| Cliente       | `cliente@puntotech.com.ar` | `PuntoTech2026` |

- **Panel de administración:** iniciar sesión en `/iniciar-sesion` con la cuenta de administrador.
  Lleva directo a `/admin` (dashboard, productos, pedidos y usuarios).
- **Cliente:** con la cuenta de cliente se puede comprar con sesión iniciada y ver los datos y
  pedidos en "Mi cuenta".

Son cuentas solo para probar los datos de práctica. En el backend real las contraseñas no van en
el repositorio.

## Equipo

Grupo 5: Florencia Bordagorry, German Altamirano, Pedro Risma y Santiago Masramón.
