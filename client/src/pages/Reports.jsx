import { useState, useMemo } from 'react'
import { useApp } from '../context/AppContext'
import { jsPDF } from 'jspdf'

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']


function normalizeDate(val) {
  if (!val) return null
  return String(val).split(/[T ]/)[0]
}

function formatDateLabel(dateStr) {
  if (!dateStr) return 'N/A'
  const [y, m, d] = String(dateStr).split('-').map(Number)
  return `${MONTHS[m - 1]} ${d}, ${y}`
}

function KpiCard({ label, value, sub, color = 'text-white' }) {
  return (
    <div className="bg-gray-800/50 p-4 rounded-xl text-center border border-white/5">
      <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">{label}</p>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      {sub && <p className="text-[10px] text-gray-500 mt-1">{sub}</p>}
    </div>
  )
}

function downloadReportPdf(reportData, periodLabel, globalCityFilter, showTechAnalysis) {
  const doc = new jsPDF()
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 15

  const primaryColor = '#2563EB'
  const textColor = '#1F2937'
  const secondaryColor = '#6B7280'
  const bgCard = '#F3F4F6'
  const borderColor = '#E5E7EB'
  const greenColor = '#10B981'
  const redColor = '#EF4444'

  let y = 20

  const checkPageBreak = (currentY, rowH = 10) => {
    if (currentY + rowH > pageH - 30) {
      doc.addPage()
      return 25
    }
    return currentY
  }

  const drawSectionHeader = (title) => {
    y = checkPageBreak(y, 15)
    doc.setFillColor(primaryColor)
    doc.rect(margin, y, pageW - (margin * 2), 8, 'F')
    doc.setFontSize(11)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor('#FFFFFF')
    doc.text(title, margin + 3, y + 5.5)
    y += 12
    return y
  }

  // Header
  doc.setFontSize(22)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(textColor)
  doc.text('Business Performance Report', pageW / 2, y, { align: 'center' })
  y += 8
  doc.setFontSize(11)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(secondaryColor)
  doc.text(`Period: ${periodLabel}`, pageW / 2, y, { align: 'center' })
  y += 5
  if (globalCityFilter !== 'all') {
    doc.setFontSize(10)
    doc.text(`City: ${globalCityFilter}`, pageW / 2, y, { align: 'center' })
    y += 5
  }
  y += 10

  // KPI Cards
  drawSectionHeader('Financial Summary')
  const kpiW = (pageW - (margin * 2) - 15) / 4
  let x = margin
  const drawKpi = (title, value, color) => {
    doc.setFillColor(bgCard)
    doc.setDrawColor(borderColor)
    doc.roundedRect(x, y, kpiW, 20, 2, 2, 'FD')
    doc.setFontSize(8)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(secondaryColor)
    doc.text(title, x + kpiW / 2, y + 6, { align: 'center' })
    doc.setFontSize(13)
    doc.setTextColor(color)
    doc.text(value, x + kpiW / 2, y + 15, { align: 'center' })
    x += kpiW + 5
  }
  drawKpi('Gross Revenue', `$${reportData.grossRevenue.toFixed(2)}`, textColor)
  drawKpi('Ad Spend', `$${reportData.totalAdSpent.toFixed(2)}`, redColor)
  drawKpi('Cuts Settled', `$${reportData.cutsReceived.toFixed(2)}`, greenColor)
  drawKpi('Net Profit', `$${reportData.netProfit.toFixed(2)}`, reportData.netProfit >= 0 ? greenColor : redColor)
  y += 28
  x = margin

  // Appointments Summary
  drawSectionHeader('Appointments Summary')
  const appW = (pageW - (margin * 2) - 20) / 5
  const drawApp = (title, value) => {
    doc.setFillColor(bgCard)
    doc.setDrawColor(borderColor)
    doc.roundedRect(x, y, appW, 20, 2, 2, 'FD')
    doc.setFontSize(8)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(secondaryColor)
    doc.text(title, x + appW / 2, y + 6, { align: 'center' })
    doc.setFontSize(13)
    doc.setTextColor(textColor)
    doc.text(String(value), x + appW / 2, y + 15, { align: 'center' })
    x += appW + 5
  }
  drawApp('Total', reportData.totalAppointments)
  drawApp('Completed', reportData.statusCounts.completed)
  drawApp('Booked', reportData.statusCounts.booked)
  drawApp('Rescheduled', reportData.statusCounts.rescheduled)
  drawApp('Cancelled', reportData.statusCounts.cancelled)
  y += 28
  x = margin

  // Campaign Performance
  if (reportData.appointmentsByCampaign.length > 0) {
    drawSectionHeader('Campaign Performance')
    doc.setFillColor(bgCard)
    doc.rect(margin, y, pageW - (margin * 2), 8, 'F')
    doc.setFontSize(9)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(secondaryColor)
    doc.text('Campaign', margin + 2, y + 5)
    doc.text('Appointments', pageW - 85, y + 5, { align: 'right' })
    doc.text('Spent', pageW - 50, y + 5, { align: 'right' })
    doc.text('CPA', pageW - margin - 2, y + 5, { align: 'right' })
    y += 8
    doc.setLineWidth(0.2)
    doc.setDrawColor(borderColor)
    doc.line(margin, y, pageW - margin, y)
    y += 5

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(textColor)
    reportData.appointmentsByCampaign.forEach(c => {
      y = checkPageBreak(y, 7)
      doc.text(c.name, margin + 2, y)
      doc.text(String(c.appointments), pageW - 85, y, { align: 'right' })
      doc.text(`$${c.spent.toFixed(2)}`, pageW - 50, y, { align: 'right' })
      doc.text(`$${c.cpa.toFixed(2)}`, pageW - margin - 2, y, { align: 'right' })
      y += 7
    })
    y += 5
  }

  // Technician Performance
  if (showTechAnalysis && reportData.techPerformance.length > 0) {
    y = checkPageBreak(y)
    drawSectionHeader('Technician Performance')
    doc.setFillColor(bgCard)
    doc.rect(margin, y, pageW - (margin * 2), 8, 'F')
    doc.setFontSize(9)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(secondaryColor)
    doc.text('Technician', margin + 2, y + 5)
    doc.text('Total Jobs', pageW - 85, y + 5, { align: 'right' })
    doc.text('Completed', pageW - 50, y + 5, { align: 'right' })
    doc.text('Revenue', pageW - margin - 2, y + 5, { align: 'right' })
    y += 8
    doc.setLineWidth(0.2)
    doc.setDrawColor(borderColor)
    doc.line(margin, y, pageW - margin, y)
    y += 5

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(textColor)
    reportData.techPerformance.forEach(t => {
      y = checkPageBreak(y, 7)
      doc.text(t.name, margin + 2, y)
      doc.text(String(t.totalJobs), pageW - 85, y, { align: 'right' })
      doc.text(String(t.completedJobs), pageW - 50, y, { align: 'right' })
      doc.text(`$${t.revenue.toFixed(2)}`, pageW - margin - 2, y, { align: 'right' })
      y += 7
    })
  }

  // Footer
  const footerY = pageH - 15
  doc.setLineWidth(0.2)
  doc.setDrawColor(borderColor)
  doc.line(margin, footerY, pageW - margin, footerY)
  doc.setFontSize(8)
  doc.setTextColor(secondaryColor)
  doc.text(`Generated on ${new Date().toLocaleDateString()}`, pageW - margin, footerY + 6, { align: 'right' })

  const fDate = (d) => d ? String(d).split(/[T ]/)[0] : 'AllTime'
  doc.save(`Report-${fDate(reportData.startDate)}-to-${fDate(reportData.endDate)}.pdf`)
}

export default function Reports() {
  const {
    appointments, campaigns, technicians, invoices,
    filterByCity, globalCityFilter,
    globalDateStart, globalDateEnd,
  } = useApp()

  const [showTechAnalysis, setShowTechAnalysis] = useState(false)

  // Use global dates set by Layout sidebar — no local filter needed
  const dateStart = globalDateStart
  const dateEnd = globalDateEnd

  const isInRange = (dateStr) => {
    const d = normalizeDate(dateStr)
    if (!d) return false
    if (!dateStart && !dateEnd) return true
    if (dateStart && d < dateStart) return false
    if (dateEnd && d > dateEnd) return false
    return true
  }

  const reportData = useMemo(() => {
    const cityApps = filterByCity(appointments)
    const cityTechs = filterByCity(technicians)
    const filteredApps = cityApps.filter(a => isInRange(a.date))
    const completedApps = filteredApps.filter(a => a.status === 'Done')

    const statusCounts = {
      booked: filteredApps.filter(a => a.status === 'Booked').length,
      completed: filteredApps.filter(a => a.status === 'Done').length,
      rescheduled: filteredApps.filter(a => a.status === 'Rescheduled').length,
      cancelled: filteredApps.filter(a => a.status === 'Cancelled').length,
    }

    const grossRevenue = completedApps.reduce((s, a) => s + Number(a.price || 0), 0)
    const potentialCuts = completedApps.reduce((s, a) =>
      s + (Number(a.price || 0) * (Number(a.cutPercent || 0) / 100)), 0)

    const cityTechIds = new Set(cityTechs.map(t => t.id))
    const paidInvoices = invoices.filter(inv =>
      inv.status === 'Paid' &&
      isInRange(inv.date) &&
      (globalCityFilter === 'all' || cityTechIds.has(Number(inv.techId)))
    )
    const cutsReceived = paidInvoices.reduce((sum, inv) => {
      const apps = appointments.filter(a =>
        (inv.appointmentIds || []).map(Number).includes(Number(a.id))
      )
      return sum + apps.reduce((s, a) =>
        s + (Number(a.price || 0) * (Number(a.cutPercent || a.cut_percent || 0) / 100)), 0)
    }, 0)

    const filteredCampaigns = filterByCity(campaigns).filter(c => {
      if (!dateStart && !dateEnd) return true
      const cStart = normalizeDate(c.startDate)
      if (!cStart) return false
      if (dateEnd && cStart > dateEnd) return false
      return true
    })

    const totalAdSpent = filteredCampaigns.reduce((s, c) => s + Number(c.spent || 0), 0)
    const netProfit = cutsReceived - totalAdSpent

    const appointmentsByCampaign = filteredCampaigns.map(c => {
      const apps = filteredApps.filter(a => a.campaignId && Number(a.campaignId) === Number(c.id))
      const spent = Number(c.spent || 0)
      return { name: c.name, spent, appointments: apps.length, cpa: apps.length > 0 ? spent / apps.length : 0 }
    })

    const techPerformance = cityTechs.map(tech => {
      const techApps = filteredApps.filter(a =>
        (a.tech_id && Number(a.tech_id) === Number(tech.id)) ||
        (a.tech && a.tech.trim().toLowerCase() === tech.name.trim().toLowerCase())
      )
      const completed = techApps.filter(a => a.status === 'Done')
      return {
        name: tech.name,
        totalJobs: techApps.length,
        completedJobs: completed.length,
        revenue: completed.reduce((s, a) => s + Number(a.price || 0), 0),
      }
    })

    return {
      startDate: dateStart,
      endDate: dateEnd,
      totalAppointments: filteredApps.length,
      statusCounts,
      grossRevenue,
      potentialCuts,
      cutsReceived,
      totalAdSpent,
      netProfit,
      appointmentsByCampaign,
      techPerformance,
    }
  }, [appointments, campaigns, technicians, invoices, filterByCity, globalCityFilter, globalDateStart, globalDateEnd])

  const hasData = reportData.totalAppointments > 0 ||
    reportData.cutsReceived > 0 ||
    reportData.totalAdSpent > 0

  const periodLabel = globalDateStart && globalDateEnd
    ? `${formatDateLabel(globalDateStart)} — ${formatDateLabel(globalDateEnd)}`
    : 'All Time'

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-white">Reports</h1>
          <p className="text-gray-400 text-sm">{periodLabel}</p>
        </div>
        <div className="flex items-center gap-2">
          {hasData && (
            <button
              onClick={() => downloadReportPdf(reportData, periodLabel, globalCityFilter, showTechAnalysis)}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold rounded-xl">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
              Download PDF
            </button>
          )}
        </div>
      </div>

      {!hasData ? (
        <div className="text-center py-16 text-gray-500">
          No data found for the selected period and city.
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <h2 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3">Financials</h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <KpiCard label="Gross Revenue" value={`$${reportData.grossRevenue.toFixed(2)}`} color="text-white" />
              <KpiCard label="Ad Spend" value={`$${reportData.totalAdSpent.toFixed(2)}`} color="text-red-400" />
              <KpiCard
                label="Cuts Settled"
                value={`$${reportData.cutsReceived.toFixed(2)}`}
                color="text-emerald-400"
                sub={`Pending: $${(reportData.potentialCuts - reportData.cutsReceived).toFixed(2)}`}
              />
              <KpiCard
                label="Net Profit"
                value={`$${reportData.netProfit.toFixed(2)}`}
                color={reportData.netProfit >= 0 ? 'text-blue-400' : 'text-red-400'}
              />
            </div>
          </div>

          <div>
            <h2 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3">Appointments</h2>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              <KpiCard label="Total" value={reportData.totalAppointments} />
              <KpiCard label="Completed" value={reportData.statusCounts.completed} color="text-emerald-400" />
              <KpiCard label="Booked" value={reportData.statusCounts.booked} color="text-blue-400" />
              <KpiCard label="Rescheduled" value={reportData.statusCounts.rescheduled} color="text-yellow-400" />
              <KpiCard label="Cancelled" value={reportData.statusCounts.cancelled} color="text-red-400" />
            </div>
          </div>

          {reportData.appointmentsByCampaign.length > 0 && (
            <div>
              <h2 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3">Campaign Performance</h2>
              <div className="glass overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-xs text-gray-400 uppercase border-b border-white/10">
                        <th className="px-4 py-3 text-left">Campaign</th>
                        <th className="px-4 py-3 text-right">Appointments</th>
                        <th className="px-4 py-3 text-right">Total Spent</th>
                        <th className="px-4 py-3 text-right">CPA</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.appointmentsByCampaign.map((c, i) => (
                        <tr key={i} className="border-b border-white/5 hover:bg-white/5">
                          <td className="px-4 py-3 font-medium text-white">{c.name}</td>
                          <td className="px-4 py-3 text-right text-blue-400 font-bold">{c.appointments}</td>
                          <td className="px-4 py-3 text-right font-mono text-white">${c.spent.toFixed(2)}</td>
                          <td className="px-4 py-3 text-right font-mono text-gray-300">${c.cpa.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="flex items-center gap-3 cursor-pointer w-fit">
              <div
                onClick={() => setShowTechAnalysis(p => !p)}
                className={`w-10 h-5 rounded-full transition-all relative ${showTechAnalysis ? 'bg-blue-600' : 'bg-gray-700'}`}
              >
                <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-all ${showTechAnalysis ? 'left-5' : 'left-0.5'}`} />
              </div>
              <span className="text-sm text-gray-300 font-medium">Show Technician Analysis</span>
            </label>
          </div>

          {showTechAnalysis && reportData.techPerformance.length > 0 && (
            <div>
              <h2 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3">Technician Performance</h2>
              <div className="glass overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-xs text-gray-400 uppercase border-b border-white/10">
                        <th className="px-4 py-3 text-left">Technician</th>
                        <th className="px-4 py-3 text-right">Total Jobs</th>
                        <th className="px-4 py-3 text-right">Completed</th>
                        <th className="px-4 py-3 text-right">Revenue</th>
                        <th className="px-4 py-3 text-right">Completion Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportData.techPerformance.map((t, i) => (
                        <tr key={i} className="border-b border-white/5 hover:bg-white/5">
                          <td className="px-4 py-3 font-medium text-white">{t.name}</td>
                          <td className="px-4 py-3 text-right text-gray-300">{t.totalJobs}</td>
                          <td className="px-4 py-3 text-right text-emerald-400 font-bold">{t.completedJobs}</td>
                          <td className="px-4 py-3 text-right font-mono text-white">${t.revenue.toFixed(2)}</td>
                          <td className="px-4 py-3 text-right">
                            <span className={`font-bold ${
                              t.totalJobs === 0 ? 'text-gray-500' :
                              (t.completedJobs / t.totalJobs) >= 0.8 ? 'text-emerald-400' :
                              (t.completedJobs / t.totalJobs) >= 0.5 ? 'text-yellow-400' : 'text-red-400'
                            }`}>
                              {t.totalJobs === 0 ? '—' : `${Math.round((t.completedJobs / t.totalJobs) * 100)}%`}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}