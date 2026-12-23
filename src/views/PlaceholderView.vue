<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Construction } from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()

const moduleTitle = computed(() => route.meta.title || 'Halaman')
</script>

<template>
  <div class="rounded-2xl bg-white p-8 sm:p-12 text-center shadow-xs ring-1 ring-slate-200">
    <div class="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
      <Construction class="h-7 w-7" />
    </div>
    <h2 class="mt-4 text-xl font-bold text-slate-900">
      Modul {{ moduleTitle }}
    </h2>
    <p class="mt-2 max-w-md mx-auto text-sm text-slate-500">
      Halaman ini sedang dalam tahap pengembangan. Struktur navigasi dan hak akses RBAC untuk modul ini sudah aktif.
    </p>
    <button
      type="button"
      @click="router.push('/')"
      class="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
    >
      <ArrowLeft class="h-4 w-4" />
      <span>Kembali ke Dashboard</span>
    </button>
  </div>
</template>
