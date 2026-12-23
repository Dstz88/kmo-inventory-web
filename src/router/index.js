import { createRouter, createWebHistory } from 'vue-router'
import AppLayout from '../layouts/AppLayout.vue'
import { useAuthStore } from '../stores/auth'

const APP_TITLE = 'BukuKu Inventory'
const ALL_ROLES = ['admin_isbn', 'admin_operasional', 'staf_gudang', 'manajemen']

const routes = [
  {
    path: '/login',
    name: 'login',
    component: () => import('../views/LoginView.vue'),
    meta: {
      guestOnly: true,
      title: 'Masuk',
    },
  },
  {
    path: '/',
    component: AppLayout,
    meta: {
      requiresAuth: true,
    },
    children: [
      {
        path: '',
        name: 'dashboard',
        component: () => import('../views/DashboardView.vue'),
        meta: {
          title: 'Dashboard',
          roles: ALL_ROLES,
        },
      },
      {
        path: 'books',
        name: 'books',
        component: () => import('../views/BooksView.vue'),
        meta: {
          title: 'Master Buku',
          roles: ALL_ROLES,
        },
      },
      {
        path: 'categories',
        name: 'categories',
        component: () => import('../views/CategoriesView.vue'),
        meta: {
          title: 'Kategori',
          roles: ALL_ROLES,
        },
      },
      {
        path: 'stock-receipts',
        name: 'stock-receipts',
        component: () => import('../views/StockReceiptsView.vue'),
        meta: {
          title: 'Barang Masuk',
          roles: ['staf_gudang', 'admin_operasional', 'manajemen'],
        },
      },
      {
        path: 'shipments',
        name: 'shipments',
        component: () => import('../views/ShipmentsView.vue'),
        meta: {
          title: 'Pengiriman',
          roles: ['staf_gudang', 'admin_operasional', 'manajemen'],
        },
      },
      {
        path: 'returns',
        name: 'returns',
        component: () => import('../views/ReturnsView.vue'),
        meta: {
          title: 'Retur & Komplain',
          roles: ['staf_gudang', 'admin_operasional', 'manajemen'],
        },
      },
      {
        path: 'print-quota-revisions',
        name: 'print-quota-revisions',
        component: () => import('../views/PrintQuotaRevisionsView.vue'),
        meta: {
          title: 'Revisi Kuota Cetak',
          roles: ['admin_isbn', 'admin_operasional', 'manajemen'],
        },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

router.beforeEach((to) => {
  const authStore = useAuthStore()

  document.title = to.meta.title ? `${to.meta.title} — ${APP_TITLE}` : APP_TITLE

  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    return {
      name: 'login',
      query: to.fullPath !== '/' ? { redirect: to.fullPath } : undefined,
    }
  }

  if (to.meta.guestOnly && authStore.isAuthenticated) {
    return { name: 'dashboard' }
  }

  if (to.meta.roles && !authStore.hasRole(to.meta.roles)) {
    return '/'
  }

  return true
})

export default router
