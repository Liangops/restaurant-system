<script setup>
import { h, ref, computed, onMounted, onUnmounted } from 'vue'

const nombreSistema = 'Restaurante POS'

/* ---------- Iconos SVG ---------- */
const iconos = {
  utensils: ['M7 3v8', 'M4 3v5a3 3 0 0 0 6 0V3', 'M7 11v10', 'M17 3c-2 2-3 5-3 8h3v10'],
  receipt: ['M6 2h12v20l-3-2-3 2-3-2-3 2V2z', 'M9 7h6', 'M9 11h6', 'M9 15h4'],
  box: ['M21 8l-9-5-9 5v8l9 5 9-5V8z', 'M3 8l9 5 9-5', 'M12 13v8'],
  chart: ['M3 3v18h18', 'M7 15l4-4 3 3 5-6'],
  check: ['M5 13l4 4L19 7'],
  mail: ['M3 5h18v14H3z', 'M3 6l9 7 9-7'],
  phone: ['M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z'],
  chevron: ['M6 9l6 6 6-6'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  arrow: ['M5 12h14', 'M13 6l6 6-6 6'],
  filecheck: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6', 'M9 15l2 2 4-4'],
  download: ['M12 3v12', 'M7 10l5 5 5-5', 'M4 21h16'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2']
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

const dinero = (n) => `RD$ ${Math.round(n).toLocaleString('en-US')}`

/* ---------- Navegación ---------- */
const enlaces = [
  { texto: 'Módulos', hash: '/#modulos' },
  { texto: 'Reportes DGII', hash: '/#dgii' },
  { texto: 'Precios', hash: '/#precios' },
  { texto: 'Preguntas', hash: '/#preguntas' }
]

const menuAbierto = ref(false)
const conBorde = ref(false)
const alHacerScroll = () => {
  conBorde.value = window.scrollY > 8
}

/* ---------- Hero: panel de ejemplo ---------- */
const barras = [
  { dia: 'L', valor: 42 },
  { dia: 'M', valor: 58 },
  { dia: 'M', valor: 48 },
  { dia: 'J', valor: 72 },
  { dia: 'V', valor: 64 },
  { dia: 'S', valor: 88 },
  { dia: 'D', valor: 96 }
]

const facturasHero = [
  { numero: 'E320000000042', detalle: 'Mesa 4', total: 'RD$ 1,250', estado: 'Pagada' },
  { numero: 'E320000000043', detalle: 'Para llevar', total: 'RD$ 480', estado: 'Pagada' },
  { numero: 'E320000000044', detalle: 'Mesa 7', total: 'RD$ 2,310', estado: 'Pendiente' }
]

/* ---------- Los tres pilares ---------- */
const pilares = [
  {
    icono: 'chart',
    titulo: 'Contabilidad completa',
    texto: 'Catálogo de cuentas, libro diario, balance y estado de resultados, con los reportes 606, 607, 608 y 609 de la DGII.'
  },
  {
    icono: 'receipt',
    titulo: 'Facturación electrónica',
    texto: 'Emite comprobantes e-CF, calcula el ITBIS y cobra con varios métodos de pago.'
  },
  {
    icono: 'box',
    titulo: 'Control de inventario',
    texto: 'Entradas, salidas y alertas de stock. Cada venta descuenta tu inventario automáticamente.'
  }
]

/* ---------- Módulos (pestañas) ---------- */
const modulos = [
  {
    id: 'contabilidad',
    nombre: 'Contabilidad',
    icono: 'chart',
    titulo: 'Contabilidad completa, conectada a tu operación',
    texto: 'Cada venta, compra y gasto se refleja en tus libros. Tus números siempre al día y listos para tu contador y para la DGII.',
    puntos: [
      'Catálogo de cuentas, libro diario y mayor',
      'Balance general y estado de resultados',
      'Reportes 606, 607, 608 y 609 e IT-1',
      'Cuentas por cobrar y por pagar'
    ]
  },
  {
    id: 'facturacion',
    nombre: 'Facturación electrónica',
    icono: 'receipt',
    titulo: 'Cobra rápido y sin errores',
    texto: 'Crea comprobantes electrónicos con ITBIS calculado automáticamente. Cada venta descuenta tu inventario y se registra en tu contabilidad.',
    puntos: ['Comprobantes fiscales electrónicos (e-CF)', 'Varios métodos de pago', 'Historial por cliente']
  },
  {
    id: 'inventario',
    nombre: 'Inventario',
    icono: 'box',
    titulo: 'Siempre sabes qué te queda',
    texto: 'Controla entradas y salidas de cada producto y recibe alertas cuando el stock baje del mínimo.',
    puntos: ['Stock mínimo por producto', 'Registro de cada movimiento', 'Categorías y unidades de medida']
  }
]

const moduloActivo = ref('contabilidad')
const moduloActual = computed(() => modulos.find((m) => m.id === moduloActivo.value))

const inventarioDemo = [
  { nombre: 'Coca-Cola 355ml', stock: 18, max: 24 },
  { nombre: 'Pan de hamburguesa', stock: 6, max: 40 },
  { nombre: 'Queso cheddar', stock: 12, max: 20 }
]

const contabilidadDemo = [
  { etiqueta: 'Ingresos', valor: 'RD$ 85,400', porcentaje: 85, clase: '' },
  { etiqueta: 'Gastos', valor: 'RD$ 52,100', porcentaje: 52, clase: 'barra-gasto' },
  { etiqueta: 'Ganancia', valor: 'RD$ 33,300', porcentaje: 33, clase: '' }
]

const stockBajo = (item) => item.stock / item.max < 0.25

/* ---------- Reportes DGII (interactivo) ---------- */
const reportes = [
  {
    id: '606',
    corto: 'Compras',
    titulo: 'Compras de bienes y servicios',
    texto: 'Registra tus compras y gastos con NCF, proveedor, ITBIS y retenciones. El sistema arma el archivo del mes.',
    fecha: 'Hasta el día 15',
    registros: 64,
    itbis: 9820
  },
  {
    id: '607',
    corto: 'Ventas',
    titulo: 'Ventas de bienes y servicios',
    texto: 'Toma tus facturas emitidas y las organiza en el formato que pide la DGII, sin copiar nada a mano.',
    fecha: 'Hasta el día 15',
    registros: 412,
    itbis: 22340
  },
  {
    id: '608',
    corto: 'Anulados',
    titulo: 'Comprobantes anulados',
    texto: 'Lista los NCF anulados del período junto con el motivo de cada anulación.',
    fecha: 'Hasta el día 15',
    registros: 3,
    itbis: 0
  },
  {
    id: '609',
    corto: 'Pagos al exterior',
    titulo: 'Pagos por servicios al exterior',
    texto: 'Reporta los pagos a proveedores del exterior en su propio formato.',
    fecha: 'Hasta el día 15',
    registros: 2,
    itbis: 0
  },
  {
    id: 'IT-1',
    corto: 'ITBIS',
    titulo: 'Declaración mensual de ITBIS',
    texto: 'Resume el ITBIS cobrado y el pagado en el mes para que prepares tu declaración con los números ya cuadrados.',
    fecha: 'Día 20',
    registros: 476,
    itbis: 12520
  }
]

const reporteId = ref('607')
const reporteActual = computed(() => reportes.find((r) => r.id === reporteId.value))

// idle | cargando | listo
const estadoGen = ref('idle')
let tGen = null

const elegirReporte = (id) => {
  reporteId.value = id
  estadoGen.value = 'idle'
  clearTimeout(tGen)
}

const generar = () => {
  if (estadoGen.value === 'cargando') return
  estadoGen.value = 'cargando'
  clearTimeout(tGen)
  tGen = setTimeout(() => {
    estadoGen.value = 'listo'
  }, 1300)
}

/* ---------- Precios (de ejemplo, edítalos) ---------- */
const anual = ref(false)
const planes = [
  {
    nombre: 'Básico',
    base: 990,
    descripcion: 'Para negocios que están empezando.',
    items: ['1 usuario', 'Facturación electrónica', 'Inventario básico', 'Reportes 607 y 608'],
    destacado: false
  },
  {
    nombre: 'Profesional',
    base: 1990,
    descripcion: 'El sistema completo para tu operación diaria.',
    items: ['Hasta 5 usuarios', 'Contabilidad completa', 'Reportes 606 al 609 e IT-1', 'Inventario completo'],
    destacado: true
  },
  {
    nombre: 'Empresarial',
    base: 3990,
    descripcion: 'Para negocios con varias sucursales.',
    items: ['Usuarios ilimitados', 'Múltiples sucursales', 'Todo lo del plan Profesional', 'Soporte prioritario'],
    destacado: false
  }
]

const precioDe = (plan) => dinero(anual.value ? plan.base * 0.8 : plan.base)

/* ---------- Preguntas frecuentes ---------- */
const preguntas = [
  {
    p: '¿Es un sistema de contabilidad completo?',
    r: 'Sí. Incluye catálogo de cuentas, libro diario, mayor, balance general y estado de resultados. Además, la facturación y el inventario están conectados: cada venta o compra se refleja en tu contabilidad y en tu stock.'
  },
  {
    p: '¿Genera los reportes 606, 607, 608 y 609?',
    r: 'Sí. El sistema arma los archivos del período para que los subas a la Oficina Virtual de la DGII. También los puedes generar en cero cuando no hubo operaciones.'
  },
  {
    p: '¿Incluye facturación electrónica?',
    r: 'Sí. Está pensado para emitir comprobantes fiscales electrónicos (e-CF) de acuerdo con los requisitos de la DGII de República Dominicana.'
  },
  { p: '¿Necesito instalar algo?', r: 'No. Funciona desde el navegador, en computadora, tablet o celular.' },
  { p: '¿Puedo cambiar de plan después?', r: 'Sí. Puedes subir o bajar de plan cuando tu negocio lo necesite.' }
]
const preguntaAbierta = ref(0)
const alternarPregunta = (i) => {
  preguntaAbierta.value = preguntaAbierta.value === i ? null : i
}

onMounted(() => {
  window.addEventListener('scroll', alHacerScroll, { passive: true })
  alHacerScroll()
})

onUnmounted(() => {
  window.removeEventListener('scroll', alHacerScroll)
  clearTimeout(tGen)
})
</script>

<template>
  <div class="landing">
    <!-- Barra superior -->
    <header class="nav" :class="{ 'nav-borde': conBorde }">
      <div class="contenedor nav-interno">
        <RouterLink to="/" class="marca">
          <span class="marca-logo"><Icono nombre="utensils" /></span>
          {{ nombreSistema }}
        </RouterLink>

        <nav class="nav-links">
          <RouterLink v-for="e in enlaces" :key="e.hash" :to="e.hash">{{ e.texto }}</RouterLink>
        </nav>

        <RouterLink to="/app" class="btn btn-oscuro nav-cta">Entrar al sistema</RouterLink>

        <button class="btn-menu" aria-label="Abrir menú" @click="menuAbierto = !menuAbierto">
          <Icono :nombre="menuAbierto ? 'close' : 'menu'" />
        </button>
      </div>

      <div v-if="menuAbierto" class="menu-movil">
        <RouterLink v-for="e in enlaces" :key="e.hash" :to="e.hash" @click="menuAbierto = false">
          {{ e.texto }}
        </RouterLink>
        <RouterLink to="/app" class="btn btn-primario" @click="menuAbierto = false">
          Entrar al sistema
        </RouterLink>
      </div>
    </header>

    <!-- Hero -->
    <section class="hero">
      <div class="contenedor hero-grid">
        <div class="hero-texto" v-reveal>
          <span class="insignia">Contabilidad · Facturación electrónica · Inventario</span>
          <h1>
            Contabilidad, facturación electrónica e inventario en
            <span class="acento">un solo sistema</span>
          </h1>
          <p>
            El sistema completo para restaurantes y food shops. Emite e-CF, controla tu stock y
            lleva tu contabilidad con los reportes 606, 607, 608 y 609 listos para la DGII.
          </p>
          <div class="hero-botones">
            <RouterLink to="/app" class="btn btn-primario btn-grande">
              Probar el sistema
              <Icono nombre="arrow" />
            </RouterLink>
            <RouterLink to="/#precios" class="btn btn-secundario btn-grande">Ver precios</RouterLink>
          </div>
          <ul class="garantias">
            <li><Icono nombre="check" /> Sin instalaciones</li>
            <li><Icono nombre="check" /> Desde cualquier dispositivo</li>
            <li><Icono nombre="check" /> Hecho para República Dominicana</li>
          </ul>
        </div>

        <div class="hero-visual" v-reveal :style="{ '--d': '120ms' }">
          <div class="resumen card">
            <div class="resumen-cabecera">
              <strong>Resumen de hoy</strong>
              <span class="chip chip-ok">En línea</span>
            </div>

            <div class="resumen-stats">
              <div>
                <small>Ventas</small>
                <strong class="mono">RD$ 18,450</strong>
              </div>
              <div>
                <small>Facturas</small>
                <strong class="mono">42</strong>
              </div>
              <div>
                <small>Ganancia</small>
                <strong class="mono verde">RD$ 6,210</strong>
              </div>
            </div>

            <div class="barras">
              <div v-for="(b, i) in barras" :key="i" class="barra-col">
                <div class="barra-v" :style="{ height: b.valor + '%', '--i': i }"></div>
                <span>{{ b.dia }}</span>
              </div>
            </div>

            <div class="resumen-lista">
              <div v-for="f in facturasHero" :key="f.numero" class="resumen-fila">
                <div>
                  <span class="mono num">{{ f.numero }}</span>
                  <small>{{ f.detalle }}</small>
                </div>
                <div class="resumen-der">
                  <strong class="mono">{{ f.total }}</strong>
                  <span class="chip" :class="f.estado === 'Pagada' ? 'chip-ok' : 'chip-aviso'">{{ f.estado }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Los tres pilares -->
    <section class="franja">
      <div class="contenedor grid grid-3">
        <article v-for="(p, i) in pilares" :key="p.titulo" class="pilar" v-reveal :style="{ '--d': i * 90 + 'ms' }">
          <div class="icono-caja"><Icono :nombre="p.icono" /></div>
          <h3>{{ p.titulo }}</h3>
          <p>{{ p.texto }}</p>
        </article>
      </div>
    </section>

    <!-- Módulos -->
    <section id="modulos" class="seccion">
      <div class="contenedor">
        <div class="encabezado" v-reveal>
          <h2>Tres módulos, un solo sistema</h2>
          <p>Conectados entre sí: lo que vendes y compras se refleja en tu inventario y en tu contabilidad.</p>
        </div>

        <div class="tabs" v-reveal>
          <button
            v-for="m in modulos"
            :key="m.id"
            class="tab"
            :class="{ 'tab-activa': moduloActivo === m.id }"
            @click="moduloActivo = m.id"
          >
            <Icono :nombre="m.icono" />
            {{ m.nombre }}
          </button>
        </div>

        <div class="modulo card" v-reveal>
          <div class="modulo-info" :key="moduloActual.id">
            <h3>{{ moduloActual.titulo }}</h3>
            <p>{{ moduloActual.texto }}</p>
            <ul class="lista-check">
              <li v-for="punto in moduloActual.puntos" :key="punto">
                <Icono nombre="check" />
                {{ punto }}
              </li>
            </ul>
          </div>

          <div class="modulo-demo" :key="moduloActual.id + '-demo'">
            <div v-if="moduloActivo === 'facturacion'" class="demo">
              <div v-for="f in facturasHero" :key="f.numero" class="demo-fila">
                <div>
                  <strong class="mono">{{ f.numero }}</strong>
                  <small>{{ f.detalle }}</small>
                </div>
                <div class="demo-der">
                  <strong class="mono">{{ f.total }}</strong>
                  <span class="chip" :class="f.estado === 'Pagada' ? 'chip-ok' : 'chip-aviso'">{{ f.estado }}</span>
                </div>
              </div>
            </div>

            <div v-else-if="moduloActivo === 'inventario'" class="demo">
              <div v-for="i in inventarioDemo" :key="i.nombre" class="demo-fila demo-col">
                <div class="demo-linea">
                  <strong>{{ i.nombre }}</strong>
                  <small class="mono" :class="{ 'texto-rojo': stockBajo(i) }">{{ i.stock }} / {{ i.max }}</small>
                </div>
                <div class="barra">
                  <div class="barra-relleno" :class="{ 'barra-gasto': stockBajo(i) }" :style="{ width: (i.stock / i.max) * 100 + '%' }"></div>
                </div>
              </div>
            </div>

            <div v-else class="demo">
              <div v-for="c in contabilidadDemo" :key="c.etiqueta" class="demo-fila demo-col">
                <div class="demo-linea">
                  <strong>{{ c.etiqueta }}</strong>
                  <small class="mono">{{ c.valor }}</small>
                </div>
                <div class="barra">
                  <div class="barra-relleno" :class="c.clase" :style="{ width: c.porcentaje + '%' }"></div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Reportes DGII -->
    <section id="dgii" class="seccion seccion-suave">
      <div class="contenedor">
        <div class="encabezado" v-reveal>
          <h2>Tus reportes de la DGII, listos</h2>
          <p>Elige un reporte y mira cómo se genera el archivo del mes.</p>
        </div>

        <div class="dgii card" v-reveal>
          <div class="dgii-lista">
            <button
              v-for="r in reportes"
              :key="r.id"
              class="dgii-item"
              :class="{ 'dgii-activo': reporteId === r.id }"
              @click="elegirReporte(r.id)"
            >
              <span class="dgii-id mono">{{ r.id }}</span>
              <span class="dgii-nombre">{{ r.corto }}</span>
              <Icono nombre="chevron" class="dgii-flecha" />
            </button>
          </div>

          <div class="dgii-detalle" :key="reporteActual.id">
            <div class="dgii-fecha chip chip-aviso">
              <Icono nombre="clock" /> {{ reporteActual.fecha }}
            </div>
            <h3>{{ reporteActual.titulo }}</h3>
            <p>{{ reporteActual.texto }}</p>

            <div class="dgii-datos">
              <div>
                <small>Registros (ejemplo)</small>
                <strong class="mono">{{ reporteActual.registros }}</strong>
              </div>
              <div>
                <small>ITBIS (ejemplo)</small>
                <strong class="mono">{{ dinero(reporteActual.itbis) }}</strong>
              </div>
            </div>

            <button
              v-if="estadoGen !== 'listo'"
              class="btn btn-primario"
              :disabled="estadoGen === 'cargando'"
              @click="generar"
            >
              <Icono nombre="filecheck" />
              {{ estadoGen === 'cargando' ? 'Generando...' : reporteActual.id === 'IT-1' ? 'Generar resumen' : 'Generar archivo' }}
            </button>

            <div v-else class="dgii-listo">
              <span class="listo-icono"><Icono nombre="check" /></span>
              <div>
                <strong>{{ reporteActual.id === 'IT-1' ? 'Resumen listo' : 'Archivo TXT listo' }}</strong>
                <small>
                  {{ reporteActual.id === 'IT-1' ? 'Para preparar tu declaración.' : 'Para subir a la Oficina Virtual.' }}
                </small>
              </div>
              <button class="btn btn-secundario" @click="estadoGen = 'idle'">
                <Icono nombre="download" /> Descargar
              </button>
            </div>

            <div v-if="estadoGen === 'cargando'" class="progreso"><span></span></div>
          </div>
        </div>
      </div>
    </section>

    <!-- Precios -->
    <section id="precios" class="seccion">
      <div class="contenedor">
        <div class="encabezado" v-reveal>
          <h2>Planes y precios</h2>
          <p>Elige el plan que mejor se adapte a tu negocio.</p>
        </div>

        <div class="selector" v-reveal>
          <button :class="{ activo: !anual }" @click="anual = false">Mensual</button>
          <button :class="{ activo: anual }" @click="anual = true">
            Anual <span class="descuento">-20%</span>
          </button>
        </div>

        <div class="grid grid-3 planes">
          <article
            v-for="(plan, i) in planes"
            :key="plan.nombre"
            class="plan card"
            :class="{ 'plan-destacado': plan.destacado }"
            v-reveal
            :style="{ '--d': i * 90 + 'ms' }"
          >
            <span v-if="plan.destacado" class="etiqueta">Más popular</span>
            <h3>{{ plan.nombre }}</h3>
            <p class="plan-desc">{{ plan.descripcion }}</p>
            <p class="precio">
              <span class="mono">{{ precioDe(plan) }}</span><span class="periodo">/mes</span>
            </p>
            <small class="nota-precio">{{ anual ? 'Facturado anualmente' : 'Facturado cada mes' }}</small>
            <ul class="lista-check">
              <li v-for="item in plan.items" :key="item">
                <Icono nombre="check" />
                {{ item }}
              </li>
            </ul>
            <RouterLink to="/app" class="btn btn-bloque" :class="plan.destacado ? 'btn-primario' : 'btn-secundario'">
              Empezar
            </RouterLink>
          </article>
        </div>
      </div>
    </section>

    <!-- Preguntas frecuentes -->
    <section id="preguntas" class="seccion seccion-suave">
      <div class="contenedor contenedor-angosto">
        <div class="encabezado" v-reveal>
          <h2>Preguntas frecuentes</h2>
        </div>

        <div class="faq" v-reveal>
          <div
            v-for="(item, i) in preguntas"
            :key="item.p"
            class="faq-item"
            :class="{ 'faq-abierta': preguntaAbierta === i }"
          >
            <button class="faq-btn" @click="alternarPregunta(i)">
              <span>{{ item.p }}</span>
              <Icono nombre="chevron" class="faq-flecha" />
            </button>
            <div class="faq-resp">
              <p>{{ item.r }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Cierre -->
    <section id="contacto" class="seccion">
      <div class="contenedor">
        <div class="cta" v-reveal>
          <h2>Lleva tu negocio completo en un solo lugar</h2>
          <p>Escríbenos y te ayudamos a elegir el plan ideal.</p>
          <div class="cta-botones">
            <RouterLink to="/app" class="btn btn-primario btn-grande">
              Entrar al sistema
              <Icono nombre="arrow" />
            </RouterLink>
          </div>
          <div class="contacto-datos">
            <span><Icono nombre="mail" /> contacto@restaurantepos.com</span>
            <span><Icono nombre="phone" /> (809) 000-0000</span>
          </div>
        </div>
      </div>
    </section>

    <footer class="footer">
      <div class="contenedor">
        <span>© 2026 {{ nombreSistema }}. Todos los derechos reservados.</span>
      </div>
    </footer>
  </div>
</template>

<style scoped>
.contenedor {
  max-width: 1080px;
  margin: 0 auto;
  padding: 0 1.25rem;
}

.contenedor-angosto {
  max-width: 740px;
}

section[id] {
  scroll-margin-top: 72px;
}

.ico {
  width: 1.15rem;
  height: 1.15rem;
  flex-shrink: 0;
}

.acento {
  color: var(--acento);
}

.verde {
  color: var(--verde);
}

/* ---------- Barra superior ---------- */
.nav {
  position: sticky;
  top: 0;
  z-index: 30;
  background: rgba(250, 250, 249, 0.85);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-bottom: 1px solid transparent;
  transition: border-color 0.25s;
}

.nav-borde {
  border-bottom-color: var(--borde);
}

.nav-interno {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  height: 64px;
}

.marca {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-weight: 700;
  font-size: 1.05rem;
  text-decoration: none;
}

.marca-logo {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: var(--acento);
  color: #ffffff;
}

.marca-logo .ico {
  width: 1.05rem;
  height: 1.05rem;
}

.nav-links {
  display: flex;
  gap: 2rem;
}

.nav-links a {
  color: var(--texto-suave);
  text-decoration: none;
  font-size: 0.92rem;
  font-weight: 500;
  transition: color 0.2s;
}

.nav-links a:hover {
  color: var(--texto);
}

.nav-cta {
  padding: 0.55rem 1.1rem;
  font-size: 0.9rem;
}

.btn-menu {
  display: none;
  background: none;
  border: none;
  color: var(--texto);
  cursor: pointer;
  padding: 0.25rem;
}

.btn-menu .ico {
  width: 1.5rem;
  height: 1.5rem;
}

.menu-movil {
  display: flex;
  flex-direction: column;
  padding: 0.5rem 1.25rem 1.25rem;
  background: var(--surface);
  border-bottom: 1px solid var(--borde);
}

.menu-movil a:not(.btn) {
  padding: 0.8rem 0;
  text-decoration: none;
  border-bottom: 1px solid var(--borde);
}

.menu-movil .btn {
  margin-top: 1rem;
}

/* ---------- Hero ---------- */
.hero {
  padding: 4.5rem 0 5rem;
}

.hero-grid {
  display: grid;
  grid-template-columns: 1.05fr 1fr;
  gap: 4rem;
  align-items: center;
}

.insignia {
  display: inline-block;
  padding: 0.35rem 0.85rem;
  border-radius: 999px;
  background: var(--acento-suave);
  color: var(--acento-oscuro);
  font-size: 0.8rem;
  font-weight: 600;
  margin-bottom: 1.4rem;
}

.hero h1 {
  font-size: 3rem;
  font-weight: 700;
  margin: 0 0 1.2rem;
}

.hero-texto > p {
  font-size: 1.12rem;
  color: var(--texto-suave);
  margin: 0 0 2rem;
  max-width: 500px;
}

.hero-botones {
  display: flex;
  gap: 0.85rem;
  flex-wrap: wrap;
}

.garantias {
  list-style: none;
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem 1.5rem;
  padding: 0;
  margin: 2rem 0 0;
  color: var(--texto-suave);
  font-size: 0.88rem;
}

.garantias li {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.garantias .ico {
  width: 1rem;
  height: 1rem;
  color: var(--acento);
  stroke-width: 2.5;
}

/* Panel de resumen */
.resumen {
  padding: 1.4rem;
  box-shadow: var(--sombra-fuerte);
  transition: transform 0.3s ease, box-shadow 0.3s ease;
}

.resumen:hover {
  transform: translateY(-4px);
}

.resumen-cabecera {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 1.1rem;
}

.resumen-stats {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.75rem;
  margin-bottom: 1.3rem;
}

.resumen-stats small,
.dgii-datos small {
  display: block;
  color: var(--texto-suave);
  font-size: 0.75rem;
  margin-bottom: 0.15rem;
}

.resumen-stats strong {
  font-size: 1rem;
}

.barras {
  display: flex;
  align-items: flex-end;
  gap: 0.6rem;
  height: 110px;
  margin-bottom: 1.2rem;
  padding-bottom: 1.3rem;
  border-bottom: 1px solid var(--borde);
}

.barra-col {
  position: relative;
  flex: 1;
  height: 100%;
  display: flex;
  align-items: flex-end;
}

.barra-col span {
  position: absolute;
  bottom: -1.3rem;
  left: 0;
  right: 0;
  text-align: center;
  font-size: 0.7rem;
  color: var(--texto-suave);
}

.barra-v {
  width: 100%;
  border-radius: 6px 6px 2px 2px;
  background: #a7f3d0;
  transform-origin: bottom;
  animation: subir 0.8s ease both;
  animation-delay: calc(var(--i) * 70ms + 300ms);
  transition: background 0.2s;
}

.barra-col:hover .barra-v {
  background: var(--acento);
}

@keyframes subir {
  from { transform: scaleY(0); }
}

.resumen-fila {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.65rem 0;
  border-bottom: 1px solid #f5f5f4;
}

.resumen-fila:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.resumen-fila .num {
  display: block;
  font-size: 0.78rem;
}

.resumen-fila small {
  color: var(--texto-suave);
  font-size: 0.78rem;
}

.resumen-der {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.2rem;
  font-size: 0.85rem;
}

/* ---------- Pilares ---------- */
.franja {
  padding: 3.5rem 0;
  border-top: 1px solid var(--borde);
  border-bottom: 1px solid var(--borde);
  background: var(--surface);
}

.grid {
  display: grid;
  gap: 2rem;
}

.grid-3 {
  grid-template-columns: repeat(3, 1fr);
}

.icono-caja {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: var(--acento-suave);
  color: var(--acento);
}

.icono-caja .ico {
  width: 1.3rem;
  height: 1.3rem;
}

.pilar h3 {
  font-size: 1.1rem;
  margin: 1rem 0 0.4rem;
}

.pilar p {
  margin: 0;
  color: var(--texto-suave);
  font-size: 0.95rem;
}

/* ---------- Secciones ---------- */
.seccion {
  padding: 5.5rem 0;
}

.seccion-suave {
  background: var(--surface);
  border-top: 1px solid var(--borde);
  border-bottom: 1px solid var(--borde);
}

.encabezado {
  text-align: center;
  margin-bottom: 2.5rem;
}

.encabezado h2 {
  font-size: 2.2rem;
  font-weight: 700;
  margin: 0 0 0.6rem;
}

.encabezado p {
  margin: 0 auto;
  max-width: 560px;
  color: var(--texto-suave);
  font-size: 1.05rem;
}

/* ---------- Módulos ---------- */
.tabs {
  display: flex;
  justify-content: center;
  gap: 0.5rem;
  flex-wrap: wrap;
  margin-bottom: 1.75rem;
}

.tab {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.6rem 1.15rem;
  border: 1px solid var(--borde);
  border-radius: 999px;
  background: var(--surface);
  color: var(--texto-suave);
  font-family: var(--fuente);
  font-weight: 600;
  font-size: 0.92rem;
  cursor: pointer;
  transition: all 0.2s;
}

.tab:hover {
  color: var(--texto);
  border-color: #a8a29e;
}

.tab-activa,
.tab-activa:hover {
  background: var(--texto);
  border-color: var(--texto);
  color: #ffffff;
}

.modulo {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 3rem;
  align-items: center;
  padding: 2.5rem;
}

.modulo-info,
.modulo-demo,
.dgii-detalle {
  animation: entrar 0.35s ease;
}

@keyframes entrar {
  from { opacity: 0; transform: translateY(8px); }
  to { opacity: 1; transform: none; }
}

.modulo-info h3 {
  font-size: 1.6rem;
  margin: 0 0 0.7rem;
}

.modulo-info > p {
  color: var(--texto-suave);
  margin: 0 0 1.3rem;
}

.lista-check {
  list-style: none;
  padding: 0;
  margin: 0;
}

.lista-check li {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.4rem 0;
  font-size: 0.95rem;
}

.lista-check .ico {
  width: 1.05rem;
  height: 1.05rem;
  color: var(--acento);
  stroke-width: 2.5;
}

.demo {
  padding: 0.35rem 1.1rem;
  border-radius: 12px;
  background: #fafaf9;
  border: 1px solid var(--borde);
}

.demo-fila {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.85rem 0;
  border-bottom: 1px solid var(--borde);
  font-size: 0.9rem;
}

.demo-fila:last-child {
  border-bottom: none;
}

.demo-fila small {
  display: block;
  color: var(--texto-suave);
}

.demo-der {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.25rem;
}

.demo-col {
  flex-direction: column;
  align-items: stretch;
  gap: 0.5rem;
}

.demo-linea {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
}

.demo-linea small {
  display: inline;
}

.texto-rojo {
  color: var(--rojo) !important;
  font-weight: 600;
}

.barra {
  height: 8px;
  border-radius: 999px;
  background: #e7e5e4;
  overflow: hidden;
}

.barra-relleno {
  height: 100%;
  border-radius: 999px;
  background: var(--acento);
  animation: crecer 0.8s ease;
}

.barra-gasto {
  background: #f87171;
}

@keyframes crecer {
  from { width: 0; }
}

/* ---------- Reportes DGII ---------- */
.dgii {
  display: grid;
  grid-template-columns: 280px 1fr;
  overflow: hidden;
}

.dgii-lista {
  display: flex;
  flex-direction: column;
  padding: 0.75rem;
  border-right: 1px solid var(--borde);
  background: #fafaf9;
}

.dgii-item {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.8rem 0.9rem;
  border: 1px solid transparent;
  border-radius: 10px;
  background: transparent;
  font-family: var(--fuente);
  font-size: 0.95rem;
  font-weight: 500;
  color: var(--texto-suave);
  text-align: left;
  cursor: pointer;
  transition: all 0.2s;
}

.dgii-item:hover {
  background: #f5f5f4;
  color: var(--texto);
}

.dgii-activo,
.dgii-activo:hover {
  background: var(--surface);
  border-color: var(--borde);
  color: var(--texto);
  box-shadow: var(--sombra);
}

.dgii-id {
  min-width: 2.8rem;
  padding: 0.12rem 0.5rem;
  border-radius: 6px;
  background: #f5f5f4;
  font-size: 0.78rem;
  font-weight: 600;
  text-align: center;
}

.dgii-activo .dgii-id {
  background: var(--acento);
  color: #ffffff;
}

.dgii-nombre {
  flex: 1;
}

.dgii-flecha {
  width: 1rem;
  height: 1rem;
  transform: rotate(-90deg);
  opacity: 0;
  transition: opacity 0.2s;
}

.dgii-activo .dgii-flecha {
  opacity: 1;
}

.dgii-detalle {
  padding: 2rem 2.25rem;
}

.dgii-fecha {
  margin-bottom: 1rem;
}

.dgii-fecha .ico {
  width: 0.85rem;
  height: 0.85rem;
}

.dgii-detalle h3 {
  font-size: 1.45rem;
  margin: 0 0 0.6rem;
}

.dgii-detalle > p {
  color: var(--texto-suave);
  margin: 0 0 1.5rem;
  max-width: 520px;
}

.dgii-datos {
  display: flex;
  gap: 2.5rem;
  margin-bottom: 1.6rem;
  padding: 1rem 0;
  border-top: 1px solid var(--borde);
  border-bottom: 1px solid var(--borde);
}

.dgii-datos strong {
  font-size: 1.15rem;
}

.dgii-listo {
  display: flex;
  align-items: center;
  gap: 1rem;
  flex-wrap: wrap;
  padding: 0.9rem 1rem;
  border-radius: 12px;
  background: var(--acento-suave);
  border: 1px solid #a7f3d0;
  animation: entrar 0.3s ease;
}

.dgii-listo > div {
  flex: 1;
  min-width: 140px;
}

.dgii-listo strong {
  display: block;
  color: var(--acento-oscuro);
}

.dgii-listo small {
  color: var(--texto-suave);
}

.listo-icono {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--acento);
  color: #ffffff;
}

.listo-icono .ico {
  stroke-width: 3;
  width: 1rem;
  height: 1rem;
}

.progreso {
  height: 4px;
  margin-top: 1rem;
  border-radius: 999px;
  background: #e7e5e4;
  overflow: hidden;
}

.progreso span {
  display: block;
  height: 100%;
  background: var(--acento);
  animation: crecer 1.3s ease forwards;
}

/* ---------- Precios ---------- */
.selector {
  display: flex;
  width: fit-content;
  margin: 0 auto 2.5rem;
  padding: 4px;
  border-radius: 999px;
  background: #f0efed;
}

.selector button {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  border: none;
  background: transparent;
  padding: 0.5rem 1.3rem;
  border-radius: 999px;
  font-family: var(--fuente);
  font-weight: 600;
  font-size: 0.9rem;
  color: var(--texto-suave);
  cursor: pointer;
  transition: all 0.2s;
}

.selector button.activo {
  background: var(--surface);
  color: var(--texto);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12);
}

.descuento {
  padding: 0.05rem 0.45rem;
  border-radius: 999px;
  background: var(--acento-suave);
  color: var(--acento-oscuro);
  font-size: 0.72rem;
}

.planes {
  align-items: stretch;
  gap: 1.25rem;
}

.plan {
  position: relative;
  display: flex;
  flex-direction: column;
  padding: 2rem 1.7rem;
  transition: transform 0.25s, box-shadow 0.25s;
}

.plan:hover {
  transform: translateY(-4px);
  box-shadow: var(--sombra-fuerte);
}

.plan-destacado {
  border: 2px solid var(--acento);
}

.etiqueta {
  position: absolute;
  top: -12px;
  left: 50%;
  transform: translateX(-50%);
  padding: 0.2rem 0.85rem;
  border-radius: 999px;
  background: var(--acento);
  color: #ffffff;
  font-size: 0.75rem;
  font-weight: 600;
  white-space: nowrap;
}

.plan h3 {
  margin: 0;
  font-size: 1.25rem;
}

.plan-desc {
  color: var(--texto-suave);
  font-size: 0.92rem;
  margin: 0.4rem 0 0;
  min-height: 2.8rem;
}

.precio {
  margin: 0.8rem 0 0.15rem;
  font-size: 2.2rem;
  font-weight: 600;
}

.periodo {
  font-family: var(--fuente);
  font-size: 0.95rem;
  font-weight: 400;
  color: var(--texto-suave);
}

.nota-precio {
  color: var(--texto-suave);
  margin-bottom: 1.4rem;
}

.plan .lista-check {
  flex: 1;
  margin-bottom: 1.6rem;
}

/* ---------- Preguntas frecuentes ---------- */
.faq {
  display: flex;
  flex-direction: column;
}

.faq-item {
  border-bottom: 1px solid var(--borde);
}

.faq-btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1.2rem 0;
  border: none;
  background: transparent;
  font-family: var(--fuente);
  font-size: 1.02rem;
  font-weight: 600;
  text-align: left;
  color: var(--texto);
  cursor: pointer;
}

.faq-flecha {
  color: var(--texto-suave);
  transition: transform 0.3s;
}

.faq-abierta .faq-flecha {
  transform: rotate(180deg);
  color: var(--acento);
}

.faq-resp {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 0.3s ease;
}

.faq-resp p {
  overflow: hidden;
  margin: 0;
  color: var(--texto-suave);
}

.faq-abierta .faq-resp {
  grid-template-rows: 1fr;
}

.faq-abierta .faq-resp p {
  padding-bottom: 1.2rem;
}

/* ---------- Cierre ---------- */
.cta {
  padding: 4rem 2rem;
  text-align: center;
  border-radius: 20px;
  background: var(--texto);
  color: #ffffff;
}

.cta h2 {
  font-size: 2.1rem;
  margin: 0 0 0.6rem;
}

.cta > p {
  margin: 0 0 2rem;
  color: #d6d3d1;
}

.cta-botones {
  margin-bottom: 2rem;
}

.contacto-datos {
  display: flex;
  gap: 2rem;
  justify-content: center;
  flex-wrap: wrap;
  color: #d6d3d1;
  font-size: 0.92rem;
}

.contacto-datos span {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.contacto-datos .ico {
  color: #6ee7b7;
}

/* ---------- Footer ---------- */
.footer {
  padding: 2rem 0;
  text-align: center;
  color: var(--texto-suave);
  font-size: 0.85rem;
}

/* ---------- Responsive ---------- */
@media (max-width: 900px) {
  .hero-grid,
  .modulo,
  .dgii {
    grid-template-columns: 1fr;
  }

  .hero-grid {
    gap: 3rem;
  }

  .grid-3 {
    grid-template-columns: 1fr;
  }

  .nav-links,
  .nav-cta {
    display: none;
  }

  .btn-menu {
    display: block;
  }

  .hero h1 {
    font-size: 2.1rem;
  }

  .encabezado h2,
  .cta h2 {
    font-size: 1.7rem;
  }

  .modulo {
    padding: 1.5rem;
    gap: 2rem;
  }

  .dgii-lista {
    flex-direction: row;
    overflow-x: auto;
    border-right: none;
    border-bottom: 1px solid var(--borde);
  }

  .dgii-item {
    flex-shrink: 0;
  }

  .dgii-flecha {
    display: none;
  }

  .dgii-detalle {
    padding: 1.5rem;
  }
}
</style>