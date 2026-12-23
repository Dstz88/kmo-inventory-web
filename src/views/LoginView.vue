<script setup>
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  AlertCircle,
  BookOpen,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  User,
} from 'lucide-vue-next'
import { useAuthStore } from '../stores/auth'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()

const form = reactive({
  username: '',
  password: '',
})

const showPassword = ref(false)

async function handleSubmit() {
  const result = await authStore.login({
    username: form.username.trim(),
    password: form.password,
  })

  if (result.success) {
    const redirectPath =
      typeof route.query.redirect === 'string' && route.query.redirect.startsWith('/')
        ? route.query.redirect
        : '/'
    await router.push(redirectPath)
  }
}
</script>

<template>
  <div class="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
    <div class="sm:mx-auto sm:w-full sm:max-w-md text-center">
      <div class="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-sm">
        <BookOpen class="h-7 w-7" />
      </div>
      <h1 class="mt-4 text-2xl font-bold tracking-tight text-slate-900">
        BukuKu Inventory
      </h1>
      <p class="mt-1 text-sm text-slate-500">
        Sistem Inventaris Penerbitan CV KMO Indonesia
      </p>
    </div>

    <div class="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
      <div class="bg-white py-8 px-6 shadow-sm ring-1 ring-slate-200 rounded-2xl sm:px-10">
        <h2 class="text-lg font-semibold text-slate-900 mb-6">
          Masuk ke akun Anda
        </h2>

        <div
          v-if="authStore.error"
          role="alert"
          class="mb-5 flex items-start gap-3 rounded-xl bg-red-50 p-3.5 text-sm text-red-700 ring-1 ring-red-200"
        >
          <AlertCircle class="h-5 w-5 shrink-0 text-red-500 mt-0.5" />
          <span>{{ authStore.error }}</span>
        </div>

        <form class="space-y-5" @submit.prevent="handleSubmit">
          <div>
            <label for="username" class="block text-sm font-medium text-slate-700 mb-1.5">
              Username
            </label>
            <div class="relative">
              <User class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="username"
                v-model="form.username"
                type="text"
                autocomplete="username"
                required
                placeholder="Masukkan username"
                :disabled="authStore.loading"
                class="block w-full rounded-xl border border-slate-300 bg-white pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>
            <p
              v-if="authStore.fieldErrors.username"
              class="mt-1.5 text-xs text-red-600"
            >
              {{ authStore.fieldErrors.username[0] }}
            </p>
          </div>

          <div>
            <label for="password" class="block text-sm font-medium text-slate-700 mb-1.5">
              Password
            </label>
            <div class="relative">
              <Lock class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input
                id="password"
                v-model="form.password"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                required
                placeholder="Masukkan password"
                :disabled="authStore.loading"
                class="block w-full rounded-xl border border-slate-300 bg-white pl-10 pr-10 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100 disabled:text-slate-500"
              />
              <button
                type="button"
                tabindex="-1"
                @click="showPassword = !showPassword"
                class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 focus:outline-none"
                :aria-label="showPassword ? 'Sembunyikan password' : 'Lihat password'"
              >
                <EyeOff v-if="showPassword" class="h-4 w-4" />
                <Eye v-else class="h-4 w-4" />
              </button>
            </div>
            <p
              v-if="authStore.fieldErrors.password"
              class="mt-1.5 text-xs text-red-600"
            >
              {{ authStore.fieldErrors.password[0] }}
            </p>
          </div>

          <button
            type="submit"
            :disabled="authStore.loading"
            class="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Loader2 v-if="authStore.loading" class="h-4 w-4 animate-spin" />
            <span>{{ authStore.loading ? 'Memproses...' : 'Masuk' }}</span>
          </button>
        </form>
      </div>
    </div>
  </div>
</template>
