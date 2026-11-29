import api from './api'

export default {
  // estado: 'abierta' | 'facturada' | 'cancelada'
  listar(estado = 'abierta') {
    return api.get('/cuentas', { params: { estado } }).then((r) => r.data)
  },
  obtener(id) {
    return api.get(`/cuentas/${id}`).then((r) => r.data)
  },

  // datos: { tipo: 'mesa' | 'llevar' | 'delivery', mesa_id, personas, cliente_id, nota }
  crear(datos) {
    return api.post('/cuentas', datos).then((r) => r.data)
  },
  actualizar(id, datos) {
    return api.put(`/cuentas/${id}`, datos).then((r) => r.data)
  },

  // Consumo de la cuenta
  agregarItem(id, datos) {
    return api.post(`/cuentas/${id}/items`, datos).then((r) => r.data)
  },
  actualizarItem(id, itemId, datos) {
    return api.put(`/cuentas/${id}/items/${itemId}`, datos).then((r) => r.data)
  },
  quitarItem(id, itemId) {
    return api.delete(`/cuentas/${id}/items/${itemId}`).then((r) => r.data)
  },

  mover(id, mesaId) {
    return api.post(`/cuentas/${id}/mover`, { mesa_id: mesaId }).then((r) => r.data)
  },
  cancelar(id) {
    return api.post(`/cuentas/${id}/cancelar`).then((r) => r.data)
  }
}