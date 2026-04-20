import { useState, useMemo, useCallback } from 'react'
import { useApp } from '../context/AppContext'
import * as api from '../api'
import ModalPortal from '../components/ModalPortal'

// ── helpers ───────────────────────────────────────────────────────────────────
function normalizeDate(val) {
  if (!val) return ''
  return String(val).split(/[T ]/)[0]
}
function formatDate(dateStr) {
  if (!dateStr) return '—'
  const [y, m, d] = String(dateStr).split(/[T ]/)[0].split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  return `${d} ${months[m - 1]} ${y}`
}

// ── Confirm Modal ─────────────────────────────────────────────────────────────
function ConfirmModal({ title, message, onConfirm, onCancel }) {
  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-sm p-6 animate-fade-in text-center border border-gray-700" style={{margin:"auto",width:"100%"}}>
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

// ── Campaign Form Modal ───────────────────────────────────────────────────────
function CampaignModal({ campaign, cities, onClose, onSaved }) {
  const isEdit = !!campaign
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inputCls = 'input-glass w-full px-3 py-2 text-sm'

  const parseDateForInput = (d) => {
    if (!d) return ''
    return (String(d).includes('T') || String(d).includes(':'))
      ? new Date(d).toLocaleDateString('en-CA')
      : String(d).split(/[T ]/)[0]
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const fd = new FormData(e.target)
    const payload = {
      name: fd.get('campaign'),
      type: fd.get('type'),
      spent: Number(fd.get('spent') || 0),
      daily: Number(fd.get('daily') || 0),
      start_date: fd.get('startDate') || null,
      end_date: fd.get('endDate') || null,
      city: fd.get('city'),
    }
    setSaving(true)
    try {
      if (isEdit) {
        await api.updateCampaign(campaign.id, payload)
      } else {
        await api.createCampaign(payload)
      }
      onSaved()
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to save campaign')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-md border border-gray-700 animate-fade-in" style={{margin:"auto",width:"100%"}}>
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <h2 className="text-lg font-black text-white">{isEdit ? 'Edit Campaign' : 'New Campaign'}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="px-4 py-3 rounded-lg bg-red-900/30 border border-red-700 text-red-400 text-sm">{error}</div>
          )}

          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Campaign Name *</label>
            <input name="campaign" required defaultValue={campaign?.name || ''}
              className={inputCls} placeholder="e.g. Free Mold Removal — Seattle" />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Type *</label>
              <select name="type" required defaultValue={campaign?.type || 'Facebook'} className={inputCls}>
                <option value="Facebook">Facebook</option>
                <option value="Instagram">Instagram</option>
                <option value="Google">Google</option>
                <option value="TikTok">TikTok</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">City *</label>
              <select name="city" required defaultValue={campaign?.city || ''} className={inputCls}>
                <option value="">Select City</option>
                {cities.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Total Spent ($)</label>
              <input name="spent" type="number" step="0.01"
                defaultValue={campaign?.spent || 0} className={inputCls} placeholder="0.00" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Daily Budget ($)</label>
              <input name="daily" type="number" step="0.01"
                defaultValue={campaign?.daily || 0} className={inputCls} placeholder="0.00" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Start Date</label>
              <input name="startDate" type="date"
                defaultValue={parseDateForInput(campaign?.startDate)} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">End Date</label>
              <input name="endDate" type="date"
                defaultValue={parseDateForInput(campaign?.endDate)} className={inputCls} />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose}
              className="px-4 py-2 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={saving}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
              {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Add Campaign'}
            </button>
          </div>
        </form>
      </div>
    </div></ModalPortal>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function AdSpent() {
  const {
    campaigns, setCampaigns,
    appointments,
    cities, filterByCity, isDateInRange,
    globalDateStart, globalDateEnd,
  } = useApp()

  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingCampaign, setEditingCampaign] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [selectedCampaign, setSelectedCampaign] = useState('all')
  const [roiStatus, setRoiStatus] = useState('all')
  const [expandedCampaign, setExpandedCampaign] = useState(null)

  // Filtered campaigns
  const filtered = useMemo(() => {
    let list = filterByCity(campaigns)
    list = list.filter(c => isDateInRange(c.startDate))
    if (search) {
      list = list.filter(c =>
        c.name?.toLowerCase().includes(search.toLowerCase()) ||
        c.type?.toLowerCase().includes(search.toLowerCase())
      )
    }
    return list
  }, [campaigns, filterByCity, isDateInRange, search])

  const totalSpent = useMemo(() =>
    filtered.reduce((s, c) => s + Number(c.spent || 0), 0),
    [filtered]
  )

  // ROI Calculator
  const roiData = useMemo(() => {
    let apps = []
    let spent = 0

    if (selectedCampaign === 'all') {
      spent = filtered.reduce((s, c) => s + Number(c.spent || 0), 0)
      const ids = new Set(filtered.map(c => c.id))
      apps = appointments.filter(a => ids.has(Number(a.campaignId)))
    } else {
      const camp = campaigns.find(c => String(c.id) === selectedCampaign)
      if (camp) {
        spent = Number(camp.spent || 0)
        apps = appointments.filter(a => Number(a.campaignId) === Number(camp.id))
      }
    }

    if (roiStatus === 'exclude-cancelled') apps = apps.filter(a => a.status !== 'Cancelled')
    else if (roiStatus === 'done') apps = apps.filter(a => a.status === 'Done')
    else if (roiStatus === 'booked') apps = apps.filter(a => a.status === 'Booked')

    const cpa = apps.length > 0 ? spent / apps.length : 0
    return { cpa, count: apps.length, spent }
  }, [selectedCampaign, roiStatus, filtered, appointments, campaigns])

  // Campaign appointments (for expanded row)
  const campaignApps = useMemo(() => {
    if (!expandedCampaign) return []
    let apps = appointments.filter(a => Number(a.campaignId) === Number(expandedCampaign))
    if (roiStatus === 'exclude-cancelled') apps = apps.filter(a => a.status !== 'Cancelled')
    else if (roiStatus === 'done') apps = apps.filter(a => a.status === 'Done')
    else if (roiStatus === 'booked') apps = apps.filter(a => a.status === 'Booked')
    return apps
  }, [expandedCampaign, appointments, roiStatus])

  const handleSaved = useCallback(async () => {
    setShowModal(false)
    setEditingCampaign(null)
    const data = await api.getCampaigns()
    setCampaigns(data.map(c => ({
      ...c,
      spent: Number(c.spent || 0),
      daily: Number(c.daily || 0),
      startDate: c.start_date || '',
      endDate: c.end_date || '',
    })))
  }, [setCampaigns])

  const handleDelete = useCallback((campaign) => {
    setConfirm({
      title: 'Delete Campaign',
      message: `Delete campaign "${campaign.name}"?`,
      onConfirm: async () => {
        await api.deleteCampaign(campaign.id)
        const data = await api.getCampaigns()
        setCampaigns(data.map(c => ({
          ...c,
          spent: Number(c.spent || 0),
          daily: Number(c.daily || 0),
          startDate: c.start_date || '',
          endDate: c.end_date || '',
        })))
        setConfirm(null)
      }
    })
  }, [setCampaigns])

  const statusColor = (s) => {
    if (s === 'Done') return 'text-emerald-400'
    if (s === 'Cancelled') return 'text-red-400'
    if (s === 'Rescheduled') return 'text-yellow-400'
    return 'text-blue-400'
  }

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white">Ad Spend</h1>
          <p className="text-gray-400 text-sm">
            {filtered.length} campaigns ·
            Total: <span className="text-white font-bold">${totalSpent.toFixed(2)}</span>
          </p>
        </div>
        <button
          onClick={() => { setEditingCampaign(null); setShowModal(true) }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          New Campaign
        </button>
      </div>

      {/* ROI Calculator + Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* ROI Calculator */}
        <div className="glass p-5 space-y-4">
          <h3 className="text-sm font-black text-white uppercase tracking-widest">ROI Calculator</h3>

          <div>
            <label className="block text-xs text-gray-400 mb-1">Campaign</label>
            <select value={selectedCampaign} onChange={e => setSelectedCampaign(e.target.value)}
              className="input-glass w-full px-3 py-2 text-sm">
              <option value="all">All Campaigns</option>
              {filtered.map(c => (
                <option key={c.id} value={String(c.id)}>{c.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-gray-400 mb-1">Count</label>
            <select value={roiStatus} onChange={e => setRoiStatus(e.target.value)}
              className="input-glass w-full px-3 py-2 text-sm">
              <option value="all">All Appointments</option>
              <option value="exclude-cancelled">Exclude Cancelled</option>
              <option value="done">Done Only</option>
              <option value="booked">Booked Only</option>
            </select>
          </div>

          <div className="bg-white/5 rounded-xl p-4 text-center border border-white/10">
            <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">Cost Per Appointment</p>
            <p className="text-3xl font-black text-blue-400">${roiData.cpa.toFixed(2)}</p>
            <p className="text-xs text-gray-500 mt-1">{roiData.count} appts · ${roiData.spent.toFixed(2)} spent</p>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-4 content-start">
          {[
            { label: 'Total Campaigns', value: filtered.length, color: 'text-white' },
            { label: 'Total Ad Spend', value: `$${totalSpent.toFixed(2)}`, color: 'text-red-400' },
            {
              label: 'Total Appointments',
              value: appointments.filter(a => filtered.some(c => Number(c.id) === Number(a.campaignId))).length,
              color: 'text-blue-400'
            },
            {
              label: 'Done Jobs',
              value: appointments.filter(a =>
                filtered.some(c => Number(c.id) === Number(a.campaignId)) && a.status === 'Done'
              ).length,
              color: 'text-emerald-400'
            },
            {
              label: 'Overall CPA',
              value: (() => {
                const total = appointments.filter(a =>
                  filtered.some(c => Number(c.id) === Number(a.campaignId))
                ).length
                return total > 0 ? `$${(totalSpent / total).toFixed(2)}` : '$0.00'
              })(),
              color: 'text-yellow-400'
            },
          ].map(k => (
            <div key={k.label} className="glass p-4">
              <p className="text-xs text-gray-400 uppercase tracking-widest mb-1">{k.label}</p>
              <p className={`text-2xl font-black ${k.color}`}>{k.value}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Search */}
      <input value={search} onChange={e => setSearch(e.target.value)}
        placeholder="Search campaigns..."
        className="input-glass px-3 py-2 text-sm w-full sm:w-64" />

      {/* Campaigns Table */}
      <div className="glass overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-gray-400 uppercase border-b border-white/10">
                <th className="px-4 py-3 text-left">Campaign</th>
                <th className="px-4 py-3 text-left hidden md:table-cell">Period</th>
                <th className="px-4 py-3 text-center">Appts</th>
                <th className="px-4 py-3 text-center hidden sm:table-cell">Type</th>
                <th className="px-4 py-3 text-right hidden sm:table-cell">Daily</th>
                <th className="px-4 py-3 text-right">Spent</th>
                <th className="px-4 py-3 text-right hidden sm:table-cell">CPA</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center text-gray-500 py-12">No campaigns found.</td>
                </tr>
              ) : filtered.map(c => {
                const appts = appointments.filter(a => Number(a.campaignId) === Number(c.id))
                const cpa = appts.length > 0 ? Number(c.spent) / appts.length : 0
                const isExpanded = expandedCampaign === c.id

                return (
                  <>
                    <tr key={c.id}
                      className="border-b border-white/5 hover:bg-white/5 transition-all cursor-pointer"
                      onClick={() => setExpandedCampaign(isExpanded ? null : c.id)}
                    >
                      <td className="px-4 py-3">
                        <div className="font-bold text-white">{c.name}</div>
                        <div className="text-xs text-gray-500">{c.city}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-400 hidden md:table-cell">
                        {formatDate(c.startDate)}
                        <span className="text-gray-600 mx-1">→</span>
                        {c.endDate ? formatDate(c.endDate) : 'Ongoing'}
                      </td>
                      <td className="px-4 py-3 text-center font-bold text-blue-400">{appts.length}</td>
                      <td className="px-4 py-3 text-center hidden sm:table-cell">
                        <span className="bg-gray-700 px-2 py-0.5 rounded text-xs">{c.type}</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono hidden sm:table-cell">${Number(c.daily).toFixed(2)}</td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-blue-400">${Number(c.spent).toFixed(2)}</td>
                      <td className="px-4 py-3 text-right font-mono text-gray-300 hidden sm:table-cell">${cpa.toFixed(2)}</td>
                      <td className="px-4 py-3 text-center" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => { setEditingCampaign(c); setShowModal(true) }}
                            className="text-xs text-blue-400 hover:text-blue-300 font-bold"
                          >Edit</button>
                          <button
                            onClick={() => handleDelete(c)}
                            className="text-xs text-red-400 hover:text-red-300 font-bold"
                          >Del</button>
                        </div>
                      </td>
                    </tr>

                    {/* Expanded appointments */}
                    {isExpanded && (
                      <tr key={`${c.id}-expanded`} className="bg-white/3">
                        <td colSpan={8} className="px-4 pb-4 pt-2">
                          <div className="bg-gray-900/50 rounded-xl p-4 border border-white/5">
                            <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3">
                              Appointments from "{c.name}"
                            </p>
                            {appts.length === 0 ? (
                              <p className="text-gray-500 text-sm">No appointments linked to this campaign.</p>
                            ) : (
                              <table className="w-full text-xs">
                                <thead>
                                  <tr className="text-gray-500 uppercase border-b border-white/5">
                                    <th className="pb-1 text-left">Client</th>
                                    <th className="pb-1 text-left">Date</th>
                                    <th className="pb-1 text-left">Vehicle</th>
                                    <th className="pb-1 text-right">Price</th>
                                    <th className="pb-1 text-center">Status</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {appts.map(app => (
                                    <tr key={app.id} className="border-b border-white/5">
                                      <td className="py-1.5 font-bold text-white">{app.name}</td>
                                      <td className="py-1.5 text-gray-400">{app.date || '—'}</td>
                                      <td className="py-1.5 text-gray-400">{app.vehicle || '—'}</td>
                                      <td className="py-1.5 text-right font-mono text-white">${Number(app.price || 0).toFixed(2)}</td>
                                      <td className={`py-1.5 text-center font-bold ${statusColor(app.status)}`}>{app.status}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modals */}
      {showModal && (
        <CampaignModal
          campaign={editingCampaign}
          cities={cities}
          onClose={() => { setShowModal(false); setEditingCampaign(null) }}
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