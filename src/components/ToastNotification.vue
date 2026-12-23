<script setup>
import { AlertCircle, CheckCircle2, X } from 'lucide-vue-next'
import { useToast } from '../composables/useToast'

const { toasts, removeToast } = useToast()
</script>

<template>
  <div
    aria-live="polite"
    class="fixed top-4 right-4 z-[100] flex flex-col gap-2.5 w-full max-w-sm pointer-events-none px-4 sm:px-0"
  >
    <TransitionGroup
      enter-active-class="transition duration-200 ease-out"
      enter-from-class="translate-y-2 opacity-0 sm:translate-y-0 sm:translate-x-4"
      enter-to-class="translate-y-0 opacity-100 sm:translate-x-0"
      leave-active-class="transition duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="pointer-events-auto flex items-start gap-3 rounded-2xl p-4 shadow-lg ring-1 bg-white"
        :class="
          toast.type === 'error'
            ? 'ring-red-200 text-red-800'
            : 'ring-emerald-200 text-emerald-800'
        "
      >
        <AlertCircle
          v-if="toast.type === 'error'"
          class="h-5 w-5 shrink-0 text-red-500 mt-0.5"
        />
        <CheckCircle2
          v-else
          class="h-5 w-5 shrink-0 text-emerald-500 mt-0.5"
        />

        <p class="flex-1 text-sm font-medium leading-snug">
          {{ toast.message }}
        </p>

        <button
          type="button"
          class="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
          aria-label="Tutup notifikasi"
          @click="removeToast(toast.id)"
        >
          <X class="h-4 w-4" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
