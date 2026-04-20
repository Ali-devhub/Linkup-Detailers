import { useState, useMemo, useCallback } from 'react'
import { useApp } from '../context/AppContext'
import * as api from '../api'
import ModalPortal from '../components/ModalPortal'
import { buildInvoicePdf } from '../utils/pdf'

function formatDate(dateStr) {
  if (!dateStr) return '—'
  const [y, m, d] = String(dateStr).split(/[T ]/)[0].split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  return `${d} ${months[m - 1]} ${y}`
}
function formatTime(t) {
  if (!t) return ''
  const [h, min] = t.split(':')
  const hr = parseInt(h)
  return `${hr % 12 || 12}:${min} ${hr >= 12 ? 'PM' : 'AM'}`
}
const STATUS_COLOR = {
  Done: 'text-emerald-400',
  Cancelled: 'text-red-400',
  Rescheduled: 'text-yellow-400',
  Booked: 'text-blue-400',
}

function ConfirmModal({ title, message, onConfirm, onCancel }) {
  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="modal-box glass-high w-full max-w-sm p-6 animate-fade-in text-center border border-gray-700" style={{margin:"auto",width:"100%"}}>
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

// ── Invoice Creation Modal ────────────────────────────────────────────────────
function InvoiceModal({ techId, type, technicians, appointments, services, invoices, onClose, onSaved }) {
  const tech = technicians.find(t => Number(t.id) === Number(techId))
  const isCustomer = type === 'customer'
  const [selectedIds, setSelectedIds] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const invoicedIds = invoices
    .filter(inv => inv.type === type)
    .flatMap(inv => inv.appointmentIds || [])

  const availableApps = appointments.filter(a => {
    const matchTech = Number(a.tech_id) === Number(techId) || a.tech === tech?.name
    const isDone = a.status === 'Done'
    const notInvoiced = !invoicedIds.some(id => Number(id) === Number(a.id))
    const customerCheck = type === 'customer' ? (!a.customer_invoiced && notInvoiced) : notInvoiced
    return matchTech && isDone && customerCheck
  })

  const toggleAll = (checked) => {
    if (checked) setSelectedIds(availableApps.map(a => a.id))
    else setSelectedIds([])
  }

  const toggleOne = (id) => setSelectedIds(prev =>
    prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
  )

  const handleSubmit = async () => {
    if (selectedIds.length === 0) { setError('Select at least one appointment.'); return }
    setError('')
    const selectedApps = appointments.filter(a => selectedIds.includes(a.id))
    let totalAmount = 0
    if (isCustomer) {
      totalAmount = selectedApps.reduce((s, a) => s + Number(a.price || 0), 0)
    } else {
      selectedApps.forEach(a => {
        const cut = Number(a.price || 0) * (Number(a.cutPercent || 0) / 100)
        totalAmount += Number(a.price || 0) - cut
      })
    }
    setSaving(true)
    try {
      const saved = await api.createInvoice({
        tech_id: techId,
        type,
        date: new Date().toLocaleDateString('en-CA'),
        status: 'Unpaid',
        total_amount: totalAmount,
        appointment_ids: selectedIds,
      })
      if (saved) {
        const inv = {
          id:             Number(saved.id),
          techId:         Number(saved.tech_id),
          type:           saved.type,
          date:           saved.date,
          appointmentIds: (saved.appointment_ids || selectedIds).map(Number),
          status:         saved.status || 'Unpaid',
          totalAmount:    Number(saved.total_amount || totalAmount),
        }
        const doc = buildInvoicePdf(inv, technicians, appointments, services)
        if (doc) doc.save(`invoice-${inv.id}.pdf`)
      }
      onSaved()
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to create invoice')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="modal-box glass-high w-full max-w-lg border border-gray-700 animate-fade-in flex flex-col" style={{ maxHeight: '85vh' }}>
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-white">
              {isCustomer ? 'Customer Invoice' : 'Tech Payout Invoice'}
            </h2>
            <p className="text-xs text-gray-400">{tech?.name}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>
        <div className="overflow-y-auto flex-1 p-4 space-y-2">
          {error && <div className="px-4 py-3 rounded-lg bg-red-900/30 border border-red-700 text-red-400 text-sm mb-2">{error}</div>}
          {availableApps.length === 0 ? (
            <p className="text-gray-500 text-center py-8">No uninvoiced completed appointments.</p>
          ) : (
            <>
              {!isCustomer && (
                <label className="flex items-center justify-between bg-gray-800/50 p-3 rounded-lg border border-gray-600 cursor-pointer mb-2">
                  <span className="font-bold text-gray-300 text-sm">Select All</span>
                  <input type="checkbox"
                    checked={selectedIds.length === availableApps.length}
                    onChange={e => toggleAll(e.target.checked)}
                    className="h-5 w-5 rounded" />
                </label>
              )}
              {availableApps.map(app => {
                const svc = services.find(s => s.id === app.serviceId) || { name: 'N/A' }
                const cut = Number(app.price || 0) * (Number(app.cutPercent || 0) / 100)
                const display = isCustomer ? Number(app.price || 0) : Number(app.price || 0) - cut
                const inputType = isCustomer ? 'radio' : 'checkbox'
                const checked = isCustomer ? selectedIds[0] === app.id : selectedIds.includes(app.id)
                return (
                  <label key={app.id}
                    className="flex items-center bg-gray-900/40 p-3 rounded-lg hover:bg-gray-700/60 cursor-pointer border border-transparent hover:border-gray-600 transition-all">
                    <input type={inputType} checked={checked}
                      onChange={() => { if (isCustomer) setSelectedIds([app.id]); else toggleOne(app.id) }}
                      className="h-5 w-5 rounded shrink-0" />
                    <div className="ml-3 flex-1 min-w-0">
                      <p className="font-bold text-gray-200 text-sm truncate">
                        {app.name} — <span className="text-blue-400">{svc.name}</span>
                      </p>
                      <p className="text-xs text-gray-400">
                        {app.date} · {isCustomer ? 'Total' : 'Earned'}: ${display.toFixed(2)}
                      </p>
                    </div>
                  </label>
                )
              })}
            </>
          )}
        </div>
        <div className="p-4 border-t border-white/10 flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white text-sm">Cancel</button>
          <button onClick={handleSubmit} disabled={saving || selectedIds.length === 0}
            className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
            {saving ? 'Creating...' : 'Create Invoice'}
          </button>
        </div>
      </div>
    </div></ModalPortal>
  )
}

function TechModal({ tech, cities, onClose, onSaved }) {
  const isEdit = !!tech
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
      phone: fd.get('phone'),
      address: fd.get('address'),
      city: fd.get('city'),
      description: fd.get('description'),
      serviceAreas: fd.get('serviceAreas'),
      avatar: fd.get('avatar') || null,
    }
    if (!isEdit || password) payload.password = password
    setSaving(true)
    try {
      if (isEdit) {
        await api.updateTechnician(tech.id, payload)
      } else {
        await api.createTechnician(payload)
      }
      onSaved()
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to save technician')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="modal-box glass-high w-full max-w-lg animate-fade-in border border-gray-700" style={{margin:"auto",width:"100%"}}>
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <h2 className="text-lg font-black text-white">{isEdit ? 'Edit Technician' : 'New Technician'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-900/30 border border-red-700 text-red-400 text-sm">{error}</div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Full Name *</label>
              <input name="name" required defaultValue={tech?.name || ''} className={inputCls} placeholder="John Doe" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Email *</label>
              <input name="email" type="email" required defaultValue={tech?.email || ''} className={inputCls} placeholder="john@email.com" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">
                Password {isEdit ? '(leave blank to keep)' : '*'}
              </label>
              <input name="password" type="text" required={!isEdit}
                defaultValue={tech?.password || ''} className={inputCls} placeholder="••••••••" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Phone</label>
              <input name="phone" defaultValue={tech?.phone || ''} className={inputCls} placeholder="+1 555 000 0000" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">City</label>
              <select name="city" defaultValue={tech?.city || ''} className={inputCls}>
                <option value="">No City</option>
                {cities.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Address</label>
              <input name="address" defaultValue={tech?.address || ''} className={inputCls} placeholder="123 Main St" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Service Areas</label>
              <input name="serviceAreas" defaultValue={tech?.serviceAreas || tech?.service_areas || ''} className={inputCls} placeholder="e.g. North Seattle, Bellevue" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Description</label>
              <textarea name="description" rows={2} defaultValue={tech?.description || ''}
                className={inputCls} placeholder="Brief bio or notes..." />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Avatar URL</label>
              <input name="avatar" defaultValue={tech?.avatar || ''} className={inputCls} placeholder="https://..." />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={saving}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Technician'}
            </button>
          </div>
        </form>
      </div>
    </div></ModalPortal>
  )
}

function TechDetailDrawer({ tech, appointments, services, invoices, onClose, isAdmin, onInvoiceCreated }) {
  const [invoiceModal, setInvoiceModal] = useState(null) // 'tech_payout' | 'customer' | null

  const techApps = appointments.filter(a =>
    Number(a.tech_id) === Number(tech.id) ||
    (a.tech === tech.name && a.city === tech.city)
  )
  const completedApps = techApps.filter(a => a.status === 'Done')
  const totalJobs = techApps.length
  const completedJobs = completedApps.length
  const totalRevenue = completedApps.reduce((sum, a) => {
    const cut = Number(a.price || 0) * (Number(a.cutPercent || a.cut_percent || 0) / 100)
    return sum + (Number(a.price || 0) - cut)
  }, 0)
  const initial = tech.name?.charAt(0).toUpperCase() || '?'

  return (
    <>
      <ModalPortal>
      <div className="fixed inset-0 bg-black/60 z-40 flex justify-end" onClick={onClose}>
        <div
          className="w-full max-w-lg h-full glass-high border-l border-white/10 flex flex-col overflow-hidden animate-fade-in"
          onClick={e => e.stopPropagation()}
        >
          {/* Header */}
          <div className="p-6 border-b border-white/10 flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center text-2xl font-black text-white">
                {initial}
              </div>
              <div>
                <h2 className="text-xl font-black text-white">{tech.name}</h2>
                <p className="text-xs text-blue-400 font-bold uppercase tracking-widest">{tech.city || 'No City'}</p>
                <div className="flex flex-col gap-0.5 mt-1">
                  <span className="text-xs text-gray-400">{tech.phone || 'No phone'}</span>
                  <span className="text-xs text-gray-400 truncate max-w-[200px]">{tech.email || 'No email'}</span>
                </div>
              </div>
            </div>
            <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-3 gap-4 p-4 border-b border-white/10">
            {[
              { label: 'Total Jobs', value: totalJobs, color: 'text-white' },
              { label: 'Completed', value: completedJobs, color: 'text-emerald-400' },
              { label: 'Revenue', value: `$${totalRevenue.toFixed(2)}`, color: 'text-blue-400' },
            ].map(s => (
              <div key={s.label} className="text-center bg-white/5 rounded-xl p-3 border border-white/5">
                <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest">{s.label}</p>
                <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* Invoice buttons */}
          {isAdmin && (
            <div className="p-4 border-b border-white/10 grid grid-cols-2 gap-3">
              <button
                onClick={() => setInvoiceModal('tech_payout')}
                className="py-2.5 px-4 bg-blue-600/20 hover:bg-blue-600/40 border border-blue-500/30 text-blue-400 font-bold rounded-xl text-sm transition-all flex items-center justify-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Tech Payout
              </button>
              <button
                onClick={() => setInvoiceModal('customer')}
                className="py-2.5 px-4 bg-emerald-600/20 hover:bg-emerald-600/40 border border-emerald-500/30 text-emerald-400 font-bold rounded-xl text-sm transition-all flex items-center justify-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                Customer Invoice
              </button>
            </div>
          )}

          {/* Info */}
          <div className="p-4 border-b border-white/10 space-y-2">
            {tech.description && <p className="text-sm text-gray-300">{tech.description}</p>}
            {(tech.serviceAreas || tech.service_areas) && (
              <p className="text-xs text-gray-500">
                <span className="font-bold text-gray-400">Service Areas: </span>
                {tech.serviceAreas || tech.service_areas}
              </p>
            )}
          </div>

          {/* Appointments list */}
          <div className="flex-1 overflow-y-auto p-4">
            <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3">
              Appointments ({techApps.length})
            </h3>
            {techApps.length === 0 ? (
              <p className="text-gray-500 text-sm text-center py-8">No appointments assigned.</p>
            ) : (
              <div className="space-y-2">
                {techApps.map(app => {
                  const svc = services.find(s => s.id === app.serviceId) || { name: 'N/A' }
                  return (
                    <div key={app.id} className="glass p-3 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-white">{app.name}</p>
                        <p className="text-xs text-gray-400">{formatDate(app.date)} {formatTime(app.time)}</p>
                        <p className="text-xs text-gray-500">{svc.name} · ${Number(app.price || 0).toFixed(2)}</p>
                      </div>
                      <span className={`text-xs font-black uppercase ${STATUS_COLOR[app.status] || 'text-gray-400'}`}>
                        {app.status}
                      </span>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
      </ModalPortal>

      {invoiceModal && (
        <InvoiceModal
          techId={tech.id}
          type={invoiceModal}
          technicians={[tech]}
          appointments={appointments}
          services={services}
          invoices={invoices}
          onClose={() => setInvoiceModal(null)}
          onSaved={() => { setInvoiceModal(null); onInvoiceCreated?.() }}
        />
      )}
    </>
  )
}

export default function Technicians() {
  const {
    technicians, setTechnicians,
    appointments, setAppointments, normalizeAppointment,
    invoices, setInvoices, normalizeInvoice,
    services, cities,
    filterByCity, isAdmin,
  } = useApp()

  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingTech, setEditingTech] = useState(null)
  const [detailTech, setDetailTech] = useState(null)
  const [confirm, setConfirm] = useState(null)

  const filtered = useMemo(() => {
    let list = filterByCity(technicians)
    if (search) list = list.filter(t => t.name?.toLowerCase().includes(search.toLowerCase()))
    return list
  }, [technicians, filterByCity, search])

  const handleSaved = useCallback(async () => {
    setShowModal(false)
    setEditingTech(null)
    const data = await api.getTechnicians()
    setTechnicians(data.map(t => ({
      ...t,
      id: t.id ? Number(t.id) : null,
      serviceAreas: t.service_areas || t.serviceAreas || '',
    })))
  }, [setTechnicians])

  const handleDelete = useCallback((tech) => {
    setConfirm({
      title: 'Delete Technician',
      message: `Delete technician ${tech.name}? This will also remove their login access.`,
      onConfirm: async () => {
        await api.deleteTechnician(tech.id)
        const data = await api.getTechnicians()
        setTechnicians(data.map(t => ({
          ...t,
          id: t.id ? Number(t.id) : null,
          serviceAreas: t.service_areas || t.serviceAreas || '',
        })))
        setConfirm(null)
        if (detailTech?.id === tech.id) setDetailTech(null)
      }
    })
  }, [setTechnicians, detailTech])

  const handleInvoiceCreated = useCallback(async () => {
    const [invData, appData] = await Promise.all([api.getInvoices(), api.getAppointments()])
    setInvoices(invData.map(normalizeInvoice))
    setAppointments(appData.map(normalizeAppointment))
  }, [setInvoices, setAppointments, normalizeInvoice, normalizeAppointment])

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white">Technicians</h1>
          <p className="text-gray-400 text-sm">{filtered.length} detailers</p>
        </div>
        {isAdmin && (
          <button
            onClick={() => { setEditingTech(null); setShowModal(true) }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Add Technician
          </button>
        )}
      </div>

      <input
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="Search technicians..."
        className="input-glass px-3 py-2 text-sm w-full sm:w-64"
      />

      {filtered.length === 0 ? (
        <div className="text-center py-16 text-gray-500">No technicians found.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(t => {
            const techApps = appointments.filter(a =>
              (Number(a.tech_id) === Number(t.id) || (a.tech === t.name && a.city === t.city))
            )
            const totalJobs = techApps.length
            const totalRevenue = techApps
              .filter(a => a.status === 'Done')
              .reduce((sum, a) => {
                const cut = Number(a.price || 0) * (Number(a.cutPercent || a.cut_percent || 0) / 100)
                return sum + (Number(a.price || 0) - cut)
              }, 0)
            const initial = t.name?.charAt(0).toUpperCase() || '?'

            return (
              <div
                key={t.id}
                onClick={() => setDetailTech(t)}
                className="glass rounded-3xl overflow-hidden transition-all hover:scale-[1.02] hover:border-blue-500/50 cursor-pointer group border border-transparent"
              >
                <div className="p-5">
                  <div className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center text-white text-2xl font-black border-2 border-blue-500/30 shadow-xl group-hover:rotate-3 transition-transform shrink-0">
                      {initial}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-lg font-black text-white tracking-tight truncate">{t.name}</h3>
                      <p className="text-xs text-blue-400 font-bold uppercase tracking-widest">{t.city || 'No City'}</p>
                      <p className="text-xs text-gray-400 truncate">{t.phone || 'No phone'}</p>
                      <p className="text-xs text-gray-400 truncate max-w-[160px]">{t.email || 'No email'}</p>
                    </div>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 bg-white/5 p-3 rounded-2xl border border-white/5">
                    <div className="text-center">
                      <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest">Total Jobs</p>
                      <p className="text-xl font-bold text-white">{totalJobs}</p>
                    </div>
                    <div className="text-center border-l border-white/10">
                      <p className="text-[10px] text-gray-500 uppercase font-black tracking-widest">Revenue</p>
                      <p className="text-xl font-bold text-emerald-400">${totalRevenue.toFixed(2)}</p>
                    </div>
                  </div>
                  {t.description && (
                    <p className="text-xs text-gray-400 mt-3 line-clamp-2">{t.description}</p>
                  )}
                </div>
                {isAdmin && (
                  <div className="bg-white/5 px-4 py-2.5 flex justify-end gap-4 border-t border-white/5">
                    <button
                      onClick={e => { e.stopPropagation(); setEditingTech(t); setShowModal(true) }}
                      className="text-xs text-blue-400 hover:text-blue-300 font-bold transition-colors"
                    >Edit</button>
                    <button
                      onClick={e => { e.stopPropagation(); handleDelete(t) }}
                      className="text-xs text-red-400 hover:text-red-300 font-bold transition-colors"
                    >Delete</button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {showModal && (
        <TechModal
          tech={editingTech}
          cities={cities}
          onClose={() => { setShowModal(false); setEditingTech(null) }}
          onSaved={handleSaved}
        />
      )}

      {detailTech && (
        <TechDetailDrawer
          tech={detailTech}
          appointments={appointments}
          services={services}
          invoices={invoices}
          onClose={() => setDetailTech(null)}
          isAdmin={isAdmin}
          onInvoiceCreated={handleInvoiceCreated}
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