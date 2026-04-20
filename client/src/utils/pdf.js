import { jsPDF } from 'jspdf'

const COMPANY = {
  name: 'LinkUp Detailers',
  address: 'Auto Mobile Detailers',
  logo: '/logo.jpeg'
}

function formatInvoiceDate(dateValue) {
  if (!dateValue) return ''
  const datePart = String(dateValue).split(/[T ]/)[0]
  const parts = datePart.split('-')
  if (parts.length !== 3) return datePart
  const [year, month, day] = parts
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  return `${day}-${months[parseInt(month, 10) - 1]}-${year}`
}

function formatDateOnly(dateString) {
  if (!dateString) return ''
  const datePart = String(dateString).split(/[T ]/)[0]
  const [year, month, day] = datePart.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  const days = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December']
  return `${days[date.getDay()]} ${date.getDate()} ${months[month - 1]}`
}

function formatTimeAMPM(timeString) {
  if (!timeString) return ''
  const [hourString, minute] = timeString.split(':')
  let hour = parseInt(hourString, 10)
  const ampm = hour >= 12 ? 'PM' : 'AM'
  hour = hour % 12 || 12
  return `${hour}:${minute} ${ampm}`
}

export function buildInvoicePdf(invoice, technicians, appointments, services) {
  const doc = new jsPDF()

  const tech = technicians.find(t => Number(t.id) === Number(invoice.techId))
  if (!tech) {
    alert('Technician for this invoice not found!')
    return null
  }

  const isCustomer = invoice.type === 'customer'
  const selectedApps = appointments.filter(app =>
    (invoice.appointmentIds || []).map(Number).includes(Number(app.id))
  )

  // Styling
  const primaryColor = '#2563EB'
  const textColor = '#1F2937'
  const secondaryColor = '#6B7280'
  const headerBgColor = '#F3F4F6'
  const borderColor = '#E5E7EB'
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()

  // Header
  try {
    const img = new Image()
    img.src = COMPANY.logo
    doc.addImage(img, 'JPEG', 15, 12, 22, 22)
  } catch (e) {}

  doc.setFontSize(24)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(primaryColor)
  doc.text(COMPANY.name, 40, 22)
  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(secondaryColor)
  doc.text(COMPANY.address, 40, 28)

  doc.setFontSize(isCustomer ? 20 : 28)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(textColor)
  doc.text(isCustomer ? 'CUSTOMER INVOICE' : 'INVOICE', pageW - 15, 25, { align: 'right' })

  // Invoice & Billing Info
  let y = 50
  doc.setFontSize(10)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(textColor)
  doc.text(isCustomer ? 'CUSTOMER:' : 'BILL TO:', 15, y)
  doc.text('INVOICE #:', pageW - 60, y)
  doc.text('DATE:', pageW - 60, y + 5)
  doc.text('STATUS:', pageW - 60, y + 10)

  doc.setFont('helvetica', 'normal')
  doc.setTextColor(secondaryColor)
  if (isCustomer && selectedApps.length > 0) {
    const app = selectedApps[0]
    doc.text(app.name || '', 15, y + 5)
    doc.text(`${app.address || ''}${app.city ? ', ' + app.city : ''}`, 15, y + 10)
    doc.text(app.number || '', 15, y + 15)
  } else {
    doc.text(tech.name || '', 15, y + 5)
    doc.text(`${tech.address || ''}${tech.city ? ', ' + tech.city : ''}`, 15, y + 10)
    doc.text(tech.phone || '', 15, y + 15)
  }

  doc.text(String(invoice.id), pageW - 15, y, { align: 'right' })
  doc.text(formatInvoiceDate(invoice.date), pageW - 15, y + 5, { align: 'right' })
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(invoice.status === 'Paid' ? '#10B981' : '#F59E0B')
  doc.text((invoice.status || 'Unpaid').toUpperCase(), pageW - 15, y + 10, { align: 'right' })

  y += 25

  // Table Header
  const drawTableHeader = () => {
    doc.setFillColor(headerBgColor)
    doc.rect(15, y, pageW - 25, 10, 'F')
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(textColor)
    doc.text('Date', 18, y + 7)
    doc.text('Appointment Details', 45, y + 7)
    if (!isCustomer) {
      doc.text('Job Price', 135, y + 7, { align: 'right' })
      doc.text('Shop Cut', 165, y + 7, { align: 'right' })
    }
    doc.text(isCustomer ? 'Total' : 'Earned', pageW - 15, y + 7, { align: 'right' })
    y += 10
  }
  drawTableHeader()

  // Table Rows
  let rowNum = 0
  let totalShopCut = 0

  selectedApps.forEach(app => {
    const service = services.find(s => Number(s.id) === Number(app.serviceId)) || { name: 'N/A' }
    const jobPrice = Number(app.price || 0)
    const cutP = Number(app.cutPercent || app.cut_percent || 0)
    const agencyCut = jobPrice * (cutP / 100)
    const displayAmount = isCustomer ? jobPrice : jobPrice - agencyCut
    totalShopCut += agencyCut

    const dateText = formatInvoiceDate(app.date)
    const clientServiceText = `${app.name} - ${service.name}`
    const detailsWidth = isCustomer ? 140 : 85
    const wrappedClientService = doc.splitTextToSize(clientServiceText, detailsWidth)
    const textHeight = doc.getTextDimensions(wrappedClientService.join('\n')).h
    const rowHeight = Math.max(15, textHeight + 8)

    if (y + rowHeight > pageH - 40) {
      doc.addPage()
      y = 20
      drawTableHeader()
    }

    if (rowNum % 2 === 1) {
      doc.setFillColor('#FFFFFF')
    } else {
      doc.setFillColor(headerBgColor)
    }
    doc.rect(15, y, pageW - 25, rowHeight, 'F')

    const textY = y + 9
    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(secondaryColor)
    doc.text(dateText, 18, textY)
    doc.setTextColor(textColor)
    doc.text(wrappedClientService, 45, textY)

    if (!isCustomer) {
      doc.setTextColor(secondaryColor)
      doc.text(`$${jobPrice.toFixed(2)}`, 135, textY, { align: 'right' })
      doc.setTextColor('#F87171')
      doc.text(`-$${agencyCut.toFixed(2)}`, 165, textY, { align: 'right' })
    }

    doc.setFont('helvetica', 'bold')
    doc.setTextColor(textColor)
    doc.text(`$${displayAmount.toFixed(2)}`, pageW - 15, textY, { align: 'right' })

    y += rowHeight
    rowNum++
  })

  // Totals
  if (y > pageH - 50) {
    doc.addPage()
    y = 25
  }
  y += 8
  doc.setLineWidth(0.5)
  doc.setDrawColor(borderColor)
  doc.line(pageW / 2, y, pageW - 15, y)
  y += 7

  if (!isCustomer) {
    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(secondaryColor)
    doc.text('Total Shop Cut:', pageW - 75, y)
    doc.text(`$${totalShopCut.toFixed(2)}`, pageW - 15, y, { align: 'right' })
    y += 7
  }

  doc.setFontSize(12)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(textColor)
  doc.text(isCustomer ? 'Total Amount Due:' : 'Total Tech Earns:', pageW - 75, y)
  doc.setFontSize(14)
  doc.setTextColor(primaryColor)
  doc.text(`$${Number(invoice.totalAmount || 0).toFixed(2)}`, pageW - 15, y, { align: 'right' })

  // Footer
  const footerY = pageH - 20
  doc.setLineWidth(0.2)
  doc.setDrawColor(borderColor)
  doc.line(15, footerY, pageW - 15, footerY)
  doc.setFontSize(9)
  doc.setTextColor(secondaryColor)
  doc.text('Thank you for your partnership!', 15, footerY + 8)
  doc.text(`Invoice generated on ${new Date().toLocaleDateString()}`, pageW - 15, footerY + 8, { align: 'right' })

  return doc
}

export function downloadAppointmentPdf(app, services) {
  const doc = new jsPDF()
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()

  const primaryColor = '#2563EB'
  const secondaryColor = '#4B5563'
  const lightGray = '#F3F4F6'
  const textColor = '#1F2937'

  const service = services.find(s => Number(s.id) === Number(app.serviceId)) || { name: 'Unknown' }

  // Header
  try {
    const img = new Image()
    img.src = COMPANY.logo
    doc.addImage(img, 'JPEG', 15, 12, 22, 22)
  } catch (e) {}

  doc.setFontSize(24)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(primaryColor)
  doc.text(COMPANY.name, 40, 22)
  doc.setFontSize(10)
  doc.setFont('helvetica', 'normal')
  doc.setTextColor(secondaryColor)
  doc.text(COMPANY.address, 40, 28)

  doc.setFontSize(16)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(textColor)
  doc.text('Appointment Details', pageW - 15, 25, { align: 'right' })
  doc.setFontSize(10)
  doc.setTextColor(secondaryColor)
  doc.text(`ID: #${app.id}`, pageW - 15, 31, { align: 'right' })

  let y = 50

  const drawSection = (title, fields) => {
    doc.setFillColor(lightGray)
    doc.roundedRect(15, y, pageW - 30, 10, 3, 3, 'F')
    doc.setFontSize(12)
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(primaryColor)
    doc.text(title, 20, y + 7)
    y += 15

    doc.setFontSize(10)
    doc.setTextColor(textColor)
    const valueMaxWidth = pageW - 90
    fields.forEach(([label, value]) => {
      const strVal = String(value || 'N/A')
      const wrapped = doc.splitTextToSize(strVal, valueMaxWidth)
      const lineH = 6
      const blockH = wrapped.length * lineH

      // Page break check
      if (y + blockH + 4 > pageH - 30) {
        doc.addPage()
        y = 20
      }

      doc.setFont('helvetica', 'bold')
      doc.text(`${label}:`, 20, y)
      doc.setFont('helvetica', 'normal')
      doc.setTextColor(label === 'Notes' ? '#4B5563' : textColor)
      doc.text(wrapped, 70, y)
      doc.setTextColor(textColor)
      y += Math.max(8, blockH + 2)
    })
    y += 5
  }

  drawSection('Client Information', [
    ['Name', app.name],
    ['Contact', app.number || 'N/A'],
    ['Vehicle', app.vehicle],
    ['Location', `${app.address || ''}, ${app.city}`],
  ])

  drawSection('Job Details', [
    ['Date & Time', `${formatDateOnly(app.date)} at ${formatTimeAMPM(app.time)}`],
    ['Assigned Tech', app.tech || 'N/A'],
    ['Service', service.name],
    ['Status', app.status],
    ['Notes', app.notes || 'No additional notes.'],
  ])

  y += 5
  doc.setLineWidth(0.5)
  doc.setDrawColor(lightGray)
  doc.line(15, y, pageW - 15, y)
  y += 10

  doc.setFontSize(14)
  doc.setFont('helvetica', 'bold')
  doc.setTextColor(textColor)
  doc.text('Total Job Price:', pageW - 60, y, { align: 'right' })
  doc.setFontSize(16)
  doc.setTextColor(primaryColor)
  doc.text(`$${Number(app.price || 0).toFixed(2)}`, pageW - 15, y, { align: 'right' })

  doc.setLineWidth(0.2)
  doc.setDrawColor(secondaryColor)
  doc.line(15, pageH - 20, pageW - 15, pageH - 20)
  doc.setFontSize(9)
  doc.setTextColor(secondaryColor)
  doc.text('Thank you for your business!', pageW / 2, pageH - 12, { align: 'center' })

  doc.save(`appointment-${app.id}-${app.name}.pdf`)
}