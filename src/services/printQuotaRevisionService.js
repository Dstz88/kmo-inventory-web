import api from './api'

export const printQuotaRevisionService = {
  async getRevisions(params = {}) {
    const { data } = await api.get('/print-quota-revisions', { params })
    return data
  },

  async createRevision(payload) {
    const { data } = await api.post('/print-quota-revisions', payload)
    return data
  },

  async updateRevisionStatus(id, payload) {
    const { data } = await api.put(`/print-quota-revisions/${id}/status`, payload)
    return data
  },
}
