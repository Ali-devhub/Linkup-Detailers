import { useState, useMemo, useEffect, useCallback } from 'react'
import { useApp } from '../context/AppContext'
import { buildInvoicePdf } from '../utils/pdf'
import * as api from '../api'

// ── helpers ───────────────────────────────────────────────────────────────────
function formatTimeAMPM(t) {
  if (!t) return ''
  const [h, min] = t.split(':')
  const hr = parseInt(h)
  return `${hr % 12 || 12}:${min} ${hr >= 12 ? 'PM' : 'AM'}`
}

function showCopiedToast() {
  const existing = document.getElementById('linkup-copy-toast')
  if (existing) existing.remove()
  const toast = document.createElement('div')
  toast.id = 'linkup-copy-toast'
  toast.textContent = '✓ Message copied to clipboard'
  toast.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:#16a34a;color:#fff;padding:10px 20px;border-radius:12px;font-size:14px;font-weight:700;z-index:99999;pointer-events:none;box-shadow:0 4px 24px rgba(0,0,0,0.4);'
  document.body.appendChild(toast)
  setTimeout(() => toast.remove(), 2500)
}

async function sendAppointmentMessage(app, isTomorrow) {
  if (!app?.number) return
  const apptDate = app.date ? String(app.date).split(/[T ]/)[0] : ''
  let dateLabel = apptDate
  if (apptDate) {
    const [y, mo, d] = apptDate.split('-').map(Number)
    const months = ['January','February','March','April','May','June','July','August','September','October','November','December']
    dateLabel = `${months[mo-1]} ${d}, ${y}`
  }
  const message = `Hey ${app.name}, this is a healthy reminder for your appointment with us on ${dateLabel} for your ${app.vehicle}.\nLooking forward to see you😊`
  const phone = app.number.replace(/[^\d+]/g, '')
  try {
    await navigator.clipboard.writeText(message)
    showCopiedToast()
    window.location.href = `sms:${phone}?body=${encodeURIComponent(message)}`
  } catch (e) {
    try {
      await navigator.clipboard.writeText(message)
      showCopiedToast()
    } catch {}
  }
}

const TYPE_INFO = {
  alert:    { color: 'red',    borderColor: 'border-red-500',    bgColor: 'bg-red-500/20',    label: 'Payout Alert' },
  reminder: { color: 'yellow', borderColor: 'border-yellow-500', bgColor: 'bg-yellow-500/20', label: 'Tomorrow' },
  today:    { color: 'green',  borderColor: 'border-green-500',  bgColor: 'bg-green-500/20',  label: 'Today' },
  custom:   { color: 'blue',   borderColor: 'border-blue-500',   bgColor: 'bg-blue-500/20',   label: 'Reminder' },
}

function TypeIcon({ type, size = 'w-6 h-6' }) {
  const info = TYPE_INFO[type] || TYPE_INFO.custom
  if (type === 'alert') return (
    <svg className={`${size} text-${info.color}-400`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
  )
  if (type === 'reminder' || type === 'today') return (
    <svg className={`${size} text-${info.color}-400`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  )
  return (
    <svg className={`${size} text-${info.color}-400`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />
    </svg>
  )
}

// ── Add Custom Notification Modal ─────────────────────────────────────────────
function AddCustomModal({ onClose, onAdded }) {
  const [text, setText] = useState('')
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA'))

  const handleSave = () => {
    if (!text.trim()) return
    const existing = JSON.parse(localStorage.getItem('customNotifications') || '[]')
    const newNotif = {
      id: `custom-${Date.now()}`,
      text: text.trim(),
      date,
      type: 'custom',
    }
    localStorage.setItem('customNotifications', JSON.stringify([...existing, newNotif]))
    onAdded()
    onClose()
  }

  return (
    <div className="modal-overlay" style={{ zIndex: 70 }}>
      <div className="modal-box glass-high w-full max-w-sm border border-gray-700 animate-fade-in p-5 space-y-4">
        <h3 className="text-lg font-black text-white">Add Custom Reminder</h3>
        <div>
          <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Reminder Text *</label>
          <input
            value={text}
            onChange={e => setText(e.target.value)}
            placeholder="e.g. Follow up with John"
            className="input-glass w-full px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Date *</label>
          <input
            type="date"
            value={date}
            onChange={e => setDate(e.target.value)}
            className="input-glass w-full px-3 py-2 text-sm"
          />
        </div>
        <div className="flex justify-end gap-3 pt-1">
          <button onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white text-sm">Cancel</button>
          <button onClick={handleSave} disabled={!text.trim()}
            className="px-5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
            Save Reminder
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Notification Detail Modal ─────────────────────────────────────────────────
function NotifDetailModal({ notif, appointments, technicians, services, invoices, onClose, onCreateInvoice }) {
  const info = TYPE_INFO[notif.type] || TYPE_INFO.custom

  let appDetails = null
  if (notif.type === 'today' || notif.type === 'reminder') {
    const apptId = parseInt(notif.id.split('-').pop())
    appDetails = appointments.find(a => a.id === apptId)
  }

  let techDetails = null
  let unpaidInvoices = []
  let uninvoicedApps = []
  if (notif.type === 'alert') {
    let techId
    if (notif.id.startsWith('tech-payout-pending-')) {
      techId = parseInt(notif.id.replace('tech-payout-pending-', ''))
    } else if (notif.id.startsWith('unpaid-invoice-alert-')) {
      const invId = parseInt(notif.id.replace('unpaid-invoice-alert-', ''))
      const inv = invoices.find(i => i.id === invId)
      techId = inv?.techId
    }
    techDetails = technicians.find(t => t.id === techId)

    if (techDetails) {
      const payoutInvoicedIds = new Set()
      invoices.forEach(inv => {
        if (inv.type !== 'customer') (inv.appointmentIds || []).forEach(id => payoutInvoicedIds.add(Number(id)))
      })
      unpaidInvoices = invoices.filter(inv => inv.techId === techDetails.id && inv.status === 'Unpaid')
      uninvoicedApps = appointments.filter(a =>
        Number(a.tech_id) === techDetails.id &&
        a.status === 'Done' &&
        !payoutInvoicedIds.has(Number(a.id))
      )
    }
  }

  const svc = appDetails ? services.find(s => Number(s.id) === Number(appDetails.serviceId)) : null

  return (
    <div className="modal-overlay" style={{ zIndex: 70 }}>
      <div className="modal-box glass-high w-full max-w-lg border border-gray-700 animate-fade-in">
        {/* Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl ${info.bgColor} flex items-center justify-center`}>
              <TypeIcon type={notif.type} size="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-white">{info.label}</h3>
              <p className="text-xs text-gray-400">{notif.city || 'All Cities'}</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>

        <div className="p-5 space-y-4">
          {/* Main text */}
          <p className="text-white font-medium leading-relaxed"
            dangerouslySetInnerHTML={{ __html: notif.text }} />

          {/* Appointment details */}
          {appDetails && (
            <div className="glass p-4 rounded-xl border border-gray-700 space-y-2 text-sm">
              <div className="flex gap-2">
                <span className="text-gray-500 w-20 shrink-0">Client:</span>
                <span className="text-white font-medium">{appDetails.name}</span>
              </div>
              <div className="flex gap-2 items-center">
                <span className="text-gray-500 w-20 shrink-0">Phone:</span>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-white font-medium">{appDetails.number}</span>
                  <button
                    onClick={() => window.location.href = `tel:${appDetails.number.replace(/[^\d+]/g,'')}`}
                    className="text-[10px] bg-blue-600/20 hover:bg-blue-600 border border-blue-500/30 text-blue-400 hover:text-white font-bold px-2 py-0.5 rounded transition-colors"
                  >Call</button>
                  <button
                    onClick={() => sendAppointmentMessage(appDetails, notif.type === 'reminder')}
                    className="text-[10px] bg-emerald-600/20 hover:bg-emerald-600 border border-emerald-500/30 text-emerald-400 hover:text-white font-bold px-2 py-0.5 rounded transition-colors"
                    title="Copy message to clipboard & open SMS"
                  >Text</button>
                </div>
              </div>
              {[
                ['Vehicle',  appDetails.vehicle],
                ['Location', `${appDetails.address || 'N/A'}, ${appDetails.city}`],
                ['Service',  svc?.name || 'Unknown'],
                ['Time',     formatTimeAMPM(appDetails.time)],
              ].map(([label, val]) => (
                <div key={label} className="flex gap-2">
                  <span className="text-gray-500 w-20 shrink-0">{label}:</span>
                  <span className="text-white font-medium">{val}</span>
                </div>
              ))}
              {appDetails.notes && (
                <div className="pt-2 border-t border-white/10">
                  <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Notes</p>
                  <p className="text-gray-300 italic">"{appDetails.notes}"</p>
                </div>
              )}
            </div>
          )}

          {/* Alert details — unpaid invoices */}
          {notif.type === 'alert' && techDetails && (
            <div className="space-y-3">
              {unpaidInvoices.length > 0 && (
                <div className="glass p-4 rounded-xl border border-gray-700">
                  <p className="text-xs text-gray-400 uppercase tracking-wider font-bold mb-3">Generated Invoices (Unpaid)</p>
                  <div className="space-y-2">
                    {unpaidInvoices.map(inv => {
                      const invApps = appointments.filter(a => (inv.appointmentIds || []).map(Number).includes(Number(a.id)))
                      const invCut = invApps.reduce((sum, a) =>
                        sum + (Number(a.price || 0) * (Number(a.cutPercent || 0) / 100)), 0)
                      return (
                        <div key={inv.id} className="flex justify-between items-center bg-gray-900/30 p-2 rounded border border-gray-700/50">
                          <div>
                            <p className="text-white font-bold text-sm">Invoice #{inv.id}</p>
                            <p className="text-xs text-gray-500">{inv.appointmentIds?.length || 0} jobs</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-emerald-400 font-mono font-bold text-sm">${invCut.toFixed(2)}</span>
                            <button
                              onClick={() => {
                                const doc = buildInvoicePdf(inv, technicians, appointments, services)
                                if (doc) doc.save(`invoice-${inv.id}.pdf`)
                              }}
                              className="bg-emerald-600/20 hover:bg-emerald-600 hover:text-white text-emerald-400 border border-emerald-600/50 text-xs font-bold py-1 px-2 rounded transition-all">
                              PDF
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {uninvoicedApps.length > 0 && (
                <div className="glass p-4 rounded-xl border border-gray-700">
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <p className="text-xs text-gray-400 uppercase tracking-wider font-bold">Pending Jobs (Uninvoiced)</p>
                      <p className="text-xs text-blue-400 font-mono mt-0.5">
                        Est. Agency Cut: ${uninvoicedApps.reduce((s, a) =>
                          s + (Number(a.price || 0) * (Number(a.cutPercent || 0) / 100)), 0).toFixed(2)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => onCreateInvoice(techDetails.id, 'tech_payout')}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold py-1.5 px-2 rounded">
                        Tech Payout
                      </button>
                      <button
                        onClick={() => onCreateInvoice(techDetails.id, 'customer')}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold py-1.5 px-2 rounded">
                        Customer Inv
                      </button>
                    </div>
                  </div>
                  <div className="max-h-40 overflow-y-auto space-y-2">
                    {uninvoicedApps.map(a => {
                      const jobCut = Number(a.price || 0) * (Number(a.cutPercent || 0) / 100)
                      const svcName = services.find(s => Number(s.id) === Number(a.serviceId))?.name || 'N/A'
                      return (
                        <div key={a.id} className="flex justify-between items-center bg-gray-900/50 p-2 rounded border border-gray-700/30">
                          <div>
                            <p className="text-white text-xs font-bold">{a.name}</p>
                            <p className="text-gray-500 text-[10px]">{a.date} · {svcName}</p>
                          </div>
                          <span className="text-emerald-400 font-mono text-xs">${jobCut.toFixed(2)}</span>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-white/10 flex items-center justify-between gap-2">
          <div className="flex gap-2">
            {appDetails && (
              <>
                <button
                  onClick={() => window.location.href = `tel:${appDetails.number.replace(/[^\d+]/g,'')}`}
                  className="px-3 py-2 bg-blue-600/20 hover:bg-blue-600 border border-blue-500/30 text-blue-400 hover:text-white rounded-lg font-bold text-sm transition-colors flex items-center gap-1.5"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                  </svg>
                  Call
                </button>
                <button
                  onClick={() => sendAppointmentMessage(appDetails, notif.type === 'reminder')}
                  className="px-3 py-2 bg-emerald-600/20 hover:bg-emerald-600 border border-emerald-500/30 text-emerald-400 hover:text-white rounded-lg font-bold text-sm transition-colors flex items-center gap-1.5"
                  title="Copy message to clipboard"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
                  </svg>
                  Text
                </button>
              </>
            )}
          </div>
          <button onClick={onClose} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg font-medium text-sm">Close</button>
        </div>
      </div>
    </div>
  )
}

// ── Inline Invoice Creator (from notification) ───────────────────────────────
function InvoiceCreator({ techId, type, technicians, appointments, services, invoices, onClose, onDone }) {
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

  const handleCreate = async () => {
    if (selectedIds.length === 0) { setError('Select at least one appointment.'); return }
    const selectedApps = appointments.filter(a => selectedIds.includes(a.id))
    let totalAmount = 0
    if (isCustomer) {
      totalAmount = selectedApps.reduce((s, a) => s + Number(a.price || 0), 0)
    } else {
      selectedApps.forEach(a => {
        const cut = Number(a.price || 0) * (Number(a.cutPercent || a.cut_percent || 0) / 100)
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
          id: Number(saved.id),
          techId: Number(saved.tech_id),
          type: saved.type,
          date: saved.date,
          appointmentIds: (saved.appointment_ids || selectedIds).map(Number),
          status: saved.status || 'Unpaid',
          totalAmount: Number(saved.total_amount || totalAmount),
        }
        const doc = buildInvoicePdf(inv, technicians, appointments, services)
        if (doc) doc.save(`invoice-${inv.id}.pdf`)
      }
      onDone()
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to create invoice')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:10000,display:'flex',alignItems:'center',justifyContent:'center',padding:'1rem'}}>
      <div className="glass-high w-full border border-gray-700 animate-fade-in" style={{maxWidth:'500px',maxHeight:'80vh',display:'flex',flexDirection:'column'}}>
        <div className="p-4 border-b border-white/10 flex justify-between items-center">
          <div>
            <h3 className="font-black text-white">{isCustomer ? 'Customer Invoice' : 'Tech Payout'}</h3>
            <p className="text-xs text-gray-400">{tech?.name} · {availableApps.length} jobs available</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>
        {error && <div className="mx-4 mt-3 px-3 py-2 bg-red-900/30 border border-red-700 text-red-400 text-sm rounded-lg">{error}</div>}
        <div style={{flex:1,overflowY:'auto',padding:'1rem'}} className="space-y-2">
          {availableApps.length === 0
            ? <p className="text-gray-500 text-sm text-center py-8">No uninvoiced completed appointments.</p>
            : availableApps.map(a => {
                const cut = Number(a.price || 0) * (Number(a.cutPercent || a.cut_percent || 0) / 100)
                const amt = isCustomer ? Number(a.price || 0) : (Number(a.price || 0) - cut)
                const checked = selectedIds.includes(a.id)
                return (
                  <label key={a.id} className={`flex items-center gap-3 p-3 glass rounded-xl border cursor-pointer transition-all ${checked ? 'border-blue-500/50 bg-blue-600/10' : 'border-white/5 hover:bg-white/5'}`}>
                    <input type="checkbox" checked={checked}
                      onChange={() => setSelectedIds(prev => checked ? prev.filter(x => x !== a.id) : [...prev, a.id])}
                      className="h-4 w-4 rounded" />
                    <div className="flex-1 min-w-0">
                      <p className="text-white font-bold text-sm">{a.name}</p>
                      <p className="text-gray-500 text-xs">{a.date} · {a.vehicle}</p>
                    </div>
                    <span className="text-emerald-400 font-mono font-bold text-sm">${amt.toFixed(2)}</span>
                  </label>
                )
              })
          }
        </div>
        <div className="p-4 border-t border-white/10 flex justify-between items-center">
          <p className="text-sm text-gray-400">
            {selectedIds.length} selected ·{' '}
            <span className="text-emerald-400 font-bold">
              ${appointments.filter(a => selectedIds.includes(a.id)).reduce((s, a) => {
                const cut = Number(a.price || 0) * (Number(a.cutPercent || a.cut_percent || 0) / 100)
                return s + (isCustomer ? Number(a.price || 0) : Number(a.price || 0) - cut)
              }, 0).toFixed(2)}
            </span>
          </p>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button onClick={handleCreate} disabled={saving || selectedIds.length === 0}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
              {saving ? 'Generating...' : 'Generate & Download PDF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Main NotificationPanel ────────────────────────────────────────────────────
export default function NotificationPanel({ onClose }) {
  const {
    appointments, technicians, invoices, services,
    globalCityFilter, isAdmin, isEmployee, currentUser,
  } = useApp()

  const [typeFilter, setTypeFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [showAddCustom, setShowAddCustom] = useState(false)
  const [detailNotif, setDetailNotif] = useState(null)
  const [createInvoiceFor, setCreateInvoiceFor] = useState(null) // { techId, type }
  const [tick, setTick] = useState(0) // force re-render after localStorage changes

  const refresh = useCallback(() => setTick(t => t + 1), [])

  // Per-user localStorage keys — prevents read state leaking between accounts
  const uid = currentUser?.id || currentUser?.username || 'guest'
  const READ_KEY    = `readNotifications_${uid}`
  const CLEARED_KEY = `clearedNotifications_${uid}`

  const getActiveNotifications = useCallback(() => {
    const notifs = []
    const today = new Date()
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)
    const todayStr = today.toLocaleDateString('en-CA')
    const tomorrowStr = tomorrow.toLocaleDateString('en-CA')

    // 1. Appointment reminders (today + overdue + tomorrow)
    appointments.forEach(app => {
      if (app.status === 'Cancelled' || app.status === 'Done') return
      const appDate = app.date ? String(app.date).split(/[T ]/)[0] : ''
      if (appDate && appDate <= todayStr) {
        const isOverdue = appDate < todayStr
        notifs.push({
          id: `today-appt-${app.id}`,
          text: `${isOverdue ? '<span class="text-red-400 font-bold">OVERDUE:</span> ' : ''}Appointment with <strong>${app.name}</strong> (${app.vehicle}) ${isOverdue ? 'was on ' + appDate : 'today'} at ${formatTimeAMPM(app.time)}`,
          type: 'today',
          city: app.city,
        })
      } else if (appDate === tomorrowStr) {
        notifs.push({
          id: `reminder-appt-${app.id}`,
          text: `Reminder for <strong>${app.name}</strong> (${app.vehicle}) tomorrow at ${formatTimeAMPM(app.time)}`,
          type: 'reminder',
          city: app.city,
        })
      }
    })

    // 2. Tech payout pending
    const payoutInvoicedIds = new Set()
    ;(invoices || []).forEach(inv => {
      if (inv.type === 'tech_payout' || !inv.type) {
        ;(inv.appointmentIds || []).forEach(id => payoutInvoicedIds.add(Number(id)))
      }
    })
    const techReady = {}
    appointments.forEach(app => {
      const techKey = app.tech_id || app.tech
      if (app.status === 'Done' && !payoutInvoicedIds.has(Number(app.id)) && techKey) {
        if (!techReady[techKey]) techReady[techKey] = { count: 0 }
        techReady[techKey].count++
      }
    })
    for (const [techKey, data] of Object.entries(techReady)) {
      const techObj = technicians.find(t => t.id == techKey || t.name === techKey)
      if (techObj) {
        notifs.push({
          id: `tech-payout-pending-${techObj.id}`,
          text: `<strong>Appointment Payment Pending:</strong> ${techObj.name} (${data.count} jobs)`,
          type: 'alert',
          city: techObj.city,
        })
      }
    }

    // 3. Unpaid invoice alerts
    ;(invoices || []).forEach(inv => {
      if (inv.status === 'Unpaid' && (inv.type === 'tech_payout' || !inv.type)) {
        const techObj = technicians.find(t => t.id == inv.techId)
        notifs.push({
          id: `unpaid-invoice-alert-${inv.id}`,
          text: `<strong>Invoice Payment Pending:</strong> #${inv.id} for ${techObj ? techObj.name : 'Unknown'}`,
          type: 'alert',
          city: techObj ? techObj.city : 'all',
        })
      }
    })

    // 4. Custom reminders
    let customNotifs = JSON.parse(localStorage.getItem('customNotifications') || '[]')
    const validCustom = customNotifs.filter(n => n && n.text && n.date && n.date >= todayStr)
    if (validCustom.length !== customNotifs.length) {
      localStorage.setItem('customNotifications', JSON.stringify(validCustom))
    }
    validCustom.forEach(n => {
      if (n.date <= todayStr || n.date === tomorrowStr) {
        notifs.push({ ...n, type: 'custom' })
      }
    })

    return notifs
  }, [appointments, technicians, invoices, tick])

  const allNotifs = useMemo(() => getActiveNotifications(), [getActiveNotifications])
  const readIds = useMemo(() => JSON.parse(localStorage.getItem(READ_KEY) || '[]'), [tick])
  const clearedIds = useMemo(() => JSON.parse(localStorage.getItem(CLEARED_KEY) || '[]'), [tick])

  const visibleNotifs = useMemo(() => {
    let list = allNotifs.filter(n => !clearedIds.includes(n.id))
    if (globalCityFilter !== 'all') list = list.filter(n => !n.city || n.city === globalCityFilter || n.city === 'all')
    if (typeFilter !== 'all') list = list.filter(n => n.type === typeFilter)
    if (search) list = list.filter(n => n.text.toLowerCase().replace(/<[^>]+>/g, '').includes(search.toLowerCase()))
    return list
  }, [allNotifs, clearedIds, globalCityFilter, typeFilter, search, tick])

  const unreadCount = useMemo(() =>
    visibleNotifs.filter(n => !readIds.includes(n.id)).length,
    [visibleNotifs, readIds]
  )

  const kpiToday = visibleNotifs.filter(n => n.type === 'today' && !readIds.includes(n.id)).length
  const kpiTomorrow = visibleNotifs.filter(n => n.type === 'reminder' && !readIds.includes(n.id)).length
  const kpiAlerts = visibleNotifs.filter(n => n.type === 'alert' && !readIds.includes(n.id)).length

  const markRead = (id) => {
    const existing = JSON.parse(localStorage.getItem(READ_KEY) || '[]')
    if (!existing.includes(id)) {
      localStorage.setItem(READ_KEY, JSON.stringify([...existing, id]))
      refresh()
    }
  }

  const clearNotif = (id) => {
    const existing = JSON.parse(localStorage.getItem(CLEARED_KEY) || '[]')
    if (!existing.includes(id)) {
      localStorage.setItem(CLEARED_KEY, JSON.stringify([...existing, id]))
      refresh()
    }
  }

  const resetNotifs = () => {
    const activeIds = allNotifs.map(n => n.id)
    const newRead = readIds.filter(id => !activeIds.includes(id))
    const newCleared = clearedIds.filter(id => !activeIds.includes(id))
    localStorage.setItem(READ_KEY, JSON.stringify(newRead))
    localStorage.setItem(CLEARED_KEY, JSON.stringify(newCleared))
    refresh()
  }

  const FILTERS = ['all', 'today', 'reminder', 'alert', 'custom']

  return (
    <>
      {/* Panel */}
      <div className="fixed inset-0 z-40" onClick={onClose} />
      <div className="fixed top-0 right-0 h-full w-full max-w-md z-50 glass-high border-l border-white/10 flex flex-col animate-fade-in shadow-2xl">

        {/* Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              Notifications
              {unreadCount > 0 && (
                <span className="text-xs bg-red-500 text-white font-black px-2 py-0.5 rounded-full">{unreadCount}</span>
              )}
            </h2>
            <p className="text-xs text-gray-400">{visibleNotifs.length} active</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={resetNotifs}
              className="text-xs text-gray-400 hover:text-white px-2 py-1 rounded hover:bg-white/10 transition-colors">
              Reset
            </button>
            <button onClick={() => setShowAddCustom(true)}
              className="text-xs bg-blue-600/20 hover:bg-blue-600/40 border border-blue-500/30 text-blue-400 font-bold px-3 py-1.5 rounded-lg transition-colors">
              + Add
            </button>
            <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
          </div>
        </div>

        {/* KPI row */}
        <div className="grid grid-cols-3 gap-2 px-4 py-3 border-b border-white/10">
          {[
            { label: 'Today', value: kpiToday, color: 'text-green-400' },
            { label: 'Tomorrow', value: kpiTomorrow, color: 'text-yellow-400' },
            { label: 'Alerts', value: kpiAlerts, color: 'text-red-400' },
          ].map(k => (
            <div key={k.label} className="text-center bg-white/5 rounded-lg p-2 border border-white/5">
              <p className="text-[10px] text-gray-500 uppercase tracking-wider">{k.label}</p>
              <p className={`text-xl font-black ${k.color}`}>{k.value}</p>
            </div>
          ))}
        </div>

        {/* Search + filters */}
        <div className="px-4 py-3 border-b border-white/10 space-y-2">
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search notifications..."
            className="input-glass w-full px-3 py-1.5 text-sm"
          />
          <div className="flex gap-1 flex-wrap">
            {FILTERS.map(f => (
              <button key={f} onClick={() => setTypeFilter(f)}
                className={`text-xs px-2.5 py-1 rounded-full font-bold capitalize transition-colors ${
                  typeFilter === f
                    ? 'bg-blue-600 text-white'
                    : 'bg-white/10 text-gray-400 hover:text-white'
                }`}>
                {f}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {visibleNotifs.length === 0 ? (
            <div className="text-center py-16">
              <svg className="mx-auto h-12 w-12 text-gray-600 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-lg font-medium text-white">No Notifications</p>
              <p className="text-sm text-gray-500">You're all caught up!</p>
            </div>
          ) : visibleNotifs.map(n => {
            const info = TYPE_INFO[n.type] || TYPE_INFO.custom
            const isRead = readIds.includes(n.id)
            return (
              <div
                key={n.id}
                onClick={() => { markRead(n.id); setDetailNotif(n) }}
                className={`cursor-pointer glass p-3 rounded-xl flex items-center gap-3 border-l-4 ${info.borderColor} hover:bg-white/10 transition-all ${isRead ? 'opacity-50' : ''}`}
              >
                <div className={`shrink-0 w-9 h-9 rounded-lg ${info.bgColor} flex items-center justify-center border border-${info.color}-500/30`}>
                  <TypeIcon type={n.type} size="w-5 h-5" />
                </div>
                <div className="flex-grow min-w-0">
                  <p className="text-sm font-semibold text-white leading-snug line-clamp-2"
                    dangerouslySetInnerHTML={{ __html: n.text }} />
                </div>
                <div className="shrink-0 flex items-center gap-1" onClick={e => e.stopPropagation()}>
                  {!isRead && (
                    <button onClick={() => markRead(n.id)}
                      title="Mark as read"
                      className="p-1.5 rounded-full hover:bg-gray-600 text-gray-400 hover:text-white transition-colors">
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    </button>
                  )}
                  {isRead && <span className="text-[10px] font-bold text-green-400/80 px-1">Read</span>}
                  <button onClick={() => clearNotif(n.id)}
                    title="Clear"
                    className="p-1.5 rounded-full hover:bg-red-500/20 text-gray-400 hover:text-red-400 transition-colors">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Sub-modals */}
      {showAddCustom && (
        <AddCustomModal
          onClose={() => setShowAddCustom(false)}
          onAdded={refresh}
        />
      )}

      {detailNotif && (
        <NotifDetailModal
          notif={detailNotif}
          appointments={appointments}
          technicians={technicians}
          services={services}
          invoices={invoices}
          onClose={() => setDetailNotif(null)}
          onCreateInvoice={(techId, type) => {
            setDetailNotif(null)
            setCreateInvoiceFor({ techId, type })
          }}
        />
      )}

      {createInvoiceFor && (
        <InvoiceCreator
          techId={createInvoiceFor.techId}
          type={createInvoiceFor.type}
          technicians={technicians}
          appointments={appointments}
          services={services}
          invoices={invoices}
          onClose={() => setCreateInvoiceFor(null)}
          onDone={() => { setCreateInvoiceFor(null); refresh() }}
        />
      )}
    </>
  )
}

// ── Badge (for Layout) ────────────────────────────────────────────────────────
export function NotificationBadge({ onClick }) {
  const { appointments, technicians, invoices, currentUser } = useApp()
  const [count, setCount] = useState(0)
  const uid = currentUser?.id || currentUser?.username || 'guest'
  const READ_KEY    = `readNotifications_${uid}`
  const CLEARED_KEY = `clearedNotifications_${uid}`

  useEffect(() => {
    const today = new Date()
    const tomorrow = new Date(today)
    tomorrow.setDate(tomorrow.getDate() + 1)
    const todayStr = today.toLocaleDateString('en-CA')
    const tomorrowStr = tomorrow.toLocaleDateString('en-CA')

    let c = 0
    appointments.forEach(app => {
      if (app.status === 'Cancelled' || app.status === 'Done') return
      const d = app.date ? String(app.date).split(/[T ]/)[0] : ''
      if ((d && d <= todayStr) || d === tomorrowStr) c++
    })

    const payoutIds = new Set()
    invoices.forEach(inv => {
      if (inv.type !== 'customer') (inv.appointmentIds || []).forEach(id => payoutIds.add(Number(id)))
    })
    const techPending = new Set()
    appointments.forEach(app => {
      if (app.status === 'Done' && !payoutIds.has(Number(app.id)) && app.tech_id) techPending.add(app.tech_id)
    })
    c += techPending.size
    invoices.forEach(inv => { if (inv.status === 'Unpaid') c++ })

    const readIds = JSON.parse(localStorage.getItem(READ_KEY) || '[]')
    const clearedIds = JSON.parse(localStorage.getItem(CLEARED_KEY) || '[]')
    // Rough unread estimate
    const total = Math.max(0, c)
    setCount(total)
  }, [appointments, technicians, invoices])

  return (
    <button onClick={onClick}
      className="relative p-2 rounded-xl hover:bg-white/10 text-gray-400 hover:text-white transition-colors">
      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
      </svg>
      {count > 0 && (
        <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white text-[10px] font-black rounded-full flex items-center justify-center">
          {count > 9 ? '9+' : count}
        </span>
      )}
    </button>
  )
}