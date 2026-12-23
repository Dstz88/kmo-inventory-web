import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../services/api'
import { authService } from '../services/authService'

export const ROLE_LABELS = {
  admin_isbn: 'Admin ISBN',
  admin_operasional: 'Admin Operasional',
  staf_gudang: 'Staf Gudang',
  manajemen: 'Manajemen',
}

function loadStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    localStorage.removeItem(USER_STORAGE_KEY)
    return null
  }
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref(localStorage.getItem(TOKEN_STORAGE_KEY) || null)
  const user = ref(loadStoredUser())
  const loading = ref(false)
  const error = ref(null)
  const fieldErrors = ref({})

  const isAuthenticated = computed(() => Boolean(token.value))
  const userRole = computed(() => user.value?.role || null)
  const roleLabel = computed(() => ROLE_LABELS[user.value?.role] || user.value?.role || '-')

  function hasRole(...roles) {
    if (!userRole.value) return false
    const allowedRoles = roles.flat().filter(Boolean)
    return allowedRoles.includes(userRole.value)
  }

  function setSession(newToken, newUser) {
    token.value = newToken
    user.value = newUser
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken)
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(newUser))
  }

  function clearAuth() {
    token.value = null
    user.value = null
    error.value = null
    fieldErrors.value = {}
    localStorage.removeItem(TOKEN_STORAGE_KEY)
    localStorage.removeItem(USER_STORAGE_KEY)
  }

  async function login(credentials) {
    loading.value = true
    error.value = null
    fieldErrors.value = {}

    try {
      const response = await authService.login(credentials)
      const accessToken = response?.data?.token
      const userData = response?.data?.user

      if (!accessToken || !userData) {
        throw new Error('Respons server tidak valid.')
      }

      setSession(accessToken, userData)
      return { success: true, data: response.data }
    } catch (err) {
      const resData = err.response?.data
      if (err.response?.status === 422 && resData?.errors) {
        fieldErrors.value = resData.errors
        error.value = resData.message || 'Periksa kembali data yang dimasukkan.'
      } else if (resData?.message) {
        error.value = resData.message
      } else if (err.code === 'ERR_NETWORK') {
        error.value = 'Tidak dapat terhubung ke server API. Pastikan backend berjalan.'
      } else {
        error.value = err.message || 'Gagal masuk. Silakan coba lagi.'
      }
      return { success: false, error: error.value }
    } finally {
      loading.value = false
    }
  }

  async function logout() {
    loading.value = true
    try {
      if (token.value) {
        await authService.logout()
      }
    } catch {
      // Tetap bersihkan sesi lokal meskipun token sudah kedaluwarsa atau server gagal merespons
    } finally {
      clearAuth()
      loading.value = false
    }
  }

  return {
    token,
    user,
    loading,
    error,
    fieldErrors,
    isAuthenticated,
    userRole,
    roleLabel,
    hasRole,
    clearAuth,
    login,
    logout,
  }
})
