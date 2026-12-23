<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  AlertCircle,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-vue-next'
import BaseModal from '../components/BaseModal.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import { useToast } from '../composables/useToast'
import { bookService } from '../services/bookService'
import { categoryService } from '../services/categoryService'
import { useAuthStore } from '../stores/auth'

const authStore = useAuthStore()
const toast = useToast()

const canManage = computed(() => authStore.hasRole('admin_isbn'))

// Data & Filters
const books = ref([])
const categories = ref([])
const loading = ref(true)
const fetchError = ref('')

const filters = reactive({
  search: '',
  category_id: '',
  print_type: '',
})

const pagination = reactive({
  current_page: 1,
  last_page: 1,
  total: 0,
})

// Form Modal State
const formModalOpen = ref(false)
const editingBook = ref(null)
const submitting = ref(false)
const formError = ref('')
const fieldErrors = ref({})

const form = reactive({
  category_id: '',
  code: '',
  title: '',
  author: '',
  isbn: '',
  pages: '',
  print_type: 'reguler',
  price: '',
  stock: 0,
  min_stock: 10,
  synopsis: '',
})

// Detail Modal State
const detailModalOpen = ref(false)
const detailLoading = ref(false)
const detailError = ref('')
const detailBook = ref(null)

// Delete Dialog State
const deleteModalOpen = ref(false)
const deletingBook = ref(null)
const deleting = ref(false)
const deleteError = ref('')

let searchTimer = null

const hasActiveFilters = computed(() =>
  Boolean(filters.search.trim() || filters.category_id || filters.print_type)
)

function getBookStock(book) {
  return Number(book?.stock ?? book?.current_stock ?? 0)
}

function isLowStock(book) {
  return getBookStock(book) <= Number(book?.min_stock ?? 0)
}

function formatRupiah(value) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0)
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

const movementBadgeMap = {
  in: { label: 'Masuk', class: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  out: { label: 'Keluar', class: 'bg-amber-50 text-amber-700 ring-amber-200' },
  archive: { label: 'Arsip', class: 'bg-sky-50 text-sky-700 ring-sky-200' },
  return: { label: 'Retur', class: 'bg-rose-50 text-rose-700 ring-rose-200' },
  adjustment: { label: 'Opname', class: 'bg-purple-50 text-purple-700 ring-purple-200' },
}

function getMovementBadge(type) {
  return (
    movementBadgeMap[type] || {
      label: type || '-',
      class: 'bg-slate-100 text-slate-700 ring-slate-200',
    }
  )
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

async function fetchCategories() {
  try {
    const res = await categoryService.getCategories()
    if (Array.isArray(res?.data)) {
      categories.value = res.data
    } else if (Array.isArray(res?.data?.data)) {
      categories.value = res.data.data
    } else {
      categories.value = []
    }
  } catch {
    categories.value = []
  }
}

async function fetchBooks(page = pagination.current_page) {
  loading.value = true
  fetchError.value = ''
  try {
    const params = { page }
    if (filters.search.trim()) params.search = filters.search.trim()
    if (filters.category_id) params.category_id = filters.category_id
    if (filters.print_type) params.print_type = filters.print_type

    const res = await bookService.getBooks(params)
    const parsed = parsePaginatedResponse(res)
    books.value = parsed.items
    pagination.current_page = parsed.meta.current_page
    pagination.last_page = parsed.meta.last_page
    pagination.total = parsed.meta.total
  } catch (err) {
    fetchError.value =
      err.response?.data?.message || 'Gagal memuat daftar buku.'
  } finally {
    loading.value = false
  }
}

watch(
  () => filters.search,
  () => {
    clearTimeout(searchTimer)
    searchTimer = setTimeout(() => {
      fetchBooks(1)
    }, 350)
  }
)

watch(
  () => [filters.category_id, filters.print_type],
  () => {
    fetchBooks(1)
  }
)

function resetFilters() {
  filters.search = ''
  filters.category_id = ''
  filters.print_type = ''
  fetchBooks(1)
}

function goToPage(page) {
  if (page < 1 || page > pagination.last_page || page === pagination.current_page) {
    return
  }
  fetchBooks(page)
}

function resetForm() {
  form.category_id = categories.value[0]?.id ?? ''
  form.code = ''
  form.title = ''
  form.author = ''
  form.isbn = ''
  form.pages = ''
  form.print_type = 'reguler'
  form.price = ''
  form.stock = 0
  form.min_stock = 10
  form.synopsis = ''
  formError.value = ''
  fieldErrors.value = {}
}

function openCreateModal() {
  editingBook.value = null
  resetForm()
  formModalOpen.value = true
}

function openEditModal(book) {
  editingBook.value = book
  form.category_id = book.category_id ?? book.category?.id ?? ''
  form.code = book.code || ''
  form.title = book.title || ''
  form.author = book.author || ''
  form.isbn = book.isbn || ''
  form.pages = book.pages ?? ''
  form.print_type = book.print_type || 'reguler'
  form.price = book.price ?? ''
  form.min_stock = book.min_stock ?? 10
  form.synopsis = book.synopsis || ''
  formError.value = ''
  fieldErrors.value = {}
  formModalOpen.value = true
}

async function handleSubmit() {
  submitting.value = true
  formError.value = ''
  fieldErrors.value = {}

  const payload = {
    category_id: form.category_id ? Number(form.category_id) : null,
    code: form.code.trim(),
    title: form.title.trim(),
    author: form.author.trim(),
    isbn: form.isbn.trim() || null,
    pages: form.pages !== '' && form.pages !== null ? Number(form.pages) : null,
    print_type: form.print_type,
    price: form.price !== '' && form.price !== null ? Number(form.price) : 0,
    min_stock: form.min_stock !== '' && form.min_stock !== null ? Number(form.min_stock) : 10,
    synopsis: form.synopsis.trim() || null,
  }

  if (!editingBook.value) {
    payload.stock = form.stock !== '' && form.stock !== null ? Number(form.stock) : 0
  }

  try {
    if (editingBook.value) {
      await bookService.updateBook(editingBook.value.id, payload)
      toast.success('Metadata buku berhasil diperbarui.')
    } else {
      await bookService.createBook(payload)
      toast.success('Buku baru berhasil ditambahkan.')
    }
    formModalOpen.value = false
    await fetchBooks(editingBook.value ? pagination.current_page : 1)
  } catch (err) {
    const resData = err.response?.data
    if (err.response?.status === 422 && resData?.errors) {
      fieldErrors.value = resData.errors
      formError.value = resData.message || 'Periksa kembali data yang dimasukkan.'
    } else {
      formError.value = resData?.message || 'Gagal menyimpan data buku.'
    }
  } finally {
    submitting.value = false
  }
}

async function openDetailModal(book) {
  detailBook.value = book
  detailError.value = ''
  detailLoading.value = true
  detailModalOpen.value = true

  try {
    const res = await bookService.getBook(book.id)
    detailBook.value = res?.data || book
  } catch (err) {
    detailError.value =
      err.response?.data?.message || 'Gagal memuat detail lengkap buku.'
  } finally {
    detailLoading.value = false
  }
}

function openDeleteDialog(book) {
  deletingBook.value = book
  deleteError.value = ''
  deleteModalOpen.value = true
}

async function handleDelete() {
  if (!deletingBook.value) return
  deleting.value = true
  deleteError.value = ''

  try {
    await bookService.deleteBook(deletingBook.value.id)
    deleteModalOpen.value = false
    deletingBook.value = null
    toast.success('Buku berhasil dihapus.')
    const targetPage =
      books.value.length === 1 && pagination.current_page > 1
        ? pagination.current_page - 1
        : pagination.current_page
    await fetchBooks(targetPage)
  } catch (err) {
    deleteError.value =
      err.response?.data?.message || 'Buku tidak dapat dihapus.'
  } finally {
    deleting.value = false
  }
}

onMounted(() => {
  fetchCategories()
  fetchBooks(1)
})

onBeforeUnmount(() => {
  clearTimeout(searchTimer)
})
</script>

<template>
  <div class="space-y-5">
    <!-- Filter & Action Toolbar -->
    <div class="rounded-2xl bg-white p-4 sm:p-5 shadow-xs ring-1 ring-slate-200 space-y-4">
      <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-1 lg:items-center gap-3">
          <!-- Search -->
          <div class="relative sm:col-span-2 lg:flex-1 lg:max-w-xs">
            <Search class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              v-model="filters.search"
              type="text"
              placeholder="Cari judul, kode, ISBN, penulis..."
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

          <!-- Category Filter -->
          <select
            v-model="filters.category_id"
            aria-label="Filter kategori"
            class="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">Semua Kategori</option>
            <option v-for="cat in categories" :key="cat.id" :value="cat.id">
              {{ cat.name }}
            </option>
          </select>

          <!-- Print Type Filter -->
          <select
            v-model="filters.print_type"
            aria-label="Filter tipe cetak"
            class="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">Semua Tipe Cetak</option>
            <option value="reguler">Reguler</option>
            <option value="pod">Print on Demand (POD)</option>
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
          v-if="canManage"
          type="button"
          @click="openCreateModal"
          class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors cursor-pointer shrink-0"
        >
          <Plus class="h-4 w-4" />
          <span>Tambah Buku</span>
        </button>
      </div>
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
        @click="fetchBooks(pagination.current_page)"
        class="font-semibold underline hover:text-red-800 cursor-pointer"
      >
        Coba lagi
      </button>
    </div>

    <!-- Books Table Card -->
    <div class="rounded-2xl bg-white shadow-xs ring-1 ring-slate-200 overflow-hidden">
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-slate-200 text-left text-sm">
          <thead class="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" class="px-5 py-3.5">Kode & Judul</th>
              <th scope="col" class="px-5 py-3.5">Kategori</th>
              <th scope="col" class="px-5 py-3.5">ISBN</th>
              <th scope="col" class="px-5 py-3.5">Tipe</th>
              <th scope="col" class="px-5 py-3.5">Harga</th>
              <th scope="col" class="px-5 py-3.5">Stok</th>
              <th scope="col" class="px-5 py-3.5 text-right">Aksi</th>
            </tr>
          </thead>

          <tbody v-if="loading" class="divide-y divide-slate-100">
            <tr v-for="n in 6" :key="n" class="animate-pulse">
              <td class="px-5 py-4">
                <div class="h-4 w-48 rounded bg-slate-200" />
                <div class="mt-1.5 h-3 w-32 rounded bg-slate-100" />
              </td>
              <td class="px-5 py-4"><div class="h-4 w-28 rounded bg-slate-100" /></td>
              <td class="px-5 py-4"><div class="h-4 w-28 rounded bg-slate-100" /></td>
              <td class="px-5 py-4"><div class="h-5 w-16 rounded-full bg-slate-100" /></td>
              <td class="px-5 py-4"><div class="h-4 w-24 rounded bg-slate-100" /></td>
              <td class="px-5 py-4"><div class="h-5 w-16 rounded bg-slate-100" /></td>
              <td class="px-5 py-4 text-right"><div class="ml-auto h-7 w-24 rounded bg-slate-100" /></td>
            </tr>
          </tbody>

          <tbody v-else-if="books.length === 0">
            <tr>
              <td colspan="7" class="px-6 py-12 text-center">
                <div class="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <BookOpen class="h-6 w-6" />
                </div>
                <p class="mt-3 text-sm font-semibold text-slate-900">
                  {{ hasActiveFilters ? 'Buku tidak ditemukan' : 'Belum ada data buku' }}
                </p>
                <p class="mt-1 text-xs text-slate-500">
                  {{
                    hasActiveFilters
                      ? 'Coba sesuaikan filter atau kata kunci pencarian.'
                      : 'Tambahkan judul buku baru untuk memulai katalog.'
                  }}
                </p>
              </td>
            </tr>
          </tbody>

          <tbody v-else class="divide-y divide-slate-100">
            <tr
              v-for="book in books"
              :key="book.id"
              class="hover:bg-slate-50/70 transition-colors"
            >
              <td class="px-5 py-4 max-w-xs">
                <div class="flex items-center gap-2">
                  <span class="font-mono text-xs font-semibold text-indigo-600">
                    {{ book.code }}
                  </span>
                </div>
                <p class="font-semibold text-slate-900 truncate">{{ book.title }}</p>
                <p class="text-xs text-slate-500 truncate">{{ book.author }}</p>
              </td>

              <td class="px-5 py-4 text-slate-700 whitespace-nowrap">
                {{ book.category?.name || '-' }}
              </td>

              <td class="px-5 py-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                {{ book.isbn || '-' }}
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <span
                  class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ring-1"
                  :class="
                    book.print_type === 'pod'
                      ? 'bg-purple-50 text-purple-700 ring-purple-200'
                      : 'bg-sky-50 text-sky-700 ring-sky-200'
                  "
                >
                  {{ book.print_type }}
                </span>
              </td>

              <td class="px-5 py-4 font-medium text-slate-900 whitespace-nowrap tabular-nums">
                {{ formatRupiah(book.price) }}
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <div class="flex items-center gap-2">
                  <span
                    class="font-bold tabular-nums"
                    :class="isLowStock(book) ? 'text-rose-600' : 'text-slate-900'"
                  >
                    {{ getBookStock(book) }}
                  </span>
                  <span
                    v-if="isLowStock(book)"
                    class="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200"
                  >
                    Menipis
                  </span>
                </div>
              </td>

              <td class="px-5 py-4 text-right whitespace-nowrap">
                <div class="inline-flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    @click="openDetailModal(book)"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-600 transition-colors cursor-pointer"
                  >
                    <Eye class="h-3.5 w-3.5" />
                    <span>Detail</span>
                  </button>

                  <button
                    v-if="canManage"
                    type="button"
                    @click="openEditModal(book)"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-600 transition-colors cursor-pointer"
                  >
                    <Pencil class="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>

                  <button
                    v-if="canManage"
                    type="button"
                    @click="openDeleteDialog(book)"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 transition-colors cursor-pointer"
                  >
                    <Trash2 class="h-3.5 w-3.5" />
                    <span>Hapus</span>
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
          Total <span class="font-semibold text-slate-900">{{ pagination.total }}</span> buku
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

    <!-- Modal Form Tambah / Edit Buku -->
    <BaseModal
      v-model="formModalOpen"
      :title="editingBook ? 'Edit Metadata Buku' : 'Tambah Buku Baru'"
      :close-on-backdrop="!submitting"
      max-width="max-w-2xl"
    >
      <form id="book-form" class="space-y-4" @submit.prevent="handleSubmit">
        <div
          v-if="formError"
          role="alert"
          class="flex items-start gap-2.5 rounded-xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200"
        >
          <AlertCircle class="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
          <span>{{ formError }}</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <!-- Kode Buku -->
          <div>
            <label for="book-code" class="block text-sm font-medium text-slate-700 mb-1">
              Kode Buku <span class="text-red-500">*</span>
            </label>
            <input
              id="book-code"
              v-model="form.code"
              type="text"
              required
              placeholder="Contoh: BK-0001"
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.code" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.code[0] }}
            </p>
          </div>

          <!-- Kategori -->
          <div>
            <label for="book-category" class="block text-sm font-medium text-slate-700 mb-1">
              Kategori <span class="text-red-500">*</span>
            </label>
            <select
              id="book-category"
              v-model="form.category_id"
              required
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            >
              <option value="" disabled>Pilih kategori</option>
              <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                {{ cat.name }}
              </option>
            </select>
            <p v-if="fieldErrors.category_id" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.category_id[0] }}
            </p>
          </div>

          <!-- Judul -->
          <div class="sm:col-span-2">
            <label for="book-title" class="block text-sm font-medium text-slate-700 mb-1">
              Judul Buku <span class="text-red-500">*</span>
            </label>
            <input
              id="book-title"
              v-model="form.title"
              type="text"
              required
              placeholder="Masukkan judul lengkap buku"
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.title" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.title[0] }}
            </p>
          </div>

          <!-- Penulis -->
          <div>
            <label for="book-author" class="block text-sm font-medium text-slate-700 mb-1">
              Penulis <span class="text-red-500">*</span>
            </label>
            <input
              id="book-author"
              v-model="form.author"
              type="text"
              required
              placeholder="Nama penulis"
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.author" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.author[0] }}
            </p>
          </div>

          <!-- ISBN -->
          <div>
            <label for="book-isbn" class="block text-sm font-medium text-slate-700 mb-1">
              ISBN
            </label>
            <input
              id="book-isbn"
              v-model="form.isbn"
              type="text"
              placeholder="Contoh: 978-602-1234-01-1"
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.isbn" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.isbn[0] }}
            </p>
          </div>

          <!-- Tipe Cetak -->
          <div>
            <label for="book-print-type" class="block text-sm font-medium text-slate-700 mb-1">
              Tipe Cetak <span class="text-red-500">*</span>
            </label>
            <select
              id="book-print-type"
              v-model="form.print_type"
              required
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            >
              <option value="reguler">Reguler</option>
              <option value="pod">Print on Demand (POD)</option>
            </select>
            <p v-if="fieldErrors.print_type" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.print_type[0] }}
            </p>
          </div>

          <!-- Jumlah Halaman -->
          <div>
            <label for="book-pages" class="block text-sm font-medium text-slate-700 mb-1">
              Jumlah Halaman
            </label>
            <input
              id="book-pages"
              v-model="form.pages"
              type="number"
              min="1"
              placeholder="Contoh: 240"
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.pages" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.pages[0] }}
            </p>
          </div>

          <!-- Harga -->
          <div>
            <label for="book-price" class="block text-sm font-medium text-slate-700 mb-1">
              Harga (Rp) <span class="text-red-500">*</span>
            </label>
            <input
              id="book-price"
              v-model="form.price"
              type="number"
              min="0"
              required
              placeholder="Contoh: 95000"
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.price" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.price[0] }}
            </p>
          </div>

          <!-- Batas Stok Minimum -->
          <div>
            <label for="book-min-stock" class="block text-sm font-medium text-slate-700 mb-1">
              Batas Stok Minimum
            </label>
            <input
              id="book-min-stock"
              v-model="form.min_stock"
              type="number"
              min="0"
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.min_stock" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.min_stock[0] }}
            </p>
          </div>

          <!-- Stok Awal (hanya saat Tambah Buku Baru) -->
          <div v-if="!editingBook">
            <label for="book-stock" class="block text-sm font-medium text-slate-700 mb-1">
              Stok Awal
            </label>
            <input
              id="book-stock"
              v-model="form.stock"
              type="number"
              min="0"
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.stock" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.stock[0] }}
            </p>
          </div>

          <!-- Sinopsis -->
          <div class="sm:col-span-2">
            <label for="book-synopsis" class="block text-sm font-medium text-slate-700 mb-1">
              Sinopsis
            </label>
            <textarea
              id="book-synopsis"
              v-model="form.synopsis"
              rows="3"
              placeholder="Ringkasan isi buku (opsional)"
              :disabled="submitting"
              class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
            />
            <p v-if="fieldErrors.synopsis" class="mt-1 text-xs text-red-600">
              {{ fieldErrors.synopsis[0] }}
            </p>
          </div>
        </div>
      </form>

      <template #footer>
        <button
          type="button"
          :disabled="submitting"
          @click="formModalOpen = false"
          class="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-50"
        >
          Batal
        </button>
        <button
          type="submit"
          form="book-form"
          :disabled="submitting"
          class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
        >
          <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
          <span>{{ submitting ? 'Menyimpan...' : 'Simpan' }}</span>
        </button>
      </template>
    </BaseModal>

    <!-- Modal Detail Buku -->
    <BaseModal
      v-model="detailModalOpen"
      title="Detail Buku"
      max-width="max-w-3xl"
    >
      <div v-if="detailLoading" class="py-10 flex items-center justify-center gap-2 text-sm text-slate-500">
        <Loader2 class="h-5 w-5 animate-spin text-indigo-600" />
        <span>Memuat detail buku...</span>
      </div>

      <div v-else-if="detailBook" class="space-y-6">
        <div
          v-if="detailError"
          class="rounded-xl bg-amber-50 p-3 text-xs text-amber-800 ring-1 ring-amber-200"
        >
          {{ detailError }}
        </div>

        <!-- Metadata Summary -->
        <div class="space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <span class="font-mono text-xs font-semibold text-indigo-700 bg-indigo-50 px-2.5 py-1 rounded-lg ring-1 ring-indigo-200">
              {{ detailBook.code }}
            </span>
            <span
              class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ring-1"
              :class="
                detailBook.print_type === 'pod'
                  ? 'bg-purple-50 text-purple-700 ring-purple-200'
                  : 'bg-sky-50 text-sky-700 ring-sky-200'
              "
            >
              {{ detailBook.print_type }}
            </span>
            <span
              v-if="isLowStock(detailBook)"
              class="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700 ring-1 ring-amber-200"
            >
              Stok Menipis
            </span>
          </div>

          <div>
            <h4 class="text-lg font-bold text-slate-900">{{ detailBook.title }}</h4>
            <p class="text-sm text-slate-500">Oleh {{ detailBook.author }}</p>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
            <div class="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
              <p class="text-[11px] font-medium text-slate-500">Kategori</p>
              <p class="mt-0.5 text-sm font-semibold text-slate-900">
                {{ detailBook.category?.name || '-' }}
              </p>
            </div>
            <div class="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
              <p class="text-[11px] font-medium text-slate-500">ISBN</p>
              <p class="mt-0.5 text-xs font-mono font-semibold text-slate-900">
                {{ detailBook.isbn || '-' }}
              </p>
            </div>
            <div class="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
              <p class="text-[11px] font-medium text-slate-500">Harga</p>
              <p class="mt-0.5 text-sm font-semibold text-slate-900">
                {{ formatRupiah(detailBook.price) }}
              </p>
            </div>
            <div class="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
              <p class="text-[11px] font-medium text-slate-500">Stok / Min. Stok</p>
              <p class="mt-0.5 text-sm font-bold" :class="isLowStock(detailBook) ? 'text-rose-600' : 'text-slate-900'">
                {{ getBookStock(detailBook) }}
                <span class="text-xs font-normal text-slate-500">/ {{ detailBook.min_stock ?? 0 }}</span>
              </p>
            </div>
          </div>

          <div v-if="detailBook.pages || detailBook.synopsis" class="rounded-xl bg-slate-50 p-4 ring-1 ring-slate-200/70 space-y-2 text-sm">
            <p v-if="detailBook.pages" class="text-slate-600">
              <span class="font-medium text-slate-800">Jumlah Halaman:</span> {{ detailBook.pages }} halaman
            </p>
            <div v-if="detailBook.synopsis">
              <p class="font-medium text-slate-800">Sinopsis:</p>
              <p class="mt-0.5 text-slate-600 leading-relaxed">{{ detailBook.synopsis }}</p>
            </div>
          </div>
        </div>

        <!-- 10 Riwayat Mutasi Stok Terakhir -->
        <div>
          <h5 class="text-sm font-bold text-slate-900 mb-3">
            10 Riwayat Mutasi Stok Terakhir
          </h5>

          <div
            v-if="!detailBook.stock_movements || detailBook.stock_movements.length === 0"
            class="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500"
          >
            Belum ada riwayat mutasi stok untuk buku ini.
          </div>

          <div v-else class="overflow-x-auto rounded-xl ring-1 ring-slate-200">
            <table class="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead class="bg-slate-50 font-semibold uppercase text-slate-500">
                <tr>
                  <th class="px-4 py-2.5">Tanggal</th>
                  <th class="px-4 py-2.5">Tipe</th>
                  <th class="px-4 py-2.5">Perubahan</th>
                  <th class="px-4 py-2.5">Oleh</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-100 bg-white">
                <tr
                  v-for="move in detailBook.stock_movements.slice(0, 10)"
                  :key="move.id"
                >
                  <td class="px-4 py-2.5 text-slate-600 whitespace-nowrap">
                    {{ formatDateTime(move.created_at) }}
                  </td>
                  <td class="px-4 py-2.5 whitespace-nowrap">
                    <span
                      class="inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1"
                      :class="getMovementBadge(move.type).class"
                    >
                      {{ getMovementBadge(move.type).label }}
                    </span>
                  </td>
                  <td
                    class="px-4 py-2.5 font-bold tabular-nums whitespace-nowrap"
                    :class="move.qty_change >= 0 ? 'text-emerald-600' : 'text-rose-600'"
                  >
                    {{ move.qty_change > 0 ? `+${move.qty_change}` : move.qty_change }}
                  </td>
                  <td class="px-4 py-2.5 text-slate-700">
                    {{ move.user?.name || '-' }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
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

    <!-- Confirm Delete Dialog -->
    <ConfirmDialog
      v-model="deleteModalOpen"
      title="Hapus Master Buku"
      :message="`Apakah Anda yakin ingin menghapus buku '${deletingBook?.title || ''}' (${deletingBook?.code || ''})?`"
      :loading="deleting"
      :error="deleteError"
      @confirm="handleDelete"
    />
  </div>
</template>
