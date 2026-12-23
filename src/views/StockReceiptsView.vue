<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  AlertCircle,
  AlertTriangle,
  Archive,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  PackagePlus,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-vue-next'
import BaseModal from '../components/BaseModal.vue'
import { useToast } from '../composables/useToast'
import { bookService } from '../services/bookService'
import { stockReceiptService } from '../services/stockReceiptService'
import { useAuthStore } from '../stores/auth'

const authStore = useAuthStore()
const toast = useToast()

const canCreate = computed(() => authStore.hasRole('staf_gudang'))

// Data & Filters
const receipts = ref([])
const books = ref([])
const loading = ref(true)
const booksLoading = ref(false)
const fetchError = ref('')

const filters = reactive({
  search: '',
  status: '',
})

const pagination = reactive({
  current_page: 1,
  last_page: 1,
  total: 0,
})

// Create Modal State
const createModalOpen = ref(false)
const submitting = ref(false)
const formError = ref('')
const fieldErrors = ref({})

function todayDateString() {
  return new Date().toISOString().slice(0, 10)
}

const form = reactive({
  delivery_note_number: '',
  book_id: '',
  source: '',
  received_date: todayDateString(),
  expected_qty: 1,
  physical_qty: 1,
  promo_bonus_qty: 0,
  notes: '',
})

// Detail Modal State
const detailModalOpen = ref(false)
const selectedReceipt = ref(null)

let searchTimer = null

const hasActiveFilters = computed(() =>
  Boolean(filters.search.trim() || filters.status)
)

// Live Calculator Computed Properties
const calcDiscrepancy = computed(() => {
  const expected = Number(form.expected_qty) || 0
  const physical = Number(form.physical_qty) || 0
  return physical - expected
})

const calcNetStock = computed(() => {
  const physical = Number(form.physical_qty) || 0
  if (calcDiscrepancy.value !== 0) return 0
  return Math.max(0, physical - 4)
})

function formatDate(dateStr) {
  if (!dateStr) return '-'
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return dateStr
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

function getStatusBadge(status) {
  if (status === 'received') {
    return {
      label: 'Sesuai',
      class: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    }
  }
  return {
    label: 'Selisih',
    class: 'bg-rose-50 text-rose-700 ring-rose-200',
  }
}

function getArchiveStatusBadge(status) {
  if (status === 'handed_over') {
    return {
      label: 'Diserahkan',
      class: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    }
  }
  return {
    label: 'Dialokasikan',
    class: 'bg-sky-50 text-sky-700 ring-sky-200',
  }
}

function parsePaginatedResponse(res) {
  const payload = res?.data
  if (Array.isArray(payload)) {
    return {
      items: payload,
      meta: {
        current_page: res?.meta?.current_page ?? 1,
        last_page: res?.meta?.last_page ?? 1,
        total: res?.meta?.total ?? payload.length,
      },
    }
  }
  if (payload && Array.isArray(payload.data)) {
    return {
      items: payload.data,
      meta: {
        current_page: payload.current_page ?? res?.meta?.current_page ?? 1,
        last_page: payload.last_page ?? res?.meta?.last_page ?? 1,
        total: payload.total ?? res?.meta?.total ?? payload.data.length,
      },
    }
  }
  return {
    items: [],
    meta: { current_page: 1, last_page: 1, total: 0 },
  }
}

async function fetchBooksList() {
  booksLoading.value = true
  try {
    const res = await bookService.getBooks({ per_page: 100 })
    const parsed = parsePaginatedResponse(res)
    books.value = parsed.items
  } catch {
    books.value = []
  } finally {
    booksLoading.value = false
  }
}

async function fetchReceipts(page = pagination.current_page) {
  loading.value = true
  fetchError.value = ''
  try {
    const params = { page }
    if (filters.search.trim()) params.search = filters.search.trim()
    if (filters.status) params.status = filters.status

    const res = await stockReceiptService.getStockReceipts(params)
    const parsed = parsePaginatedResponse(res)
    receipts.value = parsed.items
    pagination.current_page = parsed.meta.current_page
    pagination.last_page = parsed.meta.last_page
    pagination.total = parsed.meta.total
  } catch (err) {
    fetchError.value =
      err.response?.data?.message || 'Gagal memuat daftar barang masuk.'
  } finally {
    loading.value = false
  }
}

watch(
  () => filters.search,
  () => {
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
      fetchReceipts(1)
    }, 350)
  }
)

watch(
  () => filters.status,
  () => {
    fetchReceipts(1)
  }
)

function resetFilters() {
  filters.search = ''
  filters.status = ''
  fetchReceipts(1)
}

function goToPage(page) {
  if (page < 1 || page > pagination.last_page || page === pagination.current_page) {
    return
  }
  fetchReceipts(page)
}

function resetForm() {
  form.delivery_note_number = ''
  form.book_id = books.value[0]?.id ?? ''
  form.source = ''
  form.received_date = todayDateString()
  form.expected_qty = 1
  form.physical_qty = 1
  form.promo_bonus_qty = 0
  form.notes = ''
  formError.value = ''
  fieldErrors.value = {}
}

function openCreateModal() {
  resetForm()
  if (books.value.length === 0) {
    fetchBooksList()
  }
  createModalOpen.value = true
}

function openDetailModal(receipt) {
  selectedReceipt.value = receipt
  detailModalOpen.value = true
}

async function handleSubmit() {
  submitting.value = true
  formError.value = ''
  fieldErrors.value = {}

  const payload = {
    delivery_note_number: form.delivery_note_number.trim(),
    book_id: form.book_id ? Number(form.book_id) : null,
    source: form.source.trim(),
    received_date: form.received_date,
    expected_qty: Number(form.expected_qty),
    physical_qty: Number(form.physical_qty),
    promo_bonus_qty: Number(form.promo_bonus_qty || 0),
    notes: form.notes.trim() || null,
  }

  try {
    await stockReceiptService.createStockReceipt(payload)
    createModalOpen.value = false
    toast.success('Surat terima barang masuk berhasil dicatat.')
    await Promise.all([fetchReceipts(1), fetchBooksList()])
  } catch (err) {
    const resData = err.response?.data
    if (err.response?.status === 422 && resData?.errors) {
      fieldErrors.value = resData.errors
      formError.value = resData.message || 'Periksa kembali data yang dimasukkan.'
    } else {
      formError.value = resData?.message || 'Gagal mencatat barang masuk.'
    }
  } finally {
    submitting.value = false
  }
}

onMounted(() => {
  fetchReceipts(1)
  if (canCreate.value) {
    fetchBooksList()
  }
})

onBeforeUnmount(() => {
  clearTimeout(searchTimer)
})
</script>

<template>
  <div class="space-y-5">
    <!-- Filter & Action Toolbar -->
    <div class="rounded-2xl bg-white p-4 sm:p-5 shadow-xs ring-1 ring-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-1 lg:items-center gap-3">
        <!-- Search -->
        <div class="relative lg:flex-1 lg:max-w-sm">
          <Search class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            v-model="filters.search"
            type="text"
            placeholder="Cari kode TM, no. surat jalan, judul buku..."
            class="block w-full rounded-xl border border-slate-300 bg-white pl-10 pr-8 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          <button
            v-if="filters.search"
            type="button"
            class="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
            aria-label="Hapus pencarian"
            @click="filters.search = ''"
          >
            <X class="h-4 w-4" />
          </button>
        </div>

        <!-- Status Filter -->
        <select
          v-model="filters.status"
          aria-label="Filter status penerimaan"
          class="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">Semua Status</option>
          <option value="received">Sesuai (Received)</option>
          <option value="mismatch">Selisih (Mismatch)</option>
        </select>

        <!-- Reset Filter -->
        <button
          v-if="hasActiveFilters"
          type="button"
          @click="resetFilters"
          class="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          <RotateCcw class="h-3.5 w-3.5" />
          <span>Reset Filter</span>
        </button>
      </div>

      <button
        v-if="canCreate"
        type="button"
        @click="openCreateModal"
        class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors cursor-pointer shrink-0"
      >
        <Plus class="h-4 w-4" />
        <span>Catat Barang Masuk</span>
      </button>
    </div>

    <!-- Error Banner -->
    <div
      v-if="fetchError"
      role="alert"
      class="flex items-center justify-between gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-700 ring-1 ring-red-200"
    >
      <div class="flex items-center gap-2.5">
        <AlertCircle class="h-5 w-5 shrink-0 text-red-500" />
        <span>{{ fetchError }}</span>
      </div>
      <button
        type="button"
        @click="fetchReceipts(pagination.current_page)"
        class="font-semibold underline hover:text-red-800 cursor-pointer"
      >
        Coba lagi
      </button>
    </div>

    <!-- Table Card -->
    <div class="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" class="px-5 py-3.5">Kode & Surat Jalan</th>
              <th scope="col" class="px-5 py-3.5">Buku</th>
              <th scope="col" class="px-5 py-3.5">Sumber & Tanggal</th>
              <th scope="col" class="px-5 py-3.5">Qty (Exp / Fisik)</th>
              <th scope="col" class="px-5 py-3.5">Alokasi Arsip</th>
              <th scope="col" class="px-5 py-3.5">Status</th>
              <th scope="col" class="px-5 py-3.5 text-right">Aksi</th>
            </tr>
          </thead>

          <tbody v-if="loading" class="divide-y divide-slate-100">
            <tr v-for="n in 6" :key="n" class="animate-pulse">
              <td class="px-5 py-4">
                <div class="h-4 w-28 rounded bg-slate-200" />
                <div class="mt-1.5 h-3 w-24 rounded bg-slate-100" />
              </td>
              <td class="px-5 py-4">
                <div class="h-4 w-44 rounded bg-slate-200" />
                <div class="mt-1.5 h-3 w-20 rounded bg-slate-100" />
              </td>
              <td class="px-5 py-4">
                <div class="h-4 w-32 rounded bg-slate-100" />
                <div class="mt-1.5 h-3 w-20 rounded bg-slate-100" />
              </td>
              <td class="px-5 py-4"><div class="h-5 w-24 rounded bg-slate-100" /></td>
              <td class="px-5 py-4"><div class="h-5 w-28 rounded-full bg-slate-100" /></td>
              <td class="px-5 py-4"><div class="h-5 w-16 rounded-full bg-slate-100" /></td>
              <td class="px-5 py-4 text-right"><div class="ml-auto h-7 w-16 rounded bg-slate-100" /></td>
            </tr>
          </tbody>

          <tbody v-else-if="receipts.length === 0">
            <tr>
              <td colspan="7" class="px-6 py-12 text-center">
                <div class="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <PackagePlus class="h-6 w-6" />
                </div>
                <p class="mt-3 text-sm font-semibold text-slate-900">
                  {{ hasActiveFilters ? 'Surat terima tidak ditemukan' : 'Belum ada riwayat barang masuk' }}
                </p>
                <p class="mt-1 text-xs text-slate-500">
                  {{
                    hasActiveFilters
                      ? 'Coba sesuaikan filter atau kata kunci pencarian.'
                      : 'Catat surat jalan masuk dari percetakan untuk memperbarui stok.'
                  }}
                </p>
              </td>
            </tr>
          </tbody>

          <tbody v-else class="divide-y divide-slate-100">
            <tr
              v-for="item in receipts"
              :key="item.id"
              class="hover:bg-slate-50/70 transition-colors"
            >
              <td class="px-5 py-4 whitespace-nowrap">
                <p class="font-mono text-xs font-bold text-indigo-600">
                  {{ item.receipt_code }}
                </p>
                <p class="text-xs text-slate-500 mt-0.5">
                  SJ: {{ item.delivery_note_number }}
                </p>
              </td>

              <td class="px-5 py-4 max-w-xs">
                <p class="font-mono text-[11px] font-semibold text-slate-500">
                  {{ item.book?.code || '-' }}
                </p>
                <p class="font-semibold text-slate-900 truncate">
                  {{ item.book?.title || '-' }}
                </p>
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <p class="text-sm font-medium text-slate-800">{{ item.source }}</p>
                <p class="text-xs text-slate-500">{{ formatDate(item.received_date) }}</p>
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <div class="flex items-center gap-2">
                  <span class="font-semibold text-slate-900 tabular-nums">
                    {{ item.expected_qty }} / {{ item.physical_qty }}
                  </span>
                  <span
                    class="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1"
                    :class="
                      Number(item.discrepancy) === 0
                        ? 'bg-emerald-50 text-emerald-700 ring-emerald-200'
                        : 'bg-rose-50 text-rose-700 ring-rose-200'
                    "
                  >
                    {{ Number(item.discrepancy) === 0 ? 'Selisih: 0' : `Selisih: ${item.discrepancy > 0 ? '+' : ''}${item.discrepancy}` }}
                  </span>
                </div>
                <p v-if="Number(item.promo_bonus_qty) > 0" class="mt-1 text-[11px] font-medium text-indigo-600">
                  +{{ item.promo_bonus_qty }} eks bonus promo
                </p>
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <div v-if="item.archive_allocation" class="space-y-1">
                  <span
                    class="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1"
                    :class="getArchiveStatusBadge(item.archive_allocation.status).class"
                  >
                    <Archive class="h-3 w-3" />
                    4 eks (1+3) • {{ getArchiveStatusBadge(item.archive_allocation.status).label }}
                  </span>
                </div>
                <span v-else class="text-xs text-slate-400">-</span>
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <span
                  class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1"
                  :class="getStatusBadge(item.status).class"
                >
                  {{ getStatusBadge(item.status).label }}
                </span>
              </td>

              <td class="px-5 py-4 text-right whitespace-nowrap">
                <button
                  type="button"
                  @click="openDetailModal(item)"
                  class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-600 transition-colors cursor-pointer"
                >
                  <Eye class="h-3.5 w-3.5" />
                  <span>Detail</span>
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Pagination Footer -->
      <div
        v-if="!loading && pagination.total > 0"
        class="border-t border-slate-200 bg-slate-50/70 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-600"
      >
        <p>
          Halaman <span class="font-semibold text-slate-900">{{ pagination.current_page }}</span>
          dari <span class="font-semibold text-slate-900">{{ pagination.last_page }}</span>
          <span class="mx-1.5 text-slate-300">•</span>
          Total <span class="font-semibold text-slate-900">{{ pagination.total }}</span> surat terima
        </p>

        <div class="inline-flex items-center gap-2 self-end sm:self-auto">
          <button
            type="button"
            :disabled="pagination.current_page <= 1"
            @click="goToPage(pagination.current_page - 1)"
            class="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft class="h-3.5 w-3.5" />
            <span>Prev</span>
          </button>
          <button
            type="button"
            :disabled="pagination.current_page >= pagination.last_page"
            @click="goToPage(pagination.current_page + 1)"
            class="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <span>Next</span>
            <ChevronRight class="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>

    <!-- Modal Form Catat Barang Masuk -->
    <BaseModal
      v-model="createModalOpen"
      title="Catat Barang Masuk (Surat Jalan)"
      :close-on-backdrop="!submitting"
      max-width="max-w-2xl"
    >
      <form id="stock-receipt-form" class="space-y-4" @submit.prevent="handleSubmit">
        <div
          v-if="formError"
          role="alert"
          class="flex items-start gap-2.5 rounded-xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200"
        >
          <AlertCircle class="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
          <span>{{ formError }}</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <!-- No Surat Jalan -->
          <div>
            <label for="sr-delivery-note" class="block text-sm font-medium text-slate-700 mb-1">
              Nomor Surat Jalan <span class="text-red-500">*</span>
            </label>
            <input
              id="sr-delivery-note"
              v-model="form.delivery_note_number"
              type="text"
              required
              placeholder="Contoh: SJ-2026-002"
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.delivery_note_number" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.delivery_note_number[0] }}
            </p>
          </div>

          <!-- Tanggal Terima -->
          <div>
            <label for="sr-received-date" class="block text-sm font-medium text-slate-700 mb-1">
              Tanggal Terima <span class="text-red-500">*</span>
            </label>
            <input
              id="sr-received-date"
              v-model="form.received_date"
              type="date"
              required
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.received_date" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.received_date[0] }}
            </p>
          </div>

          <!-- Buku -->
          <div class="sm:col-span-2">
            <label for="sr-book" class="block text-sm font-medium text-slate-700 mb-1">
              Pilih Buku <span class="text-red-500">*</span>
            </label>
            <select
              id="sr-book"
              v-model="form.book_id"
              required
              :disabled="submitting || booksLoading"
              class="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            >
              <option value="" disabled>
                {{ booksLoading ? 'Memuat daftar buku...' : 'Pilih judul buku' }}
              </option>
              <option v-for="b in books" :key="b.id" :value="b.id">
                {{ b.code }} - {{ b.title }} (Stok: {{ b.stock ?? b.current_stock ?? 0 }})
              </option>
            </select>
            <p v-if="fieldErrors.book_id" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.book_id[0] }}
            </p>
          </div>

          <!-- Sumber / Percetakan -->
          <div class="sm:col-span-2">
            <label for="sr-source" class="block text-sm font-medium text-slate-700 mb-1">
              Sumber / Percetakan <span class="text-red-500">*</span>
            </label>
            <input
              id="sr-source"
              v-model="form.source"
              type="text"
              required
              placeholder="Contoh: Percetakan Mitra Grafika"
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.source" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.source[0] }}
            </p>
          </div>

          <!-- Expected Qty -->
          <div>
            <label for="sr-expected-qty" class="block text-sm font-medium text-slate-700 mb-1">
              Qty Sesuai Surat Jalan <span class="text-red-500">*</span>
            </label>
            <input
              id="sr-expected-qty"
              v-model.number="form.expected_qty"
              type="number"
              min="1"
              required
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.expected_qty" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.expected_qty[0] }}
            </p>
          </div>

          <!-- Physical Qty -->
          <div>
            <label for="sr-physical-qty" class="block text-sm font-medium text-slate-700 mb-1">
              Qty Fisik Diterima <span class="text-red-500">*</span>
            </label>
            <input
              id="sr-physical-qty"
              v-model.number="form.physical_qty"
              type="number"
              min="0"
              required
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.physical_qty" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.physical_qty[0] }}
            </p>
          </div>

          <!-- Promo Bonus Qty -->
          <div class="sm:col-span-2">
            <label for="sr-promo-bonus" class="block text-sm font-medium text-slate-700 mb-1">
              Bonus Promo (Eksemplar)
            </label>
            <input
              id="sr-promo-bonus"
              v-model.number="form.promo_bonus_qty"
              type="number"
              min="0"
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.promo_bonus_qty" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.promo_bonus_qty[0] }}
            </p>
          </div>

          <!-- Live Kalkulator Preview -->
          <div class="sm:col-span-2 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200 space-y-2.5">
            <p class="text-xs font-bold uppercase tracking-wider text-slate-500">
              Pratinjau Kalkulasi Otomatis
            </p>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
              <div class="rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
                <p class="text-[11px] text-slate-500">Selisih Fisik</p>
                <p
                  class="mt-0.5 font-bold flex items-center gap-1.5"
                  :class="calcDiscrepancy === 0 ? 'text-emerald-600' : 'text-rose-600'"
                >
                  <CheckCircle2 v-if="calcDiscrepancy === 0" class="h-4 w-4 shrink-0" />
                  <AlertTriangle v-else class="h-4 w-4 shrink-0" />
                  <span>
                    {{ calcDiscrepancy === 0 ? '0 (Sesuai)' : `${calcDiscrepancy > 0 ? '+' : ''}${calcDiscrepancy} eks` }}
                  </span>
                </p>
              </div>

              <div class="rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
                <p class="text-[11px] text-slate-500">Alokasi Arsip Wajib</p>
                <p class="mt-0.5 font-bold text-sky-700">
                  4 eks <span class="text-xs font-normal text-slate-500">(1 Internal + 3 Perpusnas)</span>
                </p>
              </div>

              <div class="rounded-xl bg-white p-3 ring-1 ring-slate-200/70">
                <p class="text-[11px] text-slate-500">Estimasi Stok Masuk Bersih</p>
                <p class="mt-0.5 font-bold text-indigo-700">
                  {{ calcNetStock }} eks
                </p>
              </div>
            </div>

            <p v-if="Number(form.physical_qty) < 4" class="text-xs text-amber-700 flex items-center gap-1.5">
              <AlertTriangle class="h-3.5 w-3.5 shrink-0" />
              <span>Jumlah fisik kurang dari 4 eksemplar; pemotongan arsip wajib membutuhkan minimal 4 eks.</span>
            </p>
            <p v-else-if="calcDiscrepancy !== 0" class="text-xs text-rose-700 flex items-center gap-1.5">
              <AlertTriangle class="h-3.5 w-3.5 shrink-0" />
              <span>Karena terdapat selisih fisik, status menjadi Selisih (Mismatch) dan stok gudang ditahan sementara.</span>
            </p>
          </div>

          <!-- Catatan -->
          <div class="sm:col-span-2">
            <label for="sr-notes" class="block text-sm font-medium text-slate-700 mb-1">
              Catatan Pemeriksaan
            </label>
            <textarea
              id="sr-notes"
              v-model="form.notes"
              rows="2"
              placeholder="Catatan kondisi fisik atau keterangan tambahan (opsional)"
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.notes" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.notes[0] }}
            </p>
          </div>
        </div>
      </form>

      <template #footer>
        <button
          type="button"
          :disabled="submitting"
          @click="createModalOpen = false"
          class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
        >
          Batal
        </button>
        <button
          type="submit"
          form="stock-receipt-form"
          :disabled="submitting"
          class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
        >
          <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
          <span>{{ submitting ? 'Menyimpan...' : 'Simpan Surat Terima' }}</span>
        </button>
      </template>
    </BaseModal>

    <!-- Modal Detail Surat Terima & Arsip -->
    <BaseModal
      v-model="detailModalOpen"
      title="Detail Surat Terima & Alokasi Arsip"
      max-width="max-w-2xl"
    >
      <div v-if="selectedReceipt" class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p class="font-mono text-sm font-bold text-indigo-600">
              {{ selectedReceipt.receipt_code }}
            </p>
            <p class="text-xs text-slate-500">
              No. Surat Jalan: <span class="font-medium text-slate-700">{{ selectedReceipt.delivery_note_number }}</span>
            </p>
          </div>

          <span
            class="inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ring-1"
            :class="getStatusBadge(selectedReceipt.status).class"
          >
            {{ getStatusBadge(selectedReceipt.status).label }}
          </span>
        </div>

        <!-- Book & Receipt Info -->
        <div class="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/70 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div class="sm:col-span-2">
            <p class="text-xs text-slate-500">Judul Buku</p>
            <p class="font-semibold text-slate-900">
              <span class="font-mono text-xs text-indigo-600 mr-1.5">{{ selectedReceipt.book?.code }}</span>
              {{ selectedReceipt.book?.title || '-' }}
            </p>
          </div>
          <div>
            <p class="text-xs text-slate-500">Sumber / Percetakan</p>
            <p class="font-medium text-slate-900">{{ selectedReceipt.source }}</p>
          </div>
          <div>
            <p class="text-xs text-slate-500">Tanggal Terima</p>
            <p class="font-medium text-slate-900">{{ formatDate(selectedReceipt.received_date) }}</p>
          </div>
          <div>
            <p class="text-xs text-slate-500">Diterima Oleh</p>
            <p class="font-medium text-slate-900">{{ selectedReceipt.receiver?.name || '-' }}</p>
          </div>
          <div>
            <p class="text-xs text-slate-500">Catatan</p>
            <p class="text-slate-700">{{ selectedReceipt.notes || '-' }}</p>
          </div>
        </div>

        <!-- Numeric Summary -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div class="rounded-xl bg-white p-3 ring-1 ring-slate-200">
            <p class="text-[11px] text-slate-500">Qty Diharapkan</p>
            <p class="mt-0.5 text-lg font-bold text-slate-900">{{ selectedReceipt.expected_qty }}</p>
          </div>
          <div class="rounded-xl bg-white p-3 ring-1 ring-slate-200">
            <p class="text-[11px] text-slate-500">Qty Fisik</p>
            <p class="mt-0.5 text-lg font-bold text-slate-900">{{ selectedReceipt.physical_qty }}</p>
          </div>
          <div class="rounded-xl bg-white p-3 ring-1 ring-slate-200">
            <p class="text-[11px] text-slate-500">Bonus Promo</p>
            <p class="mt-0.5 text-lg font-bold text-indigo-600">{{ selectedReceipt.promo_bonus_qty ?? 0 }}</p>
          </div>
          <div class="rounded-xl bg-white p-3 ring-1 ring-slate-200">
            <p class="text-[11px] text-slate-500">Selisih</p>
            <p
              class="mt-0.5 text-lg font-bold"
              :class="Number(selectedReceipt.discrepancy) === 0 ? 'text-emerald-600' : 'text-rose-600'"
            >
              {{ selectedReceipt.discrepancy > 0 ? `+${selectedReceipt.discrepancy}` : selectedReceipt.discrepancy }}
            </p>
          </div>
        </div>

        <!-- Archive Allocation Card -->
        <div class="rounded-2xl border border-sky-200 bg-sky-50/60 p-4 space-y-3">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <Archive class="h-4 w-4 text-sky-600" />
              <h4 class="text-sm font-bold text-slate-900">
                Alokasi Arsip Wajib (4 Eksemplar)
              </h4>
            </div>

            <span
              v-if="selectedReceipt.archive_allocation"
              class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1"
              :class="getArchiveStatusBadge(selectedReceipt.archive_allocation.status).class"
            >
              {{ getArchiveStatusBadge(selectedReceipt.archive_allocation.status).label }}
            </span>
          </div>

          <div
            v-if="selectedReceipt.archive_allocation"
            class="grid grid-cols-2 gap-3 text-sm"
          >
            <div class="rounded-xl bg-white p-3 ring-1 ring-sky-100">
              <p class="text-xs text-slate-500">Arsip Internal Kantor</p>
              <p class="mt-0.5 font-bold text-slate-900">
                {{ selectedReceipt.archive_allocation.internal_qty }} eksemplar
              </p>
            </div>
            <div class="rounded-xl bg-white p-3 ring-1 ring-sky-100">
              <p class="text-xs text-slate-500">Serah Simpan Perpusnas</p>
              <p class="mt-0.5 font-bold text-slate-900">
                {{ selectedReceipt.archive_allocation.perpusnas_qty }} eksemplar
              </p>
            </div>
          </div>

          <p v-else class="text-xs text-slate-600">
            Tidak ada pemotongan arsip baru pada surat terima ini (status selisih atau arsip wajib untuk judul buku ini sudah dialokasikan sebelumnya).
          </p>
        </div>
      </div>

      <template #footer>
        <button
          type="button"
          @click="detailModalOpen = false"
          class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
        >
          Tutup
        </button>
      </template>
    </BaseModal>
  </div>
</template>
