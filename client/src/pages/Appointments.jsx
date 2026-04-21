import { useState, useMemo, useCallback } from 'react'
import { useApp } from '../context/AppContext'
import * as api from '../api'
import { downloadAppointmentPdf } from '../utils/pdf'
import ModalPortal from '../components/ModalPortal'


function normalizeDate(val) {
  if (!val) return ''
  return String(val).split(/[T ]/)[0]
}
function formatDate(dateStr) {
  if (!dateStr) return '—'
  const [y, m, d] = String(dateStr).split(/[T ]/)[0].split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const days = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  return `${days[dt.getDay()]} ${d} ${months[m - 1]}`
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
const CUT_COLOR = {
  Received: 'text-emerald-400',
  Pending: 'text-yellow-400',
}

function ConfirmModal({ title, message, onConfirm, onCancel, isError = false }) {
  return (
    <ModalPortal><div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.88)",zIndex:9999,display:"flex",alignItems:"center",justifyContent:"center",padding:"1rem"}}>
      <div className="modal-box glass-high w-full max-w-sm p-6 animate-fade-in text-center border border-gray-700">
        <div className={`mx-auto flex items-center justify-center h-12 w-12 rounded-full mb-4 border ${isError ? 'bg-orange-900/50 border-orange-700' : 'bg-red-900/50 border-red-700'}`}>
          <svg className={`h-6 w-6 ${isError ? 'text-orange-400' : 'text-red-500'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
        <p className="text-sm text-gray-400 mb-6">{message}</p>
        <div className="flex gap-3 justify-center">
          {!isError && (
            <button onClick={onCancel} className="flex-1 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg font-medium">Cancel</button>
          )}
          <button onClick={onConfirm} className={`flex-1 px-4 py-2 ${isError ? 'bg-orange-600 hover:bg-orange-700' : 'bg-red-600 hover:bg-red-700'} text-white rounded-lg font-medium`}>
            {isError ? 'OK' : 'Confirm'}
          </button>
        </div>
      </div>
    </div></ModalPortal>
  )
}

function AppointmentModal({ appointment, cities, technicians, services, campaigns, onClose, onSaved, invoices }) {
  const isEdit = !!appointment
  const [selectedCity, setSelectedCity] = useState(appointment?.city || '')
  const [selectedServiceIds, setSelectedServiceIds] = useState(appointment?.serviceIds?.map(Number) || [])
  const [showServicePicker, setShowServicePicker] = useState(false)
  const [price, setPrice] = useState(appointment?.price || 0)
  const [cutPercent, setCutPercent] = useState(appointment?.cutPercent || appointment?.cut_percent || 35)
  const [status, setStatus] = useState(appointment?.status || 'Booked')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const cutAmount = (Number(price || 0) * (Number(cutPercent || 0) / 100)).toFixed(2)
  const techPayout = (Number(price || 0) - Number(cutAmount)).toFixed(2)

  const cityTechs = technicians.filter(t => {
    if (!t.city) return false
    const arr = t.city.split(',').map(c => c.trim().toLowerCase())
    return arr.includes('all') || arr.includes(selectedCity.toLowerCase())
  })

  const cityCampaigns = campaigns.filter(c => {
    if (!c.city) return false
    const arr = c.city.split(',').map(x => x.trim().toLowerCase())
    return arr.includes('all') || arr.includes(selectedCity.toLowerCase())
  })

  const cityServices = services.filter(s => s.city === selectedCity)
  const selectedServices = services.filter(s => selectedServiceIds.includes(Number(s.id)))

  const handleServiceToggle = (sId) => {
    setSelectedServiceIds(prev =>
      prev.includes(sId) ? prev.filter(id => id !== sId) : [...prev, sId]
    )
  }

  const handleServiceConfirm = () => {
    const total = services
      .filter(s => selectedServiceIds.includes(Number(s.id)))
      .reduce((sum, s) => sum + Number(s.price || 0), 0)
    if (total > 0) setPrice(total)
    setShowServicePicker(false)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const fd = new FormData(e.target)

    if (selectedServiceIds.length === 0) {
      setError('Please select at least one service.')
      return
    }
    const techId = fd.get('tech') ? parseInt(fd.get('tech')) : null
    if (!techId) {
      setError('Please assign a technician.')
      return
    }

    const techObj = technicians.find(t => t.id === techId)
    const techName = techObj?.name || ''

    if (isEdit && appointment?.id) {
      const linked = invoices.find(inv =>
        (inv.appointmentIds || []).map(Number).includes(Number(appointment.id))
      )
      if (linked && ['Booked', 'Rescheduled', 'Cancelled'].includes(status)) {
        setError(`This appointment is part of Invoice #${linked.id}. Delete the invoice before changing status.`)
        return
      }
    }

    const payload = {
      name: fd.get('name'),
      number: fd.get('number'),
      vehicle: fd.get('vehicle'),
      address: fd.get('address'),
      city: fd.get('city'),
      notes: fd.get('notes') || '',
      service_id: selectedServiceIds[0],
      service_ids: selectedServiceIds,
      tech_id: techId,
      tech: techName,
      status,
      date: fd.get('date') || null,
      time: fd.get('time') || null,
      price: Number(price || 0),
      cut_percent: Number(cutPercent || 0),
      cut_status: fd.get('cut_status') || 'Pending',
      campaign_id: fd.get('campaign') ? parseInt(fd.get('campaign')) : null,
    }

    setSaving(true)
    try {
      if (isEdit) {
        await api.updateAppointment(appointment.id, payload)
      } else {
        await api.createAppointment(payload)
      }
      onSaved()
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to save appointment')
    } finally {
      setSaving(false)
    }
  }

  const inputCls = 'input-glass w-full px-3 py-2 text-sm'

  return (
    <ModalPortal><div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.88)",zIndex:9999,display:"flex",alignItems:"center",justifyContent:"center",padding:"1rem"}}>
      <div className="glass-high w-full animate-fade-in border border-gray-700" style={{maxWidth:"1100px",maxHeight:"90vh",overflowY:"auto"}}>
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <h2 className="text-lg font-black text-white">{isEdit ? 'Edit Appointment' : 'New Appointment'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="p-5">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-900/30 border border-red-700 text-red-400 text-sm mb-4">{error}</div>
          )}

          {/* ── Row 1: Client Info ── */}
          <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest border-b border-white/10 pb-1 mb-3">Client Info</p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Client Name *</label>
              <input name="name" required defaultValue={appointment?.name || ''} className={inputCls} placeholder="John Doe" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Phone</label>
              <input name="number" defaultValue={appointment?.number || ''} className={inputCls} placeholder="+1 555 000 0000" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Vehicle</label>
              <input name="vehicle" defaultValue={appointment?.vehicle || ''} className={inputCls} placeholder="2020 Toyota Camry" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">City *</label>
              <select name="city" required value={selectedCity}
                onChange={e => { setSelectedCity(e.target.value); setSelectedServiceIds([]) }}
                className={inputCls}>
                <option value="">Select City</option>
                {cities.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div className="col-span-2 lg:col-span-2">
              <label className="block text-xs text-gray-400 mb-1">Address</label>
              <input name="address" defaultValue={appointment?.address || ''} className={inputCls} placeholder="123 Main St" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Date</label>
              <input name="date" type="date" defaultValue={normalizeDate(appointment?.date)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Time</label>
              <input name="time" type="time" step="900" defaultValue={appointment?.time || ''} className={inputCls} />
            </div>
          </div>

          {/* ── Row 2: Job Details ── */}
          <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest border-b border-white/10 pb-1 mb-3">Job Details</p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Services *</label>
              <button type="button"
                onClick={() => selectedCity ? setShowServicePicker(true) : setError('Select a city first')}
                className="input-glass w-full px-3 py-2 text-sm text-left truncate">
                {selectedServices.length > 0
                  ? <span className="text-white">{selectedServices.map(s => s.name).join(', ')}</span>
                  : <span className="text-gray-500 italic">Select Services...</span>}
              </button>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Technician *</label>
              <select name="tech" required defaultValue={appointment?.tech_id || ''} className={inputCls}>
                <option value="">Assign Tech</option>
                {cityTechs.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Campaign</label>
              <select name="campaign" defaultValue={appointment?.campaignId || ''} className={inputCls}>
                <option value="">No Campaign</option>
                {cityCampaigns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Status</label>
              <select name="status" value={status} onChange={e => setStatus(e.target.value)} className={inputCls}>
                <option value="Booked">Booked</option>
                <option value="Done">Done</option>
                <option value="Rescheduled">Rescheduled</option>
                <option value="Cancelled">Cancelled</option>
              </select>
            </div>
            <div className="col-span-2 lg:col-span-4">
              <label className="block text-xs text-gray-400 mb-1">Notes</label>
              <textarea name="notes" rows={2} defaultValue={appointment?.notes || ''}
                className={inputCls} placeholder="Internal notes..." />
            </div>
          </div>

          {/* ── Row 3: Financials ── */}
          <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest border-b border-white/10 pb-1 mb-3">Financials</p>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">Job Price ($)</label>
              <input type="number" step="0.01" value={price}
                onChange={e => setPrice(e.target.value)}
                className={`${inputCls} font-bold text-blue-400`} placeholder="0.00" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Company Cut (%)</label>
              <input name="cut_percent" type="number" step="0.01"
                value={cutPercent} onChange={e => setCutPercent(e.target.value)}
                className={inputCls} placeholder="35" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Cut Status</label>
              <select name="cut_status" defaultValue={appointment?.cutStatus || 'Pending'} className={inputCls}>
                <option value="Pending">Pending</option>
                <option value="Received" disabled={status !== 'Done'}>Received</option>
              </select>
            </div>
            <div className="flex flex-col justify-end">
              <label className="block text-xs text-gray-400 mb-1">Company Cut ($)</label>
              <div className="input-glass px-3 py-2 text-sm text-emerald-400 font-mono font-bold">${cutAmount}</div>
            </div>
          </div>

          {/* Payout summary */}
          <div className="grid grid-cols-2 gap-3 mb-4">
            <div className="bg-blue-900/20 rounded-xl p-3 border border-blue-500/20 text-center">
              <p className="text-[10px] text-gray-400 uppercase tracking-wider">Tech Payout</p>
              <p className="text-xl font-black text-blue-400">${techPayout}</p>
            </div>
            <div className="bg-emerald-900/20 rounded-xl p-3 border border-emerald-500/20 text-center">
              <p className="text-[10px] text-gray-400 uppercase tracking-wider">Company Keeps</p>
              <p className="text-xl font-black text-emerald-400">${cutAmount}</p>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-white/10">
            <button type="button" onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={saving}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Save Appointment'}
            </button>
          </div>
        </form>
      </div>

      {showServicePicker && (
        <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.75)",zIndex:10000,display:"flex",alignItems:"center",justifyContent:"center",padding:"1rem"}}>
          <div className="modal-box glass-high w-full max-w-sm border border-gray-700 animate-fade-in flex flex-col" style={{ maxHeight: '80vh' }}>
            <div className="p-4 border-b border-gray-700 flex justify-between items-center">
              <h3 className="font-bold text-white">Select Services</h3>
              <button onClick={() => setShowServicePicker(false)} className="text-gray-400 hover:text-white">&times;</button>
            </div>
            <div className="overflow-y-auto p-3 space-y-2 flex-grow">
              {cityServices.length === 0
                ? <p className="text-gray-500 text-sm text-center py-4">No services for this city.</p>
                : cityServices.map(s => (
                  <label key={s.id} className="flex items-center gap-3 bg-gray-800/50 p-3 rounded-lg border border-gray-700 hover:bg-gray-700 cursor-pointer">
                    <input type="checkbox" checked={selectedServiceIds.includes(Number(s.id))}
                      onChange={() => handleServiceToggle(Number(s.id))}
                      className="h-5 w-5 rounded" />
                    <div>
                      <p className="text-white font-medium text-sm">{s.name}</p>
                      <p className="text-xs text-gray-500">${Number(s.price).toFixed(2)}</p>
                    </div>
                  </label>
                ))
              }
            </div>
            <div className="p-3 border-t border-gray-700 flex justify-end gap-2">
              <button onClick={() => setShowServicePicker(false)} className="px-4 py-2 text-sm text-gray-400 hover:text-white">Cancel</button>
              <button onClick={handleServiceConfirm} className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-bold rounded-xl">Confirm</button>
            </div>
          </div>
        </div>
      )}
    </div>
    </ModalPortal>
  )
}

function AppointmentDetail({ app, services, campaigns, invoices, onClose, onMarkDone }) {
  const campaign = campaigns.find(c => Number(c.id) === Number(app.campaignId))
  const selectedServices = services.filter(s => (app.serviceIds || []).map(Number).includes(Number(s.id)))
  const invoice = invoices.find(inv => (inv.appointmentIds || []).map(Number).includes(Number(app.id)))
  const cutAmount = (Number(app.price || 0) * (Number(app.cutPercent || 0) / 100)).toFixed(2)
  const techPayout = (Number(app.price || 0) - Number(cutAmount)).toFixed(2)

  return (
    <ModalPortal><div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.88)",zIndex:9999,display:"flex",alignItems:"center",justifyContent:"center",padding:"1rem"}}>
      <div className="modal-box glass-high w-full max-w-2xl border border-gray-700 animate-fade-in p-6">
        <div className="flex items-center justify-between mb-6">
          <h3 className="text-lg font-black text-white">Appointment Details</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white">&times;</button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
          <div className="space-y-3">
            {[
              ['Client', app.name],
              ['Phone', app.number],
              ['Vehicle', app.vehicle],
              ['Address', app.address],
              ['City', app.city],
              ['Date', formatDate(app.date)],
              ['Time', formatTime(app.time)],
            ].map(([label, val]) => (
              <div key={label}>
                <p className="text-[10px] font-black uppercase text-gray-500 tracking-widest">{label}</p>
                <p className="text-white text-sm">{val || '—'}</p>
              </div>
            ))}
          </div>
          <div className="space-y-3">
            {[
              ['Services', selectedServices.map(s => s.name).join(', ') || '—'],
              ['Technician', app.tech || '—'],
              ['Campaign', campaign?.name || 'None (Organic)'],
            ].map(([label, val]) => (
              <div key={label}>
                <p className="text-[10px] font-black uppercase text-gray-500 tracking-widest">{label}</p>
                <p className="text-white text-sm">{val}</p>
              </div>
            ))}
            <div>
              <p className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Status</p>
              <p className={`text-sm font-bold ${STATUS_COLOR[app.status] || 'text-white'}`}>{app.status}</p>
            </div>
            {invoice && (
              <div>
                <p className="text-[10px] font-black uppercase text-gray-500 tracking-widest">Invoice</p>
                <p className={`text-sm font-bold ${invoice.status === 'Paid' ? 'text-emerald-400' : 'text-yellow-400'}`}>
                  #{invoice.id} — {invoice.status}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Pricing breakdown */}
        <div className="grid grid-cols-3 gap-3 mb-6 bg-white/5 rounded-xl p-4 border border-white/10">
          <div className="text-center">
            <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Job Price</p>
            <p className="text-lg font-black text-white">${Number(app.price || 0).toFixed(2)}</p>
          </div>
          <div className="text-center border-x border-white/10">
            <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Company Cut ({app.cutPercent || 0}%)</p>
            <p className="text-lg font-black text-emerald-400">${cutAmount}</p>
            <p className={`text-[10px] font-black uppercase mt-1 ${CUT_COLOR[app.cutStatus] || 'text-gray-400'}`}>
              {app.cutStatus || 'Pending'}
            </p>
          </div>
          <div className="text-center">
            <p className="text-[10px] text-gray-500 uppercase tracking-widest mb-1">Tech Payout</p>
            <p className="text-lg font-black text-blue-400">${techPayout}</p>
          </div>
        </div>

        {app.notes && (
          <div className="mb-6 p-3 bg-white/5 rounded-xl border border-white/10">
            <p className="text-[10px] font-black uppercase text-gray-500 tracking-widest mb-1">Notes</p>
            <p className="text-gray-300 text-sm italic">"{app.notes}"</p>
          </div>
        )}

        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg font-medium text-sm">Close</button>
          {app.status !== 'Done' && app.status !== 'Cancelled' && (
            <button onClick={() => onMarkDone(app.id)}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg font-medium text-sm">
              Mark as Done
            </button>
          )}
        </div>
      </div>
    </div></ModalPortal>
  )
}

export default function Appointments() {
  const {
    appointments, setAppointments, normalizeAppointment,
    technicians, services, campaigns, invoices,
    cities, filterByCity, isDateInRange,
    isAdmin, isEmployee, currentUser,
  } = useApp()

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [techFilter, setTechFilter] = useState('all')
  const [showModal, setShowModal] = useState(false)
  const [editingApp, setEditingApp] = useState(null)
  const [detailApp, setDetailApp] = useState(null)
  const [confirm, setConfirm] = useState(null)

  const filtered = useMemo(() => {
    let list = []
    if (isAdmin || isEmployee) {
      list = filterByCity(appointments)
    } else {
      list = appointments.filter(a =>
        (a.tech_id && currentUser?.id && Number(a.tech_id) === Number(currentUser.id)) ||
        a.tech === currentUser?.name
      )
    }
    list = list.filter(a => isDateInRange(a.date))
    if (search) list = list.filter(a =>
      a.name?.toLowerCase().includes(search.toLowerCase()) ||
      a.vehicle?.toLowerCase().includes(search.toLowerCase())
    )
    if (statusFilter !== 'all') list = list.filter(a => a.status === statusFilter)
    if (techFilter !== 'all') list = list.filter(a => String(a.tech_id) === techFilter)
    return list
  }, [appointments, filterByCity, isDateInRange, search, statusFilter, techFilter, isAdmin, isEmployee, currentUser])

  const handleSaved = useCallback(async () => {
    setShowModal(false)
    setEditingApp(null)
    const data = await api.getAppointments()
    setAppointments(data.map(normalizeAppointment))
  }, [setAppointments, normalizeAppointment])

  const handleDelete = useCallback((app) => {
    // Block if invoiced
    const isInvoiced = invoices.some(inv =>
      (inv.appointmentIds || []).map(Number).includes(Number(app.id))
    )
    if (isInvoiced) {
      setConfirm({
        title: 'Cannot Delete',
        message: `This appointment is linked to an invoice. Delete the invoice first before removing this appointment.`,
        isError: true,
        onConfirm: () => setConfirm(null),
        onCancel: () => setConfirm(null),
      })
      return
    }
    // Block if Done
    if (app.status === 'Done') {
      setConfirm({
        title: 'Cannot Delete',
        message: `Completed appointments cannot be deleted. Change the status first if needed.`,
        isError: true,
        onConfirm: () => setConfirm(null),
        onCancel: () => setConfirm(null),
      })
      return
    }
    setConfirm({
      title: 'Delete Appointment',
      message: `Delete appointment for ${app.name}? This cannot be undone.`,
      onConfirm: async () => {
        await api.deleteAppointment(app.id)
        const data = await api.getAppointments()
        setAppointments(data.map(normalizeAppointment))
        setConfirm(null)
      }
    })
  }, [setAppointments, normalizeAppointment, invoices])

  const handleMarkDone = useCallback(async (id) => {
    const app = appointments.find(a => a.id === id)
    if (!app) return
    const payload = {
      ...app, status: 'Done',
      service_id: app.serviceId, service_ids: app.serviceIds,
      tech_id: app.tech_id, cut_percent: app.cutPercent,
      cut_status: app.cutStatus, campaign_id: app.campaignId
    }
    await api.updateAppointment(id, payload)
    const data = await api.getAppointments()
    setAppointments(data.map(normalizeAppointment))
    setDetailApp(null)
  }, [appointments, setAppointments, normalizeAppointment])

  const visibleTechs = filterByCity(technicians)

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white">Appointments</h1>
          <p className="text-gray-400 text-sm">{filtered.length} total</p>
        </div>
        {(isAdmin || isEmployee) && (
          <button onClick={() => { setEditingApp(null); setShowModal(true) }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New Appointment
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <input value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Search client, vehicle..."
          className="input-glass px-3 py-2 text-sm flex-1 min-w-[180px]" />
        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}
          className="input-glass px-3 py-2 text-sm">
          <option value="all">All Status</option>
          <option value="Booked">Booked</option>
          <option value="Done">Done</option>
          <option value="Rescheduled">Rescheduled</option>
          <option value="Cancelled">Cancelled</option>
        </select>
        {(isAdmin || isEmployee) && (
          <select value={techFilter} onChange={e => setTechFilter(e.target.value)}
            className="input-glass px-3 py-2 text-sm">
            <option value="all">All Technicians</option>
            {visibleTechs.map(t => <option key={t.id} value={String(t.id)}>{t.name}</option>)}
          </select>
        )}
      </div>

      <div className="glass overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-gray-400 uppercase border-b border-white/10">
                <th className="px-4 py-3 text-left">#</th>
                <th className="px-4 py-3 text-left">Client</th>
                <th className="px-4 py-3 text-left">Date / Time</th>
                <th className="px-4 py-3 text-left hidden md:table-cell">Tech</th>
                <th className="px-4 py-3 text-left hidden lg:table-cell">Vehicle</th>
                <th className="px-4 py-3 text-left hidden lg:table-cell">City</th>
                <th className="px-4 py-3 text-right">Price</th>
                <th className="px-4 py-3 text-right hidden md:table-cell">Cut ($)</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center hidden md:table-cell">Cut Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="text-center text-gray-500 py-12">No appointments found.</td>
                </tr>
              ) : filtered.map((app, idx) => {
                const cutAmt = (Number(app.price || 0) * (Number(app.cutPercent || 0) / 100)).toFixed(2)
                return (
                  <tr key={app.id}
                    onClick={() => setDetailApp(app)}
                    className="border-b border-white/5 hover:bg-white/5 transition-all cursor-pointer">
                    <td className="px-4 py-3 text-gray-500 font-mono text-xs">{idx + 1}</td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-white">{app.name}</div>
                      <div className="text-xs text-gray-500">{app.address}</div>
                    </td>
                    <td className="px-4 py-3 text-gray-300">
                      <div>{formatDate(app.date)}</div>
                      <div className="text-xs text-gray-500">{formatTime(app.time)}</div>
                    </td>
                    <td className="px-4 py-3 text-gray-300 hidden md:table-cell">{app.tech || '—'}</td>
                    <td className="px-4 py-3 text-gray-300 hidden lg:table-cell">{app.vehicle}</td>
                    <td className="px-4 py-3 text-gray-300 hidden lg:table-cell">{app.city}</td>
                    <td className="px-4 py-3 text-right font-mono text-white">${Number(app.price || 0).toFixed(2)}</td>
                    <td className="px-4 py-3 text-right font-mono text-emerald-400 hidden md:table-cell">
                      ${cutAmt}
                      <div className="text-[10px] text-gray-500">{app.cutPercent || 0}%</div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-xs font-black uppercase ${STATUS_COLOR[app.status] || 'text-gray-400'}`}>
                        {app.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center hidden md:table-cell">
                      <span className={`text-xs font-black uppercase ${CUT_COLOR[app.cutStatus] || 'text-gray-400'}`}>
                        {app.cutStatus || 'Pending'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right" onClick={e => e.stopPropagation()}>
  <div className="flex justify-end gap-1">
    {(isAdmin || isEmployee) && (
      <button onClick={() => { setEditingApp(app); setShowModal(true) }}
        className="p-1.5 bg-blue-500/10 text-blue-400 rounded-lg hover:bg-blue-500 hover:text-white transition-all">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
        </svg>
      </button>
    )}
    <button onClick={() => downloadAppointmentPdf(app, services)}
      className="p-1.5 bg-emerald-500/10 text-emerald-400 rounded-lg hover:bg-emerald-500 hover:text-white transition-all">
      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
      </svg>
    </button>
    {isAdmin && (
      <button onClick={() => handleDelete(app)}
        className="p-1.5 bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500 hover:text-white transition-all">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
        </svg>
      </button>
    )}
  </div>
</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <AppointmentModal
          appointment={editingApp}
          cities={cities}
          technicians={technicians}
          services={services}
          campaigns={campaigns}
          invoices={invoices}
          onClose={() => { setShowModal(false); setEditingApp(null) }}
          onSaved={handleSaved}
        />
      )}

      {detailApp && (
        <AppointmentDetail
          app={detailApp}
          services={services}
          campaigns={campaigns}
          invoices={invoices}
          onClose={() => setDetailApp(null)}
          onMarkDone={handleMarkDone}
        />
      )}

      {confirm && (
        <ConfirmModal
          title={confirm.title}
          message={confirm.message}
          isError={confirm.isError}
          onConfirm={confirm.onConfirm}
          onCancel={confirm.onCancel || (() => setConfirm(null))}
        />
      )}
    </div>
  )
}