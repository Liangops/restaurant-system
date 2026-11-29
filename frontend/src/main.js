import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './assets/theme.css'

const app = createApp(App)

// v-spotlight: luz que sigue al mouse dentro del elemento
app.directive('spotlight', {
  mounted(el) {
    el.classList.add('spotlight')
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${e.clientX - r.left}px`)
      el.style.setProperty('--my', `${e.clientY - r.top}px`)
    })
  }
})

// v-tilt: inclinación 3D suave. Uso: v-tilt o v-tilt="12" (grados máximos)
app.directive('tilt', {
  mounted(el, binding) {
    const max = Number(binding.value) || 8
    el.classList.add('tilt')
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect()
      const px = (e.clientX - r.left) / r.width - 0.5
      const py = (e.clientY - r.top) / r.height - 0.5
      el.style.setProperty('--rx', `${(-py * max).toFixed(2)}deg`)
      el.style.setProperty('--ry', `${(px * max).toFixed(2)}deg`)
    })
    el.addEventListener('pointerleave', () => {
      el.style.setProperty('--rx', '0deg')
      el.style.setProperty('--ry', '0deg')
    })
  }
})

// v-reveal: aparece al hacer scroll. Retraso opcional con :style="{ '--d': '100ms' }"
const observador =
  typeof IntersectionObserver !== 'undefined'
    ? new IntersectionObserver(
        (entradas) => {
          entradas.forEach((e) => {
            if (e.isIntersecting) {
              e.target.classList.add('visible')
              observador.unobserve(e.target)
            }
          })
        },
        { threshold: 0.12 }
      )
    : null

app.directive('reveal', {
  mounted(el) {
    el.classList.add('reveal')
    if (observador) observador.observe(el)
    else el.classList.add('visible')
  }
})

app.use(router).mount('#app')