import axios from 'axios'

// Cliente base: todas las llamadas a la API pasan por aquí
const api = axios.create({
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' }
})

// Normaliza los errores para mostrar un mensaje claro en pantalla
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const mensaje =
      error.response?.data?.error || 'No se pudo conectar con el servidor'
    return Promise.reject(new Error(mensaje))
  }
)

export default api