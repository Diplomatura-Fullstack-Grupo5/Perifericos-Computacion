import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import babel from '@rolldown/plugin-babel'
import { defineConfig } from 'vite'
import {crearMiddlewareInicioSesion, crearMiddlewareRegistro,} from './src/features/auth/services/usuariosMock.js'
import { esNombreValido } from './src/features/auth/utils/validarNombre.js'

const carpetaDatabase = fileURLToPath(new URL('../database', import.meta.url))

/** Colecciones de /database que se pueden modificar con POST, PUT, PATCH y DELETE. */
const COLECCIONES_EDITABLES = ['productos', 'pedidos', 'usuarios']

/**
 * Lee el cuerpo JSON de un pedido.
 * @param {import('node:http').IncomingMessage} req
 * @returns {Promise<any>} El objeto enviado, o `null` si el cuerpo está vacío.
 */
function leerCuerpo(req) {
  return new Promise((resolve, reject) => {
    let cuerpo = ''
    req.on('data', (parte) => {
      cuerpo += parte
    })
    req.on('end', () => {
      try {
        resolve(cuerpo ? JSON.parse(cuerpo) : null)
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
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
 * Simula las escrituras de la API sobre una colección de /database, guardando en su archivo JSON:
 * `POST /database/<coleccion>` agrega (con el id siguiente), `PUT /database/<coleccion>/:id` modifica
 * los campos enviados (los demás se conservan) y `DELETE /database/<coleccion>/:id` borra.
 * `PATCH /database/<coleccion>/:id/<accion>` modifica solo los campos enviados, para las acciones
 * puntuales de la API (ej. `PATCH /pedidos/:id/estado` con `{ "status": "enviado" }`).
 * Las reglas de negocio no van acá: las aplica el service de la feature, como hará el backend.
 * @param {import('node:http').IncomingMessage} req
 * @param {import('node:http').ServerResponse} res
 */
async function escribirColeccion(req, res) {
  const [, coleccion, idTexto, accion] = req.url.split('?')[0].split('/')
  const accionValida = accion === undefined || Boolean(accion)
  if (!COLECCIONES_EDITABLES.includes(coleccion) || !accionValida) {
    return responder(res, 404, { message: 'Colección no encontrada' })
  }

  const archivo = path.join(carpetaDatabase, `${coleccion}.json`)
  const items = JSON.parse(fs.readFileSync(archivo, 'utf8'))
  const id = Number(idTexto)
  const indice = items.findIndex((item) => item.id === id)

  let cuerpo
  try {
    cuerpo = await leerCuerpo(req)
  } catch {
    return responder(res, 400, { message: 'El cuerpo no es un JSON válido' })
  }

  const guardar = () => fs.writeFileSync(archivo, `${JSON.stringify(items, null, 2)}\n`)
  const cuerpoEsObjeto = cuerpo !== null && typeof cuerpo === 'object' && !Array.isArray(cuerpo)

  if (req.method === 'POST' && idTexto === undefined) {
    if (!cuerpoEsObjeto) return responder(res, 400, { message: 'Faltan los datos' })
    const nuevo = { id: Math.max(0, ...items.map((item) => item.id)) + 1, ...cuerpo }
    items.push(nuevo)
    guardar()
    return responder(res, 201, nuevo)
  }

  if (indice === -1) return responder(res, 404, { message: 'No existe' })

  if (req.method === 'PUT' || req.method === 'PATCH') {
    if (!cuerpoEsObjeto) return responder(res, 400, { message: 'Faltan los datos' })
    if (coleccion === 'usuarios') {
      const nombre = cuerpo.name ?? items[indice].name
      const telefono = cuerpo.phone ?? items[indice].phone ?? ''
      const ciudad = cuerpo.shippingAddress?.city ?? items[indice].shippingAddress?.city ?? ''
      const provincia = cuerpo.shippingAddress?.province ?? items[indice].shippingAddress?.province ?? ''
      if (!esNombreValido(nombre)) {
        return responder(res, 400, { message: 'El nombre completo solo puede contener letras.' })
      }
      if (typeof telefono !== 'string' || (telefono && !/^\d+$/.test(telefono))) {
        return responder(res, 400, { message: 'El teléfono solo puede contener números.' })
      }
      if (ciudad && !esNombreValido(ciudad)) {
        return responder(res, 400, { message: 'La ciudad solo puede contener letras.' })
      }
      if (provincia && !esNombreValido(provincia)) {
        return responder(res, 400, { message: 'La provincia solo puede contener letras.' })
      }
    }
    items[indice] = { ...items[indice], ...cuerpo, id }
    guardar()
    if (coleccion === 'usuarios') {
      const usuario = items[indice]
      const usuarioPublico = {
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
      return responder(res, 200, usuarioPublico)
    }
    return responder(res, 200, items[indice])
  }

  if (req.method === 'DELETE') {
    items.splice(indice, 1)
    guardar()
    return responder(res, 204)
  }

  return responder(res, 405, { message: 'Método no permitido' })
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
      server.middlewares.use('/database', middleware)
    },
    configurePreviewServer(server) {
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
