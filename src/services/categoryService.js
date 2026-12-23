import api from './api'

export const categoryService = {
  async getCategories(params = {}) {
    const { data } = await api.get('/categories', { params })
    return data
  },

  async getCategory(id) {
    const { data } = await api.get(`/categories/${id}`)
    return data
  },

  async createCategory(payload) {
    const { data } = await api.post('/categories', payload)
    return data
  },

  async updateCategory(id, payload) {
    const { data } = await api.put(`/categories/${id}`, payload)
    return data
  },

  async deleteCategory(id) {
    const { data } = await api.delete(`/categories/${id}`)
    return data
  },
}
