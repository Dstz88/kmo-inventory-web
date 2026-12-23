<script setup>
import { AlertCircle, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-vue-next'
import BaseModal from './BaseModal.vue'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  title: {
    type: String,
    default: 'Konfirmasi Hapus',
  },
  message: {
    type: String,
    default: 'Apakah Anda yakin ingin menghapus data ini? Tindakan ini tidak dapat dibatalkan.',
  },
  confirmText: {
    type: String,
    default: 'Hapus',
  },
  cancelText: {
    type: String,
    default: 'Batal',
  },
  loadingText: {
    type: String,
    default: 'Menghapus...',
  },
  variant: {
    type: String,
    default: 'danger',
  },
  loading: {
    type: Boolean,
    default: false,
  },
  error: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['update:modelValue', 'confirm'])

function close() {
  if (!props.loading) {
    emit('update:modelValue', false)
  }
}
</script>

<template>
  <BaseModal
    :model-value="modelValue"
    :close-on-backdrop="!loading"
    max-width="max-w-md"
    @update:model-value="!loading && emit('update:modelValue', $event)"
  >
    <template #header>
      <div class="flex items-center gap-2.5">
        <div
          class="flex h-9 w-9 items-center justify-center rounded-xl"
          :class="variant === 'primary' ? 'bg-indigo-50 text-indigo-600' : 'bg-red-50 text-red-600'"
        >
          <CheckCircle2 v-if="variant === 'primary'" class="h-5 w-5" />
          <AlertTriangle v-else class="h-5 w-5" />
        </div>
        <h3 class="text-base font-bold text-slate-900">{{ title }}</h3>
      </div>
    </template>

    <div class="space-y-4">
      <p class="text-sm text-slate-600 leading-relaxed">
        {{ message }}
      </p>

      <div
        v-if="error"
        role="alert"
        class="flex items-start gap-2.5 rounded-xl bg-red-50 p-3.5 text-sm text-red-700 ring-1 ring-red-200"
      >
        <AlertCircle class="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
        <span>{{ error }}</span>
      </div>
    </div>

    <template #footer>
      <button
        type="button"
        :disabled="loading"
        @click="close"
        class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
      >
        {{ cancelText }}
      </button>
      <button
        type="button"
        :disabled="loading"
        @click="emit('confirm')"
        class="inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
        :class="variant === 'primary' ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-red-600 hover:bg-red-700'"
      >
        <Loader2 v-if="loading" class="h-4 w-4 animate-spin" />
        <span>{{ loading ? loadingText : confirmText }}</span>
      </button>
    </template>
  </BaseModal>
</template>
