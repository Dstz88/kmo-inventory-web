<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Info,
  Loader2,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Truck,
  X,
} from 'lucide-vue-next'
import BaseModal from '../components/BaseModal.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import { useToast } from '../composables/useToast'
import { bookService } from '../services/bookService'
import { shipmentService } from '../services/shipmentService'
import { useAuthStore } from '../stores/auth'

const authStore = useAuthStore()
const toast = useToast()

const isAdminOps = computed(() => authStore.hasRole('admin_operasional'))
const isWarehouse = computed(() => authStore.hasRole('staf_gudang'))

// Data & Filters
const shipments = ref([])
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
const creating = ref(false)
const createError = ref('')
const createFieldErrors = ref({})

function todayDateString() {
  return new Date().toISOString().slice(0, 10)
}

const createForm = reactive({
  book_id: '',
  destination: '',
  qty: 1,
  promo_bonus_qty: 0,
  shipment_date: todayDateString(),
  notes: '',
})

// Approve Dialog State
const approveModalOpen = ref(false)
const approvingShipment = ref(null)
const approving = ref(false)
const approveError = ref('')

// Tracking Modal State
const trackingModalOpen = ref(false)
const trackingShipment = ref(null)
const updatingTracking = ref(false)
const trackingError = ref('')
const trackingFieldErrors = ref({})
const trackingForm = reactive({
  tracking_number: '',
  check_title: false,
  check_qty: false,
  check_condition: false,
})

// Detail Modal State
const detailModalOpen = ref(false)
const selectedShipment = ref(null)

let searchTimer = null

const hasActiveFilters = computed(() =>
  Boolean(filters.search.trim() || filters.status)
)

const selectedCreateBook = computed(() =>
  books.value.find((b) => Number(b.id) === Number(createForm.book_id)) || null
)

const createQtyExceedsStock = computed(() => {
  if (!selectedCreateBook.value) return false
  const stock = Number(selectedCreateBook.value.stock ?? selectedCreateBook.value.current_stock ?? 0)
  return (Number(createForm.qty) || 0) > stock
})

const canSubmitTracking = computed(() =>
  Boolean(
    trackingForm.tracking_number.trim() &&
      trackingForm.check_title &&
      trackingForm.check_qty &&
      trackingForm.check_condition &&
      !updatingTracking.value
  )
)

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

function formatDateTime(dateStr) {
  if (!dateStr) return '-'
  const date = new Date(dateStr)
  if (Number.isNaN(date.getTime())) return dateStr
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function getPaymentBadge(status) {
  if (status === 'paid') {
    return {
      label: 'Lunas (Paid)',
      class: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    }
  }
  return {
    label: 'Belum Bayar',
    class: 'bg-amber-50 text-amber-700 ring-amber-200',
  }
}

function getShipmentStatusBadge(status) {
  if (status === 'ready') {
    return {
      label: 'Ready',
      class: 'bg-sky-50 text-sky-700 ring-sky-200',
    }
  }
  if (status === 'shipped') {
    return {
      label: 'Shipped',
      class: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    }
  }
  return {
    label: 'Hold',
    class: 'bg-amber-50 text-amber-700 ring-amber-200',
  }
}

function canApprove(item) {
  return isAdminOps.value && item?.status === 'hold'
}

function canInputTracking(item) {
  return isWarehouse.value && item?.status === 'ready' && item?.payment_status === 'paid'
}

function isLockedForWarehouse(item) {
  return isWarehouse.value && item?.status === 'hold'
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

async function fetchShipments(page = pagination.current_page) {
  loading.value = true
  fetchError.value = ''
  try {
    const params = { page }
    if (filters.search.trim()) params.search = filters.search.trim()
    if (filters.status) params.status = filters.status

    const res = await shipmentService.getShipments(params)
    const parsed = parsePaginatedResponse(res)
    shipments.value = parsed.items
    pagination.current_page = parsed.meta.current_page
    pagination.last_page = parsed.meta.last_page
    pagination.total = parsed.meta.total
  } catch (err) {
    fetchError.value =
      err.response?.data?.message || 'Gagal memuat daftar pengiriman.'
  } finally {
    loading.value = false
  }
}

watch(
  () => filters.search,
  () => {
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
      fetchShipments(1)
    }, 350)
  }
)

watch(
  () => filters.status,
  () => {
    fetchShipments(1)
  }
)

function resetFilters() {
  filters.search = ''
  filters.status = ''
  fetchShipments(1)
}

function goToPage(page) {
  if (page < 1 || page > pagination.last_page || page === pagination.current_page) {
    return
  }
  fetchShipments(page)
}

// Create Handlers
function openCreateModal() {
  createForm.book_id = books.value[0]?.id ?? ''
  createForm.destination = ''
  createForm.qty = 1
  createForm.promo_bonus_qty = 0
  createForm.shipment_date = todayDateString()
  createForm.notes = ''
  createError.value = ''
  createFieldErrors.value = {}
  if (books.value.length === 0) {
    fetchBooksList()
  }
  createModalOpen.value = true
}

async function handleCreateSubmit() {
  creating.value = true
  createError.value = ''
  createFieldErrors.value = {}

  const payload = {
    book_id: createForm.book_id ? Number(createForm.book_id) : null,
    destination: createForm.destination.trim(),
    qty: Number(createForm.qty),
    promo_bonus_qty: Number(createForm.promo_bonus_qty || 0),
    shipment_date: createForm.shipment_date,
    notes: createForm.notes.trim() || null,
  }

  try {
    await shipmentService.createShipment(payload)
    createModalOpen.value = false
    toast.success('Permintaan pengiriman berhasil dibuat dengan status Hold.')
    await fetchShipments(1)
  } catch (err) {
    const resData = err.response?.data
    if (err.response?.status === 422 && resData?.errors) {
      createFieldErrors.value = resData.errors
      createError.value = resData.message || 'Periksa kembali data yang dimasukkan.'
    } else {
      createError.value = resData?.message || 'Gagal membuat pengiriman.'
    }
  } finally {
    creating.value = false
  }
}

// Approve Handlers
function openApproveDialog(shipment) {
  approvingShipment.value = shipment
  approveError.value = ''
  approveModalOpen.value = true
}

const approveSummaryMessage = computed(() => {
  const s = approvingShipment.value
  if (!s) return ''
  return `Setujui pelunasan dan izinkan pengiriman ${s.shipment_code} ke "${s.destination}" (${s.book?.title || '-'}, ${s.qty} eks)? Status akan berubah menjadi Ready.`
})

async function handleApprove() {
  if (!approvingShipment.value) return
  approving.value = true
  approveError.value = ''

  try {
    await shipmentService.approveShipment(approvingShipment.value.id)
    approveModalOpen.value = false
    if (selectedShipment.value?.id === approvingShipment.value.id) {
      detailModalOpen.value = false
    }
    approvingShipment.value = null
    toast.success('Pengiriman disetujui. Status kini Ready untuk dikirim.')
    await fetchShipments(pagination.current_page)
  } catch (err) {
    approveError.value =
      err.response?.data?.message || 'Gagal menyetujui pengiriman.'
  } finally {
    approving.value = false
  }
}

// Tracking Handlers
function openTrackingModal(shipment) {
  trackingShipment.value = shipment
  trackingForm.tracking_number = shipment.tracking_number || ''
  trackingForm.check_title = false
  trackingForm.check_qty = false
  trackingForm.check_condition = false
  trackingError.value = ''
  trackingFieldErrors.value = {}
  trackingModalOpen.value = true
}

async function handleTrackingSubmit() {
  if (!trackingShipment.value || !canSubmitTracking.value) return
  updatingTracking.value = true
  trackingError.value = ''
  trackingFieldErrors.value = {}

  const payload = {
    tracking_number: trackingForm.tracking_number.trim(),
    check_title: trackingForm.check_title,
    check_qty: trackingForm.check_qty,
    check_condition: trackingForm.check_condition,
  }

  try {
    await shipmentService.updateTracking(trackingShipment.value.id, payload)
    trackingModalOpen.value = false
    if (selectedShipment.value?.id === trackingShipment.value.id) {
      detailModalOpen.value = false
    }
    trackingShipment.value = null
    toast.success('Nomor resi tersimpan. Pengiriman ditandai Terkirim (Shipped).')
    await Promise.all([fetchShipments(pagination.current_page), fetchBooksList()])
  } catch (err) {
    const resData = err.response?.data
    if (err.response?.status === 422 && resData?.errors) {
      trackingFieldErrors.value = resData.errors
      trackingError.value = resData.message || 'Validasi gagal.'
    } else {
      trackingError.value = resData?.message || 'Gagal memperbarui nomor resi.'
    }
  } finally {
    updatingTracking.value = false
  }
}

// Detail Handler
function openDetailModal(shipment) {
  selectedShipment.value = shipment
  detailModalOpen.value = true
}

onMounted(() => {
  fetchShipments(1)
  if (isAdminOps.value) {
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
            placeholder="Cari kode TK, tujuan, resi, atau buku..."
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
          aria-label="Filter status pengiriman"
          class="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">Semua Status</option>
          <option value="hold">Hold - Menunggu Bayar</option>
          <option value="ready">Ready - Siap Kirim</option>
          <option value="shipped">Shipped - Terkirim</option>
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
        v-if="isAdminOps"
        type="button"
        @click="openCreateModal"
        class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors cursor-pointer shrink-0"
      >
        <Plus class="h-4 w-4" />
        <span>Buat Pengiriman</span>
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
        @click="fetchShipments(pagination.current_page)"
        class="font-semibold underline hover:text-red-800 cursor-pointer"
      >
        Coba lagi
      </button>
    </div>

    <!-- Shipments Table Card -->
    <div class="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" class="px-5 py-3.5">Kode & Tanggal</th>
              <th scope="col" class="px-5 py-3.5">Buku</th>
              <th scope="col" class="px-5 py-3.5">Tujuan & Qty</th>
              <th scope="col" class="px-5 py-3.5">Pembayaran</th>
              <th scope="col" class="px-5 py-3.5">Status</th>
              <th scope="col" class="px-5 py-3.5">No. Resi</th>
              <th scope="col" class="px-5 py-3.5 text-right">Aksi</th>
            </tr>
          </thead>

          <tbody v-if="loading" class="divide-y divide-slate-100">
            <tr v-for="n in 6" :key="n" class="animate-pulse">
              <td class="px-5 py-4">
                <div class="h-4 w-28 rounded bg-slate-200" />
                <div class="mt-1.5 h-3 w-20 rounded bg-slate-100" />
              </td>
              <td class="px-5 py-4">
                <div class="h-4 w-44 rounded bg-slate-200" />
                <div class="mt-1.5 h-3 w-20 rounded bg-slate-100" />
              </td>
              <td class="px-5 py-4">
                <div class="h-4 w-32 rounded bg-slate-100" />
                <div class="mt-1.5 h-3 w-16 rounded bg-slate-100" />
              </td>
              <td class="px-5 py-4"><div class="h-5 w-20 rounded-full bg-slate-100" /></td>
              <td class="px-5 py-4"><div class="h-5 w-16 rounded-full bg-slate-100" /></td>
              <td class="px-5 py-4"><div class="h-4 w-24 rounded bg-slate-100" /></td>
              <td class="px-5 py-4 text-right"><div class="ml-auto h-7 w-24 rounded bg-slate-100" /></td>
            </tr>
          </tbody>

          <tbody v-else-if="shipments.length === 0">
            <tr>
              <td colspan="7" class="px-6 py-12 text-center">
                <div class="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Truck class="h-6 w-6" />
                </div>
                <p class="mt-3 text-sm font-semibold text-slate-900">
                  {{ hasActiveFilters ? 'Pengiriman tidak ditemukan' : 'Belum ada data pengiriman' }}
                </p>
                <p class="mt-1 text-xs text-slate-500">
                  {{
                    hasActiveFilters
                      ? 'Coba sesuaikan filter atau kata kunci pencarian.'
                      : 'Permintaan pengiriman buku keluar akan muncul di sini.'
                  }}
                </p>
              </td>
            </tr>
          </tbody>

          <tbody v-else class="divide-y divide-slate-100">
            <tr
              v-for="item in shipments"
              :key="item.id"
              class="hover:bg-slate-50/70 transition-colors"
            >
              <td class="px-5 py-4 whitespace-nowrap">
                <p class="font-mono text-xs font-bold text-indigo-600">
                  {{ item.shipment_code }}
                </p>
                <p class="text-xs text-slate-500 mt-0.5">
                  {{ formatDate(item.shipment_date) }}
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

              <td class="px-5 py-4">
                <p class="font-medium text-slate-900">{{ item.destination }}</p>
                <div class="mt-0.5 flex items-center gap-2 text-xs text-slate-600">
                  <span class="font-semibold">{{ item.qty }} eks</span>
                  <span
                    v-if="Number(item.promo_bonus_qty) > 0"
                    class="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 ring-1 ring-indigo-200"
                  >
                    +{{ item.promo_bonus_qty }} promo
                  </span>
                </div>
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <span
                  class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1"
                  :class="getPaymentBadge(item.payment_status).class"
                >
                  {{ getPaymentBadge(item.payment_status).label }}
                </span>
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <span
                  class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1"
                  :class="getShipmentStatusBadge(item.status).class"
                >
                  {{ getShipmentStatusBadge(item.status).label }}
                </span>
              </td>

              <td class="px-5 py-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                {{ item.tracking_number || '-' }}
              </td>

              <td class="px-5 py-4 text-right whitespace-nowrap">
                <div class="inline-flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    @click="openDetailModal(item)"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-600 transition-colors cursor-pointer"
                  >
                    <Eye class="h-3.5 w-3.5" />
                    <span>Detail</span>
                  </button>

                  <button
                    v-if="canApprove(item)"
                    type="button"
                    @click="openApproveDialog(item)"
                    class="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
                  >
                    <ShieldCheck class="h-3.5 w-3.5" />
                    <span>Approve</span>
                  </button>

                  <button
                    v-if="canInputTracking(item)"
                    type="button"
                    @click="openTrackingModal(item)"
                    class="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                  >
                    <Send class="h-3.5 w-3.5" />
                    <span>Input Resi</span>
                  </button>

                  <span
                    v-else-if="isLockedForWarehouse(item)"
                    class="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-1.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200"
                    title="Menunggu verifikasi pelunasan dari Admin Operasional"
                  >
                    <Lock class="h-3 w-3" />
                    <span>Menunggu Approve</span>
                  </span>
                </div>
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
          Total <span class="font-semibold text-slate-900">{{ pagination.total }}</span> pengiriman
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

    <!-- Modal Form Buat Pengiriman -->
    <BaseModal
      v-model="createModalOpen"
      title="Buat Permintaan Pengiriman"
      :close-on-backdrop="!creating"
      max-width="max-w-xl"
    >
      <form id="create-shipment-form" class="space-y-4" @submit.prevent="handleCreateSubmit">
        <div class="flex items-start gap-2.5 rounded-xl bg-amber-50 p-3.5 text-xs text-amber-800 ring-1 ring-amber-200">
          <Info class="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
          <span>
            Pengiriman baru otomatis berstatus <strong>Hold</strong> (<code>unpaid</code>) dan harus di-approve sebelum Staf Gudang dapat menginput resi.
          </span>
        </div>

        <div
          v-if="createError"
          role="alert"
          class="flex items-start gap-2.5 rounded-xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200"
        >
          <AlertCircle class="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
          <span>{{ createError }}</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <!-- Buku -->
          <div class="sm:col-span-2">
            <label for="ship-book" class="block text-sm font-medium text-slate-700 mb-1">
              Pilih Buku <span class="text-red-500">*</span>
            </label>
            <select
              id="ship-book"
              v-model="createForm.book_id"
              required
              :disabled="creating || booksLoading"
              class="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            >
              <option value="" disabled>
                {{ booksLoading ? 'Memuat daftar buku...' : 'Pilih judul buku' }}
              </option>
              <option v-for="b in books" :key="b.id" :value="b.id">
                {{ b.code }} - {{ b.title }} (Stok: {{ b.stock ?? b.current_stock ?? 0 }})
              </option>
            </select>
            <p v-if="createFieldErrors.book_id" class="mt-1 text-xs text-red-600">
              {{ createFieldErrors.book_id[0] }}
            </p>
          </div>

          <!-- Tujuan -->
          <div class="sm:col-span-2">
            <label for="ship-destination" class="block text-sm font-medium text-slate-700 mb-1">
              Tujuan Pengiriman <span class="text-red-500">*</span>
            </label>
            <input
              id="ship-destination"
              v-model="createForm.destination"
              type="text"
              required
              placeholder="Contoh: Gramedia Cirebon"
              :disabled="creating"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="createFieldErrors.destination" class="mt-1 text-xs text-red-600">
              {{ createFieldErrors.destination[0] }}
            </p>
          </div>

          <!-- Qty -->
          <div>
            <label for="ship-qty" class="block text-sm font-medium text-slate-700 mb-1">
              Jumlah (Qty) <span class="text-red-500">*</span>
            </label>
            <input
              id="ship-qty"
              v-model.number="createForm.qty"
              type="number"
              min="1"
              required
              :disabled="creating"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="createQtyExceedsStock" class="mt-1 flex items-center gap-1 text-xs text-amber-700">
              <AlertTriangle class="h-3.5 w-3.5 shrink-0" />
              <span>Jumlah melebihi stok tersedia ({{ selectedCreateBook?.stock ?? selectedCreateBook?.current_stock ?? 0 }} eks).</span>
            </p>
            <p v-if="createFieldErrors.qty" class="mt-1 text-xs text-red-600">
              {{ createFieldErrors.qty[0] }}
            </p>
          </div>

          <!-- Promo Bonus -->
          <div>
            <label for="ship-promo" class="block text-sm font-medium text-slate-700 mb-1">
              Bonus Promo (Eks)
            </label>
            <input
              id="ship-promo"
              v-model.number="createForm.promo_bonus_qty"
              type="number"
              min="0"
              :disabled="creating"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="createFieldErrors.promo_bonus_qty" class="mt-1 text-xs text-red-600">
              {{ createFieldErrors.promo_bonus_qty[0] }}
            </p>
          </div>

          <!-- Tanggal Kirim -->
          <div class="sm:col-span-2">
            <label for="ship-date" class="block text-sm font-medium text-slate-700 mb-1">
              Tanggal Pengiriman <span class="text-red-500">*</span>
            </label>
            <input
              id="ship-date"
              v-model="createForm.shipment_date"
              type="date"
              required
              :disabled="creating"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="createFieldErrors.shipment_date" class="mt-1 text-xs text-red-600">
              {{ createFieldErrors.shipment_date[0] }}
            </p>
          </div>

          <!-- Notes -->
          <div class="sm:col-span-2">
            <label for="ship-notes" class="block text-sm font-medium text-slate-700 mb-1">
              Catatan
            </label>
            <textarea
              id="ship-notes"
              v-model="createForm.notes"
              rows="2"
              placeholder="Catatan pengiriman atau instruksi ekspedisi (opsional)"
              :disabled="creating"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="createFieldErrors.notes" class="mt-1 text-xs text-red-600">
              {{ createFieldErrors.notes[0] }}
            </p>
          </div>
        </div>
      </form>

      <template #footer>
        <button
          type="button"
          :disabled="creating"
          @click="createModalOpen = false"
          class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
        >
          Batal
        </button>
        <button
          type="submit"
          form="create-shipment-form"
          :disabled="creating"
          class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
        >
          <Loader2 v-if="creating" class="h-4 w-4 animate-spin" />
          <span>{{ creating ? 'Menyimpan...' : 'Buat Pengiriman' }}</span>
        </button>
      </template>
    </BaseModal>

    <!-- Modal Konfirmasi Approve -->
    <ConfirmDialog
      v-model="approveModalOpen"
      variant="primary"
      title="Approve & Konfirmasi Pelunasan"
      :message="approveSummaryMessage"
      confirm-text="Approve / Lunas"
      loading-text="Memproses..."
      :loading="approving"
      :error="approveError"
      @confirm="handleApprove"
    />

    <!-- Modal Form Input Resi & Checklist Fisik -->
    <BaseModal
      v-model="trackingModalOpen"
      title="Input Resi & Verifikasi Pengiriman"
      :close-on-backdrop="!updatingTracking"
      max-width="max-w-lg"
    >
      <form
        v-if="trackingShipment"
        id="tracking-form"
        class="space-y-4"
        @submit.prevent="handleTrackingSubmit"
      >
        <!-- Summary -->
        <div class="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/70 space-y-1.5 text-sm">
          <div class="flex items-center justify-between">
            <span class="font-mono text-xs font-bold text-indigo-600">
              {{ trackingShipment.shipment_code }}
            </span>
            <span class="text-xs font-semibold text-slate-700">
              Total: {{ trackingShipment.qty }} eks
              <span v-if="Number(trackingShipment.promo_bonus_qty) > 0" class="text-indigo-600">
                (+{{ trackingShipment.promo_bonus_qty }} promo)
              </span>
            </span>
          </div>
          <p class="font-semibold text-slate-900">{{ trackingShipment.book?.title || '-' }}</p>
          <p class="text-xs text-slate-500">Tujuan: {{ trackingShipment.destination }}</p>
        </div>

        <div
          v-if="trackingError"
          role="alert"
          class="flex items-start gap-2.5 rounded-xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200"
        >
          <AlertCircle class="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
          <span>{{ trackingError }}</span>
        </div>

        <!-- Tracking Number -->
        <div>
          <label for="ship-tracking-number" class="block text-sm font-medium text-slate-700 mb-1">
            Nomor Resi Pengiriman <span class="text-red-500">*</span>
          </label>
          <input
            id="ship-tracking-number"
            v-model="trackingForm.tracking_number"
            type="text"
            required
            placeholder="Contoh: JNE-20261223-001"
            :disabled="updatingTracking"
            class="block w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
          />
          <p v-if="trackingFieldErrors.tracking_number" class="mt-1 text-xs text-red-600">
            {{ trackingFieldErrors.tracking_number[0] }}
          </p>
        </div>

        <!-- 3 Mandatory Checkboxes -->
        <div class="space-y-2.5 rounded-2xl border border-slate-200 p-4">
          <p class="text-xs font-bold uppercase tracking-wider text-slate-500">
            Checklist Verifikasi Fisik (Wajib)
          </p>

          <label class="flex items-start gap-3 text-sm text-slate-700 cursor-pointer">
            <input
              v-model="trackingForm.check_title"
              type="checkbox"
              :disabled="updatingTracking"
              class="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Judul &amp; ISBN buku sudah sesuai</span>
          </label>

          <label class="flex items-start gap-3 text-sm text-slate-700 cursor-pointer">
            <input
              v-model="trackingForm.check_qty"
              type="checkbox"
              :disabled="updatingTracking"
              class="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Jumlah eksemplar fisik sudah sesuai</span>
          </label>

          <label class="flex items-start gap-3 text-sm text-slate-700 cursor-pointer">
            <input
              v-model="trackingForm.check_condition"
              type="checkbox"
              :disabled="updatingTracking"
              class="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Kondisi buku &amp; kemasan baik</span>
          </label>
        </div>
      </form>

      <template #footer>
        <button
          type="button"
          :disabled="updatingTracking"
          @click="trackingModalOpen = false"
          class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
        >
          Batal
        </button>
        <button
          type="submit"
          form="tracking-form"
          :disabled="!canSubmitTracking"
          class="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Loader2 v-if="updatingTracking" class="h-4 w-4 animate-spin" />
          <span>{{ updatingTracking ? 'Mengirim...' : 'Konfirmasi Kirim' }}</span>
        </button>
      </template>
    </BaseModal>

    <!-- Modal Detail Pengiriman -->
    <BaseModal
      v-model="detailModalOpen"
      title="Detail Pengiriman Barang"
      max-width="max-w-2xl"
    >
      <div v-if="selectedShipment" class="space-y-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p class="font-mono text-sm font-bold text-indigo-600">
              {{ selectedShipment.shipment_code }}
            </p>
            <p class="text-xs text-slate-500">
              Tanggal Kirim: <span class="font-medium text-slate-700">{{ formatDate(selectedShipment.shipment_date) }}</span>
            </p>
          </div>

          <div class="flex items-center gap-2">
            <span
              class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1"
              :class="getPaymentBadge(selectedShipment.payment_status).class"
            >
              {{ getPaymentBadge(selectedShipment.payment_status).label }}
            </span>
            <span
              class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1"
              :class="getShipmentStatusBadge(selectedShipment.status).class"
            >
              {{ getShipmentStatusBadge(selectedShipment.status).label }}
            </span>
          </div>
        </div>

        <!-- Main Metadata -->
        <div class="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/70 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div class="sm:col-span-2">
            <p class="text-xs text-slate-500">Buku</p>
            <p class="font-semibold text-slate-900">
              <span class="font-mono text-xs text-indigo-600 mr-1.5">{{ selectedShipment.book?.code }}</span>
              {{ selectedShipment.book?.title || '-' }}
            </p>
          </div>
          <div>
            <p class="text-xs text-slate-500">Tujuan Pengiriman</p>
            <p class="font-medium text-slate-900">{{ selectedShipment.destination }}</p>
          </div>
          <div>
            <p class="text-xs text-slate-500">Jumlah &amp; Promo</p>
            <p class="font-semibold text-slate-900">
              {{ selectedShipment.qty }} eks
              <span v-if="Number(selectedShipment.promo_bonus_qty) > 0" class="text-indigo-600 font-medium">
                (+{{ selectedShipment.promo_bonus_qty }} bonus promo)
              </span>
            </p>
          </div>
          <div>
            <p class="text-xs text-slate-500">Nomor Resi</p>
            <p class="font-mono text-xs font-semibold text-slate-900">
              {{ selectedShipment.tracking_number || '-' }}
            </p>
          </div>
          <div>
            <p class="text-xs text-slate-500">Catatan</p>
            <p class="text-slate-700">{{ selectedShipment.notes || '-' }}</p>
          </div>
        </div>

        <!-- Physical Checklist Status -->
        <div class="rounded-2xl border border-slate-200 p-4 space-y-2">
          <p class="text-xs font-bold uppercase tracking-wider text-slate-500">
            Status Checklist Verifikasi Fisik
          </p>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <div class="flex items-center gap-1.5" :class="selectedShipment.check_title ? 'text-emerald-700 font-medium' : 'text-slate-400'">
              <CheckCircle2 class="h-4 w-4 shrink-0" />
              <span>Judul &amp; ISBN sesuai</span>
            </div>
            <div class="flex items-center gap-1.5" :class="selectedShipment.check_qty ? 'text-emerald-700 font-medium' : 'text-slate-400'">
              <CheckCircle2 class="h-4 w-4 shrink-0" />
              <span>Jumlah fisik sesuai</span>
            </div>
            <div class="flex items-center gap-1.5" :class="selectedShipment.check_condition ? 'text-emerald-700 font-medium' : 'text-slate-400'">
              <CheckCircle2 class="h-4 w-4 shrink-0" />
              <span>Kondisi buku baik</span>
            </div>
          </div>
        </div>

        <!-- Audit Trail -->
        <div class="rounded-2xl border border-slate-200 p-4 space-y-3">
          <p class="text-xs font-bold uppercase tracking-wider text-slate-500">
            Jejak Aktor (Audit Trail)
          </p>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div class="rounded-xl bg-slate-50 p-3">
              <p class="text-slate-500">Dibuat Oleh</p>
              <p class="mt-0.5 font-semibold text-slate-900">{{ selectedShipment.creator?.name || '-' }}</p>
              <p class="mt-0.5 text-[11px] text-slate-400">{{ formatDateTime(selectedShipment.created_at) }}</p>
            </div>
            <div class="rounded-xl bg-slate-50 p-3">
              <p class="text-slate-500">Di-approve Oleh</p>
              <p class="mt-0.5 font-semibold text-slate-900">{{ selectedShipment.approver?.name || '-' }}</p>
              <p class="mt-0.5 text-[11px] text-slate-400">{{ formatDateTime(selectedShipment.approved_at) }}</p>
            </div>
            <div class="rounded-xl bg-slate-50 p-3">
              <p class="text-slate-500">Dikirim Oleh</p>
              <p class="mt-0.5 font-semibold text-slate-900">{{ selectedShipment.shipper?.name || '-' }}</p>
              <p class="mt-0.5 text-[11px] text-slate-400">{{ formatDateTime(selectedShipment.shipped_at) }}</p>
            </div>
          </div>
        </div>
      </div>

      <template #footer>
        <button
          v-if="canApprove(selectedShipment)"
          type="button"
          @click="openApproveDialog(selectedShipment)"
          class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <ShieldCheck class="h-4 w-4" />
          <span>Approve / Lunas</span>
        </button>

        <button
          v-if="canInputTracking(selectedShipment)"
          type="button"
          @click="openTrackingModal(selectedShipment)"
          class="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
        >
          <Send class="h-4 w-4" />
          <span>Input Resi &amp; Kirim</span>
        </button>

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
