import api from './api'

export const authService = {
  /**
   * Authenticate user with username and password.
   * @param {{ username: string, password: string }} credentials
   */
  async login(credentials) {
    const { data } = await api.post('/login', credentials)
    return data
  },

  /**
   * Revoke the current Sanctum Bearer token.
   */
  async logout() {
    const { data } = await api.post('/logout')
    return data
  },
}
