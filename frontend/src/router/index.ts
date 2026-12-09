import { createRouter, createWebHistory } from 'vue-router'
import Home from '../views/Home.vue'
import Login from '../views/Login.vue'
import Register from '../views/Register.vue'
import Dashboard from '../views/Dashboard.vue'
import AdminDashboard from '../views/AdminDashboard.vue'
import Marketplace from '../views/Marketplace.vue'
import AddLand from '../views/AddLand.vue'
import EditLand from '../views/EditLand.vue'

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes: [
        { path: '/',           name: 'home',       component: Home },
        { path: '/login',      name: 'login',      component: Login,      meta: { requiresGuest: true } },
        { path: '/register',   name: 'register',   component: Register,   meta: { requiresGuest: true } },
        { path: '/dashboard',  name: 'dashboard',  component: Dashboard,  meta: { requiresAuth: true } },
        { path: '/admin',      name: 'admin',      component: AdminDashboard, meta: { requiresAuth: true, requiresAdmin: true } },
        { path: '/marketplace',name: 'marketplace',component: Marketplace,meta: { requiresAuth: true } },
        { path: '/add-land',   name: 'add-land',   component: AddLand,    meta: { requiresAuth: true } },
        { path: '/edit-land/:id', name: 'edit-land', component: EditLand, meta: { requiresAuth: true } },
    ]
})

// Navigation guard — runs on every route change (including browser back/forward)
router.beforeEach((to, _from, next) => {
    const token = localStorage.getItem('token')
    const userRaw = localStorage.getItem('user')
    const user = userRaw ? JSON.parse(userRaw) : null
    const isLoggedIn = !!token && !!user

    // Route requires authentication
    if (to.meta.requiresAuth && !isLoggedIn) {
        return next({ name: 'login' })
    }

    // Admin-only route
    if (to.meta.requiresAdmin && user?.role !== 'admin') {
        return next({ name: 'dashboard' })
    }

    // Route is for guests only (login/register) — redirect logged-in users
    if (to.meta.requiresGuest && isLoggedIn) {
        const dest = user?.role === 'admin' ? 'admin' : 'dashboard'
        return next({ name: dest })
    }

    next()
})

export default router
