<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import productosService from '../services/productos.service'
import categoriasService from '../services/categorias.service'

const productos = ref([])
const categorias = ref([])
const cargando = ref(true)
const error = ref('')
const mensaje = ref('')

/* ---------- Filtros ---------- */
const busqueda = ref('')
const filtroCategoria = ref('')
const filtroStock = ref('todos') // todos | bajo

/* ---------- Formulario (ventana) ---------- */
const formAbierto = ref(false)
const editandoId = ref(null)
const guardando = ref(false)
const errorForm = ref('')
const inputNombre = ref(null)

const unidades = ['unidad', 'porción', 'libra', 'kg', 'litro', 'galón', 'caja']

const vacio = () => ({
  nombre: '',
  categoria_id: '',
  precio: '',
  costo: '',
  stock: '',
  stock_minimo: '',
  unidad: 'unidad'
})
const form = ref(vacio())

/* ---------- Eliminar ---------- */
const porEliminar = ref(null)
const errorEliminar = ref('')
const eliminando = ref(false)

/* ---------- Utilidades ---------- */
let temporizador = null
const mostrarMensaje = (texto) => {
  mensaje.value = texto
  clearTimeout(temporizador)
  temporizador = setTimeout(() => (mensaje.value = ''), 3000)
}

const dinero = (n) =>
  'RD$ ' +
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

const cantidad = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })

const margen = (p) => {
  if (!p.precio) return '—'
  return Math.round(((p.precio - p.costo) / p.precio) * 100) + '%'
}

const estadoStock = (p) => {
  if (p.stock <= 0) return 'agotado'
  if (p.stock_minimo > 0 && p.stock <= p.stock_minimo) return 'bajo'
  return 'ok'
}

/* ---------- Datos calculados ---------- */
const filtrados = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  return productos.value.filter((p) => {
    if (q && !p.nombre.toLowerCase().includes(q)) return false
    if (filtroCategoria.value && String(p.categoria_id) !== String(filtroCategoria.value)) return false
    if (filtroStock.value === 'bajo' && estadoStock(p) === 'ok') return false
    return true
  })
})

const totalBajo = computed(() => productos.value.filter((p) => estadoStock(p) !== 'ok').length)
const valorInventario = computed(() =>
  productos.value.reduce((suma, p) => suma + p.stock * p.costo, 0)
)

/* ---------- Carga ---------- */
const cargar = async () => {
  cargando.value = true
  error.value = ''
  try {
    const [prods, cats] = await Promise.all([productosService.listar(), categoriasService.listar()])
    productos.value = prods
    categorias.value = cats
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}

/* ---------- Crear y editar ---------- */
const abrirNuevo = async () => {
  editandoId.value = null
  form.value = vacio()
  errorForm.value = ''
  formAbierto.value = true
  await nextTick()
  inputNombre.value?.focus()
}

const abrirEditar = async (p) => {
  editandoId.value = p.id
  form.value = {
    nombre: p.nombre,
    categoria_id: p.categoria_id ?? '',
    precio: p.precio,
    costo: p.costo,
    stock: p.stock,
    stock_minimo: p.stock_minimo,
    unidad: p.unidad
  }
  errorForm.value = ''
  formAbierto.value = true
  await nextTick()
  inputNombre.value?.focus()
}

const cerrarForm = () => {
  formAbierto.value = false
  errorForm.value = ''
}

const guardar = async () => {
  const nombre = form.value.nombre.trim()
  if (!nombre) {
    errorForm.value = 'El nombre es obligatorio'
    return
  }

  const numeros = {
    precio: Number(form.value.precio || 0),
    costo: Number(form.value.costo || 0),
    stock: Number(form.value.stock || 0),
    stock_minimo: Number(form.value.stock_minimo || 0)
  }
  if (Object.values(numeros).some((n) => Number.isNaN(n) || n < 0)) {
    errorForm.value = 'Precio, costo y stock deben ser números mayores o iguales a 0'
    return
  }

  const datos = {
    nombre,
    categoria_id: form.value.categoria_id || null,
    unidad: form.value.unidad,
    ...numeros
  }

  guardando.value = true
  errorForm.value = ''
  try {
    if (editandoId.value) {
      await productosService.actualizar(editandoId.value, datos)
      mostrarMensaje('Producto actualizado')
    } else {
      await productosService.crear(datos)
      mostrarMensaje('Producto creado')
    }
    formAbierto.value = false
    await cargar()
  } catch (e) {
    errorForm.value = e.message
  } finally {
    guardando.value = false
  }
}

/* ---------- Eliminar ---------- */
const pedirEliminar = (p) => {
  porEliminar.value = p
  errorEliminar.value = ''
}

const cancelarEliminar = () => {
  porEliminar.value = null
  errorEliminar.value = ''
}

const confirmarEliminar = async () => {
  eliminando.value = true
  errorEliminar.value = ''
  try {
    await productosService.eliminar(porEliminar.value.id)
    porEliminar.value = null
    mostrarMensaje('Producto desactivado')
    await cargar()
  } catch (e) {
    errorEliminar.value = e.message
  } finally {
    eliminando.value = false
  }
}

const alPresionarTecla = (e) => {
  if (e.key !== 'Escape') return
  if (porEliminar.value) cancelarEliminar()
  else if (formAbierto.value) cerrarForm()
}

onMounted(() => {
  cargar()
  window.addEventListener('keydown', alPresionarTecla)
})

onUnmounted(() => {
  clearTimeout(temporizador)
  window.removeEventListener('keydown', alPresionarTecla)
})
</script>

<template>
  <div class="pagina">
    <div class="encabezado">
      <p class="descripcion">Administra los productos que vendes y su stock.</p>
      <button class="btn btn-primario" @click="abrirNuevo">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Nuevo producto
      </button>
    </div>

    <!-- Mensajes -->
    <div v-if="error" class="aviso aviso-error">{{ error }}</div>
    <Transition name="page">
      <div v-if="mensaje" class="aviso aviso-ok">{{ mensaje }}</div>
    </Transition>

    <!-- Resumen -->
    <div class="resumen">
      <div class="dato card">
        <small>Productos</small>
        <strong class="mono">{{ productos.length }}</strong>
      </div>
      <div class="dato card">
        <small>Con stock bajo</small>
        <strong class="mono" :class="{ rojo: totalBajo > 0 }">{{ totalBajo }}</strong>
      </div>
      <div class="dato card">
        <small>Valor del inventario</small>
        <strong class="mono">{{ dinero(valorInventario) }}</strong>
      </div>
    </div>

    <!-- Lista -->
    <div class="card lista">
      <div class="filtros">
        <div class="buscador">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" />
          </svg>
          <input v-model="busqueda" type="search" placeholder="Buscar producto..." />
        </div>

        <select v-model="filtroCategoria" class="filtro">
          <option value="">Todas las categorías</option>
          <option v-for="c in categorias" :key="c.id" :value="c.id">{{ c.nombre }}</option>
        </select>

        <div class="segmento">
          <button :class="{ activo: filtroStock === 'todos' }" @click="filtroStock = 'todos'">Todos</button>
          <button :class="{ activo: filtroStock === 'bajo' }" @click="filtroStock = 'bajo'">Stock bajo</button>
        </div>
      </div>

      <!-- Cargando -->
      <div v-if="cargando" class="esqueleto">
        <span v-for="n in 5" :key="n"></span>
      </div>

      <!-- Sin productos -->
      <div v-else-if="productos.length === 0" class="vacio">
        <div class="vacio-icono">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
            <path d="M3 8l9 5 9-5" />
            <path d="M12 13v8" />
          </svg>
        </div>
        <strong>Aún no hay productos</strong>
        <p>Crea tu primer producto para empezar a facturar y controlar tu inventario.</p>
        <button class="btn btn-primario" @click="abrirNuevo">Nuevo producto</button>
      </div>

      <!-- Sin resultados -->
      <div v-else-if="filtrados.length === 0" class="vacio">
        <strong>Sin resultados</strong>
        <p>No hay productos que coincidan con los filtros.</p>
      </div>

      <div v-else class="tabla-caja">
        <table class="tabla">
          <thead>
            <tr>
              <th>Producto</th>
              <th class="num">Precio</th>
              <th class="num ocultar">Costo</th>
              <th class="num ocultar">Margen</th>
              <th class="num">Stock</th>
              <th class="col-acciones"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in filtrados" :key="p.id">
              <td>
                <div class="nombre">{{ p.nombre }}</div>
                <small class="categoria">{{ p.categoria || 'Sin categoría' }}</small>
              </td>
              <td class="num mono">{{ dinero(p.precio) }}</td>
              <td class="num mono ocultar">{{ dinero(p.costo) }}</td>
              <td class="num mono ocultar">{{ margen(p) }}</td>
              <td class="num">
                <span class="mono">{{ cantidad(p.stock) }}</span>
                <small class="unidad">{{ p.unidad }}</small>
                <div v-if="estadoStock(p) === 'agotado'" class="chip chip-error">Agotado</div>
                <div v-else-if="estadoStock(p) === 'bajo'" class="chip chip-aviso">Stock bajo</div>
              </td>
              <td class="col-acciones">
                <button class="icono-btn" title="Editar" aria-label="Editar" @click="abrirEditar(p)">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                  </svg>
                </button>
                <button class="icono-btn peligro" title="Eliminar" aria-label="Eliminar" @click="pedirEliminar(p)">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M3 6h18" />
                    <path d="M8 6V4h8v2" />
                    <path d="M19 6l-1 14H6L5 6" />
                    <path d="M10 11v6M14 11v6" />
                  </svg>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Ventana: crear / editar -->
    <Transition name="modal">
      <div v-if="formAbierto" class="modal-fondo" @click.self="cerrarForm">
        <form class="modal modal-ancho card" role="dialog" aria-modal="true" @submit.prevent="guardar">
          <h3>{{ editandoId ? 'Editar producto' : 'Nuevo producto' }}</h3>

          <div v-if="errorForm" class="aviso aviso-error">{{ errorForm }}</div>

          <div class="campos">
            <div class="campo completo">
              <label for="nombre">Nombre</label>
              <input
                id="nombre"
                ref="inputNombre"
                v-model="form.nombre"
                type="text"
                placeholder="Ej: Coca-Cola 355ml"
                maxlength="80"
                autocomplete="off"
              />
            </div>

            <div class="campo">
              <label for="categoria">Categoría</label>
              <select id="categoria" v-model="form.categoria_id">
                <option value="">Sin categoría</option>
                <option v-for="c in categorias" :key="c.id" :value="c.id">{{ c.nombre }}</option>
              </select>
            </div>

            <div class="campo">
              <label for="unidad">Unidad</label>
              <select id="unidad" v-model="form.unidad">
                <option v-for="u in unidades" :key="u" :value="u">{{ u }}</option>
              </select>
            </div>

            <div class="campo">
              <label for="precio">Precio de venta (RD$)</label>
              <input id="precio" v-model="form.precio" type="number" min="0" step="0.01" placeholder="0.00" />
            </div>

            <div class="campo">
              <label for="costo">Costo (RD$)</label>
              <input id="costo" v-model="form.costo" type="number" min="0" step="0.01" placeholder="0.00" />
            </div>

            <div class="campo">
              <label for="stock">Stock {{ editandoId ? 'actual' : 'inicial' }}</label>
              <input
                id="stock"
                v-model="form.stock"
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                :disabled="!!editandoId"
              />
              <small v-if="editandoId" class="ayuda">El stock se ajusta desde Inventario.</small>
            </div>

            <div class="campo">
              <label for="minimo">Stock mínimo</label>
              <input id="minimo" v-model="form.stock_minimo" type="number" min="0" step="0.01" placeholder="0" />
              <small class="ayuda">Se avisa cuando baje de este número.</small>
            </div>
          </div>

          <div class="modal-acciones">
            <button type="button" class="btn btn-secundario" :disabled="guardando" @click="cerrarForm">
              Cancelar
            </button>
            <button type="submit" class="btn btn-primario" :disabled="guardando">
              {{ guardando ? 'Guardando...' : editandoId ? 'Guardar cambios' : 'Crear producto' }}
            </button>
          </div>
        </form>
      </div>
    </Transition>

    <!-- Ventana: confirmar eliminación -->
    <Transition name="modal">
      <div v-if="porEliminar" class="modal-fondo" @click.self="cancelarEliminar">
        <div class="modal card" role="dialog" aria-modal="true">
          <h3>¿Eliminar producto?</h3>
          <p>
            Se desactivará <strong>{{ porEliminar.nombre }}</strong>. Su historial de facturas se conserva.
          </p>
          <div v-if="errorEliminar" class="aviso aviso-error">{{ errorEliminar }}</div>
          <div class="modal-acciones">
            <button class="btn btn-secundario" :disabled="eliminando" @click="cancelarEliminar">
              Cancelar
            </button>
            <button class="btn btn-peligro" :disabled="eliminando" @click="confirmarEliminar">
              {{ eliminando ? 'Eliminando...' : 'Eliminar' }}
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.pagina {
  max-width: 1000px;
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
  font-size: 1.35rem;
}

.rojo {
  color: var(--rojo);
}

/* Lista */
.lista {
  overflow: hidden;
}

.filtros {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--borde);
}

.buscador {
  position: relative;
  flex: 1;
  min-width: 180px;
}

.buscador svg {
  position: absolute;
  top: 50%;
  left: 0.75rem;
  width: 1rem;
  height: 1rem;
  transform: translateY(-50%);
  color: #a8a29e;
  pointer-events: none;
}

.buscador input {
  padding: 0.55rem 0.8rem 0.55rem 2.2rem;
  font-size: 0.9rem;
}

.filtro {
  width: auto;
  min-width: 180px;
  padding: 0.55rem 0.8rem;
  font-size: 0.9rem;
}

.segmento {
  display: flex;
  padding: 3px;
  border-radius: 10px;
  background: #f0efed;
}

.segmento button {
  border: none;
  background: transparent;
  padding: 0.4rem 0.85rem;
  border-radius: 8px;
  font-family: var(--fuente);
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--texto-suave);
  cursor: pointer;
  transition: all 0.2s;
}

.segmento button.activo {
  background: var(--surface);
  color: var(--texto);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}

.tabla-caja {
  overflow-x: auto;
}

.nombre {
  font-weight: 500;
}

.categoria {
  color: var(--texto-suave);
  font-size: 0.82rem;
}

.num {
  text-align: right !important;
  white-space: nowrap;
}

.unidad {
  margin-left: 0.3rem;
  color: var(--texto-suave);
  font-size: 0.8rem;
}

.num .chip {
  margin-top: 0.25rem;
}

.col-acciones {
  width: 90px;
  text-align: right !important;
  white-space: nowrap;
}

/* Estados */
.esqueleto {
  padding: 1rem 1.25rem;
}

.esqueleto span {
  display: block;
  height: 18px;
  margin: 1.1rem 0;
  border-radius: 6px;
  background: linear-gradient(90deg, #f5f5f4 25%, #e7e5e4 50%, #f5f5f4 75%);
  background-size: 200% 100%;
  animation: brillo 1.2s ease-in-out infinite;
}

@keyframes brillo {
  from { background-position: 200% 0; }
  to { background-position: -200% 0; }
}

.vacio {
  padding: 3rem 1.5rem;
  text-align: center;
}

.vacio-icono {
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  margin: 0 auto 1rem;
  border-radius: 14px;
  background: var(--acento-suave);
  color: var(--acento);
}

.vacio-icono svg {
  width: 1.5rem;
  height: 1.5rem;
}

.vacio p {
  margin: 0.3rem 0 1.25rem;
  color: var(--texto-suave);
  font-size: 0.93rem;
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
  max-width: 400px;
  padding: 1.6rem;
  box-shadow: var(--sombra-fuerte);
}

.modal-ancho {
  max-width: 560px;
}

.modal h3 {
  margin: 0 0 1rem;
  font-size: 1.15rem;
}

.modal > p {
  margin: -0.4rem 0 1.25rem;
  color: var(--texto-suave);
}

.campos {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1rem;
  margin-bottom: 1.5rem;
}

.completo {
  grid-column: 1 / -1;
}

.ayuda {
  display: block;
  margin-top: 0.3rem;
  color: var(--texto-suave);
  font-size: 0.78rem;
}

input:disabled {
  background: #f5f5f4;
  color: var(--texto-suave);
  cursor: not-allowed;
}

.modal-acciones {
  display: flex;
  justify-content: flex-end;
  gap: 0.6rem;
}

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

@media (max-width: 720px) {
  .resumen {
    grid-template-columns: 1fr;
  }

  .ocultar {
    display: none;
  }

  .campos {
    grid-template-columns: 1fr;
  }
}
</style>