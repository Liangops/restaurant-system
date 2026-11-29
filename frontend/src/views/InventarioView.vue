<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import inventarioService from '../services/inventario.service'
import productosService from '../services/productos.service'

const productos = ref([])
const movimientos = ref([])
const cargando = ref(true)
const error = ref('')
const mensaje = ref('')

/* ---------- Filtros del historial ---------- */
const filtroTipo = ref('')
const filtroProducto = ref('')

/* ---------- Ventana de movimiento ---------- */
const formAbierto = ref(false)
const guardando = ref(false)
const errorForm = ref('')
const inputCantidad = ref(null)

const tipos = [
  { id: 'entrada', nombre: 'Entrada' },
  { id: 'salida', nombre: 'Salida' },
  { id: 'ajuste', nombre: 'Ajuste' }
]

const form = ref({ tipo: 'entrada', producto_id: '', cantidad: '', motivo: '' })

/* ---------- Utilidades ---------- */
let temporizador = null
const mostrarMensaje = (texto) => {
  mensaje.value = texto
  clearTimeout(temporizador)
  temporizador = setTimeout(() => (mensaje.value = ''), 3000)
}

const num = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 })

const fechaHora = (valor) => {
  if (!valor) return ''
  const d = new Date(valor.replace(' ', 'T') + 'Z')
  return d.toLocaleString('es-DO', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const estadoStock = (p) => {
  if (p.stock <= 0) return 'agotado'
  if (p.stock_minimo > 0 && p.stock <= p.stock_minimo) return 'bajo'
  return 'ok'
}

const signo = (m) => {
  if (m.tipo === 'entrada') return '+'
  if (m.tipo === 'salida') return '−'
  return m.cantidad > 0 ? '+' : '−'
}

const claseTipo = (tipo) =>
  tipo === 'entrada' ? 'chip-ok' : tipo === 'salida' ? 'chip-error' : 'chip-aviso'

const nombreTipo = (tipo) => tipos.find((t) => t.id === tipo)?.nombre || tipo

/* ---------- Datos calculados ---------- */
const alertas = computed(() =>
  productos.value
    .filter((p) => estadoStock(p) !== 'ok')
    .sort((a, b) => a.stock - b.stock)
)

const movimientosFiltrados = computed(() =>
  movimientos.value.filter((m) => {
    if (filtroTipo.value && m.tipo !== filtroTipo.value) return false
    if (filtroProducto.value && String(m.producto_id) !== String(filtroProducto.value)) return false
    return true
  })
)

const productoSeleccionado = computed(() =>
  productos.value.find((p) => String(p.id) === String(form.value.producto_id))
)

// Stock que quedará después de registrar el movimiento
const stockResultante = computed(() => {
  const p = productoSeleccionado.value
  const c = Number(form.value.cantidad)
  if (!p || form.value.cantidad === '' || Number.isNaN(c)) return null
  if (form.value.tipo === 'entrada') return p.stock + c
  if (form.value.tipo === 'salida') return p.stock - c
  return c
})

const etiquetaCantidad = computed(() =>
  form.value.tipo === 'ajuste' ? 'Stock contado' : 'Cantidad'
)

/* ---------- Carga ---------- */
const cargar = async () => {
  cargando.value = true
  error.value = ''
  try {
    const [prods, movs] = await Promise.all([
      productosService.listar(),
      inventarioService.listarMovimientos({ limite: 200 })
    ])
    productos.value = prods
    movimientos.value = movs
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}

/* ---------- Registrar ---------- */
const abrirForm = async (tipo = 'entrada', productoId = '') => {
  form.value = { tipo, producto_id: productoId, cantidad: '', motivo: '' }
  errorForm.value = ''
  formAbierto.value = true
  await nextTick()
  inputCantidad.value?.focus()
}

const cerrarForm = () => {
  formAbierto.value = false
  errorForm.value = ''
}

const guardar = async () => {
  if (!form.value.producto_id) {
    errorForm.value = 'Selecciona un producto'
    return
  }
  const cantidad = Number(form.value.cantidad)
  if (form.value.cantidad === '' || Number.isNaN(cantidad)) {
    errorForm.value = 'Escribe una cantidad válida'
    return
  }
  if (form.value.tipo === 'salida' && productoSeleccionado.value && cantidad > productoSeleccionado.value.stock) {
    errorForm.value = `Stock insuficiente: solo hay ${num(productoSeleccionado.value.stock)} disponible`
    return
  }

  guardando.value = true
  errorForm.value = ''
  try {
    await inventarioService.registrarMovimiento({
      producto_id: Number(form.value.producto_id),
      tipo: form.value.tipo,
      cantidad,
      motivo: form.value.motivo.trim()
    })
    formAbierto.value = false
    mostrarMensaje('Movimiento registrado')
    await cargar()
  } catch (e) {
    errorForm.value = e.message
  } finally {
    guardando.value = false
  }
}

const alPresionarTecla = (e) => {
  if (e.key === 'Escape' && formAbierto.value) cerrarForm()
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
      <p class="descripcion">Registra entradas, salidas y ajustes. Cada movimiento actualiza el stock.</p>
      <button class="btn btn-primario" @click="abrirForm()">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 5v14M5 12h14" />
        </svg>
        Registrar movimiento
      </button>
    </div>

    <!-- Mensajes -->
    <div v-if="error" class="aviso aviso-error">{{ error }}</div>
    <Transition name="page">
      <div v-if="mensaje" class="aviso aviso-ok">{{ mensaje }}</div>
    </Transition>

    <!-- Alertas de stock -->
    <div v-if="!cargando && alertas.length" class="alertas card">
      <div class="alertas-cabecera">
        <strong>Requieren reposición</strong>
        <span class="chip chip-aviso">{{ alertas.length }}</span>
      </div>
      <div class="alertas-lista">
        <div v-for="p in alertas.slice(0, 6)" :key="p.id" class="alerta">
          <div>
            <div class="alerta-nombre">{{ p.nombre }}</div>
            <small>
              Stock <span class="mono">{{ num(p.stock) }}</span> · mínimo
              <span class="mono">{{ num(p.stock_minimo) }}</span> {{ p.unidad }}
            </small>
          </div>
          <div class="alerta-der">
            <span class="chip" :class="estadoStock(p) === 'agotado' ? 'chip-error' : 'chip-aviso'">
              {{ estadoStock(p) === 'agotado' ? 'Agotado' : 'Stock bajo' }}
            </span>
            <button class="btn btn-secundario btn-chico" @click="abrirForm('entrada', p.id)">Reponer</button>
          </div>
        </div>
      </div>
      <small v-if="alertas.length > 6" class="mas">Y {{ alertas.length - 6 }} más con stock bajo.</small>
    </div>

    <!-- Historial -->
    <div class="card lista">
      <div class="filtros">
        <strong class="titulo-lista">Historial de movimientos</strong>

        <select v-model="filtroTipo" class="filtro">
          <option value="">Todos los tipos</option>
          <option v-for="t in tipos" :key="t.id" :value="t.id">{{ t.nombre }}</option>
        </select>

        <select v-model="filtroProducto" class="filtro">
          <option value="">Todos los productos</option>
          <option v-for="p in productos" :key="p.id" :value="p.id">{{ p.nombre }}</option>
        </select>
      </div>

      <div v-if="cargando" class="esqueleto">
        <span v-for="n in 5" :key="n"></span>
      </div>

      <div v-else-if="movimientos.length === 0" class="vacio">
        <div class="vacio-icono">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M21 8l-9-5-9 5v8l9 5 9-5V8z" />
            <path d="M3 8l9 5 9-5" />
            <path d="M12 13v8" />
          </svg>
        </div>
        <strong>Aún no hay movimientos</strong>
        <p>Registra una entrada cuando recibas mercancía para empezar el historial.</p>
        <button class="btn btn-primario" @click="abrirForm()">Registrar movimiento</button>
      </div>

      <div v-else-if="movimientosFiltrados.length === 0" class="vacio">
        <strong>Sin resultados</strong>
        <p>No hay movimientos que coincidan con los filtros.</p>
      </div>

      <div v-else class="tabla-caja">
        <table class="tabla">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Producto</th>
              <th>Tipo</th>
              <th class="num">Cantidad</th>
              <th class="ocultar">Motivo</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in movimientosFiltrados" :key="m.id">
              <td class="fecha">{{ fechaHora(m.creado_en) }}</td>
              <td class="nombre">{{ m.producto }}</td>
              <td><span class="chip" :class="claseTipo(m.tipo)">{{ nombreTipo(m.tipo) }}</span></td>
              <td
                class="num mono cantidad"
                :class="m.tipo === 'entrada' || (m.tipo === 'ajuste' && m.cantidad > 0) ? 'mas-verde' : 'menos-rojo'"
              >
                {{ signo(m) }}{{ num(Math.abs(m.cantidad)) }}
                <small class="unidad">{{ m.unidad }}</small>
              </td>
              <td class="ocultar motivo">{{ m.motivo || '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Ventana: registrar movimiento -->
    <Transition name="modal">
      <div v-if="formAbierto" class="modal-fondo" @click.self="cerrarForm">
        <form class="modal card" role="dialog" aria-modal="true" @submit.prevent="guardar">
          <h3>Registrar movimiento</h3>

          <div v-if="errorForm" class="aviso aviso-error">{{ errorForm }}</div>

          <div class="segmento">
            <button
              v-for="t in tipos"
              :key="t.id"
              type="button"
              :class="{ activo: form.tipo === t.id }"
              @click="form.tipo = t.id"
            >
              {{ t.nombre }}
            </button>
          </div>

          <p class="explicacion">
            <template v-if="form.tipo === 'entrada'">Suma unidades al stock, por ejemplo al recibir mercancía.</template>
            <template v-else-if="form.tipo === 'salida'">Resta unidades del stock, por ejemplo por merma o consumo interno.</template>
            <template v-else>Escribe el stock que contaste físicamente y el sistema corrige la diferencia.</template>
          </p>

          <div class="campos">
            <div class="campo completo">
              <label for="producto">Producto</label>
              <select id="producto" v-model="form.producto_id">
                <option value="" disabled>Selecciona un producto</option>
                <option v-for="p in productos" :key="p.id" :value="p.id">
                  {{ p.nombre }} ({{ num(p.stock) }} {{ p.unidad }})
                </option>
              </select>
            </div>

            <div class="campo">
              <label for="cantidad">{{ etiquetaCantidad }}</label>
              <input
                id="cantidad"
                ref="inputCantidad"
                v-model="form.cantidad"
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
              />
            </div>

            <div class="campo">
              <label>Stock resultante</label>
              <div class="resultado mono" :class="{ negativo: stockResultante !== null && stockResultante < 0 }">
                <template v-if="stockResultante === null">—</template>
                <template v-else>{{ num(stockResultante) }} {{ productoSeleccionado?.unidad }}</template>
              </div>
            </div>

            <div class="campo completo">
              <label for="motivo">Motivo (opcional)</label>
              <input
                id="motivo"
                v-model="form.motivo"
                type="text"
                maxlength="120"
                placeholder="Ej: Compra a proveedor, conteo físico, merma..."
                autocomplete="off"
              />
            </div>
          </div>

          <div class="modal-acciones">
            <button type="button" class="btn btn-secundario" :disabled="guardando" @click="cerrarForm">
              Cancelar
            </button>
            <button type="submit" class="btn btn-primario" :disabled="guardando">
              {{ guardando ? 'Guardando...' : 'Registrar' }}
            </button>
          </div>
        </form>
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

/* Alertas */
.alertas {
  padding: 1.1rem 1.25rem;
  margin-bottom: 1.5rem;
  border-color: #fde68a;
  background: #fffdf5;
}

.alertas-cabecera {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-bottom: 0.5rem;
}

.alerta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.7rem 0;
  border-bottom: 1px solid #fef3c7;
}

.alerta:last-of-type {
  border-bottom: none;
}

.alerta-nombre {
  font-weight: 500;
}

.alerta small {
  color: var(--texto-suave);
}

.alerta-der {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-shrink: 0;
}

.btn-chico {
  padding: 0.4rem 0.85rem;
  font-size: 0.85rem;
}

.mas {
  display: block;
  margin-top: 0.4rem;
  color: var(--texto-suave);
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

.titulo-lista {
  margin-right: auto;
}

.filtro {
  width: auto;
  min-width: 170px;
  padding: 0.5rem 0.8rem;
  font-size: 0.9rem;
}

.tabla-caja {
  overflow-x: auto;
}

.fecha {
  color: var(--texto-suave);
  font-size: 0.88rem;
  white-space: nowrap;
}

.nombre {
  font-weight: 500;
}

.num {
  text-align: right !important;
  white-space: nowrap;
}

.cantidad {
  font-weight: 600;
}

.mas-verde {
  color: var(--acento-oscuro);
}

.menos-rojo {
  color: var(--rojo);
}

.unidad {
  margin-left: 0.25rem;
  color: var(--texto-suave);
  font-family: var(--fuente);
  font-size: 0.78rem;
  font-weight: 400;
}

.motivo {
  color: var(--texto-suave);
  font-size: 0.9rem;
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

/* Ventana */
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
  max-width: 500px;
  padding: 1.6rem;
  box-shadow: var(--sombra-fuerte);
}

.modal h3 {
  margin: 0 0 1rem;
  font-size: 1.15rem;
}

.segmento {
  display: flex;
  padding: 3px;
  border-radius: 10px;
  background: #f0efed;
}

.segmento button {
  flex: 1;
  border: none;
  background: transparent;
  padding: 0.5rem 0.85rem;
  border-radius: 8px;
  font-family: var(--fuente);
  font-size: 0.9rem;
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

.explicacion {
  margin: 0.75rem 0 1.25rem;
  color: var(--texto-suave);
  font-size: 0.9rem;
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

.resultado {
  display: flex;
  align-items: center;
  height: 44px;
  padding: 0 0.9rem;
  border: 1px dashed var(--borde);
  border-radius: 10px;
  background: #fafaf9;
  font-weight: 600;
}

.resultado.negativo {
  color: var(--rojo);
  border-color: #fecaca;
  background: var(--rojo-suave);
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
  .ocultar {
    display: none;
  }

  .campos {
    grid-template-columns: 1fr;
  }

  .alerta {
    flex-direction: column;
    align-items: flex-start;
  }

  .titulo-lista {
    width: 100%;
  }
}
</style>