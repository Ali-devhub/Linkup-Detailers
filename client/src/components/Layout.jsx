import { useState, useMemo } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useApp } from '../context/AppContext'
import NotificationPanel, { NotificationBadge } from '../components/NotificationPanel'
import CityCombobox from '../components/CityCombobox'

const NAV_ITEMS = [
  {
    to: '/dashboard', label: 'Dashboard', roles: ['admin'],
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    )
  },
  {
    to: '/appointments', label: 'Appointments', roles: ['admin', 'employee', 'technician'],
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    )
  },
  {
    to: '/technicians', label: 'Technicians', roles: ['admin', 'employee'],
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    )
  },
  {
    to: '/services', label: 'Services', roles: ['admin', 'employee'],
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    )
  },
  {
    to: '/invoices', label: 'Invoices', roles: ['admin', 'employee', 'technician'],
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
    )
  },
  {
    to: '/adspent', label: 'Ad Spend', roles: ['admin'],
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
      </svg>
    )
  },
  {
    to: '/reports', label: 'Reports', roles: ['admin'],
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    )
  },
  {
    to: '/accounts', label: 'Accounts', roles: ['admin'],
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
      </svg>
    )
  },
  {
    to: '/settings', label: 'Settings', roles: ['admin'],
    icon: (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      </svg>
    )
  },
]

export default function Layout({ children }) {
  const { currentUser, logoutUser, globalCityFilter, setGlobalCityFilter, cities, isAdmin, isEmployee,
    globalMonthFilter, setGlobalMonthFilter, setGlobalDateStart, setGlobalDateEnd } = useApp()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [showNotifs, setShowNotifs] = useState(false)

  const handleLogout = () => {
    logoutUser()
    navigate('/login')
  }

  const MONTH_OPTIONS = useMemo(() => {
    const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
    const now = new Date()
    const opts = [
      { value: 'all',       label: 'All Time' },
      { value: 'thisMonth', label: 'This Month' },
      { value: 'lastMonth', label: 'Last Month' },
      { value: 'custom',    label: 'Custom Range' },
    ]
    for (let i = 0; i < 12; i++) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      const y = d.getFullYear(), m = d.getMonth()
      opts.push({ value: `${y}-${String(m+1).padStart(2,'0')}`, label: `${MONTHS[m]} ${y}` })
    }
    return opts
  }, [])

  const [customStart, setCustomStart] = useState('')
  const [customEnd,   setCustomEnd]   = useState('')

  const handleMonthFilter = (val) => {
    setGlobalMonthFilter(val)
    const pad = n => String(n).padStart(2,'0')
    const lastDay = (y,m) => new Date(y, m, 0).getDate()
    const now = new Date()
    if (val === 'all') {
      setGlobalDateStart(null); setGlobalDateEnd(null)
    } else if (val === 'thisMonth') {
      const y = now.getFullYear(), m = now.getMonth() + 1
      setGlobalDateStart(`${y}-${pad(m)}-01`)
      setGlobalDateEnd(`${y}-${pad(m)}-${pad(lastDay(y,m))}`)
    } else if (val === 'lastMonth') {
      const d = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      const y = d.getFullYear(), m = d.getMonth() + 1
      setGlobalDateStart(`${y}-${pad(m)}-01`)
      setGlobalDateEnd(`${y}-${pad(m)}-${pad(lastDay(y,m))}`)
    } else if (val !== 'custom') {
      const [y, m] = val.split('-').map(Number)
      setGlobalDateStart(`${y}-${pad(m)}-01`)
      setGlobalDateEnd(`${y}-${pad(m)}-${pad(lastDay(y,m))}`)
    }
  }

  const visibleNav = NAV_ITEMS.filter(item =>
    item.roles.includes(currentUser?.role)
  )

  const initial = (currentUser?.name || 'U').charAt(0).toUpperCase()

  return (
    <div className="flex h-screen overflow-hidden">

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/60 z-20 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed lg:static inset-y-0 left-0 z-30
        w-64 flex flex-col
        glass border-r border-white/10
        transform transition-transform duration-200
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
      `}>
        {/* Brand */}
        <div className="p-5 border-b border-white/10">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-lg shadow-blue-900/40">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-black text-white">LinkUp Detailers</p>
                <p className="text-[10px] text-gray-500 uppercase tracking-widest">ERP System</p>
              </div>
            </div>
            {/* Notification bell — admin/employee only */}
            {(isAdmin || isEmployee) && (
              <NotificationBadge onClick={() => setShowNotifs(true)} />
            )}
          </div>
        </div>

        {/* City + Date Filter — admin and employee */}
        {(isAdmin || isEmployee) && (
          <div className="px-4 py-3 border-b border-white/10 space-y-3">
            <div>
              <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1.5">City Filter</label>
              <CityCombobox
                cities={cities}
                value={globalCityFilter === 'all' ? '' : globalCityFilter}
                onChange={val => setGlobalCityFilter(val || 'all')}
                placeholder="All Cities"
              />
            </div>
            <div>
              <label className="block text-[10px] text-gray-500 uppercase tracking-widest mb-1.5">Date Filter</label>
              <select
                value={globalMonthFilter || 'all'}
                onChange={e => handleMonthFilter(e.target.value)}
                className="input-glass w-full px-3 py-2 text-sm"
              >
                {MONTH_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
              {globalMonthFilter === 'custom' && (
                <div className="mt-2 space-y-1.5">
                  <input type="date" value={customStart}
                    onChange={e => setCustomStart(e.target.value)}
                    className="input-glass w-full px-3 py-1.5 text-xs" />
                  <input type="date" value={customEnd}
                    onChange={e => setCustomEnd(e.target.value)}
                    className="input-glass w-full px-3 py-1.5 text-xs" />
                  <button
                    onClick={() => { if (customStart) setGlobalDateStart(customStart); if (customEnd) setGlobalDateEnd(customEnd) }}
                    className="w-full px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg">
                    Apply Range
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Nav links */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto no-scrollbar">
          {visibleNav.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all
                ${isActive
                  ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                  : 'text-gray-400 hover:text-white hover:bg-white/5'
                }`
              }
            >
              {item.icon}
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* User profile at bottom */}
        <div className="p-3 border-t border-white/10">
          <button
            onClick={() => setProfileOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 transition-all group"
          >
            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-sm font-bold text-white shrink-0">
              {initial}
            </div>
            <div className="text-left min-w-0">
              <p className="text-sm font-bold text-white truncate">{currentUser?.name}</p>
              <p className="text-[10px] text-gray-500 uppercase tracking-wider">{currentUser?.role}</p>
            </div>
            <svg className="w-4 h-4 text-gray-500 ml-auto shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">

        {/* Top bar — mobile only */}
        <header className="lg:hidden flex items-center justify-between px-4 py-3 border-b border-white/10 glass">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-white/10"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <p className="text-sm font-black text-white">LinkUp Detailers</p>
          <div className="flex items-center gap-2">
            {(isAdmin || isEmployee) && (
              <NotificationBadge onClick={() => setShowNotifs(true)} />
            )}
            <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center text-sm font-bold text-white">
              {initial}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          {children}
        </main>
      </div>

      {/* Profile modal */}
      {profileOpen && (
        <div
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
          onClick={() => setProfileOpen(false)}
        >
          <div
            className="glass-high w-full max-w-sm p-8 animate-fade-in"
            onClick={e => e.stopPropagation()}
          >
            <div className="text-center mb-8">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-600 to-blue-800 flex items-center justify-center mx-auto mb-4 text-3xl font-bold text-white shadow-xl border-4 border-white/10">
                {initial}
              </div>
              <h2 className="text-2xl font-bold text-white">{currentUser?.name}</h2>
              <p className="text-gray-400 text-sm">{currentUser?.email}</p>
              <span className="inline-block mt-2 px-3 py-1 bg-gray-700/50 text-blue-300 border border-blue-500/20 rounded-full text-xs font-bold uppercase tracking-wider">
                {currentUser?.role}
              </span>
            </div>

            <div className="space-y-3 border-t border-white/10 pt-6">
              <button
                onClick={handleLogout}
                className="w-full py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white rounded-xl font-bold transition-all flex items-center justify-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                Sign Out
              </button>
              <button
                onClick={() => setProfileOpen(false)}
                className="w-full py-2.5 px-4 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-xl font-bold transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notification Panel */}
      {showNotifs && (
        <NotificationPanel onClose={() => setShowNotifs(false)} />
      )}
    </div>
  )
}