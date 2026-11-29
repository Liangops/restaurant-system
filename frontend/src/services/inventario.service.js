import api from './api'

export default {
  // filtros opcionales: { producto_id, tipo, limite }
  listarMovimientos(filtros = {}) {
    return api.get('/inventario/movimientos', { params: filtros }).then((r) => r.data)
  },

  // datos: { producto_id, tipo: 'entrada' | 'salida' | 'ajuste', cantidad, motivo }
  registrarMovimiento(datos) {
    return api.post('/inventario/movimientos', datos).then((r) => r.data)
  }
}