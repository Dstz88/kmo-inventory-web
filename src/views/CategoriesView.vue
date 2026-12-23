<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import {
  AlertCircle,
  Loader2,
  Pencil,
  Plus,
  Search,
  Tags,
  Trash2,
  X,
} from 'lucide-vue-next'
import BaseModal from '../components/BaseModal.vue'
import ConfirmDialog from '../components/ConfirmDialog.vue'
import { useToast } from '../composables/useToast'
import { categoryService } from '../services/categoryService'
import { useAuthStore } from '../stores/auth'

const authStore = useAuthStore()
const toast = useToast()

const canManage = computed(() =>
  authStore.hasRole('admin_isbn', 'admin_operasional')
)

const categories = ref([])
const loading = ref(true)
const fetchError = ref('')
const searchQuery = ref('')

// Modal form state
const formModalOpen = ref(false)
const editingCategory = ref(null)
const submitting = ref(false)
const formError = ref('')
const fieldErrors = ref({})
const form = reactive({
  name: '',
})

// Delete dialog state
const deleteModalOpen = ref(false)
const deletingCategory = ref(null)
const deleting = ref(false)
const deleteError = ref('')

let searchTimer = null

function extractList(response) {
  if (Array.isArray(response?.data)) return response.data
  if (Array.isArray(response?.data?.data)) return response.data.data
  return []
}

async function fetchCategories() {
  loading.value = true
  fetchError.value = ''
  try {
    const params = {}
    if (searchQuery.value.trim()) {
      params.search = searchQuery.value.trim()
    }
    const res = await categoryService.getCategories(params)
    categories.value = extractList(res)
  } catch (err) {
    fetchError.value =
      err.response?.data?.message || 'Gagal memuat daftar kategori.'
  } finally {
    loading.value = false
  }
}

watch(searchQuery, () => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    fetchCategories()
  }, 350)
})

function openCreateModal() {
  editingCategory.value = null
  form.name = ''
  formError.value = ''
  fieldErrors.value = {}
  formModalOpen.value = true
}

function openEditModal(category) {
  editingCategory.value = category
  form.name = category.name || ''
  formError.value = ''
  fieldErrors.value = {}
  formModalOpen.value = true
}

async function handleSubmit() {
  submitting.value = true
  formError.value = ''
  fieldErrors.value = {}

  const payload = { name: form.name.trim() }

  try {
    if (editingCategory.value) {
      await categoryService.updateCategory(editingCategory.value.id, payload)
      toast.success('Kategori berhasil diperbarui.')
    } else {
      await categoryService.createCategory(payload)
      toast.success('Kategori baru berhasil ditambahkan.')
    }
    formModalOpen.value = false
    await fetchCategories()
  } catch (err) {
    const resData = err.response?.data
    if (err.response?.status === 422 && resData?.errors) {
      fieldErrors.value = resData.errors
      formError.value = resData.message || 'Periksa kembali data yang dimasukkan.'
    } else {
      formError.value = resData?.message || 'Gagal menyimpan kategori.'
    }
  } finally {
    submitting.value = false
  }
}

function openDeleteDialog(category) {
  deletingCategory.value = category
  deleteError.value = ''
  deleteModalOpen.value = true
}

async function handleDelete() {
  if (!deletingCategory.value) return
  deleting.value = true
  deleteError.value = ''

  try {
    await categoryService.deleteCategory(deletingCategory.value.id)
    deleteModalOpen.value = false
    deletingCategory.value = null
    toast.success('Kategori berhasil dihapus.')
    await fetchCategories()
  } catch (err) {
    deleteError.value =
      err.response?.data?.message || 'Kategori gagal dihapus.'
  } finally {
    deleting.value = false
  }
}

onMounted(() => {
  fetchCategories()
})

onBeforeUnmount(() => {
  clearTimeout(searchTimer)
})
</script>

<template>
  <div class="space-y-5">
    <!-- Top Action Bar -->
    <div class="rounded-2xl bg-white p-4 sm:p-5 shadow-xs ring-1 ring-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div class="relative flex-1 max-w-md">
        <Search class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Cari nama kategori..."
          class="block w-full rounded-xl border border-slate-300 bg-white pl-10 pr-9 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
        <button
          v-if="searchQuery"
          type="button"
          class="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
          aria-label="Hapus pencarian"
          @click="searchQuery = ''"
        >
          <X class="h-4 w-4" />
        </button>
      </div>

      <button
        v-if="canManage"
        type="button"
        @click="openCreateModal"
        class="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700 transition-colors cursor-pointer shrink-0"
      >
        <Plus class="h-4 w-4" />
        <span>Tambah Kategori</span>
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
        @click="fetchCategories"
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
              <th scope="col" class="px-6 py-3.5">Nama Kategori</th>
              <th scope="col" class="px-6 py-3.5">Slug</th>
              <th scope="col" class="px-6 py-3.5">Jumlah Buku</th>
              <th v-if="canManage" scope="col" class="px-6 py-3.5 text-right">Aksi</th>
            </tr>
          </thead>

          <tbody v-if="loading" class="divide-y divide-slate-100">
            <tr v-for="n in 5" :key="n" class="animate-pulse">
              <td class="px-6 py-4"><div class="h-4 w-40 rounded bg-slate-200" /></td>
              <td class="px-6 py-4"><div class="h-4 w-32 rounded bg-slate-100" /></td>
              <td class="px-6 py-4"><div class="h-5 w-16 rounded-full bg-slate-100" /></td>
              <td v-if="canManage" class="px-6 py-4 text-right">
                <div class="ml-auto h-7 w-20 rounded bg-slate-100" />
              </td>
            </tr>
          </tbody>

          <tbody v-else-if="categories.length === 0">
            <tr>
              <td :colspan="canManage ? 4 : 3" class="px-6 py-12 text-center">
                <div class="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Tags class="h-6 w-6" />
                </div>
                <p class="mt-3 text-sm font-semibold text-slate-900">
                  {{ searchQuery ? 'Kategori tidak ditemukan' : 'Belum ada kategori' }}
                </p>
                <p class="mt-1 text-xs text-slate-500">
                  {{
                    searchQuery
                      ? 'Coba ubah kata kunci pencarian Anda.'
                      : 'Tambahkan kategori buku pertama untuk mulai mengelompokkan katalog.'
                  }}
                </p>
              </td>
            </tr>
          </tbody>

          <tbody v-else class="divide-y divide-slate-100">
            <tr
              v-for="cat in categories"
              :key="cat.id"
              class="hover:bg-slate-50/70 transition-colors"
            >
              <td class="px-6 py-4 font-semibold text-slate-900">
                {{ cat.name }}
              </td>
              <td class="px-6 py-4 font-mono text-xs text-slate-500">
                {{ cat.slug || '-' }}
              </td>
              <td class="px-6 py-4">
                <span class="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-indigo-200">
                  {{ cat.books_count ?? 0 }} buku
                </span>
              </td>
              <td v-if="canManage" class="px-6 py-4 text-right">
                <div class="inline-flex items-center justify-end gap-2">
                  <button
                    type="button"
                    @click="openEditModal(cat)"
                    class="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-indigo-600 transition-colors cursor-pointer"
                  >
                    <Pencil class="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    @click="openDeleteDialog(cat)"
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
    </div>

    <!-- Modal Form Tambah / Edit Kategori -->
    <BaseModal
      v-model="formModalOpen"
      :title="editingCategory ? 'Edit Kategori' : 'Tambah Kategori'"
      :close-on-backdrop="!submitting"
      max-width="max-w-md"
    >
      <form id="category-form" class="space-y-4" @submit.prevent="handleSubmit">
        <div
          v-if="formError"
          role="alert"
          class="flex items-start gap-2.5 rounded-xl bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200"
        >
          <AlertCircle class="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
          <span>{{ formError }}</span>
        </div>

        <div>
          <label for="category-name" class="block text-sm font-medium text-slate-700 mb-1.5">
            Nama Kategori <span class="text-red-500">*</span>
          </label>
          <input
            id="category-name"
            v-model="form.name"
            type="text"
            required
            placeholder="Contoh: Teknologi & Komputer"
            :disabled="submitting"
            class="block w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100"
          />
          <p v-if="fieldErrors.name" class="mt-1.5 text-xs text-red-600">
            {{ fieldErrors.name[0] }}
          </p>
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
          form="category-form"
          :disabled="submitting"
          class="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 transition-colors cursor-pointer disabled:opacity-60"
        >
          <Loader2 v-if="submitting" class="h-4 w-4 animate-spin" />
          <span>{{ submitting ? 'Menyimpan...' : 'Simpan' }}</span>
        </button>
      </template>
    </BaseModal>

    <!-- Confirm Delete Dialog -->
    <ConfirmDialog
      v-model="deleteModalOpen"
      title="Hapus Kategori"
      :message="`Apakah Anda yakin ingin menghapus kategori '${deletingCategory?.name || ''}'?`"
      :loading="deleting"
      :error="deleteError"
      @confirm="handleDelete"
    />
  </div>
</template>
