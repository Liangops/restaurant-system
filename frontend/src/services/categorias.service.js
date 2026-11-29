import api from './api'

export default {
  listar() {
    return api.get('/categorias').then((r) => r.data)
  },
  obtener(id) {
    return api.get(`/categorias/${id}`).then((r) => r.data)
  },
  crear(datos) {
    return api.post('/categorias', datos).then((r) => r.data)
  },
  actualizar(id, datos) {
    return api.put(`/categorias/${id}`, datos).then((r) => r.data)
  },
  eliminar(id) {
    return api.delete(`/categorias/${id}`).then((r) => r.data)
  }
}