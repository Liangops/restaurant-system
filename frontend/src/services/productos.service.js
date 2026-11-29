import api from './api'

export default {
  // filtros opcionales: { categoria_id, buscar, activo }
  listar(filtros = {}) {
    return api.get('/productos', { params: filtros }).then((r) => r.data)
  },
  obtener(id) {
    return api.get(`/productos/${id}`).then((r) => r.data)
  },
  crear(datos) {
    return api.post('/productos', datos).then((r) => r.data)
  },
  actualizar(id, datos) {
    return api.put(`/productos/${id}`, datos).then((r) => r.data)
  },
  eliminar(id) {
    return api.delete(`/productos/${id}`).then((r) => r.data)
  }
}