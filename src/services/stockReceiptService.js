import api from './api'

export const stockReceiptService = {
  async getStockReceipts(params = {}) {
    const { data } = await api.get('/stock-receipts', { params })
    return data
  },

  async getStockReceipt(id) {
    const { data } = await api.get(`/stock-receipts/${id}`)
    return data
  },

  async createStockReceipt(payload) {
    const { data } = await api.post('/stock-receipts', payload)
    return data
  },
}
