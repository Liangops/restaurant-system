<script setup>
import { h, ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import mesasService from '../services/mesas.service'
import cuentasService from '../services/cuentas.service'
import productosService from '../services/productos.service'
import categoriasService from '../services/categorias.service'
import FacturarModal from '../components/FacturarModal.vue'

/* ---------- Iconos SVG ---------- */
const iconos = {
  plus: ['M12 5v14', 'M5 12h14'],
  minus: ['M5 12h14'],
  trash: ['M3 6h18', 'M8 6V4h8v2', 'M19 6l-1 14H6L5 6', 'M10 11v6', 'M14 11v6'],
  edit: ['M12 20h9', 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  users: ['M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2', 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M23 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2'],
  search: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M21 21l-4.3-4.3'],
  swap: ['M7 7h13', 'M16 3l4 4-4 4', 'M17 17H4', 'M8 13l-4 4 4 4'],
  bag: ['M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z', 'M3 6h18', 'M16 10a4 4 0 0 1-8 0'],
  truck: ['M1 3h15v13H1z', 'M16 8h4l3 3v5h-7z', 'M5.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z', 'M18.5 21a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z'],
  receipt: ['M6 2h12v20l-3-2-3 2-3-2-3 2V2z', 'M9 7h6', 'M9 11h6', 'M9 15h4']
}

const Icono = (props) =>
  h(
    'svg',
    {
      class: 'ico',
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.8,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': 'true'
    },
    (iconos[props.nombre] || []).map((d, i) => h('path', { d, key: i }))
  )
Icono.props = ['nombre']

/* ---------- Estado ---------- */
const mesas = ref([])
const cuentasAbiertas = ref([])
const productos = ref([])
const categorias = ref([])
const cargando = ref(true)
const error = ref('')
const mensaje = ref('')
const editando = ref(false)
const ahora = ref(Date.now())

/* Panel lateral de la cuenta */
const panelAbierto = ref(false)
const cuentaId = ref(null)
const detalle = ref(null)
const tab = ref('cuenta')
const busqueda = ref('')
const filtroCategoria = ref('')
const errorPanel = ref('')
const ocupado = ref(false)

/* Cobro */
const facturando = ref(false)
const cuentaFacturar = ref(null)

/* Ventanas */
const modal = ref(null) // 'abrir' | 'mesa' | 'mover' | 'cancelar' | 'eliminar-mesa'
const errorModal = ref('')
const guardando = ref(false)
const mesaSel = ref(null)
const personasAbrir = ref(1)
const formMesa = ref({ id: null, nombre: '', capacidad: 4 })
const mesaDestino = ref('')
const inputPersonas = ref(null)
const inputMesa = ref(null)

/* ---------- Utilidades ---------- */
let temporizadorMsg = null
const mostrarMensaje = (texto) => {
  mensaje.value = texto
  clearTimeout(temporizadorMsg)
  temporizadorMsg = setTimeout(() => (mensaje.value = ''), 3500)
}

const dinero = (n) =>
  'RD$ ' + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const num = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })

const hace = (valor) => {
  if (!valor) return ''
  const ms = ahora.value - new Date(valor.replace(' ', 'T') + 'Z').getTime()
  const min = Math.max(0, Math.floor(ms / 60000))
  if (min < 1) return 'ahora'
  if (min < 60) return `${min} min`
  const horas = Math.floor(min / 60)
  const resto = min % 60
  return resto ? `${horas} h ${resto} min` : `${horas} h`
}

const nombreCuenta = (c) => {
  if (c.tipo === 'mesa') return c.mesa || 'Mesa'
  return `${c.tipo === 'llevar' ? 'Para llevar' : 'Delivery'} #${c.id}`
}

/* ---------- Datos calculados ---------- */
const ocupadas = computed(() => mesas.value.filter((m) => m.estado === 'ocupada'))
const libres = computed(() => mesas.value.filter((m) => m.estado === 'libre'))
const pedidosExternos = computed(() => cuentasAbiertas.value.filter((c) => c.tipo !== 'mesa'))

const consumoTotal = computed(
  () =>
    ocupadas.value.reduce((s, m) => s + m.cuenta.total, 0) +
    pedidosExternos.value.reduce((s, c) => s + c.total, 0)
)

const personasTotal = computed(() => ocupadas.value.reduce((s, m) => s + m.cuenta.personas, 0))

const productosFiltrados = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  return productos.value
    .filter((p) => {
      if (q && !p.nombre.toLowerCase().includes(q)) return false
      if (filtroCategoria.value && String(p.categoria_id) !== String(filtroCategoria.value)) return false
      return true
    })
    .slice(0, 80)
})

const tituloPanel = computed(() => (detalle.value ? nombreCuenta(detalle.value) : 'Cuenta'))
const totalUnidades = computed(() => (detalle.value ? detalle.value.items.reduce((s, i) => s + i.cantidad, 0) : 0))

/* ---------- Carga ---------- */
const cargarListas = async () => {
  const [m, c] = await Promise.all([mesasService.listar(), cuentasService.listar('abierta')])
  mesas.value = m
  cuentasAbiertas.value = c
}

const cargarCatalogo = async () => {
  const [p, c] = await Promise.all([productosService.listar(), categoriasService.listar()])
  productos.value = p
  categorias.value = c
}

const recargarDetalle = async () => {
  if (!cuentaId.value) return
  try {
    detalle.value = await cuentasService.obtener(cuentaId.value)
    if (detalle.value.estado !== 'abierta') cerrarPanel()
  } catch (e) {
    errorPanel.value = e.message
  }
}

// Se ejecuta cada pocos segundos para mantener el consumo "en vivo"
const refrescar = async () => {
  try {
    await cargarListas()
    error.value = ''
    if (panelAbierto.value && !ocupado.value && !facturando.value) await recargarDetalle()
  } catch (e) {
    error.value = e.message
  }
}

/* ---------- Panel de cuenta ---------- */
const abrirPanel = async (id, pestana = 'cuenta', detalleInicial = null) => {
  cuentaId.value = id
  detalle.value = detalleInicial
  tab.value = pestana
  errorPanel.value = ''
  busqueda.value = ''
  filtroCategoria.value = ''
  panelAbierto.value = true
  if (!detalleInicial) await recargarDetalle()
  cargarCatalogo().catch(() => {})
}

const cerrarPanel = () => {
  panelAbierto.value = false
  cuentaId.value = null
  detalle.value = null
  errorPanel.value = ''
}

// Ejecuta una acción sobre la cuenta y actualiza todo con la respuesta
const accion = async (fn) => {
  ocupado.value = true
  errorPanel.value = ''
  try {
    const resultado = await fn()
    if (resultado) detalle.value = resultado
    await cargarListas()
  } catch (e) {
    errorPanel.value = e.message
  } finally {
    ocupado.value = false
  }
}

const agregar = (producto) =>
  accion(() => cuentasService.agregarItem(detalle.value.id, { producto_id: producto.id, cantidad: 1 }))

const quitar = (item) => accion(() => cuentasService.quitarItem(detalle.value.id, item.id))

const cambiarCantidad = (item, delta) => {
  const nueva = item.cantidad + delta
  if (nueva <= 0) return quitar(item)
  return accion(() => cuentasService.actualizarItem(detalle.value.id, item.id, { cantidad: nueva }))
}

const cambiarPersonas = (delta) => {
  const nuevas = detalle.value.personas + delta
  if (nuevas < 1 || nuevas > 100) return
  return accion(() =>
    cuentasService.actualizar(detalle.value.id, {
      personas: nuevas,
      cliente_id: detalle.value.cliente_id,
      nota: detalle.value.nota
    })
  )
}

/* ---------- Cobro ---------- */
const abrirFacturar = () => {
  if (!detalle.value || detalle.value.items.length === 0) return
  // Se guarda una copia: el panel se cierra al emitir la factura, pero el recibo debe seguir visible
  cuentaFacturar.value = { ...detalle.value }
  facturando.value = true
}

const cerrarFacturar = () => {
  facturando.value = false
  cuentaFacturar.value = null
}

const alFacturada = async (factura) => {
  cerrarPanel()
  mostrarMensaje(`Factura ${factura.encf} emitida. La cuenta quedó cerrada.`)
  try {
    await cargarListas()
  } catch (e) {
    error.value = e.message
  }
}

/* ---------- Mesas ---------- */
const clickMesa = (mesa) => {
  if (editando.value) {
    if (mesa.estado === 'ocupada') {
      mostrarMensaje('No se puede editar una mesa con cuenta abierta')
      return
    }
    abrirModalMesa(mesa)
    return
  }
  if (mesa.estado === 'libre') abrirModalAbrir(mesa)
  else abrirPanel(mesa.cuenta.id, 'cuenta')
}

const abrirModalAbrir = async (mesa) => {
  mesaSel.value = mesa
  personasAbrir.value = 1
  errorModal.value = ''
  modal.value = 'abrir'
  await nextTick()
  inputPersonas.value?.focus()
  inputPersonas.value?.select()
}

const confirmarAbrir = async () => {
  const personas = Number(personasAbrir.value)
  if (!Number.isInteger(personas) || personas < 1) {
    errorModal.value = 'Escribe un número de personas válido'
    return
  }
  guardando.value = true
  errorModal.value = ''
  try {
    const cuenta = await cuentasService.crear({ tipo: 'mesa', mesa_id: mesaSel.value.id, personas })
    cerrarModal()
    await cargarListas()
    abrirPanel(cuenta.id, 'productos', cuenta)
  } catch (e) {
    errorModal.value = e.message
  } finally {
    guardando.value = false
  }
}

const nuevoPedido = async (tipo) => {
  try {
    const cuenta = await cuentasService.crear({ tipo, personas: 1 })
    await cargarListas()
    abrirPanel(cuenta.id, 'productos', cuenta)
  } catch (e) {
    error.value = e.message
  }
}

const abrirModalMesa = async (mesa = null) => {
  formMesa.value = mesa
    ? { id: mesa.id, nombre: mesa.nombre, capacidad: mesa.capacidad }
    : { id: null, nombre: '', capacidad: 4 }
  errorModal.value = ''
  modal.value = 'mesa'
  await nextTick()
  inputMesa.value?.focus()
}

const guardarMesa = async () => {
  const nombre = formMesa.value.nombre.trim()
  if (!nombre) {
    errorModal.value = 'El nombre es obligatorio'
    return
  }
  const datos = { nombre, capacidad: Number(formMesa.value.capacidad || 4) }

  guardando.value = true
  errorModal.value = ''
  try {
    if (formMesa.value.id) {
      await mesasService.actualizar(formMesa.value.id, datos)
      mostrarMensaje('Mesa actualizada')
    } else {
      await mesasService.crear(datos)
      mostrarMensaje('Mesa creada')
    }
    cerrarModal()
    await cargarListas()
  } catch (e) {
    errorModal.value = e.message
  } finally {
    guardando.value = false
  }
}

const pedirEliminarMesa = (mesa) => {
  mesaSel.value = mesa
  errorModal.value = ''
  modal.value = 'eliminar-mesa'
}

const confirmarEliminarMesa = async () => {
  guardando.value = true
  errorModal.value = ''
  try {
    await mesasService.eliminar(mesaSel.value.id)
    cerrarModal()
    mostrarMensaje('Mesa eliminada')
    await cargarListas()
  } catch (e) {
    errorModal.value = e.message
  } finally {
    guardando.value = false
  }
}

/* ---------- Mover y cancelar cuenta ---------- */
const abrirModalMover = () => {
  mesaDestino.value = libres.value[0]?.id ?? ''
  errorModal.value = ''
  modal.value = 'mover'
}

const confirmarMover = async () => {
  if (!mesaDestino.value) return
  guardando.value = true
  errorModal.value = ''
  try {
    const resultado = await cuentasService.mover(detalle.value.id, mesaDestino.value)
    detalle.value = resultado
    cerrarModal()
    mostrarMensaje(`Cuenta movida a ${resultado.mesa}`)
    await cargarListas()
  } catch (e) {
    errorModal.value = e.message
  } finally {
    guardando.value = false
  }
}

const abrirModalCancelar = () => {
  errorModal.value = ''
  modal.value = 'cancelar'
}

const confirmarCancelar = async () => {
  guardando.value = true
  errorModal.value = ''
  try {
    await cuentasService.cancelar(detalle.value.id)
    cerrarModal()
    cerrarPanel()
    mostrarMensaje('Cuenta cancelada')
    await cargarListas()
  } catch (e) {
    errorModal.value = e.message
  } finally {
    guardando.value = false
  }
}

const cerrarModal = () => {
  modal.value = null
  errorModal.value = ''
}

/* ---------- Ciclo de vida ---------- */
let temporizadorRefresco = null
let temporizadorReloj = null

const alPresionarTecla = (e) => {
  if (e.key !== 'Escape') return
  if (facturando.value) return // la ventana de cobro maneja su propio Esc
  if (modal.value) cerrarModal()
  else if (panelAbierto.value) cerrarPanel()
}

onMounted(async () => {
  try {
    await Promise.all([cargarListas(), cargarCatalogo()])
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }

  temporizadorRefresco = setInterval(() => {
    if (!document.hidden) refrescar()
  }, 8000)
  temporizadorReloj = setInterval(() => (ahora.value = Date.now()), 30000)
  window.addEventListener('keydown', alPresionarTecla)
})

onUnmounted(() => {
  clearInterval(temporizadorRefresco)
  clearInterval(temporizadorReloj)
  clearTimeout(temporizadorMsg)
  window.removeEventListener('keydown', alPresionarTecla)
})
</script>

<template>
  <div class="pagina">
    <div class="encabezado">
      <p class="descripcion">Abre una mesa, agrega lo que consumen y mira el total de cada una en vivo.</p>
      <div class="acciones">
        <button class="btn btn-secundario" @click="nuevoPedido('llevar')">
          <Icono nombre="bag" /> Para llevar
        </button>
        <button class="btn btn-secundario" @click="nuevoPedido('delivery')">
          <Icono nombre="truck" /> Delivery
        </button>
        <button class="btn btn-secundario" @click="abrirModalMesa()">
          <Icono nombre="plus" /> Nueva mesa
        </button>
        <button class="btn" :class="editando ? 'btn-oscuro' : 'btn-secundario'" @click="editando = !editando">
          <Icono nombre="edit" /> {{ editando ? 'Listo' : 'Editar mesas' }}
        </button>
      </div>
    </div>

    <div v-if="error" class="aviso aviso-error">{{ error }}</div>
    <Transition name="page">
      <div v-if="mensaje" class="aviso aviso-ok">{{ mensaje }}</div>
    </Transition>

    <!-- Resumen -->
    <div class="resumen">
      <div class="dato card">
        <small>Mesas ocupadas</small>
        <strong class="mono">{{ ocupadas.length }} <span class="de">de {{ mesas.length }}</span></strong>
      </div>
      <div class="dato card">
        <small>Personas en el salón</small>
        <strong class="mono">{{ personasTotal }}</strong>
      </div>
      <div class="dato card dato-destacado">
        <small>Consumo en curso</small>
        <strong class="mono">{{ dinero(consumoTotal) }}</strong>
      </div>
    </div>

    <p v-if="editando" class="ayuda-edicion">
      Modo edición: toca una mesa libre para cambiar su nombre o capacidad, o elimínala con la papelera.
    </p>

    <!-- Mesas -->
    <div v-if="cargando" class="grid-mesas">
      <div v-for="n in 8" :key="n" class="mesa esqueleto"></div>
    </div>

    <div v-else-if="mesas.length === 0" class="card vacio">
      <strong>Aún no hay mesas</strong>
      <p>Crea tu primera mesa para empezar a tomar pedidos.</p>
      <button class="btn btn-primario" @click="abrirModalMesa()">Nueva mesa</button>
    </div>

    <div v-else class="grid-mesas">
      <div
        v-for="m in mesas"
        :key="m.id"
        class="mesa"
        :class="{ ocupada: m.estado === 'ocupada', edicion: editando }"
        role="button"
        tabindex="0"
        @click="clickMesa(m)"
        @keydown.enter="clickMesa(m)"
      >
        <div class="mesa-top">
          <strong>{{ m.nombre }}</strong>
          <span class="chip" :class="m.estado === 'ocupada' ? 'chip-aviso' : 'chip-ok'">
            {{ m.estado === 'ocupada' ? 'Ocupada' : 'Libre' }}
          </span>
        </div>

        <template v-if="m.cuenta">
          <div class="mesa-total mono">{{ dinero(m.cuenta.total) }}</div>
          <div class="mesa-meta">
            <span>{{ num(m.cuenta.num_items) }} {{ m.cuenta.num_items === 1 ? 'producto' : 'productos' }}</span>
            <span><Icono nombre="users" /> {{ m.cuenta.personas }}</span>
            <span><Icono nombre="clock" /> {{ hace(m.cuenta.abierta_en) }}</span>
          </div>
        </template>

        <template v-else>
          <div class="mesa-libre">
            <Icono nombre="users" /> Capacidad {{ m.capacidad }}
          </div>
        </template>

        <div v-if="editando && m.estado === 'libre'" class="mesa-edicion">
          <button class="icono-btn" title="Editar" aria-label="Editar" @click.stop="abrirModalMesa(m)">
            <Icono nombre="edit" />
          </button>
          <button class="icono-btn peligro" title="Eliminar" aria-label="Eliminar" @click.stop="pedirEliminarMesa(m)">
            <Icono nombre="trash" />
          </button>
        </div>
      </div>
    </div>

    <!-- Pedidos para llevar y delivery -->
    <section v-if="pedidosExternos.length" class="externos">
      <h2>Para llevar y delivery</h2>
      <div class="grid-mesas">
        <div
          v-for="c in pedidosExternos"
          :key="c.id"
          class="mesa ocupada"
          role="button"
          tabindex="0"
          @click="abrirPanel(c.id, 'cuenta')"
          @keydown.enter="abrirPanel(c.id, 'cuenta')"
        >
          <div class="mesa-top">
            <strong>{{ nombreCuenta(c) }}</strong>
            <Icono :nombre="c.tipo === 'llevar' ? 'bag' : 'truck'" />
          </div>
          <div class="mesa-total mono">{{ dinero(c.total) }}</div>
          <div class="mesa-meta">
            <span>{{ num(c.num_items) }} {{ c.num_items === 1 ? 'producto' : 'productos' }}</span>
            <span><Icono nombre="clock" /> {{ hace(c.abierta_en) }}</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Panel lateral de la cuenta -->
    <Transition name="drawer">
      <div v-if="panelAbierto" class="drawer-fondo" @click.self="cerrarPanel">
        <aside class="drawer" role="dialog" aria-modal="true">
          <header class="drawer-cab">
            <div>
              <h3>{{ tituloPanel }}</h3>
              <div v-if="detalle" class="drawer-meta">
                <span><Icono nombre="clock" /> {{ hace(detalle.abierta_en) }}</span>
                <span class="personas">
                  <Icono nombre="users" />
                  <button class="mini" :disabled="ocupado || detalle.personas <= 1" aria-label="Menos personas" @click="cambiarPersonas(-1)">
                    <Icono nombre="minus" />
                  </button>
                  <strong class="mono">{{ detalle.personas }}</strong>
                  <button class="mini" :disabled="ocupado" aria-label="Más personas" @click="cambiarPersonas(1)">
                    <Icono nombre="plus" />
                  </button>
                </span>
              </div>
            </div>
            <button class="icono-btn" aria-label="Cerrar" @click="cerrarPanel"><Icono nombre="close" /></button>
          </header>

          <div v-if="errorPanel" class="aviso aviso-error aviso-panel">{{ errorPanel }}</div>

          <div class="pestanas">
            <button :class="{ activa: tab === 'cuenta' }" @click="tab = 'cuenta'">
              Cuenta
              <span v-if="detalle" class="contador mono">{{ num(totalUnidades) }}</span>
            </button>
            <button :class="{ activa: tab === 'productos' }" @click="tab = 'productos'">Agregar productos</button>
          </div>

          <div class="drawer-cuerpo">
            <div v-if="!detalle" class="esqueleto-lista">
              <span v-for="n in 4" :key="n"></span>
            </div>

            <!-- Consumo -->
            <template v-else-if="tab === 'cuenta'">
              <div v-if="detalle.items.length === 0" class="vacio-panel">
                <strong>La cuenta está vacía</strong>
                <p>Agrega lo que pidieron los clientes.</p>
                <button class="btn btn-primario" @click="tab = 'productos'">
                  <Icono nombre="plus" /> Agregar productos
                </button>
              </div>

              <ul v-else class="items">
                <li v-for="i in detalle.items" :key="i.id" class="item">
                  <div class="item-info">
                    <div class="item-nombre">{{ i.descripcion }}</div>
                    <small class="mono">{{ dinero(i.precio_unitario) }} c/u</small>
                  </div>
                  <div class="cantidad">
                    <button class="mini" :disabled="ocupado" aria-label="Quitar uno" @click="cambiarCantidad(i, -1)">
                      <Icono nombre="minus" />
                    </button>
                    <strong class="mono">{{ num(i.cantidad) }}</strong>
                    <button class="mini" :disabled="ocupado" aria-label="Agregar uno" @click="cambiarCantidad(i, 1)">
                      <Icono nombre="plus" />
                    </button>
                  </div>
                  <div class="item-total mono">{{ dinero(i.total) }}</div>
                  <button class="icono-btn peligro" :disabled="ocupado" title="Quitar" aria-label="Quitar" @click="quitar(i)">
                    <Icono nombre="trash" />
                  </button>
                </li>
              </ul>
            </template>

            <!-- Selector de productos -->
            <template v-else>
              <div class="filtros-prod">
                <div class="buscador">
                  <Icono nombre="search" />
                  <input v-model="busqueda" type="search" placeholder="Buscar producto..." />
                </div>
                <select v-model="filtroCategoria">
                  <option value="">Todas las categorías</option>
                  <option v-for="c in categorias" :key="c.id" :value="c.id">{{ c.nombre }}</option>
                </select>
              </div>

              <p v-if="productos.length === 0" class="sin-productos">
                Aún no hay productos. Créalos en Inventario &gt; Productos.
              </p>
              <p v-else-if="productosFiltrados.length === 0" class="sin-productos">
                No hay productos que coincidan.
              </p>

              <ul v-else class="lista-prod">
                <li v-for="p in productosFiltrados" :key="p.id">
                  <button class="prod" :disabled="ocupado" @click="agregar(p)">
                    <div>
                      <div class="prod-nombre">{{ p.nombre }}</div>
                      <small>{{ p.categoria || 'Sin categoría' }}</small>
                    </div>
                    <span class="prod-precio mono">{{ dinero(p.precio) }}</span>
                    <span class="prod-mas"><Icono nombre="plus" /></span>
                  </button>
                </li>
              </ul>
            </template>
          </div>

          <footer v-if="detalle" class="drawer-pie">
            <div class="totales">
              <div><span>Subtotal</span><span class="mono">{{ dinero(detalle.subtotal) }}</span></div>
              <div><span>ITBIS</span><span class="mono">{{ dinero(detalle.itbis) }}</span></div>
              <div v-if="detalle.tipo === 'mesa'"><span>Propina</span><span class="mono">{{ dinero(detalle.propina) }}</span></div>
              <div class="total"><span>Total</span><span class="mono">{{ dinero(detalle.total) }}</span></div>
            </div>

            <div class="pie-acciones">
              <button v-if="detalle.tipo === 'mesa'" class="btn btn-secundario" :disabled="ocupado" @click="abrirModalMover">
                <Icono nombre="swap" /> Mover
              </button>
              <button class="btn btn-peligro" :disabled="ocupado" @click="abrirModalCancelar">Cancelar cuenta</button>
              <button
                class="btn btn-primario facturar"
                :disabled="ocupado || detalle.items.length === 0"
                :title="detalle.items.length === 0 ? 'Agrega productos para poder facturar' : ''"
                @click="abrirFacturar"
              >
                <Icono nombre="receipt" /> Facturar
              </button>
            </div>
          </footer>
        </aside>
      </div>
    </Transition>

    <!-- Ventanas -->
    <Transition name="modal">
      <div v-if="modal" class="modal-fondo" @click.self="cerrarModal">
        <!-- Abrir mesa -->
        <form v-if="modal === 'abrir'" class="modal card" role="dialog" aria-modal="true" @submit.prevent="confirmarAbrir">
          <h3>Abrir {{ mesaSel.nombre }}</h3>
          <div v-if="errorModal" class="aviso aviso-error">{{ errorModal }}</div>
          <div class="campo">
            <label for="personas">¿Cuántas personas?</label>
            <input id="personas" ref="inputPersonas" v-model="personasAbrir" type="number" min="1" max="100" />
            <small class="ayuda">Capacidad de la mesa: {{ mesaSel.capacidad }}</small>
          </div>
          <div class="modal-acciones">
            <button type="button" class="btn btn-secundario" :disabled="guardando" @click="cerrarModal">Cancelar</button>
            <button type="submit" class="btn btn-primario" :disabled="guardando">
              {{ guardando ? 'Abriendo...' : 'Abrir mesa' }}
            </button>
          </div>
        </form>

        <!-- Crear / editar mesa -->
        <form v-else-if="modal === 'mesa'" class="modal card" role="dialog" aria-modal="true" @submit.prevent="guardarMesa">
          <h3>{{ formMesa.id ? 'Editar mesa' : 'Nueva mesa' }}</h3>
          <div v-if="errorModal" class="aviso aviso-error">{{ errorModal }}</div>
          <div class="campos">
            <div class="campo">
              <label for="nombre-mesa">Nombre</label>
              <input id="nombre-mesa" ref="inputMesa" v-model="formMesa.nombre" type="text" maxlength="30" placeholder="Ej: Mesa 11" autocomplete="off" />
            </div>
            <div class="campo">
              <label for="capacidad">Capacidad</label>
              <input id="capacidad" v-model="formMesa.capacidad" type="number" min="1" max="50" />
            </div>
          </div>
          <div class="modal-acciones">
            <button type="button" class="btn btn-secundario" :disabled="guardando" @click="cerrarModal">Cancelar</button>
            <button type="submit" class="btn btn-primario" :disabled="guardando">
              {{ guardando ? 'Guardando...' : formMesa.id ? 'Guardar cambios' : 'Crear mesa' }}
            </button>
          </div>
        </form>

        <!-- Mover cuenta -->
        <form v-else-if="modal === 'mover'" class="modal card" role="dialog" aria-modal="true" @submit.prevent="confirmarMover">
          <h3>Mover cuenta</h3>
          <div v-if="errorModal" class="aviso aviso-error">{{ errorModal }}</div>
          <p v-if="libres.length === 0" class="texto-modal">No hay mesas libres para mover esta cuenta.</p>
          <div v-else class="campo">
            <label for="destino">Mover a</label>
            <select id="destino" v-model="mesaDestino">
              <option v-for="m in libres" :key="m.id" :value="m.id">{{ m.nombre }}</option>
            </select>
          </div>
          <div class="modal-acciones">
            <button type="button" class="btn btn-secundario" :disabled="guardando" @click="cerrarModal">Cancelar</button>
            <button type="submit" class="btn btn-primario" :disabled="guardando || !mesaDestino">
              {{ guardando ? 'Moviendo...' : 'Mover' }}
            </button>
          </div>
        </form>

        <!-- Cancelar cuenta -->
        <div v-else-if="modal === 'cancelar'" class="modal card" role="dialog" aria-modal="true">
          <h3>¿Cancelar la cuenta?</h3>
          <p class="texto-modal">
            Se cancelará <strong>{{ detalle ? nombreCuenta(detalle) : '' }}</strong> con todo lo que tiene agregado y
            la mesa quedará libre. Esta acción no se puede deshacer.
          </p>
          <div v-if="errorModal" class="aviso aviso-error">{{ errorModal }}</div>
          <div class="modal-acciones">
            <button class="btn btn-secundario" :disabled="guardando" @click="cerrarModal">Volver</button>
            <button class="btn btn-peligro" :disabled="guardando" @click="confirmarCancelar">
              {{ guardando ? 'Cancelando...' : 'Cancelar cuenta' }}
            </button>
          </div>
        </div>

        <!-- Eliminar mesa -->
        <div v-else-if="modal === 'eliminar-mesa'" class="modal card" role="dialog" aria-modal="true">
          <h3>¿Eliminar mesa?</h3>
          <p class="texto-modal">Se eliminará <strong>{{ mesaSel.nombre }}</strong>. El historial de cuentas anteriores se conserva.</p>
          <div v-if="errorModal" class="aviso aviso-error">{{ errorModal }}</div>
          <div class="modal-acciones">
            <button class="btn btn-secundario" :disabled="guardando" @click="cerrarModal">Cancelar</button>
            <button class="btn btn-peligro" :disabled="guardando" @click="confirmarEliminarMesa">
              {{ guardando ? 'Eliminando...' : 'Eliminar' }}
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Cobro y recibo -->
    <FacturarModal
      v-if="facturando && cuentaFacturar"
      :cuenta="cuentaFacturar"
      @cerrar="cerrarFacturar"
      @facturada="alFacturada"
    />
  </div>
</template>

<style scoped>
.pagina {
  max-width: 1100px;
}

.ico {
  width: 1.05rem;
  height: 1.05rem;
  flex-shrink: 0;
}

.encabezado {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  margin-bottom: 1.5rem;
}

.descripcion {
  margin: 0;
  color: var(--texto-suave);
}

.acciones {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

/* Resumen */
.resumen {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.dato {
  padding: 1rem 1.25rem;
}

.dato small {
  display: block;
  margin-bottom: 0.25rem;
  color: var(--texto-suave);
  font-size: 0.8rem;
}

.dato strong {
  font-size: 1.4rem;
}

.dato .de {
  font-family: var(--fuente);
  font-size: 0.9rem;
  font-weight: 400;
  color: var(--texto-suave);
}

.dato-destacado {
  border-color: #a7f3d0;
  background: var(--acento-suave);
}

.dato-destacado strong {
  color: var(--acento-oscuro);
}

.ayuda-edicion {
  margin: 0 0 1rem;
  padding: 0.7rem 1rem;
  border-radius: 10px;
  background: #f5f5f4;
  color: var(--texto-suave);
  font-size: 0.9rem;
}

/* Mesas */
.grid-mesas {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 1rem;
}

.mesa {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  min-height: 130px;
  padding: 1rem 1.1rem;
  border: 1px solid var(--borde);
  border-radius: var(--radio);
  background: var(--surface);
  box-shadow: var(--sombra);
  cursor: pointer;
  transition: transform 0.2s, box-shadow 0.2s, border-color 0.2s;
}

.mesa:hover {
  transform: translateY(-3px);
  box-shadow: var(--sombra-fuerte);
}

.mesa:focus-visible {
  outline: 2px solid var(--acento);
  outline-offset: 2px;
}

.mesa.ocupada {
  border-color: #fcd34d;
  background: #fffdf5;
}

.mesa.edicion {
  border-style: dashed;
}

.mesa-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.mesa-total {
  font-size: 1.45rem;
  font-weight: 600;
}

.mesa-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem 0.9rem;
  color: var(--texto-suave);
  font-size: 0.82rem;
}

.mesa-meta span,
.mesa-libre {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
}

.mesa-meta .ico,
.mesa-libre .ico {
  width: 0.9rem;
  height: 0.9rem;
}

.mesa-libre {
  margin-top: auto;
  color: var(--texto-suave);
  font-size: 0.88rem;
}

.mesa-edicion {
  display: flex;
  gap: 0.25rem;
  margin-top: auto;
}

.mesa.esqueleto {
  background: linear-gradient(90deg, #f5f5f4 25%, #e7e5e4 50%, #f5f5f4 75%);
  background-size: 200% 100%;
  animation: brillo 1.2s ease-in-out infinite;
  cursor: default;
  box-shadow: none;
}

@keyframes brillo {
  from { background-position: 200% 0; }
  to { background-position: -200% 0; }
}

.externos {
  margin-top: 2rem;
}

.externos h2 {
  margin: 0 0 1rem;
  font-size: 1.05rem;
}

.vacio {
  padding: 3rem 1.5rem;
  text-align: center;
}

.vacio p {
  margin: 0.3rem 0 1.25rem;
  color: var(--texto-suave);
}

/* Panel lateral */
.drawer-fondo {
  position: fixed;
  inset: 0;
  z-index: 90;
  display: flex;
  justify-content: flex-end;
  background: rgba(28, 25, 23, 0.35);
}

.drawer {
  display: flex;
  flex-direction: column;
  width: min(480px, 100%);
  height: 100%;
  background: var(--surface);
  box-shadow: -12px 0 40px rgba(0, 0, 0, 0.15);
}

.drawer-cab {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.25rem 1.25rem 0.9rem;
}

.drawer-cab h3 {
  margin: 0 0 0.35rem;
  font-size: 1.3rem;
}

.drawer-meta {
  display: flex;
  align-items: center;
  gap: 1.1rem;
  flex-wrap: wrap;
  color: var(--texto-suave);
  font-size: 0.88rem;
}

.drawer-meta > span {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}

.personas strong {
  min-width: 1.2rem;
  text-align: center;
  color: var(--texto);
}

.mini {
  display: inline-grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border: 1px solid var(--borde);
  border-radius: 8px;
  background: var(--surface);
  color: var(--texto);
  cursor: pointer;
  transition: background 0.15s, border-color 0.15s;
}

.mini .ico {
  width: 0.85rem;
  height: 0.85rem;
}

.mini:hover:not(:disabled) {
  background: #f5f5f4;
  border-color: #a8a29e;
}

.mini:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.aviso-panel {
  margin: 0 1.25rem 0.75rem;
}

.pestanas {
  display: flex;
  gap: 0.25rem;
  padding: 0 1.25rem;
  border-bottom: 1px solid var(--borde);
}

.pestanas button {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.7rem 0.9rem;
  margin-bottom: -1px;
  border: none;
  border-bottom: 2px solid transparent;
  background: transparent;
  font-family: var(--fuente);
  font-size: 0.92rem;
  font-weight: 600;
  color: var(--texto-suave);
  cursor: pointer;
  transition: color 0.2s, border-color 0.2s;
}

.pestanas button:hover {
  color: var(--texto);
}

.pestanas button.activa {
  color: var(--acento-oscuro);
  border-bottom-color: var(--acento);
}

.contador {
  padding: 0.05rem 0.5rem;
  border-radius: 999px;
  background: #f5f5f4;
  font-size: 0.75rem;
}

.drawer-cuerpo {
  flex: 1;
  overflow-y: auto;
  padding: 0.75rem 1.25rem;
}

.esqueleto-lista span {
  display: block;
  height: 44px;
  margin: 0.9rem 0;
  border-radius: 8px;
  background: linear-gradient(90deg, #f5f5f4 25%, #e7e5e4 50%, #f5f5f4 75%);
  background-size: 200% 100%;
  animation: brillo 1.2s ease-in-out infinite;
}

.vacio-panel {
  padding: 2.5rem 1rem;
  text-align: center;
}

.vacio-panel p {
  margin: 0.3rem 0 1.25rem;
  color: var(--texto-suave);
  font-size: 0.93rem;
}

/* Consumo */
.items {
  list-style: none;
  margin: 0;
  padding: 0;
}

.item {
  display: grid;
  grid-template-columns: 1fr auto auto auto;
  align-items: center;
  gap: 0.75rem;
  padding: 0.8rem 0;
  border-bottom: 1px solid var(--borde);
}

.item:last-child {
  border-bottom: none;
}

.item-nombre {
  font-weight: 500;
}

.item-info small {
  color: var(--texto-suave);
  font-size: 0.78rem;
}

.cantidad {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.cantidad strong {
  min-width: 1.4rem;
  text-align: center;
}

.item-total {
  min-width: 5.5rem;
  text-align: right;
  font-weight: 600;
  font-size: 0.9rem;
}

/* Selector de productos */
.filtros-prod {
  display: flex;
  gap: 0.6rem;
  margin-bottom: 0.75rem;
}

.buscador {
  position: relative;
  flex: 1;
}

.buscador .ico {
  position: absolute;
  top: 50%;
  left: 0.7rem;
  transform: translateY(-50%);
  color: #a8a29e;
  pointer-events: none;
}

.buscador input {
  padding: 0.55rem 0.8rem 0.55rem 2.2rem;
  font-size: 0.9rem;
}

.filtros-prod select {
  width: 160px;
  padding: 0.55rem 0.7rem;
  font-size: 0.9rem;
}

.sin-productos {
  padding: 2rem 0;
  text-align: center;
  color: var(--texto-suave);
}

.lista-prod {
  list-style: none;
  margin: 0;
  padding: 0;
}

.prod {
  display: grid;
  grid-template-columns: 1fr auto auto;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  padding: 0.7rem 0.5rem;
  border: none;
  border-bottom: 1px solid var(--borde);
  background: transparent;
  font-family: var(--fuente);
  text-align: left;
  cursor: pointer;
  transition: background 0.15s;
}

.prod:hover:not(:disabled) {
  background: var(--acento-suave);
}

.prod:disabled {
  opacity: 0.6;
  cursor: wait;
}

.prod-nombre {
  font-weight: 500;
}

.prod small {
  color: var(--texto-suave);
  font-size: 0.78rem;
}

.prod-precio {
  font-size: 0.9rem;
}

.prod-mas {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: var(--acento);
  color: #ffffff;
}

.prod-mas .ico {
  width: 0.95rem;
  height: 0.95rem;
}

/* Pie */
.drawer-pie {
  padding: 1rem 1.25rem 1.25rem;
  border-top: 1px solid var(--borde);
  background: #fafaf9;
}

.totales {
  margin-bottom: 1rem;
}

.totales > div {
  display: flex;
  justify-content: space-between;
  padding: 0.2rem 0;
  color: var(--texto-suave);
  font-size: 0.9rem;
}

.totales .total {
  margin-top: 0.4rem;
  padding-top: 0.6rem;
  border-top: 1px solid var(--borde);
  color: var(--texto);
  font-size: 1.25rem;
  font-weight: 700;
}

.pie-acciones {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.pie-acciones .facturar {
  flex: 1;
  min-width: 130px;
}

/* Ventanas */
.modal-fondo {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 1rem;
  overflow-y: auto;
  background: rgba(28, 25, 23, 0.4);
  backdrop-filter: blur(2px);
}

.modal {
  width: 100%;
  max-width: 420px;
  padding: 1.6rem;
  box-shadow: var(--sombra-fuerte);
}

.modal h3 {
  margin: 0 0 1rem;
  font-size: 1.15rem;
}

.texto-modal {
  margin: 0 0 1.25rem;
  color: var(--texto-suave);
}

.campos {
  display: grid;
  grid-template-columns: 1fr 120px;
  gap: 1rem;
}

.campo {
  margin-bottom: 1.25rem;
}

.ayuda {
  display: block;
  margin-top: 0.3rem;
  color: var(--texto-suave);
  font-size: 0.78rem;
}

.modal-acciones {
  display: flex;
  justify-content: flex-end;
  gap: 0.6rem;
}

/* Transiciones */
.modal-enter-active,
.modal-leave-active {
  transition: opacity 0.2s ease;
}

.modal-enter-active .modal,
.modal-leave-active .modal {
  transition: transform 0.2s ease;
}

.modal-enter-from,
.modal-leave-to {
  opacity: 0;
}

.modal-enter-from .modal,
.modal-leave-to .modal {
  transform: translateY(12px) scale(0.98);
}

.drawer-enter-active,
.drawer-leave-active {
  transition: opacity 0.25s ease;
}

.drawer-enter-active .drawer,
.drawer-leave-active .drawer {
  transition: transform 0.25s ease;
}

.drawer-enter-from,
.drawer-leave-to {
  opacity: 0;
}

.drawer-enter-from .drawer,
.drawer-leave-to .drawer {
  transform: translateX(100%);
}

@media (max-width: 720px) {
  .resumen {
    grid-template-columns: 1fr;
  }

  .grid-mesas {
    grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  }

  .item {
    grid-template-columns: 1fr auto;
  }

  .item-total {
    text-align: left;
  }
}
</style>