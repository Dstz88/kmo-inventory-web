import api from './api'

export const returnService = {
  async getReturns(params = {}) {
    const { data } = await api.get('/returns', { params })
    return data
  },

  async createReturn(formData) {
    const { data } = await api.post('/returns', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    })
    return data
  },

  async updateReturnStatus(id, payload) {
    const { data } = await api.put(`/returns/${id}/status`, payload)
    return data
  },
}
