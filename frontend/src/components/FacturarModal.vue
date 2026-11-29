
<script setup>
import { h, ref, computed, onMounted, onUnmounted } from 'vue'
import facturasService from '../services/facturas.service'

const props = defineProps({
  cuenta: { type: Object, required: true }
})

const emit = defineEmits(['cerrar', 'facturada'])

/* ---------- Iconos SVG ---------- */
const iconos = {
  close: ['M6 6l12 12', 'M18 6L6 18'],
  check: ['M5 13l4 4L19 7'],
  printer: ['M6 9V2h12v7', 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2', 'M6 14h12v8H6z'],
  cash: ['M2 6h20v12H2z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  card: ['M2 5h20v14H2z', 'M2 10h20'],
  bank: ['M3 10l9-6 9 6', 'M5 10v8', 'M9 10v8', 'M15 10v8', 'M19 10v8', 'M3 21h18'],
  alert: ['M12 3l10 18H2L12 3z', 'M12 10v5', 'M12 18h.01']
}

const Icono = (p) =>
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
    (iconos[p.nombre] || []).map((d, i) =>
      h('path', { d, key: i })
    )
  )

Icono.props = ['nombre']

/* ---------- Estado ---------- */
const paso = ref('cobro')
const tipoEcf = ref('E32')
const metodo = ref('efectivo')
const recibido = ref('')
const guardando = ref(false)
const error = ref('')

const factura = ref(null)
const advertencias = ref([])
const montoRecibido = ref(0)

const mostrarSecuencia = ref(false)
const guardandoSec = ref(false)
const avisoSec = ref('')

const secForm = ref({
  desde: 1,
  hasta: 100,
  vencimiento: ''
})

const metodos = [
  { id: 'efectivo', nombre: 'Efectivo', icono: 'cash' },
  { id: 'tarjeta', nombre: 'Tarjeta', icono: 'card' },
  { id: 'transferencia', nombre: 'Transferencia', icono: 'bank' }
]

const atajos = [500, 1000, 2000]

/* ---------- Utilidades ---------- */
const dinero = (n) =>
  'RD$ ' + Number(n || 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })

const num = (n) =>
  Number(n || 0).toLocaleString('en-US', {
    maximumFractionDigits: 2
  })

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

const nombreCuenta = computed(() => {
  const c = props.cuenta

  if (c.tipo === 'mesa') return c.mesa || 'Mesa'

  return c.tipo === 'llevar'
    ? 'Para llevar'
    : 'Delivery'
})

const cambio = computed(() => {
  if (metodo.value !== 'efectivo' || recibido.value === '') return 0

  return Math.max(
    0,
    Number(recibido.value) - props.cuenta.total
  )
})

const tituloFactura = computed(() =>
  factura.value?.tipo_ecf === 'E31'
    ? 'Factura de crédito fiscal electrónica'
    : 'Factura de consumo electrónica'
)

const nombreMetodo = computed(() =>
  metodos.find(
    (m) => m.id === factura.value?.metodo_pago
  )?.nombre || ''
)

/* ---------- Acciones ---------- */
const cobrar = async () => {
  error.value = ''
  avisoSec.value = ''

  if (metodo.value === 'efectivo' && recibido.value !== '') {
    const monto = Number(recibido.value)

    if (Number.isNaN(monto) || monto < props.cuenta.total) {
      error.value = 'El monto recibido es menor al total de la cuenta'
      return
    }
  }

  guardando.value = true

  try {
    const resultado = await facturasService.facturar({
      cuenta_id: props.cuenta.id,
      tipo_ecf: tipoEcf.value,
      metodo_pago: metodo.value
    })

    montoRecibido.value =
      metodo.value === 'efectivo' && recibido.value !== ''
        ? Number(recibido.value)
        : resultado.total

    advertencias.value = resultado.advertencias || []
    factura.value = resultado
    paso.value = 'recibo'

    emit('facturada', resultado)
  } catch (e) {
    error.value = e.message

    if (/secuencia/i.test(e.message)) {
      mostrarSecuencia.value = true
    }
  } finally {
    guardando.value = false
  }
}

const registrarSecuencia = async () => {
  guardandoSec.value = true
  error.value = ''
  avisoSec.value = ''

  try {
    await facturasService.crearSecuencia({
      tipo_ecf: tipoEcf.value,
      desde: Number(secForm.value.desde),
      hasta: Number(secForm.value.hasta),
      fecha_vencimiento: secForm.value.vencimiento
    })

    mostrarSecuencia.value = false
    avisoSec.value = 'Rango registrado. Ahora presiona Cobrar.'
  } catch (e) {
    error.value = e.message
  } finally {
    guardandoSec.value = false
  }
}

const imprimir = () => window.print()

const cerrar = () => {
  if (guardando.value) return
  emit('cerrar')
}

const alPresionarTecla = (e) => {
  if (e.key === 'Escape') cerrar()
}

onMounted(() => {
  window.addEventListener('keydown', alPresionarTecla)
})

onUnmounted(() => {
  window.removeEventListener('keydown', alPresionarTecla)
})
</script>

<template>
  <div class="fondo" @click.self="cerrar">
    <div class="modal card" role="dialog" aria-modal="true">

      <!-- ================= COBRO ================= -->
      <template v-if="paso === 'cobro'">
        <header class="cab">
          <div>
            <h3>Cobrar {{ nombreCuenta }}</h3>
            <small>
              {{ num(cuenta.items.length) }}
              {{ cuenta.items.length === 1 ? 'línea' : 'líneas' }}
              en la cuenta
            </small>
          </div>

          <button class="icono-btn" aria-label="Cerrar" @click="cerrar">
            <Icono nombre="close" />
          </button>
        </header>

        <div class="total-grande">
          <span>Total a cobrar</span>
          <strong class="mono">{{ dinero(cuenta.total) }}</strong>
          <small class="mono">
            Subtotal {{ dinero(cuenta.subtotal) }}
            · ITBIS {{ dinero(cuenta.itbis) }}
            <template v-if="cuenta.tipo === 'mesa'">
              · Propina {{ dinero(cuenta.propina) }}
            </template>
          </small>
        </div>

        <div v-if="error" class="aviso aviso-error">
          {{ error }}
        </div>

        <div v-if="avisoSec" class="aviso aviso-ok">
          {{ avisoSec }}
        </div>

        <!-- Rango e-NCF -->
        <div v-if="mostrarSecuencia" class="secuencia">
          <strong>Registrar rango de e-NCF ({{ tipoEcf }})</strong>

          <p>
            Para probar, usa un rango de ejemplo. En producción,
            el rango lo autoriza la DGII.
          </p>

          <div class="sec-campos">
            <div>
              <label for="sec-desde">Desde</label>
              <input id="sec-desde" v-model="secForm.desde" type="number" min="1" />
            </div>

            <div>
              <label for="sec-hasta">Hasta</label>
              <input id="sec-hasta" v-model="secForm.hasta" type="number" min="1" />
            </div>

            <div>
              <label for="sec-venc">Vence (opcional)</label>
              <input id="sec-venc" v-model="secForm.vencimiento" type="date" />
            </div>
          </div>

          <button
            class="btn btn-secundario"
            :disabled="guardandoSec"
            @click="registrarSecuencia"
          >
            {{ guardandoSec ? 'Registrando...' : 'Registrar rango' }}
          </button>
        </div>

        <!-- Comprobante -->
        <div class="campo">
          <label>Comprobante</label>

          <div class="segmento">
            <button
              :class="{ activo: tipoEcf === 'E32' }"
              @click="tipoEcf = 'E32'"
            >
              Consumo (E32)
            </button>

            <button disabled title="Se habilita con el módulo de clientes">
              Crédito fiscal (E31)
            </button>
          </div>

          <small class="ayuda">
            El crédito fiscal requiere un cliente con RNC.
          </small>
        </div>

        <!-- Método de pago -->
        <div class="campo">
          <label>Método de pago</label>

          <div class="metodos">
            <button
              v-for="m in metodos"
              :key="m.id"
              :class="{ activo: metodo === m.id }"
              @click="metodo = m.id"
            >
              <Icono :nombre="m.icono" />
              {{ m.nombre }}
            </button>
          </div>
        </div>

        <!-- Efectivo -->
        <div v-if="metodo === 'efectivo'" class="campo">
          <label for="recibido">Monto recibido</label>

          <input
            id="recibido"
            v-model="recibido"
            type="number"
            min="0"
            step="0.01"
            :placeholder="'Exacto: ' + dinero(cuenta.total)"
          />

          <div class="atajos">
            <button type="button" @click="recibido = cuenta.total">
              Exacto
            </button>

            <button
              v-for="a in atajos"
              :key="a"
              type="button"
              @click="recibido = a"
            >
              {{ num(a) }}
            </button>
          </div>

          <div
            v-if="recibido !== ''"
            class="cambio"
            :class="{ falta: Number(recibido) < cuenta.total }"
          >
            <span>
              {{ Number(recibido) < cuenta.total ? 'Falta' : 'Cambio' }}
            </span>

            <strong class="mono">
              {{
                dinero(
                  Number(recibido) < cuenta.total
                    ? cuenta.total - Number(recibido)
                    : cambio
                )
              }}
            </strong>
          </div>
        </div>

        <div class="acciones">
          <button
            class="btn btn-secundario"
            :disabled="guardando"
            @click="cerrar"
          >
            Cancelar
          </button>

          <button
            class="btn btn-primario"
            :disabled="guardando"
            @click="cobrar"
          >
            <Icono nombre="check" />
            {{ guardando ? 'Facturando...' : 'Cobrar ' + dinero(cuenta.total) }}
          </button>
        </div>
      </template>

      <!-- ================= RECIBO ================= -->
      <template v-else>
        <header class="cab">
          <div class="exito">
            <span class="exito-icono">
              <Icono nombre="check" />
            </span>

            <div>
              <h3>Factura emitida</h3>
              <small class="mono">{{ factura.encf }}</small>
            </div>
          </div>

          <button class="icono-btn" aria-label="Cerrar" @click="cerrar">
            <Icono nombre="close" />
          </button>
        </header>

        <div v-if="advertencias.length" class="aviso aviso-ad">
          <Icono nombre="alert" />

          <div>
            No había stock suficiente de:

            <span
              v-for="(a, i) in advertencias"
              :key="a.producto"
            >
              {{ a.producto }}
              (faltan {{ num(a.faltante) }})
              {{ i < advertencias.length - 1 ? ', ' : '' }}
            </span>.

            Ajusta el inventario cuando puedas.
          </div>
        </div>

        <div class="estado-dgii">
          <span class="chip chip-aviso">
            Pendiente de envío a la DGII
          </span>
        </div>

        <!-- TICKET PREMIUM IMPRIMIBLE -->
        <div class="ticket-premium recibo-impresion">

          <!-- Encabezado del restaurante -->
          <div class="ticket-header">
            <div class="marca">
              <span class="marca-icono">R</span>
            </div>

            <!-- Personaliza este nombre -->
            <h2 class="nombre-negocio">RESTAURANTE</h2>

            <p class="frase-negocio">
              Calidad y sabor en cada visita
            </p>

            <div class="ticket-contacto">
              <span>Comprobante de venta</span>
            </div>
          </div>

          <div class="ticket-separador"></div>

          <!-- Información fiscal -->
          <div class="ticket-tipo">
            <span class="ticket-etiqueta">COMPROBANTE ELECTRÓNICO</span>

            <h3>{{ tituloFactura }}</h3>

            <div class="ticket-encf">
              {{ factura.encf }}
            </div>
          </div>

          <div class="ticket-datos">
            <div class="dato">
              <span>Fecha</span>
              <strong>{{ fechaHora(factura.fecha) }}</strong>
            </div>

            <div class="dato">
              <span>Servicio</span>
              <strong>{{ nombreCuenta }}</strong>
            </div>
          </div>

          <div class="ticket-separador"></div>

          <!-- Detalle de productos -->
          <div class="ticket-seccion-titulo">
            DETALLE DE CONSUMO
          </div>

          <div class="ticket-columnas">
            <span>PRODUCTO</span>
            <span>IMPORTE</span>
          </div>

          <div class="ticket-productos">
            <div
              v-for="i in factura.items"
              :key="i.id"
              class="ticket-producto"
            >
              <div class="producto-info">
                <strong>{{ i.descripcion }}</strong>

                <span>
                  {{ num(i.cantidad) }} x
                  {{ dinero(Number(i.total || 0) / (Number(i.cantidad) || 1)) }}
                </span>
              </div>

              <strong class="producto-total">
                {{ dinero(i.total) }}
              </strong>
            </div>
          </div>

          <div class="ticket-separador"></div>

          <!-- Resumen -->
          <div class="ticket-seccion-titulo">
            RESUMEN DE PAGO
          </div>

          <div class="ticket-resumen">
            <div class="resumen-fila">
              <span>Subtotal</span>
              <span>{{ dinero(factura.subtotal) }}</span>
            </div>

            <div class="resumen-fila">
              <span>ITBIS</span>
              <span>{{ dinero(factura.itbis) }}</span>
            </div>

            <div v-if="factura.propina > 0" class="resumen-fila">
              <span>Propina legal</span>
              <span>{{ dinero(factura.propina) }}</span>
            </div>
          </div>

          <!-- Total -->
          <div class="ticket-total">
            <div>
              <span>TOTAL A PAGAR</span>
              <strong>{{ dinero(factura.total) }}</strong>
            </div>
          </div>

          <!-- Pago -->
          <div class="ticket-pago">
            <div class="resumen-fila">
              <span>Método de pago</span>
              <strong>{{ nombreMetodo }}</strong>
            </div>

            <template v-if="factura.metodo_pago === 'efectivo'">
              <div class="resumen-fila">
                <span>Monto recibido</span>
                <span>{{ dinero(montoRecibido) }}</span>
              </div>

              <div class="resumen-fila">
                <span>Cambio</span>
                <strong>
                  {{ dinero(Math.max(0, montoRecibido - factura.total)) }}
                </strong>
              </div>
            </template>
          </div>

          <div class="ticket-separador"></div>

          <!-- Pie del ticket -->
          <div class="ticket-footer">
            <div class="footer-icono">✦</div>

            <h3>¡GRACIAS POR SU VISITA!</h3>

            <p>
              Esperamos tener el placer de atenderte nuevamente.
            </p>

            <span class="footer-final">
              CONSERVA TU COMPROBANTE
            </span>
          </div>

        </div>

        <!-- Acciones -->
        <div class="acciones">
          <button class="btn btn-secundario" @click="imprimir">
            <Icono nombre="printer" />
            Imprimir
          </button>

          <button class="btn btn-primario" @click="cerrar">
            Listo
          </button>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* ================= GENERAL ================= */

.ico {
  width: 1.05rem;
  height: 1.05rem;
  flex-shrink: 0;
}

.fondo {
  position: fixed;
  inset: 0;
  z-index: 120;
  display: grid;
  place-items: center;
  padding: 1rem;
  overflow-y: auto;
  background: rgba(28, 25, 23, 0.45);
  backdrop-filter: blur(2px);
}

.modal {
  width: 100%;
  max-width: 460px;
  padding: 1.5rem;
  box-shadow: var(--sombra-fuerte);
  animation: entrar 0.2s ease;
}

@keyframes entrar {
  from {
    opacity: 0;
    transform: translateY(12px) scale(0.98);
  }

  to {
    opacity: 1;
    transform: none;
  }
}

.cab {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 1.1rem;
}

.cab h3 {
  margin: 0 0 0.15rem;
  font-size: 1.2rem;
}

.cab small {
  color: var(--texto-suave);
}

.total-grande {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  padding: 1rem 1.1rem;
  margin-bottom: 1.1rem;
  border-radius: 12px;
  background: var(--acento-suave);
  border: 1px solid #a7f3d0;
}

.total-grande span {
  color: var(--texto-suave);
  font-size: 0.85rem;
}

.total-grande strong {
  font-size: 2rem;
  color: var(--acento-oscuro);
}

.total-grande small {
  color: var(--texto-suave);
  font-size: 0.78rem;
}

/* ================= COBRO ================= */

.campo {
  margin-bottom: 1.1rem;
}

.ayuda {
  display: block;
  margin-top: 0.4rem;
  color: var(--texto-suave);
  font-size: 0.78rem;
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
  padding: 0.5rem 0.7rem;
  border-radius: 8px;
  font-family: var(--fuente);
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--texto-suave);
  cursor: pointer;
}

.segmento button.activo {
  background: var(--surface);
  color: var(--texto);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}

.segmento button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.metodos {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;
}

.metodos button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.35rem;
  padding: 0.75rem 0.4rem;
  border: 1px solid var(--borde);
  border-radius: 10px;
  background: var(--surface);
  font-family: var(--fuente);
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--texto-suave);
  cursor: pointer;
}

.metodos button.activo {
  border-color: var(--acento);
  background: var(--acento-suave);
  color: var(--acento-oscuro);
}

.metodos .ico {
  width: 1.3rem;
  height: 1.3rem;
}

.atajos {
  display: flex;
  gap: 0.4rem;
  margin-top: 0.5rem;
}

.atajos button {
  padding: 0.3rem 0.75rem;
  border: 1px solid var(--borde);
  border-radius: 999px;
  background: var(--surface);
  font-family: var(--fuente);
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--texto-suave);
  cursor: pointer;
}

.cambio {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 0.7rem;
  padding: 0.65rem 0.9rem;
  border-radius: 10px;
  background: #f5f5f4;
}

.cambio strong {
  font-size: 1.1rem;
  color: var(--acento-oscuro);
}

.cambio.falta strong {
  color: var(--rojo);
}

.secuencia {
  padding: 1rem;
  margin-bottom: 1.1rem;
  border-radius: 12px;
  background: var(--ambar-suave);
  border: 1px solid #fde68a;
}

.secuencia p {
  margin: 0.25rem 0 0.75rem;
  color: var(--texto-suave);
  font-size: 0.85rem;
}

.sec-campos {
  display: grid;
  grid-template-columns: 1fr 1fr 1.3fr;
  gap: 0.6rem;
  margin-bottom: 0.75rem;
}

.sec-campos label {
  font-size: 0.78rem;
}

.sec-campos input {
  padding: 0.5rem 0.6rem;
  font-size: 0.88rem;
}

.acciones {
  display: flex;
  justify-content: flex-end;
  gap: 0.6rem;
  margin-top: 1.25rem;
}

.acciones .btn-primario {
  flex: 1;
}

/* ================= RECIBO ================= */

.exito {
  display: flex;
  align-items: center;
  gap: 0.8rem;
}

.exito-icono {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 50%;
  background: var(--acento);
  color: #fff;
}

.exito-icono .ico {
  stroke-width: 3;
}

.aviso-ad {
  display: flex;
  gap: 0.6rem;
  background: var(--ambar-suave);
  color: #92400e;
  border-color: #fde68a;
  font-size: 0.88rem;
}

.aviso-ad .ico {
  margin-top: 0.15rem;
}

.estado-dgii {
  margin-bottom: 0.9rem;
}

/* ================= TICKET PREMIUM ================= */

.ticket-premium {
  --ticket-texto: #171717;
  --ticket-suave: #555;
  --ticket-linea: #999;

  width: 100%;
  max-width: 380px;
  box-sizing: border-box;
  margin: 0 auto;
  padding: 22px 20px;
  overflow-wrap: anywhere;

  background: #fff;
  color: var(--ticket-texto);

  border: 1px solid #e5e5e5;
  border-radius: 12px;

  font-family: Arial, Helvetica, sans-serif;
  font-size: 12px;
  line-height: 1.45;
}

.ticket-header {
  text-align: center;
}

.marca {
  display: flex;
  justify-content: center;
  margin-bottom: 9px;
}

.marca-icono {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border: 2px solid #171717;
  border-radius: 50%;
  font-family: Georgia, serif;
  font-size: 25px;
  font-weight: bold;
}

.nombre-negocio {
  margin: 0;
  font-family: Georgia, serif;
  font-size: 22px;
  letter-spacing: 1.5px;
  font-weight: 700;
}

.frase-negocio {
  margin: 3px 0 9px;
  color: var(--ticket-suave);
  font-size: 10px;
  letter-spacing: 0.5px;
}

.ticket-contacto {
  color: var(--ticket-suave);
  font-size: 10px;
}

.ticket-separador {
  margin: 13px 0;
  border-top: 1px dashed var(--ticket-linea);
}

.ticket-tipo {
  text-align: center;
}

.ticket-etiqueta {
  font-size: 9px;
  font-weight: bold;
  letter-spacing: 1.4px;
}

.ticket-tipo h3 {
  margin: 5px 0;
  font-size: 12px;
  font-weight: 700;
}

.ticket-encf {
  display: inline-block;
  margin-top: 4px;
  padding: 5px 9px;
  border: 1px solid #999;
  font-family: 'Courier New', monospace;
  font-size: 11px;
  font-weight: bold;
  letter-spacing: 0.3px;
}

.ticket-datos {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 14px;
}

.dato {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.dato span {
  color: var(--ticket-suave);
  font-size: 10px;
}

.dato strong {
  font-size: 11px;
}

.ticket-seccion-titulo {
  margin-bottom: 10px;
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 1px;
}

.ticket-columnas {
  display: flex;
  justify-content: space-between;
  padding-bottom: 6px;
  border-bottom: 1px solid #999;
  font-size: 9px;
  font-weight: bold;
  letter-spacing: 0.5px;
}

.ticket-productos {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px 0;
}

.ticket-producto {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.producto-info {
  display: flex;
  flex-direction: column;
  min-width: 0;
  flex: 1;
}

.producto-info strong {
  font-size: 11px;
  font-weight: 700;
}

.producto-info span {
  margin-top: 2px;
  color: var(--ticket-suave);
  font-size: 10px;
}

.producto-total {
  flex-shrink: 0;
  font-family: 'Courier New', monospace;
  font-size: 11px;
  text-align: right;
}

.ticket-resumen {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.resumen-fila {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.resumen-fila span:first-child {
  color: var(--ticket-suave);
}

.resumen-fila span:last-child,
.resumen-fila strong {
  text-align: right;
  font-family: 'Courier New', monospace;
  font-size: 11px;
}

.ticket-total {
  margin: 13px 0;
  padding: 11px 10px;
  border: 2px solid #171717;
  border-radius: 5px;
}

.ticket-total > div {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ticket-total span {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.5px;
}

.ticket-total strong {
  font-family: 'Courier New', monospace;
  font-size: 17px;
  font-weight: 800;
  text-align: right;
}

.ticket-pago {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.ticket-footer {
  text-align: center;
}

.footer-icono {
  font-size: 17px;
}

.ticket-footer h3 {
  margin: 4px 0;
  font-family: Georgia, serif;
  font-size: 13px;
  letter-spacing: 0.5px;
}

.ticket-footer p {
  max-width: 240px;
  margin: 5px auto 12px;
  color: var(--ticket-suave);
  font-size: 10px;
}

.footer-final {
  font-size: 9px;
  font-weight: bold;
  letter-spacing: 1px;
}

/* ================= RESPONSIVE ================= */

@media screen and (max-width: 420px) {
  .modal {
    padding: 1rem;
  }

  .ticket-premium {
    padding: 16px 12px;
  }

  .nombre-negocio {
    font-size: 19px;
  }

  .ticket-total strong {
    font-size: 15px;
  }
}
</style>

<!-- ================= IMPRESIÓN ================= -->
<style>
@media print {

  @page {
    size: auto;
    margin: 0;
  }

  html,
  body {
    width: 100% !important;
    min-width: 0 !important;
    margin: 0 !important;
    padding: 0 !important;
    background: #fff !important;
  }

  body * {
    visibility: hidden !important;
  }

  .recibo-impresion,
  .recibo-impresion * {
    visibility: visible !important;
  }

  .recibo-impresion {
    position: absolute !important;
    top: 0 !important;
    left: 0 !important;

    width: 100% !important;
    max-width: 72mm !important;

    margin: 0 auto !important;
    padding: 3mm !important;

    box-sizing: border-box !important;

    border: none !important;
    border-radius: 0 !important;
    box-shadow: none !important;

    background: #fff !important;
    color: #000 !important;

    font-size: 10px !important;
    line-height: 1.35 !important;

    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  .ticket-premium {
    border: none !important;
  }

  .ticket-separador {
    border-color: #777 !important;
  }

  .ticket-total {
    border: 1.5px solid #000 !important;
    break-inside: avoid;
  }

  .ticket-producto,
  .ticket-datos,
  .ticket-pago,
  .ticket-resumen {
    break-inside: avoid;
  }

  .ticket-footer {
    break-inside: avoid;
  }

}
</style>
