import { Buffer } from 'node:buffer'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'
import {crearMiddlewareInicioSesion, crearMiddlewareRegistro,} from './src/features/auth/services/usuariosMock.js'
import { esNombreValido } from './src/features/auth/utils/validarNombre.js'

const carpetaDatabase = fileURLToPath(new URL('../database', import.meta.url))
const archivoSecuencias = path.join(path.dirname(fileURLToPath(import.meta.url)), '.database-secuencias.json')

/** Tamaño máximo del cuerpo JSON, igual que en los endpoints simulados de usuarios. */
const MAX_BYTES_SOLICITUD = 16 * 1024

/** Campos permitidos para cada operación de escritura simulada. */
const CAMPOS_POST = {
  productos: ['name', 'description', 'category', 'brand', 'price', 'stock', 'image', 'specs'],
  pedidos: ['userId', 'customer', 'email', 'phone', 'shipping', 'createdAt', 'status', 'paymentMethod', 'items', 'total'],
}

const CAMPOS_PUT_PRODUCTO = ['name', 'description', 'category', 'brand', 'price', 'stock', 'image', 'specs']
const CAMPOS_PATCH = {
  pedidos: { estado: ['status'] },
  usuarios: {
    perfil: ['name', 'phone', 'shippingAddress'],
    rol: ['role'],
  },
}

const ESTADOS_PEDIDO = ['pendiente', 'enviado', 'entregado', 'cancelado']
const ROLES_USUARIO = ['cliente', 'administrador']
const COLECCIONES_CON_ID = ['productos', 'pedidos']
let secuencias = null

/**
 * Lee un cuerpo JSON limitado a 16 KB.
 * @param {import('node:http').IncomingMessage} req
 * @returns {Promise<any>} El objeto enviado, o `null` si el cuerpo está vacío.
 */
async function leerCuerpo(req) {
  const partes = []
  let bytes = 0
  let excedeLimite = false

  for await (const parte of req) {
    bytes += parte.length
    if (bytes > MAX_BYTES_SOLICITUD) {
      excedeLimite = true
    } else {
      partes.push(parte)
    }
  }

  if (excedeLimite) {
    const error = new Error('La solicitud supera el límite de 16 KB.')
    error.status = 413
    throw error
  }

  try {
    const cuerpo = Buffer.concat(partes).toString('utf8')
    return cuerpo ? JSON.parse(cuerpo) : null
  } catch {
    const error = new Error('El cuerpo no es un JSON válido.')
    error.status = 400
    throw error
  }
}

/**
 * Responde con un status y, si hay datos, con un JSON.
 * @param {import('node:http').ServerResponse} res
 * @param {number} status
 * @param {any} [datos]
 */
function responder(res, status, datos) {
  res.statusCode = status
  if (datos === undefined) return res.end()
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(datos))
}

/**
 * Inicializa y persiste los últimos ids asignados. Los contadores se siembran con los ids actuales,
 * pero se conservan aunque se elimine el registro con el id más alto.
 * @returns {void}
 */
function inicializarSecuencias() {
  try {
    let guardadas = {}
    try {
      guardadas = JSON.parse(fs.readFileSync(archivoSecuencias, 'utf8'))
    } catch (error) {
      if (error.code !== 'ENOENT') throw error
    }

    if (!guardadas || typeof guardadas !== 'object' || Array.isArray(guardadas)) {
      throw new Error('El archivo de secuencias de ids debe contener un objeto JSON.')
    }

    const iniciales = {}
    COLECCIONES_CON_ID.forEach((coleccion) => {
      const datos = JSON.parse(fs.readFileSync(path.join(carpetaDatabase, `${coleccion}.json`), 'utf8'))
      if (!Array.isArray(datos)) {
        throw new Error(`La colección ${coleccion} no contiene una lista.`)
      }

      const mayorIdActual = datos.reduce(
        (mayor, registro) => Number.isSafeInteger(registro.id) ? Math.max(mayor, registro.id) : mayor,
        0,
      )
      const ultimoIdGuardado = guardadas[coleccion] ?? 0
      if (!Number.isSafeInteger(ultimoIdGuardado) || ultimoIdGuardado < 0) {
        throw new Error(`La secuencia de ids de ${coleccion} no es válida.`)
      }
      iniciales[coleccion] = Math.max(mayorIdActual, ultimoIdGuardado)
    })

    fs.writeFileSync(archivoSecuencias, `${JSON.stringify(iniciales, null, 2)}\n`)
    secuencias = iniciales
  } catch (error) {
    console.error('No se pudieron inicializar las secuencias de ids:', error)
    secuencias = null
  }
}

/**
 * Simula las escrituras de la API en los JSON de práctica. El cuerpo se lee antes de tocar los
 * archivos; luego la lectura, validación y escritura son síncronas para evitar perder escrituras
 * concurrentes dentro del proceso local.
 *
 * Contrato para el backend: el servidor asigna los ids, cada endpoint permite solo sus campos y
 * las validaciones no deben confiar en el frontend. `ESTADOS_PEDIDO` y `ROLES_USUARIO` deben
 * mantenerse alineados con las listas equivalentes de los services de pedidos y usuarios. El
 * registro de usuarios solo pasa por su endpoint específico; el userId de un pedido y el id del
 * usuario en la actualización de perfil deben salir de la sesión autenticada. El PUT simulado de
 * productos mezcla los campos enviados y conserva `sold`, que no se edita desde el ABM.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 */
async function escribirColeccion(req, res) {
  let cuerpo
  try {
    cuerpo = await leerCuerpo(req)
  } catch (error) {
    return responder(res, error.status ?? 400, { message: error.message })
  }

  const segmentos = req.url.split('?')[0].split('/').filter(Boolean)
  const [coleccion, idTexto, accion, ...sobrantes] = segmentos
  const rutaExacta = sobrantes.length === 0
  const id = /^\d+$/.test(idTexto ?? '') ? Number(idTexto) : NaN
  const idValido = Number.isSafeInteger(id) && id > 0
  const cuerpoEsObjeto = cuerpo !== null && typeof cuerpo === 'object' && !Array.isArray(cuerpo)

  if (req.method === 'PATCH') {
    const acciones = Object.hasOwn(CAMPOS_PATCH, coleccion) ? CAMPOS_PATCH[coleccion] : null
    const campos = acciones && Object.hasOwn(acciones, accion) ? acciones[accion] : null
    if (!campos || !idValido || !rutaExacta) {
      return responder(res, 404, { message: 'La acción solicitada no existe.' })
    }
    if (!cuerpoEsObjeto || Object.keys(cuerpo).length !== campos.length ||
      Object.keys(cuerpo).some((campo) => !campos.includes(campo))) {
      return responder(res, 400, { message: 'La acción recibió campos no permitidos o incompletos.' })
    }
    if (coleccion === 'pedidos' && !ESTADOS_PEDIDO.includes(cuerpo.status)) {
      return responder(res, 400, { message: 'El estado del pedido no es válido.' })
    }
    if (coleccion === 'usuarios' && accion === 'rol' && !ROLES_USUARIO.includes(cuerpo.role)) {
      return responder(res, 400, { message: 'El rol solicitado no es válido.' })
    }
    if (coleccion === 'usuarios' && accion === 'perfil' && !validarPerfil(cuerpo)) {
      return responder(res, 400, { message: 'Los datos del perfil no son válidos.' })
    }
  } else if (req.method === 'POST') {
    if (!rutaExacta || idTexto !== undefined || !Object.hasOwn(CAMPOS_POST, coleccion)) {
      return responder(res, 404, { message: 'La ruta de creación no existe.' })
    }
    if (!cuerpoEsObjeto || Object.keys(cuerpo).some((campo) => !CAMPOS_POST[coleccion].includes(campo))) {
      return responder(res, 400, { message: 'La solicitud contiene campos no permitidos o faltantes.' })
    }
  } else if (req.method === 'PUT') {
    if (coleccion !== 'productos' || !idValido || accion !== undefined || !rutaExacta) {
      return responder(res, 404, { message: 'La ruta de actualización no existe.' })
    }
    if (!cuerpoEsObjeto || Object.keys(cuerpo).length === 0 ||
      Object.keys(cuerpo).some((campo) => !CAMPOS_PUT_PRODUCTO.includes(campo))) {
      return responder(res, 400, { message: 'La solicitud contiene campos no permitidos o está vacía.' })
    }
  } else if (req.method === 'DELETE') {
    if (coleccion !== 'productos' || !idValido || accion !== undefined || !rutaExacta || cuerpo !== null) {
      return responder(res, 404, { message: 'La ruta de eliminación no existe.' })
    }
  } else {
    return responder(res, 405, { message: 'Método no permitido.' })
  }

  let items
  const archivo = path.join(carpetaDatabase, `${coleccion}.json`)
  try {
    items = JSON.parse(fs.readFileSync(archivo, 'utf8'))
    if (!Array.isArray(items)) throw new Error('La colección no contiene una lista.')
  } catch (error) {
    console.error(`Error al leer la colección ${coleccion}:`, error)
    return responder(res, 500, { message: 'No se pudo leer la colección solicitada.' })
  }

  const indice = items.findIndex((item) => item.id === id)

  if (req.method === 'POST') {
    if (secuencias === null) {
      return responder(res, 500, { message: 'No se inicializaron las secuencias de ids.' })
    }
    const mayorIdActual = items.reduce(
      (mayor, item) => Number.isSafeInteger(item.id) ? Math.max(mayor, item.id) : mayor,
      0,
    )
    const siguienteId = Math.max(secuencias[coleccion], mayorIdActual) + 1
    if (!Number.isSafeInteger(siguienteId)) {
      return responder(res, 500, { message: 'No se pudo asignar un id único.' })
    }
    secuencias[coleccion] = siguienteId
    try {
      fs.writeFileSync(archivoSecuencias, `${JSON.stringify(secuencias, null, 2)}\n`)
      const nuevo = coleccion === 'productos'
        ? { ...cuerpo, sold: 0, id: siguienteId }
        : { ...cuerpo, id: siguienteId }
      items.push(nuevo)
      fs.writeFileSync(archivo, `${JSON.stringify(items, null, 2)}\n`)
      return responder(res, 201, nuevo)
    } catch (error) {
      console.error(`Error al guardar la colección ${coleccion}:`, error)
      return responder(res, 500, { message: 'No se pudo guardar el nuevo registro.' })
    }
  }

  if (indice === -1) return responder(res, 404, { message: 'No existe el registro solicitado.' })

  if (req.method === 'PUT' || req.method === 'PATCH') {
    items[indice] = { ...items[indice], ...cuerpo, id }
    try {
      fs.writeFileSync(archivo, `${JSON.stringify(items, null, 2)}\n`)
    } catch (error) {
      console.error(`Error al guardar la colección ${coleccion}:`, error)
      return responder(res, 500, { message: 'No se pudo actualizar el registro.' })
    }
    if (coleccion === 'usuarios') {
      return responder(res, 200, usuarioPublico(items[indice]))
    }
    return responder(res, 200, items[indice])
  }

  if (req.method === 'DELETE') {
    items.splice(indice, 1)
    try {
      fs.writeFileSync(archivo, `${JSON.stringify(items, null, 2)}\n`)
    } catch (error) {
      console.error(`Error al guardar la colección ${coleccion}:`, error)
      return responder(res, 500, { message: 'No se pudo eliminar el registro.' })
    }
    return responder(res, 204)
  }

  return responder(res, 405, { message: 'Método no permitido.' })
}

/**
 * Valida los campos de perfil aceptados por el PATCH de usuarios.
 * @param {object} datos Datos del perfil recibidos en la solicitud.
 * @returns {boolean} Si los campos y sus valores cumplen las reglas del perfil.
 */
function validarPerfil(datos) {
  const direccion = datos.shippingAddress
  const camposDireccion = ['street', 'city', 'province', 'postalCode']
  return (
    typeof datos.name === 'string' &&
    esNombreValido(datos.name) &&
    typeof datos.phone === 'string' &&
    (!datos.phone || /^\d+$/.test(datos.phone)) &&
    direccion !== null &&
    typeof direccion === 'object' &&
    !Array.isArray(direccion) &&
    Object.keys(direccion).length === camposDireccion.length &&
    Object.keys(direccion).every((campo) => camposDireccion.includes(campo)) &&
    camposDireccion.every((campo) => typeof direccion[campo] === 'string') &&
    (!direccion.city || esNombreValido(direccion.city)) &&
    (!direccion.province || esNombreValido(direccion.province))
  )
}

/**
 * Construye la representación pública del usuario, omitiendo datos sensibles como `passwordHash`.
 * @param {object} usuario Usuario almacenado en la colección local.
 * @returns {object} Datos del usuario aptos para devolver al cliente.
 */
function usuarioPublico(usuario) {
  return {
    id: usuario.id,
    name: usuario.name,
    email: usuario.email,
    phone: usuario.phone ?? '',
    shippingAddress: usuario.shippingAddress ?? {
      street: '',
      city: '',
      province: '',
      postalCode: '',
    },
    role: usuario.role,
    createdAt: usuario.createdAt,
  }
}

const archivoUsuarios = path.join(carpetaDatabase, 'usuarios.json')
function servirUsuarios() {
  const middlewareRegistro = crearMiddlewareRegistro(archivoUsuarios)
  const middlewareInicioSesion = crearMiddlewareInicioSesion(archivoUsuarios)

  return {
    name: 'servir-usuarios-local',
    configureServer(server) {
      server.middlewares.use(middlewareRegistro)
      server.middlewares.use(middlewareInicioSesion)
    },
    configurePreviewServer(server) {
      server.middlewares.use(middlewareRegistro)
      server.middlewares.use(middlewareInicioSesion)
    },
  }
}

/**
 * Sirve los JSON de la carpeta /database (fuera de frontend/) en la ruta /database/*,
 * en `npm run dev` y `npm run preview`, y simula las escrituras de las colecciones editables
 * (ver `escribirColeccion`). Se reemplaza por la API real cuando exista el backend.
 */
function servirDatabase() {
  function middleware(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return escribirColeccion(req, res)

    const nombre = decodeURIComponent(req.url.split('?')[0])
    const archivo = path.join(carpetaDatabase, nombre)

    const dentroDeDatabase = archivo.startsWith(carpetaDatabase + path.sep)
    if (!dentroDeDatabase || !archivo.endsWith('.json') || !fs.existsSync(archivo)) {
      res.statusCode = 404
      return res.end()
    }

    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    fs.createReadStream(archivo).pipe(res)
  }

  return {
    name: 'servir-database',
    configureServer(server) {
      inicializarSecuencias()
      server.middlewares.use('/database', middleware)
    },
    configurePreviewServer(server) {
      inicializarSecuencias()
      server.middlewares.use('/database', middleware)
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    babel({ presets: [reactCompilerPreset()] }),
    servirUsuarios(),
    servirDatabase(),
  ],
})
