import axios from 'axios'

export const TOKEN_STORAGE_KEY = 'auth_token'
export const USER_STORAGE_KEY = 'auth_user'

let onUnauthorized = null

/**
 * Register a callback invoked when the API returns 401 Unauthorized
 * on an authenticated request.
 */
export function setUnauthorizedHandler(handler) {
  onUnauthorized = handler
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api',
  timeout: 15000,
  headers: {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY)
    if (token) {
      config.headers.Authorization = `Bearer ${token}`
    }
    return config
  },
  (error) => Promise.reject(error)
)

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status
    const requestUrl = error.config?.url || ''

    // Avoid triggering session-expired redirect when login itself fails with 401
    if (status === 401 && !requestUrl.endsWith('/login')) {
      localStorage.removeItem(TOKEN_STORAGE_KEY)
      localStorage.removeItem(USER_STORAGE_KEY)
      if (typeof onUnauthorized === 'function') {
        onUnauthorized()
      }
    }

    return Promise.reject(error)
  }
)

export default api
