import { ref } from 'vue'

const toasts = ref([])
let nextId = 1

export function useToast() {
  function removeToast(id) {
    toasts.value = toasts.value.filter((item) => item.id !== id)
  }

  function showToast({ message, type = 'success', duration = 3500 }) {
    const id = nextId++
    toasts.value.push({ id, message, type })

    if (duration > 0) {
      setTimeout(() => {
        removeToast(id)
      }, duration)
    }

    return id
  }

  function success(message, duration = 3500) {
    return showToast({ message, type: 'success', duration })
  }

  function error(message, duration = 4500) {
    return showToast({ message, type: 'error', duration })
  }

  return {
    toasts,
    showToast,
    removeToast,
    success,
    error,
  }
}
