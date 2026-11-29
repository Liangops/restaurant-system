import { createRouter, createWebHistory } from 'vue-router'
import MainLayout from '../layouts/MainLayout.vue'
import LandingView from '../views/LandingView.vue'

const routes = [
  // Página pública informativa
  { path: '/', name: 'landing', component: LandingView },

  // Sistema (con menú lateral)
  {
    path: '/app',
    component: MainLayout,
    redirect: '/app/mesas',
    children: [
      {
        path: 'mesas',
        name: 'mesas',
        component: () => import('../views/MesasView.vue')
      },
      {
        path: 'productos',
        name: 'productos',
        component: () => import('../views/ProductosView.vue')
      },
      {
        path: 'categorias',
        name: 'categorias',
        component: () => import('../views/CategoriasView.vue')
      },
      {
        path: 'inventario',
        name: 'inventario',
        component: () => import('../views/InventarioView.vue')
      },
      {
        path: 'facturas',
        name: 'facturas',
        component: () => import('../views/FacturasView.vue')
      }
    ]
  },

  // Cualquier otra ruta vuelve al inicio
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

export default createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to) {
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    return { top: 0 }
  }
})