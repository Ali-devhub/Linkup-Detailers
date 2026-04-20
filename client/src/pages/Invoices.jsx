import { useState, useMemo, useCallback } from 'react'
import { useApp } from '../context/AppContext'
import * as api from '../api'
import { buildInvoicePdf } from '../utils/pdf'
import ModalPortal from '../components/ModalPortal'

// ── helpers ───────────────────────────────────────────────────────────────────
function formatDate(dateStr) {
  if (!dateStr) return '—'
  const parts = String(dateStr).split(/[T ]/)[0].split('-')
  if (parts.length !== 3) return dateStr
  const [y, m, d] = parts
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  return `${d}-${months[parseInt(m, 10) - 1]}-${y}`
}

// ── Confirm Modal ─────────────────────────────────────────────────────────────
function ConfirmModal({ title, message, onConfirm, onCancel, confirmLabel = 'Confirm', danger = true }) {
  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-sm p-6 animate-fade-in text-center border border-gray-700" style={{margin:"auto",width:"100%"}}>
        <h3 className="text-xl font-bold text-white mb-2">{title}</h3>
        <p className="text-sm text-gray-400 mb-6">{message}</p>
        <div className="flex gap-3">
          <button onClick={onCancel}
            className="flex-1 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 rounded-lg font-medium">
            Cancel
          </button>
          <button onClick={onConfirm}
            className={`flex-1 px-4 py-2 ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-blue-600 hover:bg-blue-500'} text-white rounded-lg font-medium`}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div></ModalPortal>
  )
}

// ── Create Invoice Modal ──────────────────────────────────────────────────────
function CreateInvoiceModal({ techId, type, technicians, appointments, services, onClose, onSaved }) {
  const tech = technicians.find(t => Number(t.id) === Number(techId))
  const isCustomer = type === 'customer'
  const [selectedIds, setSelectedIds] = useState([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Already invoiced appointment IDs for this type
  // (passed in from parent via appointments already filtered)
  const availableApps = appointments.filter(a => {
    const matchTech = Number(a.tech_id) === Number(techId) || a.tech === tech?.name
    return matchTech && a.status === 'Done'
  })

  const toggleAll = (checked) => {
    if (checked) setSelectedIds(availableApps.map(a => a.id))
    else setSelectedIds([])
  }

  const toggleOne = (id) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  const handleSubmit = async () => {
    if (selectedIds.length === 0) {
      setError('Select at least one appointment.')
      return
    }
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
      // Mirror app.js lines 1905-1918: map snake_case → camelCase then download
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
      <div className="glass-high w-full max-w-lg border border-gray-700 animate-fade-in flex flex-col max-h-[90vh]" style={{margin:"auto",width:"100%"}}>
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
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-900/30 border border-red-700 text-red-400 text-sm mb-2">{error}</div>
          )}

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
                const checked = isCustomer
                  ? selectedIds[0] === app.id
                  : selectedIds.includes(app.id)

                return (
                  <label key={app.id}
                    className="flex items-center bg-gray-900/40 p-3 rounded-lg hover:bg-gray-700/60 cursor-pointer border border-transparent hover:border-gray-600 transition-all">
                    <input
                      type={inputType}
                      checked={checked}
                      onChange={() => {
                        if (isCustomer) setSelectedIds([app.id])
                        else toggleOne(app.id)
                      }}
                      className="h-5 w-5 rounded shrink-0"
                    />
                    <div className="ml-3 flex-1 min-w-0">
                      <p className="font-bold text-gray-200 text-sm truncate">
                        {app.name} — <span className="text-blue-400">{svc.name}</span>
                      </p>
                      <p className="text-xs text-gray-400">{formatDate(app.date)} · {isCustomer ? 'Total' : 'Earned'}: ${display.toFixed(2)}</p>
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

// ── Invoice Detail Modal ──────────────────────────────────────────────────────
function InvoiceDetailModal({ invoice, technicians, appointments, services, onClose }) {
  const tech = technicians.find(t => Number(t.id) === Number(invoice.techId)) || { name: 'Unknown' }
  const relatedApps = appointments.filter(a =>
    (invoice.appointmentIds || []).map(Number).includes(Number(a.id))
  )
  const totalShopCut = relatedApps.reduce((sum, a) => {
    return sum + (Number(a.price || 0) * (Number(a.cutPercent || a.cut_percent || 0) / 100))
  }, 0)

  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-2xl border border-gray-700 animate-fade-in flex flex-col max-h-[90vh]" style={{margin:"auto",width:"100%"}}>
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-black text-white">Invoice #{invoice.id}</h2>
            <p className="text-xs text-gray-400">{tech.name} · {formatDate(invoice.date)}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>

        <div className="overflow-y-auto flex-1 p-4">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-gray-400 uppercase border-b border-white/10">
                <th className="pb-2 text-left">Date</th>
                <th className="pb-2 text-left">Client</th>
                <th className="pb-2 text-left">Service</th>
                <th className="pb-2 text-right">Price</th>
                <th className="pb-2 text-right">Agency Cut</th>
              </tr>
            </thead>
            <tbody>
              {relatedApps.length === 0 ? (
                <tr><td colSpan={5} className="text-center text-gray-500 py-6">No appointments found.</td></tr>
              ) : relatedApps.map(app => {
                const svc = services.find(s => s.id === app.serviceId) || { name: 'N/A' }
                const shopCut = Number(app.price || 0) * (Number(app.cutPercent || app.cut_percent || 0) / 100)
                return (
                  <tr key={app.id} className="border-b border-white/5 hover:bg-white/5">
                    <td className="py-2.5 text-gray-300">{formatDate(app.date)}</td>
                    <td className="py-2.5">
                      <div className="font-bold text-white">{app.name}</div>
                      <div className="text-xs text-gray-500">{app.vehicle}</div>
                    </td>
                    <td className="py-2.5 text-gray-300">{svc.name}</td>
                    <td className="py-2.5 text-right font-mono text-gray-400">${Number(app.price).toFixed(2)}</td>
                    <td className="py-2.5 text-right font-mono text-emerald-400">${shopCut.toFixed(2)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        <div className="p-4 border-t border-white/10 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400 uppercase tracking-wider">Total Agency Cut</p>
            <p className="text-2xl font-black text-emerald-400">${totalShopCut.toFixed(2)}</p>
          </div>
          <button onClick={onClose}
            className="px-6 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-xl font-bold text-sm">
            Close
          </button>
        </div>
      </div>
    </div></ModalPortal>
  )
}

// ── Delete Paid Invoices Modal ────────────────────────────────────────────────
function DeletePaidModal({ invoices, technicians, onClose, onDeleted }) {
  const paidInvoices = invoices.filter(inv => inv.status === 'Paid')
  const [selected, setSelected] = useState([])
  const [deleting, setDeleting] = useState(false)

  const toggle = (id) => setSelected(prev =>
    prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
  )

  const handleDelete = async () => {
    if (selected.length === 0) return
    setDeleting(true)
    for (const id of selected) {
      try { await api.deleteInvoiceCascade(id) } catch (e) { console.error(e) }
    }
    setDeleting(false)
    onDeleted()
  }

  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-lg border border-gray-700 animate-fade-in flex flex-col max-h-[80vh]" style={{margin:"auto",width:"100%"}}>
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <h2 className="text-lg font-black text-white">Delete Paid Invoices</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>
        <div className="overflow-y-auto flex-1 p-4 space-y-2">
          {paidInvoices.length === 0 ? (
            <p className="text-gray-400 text-center py-4">No paid invoices found.</p>
          ) : paidInvoices.map(inv => {
            const tech = technicians.find(t => Number(t.id) === Number(inv.techId)) || { name: 'Unknown' }
            return (
              <label key={inv.id}
                className="flex items-center gap-3 bg-gray-800 p-3 rounded border border-gray-700 hover:bg-gray-700 cursor-pointer">
                <input type="checkbox" checked={selected.includes(inv.id)}
                  onChange={() => toggle(inv.id)} className="h-5 w-5 rounded" />
                <div>
                  <p className="text-white font-bold text-sm">Invoice #{inv.id} — {tech.name}</p>
                  <p className="text-xs text-gray-400">
                    {formatDate(inv.date)} · ${Number(inv.totalAmount || 0).toFixed(2)}
                  </p>
                </div>
              </label>
            )
          })}
        </div>
        <div className="p-4 border-t border-white/10 flex justify-end gap-3">
          <button onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white text-sm">Cancel</button>
          <button onClick={handleDelete} disabled={deleting || selected.length === 0}
            className="px-6 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
            {deleting ? 'Deleting...' : `Delete ${selected.length} Selected`}
          </button>
        </div>
      </div>
    </div></ModalPortal>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function Invoices() {
  const {
    invoices, setInvoices, normalizeInvoice,
    appointments, setAppointments, normalizeAppointment,
    technicians, services,
    filterByCity, isDateInRange,
    isAdmin, isEmployee, isTechnician, currentUser,
  } = useApp()

  const [search, setSearch] = useState('')
  const [createModal, setCreateModal] = useState(null) // { techId, type }
  const [detailInvoice, setDetailInvoice] = useState(null)
  const [deletePaidOpen, setDeletePaidOpen] = useState(false)
  const [confirm, setConfirm] = useState(null)

  const refreshAll = useCallback(async () => {
    const [invData, appData] = await Promise.all([api.getInvoices(), api.getAppointments()])
    setInvoices(invData.map(normalizeInvoice))
    setAppointments(appData.map(normalizeAppointment))
  }, [setInvoices, setAppointments, normalizeInvoice, normalizeAppointment])

  // Filter invoices
  const filtered = useMemo(() => {
    let list = invoices

    if (isTechnician) {
      list = list.filter(inv => Number(inv.techId) === Number(currentUser?.id))
    } else {
      // filter by city via technician's city
      list = list.filter(inv => {
        const tech = technicians.find(t => Number(t.id) === Number(inv.techId))
        return filterByCity([{ city: tech?.city }]).length > 0 || !tech
      })
    }

    list = list.filter(inv => isDateInRange(inv.date))

    // Sort: Unpaid first, then by ID desc
    list = [...list].sort((a, b) => {
      if (a.status === 'Unpaid' && b.status !== 'Unpaid') return -1
      if (a.status !== 'Unpaid' && b.status === 'Unpaid') return 1
      return b.id - a.id
    })

    if (search) {
      list = list.filter(inv => {
        const tech = technicians.find(t => Number(t.id) === Number(inv.techId)) || { name: '' }
        return String(inv.id).includes(search) ||
          tech.name.toLowerCase().includes(search.toLowerCase()) ||
          (inv.status || '').toLowerCase().includes(search.toLowerCase())
      })
    }

    return list
  }, [invoices, isTechnician, currentUser, technicians, filterByCity, isDateInRange, search])

  const totalAmount = useMemo(() =>
    filtered.reduce((sum, inv) => {
      const apps = appointments.filter(a =>
        (inv.appointmentIds || []).map(Number).includes(Number(a.id))
      )
      return sum + apps.reduce((s, a) => s + Number(a.price || 0), 0)
    }, 0),
    [filtered, appointments]
  )

  const handleToggleStatus = useCallback((inv) => {
    const nextStatus = inv.status === 'Paid' ? 'Unpaid' : 'Paid'
    setConfirm({
      title: `Mark as ${nextStatus}`,
      message: `Mark invoice #${inv.id} as ${nextStatus}?`,
      danger: false,
      confirmLabel: `Mark ${nextStatus}`,
      onConfirm: async () => {
        await api.toggleInvoiceStatus(inv.id, nextStatus)
        await refreshAll()
        setConfirm(null)
      }
    })
  }, [refreshAll])

  const handleUndo = useCallback((inv) => {
    setConfirm({
      title: 'Undo Invoice',
      message: `Undo invoice #${inv.id}? Jobs will revert to unpaid.`,
      confirmLabel: 'Undo',
      onConfirm: async () => {
        await api.deleteInvoice(inv.id)
        await refreshAll()
        setConfirm(null)
      }
    })
  }, [refreshAll])

  return (
    <div className="space-y-4 animate-fade-in">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white">Invoices</h1>
          <p className="text-gray-400 text-sm">
            {filtered.length} invoices · Total: <span className="text-white font-bold">${totalAmount.toFixed(2)}</span>
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={() => setDeletePaidOpen(true)}
            className="flex items-center gap-2 px-4 py-2 bg-red-600/20 hover:bg-red-600/40 border border-red-600/30 text-red-400 font-bold rounded-xl text-sm transition-all"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
            Delete Paid
          </button>
        )}
      </div>

      {/* Search */}
      <input value={search} onChange={e => setSearch(e.target.value)}
        placeholder="Search by ID, technician, status..."
        className="input-glass px-3 py-2 text-sm w-full sm:w-72" />

      {/* Table */}
      <div className="glass overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-gray-400 uppercase border-b border-white/10">
                <th className="px-4 py-3 text-left">Invoice</th>
                <th className="px-4 py-3 text-left">Date</th>
                <th className="px-4 py-3 text-left hidden sm:table-cell">Technician</th>
                <th className="px-4 py-3 text-left hidden sm:table-cell">Type</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-center">Status</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-gray-500 py-12">No invoices found.</td>
                </tr>
              ) : filtered.map(inv => {
                const tech = technicians.find(t => Number(t.id) === Number(inv.techId)) || { name: 'Unknown' }
                const relatedApps = appointments.filter(a =>
                  (inv.appointmentIds || []).map(Number).includes(Number(a.id))
                )
                const totalJobsAmount = relatedApps.reduce((s, a) => s + Number(a.price || 0), 0)
                const isPaid = inv.status === 'Paid'

                return (
                  <tr key={inv.id} className="border-b border-white/5 hover:bg-white/5 transition-all">
                    <td className="px-4 py-3 font-mono text-gray-400 text-xs">
                      #{inv.id}
                      {inv.type === 'customer' && (
                        <span className="ml-1 text-[10px] bg-emerald-900/50 text-emerald-400 px-1.5 py-0.5 rounded uppercase font-black">CUST</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-gray-300">{formatDate(inv.date)}</td>
                    <td className="px-4 py-3 font-medium text-white hidden sm:table-cell">{tech.name}</td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <span className="text-xs bg-gray-700 text-gray-300 px-2 py-0.5 rounded uppercase font-bold">
                        {inv.type === 'customer' ? 'Customer' : 'Tech Payout'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold text-white">${totalJobsAmount.toFixed(2)}</td>
                    <td className="px-4 py-3 text-center">
                      <span className={`text-xs font-black uppercase ${isPaid ? 'text-emerald-400' : 'text-yellow-400'}`}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <div className="flex items-center justify-center gap-1 flex-wrap">
                        {!isTechnician && (
                          <button
                            onClick={() => handleToggleStatus(inv)}
                            className={`text-xs font-semibold py-1 px-2 rounded transition-colors ${
                              isPaid
                                ? 'bg-yellow-600/20 text-yellow-400 hover:bg-yellow-600'
                                : 'bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600'
                            } hover:text-white`}
                          >
                            {isPaid ? 'Mark Unpaid' : 'Mark Paid'}
                          </button>
                        )}
                        <button
                          onClick={() => setDetailInvoice(inv)}
                          className="text-xs bg-gray-700 hover:bg-gray-600 text-white font-semibold py-1 px-2 rounded transition-colors"
                        >
                          Details
                        </button>
                        {(isAdmin || isEmployee) && (
                          <button
                            onClick={() => handleUndo(inv)}
                            className="text-xs bg-red-900/30 hover:bg-red-800 text-red-400 hover:text-white font-semibold py-1 px-2 rounded transition-colors"
                          >
                            Undo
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

      {/* Modals */}
      {createModal && (
        <CreateInvoiceModal
          techId={createModal.techId}
          type={createModal.type}
          technicians={technicians}
          appointments={appointments}
          services={services}
          onClose={() => setCreateModal(null)}
          onSaved={async () => { setCreateModal(null); await refreshAll() }}
        />
      )}

      {detailInvoice && (
        <InvoiceDetailModal
          invoice={detailInvoice}
          technicians={technicians}
          appointments={appointments}
          services={services}
          onClose={() => setDetailInvoice(null)}
        />
      )}

      {deletePaidOpen && (
        <DeletePaidModal
          invoices={invoices}
          technicians={technicians}
          onClose={() => setDeletePaidOpen(false)}
          onDeleted={async () => { setDeletePaidOpen(false); await refreshAll() }}
        />
      )}

      {confirm && (
        <ConfirmModal
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          danger={confirm.danger !== false}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  )
}