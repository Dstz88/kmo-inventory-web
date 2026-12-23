<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Eye,
  Image as ImageIcon,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-vue-next'
import BaseModal from '../components/BaseModal.vue'
import { useToast } from '../composables/useToast'
import { bookService } from '../services/bookService'
import { returnService } from '../services/returnService'
import { shipmentService } from '../services/shipmentService'
import { useAuthStore } from '../stores/auth'

const authStore = useAuthStore()
const toast = useToast()

const canCreate = computed(() =>
  authStore.hasRole('staf_gudang', 'admin_operasional')
)
const canUpdateStatus = computed(() =>
  authStore.hasRole('admin_operasional')
)

// Data & Filters
const returnsList = ref([])
const books = ref([])
const shipments = ref([])
const loading = ref(true)
const optionsLoading = ref(false)
const fetchError = ref('')

const filters = reactive({
  search: '',
  replacement_status: '',
  issue_type: '',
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
const fileInputRef = ref(null)
const photoPreviewUrl = ref('')
const photoSizeError = ref('')

const createForm = reactive({
  book_id: '',
  shipment_id: '',
  qty: 1,
  issue_type: 'print_defect',
  description: '',
  photo: null,
})

// Update Status Modal State
const statusModalOpen = ref(false)
const statusTarget = ref(null)
const updatingStatus = ref(false)
const statusError = ref('')
const statusForm = reactive({
  replacement_status: 'open',
})

// Detail & Lightbox Modal State
const detailModalOpen = ref(false)
const selectedReturn = ref(null)
const lightboxOpen = ref(false)
const lightboxUrl = ref('')

let searchTimer = null

const hasActiveFilters = computed(() =>
  Boolean(filters.search.trim() || filters.replacement_status || filters.issue_type)
)

const issueTypeMap = {
  print_defect: {
    label: 'Cacat Cetak',
    class: 'bg-purple-50 text-purple-700 ring-purple-200',
  },
  courier_damage: {
    label: 'Rusak Ekspedisi',
    class: 'bg-orange-50 text-orange-700 ring-orange-200',
  },
  other: {
    label: 'Lainnya',
    class: 'bg-slate-100 text-slate-700 ring-slate-200',
  },
}

const statusMap = {
  open: {
    label: 'Open',
    class: 'bg-amber-50 text-amber-700 ring-amber-200',
  },
  in_process: {
    label: 'In Process',
    class: 'bg-sky-50 text-sky-700 ring-sky-200',
  },
  replaced: {
    label: 'Replaced',
    class: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
  rejected: {
    label: 'Rejected',
    class: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
}

function getIssueMeta(type) {
  return issueTypeMap[type] || { label: type || '-', class: 'bg-slate-100 text-slate-700 ring-slate-200' }
}

function getStatusMeta(status) {
  return statusMap[status] || { label: status || '-', class: 'bg-slate-100 text-slate-700 ring-slate-200' }
}

function formatDateTime(iso) {
  if (!iso) return '-'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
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

async function fetchFormOptions() {
  optionsLoading.value = true
  try {
    const [booksRes, shipmentsRes] = await Promise.all([
      bookService.getBooks({ per_page: 100 }),
      shipmentService.getShipments({ per_page: 100 }).catch(() => null),
    ])
    books.value = parsePaginatedResponse(booksRes).items
    shipments.value = shipmentsRes ? parsePaginatedResponse(shipmentsRes).items : []
  } catch {
    books.value = []
    shipments.value = []
  } finally {
    optionsLoading.value = false
  }
}

async function fetchReturns(page = pagination.current_page) {
  loading.value = true
  fetchError.value = ''
  try {
    const params = { page }
    if (filters.search.trim()) params.search = filters.search.trim()
    if (filters.replacement_status) params.replacement_status = filters.replacement_status
    if (filters.issue_type) params.issue_type = filters.issue_type

    const res = await returnService.getReturns(params)
    const parsed = parsePaginatedResponse(res)
    returnsList.value = parsed.items
    pagination.current_page = parsed.meta.current_page
    pagination.last_page = parsed.meta.last_page
    pagination.total = parsed.meta.total
  } catch (err) {
    fetchError.value =
      err.response?.data?.message || 'Gagal memuat daftar retur & komplain.'
  } finally {
    loading.value = false
  }
}

watch(
  () => filters.search,
  () => {
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
      fetchReturns(1)
    }, 350)
  }
)

watch(
  () => [filters.replacement_status, filters.issue_type],
  () => {
    fetchReturns(1)
  }
)

function resetFilters() {
  filters.search = ''
  filters.replacement_status = ''
  filters.issue_type = ''
  fetchReturns(1)
}

function goToPage(page) {
  if (page < 1 || page > pagination.last_page || page === pagination.current_page) {
    return
  }
  fetchReturns(page)
}

function revokePhotoPreview() {
  if (photoPreviewUrl.value) {
    URL.revokeObjectURL(photoPreviewUrl.value)
    photoPreviewUrl.value = ''
  }
}

function clearPhotoSelection() {
  revokePhotoPreview()
  createForm.photo = null
  photoSizeError.value = ''
  if (fileInputRef.value) {
    fileInputRef.value.value = ''
  }
}

function handleFileChange(event) {
  photoSizeError.value = ''
  const file = event.target.files?.[0]
  if (!file) {
    clearPhotoSelection()
    return
  }

  const maxBytes = 2 * 1024 * 1024
  if (file.size > maxBytes) {
    clearPhotoSelection()
    photoSizeError.value = 'Ukuran foto maksimal 2 MB.'
    return
  }

  revokePhotoPreview()
  createForm.photo = file
  photoPreviewUrl.value = URL.createObjectURL(file)
}

function openCreateModal() {
  clearPhotoSelection()
  createForm.book_id = books.value[0]?.id ?? ''
  createForm.shipment_id = ''
  createForm.qty = 1
  createForm.issue_type = 'print_defect'
  createForm.description = ''
  createError.value = ''
  createFieldErrors.value = {}
  if (books.value.length === 0) {
    fetchFormOptions()
  }
  createModalOpen.value = true
}

watch(createModalOpen, (isOpen) => {
  if (!isOpen) {
    revokePhotoPreview()
  }
})

async function handleCreateSubmit() {
  if (photoSizeError.value) return
  creating.value = true
  createError.value = ''
  createFieldErrors.value = {}

  const formData = new FormData()
  formData.append('book_id', createForm.book_id ? String(createForm.book_id) : '')
  if (createForm.shipment_id) {
    formData.append('shipment_id', String(createForm.shipment_id))
  }
  formData.append('qty', String(createForm.qty))
  formData.append('issue_type', createForm.issue_type)
  formData.append('description', createForm.description.trim())
  if (createForm.photo) {
    formData.append('photo', createForm.photo)
  }

  try {
    await returnService.createReturn(formData)
    createModalOpen.value = false
    clearPhotoSelection()
    toast.success('Laporan retur & komplain berhasil dicatat.')
    await fetchReturns(1)
  } catch (err) {
    const resData = err.response?.data
    if (err.response?.status === 422 && resData?.errors) {
      createFieldErrors.value = resData.errors
      createError.value = resData.message || 'Periksa kembali data yang dimasukkan.'
    } else {
      createError.value = resData?.message || 'Gagal mencatat laporan retur.'
    }
  } finally {
    creating.value = false
  }
}

function openStatusModal(item) {
  statusTarget.value = item
  statusForm.replacement_status = item.replacement_status || 'open'
  statusError.value = ''
  statusModalOpen.value = true
}

async function handleStatusSubmit() {
  if (!statusTarget.value) return
  updatingStatus.value = true
  statusError.value = ''

  try {
    await returnService.updateReturnStatus(statusTarget.value.id, {
      replacement_status: statusForm.replacement_status,
    })
    statusModalOpen.value = false
    if (selectedReturn.value?.id === statusTarget.value.id) {
      detailModalOpen.value = false
    }
    statusTarget.value = null
    toast.success('Status penggantian retur berhasil diperbarui.')
    await fetchReturns(pagination.current_page)
  } catch (err) {
    statusError.value =
      err.response?.data?.message || 'Gagal memperbarui status retur.'
  } finally {
    updatingStatus.value = false
  }
}

function openDetailModal(item) {
  selectedReturn.value = item
  detailModalOpen.value = true
}

function openLightbox(url) {
  if (!url) return
  lightboxUrl.value = url
  lightboxOpen.value = true
}

onMounted(() => {
  fetchReturns(1)
  if (canCreate.value) {
    fetchFormOptions()
  }
})

onBeforeUnmount(() => {
  clearTimeout(searchTimer)
  revokePhotoPreview()
})
</script>

<template>
  <div class="space-y-5">
    <!-- Filter & Action Toolbar -->
    <div class="rounded-2xl bg-white p-4 sm:p-5 shadow-xs ring-1 ring-slate-200 flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-1 lg:items-center gap-3">
        <!-- Search -->
        <div class="relative sm:col-span-2 lg:flex-1 lg:max-w-xs">
          <Search class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            v-model="filters.search"
            type="text"
            placeholder="Cari buku atau deskripsi masalah..."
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
          v-model="filters.replacement_status"
          aria-label="Filter status penggantian"
          class="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">Semua Status</option>
          <option value="open">Open</option>
          <option value="in_process">In Process</option>
          <option value="replaced">Replaced</option>
          <option value="rejected">Rejected</option>
        </select>

        <!-- Issue Type Filter -->
        <select
          v-model="filters.issue_type"
          aria-label="Filter jenis masalah"
          class="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">Semua Masalah</option>
          <option value="print_defect">Cacat Cetak</option>
          <option value="courier_damage">Rusak Ekspedisi</option>
          <option value="other">Lainnya</option>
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
        <span>Catat Retur</span>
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
        @click="fetchReturns(pagination.current_page)"
        class="font-semibold underline hover:text-red-800 cursor-pointer"
      >
        Coba lagi
      </button>
    </div>

    <!-- Returns Table Card -->
    <div class="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" class="px-5 py-3.5">Buku &amp; Pengiriman</th>
              <th scope="col" class="px-5 py-3.5">Qty</th>
              <th scope="col" class="px-5 py-3.5">Jenis Masalah</th>
              <th scope="col" class="px-5 py-3.5">Deskripsi</th>
              <th scope="col" class="px-5 py-3.5">Foto Bukti</th>
              <th scope="col" class="px-5 py-3.5">Status</th>
              <th scope="col" class="px-5 py-3.5 text-right">Aksi</th>
            </tr>
          </thead>

          <tbody v-if="loading" class="divide-y divide-slate-100">
            <tr v-for="n in 6" :key="n" class="animate-pulse">
              <td class="px-5 py-4">
                <div class="h-4 w-44 rounded bg-slate-200" />
                <div class="mt-1.5 h-3 w-24 rounded bg-slate-100" />
              </td>
              <td class="px-5 py-4"><div class="h-4 w-12 rounded bg-slate-100" /></td>
              <td class="px-5 py-4"><div class="h-5 w-24 rounded-full bg-slate-100" /></td>
              <td class="px-5 py-4"><div class="h-4 w-48 rounded bg-slate-100" /></td>
              <td class="px-5 py-4"><div class="h-10 w-10 rounded-lg bg-slate-100" /></td>
              <td class="px-5 py-4"><div class="h-5 w-20 rounded-full bg-slate-100" /></td>
              <td class="px-5 py-4 text-right"><div class="ml-auto h-7 w-24 rounded bg-slate-100" /></td>
            </tr>
          </tbody>

          <tbody v-else-if="returnsList.length === 0">
            <tr>
              <td colspan="7" class="px-6 py-12 text-center">
                <div class="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <RotateCcw class="h-6 w-6" />
                </div>
                <p class="mt-3 text-sm font-semibold text-slate-900">
                  {{ hasActiveFilters ? 'Laporan retur tidak ditemukan' : 'Belum ada data retur & komplain' }}
                </p>
                <p class="mt-1 text-xs text-slate-500">
                  {{
                    hasActiveFilters
                      ? 'Coba ubah filter atau kata kunci pencarian.'
                      : 'Laporan retur cacat cetak atau kerusakan ekspedisi akan tampil di sini.'
                  }}
                </p>
              </td>
            </tr>
          </tbody>

          <tbody v-else class="divide-y divide-slate-100">
            <tr
              v-for="item in returnsList"
              :key="item.id"
              class="hover:bg-slate-50/70 transition-colors"
            >
              <td class="px-5 py-4 max-w-xs">
                <div class="flex items-center gap-2">
                  <span class="font-mono text-xs font-semibold text-indigo-600">
                    {{ item.book?.code || '-' }}
                  </span>
                  <span
                    v-if="item.shipment?.shipment_code"
                    class="font-mono text-[11px] text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded"
                  >
                    {{ item.shipment.shipment_code }}
                  </span>
                </div>
                <p class="mt-0.5 font-semibold text-slate-900 truncate">
                  {{ item.book?.title || '-' }}
                </p>
              </td>

              <td class="px-5 py-4 font-bold text-slate-900 whitespace-nowrap tabular-nums">
                {{ item.qty }} eks
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <span
                  class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1"
                  :class="getIssueMeta(item.issue_type).class"
                >
                  {{ getIssueMeta(item.issue_type).label }}
                </span>
              </td>

              <td class="px-5 py-4 max-w-xs">
                <p class="text-slate-600 line-clamp-2 text-xs leading-relaxed">
                  {{ item.description }}
                </p>
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <button
                  v-if="item.photo_url"
                  type="button"
                  @click="openLightbox(item.photo_url)"
                  class="group relative block h-11 w-11 overflow-hidden rounded-lg ring-1 ring-slate-200 hover:ring-indigo-400 transition-all cursor-pointer"
                  title="Klik untuk memperbesar foto"
                >
                  <img
                    :src="item.photo_url"
                    alt="Bukti retur"
                    class="h-full w-full object-cover group-hover:scale-105 transition-transform"
                  />
                </button>
                <span v-else class="text-xs text-slate-400">-</span>
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <span
                  class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1"
                  :class="getStatusMeta(item.replacement_status).class"
                >
                  {{ getStatusMeta(item.replacement_status).label }}
                </span>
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
                    v-if="canUpdateStatus"
                    type="button"
                    @click="openStatusModal(item)"
                    class="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer"
                  >
                    <RefreshCw class="h-3.5 w-3.5" />
                    <span>Ubah Status</span>
                  </button>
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
          Total <span class="font-semibold text-slate-900">{{ pagination.total }}</span> laporan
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

    <!-- Modal Form Catat Retur -->
    <BaseModal
      v-model="createModalOpen"
      title="Catat Laporan Retur & Komplain"
      :close-on-backdrop="!creating"
      max-width="max-w-xl"
    >
      <form id="create-return-form" class="space-y-4" @submit.prevent="handleCreateSubmit">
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
            <label for="ret-book" class="block text-sm font-medium text-slate-700 mb-1">
              Buku <span class="text-red-500">*</span>
            </label>
            <select
              id="ret-book"
              v-model="createForm.book_id"
              required
              :disabled="creating || optionsLoading"
              class="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            >
              <option value="" disabled>
                {{ optionsLoading ? 'Memuat daftar buku...' : 'Pilih judul buku' }}
              </option>
              <option v-for="b in books" :key="b.id" :value="b.id">
                {{ b.code }} - {{ b.title }}
              </option>
            </select>
            <p v-if="createFieldErrors.book_id" class="mt-1 text-xs text-red-600">
              {{ createFieldErrors.book_id[0] }}
            </p>
          </div>

          <!-- Pengiriman (Opsional) -->
          <div class="sm:col-span-2">
            <label for="ret-shipment" class="block text-sm font-medium text-slate-700 mb-1">
              Terkait Pengiriman (Opsional)
            </label>
            <select
              id="ret-shipment"
              v-model="createForm.shipment_id"
              :disabled="creating || optionsLoading"
              class="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            >
              <option value="">-- Tidak terkait pengiriman tertentu --</option>
              <option v-for="s in shipments" :key="s.id" :value="s.id">
                {{ s.shipment_code }} - {{ s.destination }} ({{ s.book?.title || '-' }})
              </option>
            </select>
            <p v-if="createFieldErrors.shipment_id" class="mt-1 text-xs text-red-600">
              {{ createFieldErrors.shipment_id[0] }}
            </p>
          </div>

          <!-- Qty -->
          <div>
            <label for="ret-qty" class="block text-sm font-medium text-slate-700 mb-1">
              Jumlah Retur (Qty) <span class="text-red-500">*</span>
            </label>
            <input
              id="ret-qty"
              v-model.number="createForm.qty"
              type="number"
              min="1"
              required
              :disabled="creating"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="createFieldErrors.qty" class="mt-1 text-xs text-red-600">
              {{ createFieldErrors.qty[0] }}
            </p>
          </div>

          <!-- Jenis Masalah -->
          <div>
            <label for="ret-issue" class="block text-sm font-medium text-slate-700 mb-1">
              Jenis Masalah <span class="text-red-500">*</span>
            </label>
            <select
              id="ret-issue"
              v-model="createForm.issue_type"
              required
              :disabled="creating"
              class="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            >
              <option value="print_defect">Cacat Cetak</option>
              <option value="courier_damage">Rusak Ekspedisi</option>
              <option value="other">Lainnya</option>
            </select>
            <p v-if="createFieldErrors.issue_type" class="mt-1 text-xs text-red-600">
              {{ createFieldErrors.issue_type[0] }}
            </p>
          </div>

          <!-- Deskripsi -->
          <div class="sm:col-span-2">
            <label for="ret-description" class="block text-sm font-medium text-slate-700 mb-1">
              Deskripsi Masalah <span class="text-red-500">*</span>
            </label>
            <textarea
              id="ret-description"
              v-model="createForm.description"
              rows="3"
              required
              placeholder="Jelaskan detail kerusakan atau komplain..."
              :disabled="creating"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="createFieldErrors.description" class="mt-1 text-xs text-red-600">
              {{ createFieldErrors.description[0] }}
            </p>
          </div>

          <!-- Foto Bukti -->
          <div class="sm:col-span-2">
            <label class="block text-sm font-medium text-slate-700 mb-1">
              Foto Bukti (Opsional, maks. 2 MB)
            </label>

            <div
              v-if="!photoPreviewUrl"
              class="flex items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 px-4 py-5 hover:border-indigo-400 transition-colors"
            >
              <label
                for="ret-photo"
                class="flex flex-col items-center gap-1.5 cursor-pointer text-center"
              >
                <Upload class="h-6 w-6 text-slate-400" />
                <span class="text-xs font-medium text-indigo-600">Pilih file gambar</span>
                <span class="text-[11px] text-slate-400">JPG, PNG, atau WEBP (maks. 2 MB)</span>
                <input
                  id="ret-photo"
                  ref="fileInputRef"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  class="sr-only"
                  :disabled="creating"
                  @change="handleFileChange"
                />
              </label>
            </div>

            <div
              v-else
              class="relative rounded-2xl border border-slate-200 bg-slate-50 p-3 flex items-center gap-4"
            >
              <img
                :src="photoPreviewUrl"
                alt="Preview foto bukti"
                class="h-20 w-20 rounded-xl object-cover ring-1 ring-slate-200"
              />
              <div class="flex-1 min-w-0">
                <p class="text-xs font-medium text-slate-800 truncate">
                  {{ createForm.photo?.name }}
                </p>
                <p class="text-[11px] text-slate-500 mt-0.5">
                  {{ ((createForm.photo?.size || 0) / 1024).toFixed(1) }} KB
                </p>
              </div>
              <button
                type="button"
                @click="clearPhotoSelection"
                class="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
              >
                <Trash2 class="h-3.5 w-3.5" />
                <span>Hapus</span>
              </button>
            </div>

            <p v-if="photoSizeError" class="mt-1 text-xs text-red-600">
              {{ photoSizeError }}
            </p>
            <p v-if="createFieldErrors.photo" class="mt-1 text-xs text-red-600">
              {{ createFieldErrors.photo[0] }}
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
          form="create-return-form"
          :disabled="creating"
          class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
        >
          <Loader2 v-if="creating" class="h-4 w-4 animate-spin" />
          <span>{{ creating ? 'Mengunggah...' : 'Simpan Laporan' }}</span>
        </button>
      </template>
    </BaseModal>

    <!-- Modal Ubah Status Penggantian -->
    <BaseModal
      v-model="statusModalOpen"
      title="Ubah Status Penggantian Retur"
      :close-on-backdrop="!updatingStatus"
      max-width="max-w-md"
    >
      <form
        v-if="statusTarget"
        id="update-return-status-form"
        class="space-y-4"
        @submit.prevent="handleStatusSubmit"
      >
        <div class="rounded-xl bg-slate-50 p-3.5 text-sm ring-1 ring-slate-200/70">
          <p class="font-semibold text-slate-900">{{ statusTarget.book?.title || '-' }}</p>
          <p class="text-xs text-slate-500 mt-0.5">
            Qty Retur: <span class="font-semibold text-slate-800">{{ statusTarget.qty }} eks</span>
          </p>
        </div>

        <div
          v-if="statusError"
          role="alert"
          class="flex items-start gap-2.5 rounded-xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200"
        >
          <AlertCircle class="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
          <span>{{ statusError }}</span>
        </div>

        <div>
          <label for="ret-new-status" class="block text-sm font-medium text-slate-700 mb-1">
            Status Penggantian
          </label>
          <select
            id="ret-new-status"
            v-model="statusForm.replacement_status"
            :disabled="updatingStatus"
            class="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="open">Open</option>
            <option value="in_process">In Process</option>
            <option value="replaced">Replaced</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <div
          v-if="statusForm.replacement_status === 'replaced'"
          class="flex items-start gap-2.5 rounded-xl bg-emerald-50 p-3.5 text-xs text-emerald-800 ring-1 ring-emerald-200"
        >
          <Info class="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" />
          <span>
            Mengubah status menjadi <strong>Replaced</strong> akan otomatis menambahkan kembali
            <strong>{{ statusTarget.qty }} eks</strong> retur ke stok buku dan mencatat riwayat ke
            <code>stock_movements</code>.
          </span>
        </div>
      </form>

      <template #footer>
        <button
          type="button"
          :disabled="updatingStatus"
          @click="statusModalOpen = false"
          class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
        >
          Batal
        </button>
        <button
          type="submit"
          form="update-return-status-form"
          :disabled="updatingStatus"
          class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
        >
          <Loader2 v-if="updatingStatus" class="h-4 w-4 animate-spin" />
          <span>{{ updatingStatus ? 'Menyimpan...' : 'Simpan Status' }}</span>
        </button>
      </template>
    </BaseModal>

    <!-- Modal Detail Retur -->
    <BaseModal
      v-model="detailModalOpen"
      title="Detail Laporan Retur & Komplain"
      max-width="max-w-xl"
    >
      <div v-if="selectedReturn" class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <span
              class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1"
              :class="getIssueMeta(selectedReturn.issue_type).class"
            >
              {{ getIssueMeta(selectedReturn.issue_type).label }}
            </span>
            <span
              class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1"
              :class="getStatusMeta(selectedReturn.replacement_status).class"
            >
              {{ getStatusMeta(selectedReturn.replacement_status).label }}
            </span>
          </div>
          <span class="text-xs text-slate-500">
            {{ formatDateTime(selectedReturn.created_at) }}
          </span>
        </div>

        <div class="rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/70 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
          <div class="sm:col-span-2">
            <p class="text-xs text-slate-500">Buku</p>
            <p class="font-semibold text-slate-900">
              <span class="font-mono text-xs text-indigo-600 mr-1.5">{{ selectedReturn.book?.code }}</span>
              {{ selectedReturn.book?.title || '-' }}
            </p>
          </div>
          <div>
            <p class="text-xs text-slate-500">Kode Pengiriman</p>
            <p class="font-mono text-xs font-semibold text-slate-900">
              {{ selectedReturn.shipment?.shipment_code || '-' }}
            </p>
          </div>
          <div>
            <p class="text-xs text-slate-500">Jumlah Retur</p>
            <p class="font-bold text-slate-900">{{ selectedReturn.qty }} eksemplar</p>
          </div>
          <div class="sm:col-span-2">
            <p class="text-xs text-slate-500">Dicatat Oleh</p>
            <p class="font-medium text-slate-900">{{ selectedReturn.recorder?.name || '-' }}</p>
          </div>
          <div class="sm:col-span-2">
            <p class="text-xs text-slate-500">Deskripsi Masalah</p>
            <p class="mt-0.5 text-slate-700 leading-relaxed">{{ selectedReturn.description }}</p>
          </div>
        </div>

        <div v-if="selectedReturn.photo_url" class="space-y-2">
          <p class="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Foto Bukti
          </p>
          <button
            type="button"
            @click="openLightbox(selectedReturn.photo_url)"
            class="block overflow-hidden rounded-2xl ring-1 ring-slate-200 hover:ring-indigo-400 transition-all cursor-pointer"
          >
            <img
              :src="selectedReturn.photo_url"
              alt="Foto bukti retur"
              class="max-h-64 w-full object-contain bg-slate-100"
            />
          </button>
        </div>
        <div v-else class="flex items-center gap-2 text-xs text-slate-400">
          <ImageIcon class="h-4 w-4" />
          <span>Tidak ada foto bukti yang dilampirkan.</span>
        </div>
      </div>

      <template #footer>
        <button
          v-if="canUpdateStatus && selectedReturn"
          type="button"
          @click="openStatusModal(selectedReturn)"
          class="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer"
        >
          <RefreshCw class="h-4 w-4" />
          <span>Ubah Status</span>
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

    <!-- Modal Lightbox Foto -->
    <BaseModal
      v-model="lightboxOpen"
      title="Preview Foto Bukti"
      max-width="max-w-3xl"
    >
      <div class="flex items-center justify-center bg-slate-900/5 rounded-xl p-2">
        <img
          :src="lightboxUrl"
          alt="Preview ukuran penuh"
          class="max-h-[75vh] w-auto rounded-lg object-contain"
        />
      </div>
    </BaseModal>
  </div>
</template>
