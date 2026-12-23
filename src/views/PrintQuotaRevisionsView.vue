<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardEdit,
  Loader2,
  Plus,
  RotateCcw,
  X,
} from 'lucide-vue-next'
import BaseModal from '../components/BaseModal.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import { useToast } from '../composables/useToast'
import { bookService } from '../services/bookService'
import { printQuotaRevisionService } from '../services/printQuotaRevisionService'
import { useAuthStore } from '../stores/auth'

const authStore = useAuthStore()
const toast = useToast()

const canCreate = computed(() =>
  authStore.hasRole('admin_isbn', 'admin_operasional')
)
const canApprove = computed(() =>
  authStore.hasRole('manajemen', 'admin_operasional')
)

// Data & Filters
const revisions = ref([])
const books = ref([])
const loading = ref(true)
const booksLoading = ref(false)
const fetchError = ref('')

const filters = reactive({
  status: '',
  book_id: '',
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

const createForm = reactive({
  book_id: '',
  additional_qty: 1,
  reason: '',
})

// Approve / Reject Confirm Dialog State
const decisionModalOpen = ref(false)
const decisionTarget = ref(null)
const decisionType = ref('approved') // 'approved' | 'rejected'
const processingDecision = ref(false)
const decisionError = ref('')

const hasActiveFilters = computed(() =>
  Boolean(filters.status || filters.book_id)
)

const statusMap = {
  pending: {
    label: 'Pending',
    class: 'bg-amber-50 text-amber-700 ring-amber-200',
  },
  approved: {
    label: 'Approved',
    class: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  },
  rejected: {
    label: 'Rejected',
    class: 'bg-rose-50 text-rose-700 ring-rose-200',
  },
}

function getStatusMeta(status) {
  return statusMap[status] || { label: status || '-', class: 'bg-slate-100 text-slate-700 ring-slate-200' }
}

function formatDate(iso) {
  if (!iso) return '-'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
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

async function fetchBooksList() {
  booksLoading.value = true
  try {
    const res = await bookService.getBooks({ per_page: 100 })
    books.value = parsePaginatedResponse(res).items
  } catch {
    books.value = []
  } finally {
    booksLoading.value = false
  }
}

async function fetchRevisions(page = pagination.current_page) {
  loading.value = true
  fetchError.value = ''
  try {
    const params = { page }
    if (filters.status) params.status = filters.status
    if (filters.book_id) params.book_id = filters.book_id

    const res = await printQuotaRevisionService.getRevisions(params)
    const parsed = parsePaginatedResponse(res)
    revisions.value = parsed.items
    pagination.current_page = parsed.meta.current_page
    pagination.last_page = parsed.meta.last_page
    pagination.total = parsed.meta.total
  } catch (err) {
    fetchError.value =
      err.response?.data?.message || 'Gagal memuat daftar revisi kuota cetak.'
  } finally {
    loading.value = false
  }
}

watch(
  () => [filters.status, filters.book_id],
  () => {
    fetchRevisions(1)
  }
)

function resetFilters() {
  filters.status = ''
  filters.book_id = ''
  fetchRevisions(1)
}

function goToPage(page) {
  if (page < 1 || page > pagination.last_page || page === pagination.current_page) {
    return
  }
  fetchRevisions(page)
}

function openCreateModal() {
  createForm.book_id = books.value[0]?.id ?? ''
  createForm.additional_qty = 1
  createForm.reason = ''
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
    additional_qty: Number(createForm.additional_qty),
    reason: createForm.reason.trim(),
  }

  try {
    await printQuotaRevisionService.createRevision(payload)
    createModalOpen.value = false
    toast.success('Pengajuan revisi kuota cetak berhasil dibuat.')
    await fetchRevisions(1)
  } catch (err) {
    const resData = err.response?.data
    if (err.response?.status === 422 && resData?.errors) {
      createFieldErrors.value = resData.errors
      createError.value = resData.message || 'Periksa kembali data yang dimasukkan.'
    } else {
      createError.value = resData?.message || 'Gagal mengajukan revisi kuota.'
    }
  } finally {
    creating.value = false
  }
}

function openDecisionDialog(revision, type) {
  decisionTarget.value = revision
  decisionType.value = type
  decisionError.value = ''
  decisionModalOpen.value = true
}

const decisionTitle = computed(() =>
  decisionType.value === 'approved'
    ? 'Setujui Revisi Kuota Cetak'
    : 'Tolak Revisi Kuota Cetak'
)

const decisionMessage = computed(() => {
  const item = decisionTarget.value
  if (!item) return ''
  const actionLabel = decisionType.value === 'approved' ? 'menyetujui' : 'menolak'
  return `Apakah Anda yakin ingin ${actionLabel} pengajuan tambahan kuota cetak +${item.additional_qty} eks untuk buku "${item.book?.title || '-'}"?`
})

async function handleDecisionConfirm() {
  if (!decisionTarget.value) return
  processingDecision.value = true
  decisionError.value = ''

  try {
    await printQuotaRevisionService.updateRevisionStatus(decisionTarget.value.id, {
      status: decisionType.value,
    })
    decisionModalOpen.value = false
    decisionTarget.value = null
    toast.success(
      decisionType.value === 'approved'
        ? 'Revisi kuota cetak disetujui.'
        : 'Revisi kuota cetak ditolak.'
    )
    await fetchRevisions(pagination.current_page)
  } catch (err) {
    decisionError.value =
      err.response?.data?.message || 'Gagal memproses status revisi kuota.'
  } finally {
    processingDecision.value = false
  }
}

onMounted(() => {
  fetchBooksList()
  fetchRevisions(1)
})
</script>

<template>
  <div class="space-y-5">
    <!-- Filter & Action Toolbar -->
    <div class="rounded-2xl bg-white p-4 sm:p-5 shadow-xs ring-1 ring-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-1 lg:items-center gap-3">
        <!-- Status Filter -->
        <select
          v-model="filters.status"
          aria-label="Filter status revisi"
          class="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">Semua Status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>

        <!-- Book Filter -->
        <select
          v-model="filters.book_id"
          aria-label="Filter buku"
          class="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-700 lg:max-w-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        >
          <option value="">Semua Buku</option>
          <option v-for="b in books" :key="b.id" :value="b.id">
            {{ b.code }} - {{ b.title }}
          </option>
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
        <span>Ajukan Revisi</span>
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
        @click="fetchRevisions(pagination.current_page)"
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
              <th scope="col" class="px-5 py-3.5">Buku</th>
              <th scope="col" class="px-5 py-3.5">Tambahan Kuota</th>
              <th scope="col" class="px-5 py-3.5">Alasan</th>
              <th scope="col" class="px-5 py-3.5">Diajukan Oleh</th>
              <th scope="col" class="px-5 py-3.5">Status</th>
              <th v-if="canApprove" scope="col" class="px-5 py-3.5 text-right">Aksi</th>
            </tr>
          </thead>

          <tbody v-if="loading" class="divide-y divide-slate-100">
            <tr v-for="n in 6" :key="n" class="animate-pulse">
              <td class="px-5 py-4">
                <div class="h-4 w-44 rounded bg-slate-200" />
                <div class="mt-1.5 h-3 w-20 rounded bg-slate-100" />
              </td>
              <td class="px-5 py-4"><div class="h-5 w-20 rounded-full bg-slate-100" /></td>
              <td class="px-5 py-4"><div class="h-4 w-52 rounded bg-slate-100" /></td>
              <td class="px-5 py-4">
                <div class="h-4 w-28 rounded bg-slate-100" />
                <div class="mt-1.5 h-3 w-20 rounded bg-slate-100" />
              </td>
              <td class="px-5 py-4"><div class="h-5 w-20 rounded-full bg-slate-100" /></td>
              <td v-if="canApprove" class="px-5 py-4 text-right">
                <div class="ml-auto h-7 w-28 rounded bg-slate-100" />
              </td>
            </tr>
          </tbody>

          <tbody v-else-if="revisions.length === 0">
            <tr>
              <td :colspan="canApprove ? 6 : 5" class="px-6 py-12 text-center">
                <div class="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <ClipboardEdit class="h-6 w-6" />
                </div>
                <p class="mt-3 text-sm font-semibold text-slate-900">
                  {{ hasActiveFilters ? 'Revisi kuota tidak ditemukan' : 'Belum ada pengajuan revisi kuota' }}
                </p>
                <p class="mt-1 text-xs text-slate-500">
                  {{
                    hasActiveFilters
                      ? 'Coba ubah filter status atau buku.'
                      : 'Pengajuan tambahan kuota cetak akan tampil di sini.'
                  }}
                </p>
              </td>
            </tr>
          </tbody>

          <tbody v-else class="divide-y divide-slate-100">
            <tr
              v-for="item in revisions"
              :key="item.id"
              class="hover:bg-slate-50/70 transition-colors"
            >
              <td class="px-5 py-4 max-w-xs">
                <p class="font-mono text-xs font-semibold text-indigo-600">
                  {{ item.book?.code || '-' }}
                </p>
                <p class="font-semibold text-slate-900 truncate">
                  {{ item.book?.title || '-' }}
                </p>
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <span class="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200 tabular-nums">
                  +{{ item.additional_qty }} eks
                </span>
              </td>

              <td class="px-5 py-4 max-w-sm">
                <p class="text-xs text-slate-700 leading-relaxed">
                  {{ item.reason }}
                </p>
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <p class="text-sm font-medium text-slate-900">
                  {{ item.requester?.name || '-' }}
                </p>
                <p class="text-xs text-slate-500">
                  {{ formatDate(item.created_at) }}
                </p>
              </td>

              <td class="px-5 py-4 whitespace-nowrap">
                <span
                  class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1"
                  :class="getStatusMeta(item.status).class"
                >
                  {{ getStatusMeta(item.status).label }}
                </span>
              </td>

              <td v-if="canApprove" class="px-5 py-4 text-right whitespace-nowrap">
                <div v-if="item.status === 'pending'" class="inline-flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    @click="openDecisionDialog(item, 'approved')"
                    class="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                  >
                    <Check class="h-3.5 w-3.5" />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    @click="openDecisionDialog(item, 'rejected')"
                    class="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <X class="h-3.5 w-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
                <span v-else class="text-xs text-slate-400">Sudah diproses</span>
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
          Total <span class="font-semibold text-slate-900">{{ pagination.total }}</span> pengajuan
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

    <!-- Modal Form Ajukan Revisi -->
    <BaseModal
      v-model="createModalOpen"
      title="Ajukan Revisi Kuota Cetak"
      :close-on-backdrop="!creating"
      max-width="max-w-lg"
    >
      <form id="create-revision-form" class="space-y-4" @submit.prevent="handleCreateSubmit">
        <div
          v-if="createError"
          role="alert"
          class="flex items-start gap-2.5 rounded-xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200"
        >
          <AlertCircle class="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
          <span>{{ createError }}</span>
        </div>

        <div>
          <label for="rev-book" class="block text-sm font-medium text-slate-700 mb-1">
            Buku <span class="text-red-500">*</span>
          </label>
          <select
            id="rev-book"
            v-model="createForm.book_id"
            required
            :disabled="creating || booksLoading"
            class="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
          >
            <option value="" disabled>
              {{ booksLoading ? 'Memuat daftar buku...' : 'Pilih judul buku' }}
            </option>
            <option v-for="b in books" :key="b.id" :value="b.id">
              {{ b.code }} - {{ b.title }}
            </option>
          </select>
          <p v-if="createFieldErrors.book_id" class="mt-1 text-xs text-red-600">
            {{ createFieldErrors.book_id[0] }}
          </p>
        </div>

        <div>
          <label for="rev-qty" class="block text-sm font-medium text-slate-700 mb-1">
            Tambahan Kuota (Eksemplar) <span class="text-red-500">*</span>
          </label>
          <input
            id="rev-qty"
            v-model.number="createForm.additional_qty"
            type="number"
            min="1"
            required
            :disabled="creating"
            class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
          />
          <p v-if="createFieldErrors.additional_qty" class="mt-1 text-xs text-red-600">
            {{ createFieldErrors.additional_qty[0] }}
          </p>
        </div>

        <div>
          <div class="flex items-center justify-between mb-1">
            <label for="rev-reason" class="block text-sm font-medium text-slate-700">
              Alasan Pengajuan <span class="text-red-500">*</span>
            </label>
            <span class="text-[11px] text-slate-400">
              {{ createForm.reason.length }}/255
            </span>
          </div>
          <textarea
            id="rev-reason"
            v-model="createForm.reason"
            rows="3"
            maxlength="255"
            required
            placeholder="Contoh: Tambahan permintaan pre-order dari penulis"
            :disabled="creating"
            class="block w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
          />
          <p v-if="createFieldErrors.reason" class="mt-1 text-xs text-red-600">
            {{ createFieldErrors.reason[0] }}
          </p>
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
          form="create-revision-form"
          :disabled="creating"
          class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
        >
          <Loader2 v-if="creating" class="h-4 w-4 animate-spin" />
          <span>{{ creating ? 'Mengajukan...' : 'Ajukan Revisi' }}</span>
        </button>
      </template>
    </BaseModal>

    <!-- Confirm Approve / Reject Dialog -->
    <ConfirmDialog
      v-model="decisionModalOpen"
      :variant="decisionType === 'approved' ? 'primary' : 'danger'"
      :title="decisionTitle"
      :message="decisionMessage"
      :confirm-text="decisionType === 'approved' ? 'Approve' : 'Reject'"
      loading-text="Memproses..."
      :loading="processingDecision"
      :error="decisionError"
      @confirm="handleDecisionConfirm"
    />
  </div>
</template>
