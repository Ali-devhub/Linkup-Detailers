import { useMemo, useState } from 'react'
import { useApp } from '../context/AppContext'

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

function generateMonthOptions() {
  const options = [
    { value: 'all', label: 'All Time' },
    { value: 'thisMonth', label: 'This Month' },
    { value: 'lastMonth', label: 'Last Month' },
    { value: 'custom', label: 'Custom Range' },
  ]
  const now = new Date()
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    options.push({ value, label: `${MONTHS[d.getMonth()]} ${d.getFullYear()}` })
  }
  return options
}

function normalizeDate(val) {
  if (!val) return null
  return String(val).split(/[T ]/)[0]
}

function KpiCard({ label, value, sub, color = 'text-blue-400', icon }) {
  return (
    <div className="glass p-5 flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">{label}</p>
        {icon && <div className="text-gray-600">{icon}</div>}
      </div>
      <p className={`text-3xl font-black ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-500">{sub}</p>}
    </div>
  )
}

export default function Dashboard() {
  const { appointments, campaigns, filterByCity, globalDateStart, globalDateEnd } = useApp()
  const [selectedCampaign, setSelectedCampaign] = useState('all')
  const [roiStatus, setRoiStatus] = useState('all')


  // Apply month filter to date range
  const handleMonthChange = (val) => {
    setMonthFilter(val)
    const now = new Date()
    if (val === 'all') {
      setGlobalDateStart(null)
      setGlobalDateEnd(null)
    } else if (val === 'thisMonth') {
      const start = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
      const end = normalizeDate(new Date(now.getFullYear(), now.getMonth() + 1, 0))
      setGlobalDateStart(start)
      setGlobalDateEnd(end)
    } else if (val === 'lastMonth') {
      const d = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      const start = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
      const end = normalizeDate(new Date(d.getFullYear(), d.getMonth() + 1, 0))
      setGlobalDateStart(start)
      setGlobalDateEnd(end)
    } else if (val === 'custom') {
      // handled by custom inputs
    } else {
      const [year, month] = val.split('-').map(Number)
      const start = `${year}-${String(month).padStart(2, '0')}-01`
      const end = normalizeDate(new Date(year, month, 0))
      setGlobalDateStart(start)
      setGlobalDateEnd(end)
    }
  }

  // Filtered data
  const filteredApps = useMemo(() => {
    let apps = filterByCity(appointments)
    if (globalDateStart) apps = apps.filter(a => normalizeDate(a.date) >= globalDateStart)
    if (globalDateEnd) apps = apps.filter(a => normalizeDate(a.date) <= globalDateEnd)
    return apps
  }, [appointments, filterByCity, globalDateStart, globalDateEnd])

  const filteredCampaigns = useMemo(() => {
    let camps = filterByCity(campaigns)
    if (globalDateStart) camps = camps.filter(c => !c.startDate || normalizeDate(c.startDate) >= globalDateStart)
    if (globalDateEnd) camps = camps.filter(c => !c.startDate || normalizeDate(c.startDate) <= globalDateEnd)
    return camps
  }, [campaigns, filterByCity, globalDateStart, globalDateEnd])

  // KPIs
  const booked = filteredApps.filter(a => a.status === 'Booked').length
  const completed = filteredApps.filter(a => a.status === 'Done').length
  const rescheduled = filteredApps.filter(a => a.status === 'Rescheduled').length
  const cancelled = filteredApps.filter(a => a.status === 'Cancelled').length

  const revenue = filteredApps
    .filter(a => a.status === 'Done')
    .reduce((sum, a) => sum + Number(a.price || 0), 0)

  const totalAdSpent = filteredCampaigns
    .reduce((sum, c) => sum + Number(c.spent || 0), 0)

  const cutsReceived = filteredApps
    .filter(a => a.cutStatus === 'Received')
    .reduce((sum, a) => sum + (Number(a.price || 0) * (Number(a.cutPercent || 0) / 100)), 0)

  const businessProfit = cutsReceived - totalAdSpent

  // ROI Calculator
  const roiData = useMemo(() => {
    let apps = []
    let spent = 0

    if (selectedCampaign === 'all') {
      spent = filteredCampaigns.reduce((s, c) => s + Number(c.spent || 0), 0)
      const ids = new Set(filteredCampaigns.map(c => c.id))
      apps = filteredApps.filter(a => ids.has(Number(a.campaignId)))
    } else {
      const camp = campaigns.find(c => String(c.id) === selectedCampaign)
      if (camp) {
        spent = Number(camp.spent || 0)
        apps = filteredApps.filter(a => Number(a.campaignId) === Number(camp.id))
      }
    }

    if (roiStatus === 'exclude-cancelled') apps = apps.filter(a => a.status !== 'Cancelled')
    else if (roiStatus === 'done') apps = apps.filter(a => a.status === 'Done')
    else if (roiStatus === 'booked') apps = apps.filter(a => a.status === 'Booked')

    const cpa = apps.length > 0 ? spent / apps.length : 0
    return { cpa, count: apps.length, spent }
  }, [selectedCampaign, roiStatus, filteredCampaigns, filteredApps, campaigns])

  // Recent appointments
  const recentApps = useMemo(() =>
    [...filteredApps]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 8),
    [filteredApps]
  )

  const statusColor = (s) => {
    if (s === 'Done') return 'text-emerald-400'
    if (s === 'Cancelled') return 'text-red-400'
    if (s === 'Rescheduled') return 'text-yellow-400'
    return 'text-blue-400'
  }

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-black text-white">Dashboard</h1>
          <p className="text-gray-400 text-sm">
            Business overview
            {globalDateStart && globalDateEnd && (
              <span className="ml-2 text-blue-400">· {globalDateStart} → {globalDateEnd}</span>
            )}
          </p>
        </div>
      </div>

      {/* Status KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Booked" value={booked} color="text-blue-400"
          icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>} />
        <KpiCard label="Completed" value={completed} color="text-emerald-400"
          icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} />
        <KpiCard label="Rescheduled" value={rescheduled} color="text-yellow-400"
          icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} />
        <KpiCard label="Cancelled" value={cancelled} color="text-red-400"
          icon={<svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>} />
      </div>

      {/* Financial KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <KpiCard label="Gross Revenue" value={`$${revenue.toFixed(2)}`} color="text-white"
          sub="Total from completed jobs" />
        <KpiCard label="Agency Cuts Received" value={`$${cutsReceived.toFixed(2)}`} color="text-emerald-400"
          sub="Cash settled" />
        <KpiCard
          label="Net Profit"
          value={`$${businessProfit.toFixed(2)}`}
          color={businessProfit >= 0 ? 'text-blue-400' : 'text-red-400'}
          sub={`After $${totalAdSpent.toFixed(2)} ad spend`}
        />
      </div>

      {/* ROI Calculator + Recent Appointments */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ROI Calculator */}
        <div className="glass p-5 space-y-4">
          <h3 className="text-sm font-black text-white uppercase tracking-widest">ROI Calculator</h3>

          <div>
            <label className="block text-xs text-gray-400 mb-1">Campaign</label>
            <select value={selectedCampaign} onChange={e => setSelectedCampaign(e.target.value)}
              className="input-glass w-full px-3 py-2 text-sm">
              <option value="all">All Campaigns</option>
              {filteredCampaigns.map(c => (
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

        {/* Recent Appointments */}
        <div className="glass p-5 lg:col-span-2">
          <h3 className="text-sm font-black text-white uppercase tracking-widest mb-4">Recent Appointments</h3>
          {recentApps.length === 0 ? (
            <p className="text-gray-500 text-sm text-center py-8">No appointments for this period.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-400 uppercase border-b border-white/10">
                    <th className="pb-2 text-left">Client</th>
                    <th className="pb-2 text-left">Date</th>
                    <th className="pb-2 text-left">Tech</th>
                    <th className="pb-2 text-right">Price</th>
                    <th className="pb-2 text-left">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentApps.map(app => (
                    <tr key={app.id} className="border-b border-white/5 hover:bg-white/5 transition-all">
                      <td className="py-2.5 font-medium text-white">{app.name}</td>
                      <td className="py-2.5 text-gray-400">{app.date || '—'}</td>
                      <td className="py-2.5 text-gray-400">{app.tech || '—'}</td>
                      <td className="py-2.5 text-right font-mono text-white">${Number(app.price || 0).toFixed(2)}</td>
                      <td className={`py-2.5 font-bold ${statusColor(app.status)}`}>{app.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Campaign Summary */}
      {filteredCampaigns.length > 0 && (
        <div className="glass p-5">
          <h3 className="text-sm font-black text-white uppercase tracking-widest mb-4">Campaign Summary</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-400 uppercase border-b border-white/10">
                  <th className="pb-2 text-left">Campaign</th>
                  <th className="pb-2 text-left">City</th>
                  <th className="pb-2 text-center">Appts</th>
                  <th className="pb-2 text-right">Spent</th>
                  <th className="pb-2 text-right">CPA</th>
                </tr>
              </thead>
              <tbody>
                {filteredCampaigns.map(c => {
                  const appts = filteredApps.filter(a => Number(a.campaignId) === Number(c.id))
                  const cpa = appts.length > 0 ? Number(c.spent) / appts.length : 0
                  return (
                    <tr key={c.id} className="border-b border-white/5 hover:bg-white/5 transition-all">
                      <td className="py-2.5 font-medium text-white">{c.name}</td>
                      <td className="py-2.5 text-gray-400">{c.city}</td>
                      <td className="py-2.5 text-center text-blue-400 font-bold">{appts.length}</td>
                      <td className="py-2.5 text-right font-mono text-white">${Number(c.spent).toFixed(2)}</td>
                      <td className="py-2.5 text-right font-mono text-gray-300">${cpa.toFixed(2)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}