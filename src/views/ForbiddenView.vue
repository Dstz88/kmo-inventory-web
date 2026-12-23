<script setup>
import { ShieldAlert } from 'lucide-vue-next'
import { useRouter } from 'vue-router'

const router = useRouter()
</script>

<template>
  <div class="min-h-screen bg-slate-50 flex items-center justify-center px-4">
    <div class="max-w-md w-full bg-white rounded-2xl p-8 text-center shadow-sm ring-1 ring-slate-200">
      <div class="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
        <ShieldAlert class="h-6 w-6" />
      </div>
      <h1 class="mt-4 text-xl font-bold text-slate-900">
        Akses Ditolak (403)
      </h1>
      <p class="mt-2 text-sm text-slate-600">
        Peran akun Anda tidak memiliki izin untuk mengakses halaman ini.
      </p>
      <button
        type="button"
        @click="router.push({ name: 'dashboard' })"
        class="mt-6 inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
      >
        Kembali ke Dashboard
      </button>
    </div>
  </div>
</template>
