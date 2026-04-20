import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AppProvider, useApp } from './context/AppContext'
import Layout from './components/Layout'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import Appointments from './pages/Appointments'
import Technicians from './pages/Technicians'
import Services from './pages/Services'
import Invoices from './pages/Invoices'
import AdSpent from './pages/AdSpent'
import Reports from './pages/Reports'
import Accounts from './pages/Accounts'
import Settings from './pages/Settings'

function ProtectedRoute({ children, roles }) {
  const { currentUser } = useApp()
  if (!currentUser) return <Navigate to="/login" replace />
  if (roles && !roles.includes(currentUser.role)) {
    const home = currentUser.role === 'admin' ? '/dashboard' : '/appointments'
    return <Navigate to={home} replace />
  }
  return children
}

function AppRoutes() {
  const { currentUser } = useApp()

  if (!currentUser) {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    )
  }

  const home = currentUser.role === 'admin' ? '/dashboard' : '/appointments'

  return (
    <Layout>
      <Routes>
        <Route path="/login" element={<Navigate to={home} replace />} />

        {/* Admin only */}
        <Route path="/dashboard"  element={<ProtectedRoute roles={['admin']}><Dashboard /></ProtectedRoute>} />
        <Route path="/adspent"    element={<ProtectedRoute roles={['admin']}><AdSpent /></ProtectedRoute>} />
        <Route path="/reports"    element={<ProtectedRoute roles={['admin']}><Reports /></ProtectedRoute>} />
        <Route path="/accounts"   element={<ProtectedRoute roles={['admin']}><Accounts /></ProtectedRoute>} />
        <Route path="/settings"   element={<ProtectedRoute roles={['admin']}><Settings /></ProtectedRoute>} />

        {/* Admin + Employee */}
        <Route path="/technicians" element={<ProtectedRoute roles={['admin','employee']}><Technicians /></ProtectedRoute>} />
        <Route path="/services"    element={<ProtectedRoute roles={['admin','employee']}><Services /></ProtectedRoute>} />

        {/* All roles */}
        <Route path="/appointments" element={<ProtectedRoute roles={['admin','employee','technician']}><Appointments /></ProtectedRoute>} />
        <Route path="/invoices"     element={<ProtectedRoute roles={['admin','employee','technician']}><Invoices /></ProtectedRoute>} />

        {/* Catch-all → role home */}
        <Route path="*" element={<Navigate to={home} replace />} />
      </Routes>
    </Layout>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <AppRoutes />
      </AppProvider>
    </BrowserRouter>
  )
}