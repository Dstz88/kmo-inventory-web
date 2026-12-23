<script setup>
import { computed, onMounted, ref } from 'vue'
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  BookOpen,
  ClipboardEdit,
  Clock,
  Package,
  RefreshCw,
  RotateCcw,
  Truck,
} from 'lucide-vue-next'
import api from '../services/api'
import { ROLE_LABELS, useAuthStore } from '../stores/auth'

const authStore = useAuthStore()

const dashboard = ref(null)
const loading = ref(true)
const error = ref(null)

const books = computed(() => dashboard.value?.books || {
  total_titles: 0,
  total_stock: 0,
  reguler_count: 0,
  pod_count: 0,
  low_stock_count: 0,
})

const shipments = computed(() => dashboard.value?.shipments || {
  hold_count: 0,
  ready_count: 0,
  shipped_count: 0,
})

const returnsData = computed(() => dashboard.value?.returns || {
  open_count: 0,
  in_process_count: 0,
  replaced_count: 0,
})

const quotaRevisions = computed(() => dashboard.value?.print_quota_revisions || {
  pending_count: 0,
})

const archives = computed(() => dashboard.value?.archives || {
  allocated_count: 0,
  handed_over_count: 0,
})

const lowStockBooks = computed(() => dashboard.value?.low_stock_books || [])
const recentMovements = computed(() => dashboard.value?.recent_movements || [])

const movementMeta = {
  in: { label: 'Masuk', badge: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  out: { label: 'Keluar', badge: 'bg-amber-50 text-amber-700 ring-amber-200' },
  archive: { label: 'Arsip', badge: 'bg-sky-50 text-sky-700 ring-sky-200' },
  return: { label: 'Retur', badge: 'bg-rose-50 text-rose-700 ring-rose-200' },
}

function getMovementMeta(type) {
  return movementMeta[type] || {
    label: type || '-',
    badge: 'bg-slate-100 text-slate-700 ring-slate-200',
  }
}

function formatQty(qty) {
  const num = Number(qty) || 0
  return num > 0 ? `+${num}` : `${num}`
}

function formatDateTime(isoString) {
  if (!isoString) return '-'
  const date = new Date(isoString)
  if (Number.isNaN(date.getTime())) return isoString
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function stockPercent(stock, minStock) {
  if (!minStock || minStock <= 0) return 100
  return Math.min(100, Math.max(8, Math.round((stock / minStock) * 100)))
}

async function fetchDashboard() {
  loading.value = true
  error.value = null
  try {
    const { data } = await api.get('/dashboard')
    dashboard.value = data?.data || null
  } catch (err) {
    error.value =
      err.response?.data?.message ||
      (err.code === 'ERR_NETWORK'
        ? 'Tidak dapat terhubung ke server API. Pastikan backend berjalan.'
        : 'Gagal memuat data dashboard.')
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  fetchDashboard()
})
</script>

<template>
  <div class="space-y-6">
    <!-- Welcome & Refresh Bar -->
    <div class="rounded-2xl bg-white p-5 sm:p-6 shadow-xs ring-1 ring-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <h2 class="text-lg sm:text-xl font-bold text-slate-900">
          Selamat datang, {{ authStore.user?.name || 'Pengguna' }}
        </h2>
        <p class="mt-1 text-sm text-slate-500">
          Ringkasan inventaris penerbitan CV KMO Indonesia secara real-time ({{ authStore.roleLabel }}).
        </p>
      </div>

      <button
        type="button"
        :disabled="loading"
        @click="fetchDashboard"
        class="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50 self-start sm:self-auto"
      >
        <RefreshCw :class="['h-4 w-4 text-slate-500', loading ? 'animate-spin' : '']" />
        <span>{{ loading ? 'Memuat...' : 'Muat Ulang' }}</span>
      </button>
    </div>

    <!-- Error Alert -->
    <div
      v-if="error"
      role="alert"
      class="flex items-start justify-between gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-red-200"
    >
      <div class="flex items-start gap-3">
        <AlertCircle class="h-5 w-5 shrink-0 text-red-500 mt-0.5" />
        <span>{{ error }}</span>
      </div>
      <button
        type="button"
        @click="fetchDashboard"
        class="shrink-0 font-semibold underline hover:text-red-800 cursor-pointer"
      >
        Coba lagi
      </button>
    </div>

    <!-- Loading Skeleton -->
    <template v-if="loading && !dashboard">
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div
          v-for="n in 4"
          :key="n"
          class="h-32 rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200 animate-pulse"
        />
      </div>
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div class="h-72 rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200 animate-pulse" />
        <div class="h-72 rounded-2xl bg-white p-6 shadow-xs ring-1 ring-slate-200 animate-pulse" />
      </div>
    </template>

    <template v-else-if="dashboard">
      <!-- Primary KPI Cards -->
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <!-- Books Titles -->
        <div class="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-slate-500">Total Judul Buku</span>
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <BookOpen class="h-4 w-4" />
            </div>
          </div>
          <p class="mt-3 text-2xl font-bold text-slate-900">
            {{ books.total_titles.toLocaleString('id-ID') }}
          </p>
          <p class="mt-1.5 text-xs text-slate-500">
            Reguler: <span class="font-semibold text-slate-700">{{ books.reguler_count }}</span>
            <span class="mx-1.5 text-slate-300">•</span>
            POD: <span class="font-semibold text-slate-700">{{ books.pod_count }}</span>
          </p>
        </div>

        <!-- Total Stock -->
        <div class="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-slate-500">Total Stok Eksemplar</span>
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
              <Package class="h-4 w-4" />
            </div>
          </div>
          <p class="mt-3 text-2xl font-bold text-slate-900">
            {{ books.total_stock.toLocaleString('id-ID') }}
          </p>
          <p
            class="mt-1.5 text-xs font-medium"
            :class="books.low_stock_count > 0 ? 'text-amber-600' : 'text-emerald-600'"
          >
            {{
              books.low_stock_count > 0
                ? `${books.low_stock_count} judul stok menipis`
                : 'Semua stok dalam batas aman'
            }}
          </p>
        </div>

        <!-- Shipments -->
        <div class="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-slate-500">Pengiriman Siap Kirim</span>
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Truck class="h-4 w-4" />
            </div>
          </div>
          <p class="mt-3 text-2xl font-bold text-slate-900">
            {{ shipments.ready_count.toLocaleString('id-ID') }}
          </p>
          <p class="mt-1.5 text-xs text-slate-500">
            Hold: <span class="font-semibold text-amber-600">{{ shipments.hold_count }}</span>
            <span class="mx-1.5 text-slate-300">•</span>
            Dikirim: <span class="font-semibold text-slate-700">{{ shipments.shipped_count }}</span>
          </p>
        </div>

        <!-- Returns & Quota -->
        <div class="rounded-2xl bg-white p-5 shadow-xs ring-1 ring-slate-200">
          <div class="flex items-center justify-between">
            <span class="text-sm font-medium text-slate-500">Retur Aktif</span>
            <div class="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <RotateCcw class="h-4 w-4" />
            </div>
          </div>
          <p class="mt-3 text-2xl font-bold text-slate-900">
            {{ (returnsData.open_count + returnsData.in_process_count).toLocaleString('id-ID') }}
          </p>
          <p class="mt-1.5 text-xs text-slate-500">
            Open: <span class="font-semibold text-rose-600">{{ returnsData.open_count }}</span>
            <span class="mx-1.5 text-slate-300">•</span>
            Proses: <span class="font-semibold text-slate-700">{{ returnsData.in_process_count }}</span>
            <span class="mx-1.5 text-slate-300">•</span>
            Selesai: <span class="font-semibold text-emerald-600">{{ returnsData.replaced_count }}</span>
          </p>
        </div>
      </div>

      <!-- Secondary Operational Strip -->
      <div class="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div class="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200 flex items-center gap-4">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
            <Clock class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-medium text-slate-500">Pengiriman Menunggu Izin (Hold)</p>
            <p class="text-lg font-bold text-slate-900">{{ shipments.hold_count }}</p>
          </div>
        </div>

        <div class="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200 flex items-center gap-4">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
            <ClipboardEdit class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-medium text-slate-500">Revisi Kuota Cetak Pending</p>
            <p class="text-lg font-bold text-slate-900">{{ quotaRevisions.pending_count }}</p>
          </div>
        </div>

        <div class="rounded-2xl bg-white p-4 shadow-xs ring-1 ring-slate-200 flex items-center gap-4">
          <div class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
            <Archive class="h-5 w-5" />
          </div>
          <div>
            <p class="text-xs font-medium text-slate-500">Alokasi Arsip Wajib</p>
            <p class="text-sm font-semibold text-slate-900 mt-0.5">
              {{ archives.allocated_count }} Dialokasikan
              <span class="mx-1 text-slate-300">•</span>
              <span class="text-emerald-600">{{ archives.handed_over_count }} Diserahkan</span>
            </p>
          </div>
        </div>
      </div>

      <!-- Two-Column Detail Panels -->
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <!-- Low Stock Alert Panel -->
        <section class="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 flex flex-col">
          <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div class="flex items-center gap-2">
              <AlertTriangle class="h-4 w-4 text-amber-500" />
              <h3 class="text-sm font-bold text-slate-900">Peringatan Stok Menipis</h3>
            </div>
            <span class="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200">
              {{ lowStockBooks.length }} buku
            </span>
          </div>

          <div v-if="lowStockBooks.length === 0" class="p-8 text-center text-sm text-slate-500">
            Tidak ada buku dengan stok di bawah batas minimum.
          </div>

          <ul v-else class="divide-y divide-slate-100">
            <li
              v-for="book in lowStockBooks"
              :key="book.id"
              class="px-5 py-3.5 hover:bg-slate-50/70 transition-colors"
            >
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <div class="flex items-center gap-2">
                    <span class="text-xs font-mono font-semibold text-indigo-600">
                      {{ book.code }}
                    </span>
                    <span
                      class="rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase"
                      :class="book.print_type === 'pod' ? 'bg-purple-50 text-purple-700' : 'bg-slate-100 text-slate-600'"
                    >
                      {{ book.print_type }}
                    </span>
                  </div>
                  <p class="mt-0.5 text-sm font-medium text-slate-900 truncate">
                    {{ book.title }}
                  </p>
                </div>

                <div class="text-right shrink-0">
                  <p class="text-sm font-bold text-rose-600">
                    {{ book.stock }}
                    <span class="text-xs font-normal text-slate-400">/ min {{ book.min_stock }}</span>
                  </p>
                </div>
              </div>

              <div class="mt-2 h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
                <div
                  class="h-full rounded-full bg-amber-500 transition-all"
                  :style="{ width: `${stockPercent(book.stock, book.min_stock)}%` }"
                />
              </div>
            </li>
          </ul>
        </section>

        <!-- Recent Stock Movements Panel -->
        <section class="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 flex flex-col">
          <div class="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <h3 class="text-sm font-bold text-slate-900">Aktivitas Pergerakan Stok Terbaru</h3>
            <span class="text-xs text-slate-400">
              {{ recentMovements.length }} terbaru
            </span>
          </div>

          <div v-if="recentMovements.length === 0" class="p-8 text-center text-sm text-slate-500">
            Belum ada riwayat pergerakan stok.
          </div>

          <ul v-else class="divide-y divide-slate-100">
            <li
              v-for="item in recentMovements"
              :key="item.id"
              class="px-5 py-3.5 hover:bg-slate-50/70 transition-colors flex items-start justify-between gap-3"
            >
              <div class="min-w-0 space-y-1">
                <div class="flex items-center gap-2 flex-wrap">
                  <span
                    class="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1"
                    :class="getMovementMeta(item.type).badge"
                  >
                    {{ getMovementMeta(item.type).label }}
                  </span>
                  <span class="text-xs font-mono text-slate-500">
                    {{ item.book?.code || '-' }}
                  </span>
                </div>
                <p class="text-sm font-medium text-slate-900 truncate">
                  {{ item.book?.title || 'Buku tidak diketahui' }}
                </p>
                <p class="text-xs text-slate-500">
                  {{ item.user?.name || '-' }}
                  <span v-if="item.user?.role" class="text-slate-400">
                    ({{ ROLE_LABELS[item.user.role] || item.user.role }})
                  </span>
                  <span class="mx-1 text-slate-300">•</span>
                  {{ formatDateTime(item.created_at) }}
                </p>
              </div>

              <span
                class="shrink-0 text-sm font-bold tabular-nums"
                :class="item.qty_change >= 0 ? 'text-emerald-600' : 'text-rose-600'"
              >
                {{ formatQty(item.qty_change) }}
              </span>
            </li>
          </ul>
        </section>
      </div>
    </template>
  </div>
</template>
