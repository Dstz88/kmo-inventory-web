import api from './api'

export const shipmentService = {
  async getShipments(params = {}) {
    const { data } = await api.get('/shipments', { params })
    return data
  },

  async getShipment(id) {
    const { data } = await api.get(`/shipments/${id}`)
    return data
  },

  async createShipment(payload) {
    const { data } = await api.post('/shipments', payload)
    return data
  },

  async approveShipment(id) {
    const { data } = await api.put(`/shipments/${id}/approve`)
    return data
  },

  async updateTracking(id, payload) {
    const { data } = await api.put(`/shipments/${id}/tracking`, payload)
    return data
  },
}
