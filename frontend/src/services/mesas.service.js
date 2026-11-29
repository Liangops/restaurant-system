import api from './api'

export default {
  // Cada mesa incluye su estado (libre u ocupada) y el consumo de su cuenta abierta
  listar() {
    return api.get('/mesas').then((r) => r.data)
  },
  crear(datos) {
    return api.post('/mesas', datos).then((r) => r.data)
  },
  actualizar(id, datos) {
    return api.put(`/mesas/${id}`, datos).then((r) => r.data)
  },
  eliminar(id) {
    return api.delete(`/mesas/${id}`).then((r) => r.data)
  }
}