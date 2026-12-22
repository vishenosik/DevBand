import { createRouter, createWebHistory } from 'vue-router'
import DutyView from '../views/DutyView.vue'
import HealthView from '../views/HealthView.vue'
import HomeView from '../views/HomeView.vue'
import ServiceDetailView from '../views/ServiceDetailView.vue'
import ServiceEditView from '../views/ServiceEditView.vue'
import SettingsView from '../views/SettingsView.vue'
import WikiView from '../views/WikiView.vue'
import { isAuthEnabled, isAuthenticated, login } from '../auth'
import { isPwaStandalone } from '../composables/usePwaMode'

declare module 'vue-router' {
  interface RouteMeta {
    requiresAuth?: boolean
  }
}

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/services', name: 'services', component: HealthView, meta: { requiresAuth: true } },
    { path: '/services/chart', redirect: '/services' },
    { path: '/services/groups', redirect: '/services' },
    {
      path: '/services/groups/:groupId',
      redirect: (to) => ({
        path: '/services',
        query: { group: String(to.params.groupId) },
      }),
    },
    {
      path: '/services/new',
      name: 'service-create',
      component: ServiceEditView,
      meta: { requiresAuth: true },
    },
    {
      path: '/services/:id/edit',
      name: 'service-edit',
      component: ServiceEditView,
      meta: { requiresAuth: true },
    },
    {
      path: '/services/:id',
      name: 'service-detail',
      component: ServiceDetailView,
      meta: { requiresAuth: true },
    },
    { path: '/wiki', name: 'wiki', component: WikiView, meta: { requiresAuth: true } },
    {
      path: '/wiki/sections/:sectionId',
      name: 'wiki-section',
      component: WikiView,
      meta: { requiresAuth: true },
    },
    {
      path: '/wiki/documents/:documentId',
      name: 'wiki-document',
      component: WikiView,
      meta: { requiresAuth: true },
    },
    { path: '/duty', name: 'duty', component: DutyView, meta: { requiresAuth: true } },
    { path: '/settings/:section?', name: 'settings', component: SettingsView },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach((to) => {
  if (isAuthEnabled() && to.meta.requiresAuth && !isAuthenticated()) {
    login(`${window.location.origin}${to.fullPath}`)
    return false
  }

  if (!isPwaStandalone()) return true

  if (to.name === 'service-create') {
    return { name: 'services' }
  }
  if (to.name === 'service-edit') {
    return { name: 'service-detail', params: { id: to.params.id } }
  }
  return true
})

export default router