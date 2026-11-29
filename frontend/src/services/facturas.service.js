import api from './api'

export default {
  // filtros opcionales: { estado, desde, hasta, limite }
  listar(filtros = {}) {
    return api.get('/facturas', { params: filtros }).then((r) => r.data)
  },
  obtener(id) {
    return api.get(`/facturas/${id}`).then((r) => r.data)
  },

  // datos: { cuenta_id, tipo_ecf: 'E31' | 'E32', metodo_pago, cliente_id }
  facturar(datos) {
    return api.post('/facturas', datos).then((r) => r.data)
  },
  anular(id, motivo) {
    return api.post(`/facturas/${id}/anular`, { motivo }).then((r) => r.data)
  },

  // Rangos de e-NCF
  listarSecuencias() {
    return api.get('/facturas/secuencias').then((r) => r.data)
  },
  // datos: { tipo_ecf, desde, hasta, fecha_vencimiento }
  crearSecuencia(datos) {
    return api.post('/facturas/secuencias', datos).then((r) => r.data)
  }
}