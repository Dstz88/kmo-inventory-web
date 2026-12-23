<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  BookOpen,
  ClipboardEdit,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  PackagePlus,
  RotateCcw,
  ShieldCheck,
  Tags,
  Truck,
  X,
} from 'lucide-vue-next'
import ToastNotification from '../components/ToastNotification.vue'
import { useAuthStore } from '../stores/auth'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const sidebarOpen = ref(false)

const allNavItems = [
  {
    label: 'Dashboard',
    to: '/',
    icon: LayoutDashboard,
    roles: ['admin_isbn', 'admin_operasional', 'staf_gudang', 'manajemen'],
  },
  {
    label: 'Master Buku',
    to: '/books',
    icon: Library,
    roles: ['admin_isbn', 'admin_operasional', 'staf_gudang', 'manajemen'],
  },
  {
    label: 'Kategori',
    to: '/categories',
    icon: Tags,
    roles: ['admin_isbn', 'admin_operasional', 'staf_gudang', 'manajemen'],
  },
  {
    label: 'Barang Masuk',
    to: '/stock-receipts',
    icon: PackagePlus,
    roles: ['staf_gudang', 'admin_operasional', 'manajemen'],
  },
  {
    label: 'Pengiriman',
    to: '/shipments',
    icon: Truck,
    roles: ['staf_gudang', 'admin_operasional', 'manajemen'],
  },
  {
    label: 'Retur & Komplain',
    to: '/returns',
    icon: RotateCcw,
    roles: ['staf_gudang', 'admin_operasional', 'manajemen'],
  },
  {
    label: 'Revisi Kuota',
    to: '/print-quota-revisions',
    icon: ClipboardEdit,
    roles: ['admin_isbn', 'admin_operasional', 'manajemen'],
  },
]

const visibleNavItems = computed(() =>
  allNavItems.filter((item) => authStore.hasRole(item.roles))
)

const pageTitle = computed(() => route.meta.title || 'Dashboard')

const roleBadgeClass = computed(() => {
  const styles = {
    admin_isbn: 'bg-sky-50 text-sky-700 ring-sky-200',
    admin_operasional: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
    staf_gudang: 'bg-amber-50 text-amber-700 ring-amber-200',
    manajemen: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  }
  return styles[authStore.userRole] || 'bg-slate-100 text-slate-700 ring-slate-200'
})

function isActiveRoute(path) {
  if (path === '/') {
    return route.path === '/'
  }
  return route.path === path || route.path.startsWith(`${path}/`)
}

async function handleLogout() {
  await authStore.logout()
  await router.push({ name: 'login' })
}

watch(
  () => route.fullPath,
  () => {
    sidebarOpen.value = false
  }
)
</script>

<template>
  <div class="min-h-screen bg-slate-50 flex">
    <!-- Mobile backdrop -->
    <Transition
      enter-active-class="transition-opacity duration-200 ease-out"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition-opacity duration-150 ease-in"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="sidebarOpen"
        class="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden"
        @click="sidebarOpen = false"
      />
    </Transition>

    <!-- Sidebar -->
    <aside
      :class="[
        'fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 ease-in-out lg:static lg:translate-x-0',
        sidebarOpen ? 'translate-x-0' : '-translate-x-full',
      ]"
    >
      <!-- Brand Header -->
      <div class="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <router-link to="/" class="flex items-center gap-3 min-w-0">
          <div class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
            <BookOpen class="h-5 w-5" />
          </div>
          <div class="min-w-0">
            <p class="text-sm font-bold text-slate-900 truncate">BukuKu Inventory</p>
            <p class="text-[11px] font-medium text-slate-500 truncate">CV KMO Indonesia</p>
          </div>
        </router-link>

        <button
          type="button"
          class="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Tutup menu"
          @click="sidebarOpen = false"
        >
          <X class="h-5 w-5" />
        </button>
      </div>

      <!-- Navigation -->
      <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Menu Utama">
        <p class="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Navigasi
        </p>

        <router-link
          v-for="item in visibleNavItems"
          :key="item.to"
          :to="item.to"
          :class="[
            'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
            isActiveRoute(item.to)
              ? 'bg-indigo-50 text-indigo-700 font-semibold shadow-2xs ring-1 ring-indigo-100'
              : 'text-slate-600 font-medium hover:bg-slate-100 hover:text-slate-900',
          ]"
        >
          <component
            :is="item.icon"
            :class="[
              'h-4 w-4 shrink-0 transition-colors',
              isActiveRoute(item.to)
                ? 'text-indigo-600'
                : 'text-slate-400 group-hover:text-slate-600',
            ]"
          />
          <span class="truncate">{{ item.label }}</span>
        </router-link>
      </nav>

      <!-- Sidebar Footer -->
      <div class="p-4 border-t border-slate-200 bg-slate-50/70">
        <div class="flex items-center gap-2.5">
          <div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold uppercase">
            {{ (authStore.user?.name || 'U').charAt(0) }}
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-xs font-semibold text-slate-900 truncate">
              {{ authStore.user?.name || 'Pengguna' }}
            </p>
            <p class="text-[11px] text-slate-500 truncate">
              {{ authStore.roleLabel }}
            </p>
          </div>
        </div>
      </div>
    </aside>

    <!-- Main Content Area -->
    <div class="flex-1 flex flex-col min-w-0">
      <!-- Top Header Bar -->
      <header class="sticky top-0 z-30 h-16 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <div class="flex items-center gap-3 min-w-0">
          <button
            type="button"
            class="lg:hidden inline-flex items-center justify-center rounded-xl p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            aria-label="Buka menu navigasi"
            @click="sidebarOpen = true"
          >
            <Menu class="h-5 w-5" />
          </button>

          <h1 class="text-lg sm:text-xl font-bold text-slate-900 truncate">
            {{ pageTitle }}
          </h1>
        </div>

        <div class="flex items-center gap-3 sm:gap-4 shrink-0">
          <div class="hidden md:block text-right">
            <p class="text-sm font-semibold text-slate-900 leading-tight">
              {{ authStore.user?.name || 'Pengguna' }}
            </p>
            <p class="text-xs text-slate-500">
              @{{ authStore.user?.username || '-' }}
            </p>
          </div>

          <span
            class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1"
            :class="roleBadgeClass"
          >
            <ShieldCheck class="h-3.5 w-3.5 shrink-0" />
            <span class="hidden sm:inline">{{ authStore.roleLabel }}</span>
          </span>

          <button
            type="button"
            :disabled="authStore.loading"
            @click="handleLogout"
            class="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors cursor-pointer disabled:opacity-50"
          >
            <LogOut class="h-4 w-4" />
            <span class="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </header>

      <!-- Page Content -->
      <main class="flex-1 p-4 sm:p-6 lg:p-8">
        <div class="mx-auto max-w-7xl">
          <router-view />
        </div>
      </main>
    </div>

    <ToastNotification />
  </div>
</template>
