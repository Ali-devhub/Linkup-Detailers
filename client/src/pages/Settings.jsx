import { useState, useMemo, useCallback, useEffect } from 'react'
import { useApp } from '../context/AppContext'
import * as api from '../api'
import ModalPortal from '../components/ModalPortal'

// ── Confirm Modal ─────────────────────────────────────────────────────────────
function ConfirmModal({ title, message, onConfirm, onCancel }) {
  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-sm p-6 animate-fade-in text-center border border-gray-700" style={{margin:"auto",width:"100%"}}>
        <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-red-900/50 mb-4 border border-red-700">
          <svg className="h-6 w-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
        <p className="text-sm text-gray-400 mb-6">{message}</p>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg font-medium">Cancel</button>
          <button onClick={onConfirm} className="flex-1 px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium">Confirm</button>
        </div>
      </div>
    </div></ModalPortal>
  )
}

// ── City Modal ────────────────────────────────────────────────────────────────
function CityModal({ city, onClose, onSaved }) {
  const isEdit = !!city
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inputCls = 'input-glass w-full px-3 py-2 text-sm'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const fd = new FormData(e.target)
    const payload = {
      name: fd.get('name'),
      state: fd.get('state') || null,
      country: fd.get('country') || null,
    }
    setSaving(true)
    try {
      if (isEdit) {
        await api.updateCity(city.id, payload)
      } else {
        await api.createCity(payload)
      }
      onSaved()
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to save city')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-sm border border-gray-700 animate-fade-in" style={{margin:"auto",width:"100%"}}>
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <h2 className="text-lg font-black text-white">{isEdit ? 'Edit Location' : 'Add Location'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-900/30 border border-red-700 text-red-400 text-sm">{error}</div>
          )}
          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">City Name *</label>
            <input name="name" required
              defaultValue={city?.name || ''}
              readOnly={isEdit}
              className={`${inputCls} ${isEdit ? 'opacity-50 cursor-not-allowed' : ''}`}
              placeholder="e.g. Seattle" />
            {isEdit && <p className="text-xs text-gray-500 mt-1">City name cannot be changed after creation.</p>}
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">State / Province</label>
            <input name="state" defaultValue={city?.state || ''} className={inputCls} placeholder="e.g. Washington" />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Country</label>
            <input name="country" defaultValue={city?.country || ''} className={inputCls} placeholder="e.g. USA" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={saving}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Location'}
            </button>
          </div>
        </form>
      </div>
    </div></ModalPortal>
  )
}

// ── Admin Modal ───────────────────────────────────────────────────────────────
function AdminModal({ admin, onClose, onSaved }) {
  const isEdit = !!admin
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inputCls = 'input-glass w-full px-3 py-2 text-sm'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const fd = new FormData(e.target)
    const password = fd.get('password')?.trim()
    const payload = {
      name: fd.get('name'),
      email: fd.get('email'),
    }
    if (!isEdit || password) payload.password = password

    setSaving(true)
    try {
      if (isEdit) {
        await api.updateAdmin(admin.id, payload)
      } else {
        await api.createAdmin(payload)
      }
      onSaved()
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to save admin')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-sm border border-gray-700 animate-fade-in" style={{margin:"auto",width:"100%"}}>
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <h2 className="text-lg font-black text-white">{isEdit ? 'Edit Admin' : 'New Admin'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-900/30 border border-red-700 text-red-400 text-sm">{error}</div>
          )}
          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Full Name *</label>
            <input name="name" required defaultValue={admin?.name || ''} className={inputCls} placeholder="John Doe" />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Email *</label>
            <input name="email" type="email" required defaultValue={admin?.email || ''} className={inputCls} placeholder="john@linkup.com" />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">
              Password {isEdit ? '(leave blank to keep)' : '*'}
            </label>
            <input name="password" type="text" required={!isEdit}
              className={inputCls} placeholder="••••••••" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={saving}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Admin'}
            </button>
          </div>
        </form>
      </div>
    </div></ModalPortal>
  )
}

// ── Employee Modal ────────────────────────────────────────────────────────────
function EmployeeModal({ employee, cities, onClose, onSaved }) {
  const isEdit = !!employee
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inputCls = 'input-glass w-full px-3 py-2 text-sm'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const fd = new FormData(e.target)
    const password = fd.get('password')?.trim()
    const payload = {
      name: fd.get('name'),
      email: fd.get('email'),
      salary: parseFloat(fd.get('salary') || 0),
      custom_note: fd.get('custom_note') || '',
      city: fd.get('city') || 'all',
    }
    if (!isEdit || password) payload.password = password

    setSaving(true)
    try {
      if (isEdit) {
        await api.updateEmployee(employee.id, payload)
      } else {
        await api.createEmployee(payload)
      }
      onSaved()
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to save employee')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-md my-4 border border-gray-700 animate-fade-in" style={{margin:"auto",width:"100%"}}>
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <h2 className="text-lg font-black text-white">{isEdit ? 'Edit Employee' : 'Add Employee'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-900/30 border border-red-700 text-red-400 text-sm">{error}</div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Full Name *</label>
              <input name="name" required defaultValue={employee?.name || ''} className={inputCls} placeholder="Jane Doe" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Email *</label>
              <input name="email" type="email" required defaultValue={employee?.email || ''} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">
                Password {isEdit ? '(leave blank to keep)' : '*'}
              </label>
              <input name="password" type="text" required={!isEdit}
                defaultValue={employee?.password || ''} className={inputCls} placeholder="••••••••" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Monthly Salary ($)</label>
              <input name="salary" type="number" step="0.01"
                defaultValue={employee?.salary || 0} className={inputCls} placeholder="0.00" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">City Assignment</label>
              <select name="city" defaultValue={employee?.city || 'all'} className={inputCls}>
                <option value="all">All Cities</option>
                {cities.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Custom Note</label>
              <textarea name="custom_note" rows={2}
                defaultValue={employee?.custom_note || ''} className={inputCls} placeholder="Additional details..." />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={saving}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Employee'}
            </button>
          </div>
        </form>
      </div>
    </div></ModalPortal>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function Settings() {
  const {
    cities, setCities,
    admins, setAdmins,
    employees, setEmployees,
    fetchEmployees, fetchAdmins,
  } = useApp()

  const [tab, setTab] = useState('cities')
  const [cityModal, setCityModal] = useState(null)   // null | 'new' | city object
  const [adminModal, setAdminModal] = useState(null)
  const [empModal, setEmpModal] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [citySearch, setCitySearch] = useState('')
  const [adminSearch, setAdminSearch] = useState('')
  const [empSearch, setEmpSearch] = useState('')

  useEffect(() => {
    fetchAdmins()
    fetchEmployees()
  }, [])

  // ── Cities ────────────────────────────────────────────────────────────────
  const filteredCities = useMemo(() =>
    cities.filter(c =>
      c.name?.toLowerCase().includes(citySearch.toLowerCase()) ||
      c.state?.toLowerCase().includes(citySearch.toLowerCase())
    ), [cities, citySearch])

  const handleCitySaved = useCallback(async () => {
    setCityModal(null)
    const data = await api.getCities()
    setCities(data)
  }, [setCities])

  const handleDeleteCity = useCallback((city) => {
    setConfirm({
      title: 'Delete Location',
      message: `Delete "${city.name}"? This can only be done if it's not in use.`,
      onConfirm: async () => {
        try {
          await api.deleteCity(city.id)
          const data = await api.getCities()
          setCities(data)
        } catch (err) {
          alert(err?.response?.data?.error || 'Cannot delete city — it may be in use.')
        }
        setConfirm(null)
      }
    })
  }, [setCities])

  // ── Admins ────────────────────────────────────────────────────────────────
  const filteredAdmins = useMemo(() =>
    admins.filter(a =>
      a.name?.toLowerCase().includes(adminSearch.toLowerCase()) ||
      a.email?.toLowerCase().includes(adminSearch.toLowerCase())
    ), [admins, adminSearch])

  const handleAdminSaved = useCallback(async () => {
    setAdminModal(null)
    await fetchAdmins()
  }, [fetchAdmins])

  const handleDeleteAdmin = useCallback((admin) => {
    setConfirm({
      title: 'Delete Admin',
      message: `Remove admin "${admin.name}"? They will lose access.`,
      onConfirm: async () => {
        await api.deleteAdmin(admin.id)
        await fetchAdmins()
        setConfirm(null)
      }
    })
  }, [fetchAdmins])

  // ── Employees ─────────────────────────────────────────────────────────────
  const filteredEmployees = useMemo(() =>
    employees.filter(e =>
      e.name?.toLowerCase().includes(empSearch.toLowerCase()) ||
      e.email?.toLowerCase().includes(empSearch.toLowerCase())
    ), [employees, empSearch])

  const handleEmpSaved = useCallback(async () => {
    setEmpModal(null)
    await fetchEmployees()
  }, [fetchEmployees])

  const handleDeleteEmployee = useCallback((emp) => {
    setConfirm({
      title: 'Delete Employee',
      message: `Delete employee "${emp.name}"? They will lose login access.`,
      onConfirm: async () => {
        await api.deleteEmployee(emp.id)
        await fetchEmployees()
        setConfirm(null)
      }
    })
  }, [fetchEmployees])

  const TABS = [
    { id: 'cities', label: 'Locations' },
    { id: 'admins', label: 'Admins' },
    { id: 'employees', label: 'Employees' },
  ]

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-white">Settings</h1>
        <p className="text-gray-400 text-sm">Manage locations, admins, and employees</p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-white/10">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 ${
              tab === t.id
                ? 'text-white border-blue-500'
                : 'text-gray-400 hover:text-white border-transparent'
            }`}>
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Cities Tab ─────────────────────────────────────────────────────── */}
      {tab === 'cities' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input value={citySearch} onChange={e => setCitySearch(e.target.value)}
              placeholder="Search locations..."
              className="input-glass px-3 py-2 text-sm w-full sm:w-64" />
            <button onClick={() => setCityModal('new')}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Location
            </button>
          </div>

          {filteredCities.length === 0 ? (
            <div className="text-center py-12 text-gray-500">No locations found.</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredCities.map(city => (
                <div key={city.id} className="glass p-5 border border-white/5 hover:border-blue-500/30 transition-all group">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-lg font-black text-white">{city.name}</h3>
                      <p className="text-sm text-gray-400">{[city.state, city.country].filter(Boolean).join(', ') || 'No details'}</p>
                    </div>
                    <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => setCityModal(city)}
                        className="text-xs text-blue-400 hover:text-blue-300 font-bold">Edit</button>
                      <button onClick={() => handleDeleteCity(city)}
                        className="text-xs text-red-400 hover:text-red-300 font-bold">Del</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Admins Tab ─────────────────────────────────────────────────────── */}
      {tab === 'admins' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input value={adminSearch} onChange={e => setAdminSearch(e.target.value)}
              placeholder="Search admins..."
              className="input-glass px-3 py-2 text-sm w-full sm:w-64" />
            <button onClick={() => setAdminModal('new')}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Admin
            </button>
          </div>

          <div className="glass overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-400 uppercase border-b border-white/10">
                  <th className="px-4 py-3 text-left">Name</th>
                  <th className="px-4 py-3 text-left">Email</th>
                  <th className="px-4 py-3 text-center">Role</th>
                  <th className="px-4 py-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAdmins.length === 0 ? (
                  <tr><td colSpan={4} className="text-center text-gray-500 py-10">No admins found.</td></tr>
                ) : filteredAdmins.map(admin => (
                  <tr key={admin.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="px-4 py-3 font-medium text-white">{admin.name}</td>
                    <td className="px-4 py-3 text-gray-400">{admin.email}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="text-xs bg-blue-900/30 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded-full font-bold uppercase">
                        {admin.role}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-3">
                        <button onClick={() => setAdminModal(admin)}
                          className="text-xs text-blue-400 hover:text-blue-300 font-bold">Edit</button>
                        <button onClick={() => handleDeleteAdmin(admin)}
                          className="text-xs text-red-400 hover:text-red-300 font-bold">Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Employees Tab ──────────────────────────────────────────────────── */}
      {tab === 'employees' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input value={empSearch} onChange={e => setEmpSearch(e.target.value)}
              placeholder="Search employees..."
              className="input-glass px-3 py-2 text-sm w-full sm:w-64" />
            <button onClick={() => setEmpModal('new')}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Employee
            </button>
          </div>

          <div className="glass overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-400 uppercase border-b border-white/10">
                    <th className="px-4 py-3 text-left">Name</th>
                    <th className="px-4 py-3 text-left">Email</th>
                    <th className="px-4 py-3 text-right">Salary</th>
                    <th className="px-4 py-3 text-center hidden sm:table-cell">City</th>
                    <th className="px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEmployees.length === 0 ? (
                    <tr><td colSpan={5} className="text-center text-gray-500 py-10">No employees found.</td></tr>
                  ) : filteredEmployees.map(emp => (
                    <tr key={emp.id} className="border-b border-white/5 hover:bg-white/5">
                      <td className="px-4 py-3 font-medium text-white">{emp.name}</td>
                      <td className="px-4 py-3 text-gray-400">{emp.email}</td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-400">${Number(emp.salary || 0).toFixed(2)}</td>
                      <td className="px-4 py-3 text-center text-gray-400 hidden sm:table-cell">{emp.city || 'All'}</td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-3">
                          <button onClick={() => setEmpModal(emp)}
                            className="text-xs text-blue-400 hover:text-blue-300 font-bold">Edit</button>
                          <button onClick={() => handleDeleteEmployee(emp)}
                            className="text-xs text-red-400 hover:text-red-300 font-bold">Delete</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ── Modals ───────────────────────────────────────────────────────────── */}
      {cityModal && (
        <CityModal
          city={cityModal === 'new' ? null : cityModal}
          onClose={() => setCityModal(null)}
          onSaved={handleCitySaved}
        />
      )}

      {adminModal && (
        <AdminModal
          admin={adminModal === 'new' ? null : adminModal}
          onClose={() => setAdminModal(null)}
          onSaved={handleAdminSaved}
        />
      )}

      {empModal && (
        <EmployeeModal
          employee={empModal === 'new' ? null : empModal}
          cities={cities}
          onClose={() => setEmpModal(null)}
          onSaved={handleEmpSaved}
        />
      )}

      {confirm && (
        <ConfirmModal
          title={confirm.title}
          message={confirm.message}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  )
}