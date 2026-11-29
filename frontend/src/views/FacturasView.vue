<script setup>
import { h, ref, computed, watch, onMounted, onUnmounted } from 'vue'
import facturasService from '../services/facturas.service'

/* ---------- Iconos SVG ---------- */
const iconos = {
  close: ['M6 6l12 12', 'M18 6L6 18'],
  printer: ['M6 9V2h12v7', 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2', 'M6 14h12v8H6z'],
  search: ['M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z', 'M21 21l-4.3-4.3'],
  eye: ['M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  list: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'],
  ban: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M5.6 5.6l12.8 12.8'],
  plus: ['M12 5v14', 'M5 12h14'],
  check: ['M5 13l4 4L19 7'],
  alert: ['M12 3l10 18H2L12 3z', 'M12 10v5', 'M12 18h.01']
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

/* ---------- Fechas (hora local) ---------- */
const pad = (n) => String(n).padStart(2, '0')
const aISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const hoy = () => aISO(new Date())

const presets = [
  { id: 'hoy', nombre: 'Hoy', rango: () => [hoy(), hoy()] },
  {
    id: 'semana',
    nombre: '7 días',
    rango: () => {
      const d = new Date()
      d.setDate(d.getDate() - 6)
      return [aISO(d), hoy()]
    }
  },
  {
    id: 'mes',
    nombre: 'Este mes',
    rango: () => {
      const d = new Date()
      d.setDate(1)
      return [aISO(d), hoy()]
    }
  },
  { id: 'todo', nombre: 'Todo', rango: () => ['', ''] }
]

/* ---------- Estado ---------- */
const facturas = ref([])
const cargando = ref(true)
const error = ref('')
const mensaje = ref('')

const desde = ref(hoy())
const hasta = ref(hoy())
const estado = ref('')
const busqueda = ref('')

const presetActivo = computed(
  () =>
    presets.find((p) => {
      const [a, b] = p.rango()
      return a === desde.value && b === hasta.value
    })?.id || ''
)

/* Detalle de factura */
const drawerAbierto = ref(false)
const detalle = ref(null)
const errorDetalle = ref('')

/* Anular */
const modalAnular = ref(false)
const motivo = ref('')
const errorAnular = ref('')
const anulando = ref(false)

/* Rangos de e-NCF */
const modalSec = ref(false)
const secuencias = ref([])
const cargandoSec = ref(false)
const errorSec = ref('')
const guardandoSec = ref(false)
const formSec = ref({ tipo_ecf: 'E32', desde: 1, hasta: 100, vencimiento: '' })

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

// Las fechas de las facturas se guardan en hora local
const fechaHora = (valor) => {
  if (!valor) return ''
  return new Date(valor.replace(' ', 'T')).toLocaleString('es-DO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const fechaCorta = (valor) => {
  if (!valor) return ''
  return new Date(valor.replace(' ', 'T')).toLocaleString('es-DO', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  })
}

const fechaSolo = (valor) => {
  if (!valor) return 'Sin vencimiento'
  const [a, m, d] = valor.split('-')
  return `${d}/${m}/${a}`
}

const origen = (f) => {
  if (f.tipo_cuenta === 'mesa') return (f.mesa || 'Mesa').replace(/ \[baja \d+\]$/, '')
  if (f.tipo_cuenta === 'llevar') return 'Para llevar'
  if (f.tipo_cuenta === 'delivery') return 'Delivery'
  return '—'
}

const nombresMetodo = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', transferencia: 'Transferencia' }

const estadosDgii = {
  pendiente: { texto: 'Pendiente DGII', clase: 'chip-aviso' },
  en_proceso: { texto: 'En proceso', clase: 'chip-aviso' },
  aceptado: { texto: 'Aceptado', clase: 'chip-ok' },
  aceptado_condicional: { texto: 'Aceptado condicional', clase: 'chip-aviso' },
  rechazado: { texto: 'Rechazado', clase: 'chip-error' }
}

const tituloFactura = (f) =>
  f.tipo_ecf === 'E31' ? 'Factura de crédito fiscal electrónica' : 'Factura de consumo electrónica'

const pad10 = (n) => String(n).padStart(10, '0')

/* ---------- Datos calculados ---------- */
const visibles = computed(() => {
  const q = busqueda.value.trim().toLowerCase()
  if (!q) return facturas.value
  return facturas.value.filter(
    (f) =>
      (f.encf || '').toLowerCase().includes(q) ||
      origen(f).toLowerCase().includes(q) ||
      (f.cliente || '').toLowerCase().includes(q)
  )
})

const validas = computed(() => facturas.value.filter((f) => f.estado !== 'anulada'))
const totalVentas = computed(() => validas.value.reduce((s, f) => s + f.total, 0))
const totalItbis = computed(() => validas.value.reduce((s, f) => s + f.itbis, 0))
const totalAnuladas = computed(() => facturas.value.length - validas.value.length)

const puedeAnular = computed(
  () =>
    detalle.value &&
    detalle.value.estado !== 'anulada' &&
    ['pendiente', 'rechazado'].includes(detalle.value.estado_dgii)
)

/* ---------- Carga ---------- */
const cargar = async () => {
  cargando.value = true
  error.value = ''
  try {
    const filtros = { limite: 500 }
    if (desde.value) filtros.desde = desde.value
    if (hasta.value) filtros.hasta = hasta.value
    if (estado.value) filtros.estado = estado.value
    facturas.value = await facturasService.listar(filtros)
  } catch (e) {
    error.value = e.message
  } finally {
    cargando.value = false
  }
}

watch([desde, hasta, estado], cargar)

const aplicarPreset = (p) => {
  const [a, b] = p.rango()
  desde.value = a
  hasta.value = b
}

/* ---------- Detalle ---------- */
const abrirDetalle = async (f) => {
  drawerAbierto.value = true
  detalle.value = null
  errorDetalle.value = ''
  try {
    detalle.value = await facturasService.obtener(f.id)
  } catch (e) {
    errorDetalle.value = e.message
  }
}

const cerrarDetalle = () => {
  drawerAbierto.value = false
  detalle.value = null
  errorDetalle.value = ''
}

const imprimir = () => window.print()

/* ---------- Anular ---------- */
const abrirAnular = () => {
  motivo.value = ''
  errorAnular.value = ''
  modalAnular.value = true
}

const cerrarAnular = () => {
  if (anulando.value) return
  modalAnular.value = false
  errorAnular.value = ''
}

const confirmarAnular = async () => {
  const texto = motivo.value.trim()
  if (!texto) {
    errorAnular.value = 'El motivo de la anulación es obligatorio'
    return
  }
  anulando.value = true
  errorAnular.value = ''
  try {
    detalle.value = await facturasService.anular(detalle.value.id, texto)
    modalAnular.value = false
    mostrarMensaje(`Factura ${detalle.value.encf} anulada. El inventario fue devuelto.`)
    await cargar()
  } catch (e) {
    errorAnular.value = e.message
  } finally {
    anulando.value = false
  }
}

/* ---------- Rangos de e-NCF ---------- */
const abrirSecuencias = async () => {
  modalSec.value = true
  errorSec.value = ''
  await cargarSecuencias()
}

const cargarSecuencias = async () => {
  cargandoSec.value = true
  try {
    secuencias.value = await facturasService.listarSecuencias()
  } catch (e) {
    errorSec.value = e.message
  } finally {
    cargandoSec.value = false
  }
}

const estadoSecuencia = (s) => {
  if (s.disponibles <= 0) return { texto: 'Agotada', clase: 'chip-error' }
  if (s.fecha_vencimiento && s.fecha_vencimiento < hoy()) return { texto: 'Vencida', clase: 'chip-error' }
  if (s.disponibles <= 10) return { texto: `Quedan ${s.disponibles}`, clase: 'chip-aviso' }
  return { texto: 'Activa', clase: 'chip-ok' }
}

const guardarSecuencia = async () => {
  guardandoSec.value = true
  errorSec.value = ''
  try {
    await facturasService.crearSecuencia({
      tipo_ecf: formSec.value.tipo_ecf,
      desde: Number(formSec.value.desde),
      hasta: Number(formSec.value.hasta),
      fecha_vencimiento: formSec.value.vencimiento
    })
    mostrarMensaje('Rango registrado')
    await cargarSecuencias()
  } catch (e) {
    errorSec.value = e.message
  } finally {
    guardandoSec.value = false
  }
}

/* ---------- Ciclo de vida ---------- */
const alPresionarTecla = (e) => {
  if (e.key !== 'Escape') return
  if (modalAnular.value) cerrarAnular()
  else if (modalSec.value) modalSec.value = false
  else if (drawerAbierto.value) cerrarDetalle()
}

onMounted(() => {
  cargar()
  window.addEventListener('keydown', alPresionarTecla)
})

onUnmounted(() => {
  clearTimeout(temporizadorMsg)
  window.removeEventListener('keydown', alPresionarTecla)
})
</script>

<template>
  <div class="pagina">
    <div class="encabezado">
      <p class="descripcion">Consulta las facturas emitidas, reimprímelas o anúlalas.</p>
      <button class="btn btn-secundario" @click="abrirSecuencias">
        <Icono nombre="list" /> Rangos de e-NCF
      </button>
    </div>

    <div v-if="error" class="aviso aviso-error">{{ error }}</div>
    <Transition name="page">
      <div v-if="mensaje" class="aviso aviso-ok">{{ mensaje }}</div>
    </Transition>

    <!-- Resumen del período -->
    <div class="resumen">
      <div class="dato card dato-destacado">
        <small>Ventas del período</small>
        <strong class="mono">{{ dinero(totalVentas) }}</strong>
      </div>
      <div class="dato card">
        <small>Facturas emitidas</small>
        <strong class="mono">{{ validas.length }}</strong>
      </div>
      <div class="dato card">
        <small>ITBIS cobrado</small>
        <strong class="mono">{{ dinero(totalItbis) }}</strong>
      </div>
      <div class="dato card">
        <small>Anuladas</small>
        <strong class="mono" :class="{ rojo: totalAnuladas > 0 }">{{ totalAnuladas }}</strong>
      </div>
    </div>

    <!-- Lista -->
    <div class="card lista">
      <div class="filtros">
        <div class="segmento">
          <button
            v-for="p in presets"
            :key="p.id"
            :class="{ activo: presetActivo === p.id }"
            @click="aplicarPreset(p)"
          >
            {{ p.nombre }}
          </button>
        </div>

        <div class="fechas">
          <input v-model="desde" type="date" aria-label="Desde" />
          <span>a</span>
          <input v-model="hasta" type="date" aria-label="Hasta" />
        </div>

        <select v-model="estado" class="filtro" aria-label="Estado">
          <option value="">Todas</option>
          <option value="pagada">Pagadas</option>
          <option value="anulada">Anuladas</option>
        </select>

        <div class="buscador">
          <Icono nombre="search" />
          <input v-model="busqueda" type="search" placeholder="Buscar e-NCF o mesa..." />
        </div>
      </div>

      <div v-if="cargando" class="esqueleto">
        <span v-for="n in 5" :key="n"></span>
      </div>

      <div v-else-if="facturas.length === 0" class="vacio">
        <div class="vacio-icono"><Icono nombre="list" /></div>
        <strong>No hay facturas en este período</strong>
        <p>Cambia el rango de fechas o factura una cuenta desde la pantalla de Mesas.</p>
      </div>

      <div v-else-if="visibles.length === 0" class="vacio">
        <strong>Sin resultados</strong>
        <p>No hay facturas que coincidan con "{{ busqueda }}".</p>
      </div>

      <div v-else class="tabla-caja">
        <table class="tabla">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>e-NCF</th>
              <th>Origen</th>
              <th class="ocultar">Pago</th>
              <th class="num">Total</th>
              <th>Estado</th>
              <th class="col-acciones"></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="f in visibles"
              :key="f.id"
              class="fila"
              :class="{ anulada: f.estado === 'anulada' }"
              @click="abrirDetalle(f)"
            >
              <td class="fecha">{{ fechaCorta(f.fecha) }}</td>
              <td class="mono encf">{{ f.encf }}</td>
              <td>{{ origen(f) }}</td>
              <td class="ocultar pago">{{ nombresMetodo[f.metodo_pago] || f.metodo_pago }}</td>
              <td class="num mono total">{{ dinero(f.total) }}</td>
              <td>
                <span class="chip" :class="f.estado === 'anulada' ? 'chip-error' : 'chip-ok'">
                  {{ f.estado === 'anulada' ? 'Anulada' : 'Pagada' }}
                </span>
                <div v-if="f.estado !== 'anulada'" class="dgii">
                  <span class="chip" :class="estadosDgii[f.estado_dgii]?.clase">
                    {{ estadosDgii[f.estado_dgii]?.texto }}
                  </span>
                </div>
              </td>
              <td class="col-acciones">
                <button class="icono-btn" title="Ver detalle" aria-label="Ver detalle" @click.stop="abrirDetalle(f)">
                  <Icono nombre="eye" />
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-if="facturas.length >= 500" class="limite">Mostrando las 500 facturas más recientes del período.</p>
      </div>
    </div>

    <!-- Detalle de la factura -->
    <Transition name="drawer">
      <div v-if="drawerAbierto" class="drawer-fondo" @click.self="cerrarDetalle">
        <aside class="drawer" role="dialog" aria-modal="true">
          <header class="drawer-cab">
            <div>
              <h3>Factura</h3>
              <small v-if="detalle" class="mono">{{ detalle.encf }}</small>
            </div>
            <button class="icono-btn" aria-label="Cerrar" @click="cerrarDetalle"><Icono nombre="close" /></button>
          </header>

          <div class="drawer-cuerpo">
            <div v-if="errorDetalle" class="aviso aviso-error">{{ errorDetalle }}</div>

            <div v-else-if="!detalle" class="esqueleto-lista">
              <span v-for="n in 5" :key="n"></span>
            </div>

            <template v-else>
              <div class="estados">
                <span class="chip" :class="detalle.estado === 'anulada' ? 'chip-error' : 'chip-ok'">
                  {{ detalle.estado === 'anulada' ? 'Anulada' : 'Pagada' }}
                </span>
                <span v-if="detalle.estado !== 'anulada'" class="chip" :class="estadosDgii[detalle.estado_dgii]?.clase">
                  {{ estadosDgii[detalle.estado_dgii]?.texto }}
                </span>
              </div>

              <div v-if="detalle.estado === 'anulada'" class="aviso aviso-error aviso-anulada">
                <strong>Anulada el {{ fechaHora(detalle.anulada_en) }}</strong>
                <span>Motivo: {{ detalle.motivo_anulacion }}</span>
              </div>

              <!-- Recibo imprimible -->
              <div class="recibo recibo-impresion">
                <div class="r-centro">
                  <strong class="r-titulo">{{ tituloFactura(detalle) }}</strong>
                  <div class="mono">{{ detalle.encf }}</div>
                  <div>{{ fechaHora(detalle.fecha) }}</div>
                  <div>{{ origen(detalle) }}</div>
                  <div v-if="detalle.cliente">Cliente: {{ detalle.cliente }}<template v-if="detalle.cliente_rnc"> ({{ detalle.cliente_rnc }})</template></div>
                  <div v-if="detalle.estado === 'anulada'" class="r-anulada">*** ANULADA ***</div>
                  <div class="r-copia">Copia</div>
                </div>

                <div class="r-linea"></div>

                <table>
                  <thead>
                    <tr>
                      <th>Cant.</th>
                      <th>Descripción</th>
                      <th class="der">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="i in detalle.items" :key="i.id">
                      <td>{{ num(i.cantidad) }}</td>
                      <td>{{ i.descripcion }}</td>
                      <td class="der mono">{{ num(i.total) }}</td>
                    </tr>
                  </tbody>
                </table>

                <div class="r-linea"></div>

                <div class="r-fila"><span>Subtotal</span><span class="mono">{{ dinero(detalle.subtotal) }}</span></div>
                <div class="r-fila"><span>ITBIS</span><span class="mono">{{ dinero(detalle.itbis) }}</span></div>
                <div v-if="detalle.propina > 0" class="r-fila">
                  <span>Propina legal</span><span class="mono">{{ dinero(detalle.propina) }}</span>
                </div>
                <div class="r-fila r-total"><span>Total</span><span class="mono">{{ dinero(detalle.total) }}</span></div>

                <div class="r-linea"></div>

                <div class="r-fila"><span>Pago</span><span>{{ nombresMetodo[detalle.metodo_pago] || detalle.metodo_pago }}</span></div>
              </div>

              <p v-if="detalle.estado !== 'anulada' && !puedeAnular" class="nota">
                Esta factura ya fue enviada o aceptada por la DGII, por eso no se puede anular. Se corrige con una nota de crédito (E34).
              </p>
            </template>
          </div>

          <footer v-if="detalle" class="drawer-pie">
            <button class="btn btn-secundario" @click="imprimir">
              <Icono nombre="printer" /> Imprimir
            </button>
            <button v-if="puedeAnular" class="btn btn-peligro" @click="abrirAnular">
              <Icono nombre="ban" /> Anular factura
            </button>
          </footer>
        </aside>
      </div>
    </Transition>

    <!-- Ventana: anular -->
    <Transition name="modal">
      <div v-if="modalAnular" class="modal-fondo" @click.self="cerrarAnular">
        <form class="modal card" role="dialog" aria-modal="true" @submit.prevent="confirmarAnular">
          <h3>¿Anular {{ detalle?.encf }}?</h3>
          <p class="texto-modal">
            La factura quedará anulada y lo que se descontó del inventario volverá al stock. Esta acción no se puede deshacer.
          </p>
          <div v-if="errorAnular" class="aviso aviso-error">{{ errorAnular }}</div>
          <div class="campo">
            <label for="motivo">Motivo de la anulación</label>
            <textarea id="motivo" v-model="motivo" rows="3" maxlength="200" placeholder="Ej: Error en el pedido"></textarea>
          </div>
          <div class="modal-acciones">
            <button type="button" class="btn btn-secundario" :disabled="anulando" @click="cerrarAnular">Volver</button>
            <button type="submit" class="btn btn-peligro" :disabled="anulando">
              {{ anulando ? 'Anulando...' : 'Anular factura' }}
            </button>
          </div>
        </form>
      </div>
    </Transition>

    <!-- Ventana: rangos de e-NCF -->
    <Transition name="modal">
      <div v-if="modalSec" class="modal-fondo" @click.self="modalSec = false">
        <div class="modal modal-ancho card" role="dialog" aria-modal="true">
          <header class="modal-cab">
            <h3>Rangos de e-NCF</h3>
            <button class="icono-btn" aria-label="Cerrar" @click="modalSec = false"><Icono nombre="close" /></button>
          </header>

          <p class="texto-modal">
            Cada factura toma el siguiente número disponible del rango. En producción, el rango lo autoriza la DGII.
          </p>

          <div v-if="errorSec" class="aviso aviso-error">{{ errorSec }}</div>

          <div v-if="cargandoSec" class="esqueleto-lista"><span v-for="n in 2" :key="n"></span></div>

          <p v-else-if="secuencias.length === 0" class="sin-sec">Aún no hay rangos registrados.</p>

          <ul v-else class="secuencias">
            <li v-for="s in secuencias" :key="s.id">
              <div>
                <strong class="mono">{{ s.tipo_ecf }}{{ pad10(s.desde) }} – {{ s.tipo_ecf }}{{ pad10(s.hasta) }}</strong>
                <small>
                  Siguiente: <span class="mono">{{ s.tipo_ecf }}{{ pad10(s.siguiente) }}</span> · Vence: {{ fechaSolo(s.fecha_vencimiento) }}
                </small>
              </div>
              <span class="chip" :class="estadoSecuencia(s).clase">{{ estadoSecuencia(s).texto }}</span>
            </li>
          </ul>

          <form class="form-sec" @submit.prevent="guardarSecuencia">
            <strong>Registrar un rango</strong>
            <div class="sec-campos">
              <div>
                <label for="sec-tipo">Tipo</label>
                <select id="sec-tipo" v-model="formSec.tipo_ecf">
                  <option value="E32">E32 Consumo</option>
                  <option value="E31">E31 Crédito fiscal</option>
                  <option value="E33">E33 Nota de débito</option>
                  <option value="E34">E34 Nota de crédito</option>
                </select>
              </div>
              <div>
                <label for="sec-desde">Desde</label>
                <input id="sec-desde" v-model="formSec.desde" type="number" min="1" />
              </div>
              <div>
                <label for="sec-hasta">Hasta</label>
                <input id="sec-hasta" v-model="formSec.hasta" type="number" min="1" />
              </div>
              <div>
                <label for="sec-venc">Vence (opcional)</label>
                <input id="sec-venc" v-model="formSec.vencimiento" type="date" />
              </div>
            </div>
            <button type="submit" class="btn btn-primario" :disabled="guardandoSec">
              <Icono nombre="plus" /> {{ guardandoSec ? 'Registrando...' : 'Registrar rango' }}
            </button>
          </form>
        </div>
      </div>
    </Transition>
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

/* Resumen */
.resumen {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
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
  font-size: 1.3rem;
}

.dato-destacado {
  border-color: #a7f3d0;
  background: var(--acento-suave);
}

.dato-destacado strong {
  color: var(--acento-oscuro);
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

.segmento {
  display: flex;
  padding: 3px;
  border-radius: 10px;
  background: #f0efed;
}

.segmento button {
  border: none;
  background: transparent;
  padding: 0.4rem 0.8rem;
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

.fechas {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  color: var(--texto-suave);
  font-size: 0.85rem;
}

.fechas input {
  width: auto;
  padding: 0.45rem 0.6rem;
  font-size: 0.85rem;
}

.filtro {
  width: auto;
  padding: 0.5rem 0.8rem;
  font-size: 0.88rem;
}

.buscador {
  position: relative;
  flex: 1;
  min-width: 170px;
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
  padding: 0.5rem 0.8rem 0.5rem 2.2rem;
  font-size: 0.88rem;
}

.tabla-caja {
  overflow-x: auto;
}

.fila {
  cursor: pointer;
}

.fila.anulada td:not(.col-acciones) {
  color: var(--texto-suave);
}

.fila.anulada .total,
.fila.anulada .encf {
  text-decoration: line-through;
}

.fecha {
  color: var(--texto-suave);
  font-size: 0.88rem;
  white-space: nowrap;
}

.encf {
  font-size: 0.85rem;
  white-space: nowrap;
}

.pago {
  color: var(--texto-suave);
  font-size: 0.9rem;
}

.num {
  text-align: right !important;
  white-space: nowrap;
}

.total {
  font-weight: 600;
}

.dgii {
  margin-top: 0.25rem;
}

.col-acciones {
  width: 56px;
  text-align: right !important;
}

.limite {
  margin: 0;
  padding: 0.75rem 1.25rem;
  border-top: 1px solid var(--borde);
  color: var(--texto-suave);
  font-size: 0.82rem;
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

.vacio-icono .ico {
  width: 1.5rem;
  height: 1.5rem;
}

.vacio p {
  margin: 0.3rem 0 0;
  color: var(--texto-suave);
  font-size: 0.93rem;
}

/* Panel de detalle */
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
  width: min(460px, 100%);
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
  border-bottom: 1px solid var(--borde);
}

.drawer-cab h3 {
  margin: 0 0 0.15rem;
  font-size: 1.25rem;
}

.drawer-cab small {
  color: var(--texto-suave);
}

.drawer-cuerpo {
  flex: 1;
  overflow-y: auto;
  padding: 1.1rem 1.25rem;
}

.esqueleto-lista span {
  display: block;
  height: 38px;
  margin: 0.9rem 0;
  border-radius: 8px;
  background: linear-gradient(90deg, #f5f5f4 25%, #e7e5e4 50%, #f5f5f4 75%);
  background-size: 200% 100%;
  animation: brillo 1.2s ease-in-out infinite;
}

.estados {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 0.9rem;
}

.aviso-anulada {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}

.nota {
  margin: 1rem 0 0;
  padding: 0.75rem 0.9rem;
  border-radius: 10px;
  background: #f5f5f4;
  color: var(--texto-suave);
  font-size: 0.85rem;
}

.drawer-pie {
  display: flex;
  gap: 0.6rem;
  flex-wrap: wrap;
  padding: 1rem 1.25rem 1.25rem;
  border-top: 1px solid var(--borde);
  background: #fafaf9;
}

/* Recibo */
.recibo {
  padding: 1.1rem 1.2rem;
  border: 1px dashed #d6d3d1;
  border-radius: 10px;
  background: #fffefb;
  font-size: 0.85rem;
}

.r-centro {
  text-align: center;
}

.r-titulo {
  display: block;
  margin-bottom: 0.2rem;
  font-size: 0.95rem;
}

.r-anulada {
  margin-top: 0.3rem;
  color: var(--rojo);
  font-weight: 700;
}

.r-copia {
  margin-top: 0.2rem;
  color: var(--texto-suave);
  font-size: 0.75rem;
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.r-linea {
  margin: 0.75rem 0;
  border-top: 1px dashed #d6d3d1;
}

.recibo table {
  width: 100%;
  border-collapse: collapse;
}

.recibo th {
  padding: 0 0 0.35rem;
  text-align: left;
  font-size: 0.72rem;
  font-weight: 600;
  color: var(--texto-suave);
  text-transform: uppercase;
}

.recibo td {
  padding: 0.15rem 0;
  vertical-align: top;
}

.recibo td:first-child {
  width: 2.5rem;
}

.der {
  text-align: right !important;
}

.r-fila {
  display: flex;
  justify-content: space-between;
  padding: 0.12rem 0;
}

.r-total {
  margin-top: 0.3rem;
  padding-top: 0.4rem;
  border-top: 1px solid #d6d3d1;
  font-size: 1.05rem;
  font-weight: 700;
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
  max-width: 440px;
  padding: 1.6rem;
  box-shadow: var(--sombra-fuerte);
}

.modal-ancho {
  max-width: 620px;
}

.modal h3 {
  margin: 0 0 0.75rem;
  font-size: 1.15rem;
}

.modal-cab {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.texto-modal {
  margin: 0 0 1.1rem;
  color: var(--texto-suave);
  font-size: 0.92rem;
}

.campo {
  margin-bottom: 1.25rem;
}

textarea {
  resize: vertical;
  min-height: 80px;
}

.modal-acciones {
  display: flex;
  justify-content: flex-end;
  gap: 0.6rem;
}

.sin-sec {
  margin: 0 0 1rem;
  padding: 1.25rem;
  border-radius: 10px;
  background: #f5f5f4;
  text-align: center;
  color: var(--texto-suave);
}

.secuencias {
  list-style: none;
  margin: 0 0 1.25rem;
  padding: 0;
  border: 1px solid var(--borde);
  border-radius: 12px;
}

.secuencias li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.8rem 1rem;
  border-bottom: 1px solid var(--borde);
}

.secuencias li:last-child {
  border-bottom: none;
}

.secuencias strong {
  display: block;
  font-size: 0.85rem;
}

.secuencias small {
  color: var(--texto-suave);
  font-size: 0.78rem;
}

.form-sec {
  padding-top: 1.1rem;
  border-top: 1px solid var(--borde);
}

.sec-campos {
  display: grid;
  grid-template-columns: 1.4fr 1fr 1fr 1.3fr;
  gap: 0.6rem;
  margin: 0.75rem 0 1rem;
}

.sec-campos label {
  font-size: 0.78rem;
}

.sec-campos input,
.sec-campos select {
  padding: 0.5rem 0.6rem;
  font-size: 0.88rem;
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

@media (max-width: 860px) {
  .resumen {
    grid-template-columns: repeat(2, 1fr);
  }

  .ocultar {
    display: none;
  }

  .sec-campos {
    grid-template-columns: 1fr 1fr;
  }
}
</style>

<!-- Impresión: solo se imprime el recibo -->
<style>
@media print {
  body * {
    visibility: hidden !important;
  }

  .recibo-impresion,
  .recibo-impresion * {
    visibility: visible !important;
  }

  .recibo-impresion {
    position: absolute !important;
    top: 0;
    left: 0;
    width: 80mm !important;
    margin: 0 !important;
    padding: 4mm !important;
    border: none !important;
    background: #ffffff !important;
    font-size: 11px !important;
  }
}
</style>