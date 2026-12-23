import api from './api'

export const bookService = {
  async getBooks(params = {}) {
    const { data } = await api.get('/books', { params })
    return data
  },

  async getBook(id) {
    const { data } = await api.get(`/books/${id}`)
    return data
  },

  async createBook(payload) {
    const { data } = await api.post('/books', payload)
    return data
  },

  async updateBook(id, payload) {
    const { data } = await api.put(`/books/${id}`, payload)
    return data
  },

  async deleteBook(id) {
    const { data } = await api.delete(`/books/${id}`)
    return data
  },
}
