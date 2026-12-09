import { useEffect, useState } from 'react'
import AdminLogin from './pages/AdminLogin'
import AdminLayout from './pages/AdminLayout'
import Dashboard from './pages/Dashboard'
import Verifications from './pages/Verifications'
import Users from './pages/Users'
import Jobs from './pages/Jobs'
import Disputes from './pages/Disputes'
import Categories from './pages/Categories'
import Settings from './pages/Settings'
import Payouts from './pages/Payouts'
import Transactions from './pages/Transactions'
import OpenRequests from './pages/OpenRequests'
import Account from './pages/Account'
import Moderation from './pages/Moderation'
import Notifications from './pages/Notifications'
import { adminLogout, fetchAdminProfile, getAdminSession } from './services/adminAuth'
import { currentAdminPage } from './navigation'
import { UNAUTHORIZED_EVENT } from './api/client'
import './pages/admin.css'

const App = () => {
  const [session, setSession] = useState(getAdminSession)
  const [page, setPage] = useState(currentAdminPage)

  useEffect(() => {
    const handleChange = () => {
      setPage(currentAdminPage())
      window.scrollTo(0, 0)
    }
    window.addEventListener('popstate', handleChange)
    return () => window.removeEventListener('popstate', handleChange)
  }, [])

  // The API client clears the stored token on a 401; drop back to the login screen.
  useEffect(() => {
    const handleUnauthorized = () => setSession(null)
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [])

  // Refresh the admin's name/email from GET /admin/me once signed in.
  const signedIn = !!session
  useEffect(() => {
    if (!signedIn) return
    fetchAdminProfile()
      .then((fresh) => fresh && setSession(fresh))
      .catch(() => {}) // a 401 is handled by the client; anything else keeps the stored session
  }, [signedIn])

  if (!session) return <AdminLogin onLogin={setSession} />

  const logout = () => {
    adminLogout()
    setSession(null)
  }

  return (
    <AdminLayout page={page} session={session} onLogout={logout}>
      {page === 'dashboard' && <Dashboard />}
      {page === 'verifications' && <Verifications />}
      {page === 'users' && <Users />}
      {page === 'jobs' && <Jobs />}
      {page === 'openRequests' && <OpenRequests />}
      {page === 'payouts' && <Payouts />}
      {page === 'transactions' && <Transactions />}
      {page === 'disputes' && <Disputes />}
      {page === 'supportTickets' && <Moderation key="support" kind="support-tickets" />}
      {page === 'userReports' && <Moderation key="reports" kind="user-reports" />}
      {page === 'notifications' && <Notifications />}
      {page === 'categories' && <Categories />}
      {page === 'settings' && <Settings />}
      {page === 'account' && <Account session={session} />}
    </AdminLayout>
  )
}

export default App
