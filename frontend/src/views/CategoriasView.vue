<script setup>
import { ref, computed, nextTick, onMounted, onUnmounted } from 'vue'
import categoriasService from '../services/categorias.service'

const categorias = ref([])
const cargando = ref(true)
const guardando = ref(false)
const error = ref('')
const mensaje = ref('')
const busqueda = ref('')

const nombre = ref('')
const editandoId = ref(null)
const inputNombre = ref(null)

const porEliminar = ref(null)
const errorEliminar = ref('')
const eliminando = ref(false)

let temporizador = null
const mostrarMensaje = (texto) => {
  mensaje.value = texto
  clearTimeout(temporizador)
  temporizador = setTimeout(() => (mensaje.value = ''), 3000)
}

const filtradas = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  if (!q) return categorias.value
  return categorias.value.filter((c) => c.nombre.toLowerCase().includes(q))
})

const fecha = (valor) => {
  if (!valor) return ''
  const d = new Date(valor.replace(' ', 'T') + 'Z')
  return d.toLocaleDateString('es-DO', { day: '2-digit', month: 'short', year: 'numeric' })
}

const cargar = async () => {
  cargando.value = true
  error.value = ''
  try {
    categorias.value = await categoriasService.listar()
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}

const limpiarFormulario = () => {
  nombre.value = ''
  editandoId.value = null
}

const guardar = async () => {
  const texto = nombre.value.trim()
  if (!texto) {
    error.value = 'El nombre es obligatorio'
    return
  }

  guardando.value = true
  error.value = ''
  try {
    if (editandoId.value) {
      await categoriasService.actualizar(editandoId.value, { nombre: texto })
      mostrarMensaje('Categoría actualizada')
    } else {
      await categoriasService.crear({ nombre: texto })
      mostrarMensaje('Categoría creada')
    }
    limpiarFormulario()
    await cargar()
  } catch (e) {
    error.value = e.message
  } finally {
    guardando.value = false
  }
}

const editar = async (categoria) => {
  editandoId.value = categoria.id
  nombre.value = categoria.nombre
  error.value = ''
  await nextTick()
  inputNombre.value?.focus()
}

const pedirEliminar = (categoria) => {
  porEliminar.value = categoria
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
    await categoriasService.eliminar(porEliminar.value.id)
    if (editandoId.value === porEliminar.value.id) limpiarFormulario()
    porEliminar.value = null
    mostrarMensaje('Categoría eliminada')
    await cargar()
  } catch (e) {
    errorEliminar.value = e.message
  } finally {
    eliminando.value = false
  }
}

onMounted(cargar)
onUnmounted(() => clearTimeout(temporizador))
</script>

<template>
  <div class="pagina">
    <p class="descripcion">
      Organiza tus productos en grupos, por ejemplo: Bebidas, Platos fuertes o Postres.
    </p>

    <!-- Mensajes -->
    <div v-if="error" class="aviso aviso-error">{{ error }}</div>
    <Transition name="page">
      <div v-if="mensaje" class="aviso aviso-ok">{{ mensaje }}</div>
    </Transition>

    <!-- Formulario -->
    <form class="formulario card" @submit.prevent="guardar">
      <div class="campo">
        <label for="nombre">{{ editandoId ? 'Editar categoría' : 'Nueva categoría' }}</label>
        <input
          id="nombre"
          ref="inputNombre"
          v-model="nombre"
          type="text"
          placeholder="Nombre de la categoría"
          maxlength="60"
          autocomplete="off"
          :disabled="guardando"
          @keydown.esc="limpiarFormulario"
        />
      </div>

      <div class="acciones-form">
        <button type="submit" class="btn btn-primario" :disabled="guardando">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path v-if="!editandoId" d="M12 5v14M5 12h14" />
            <path v-else d="M5 13l4 4L19 7" />
          </svg>
          {{ guardando ? 'Guardando...' : editandoId ? 'Guardar cambios' : 'Agregar' }}
        </button>
        <button v-if="editandoId" type="button" class="btn btn-secundario" @click="limpiarFormulario">
          Cancelar
        </button>
      </div>
    </form>

    <!-- Lista -->
    <div class="card lista">
      <div class="lista-cabecera">
        <strong>
          Categorías
          <span class="contador mono">{{ categorias.length }}</span>
        </strong>

        <div class="buscador">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="M21 21l-4.3-4.3" />
          </svg>
          <input v-model="busqueda" type="search" placeholder="Buscar..." />
        </div>
      </div>

      <!-- Cargando -->
      <div v-if="cargando" class="esqueleto">
        <span v-for="n in 4" :key="n"></span>
      </div>

      <!-- Vacío -->
      <div v-else-if="categorias.length === 0" class="vacio">
        <div class="vacio-icono">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z" />
            <path d="M7.5 7.5h.01" />
          </svg>
        </div>
        <strong>Aún no hay categorías</strong>
        <p>Crea la primera arriba para empezar a organizar tus productos.</p>
      </div>

      <!-- Sin resultados -->
      <div v-else-if="filtradas.length === 0" class="vacio">
        <strong>Sin resultados</strong>
        <p>No hay categorías que coincidan con "{{ busqueda }}".</p>
      </div>

      <table v-else class="tabla">
        <thead>
          <tr>
            <th>Nombre</th>
            <th class="col-fecha">Creada</th>
            <th class="col-acciones"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="c in filtradas" :key="c.id" :class="{ 'fila-editando': c.id === editandoId }">
            <td class="nombre">{{ c.nombre }}</td>
            <td class="col-fecha">{{ fecha(c.creado_en) }}</td>
            <td class="col-acciones">
              <button class="icono-btn" title="Editar" aria-label="Editar" @click="editar(c)">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 20h9" />
                  <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z" />
                </svg>
              </button>
              <button class="icono-btn peligro" title="Eliminar" aria-label="Eliminar" @click="pedirEliminar(c)">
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

    <!-- Confirmación de eliminación -->
    <Transition name="modal">
      <div v-if="porEliminar" class="modal-fondo" @click.self="cancelarEliminar">
        <div class="modal card" role="dialog" aria-modal="true">
          <h3>¿Eliminar categoría?</h3>
          <p>
            Se eliminará <strong>{{ porEliminar.nombre }}</strong>. Esta acción no se puede deshacer.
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
  max-width: 760px;
}

.descripcion {
  margin: 0 0 1.5rem;
  color: var(--texto-suave);
}

/* Formulario */
.formulario {
  display: flex;
  align-items: flex-end;
  gap: 1rem;
  flex-wrap: wrap;
  padding: 1.25rem;
  margin-bottom: 1.5rem;
}

.campo {
  flex: 1;
  min-width: 220px;
}

.campo label {
  margin-bottom: 0.4rem;
}

.acciones-form {
  display: flex;
  gap: 0.6rem;
}

/* Lista */
.lista {
  overflow: hidden;
}

.lista-cabecera {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--borde);
}

.contador {
  margin-left: 0.4rem;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: #f5f5f4;
  color: var(--texto-suave);
  font-size: 0.75rem;
  font-weight: 600;
}

.buscador {
  position: relative;
  width: 210px;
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
  padding: 0.5rem 0.8rem 0.5rem 2.2rem;
  font-size: 0.9rem;
}

.nombre {
  font-weight: 500;
}

.col-fecha {
  color: var(--texto-suave);
  font-size: 0.9rem;
  white-space: nowrap;
}

.col-acciones {
  width: 90px;
  text-align: right !important;
  white-space: nowrap;
}

.fila-editando {
  background: var(--acento-suave) !important;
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
  margin: 0.3rem 0 0;
  color: var(--texto-suave);
  font-size: 0.93rem;
}

/* Modal */
.modal-fondo {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 1rem;
  background: rgba(28, 25, 23, 0.4);
  backdrop-filter: blur(2px);
}

.modal {
  width: 100%;
  max-width: 400px;
  padding: 1.6rem;
  box-shadow: var(--sombra-fuerte);
}

.modal h3 {
  margin: 0 0 0.5rem;
  font-size: 1.15rem;
}

.modal p {
  margin: 0 0 1.25rem;
  color: var(--texto-suave);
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

@media (max-width: 600px) {
  .buscador {
    width: 150px;
  }

  .col-fecha {
    display: none;
  }
}
</style>