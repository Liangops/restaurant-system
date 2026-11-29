<script setup>
import { h, ref, computed, watch } from 'vue'
import { useRoute } from 'vue-router'

/* ---------- Iconos SVG ---------- */
const iconos = {
  utensils: ['M7 3v8', 'M4 3v5a3 3 0 0 0 6 0V3', 'M7 11v10', 'M17 3c-2 2-3 5-3 8h3v10'],
  grid: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M14 14h7v7h-7z', 'M3 14h7v7H3z'],
  box: ['M21 8l-9-5-9 5v8l9 5 9-5V8z', 'M3 8l9 5 9-5', 'M12 13v8'],
  tag: ['M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z', 'M7.5 7.5h.01'],
  swap: ['M7 7h13', 'M16 3l4 4-4 4', 'M17 17H4', 'M8 13l-4 4 4 4'],
  receipt: ['M6 2h12v20l-3-2-3 2-3-2-3 2V2z', 'M9 7h6', 'M9 11h6', 'M9 15h4'],
  chart: ['M3 3v18h18', 'M7 15l4-4 3 3 5-6'],
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  home: ['M3 12l9-9 9 9', 'M5 10v10h14V10']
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

/* ---------- Menú ---------- */
// ruta: null = módulo todavía no disponible
const grupos = [
  {
    titulo: 'Salón',
    items: [{ nombre: 'Mesas', ruta: '/app/mesas', icono: 'grid' }]
  },
  {
    titulo: 'Inventario',
    items: [
      { nombre: 'Productos', ruta: '/app/productos', icono: 'box' },
      { nombre: 'Categorías', ruta: '/app/categorias', icono: 'tag' },
      { nombre: 'Movimientos', ruta: '/app/inventario', icono: 'swap' }
    ]
  },
  {
    titulo: 'Facturación',
    items: [{ nombre: 'Facturas', ruta: '/app/facturas', icono: 'receipt' }]
  },
  {
    titulo: 'Contabilidad',
    items: [{ nombre: 'Reportes DGII', ruta: null, icono: 'chart' }]
  }
]

const route = useRoute()
const abierto = ref(false)

const titulo = computed(() => {
  for (const g of grupos) {
    const item = g.items.find((i) => i.ruta && route.path.startsWith(i.ruta))
    if (item) return item.nombre
  }
  return 'Sistema'
})

// Cierra el menú en móvil al cambiar de pantalla
watch(
  () => route.path,
  () => {
    abierto.value = false
  }
)
</script>

<template>
  <div class="app">
    <div v-if="abierto" class="fondo" @click="abierto = false"></div>

    <!-- Menú lateral -->
    <aside class="lateral" :class="{ abierto }">
      <RouterLink to="/app" class="marca">
        <span class="marca-logo"><Icono nombre="utensils" /></span>
        Restaurante POS
      </RouterLink>

      <nav class="menu">
        <div v-for="g in grupos" :key="g.titulo" class="grupo">
          <p class="grupo-titulo">{{ g.titulo }}</p>

          <template v-for="item in g.items" :key="item.nombre">
            <RouterLink v-if="item.ruta" :to="item.ruta" class="item">
              <Icono :nombre="item.icono" />
              {{ item.nombre }}
            </RouterLink>

            <span v-else class="item item-off">
              <Icono :nombre="item.icono" />
              {{ item.nombre }}
              <em class="pronto">Pronto</em>
            </span>
          </template>
        </div>
      </nav>

      <RouterLink to="/" class="volver">
        <Icono nombre="home" />
        Volver al inicio
      </RouterLink>
    </aside>

    <!-- Contenido -->
    <div class="principal">
      <header class="barra">
        <button class="btn-menu" aria-label="Abrir menú" @click="abierto = !abierto">
          <Icono :nombre="abierto ? 'close' : 'menu'" />
        </button>
        <h1>{{ titulo }}</h1>
      </header>

      <main class="contenido">
        <RouterView v-slot="{ Component }">
          <Transition name="page" mode="out-in">
            <component :is="Component" />
          </Transition>
        </RouterView>
      </main>
    </div>
  </div>
</template>

<style scoped>
.app {
  display: flex;
  min-height: 100vh;
}

.ico {
  width: 1.15rem;
  height: 1.15rem;
  flex-shrink: 0;
}

/* ---------- Menú lateral ---------- */
.lateral {
  position: sticky;
  top: 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  width: 248px;
  height: 100vh;
  padding: 1.25rem 0.9rem;
  background: var(--surface);
  border-right: 1px solid var(--borde);
  flex-shrink: 0;
}

.marca {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  padding: 0.25rem 0.5rem 1.4rem;
  font-weight: 700;
  font-size: 1.02rem;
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

.menu {
  flex: 1;
  overflow-y: auto;
}

.grupo {
  margin-bottom: 1.3rem;
}

.grupo-titulo {
  margin: 0 0 0.4rem;
  padding: 0 0.6rem;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: #a8a29e;
}

.item {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.6rem 0.7rem;
  margin-bottom: 2px;
  border-radius: 9px;
  color: var(--texto-suave);
  font-size: 0.93rem;
  font-weight: 500;
  text-decoration: none;
  transition: background 0.15s, color 0.15s;
}

a.item:hover {
  background: #f5f5f4;
  color: var(--texto);
}

.item.router-link-active {
  background: var(--acento-suave);
  color: var(--acento-oscuro);
}

.item-off {
  opacity: 0.55;
  cursor: default;
}

.pronto {
  margin-left: auto;
  padding: 0.1rem 0.5rem;
  border-radius: 999px;
  background: #f5f5f4;
  color: var(--texto-suave);
  font-style: normal;
  font-size: 0.68rem;
  font-weight: 600;
}

.volver {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.7rem;
  margin-top: 0.5rem;
  border-top: 1px solid var(--borde);
  color: var(--texto-suave);
  font-size: 0.9rem;
  text-decoration: none;
  transition: color 0.15s;
}

.volver:hover {
  color: var(--texto);
}

/* ---------- Contenido ---------- */
.principal {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.barra {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 0.8rem;
  height: 64px;
  padding: 0 2rem;
  background: rgba(250, 250, 249, 0.85);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--borde);
}

.barra h1 {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 600;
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

.contenido {
  flex: 1;
  width: 100%;
  max-width: 1100px;
  padding: 2rem;
}

.fondo {
  display: none;
}

/* ---------- Móvil ---------- */
@media (max-width: 860px) {
  .lateral {
    position: fixed;
    top: 0;
    left: 0;
    transform: translateX(-100%);
    transition: transform 0.25s ease;
    box-shadow: none;
  }

  .lateral.abierto {
    transform: none;
    box-shadow: 0 0 40px rgba(0, 0, 0, 0.18);
  }

  .fondo {
    display: block;
    position: fixed;
    inset: 0;
    z-index: 35;
    background: rgba(28, 25, 23, 0.35);
  }

  .btn-menu {
    display: block;
  }

  .barra {
    padding: 0 1.1rem;
  }

  .contenido {
    padding: 1.25rem;
  }
}
</style>