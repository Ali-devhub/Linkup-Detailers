import { useState, useMemo, useCallback } from 'react'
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

// ── Service Form Modal ────────────────────────────────────────────────────────
function ServiceModal({ service, cities, onClose, onSaved }) {
  const isEdit = !!service
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inputCls = 'input-glass w-full px-3 py-2 text-sm'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const fd = new FormData(e.target)
    const payload = {
      name: fd.get('name'),
      description: fd.get('description'),
      price: parseFloat(fd.get('price')),
      city: fd.get('city'),
    }
    setSaving(true)
    try {
      if (isEdit) {
        await api.updateService(service.id, payload)
      } else {
        await api.createService(payload)
      }
      onSaved()
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to save service')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-md border border-gray-700 animate-fade-in" style={{margin:"auto",width:"100%"}}>
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <h2 className="text-lg font-black text-white">{isEdit ? 'Edit Service' : 'New Service'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-900/30 border border-red-700 text-red-400 text-sm">{error}</div>
          )}

          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Service Name *</label>
            <input name="name" required defaultValue={service?.name || ''}
              className={inputCls} placeholder="e.g. Full Detail" />
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Description</label>
            <textarea name="description" rows={2} defaultValue={service?.description || ''}
              className={inputCls} placeholder="What's included..." />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Price ($) *</label>
              <input name="price" type="number" step="0.01" required
                defaultValue={service?.price || ''} className={inputCls} placeholder="0.00" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">City *</label>
              <select name="city" required defaultValue={service?.city || ''} className={inputCls}>
                <option value="">Select City</option>
                {cities.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="px-4 py-2 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={saving}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Service'}
            </button>
          </div>
        </form>
      </div>
    </div></ModalPortal>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function Services() {
  const { services, setServices, cities, filterByCity, isAdmin } = useApp()

  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingService, setEditingService] = useState(null)
  const [confirm, setConfirm] = useState(null)

  const filtered = useMemo(() => {
    let list = filterByCity(services)
    if (search) list = list.filter(s =>
      s.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.description?.toLowerCase().includes(search.toLowerCase())
    )
    return list
  }, [services, filterByCity, search])

  const handleSaved = useCallback(async () => {
    setShowModal(false)
    setEditingService(null)
    const data = await api.getServices()
    setServices(data)
  }, [setServices])

  const handleDelete = useCallback((service) => {
    setConfirm({
      title: 'Delete Service',
      message: `Delete "${service.name}"? This cannot be undone.`,
      onConfirm: async () => {
        await api.deleteService(service.id)
        const data = await api.getServices()
        setServices(data)
        setConfirm(null)
      }
    })
  }, [setServices])

  return (
    <div className="space-y-4 animate-fade-in">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white">Services</h1>
          <p className="text-gray-400 text-sm">{filtered.length} services</p>
        </div>
        {isAdmin && (
          <button
            onClick={() => { setEditingService(null); setShowModal(true) }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New Service
          </button>
        )}
      </div>

      {/* Search */}
      <input
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Search services..."
        className="input-glass px-3 py-2 text-sm w-full sm:w-64"
      />

      {/* Grid */}
      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-500">No services found.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(s => (
            <div key={s.id}
              className="glass p-5 rounded-xl border border-white/5 hover:border-blue-500/30 transition-all group">
              <div className="flex justify-between items-start mb-2">
                <div className="flex-1 min-w-0">
                  <h4 className="font-black text-lg text-white tracking-tight group-hover:text-blue-400 transition-colors truncate">
                    {s.name}
                  </h4>
                  <span className="text-[10px] text-gray-500 bg-white/5 px-2 py-0.5 rounded uppercase font-black tracking-widest">
                    {s.city}
                  </span>
                </div>
                <p className="text-xl font-bold text-blue-400 ml-3 shrink-0">
                  ${Number(s.price).toFixed(2)}
                </p>
              </div>

              {s.description && (
                <p className="text-gray-400 text-sm mt-2 line-clamp-2">{s.description}</p>
              )}

              {isAdmin && (
                <div className="flex justify-end gap-4 mt-4 pt-3 border-t border-white/5">
                  <button
                    onClick={() => { setEditingService(s); setShowModal(true) }}
                    className="text-xs text-blue-400 hover:text-blue-300 font-bold transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(s)}
                    className="text-xs text-red-400 hover:text-red-300 font-bold transition-colors"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modals */}
      {showModal && (
        <ServiceModal
          service={editingService}
          cities={cities}
          onClose={() => { setShowModal(false); setEditingService(null) }}
          onSaved={handleSaved}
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