-- Esquema de la base de datos de PuntoTech (PostgreSQL).
-- Diseño y decisiones: docs/modelo-entidad-relacion.md
--
-- Se ejecuta completo sobre una base vacía (en pgAdmin: Query Tool → F5).
-- Las tablas se crean en orden: primero las que no dependen de ninguna y al final las que
-- tienen claves foráneas hacia las anteriores.

-- Borra las tablas si ya existían, para poder volver a ejecutar el script desde cero.
-- ¡Borra también sus datos!
DROP TABLE IF EXISTS detalle_pedido, pedidos, medios_pago, estados_pedido,
  producto_especificacion, productos, especificaciones, marcas, categorias,
  usuarios, roles CASCADE;


-- ---------------------------------------------------------------------------
-- Usuarios
-- ---------------------------------------------------------------------------

-- Un usuario tiene un solo rol. Un administrador también puede comprar como cualquier cliente.
CREATE TABLE roles (
  id     SERIAL PRIMARY KEY,
  nombre VARCHAR(30) NOT NULL UNIQUE
);

-- rol_id no tiene DEFAULT: al registrar un usuario, el backend busca el id del rol 'cliente'.
CREATE TABLE usuarios (
  id            SERIAL PRIMARY KEY,
  rol_id        INT          NOT NULL REFERENCES roles (id),
  nombre        VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash VARCHAR(255) NOT NULL,
  telefono      VARCHAR(30),
  calle         VARCHAR(150),
  ciudad        VARCHAR(100),
  provincia     VARCHAR(100),
  codigo_postal VARCHAR(10),
  creado_en     TIMESTAMPTZ  NOT NULL DEFAULT now()
);


-- ---------------------------------------------------------------------------
-- Catálogo
-- ---------------------------------------------------------------------------

CREATE TABLE categorias (
  id     SERIAL PRIMARY KEY,
  nombre VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE marcas (
  id     SERIAL PRIMARY KEY,
  nombre VARCHAR(60) NOT NULL UNIQUE
);

-- Definición de cada spec de una categoría (lo que hoy está en categorias.json).
CREATE TABLE especificaciones (
  id           SERIAL PRIMARY KEY,
  categoria_id INT          NOT NULL REFERENCES categorias (id),
  clave        VARCHAR(60)  NOT NULL,
  etiqueta     VARCHAR(100) NOT NULL,
  tipo         VARCHAR(10)  NOT NULL CHECK (tipo IN ('number', 'boolean', 'text')),
  unidad       VARCHAR(10),
  regla        VARCHAR(10)  CHECK (regla IN ('higher', 'lower')),     -- NULL: sin ganador en el comparador
  filtro       VARCHAR(10)  CHECK (filtro IN ('checkbox', 'range')),  -- NULL: no se filtra
  destacada    BOOLEAN      NOT NULL DEFAULT false,
  orden        SMALLINT     NOT NULL,
  UNIQUE (categoria_id, clave),
  UNIQUE (id, categoria_id)  -- para la FK compuesta de producto_especificacion
);

-- Los productos no se borran: con activo = false dejan de mostrarse, pero sus ventas los siguen referenciando.
CREATE TABLE productos (
  id           SERIAL PRIMARY KEY,
  categoria_id INT           NOT NULL REFERENCES categorias (id),
  marca_id     INT           NOT NULL REFERENCES marcas (id),
  nombre       VARCHAR(150)  NOT NULL,
  descripcion  TEXT,
  precio       NUMERIC(12,2) NOT NULL CHECK (precio >= 0),
  stock        INT           NOT NULL DEFAULT 0 CHECK (stock >= 0),
  imagen       VARCHAR(255),
  activo       BOOLEAN       NOT NULL DEFAULT true,
  UNIQUE (id, categoria_id)  -- para la FK compuesta de producto_especificacion
);

-- Valor de cada spec para cada producto. Las tres columnas de valor en NULL = "no aplica".
CREATE TABLE producto_especificacion (
  producto_id       INT NOT NULL,
  especificacion_id INT NOT NULL,
  categoria_id      INT NOT NULL,
  valor_numero      NUMERIC,
  valor_texto       VARCHAR(100),
  valor_booleano    BOOLEAN,
  PRIMARY KEY (producto_id, especificacion_id),
  -- Con la misma categoria_id en las dos FK, el producto y la spec tienen que ser de la misma categoría.
  FOREIGN KEY (producto_id, categoria_id)
    REFERENCES productos (id, categoria_id) ON DELETE CASCADE,
  FOREIGN KEY (especificacion_id, categoria_id)
    REFERENCES especificaciones (id, categoria_id),
  CHECK (num_nonnulls(valor_numero, valor_texto, valor_booleano) <= 1)
);


-- ---------------------------------------------------------------------------
-- Pedidos
-- ---------------------------------------------------------------------------

CREATE TABLE estados_pedido (
  id     SERIAL PRIMARY KEY,
  nombre VARCHAR(30) NOT NULL UNIQUE,
  orden  SMALLINT    NOT NULL
);

-- Un medio con activo = false no se ofrece al comprar, pero los pedidos viejos lo siguen referenciando.
CREATE TABLE medios_pago (
  id     SERIAL PRIMARY KEY,
  nombre VARCHAR(30) NOT NULL UNIQUE,
  activo BOOLEAN     NOT NULL DEFAULT true
);

-- Guarda una copia de los datos del comprador y del envío del momento de la compra.
CREATE TABLE pedidos (
  id                  SERIAL PRIMARY KEY,
  usuario_id          INT REFERENCES usuarios (id) ON DELETE SET NULL,  -- NULL: compra sin cuenta
  estado_id           INT           NOT NULL REFERENCES estados_pedido (id),
  medio_pago_id       INT           NOT NULL REFERENCES medios_pago (id),
  cliente_nombre      VARCHAR(100)  NOT NULL,
  email               VARCHAR(255),
  telefono            VARCHAR(30),
  envio_direccion     VARCHAR(150),
  envio_ciudad        VARCHAR(100),
  envio_provincia     VARCHAR(100),
  envio_codigo_postal VARCHAR(10),
  total               NUMERIC(12,2) NOT NULL CHECK (total >= 0),
  creado_en           TIMESTAMPTZ   NOT NULL DEFAULT now()
);

-- Cada línea copia nombre y precio del producto al momento de la compra.
CREATE TABLE detalle_pedido (
  id              SERIAL PRIMARY KEY,
  pedido_id       INT           NOT NULL REFERENCES pedidos (id) ON DELETE CASCADE,
  producto_id     INT           NOT NULL REFERENCES productos (id) ON DELETE RESTRICT,
  nombre_producto VARCHAR(150)  NOT NULL,
  precio_unitario NUMERIC(12,2) NOT NULL CHECK (precio_unitario >= 0),
  cantidad        INT           NOT NULL CHECK (cantidad > 0),
  UNIQUE (pedido_id, producto_id)
);


-- ---------------------------------------------------------------------------
-- Índices para las búsquedas frecuentes
-- (PostgreSQL ya crea un índice para cada PRIMARY KEY y UNIQUE, pero no para las FK)
-- ---------------------------------------------------------------------------

CREATE INDEX idx_usuarios_rol                  ON usuarios (rol_id);
CREATE INDEX idx_productos_categoria           ON productos (categoria_id);
CREATE INDEX idx_productos_marca               ON productos (marca_id);
CREATE INDEX idx_producto_especificacion_spec  ON producto_especificacion (especificacion_id);
CREATE INDEX idx_pedidos_usuario               ON pedidos (usuario_id);
CREATE INDEX idx_pedidos_estado                ON pedidos (estado_id);
CREATE INDEX idx_detalle_pedido_producto       ON detalle_pedido (producto_id);


-- ---------------------------------------------------------------------------
-- Valores de las tablas de referencia (sin ellos no se puede crear ningún usuario ni pedido)
-- ---------------------------------------------------------------------------

INSERT INTO roles (nombre) VALUES ('cliente'), ('administrador');

INSERT INTO estados_pedido (nombre, orden) VALUES
  ('pendiente', 1), ('enviado', 2), ('entregado', 3), ('cancelado', 4);

INSERT INTO medios_pago (nombre) VALUES
  ('Tarjeta de crédito'), ('Mercado Pago'), ('Tarjeta de débito'), ('Transferencia');
