import { createRouter, createWebHistory } from 'vue-router'
import AvailabilityView from '../views/AvailabilityView.vue'
import DutyView from '../views/DutyView.vue'
import GroupsView from '../views/GroupsView.vue'
import HealthView from '../views/HealthView.vue'
import HomeView from '../views/HomeView.vue'
import ServiceDetailView from '../views/ServiceDetailView.vue'
import ServiceEditView from '../views/ServiceEditView.vue'
import SettingsView from '../views/SettingsView.vue'
import WikiView from '../views/WikiView.vue'
import { isPwaStandalone } from '../composables/usePwaMode'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView },
    { path: '/services', name: 'services', component: HealthView },
    { path: '/services/chart', name: 'services-chart', component: AvailabilityView },
    { path: '/services/groups', name: 'service-groups', component: GroupsView },
    { path: '/services/new', name: 'service-create', component: ServiceEditView },
    {
      path: '/services/groups/:groupId',
      redirect: (to) => ({
        path: '/services',
        query: { group: String(to.params.groupId) },
      }),
    },
    { path: '/services/:id/edit', name: 'service-edit', component: ServiceEditView },
    { path: '/services/:id', name: 'service-detail', component: ServiceDetailView },
    { path: '/wiki', name: 'wiki', component: WikiView },
    { path: '/wiki/sections/:sectionId', name: 'wiki-section', component: WikiView },
    { path: '/wiki/documents/:documentId', name: 'wiki-document', component: WikiView },
    { path: '/duty', name: 'duty', component: DutyView },
    { path: '/settings/:section?', name: 'settings', component: SettingsView },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach((to) => {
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
