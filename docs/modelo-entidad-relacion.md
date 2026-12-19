# Modelo entidad-relación de PuntoTech

Diseño de la base de datos PostgreSQL que va a usar el backend. Parte de los datos de práctica de
`database/*.json` y de lo que el frontend ya lee y escribe, y conserva lo central del proyecto: las
especificaciones técnicas de cada producto son **datos estructurados**, para poder filtrar por ellas
y compararlas.

Las tablas se crean con [`backend/db/esquema.sql`](../backend/db/esquema.sql).

## Diagrama

```mermaid
erDiagram
    ROLES ||--o{ USUARIOS : "tiene"
    USUARIOS |o--o{ PEDIDOS : "realiza"
    ESTADOS_PEDIDO ||--o{ PEDIDOS : "clasifica"
    MEDIOS_PAGO ||--o{ PEDIDOS : "paga"
    PEDIDOS ||--|{ DETALLE_PEDIDO : "contiene"
    PRODUCTOS ||--o{ DETALLE_PEDIDO : "se vende en"
    CATEGORIAS ||--o{ PRODUCTOS : "agrupa"
    MARCAS ||--o{ PRODUCTOS : "fabrica"
    CATEGORIAS ||--o{ ESPECIFICACIONES : "define"
    PRODUCTOS ||--o{ PRODUCTO_ESPECIFICACION : "tiene valor de"
    ESPECIFICACIONES ||--o{ PRODUCTO_ESPECIFICACION : "se mide en"

    ROLES {
        int id PK
        varchar nombre UK "cliente | administrador"
    }
    USUARIOS {
        int id PK
        int rol_id FK
        varchar nombre
        varchar email UK
        varchar password_hash "bcrypt"
        varchar telefono "nullable"
        varchar calle "nullable"
        varchar ciudad "nullable"
        varchar provincia "nullable"
        varchar codigo_postal "nullable"
        timestamptz creado_en
    }
    CATEGORIAS {
        int id PK
        varchar nombre UK
    }
    MARCAS {
        int id PK
        varchar nombre UK
    }
    ESPECIFICACIONES {
        int id PK
        int categoria_id FK "UK con clave"
        varchar clave "ej. max_dpi"
        varchar etiqueta "ej. DPI máximo"
        varchar tipo "number | boolean | text"
        varchar unidad "nullable"
        varchar regla "higher | lower | null"
        varchar filtro "checkbox | range | null"
        boolean destacada
        smallint orden
    }
    PRODUCTOS {
        int id PK
        int categoria_id FK
        int marca_id FK
        varchar nombre
        text descripcion
        numeric precio "CHECK >= 0"
        int stock "CHECK >= 0"
        varchar imagen
        boolean activo
    }
    PRODUCTO_ESPECIFICACION {
        int producto_id PK, FK
        int especificacion_id PK, FK
        int categoria_id FK "misma categoría en ambos lados"
        numeric valor_numero "nullable"
        varchar valor_texto "nullable"
        boolean valor_booleano "nullable"
    }
    ESTADOS_PEDIDO {
        int id PK
        varchar nombre UK "pendiente | enviado | entregado | cancelado"
        smallint orden
    }
    MEDIOS_PAGO {
        int id PK
        varchar nombre UK
        boolean activo
    }
    PEDIDOS {
        int id PK
        int usuario_id FK "nullable: compra sin cuenta"
        int estado_id FK
        int medio_pago_id FK
        varchar cliente_nombre
        varchar email "nullable"
        varchar telefono "nullable"
        varchar envio_direccion "nullable"
        varchar envio_ciudad "nullable"
        varchar envio_provincia "nullable"
        varchar envio_codigo_postal "nullable"
        numeric total
        timestamptz creado_en
    }
    DETALLE_PEDIDO {
        int id PK
        int pedido_id FK
        int producto_id FK
        varchar nombre_producto "copia"
        numeric precio_unitario "copia"
        int cantidad "CHECK > 0"
    }
```

Cardinalidades: `||` exactamente uno, `|o` cero o uno, `o{` cero o muchos, `|{` uno o muchos.

## Diccionario de datos

### `roles`

| Columna | Tipo | Restricciones |
|---|---|---|
| id | `SERIAL` | PK |
| nombre | `VARCHAR(30)` | NOT NULL, UNIQUE |

### `usuarios`

| Columna | Tipo | Restricciones |
|---|---|---|
| id | `SERIAL` | PK |
| rol_id | `INT` | NOT NULL, FK → roles. Sin DEFAULT: al registrar, el backend asigna el id de `cliente` |
| nombre | `VARCHAR(100)` | NOT NULL |
| email | `VARCHAR(255)` | NOT NULL, UNIQUE (guardado en minúsculas) |
| password_hash | `VARCHAR(255)` | NOT NULL |
| telefono | `VARCHAR(30)` | |
| calle, ciudad, provincia, codigo_postal | `VARCHAR` | dirección de envío opcional |
| creado_en | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` |

### `categorias` y `marcas`

| Columna | Tipo | Restricciones |
|---|---|---|
| id | `SERIAL` | PK |
| nombre | `VARCHAR(60)` | NOT NULL, UNIQUE |

### `especificaciones`

Definición de cada spec de una categoría (lo que hoy está en `categorias.json`).

| Columna | Tipo | Restricciones |
|---|---|---|
| id | `SERIAL` | PK |
| categoria_id | `INT` | NOT NULL, FK → categorias |
| clave | `VARCHAR(60)` | NOT NULL; UNIQUE (categoria_id, clave) |
| etiqueta | `VARCHAR(100)` | NOT NULL |
| tipo | `VARCHAR(10)` | NOT NULL, CHECK in (`number`, `boolean`, `text`) |
| unidad | `VARCHAR(10)` | |
| regla | `VARCHAR(10)` | CHECK in (`higher`, `lower`); NULL = sin ganador en el comparador |
| filtro | `VARCHAR(10)` | CHECK in (`checkbox`, `range`); NULL = no se filtra |
| destacada | `BOOLEAN` | NOT NULL, DEFAULT false |
| orden | `SMALLINT` | NOT NULL |

Además: UNIQUE (id, categoria_id), para que `producto_especificacion` pueda referenciar el par.

### `productos`

| Columna | Tipo | Restricciones |
|---|---|---|
| id | `SERIAL` | PK |
| categoria_id | `INT` | NOT NULL, FK → categorias |
| marca_id | `INT` | NOT NULL, FK → marcas |
| nombre | `VARCHAR(150)` | NOT NULL |
| descripcion | `TEXT` | |
| precio | `NUMERIC(12,2)` | NOT NULL, CHECK ≥ 0 |
| stock | `INT` | NOT NULL, CHECK ≥ 0 |
| imagen | `VARCHAR(255)` | ruta del `.webp` |
| activo | `BOOLEAN` | NOT NULL, DEFAULT true; false = no se muestra en el catálogo |

Además: UNIQUE (id, categoria_id).

### `producto_especificacion`

El valor de una spec para un producto.

| Columna | Tipo | Restricciones |
|---|---|---|
| producto_id | `INT` | PK; FK (producto_id, categoria_id) → productos (id, categoria_id), ON DELETE CASCADE |
| especificacion_id | `INT` | PK; FK (especificacion_id, categoria_id) → especificaciones (id, categoria_id) |
| categoria_id | `INT` | NOT NULL |
| valor_numero | `NUMERIC` | |
| valor_texto | `VARCHAR(100)` | |
| valor_booleano | `BOOLEAN` | |

CHECK: a lo sumo una de las tres columnas `valor_*` tiene dato. Las tres en NULL = "no aplica".
El service controla que la columna usada coincida con el `tipo` de la especificación.

### `estados_pedido` y `medios_pago`

| Columna | Tipo | Restricciones |
|---|---|---|
| id | `SERIAL` | PK |
| nombre | `VARCHAR(30)` | NOT NULL, UNIQUE |
| orden | `SMALLINT` | NOT NULL; solo en `estados_pedido` |
| activo | `BOOLEAN` | NOT NULL, DEFAULT true; solo en `medios_pago` |

### `pedidos`

| Columna | Tipo | Restricciones |
|---|---|---|
| id | `SERIAL` | PK |
| usuario_id | `INT` | FK → usuarios, ON DELETE SET NULL; NULL = compra sin cuenta |
| estado_id | `INT` | NOT NULL, FK → estados_pedido |
| medio_pago_id | `INT` | NOT NULL, FK → medios_pago |
| cliente_nombre | `VARCHAR(100)` | NOT NULL |
| email, telefono | `VARCHAR` | |
| envio_direccion, envio_ciudad, envio_provincia, envio_codigo_postal | `VARCHAR` | copia de la dirección usada |
| total | `NUMERIC(12,2)` | NOT NULL, CHECK ≥ 0 |
| creado_en | `TIMESTAMPTZ` | NOT NULL, DEFAULT `now()` |

### `detalle_pedido`

| Columna | Tipo | Restricciones |
|---|---|---|
| id | `SERIAL` | PK |
| pedido_id | `INT` | NOT NULL, FK → pedidos, ON DELETE CASCADE |
| producto_id | `INT` | NOT NULL, FK → productos, ON DELETE RESTRICT |
| nombre_producto | `VARCHAR(150)` | NOT NULL |
| precio_unitario | `NUMERIC(12,2)` | NOT NULL, CHECK ≥ 0 |
| cantidad | `INT` | NOT NULL, CHECK > 0 |

Además: UNIQUE (pedido_id, producto_id), para no repetir un producto en el mismo pedido.

## Decisiones de diseño

1. **Specs en dos tablas: definición y valor.** `especificaciones` describe cada spec de una
   categoría (etiqueta, tipo, unidad, regla, filtro) y `producto_especificacion` guarda el valor de
   cada producto. Así la base garantiza que cada valor corresponde a una spec existente, los filtros
   y el comparador salen de consultas SQL y agregar una spec nueva no cambia el esquema. Se eligió
   sobre una columna `JSONB` porque esa opción no valida claves ni tipos y no muestra la relación en
   el DER.
2. **Tres columnas de valor tipadas** (`valor_numero`, `valor_texto`, `valor_booleano`) en lugar de
   un único texto: los filtros por rango (`BETWEEN`) y el "mejor valor" (`MAX`/`MIN`) necesitan
   comparar números como números. Todo NULL representa el `null` actual ("no aplica").
3. **Clave foránea compuesta con `categoria_id`.** `producto_especificacion` repite la categoría y
   la usa en las dos FK, así la base impide asignarle a un mouse una spec de monitor. Es la regla
   "todos los productos de una categoría tienen las mismas claves" llevada a restricción.
4. **`marcas` como tabla propia, sin tabla categoría-marca.** Hoy un producto guarda la marca como
   texto, lo que permite errores como "Logitec". Con una tabla, el ABM de marcas pendiente tiene
   dónde escribir. Las marcas de cada categoría (lo que hoy está a mano en `marcas.json`) se obtienen
   con `SELECT DISTINCT` sobre productos, así nunca quedan desactualizadas.
5. **Tablas de referencia para roles, estados y medios de pago.** Aparecen como entidades, se puede
   agregar un valor sin modificar el esquema, cada valor puede tener atributos propios y el
   dashboard agrupa por una FK en lugar de por texto. `medios_pago.activo` permite dejar de ofrecer
   un medio sin borrarlo, porque los pedidos viejos lo siguen referenciando (borrado lógico). Las
   transiciones de estado (pendiente → enviado → entregado) siguen en el service, porque son reglas
   de negocio.
6. **Un rol por usuario, y el administrador también compra.** `usuarios.rol_id` apunta a `roles`, así
   que cada usuario tiene un solo rol. En lugar de permitir varios roles (una tabla intermedia
   `usuario_rol`), un administrador puede hacer todo lo que hace un cliente: comprar, tener pedidos
   y "Mi cuenta". El backend lo resuelve así: las rutas de cliente solo piden sesión iniciada (`auth`),
   y las del panel piden además el rol `administrador` (`requiereRol`).
7. **El pedido copia los datos del momento de la compra.** `detalle_pedido` guarda nombre y precio
   unitario, y `pedidos` guarda nombre, contacto y dirección de envío. Si mañana cambia el precio de
   un producto o el usuario edita su dirección, el historial y las métricas no cambian. Es lo que ya
   hace `crearPedido` en `pedidosService.js`.
8. **`usuario_id` opcional en pedidos.** Se puede comprar sin cuenta. Con sesión, el backend lo toma
   del JWT, nunca del cuerpo de la solicitud.
9. **Una dirección por usuario, como columnas.** Es lo que maneja "Mi cuenta"
   (`shippingAddress`). Una tabla `direcciones` sería necesaria recién si un usuario pudiera guardar
   varias.
10. **`sold` no se guarda.** Las unidades vendidas se calculan sumando `detalle_pedido` de los
   pedidos no cancelados. Un contador guardado se desincroniza cuando se cancela un pedido.
   `total` sí se guarda: es el monto cobrado y no debe recalcularse.
11. **Los productos se desactivan, no se borran.** `productos.activo = false` lo saca del catálogo,
    pero sus ventas lo siguen referenciando y cuentan en "más vendidos". `detalle_pedido.producto_id`
    es NOT NULL con `ON DELETE RESTRICT`: la base rechaza borrar un producto que tiene ventas. Uno sin
    ventas se puede borrar, y sus valores de specs se borran en cascada. Lo resuelve el backend, sin
    cambios en el frontend: `DELETE /productos/:id` hace `UPDATE productos SET activo = false`, y los
    endpoints públicos tratan a un producto inactivo como inexistente (no lo listan, `GET` por id
    responde 404 y no se puede comprar). El dashboard sigue contando sus ventas. Para reactivar un
    producto hay que cambiar `activo` desde la base.
12. **Lo que no va a la base:** el carrito y la lista del comparador viven en el navegador
    (localStorage); se confirman recién al crear el pedido.
13. **Dinero en `NUMERIC(12,2)`**, nunca `FLOAT`, para no tener errores de redondeo. Fechas en
    `TIMESTAMPTZ`. Nombres de tablas y columnas en español y `snake_case`, como el resto del
    proyecto.

## De los JSON actuales a las tablas

| JSON | Tablas |
|---|---|
| `categorias.json` | `categorias` + `especificaciones` (el orden de las claves pasa a `orden`) |
| `marcas.json` | `marcas` (la relación con la categoría se deriva de productos) |
| `productos.json` | `productos` (`brand` → `marca_id`, `category` → `categoria_id`, sin `sold`) + `producto_especificacion` (cada par de `specs`) |
| `usuarios.json` | `usuarios` (`role` → `rol_id`, `shippingAddress` → columnas) + `roles` |
| `pedidos.json` | `pedidos` (`status` → `estado_id`, `paymentMethod` → `medio_pago_id`, `shipping` → columnas `envio_*`) + `detalle_pedido` (`items`) |
