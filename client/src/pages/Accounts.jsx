import { useState, useMemo, useEffect, useCallback } from 'react'
import { useApp } from '../context/AppContext'
import * as api from '../api'
import ModalPortal from '../components/ModalPortal'

function formatDate(dateStr) {
  if (!dateStr) return '—'
  const d = String(dateStr).split(/[T ]/)[0]
  const [y, m, day] = d.split('-').map(Number)
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
  return `${day}-${months[m-1]}-${y}`
}

function normalizeDate(val) {
  if (!val) return null
  return String(val).split(/[T ]/)[0]
}

// ── Settle Modal ──────────────────────────────────────────────────────────────
function SettleModal({ invoice, shopCut, technicians, categories, onClose, onSaved }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inputCls = 'input-glass w-full px-3 py-2 text-sm'
  const tech = technicians.find(t => Number(t.id) === Number(invoice.techId)) || { name: 'Unknown', city: 'all' }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const fd = new FormData(e.target)
    setSaving(true)
    try {
      await api.createSettlement({
        invoice_id: invoice.id,
        date: fd.get('date'),
        amount: parseFloat(fd.get('amount')),
        category: fd.get('category'),
        notes: fd.get('notes') || '',
        city: tech.city || 'all',
      })
      onSaved()
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to save settlement')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-md border border-gray-700 animate-fade-in" style={{margin:'auto'}}>
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <div>
            <h2 className="text-lg font-black text-white">Settle Invoice #{invoice.id}</h2>
            <p className="text-xs text-gray-400">{tech.name}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && <div className="px-4 py-3 rounded-lg bg-red-900/30 border border-red-700 text-red-400 text-sm">{error}</div>}
          <div className="bg-emerald-900/20 border border-emerald-500/20 rounded-xl p-4 text-center">
            <p className="text-xs text-gray-400 uppercase tracking-wider mb-1">Agency Cut Amount</p>
            <p className="text-3xl font-black text-emerald-400">${shopCut.toFixed(2)}</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Date *</label>
              <input name="date" type="date" required defaultValue={new Date().toLocaleDateString('en-CA')} className={inputCls} />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Amount ($) *</label>
              <input name="amount" type="number" step="0.01" required defaultValue={shopCut.toFixed(2)} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Payment Method *</label>
            <select name="category" required className={inputCls}>
              {categories.map(cat => <option key={cat.id} value={cat.name}>{cat.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Notes</label>
            <textarea name="notes" rows={2} className={inputCls} placeholder="Optional notes..." />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={saving}
              className="px-6 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
              {saving ? 'Saving...' : 'Confirm Settlement'}
            </button>
          </div>
        </form>
      </div>
    </div></ModalPortal>
  )
}

// ── Notes Modal ───────────────────────────────────────────────────────────────
function NotesModal({ notes, onClose }) {
  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-sm border border-gray-700 animate-fade-in p-6" style={{margin:"auto",width:"100%"}}>
        <h3 className="text-lg font-black text-white mb-3">Settlement Notes</h3>
        <p className="text-gray-300 text-sm">{notes || 'No notes recorded.'}</p>
        <div className="flex justify-end mt-4">
          <button onClick={onClose} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-xl text-sm font-bold">Close</button>
        </div>
      </div>
    </div></ModalPortal>
  )
}

// ── Salary Modal ──────────────────────────────────────────────────────────────
function SalaryModal({ employees, onClose, onSaved }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inputCls = 'input-glass w-full px-3 py-2 text-sm'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const fd = new FormData(e.target)
    const empName = fd.get('employee')
    const emp = employees.find(e => e.name === empName)
    setSaving(true)
    try {
      await fetch('http://localhost:5000/api/salaries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          employee_name: empName,
          amount: parseFloat(fd.get('amount')),
          date: fd.get('date'),
          city: emp?.city || 'all',
          status: 'Unpaid',
        }),
      })
      onSaved()
    } catch (err) {
      setError('Failed to save salary')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-md border border-gray-700 animate-fade-in" style={{margin:'auto'}}>
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <h2 className="text-lg font-black text-white">Add Salary Payment</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && <div className="px-4 py-3 rounded-lg bg-red-900/30 border border-red-700 text-red-400 text-sm">{error}</div>}
          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Employee *</label>
            <select name="employee" required className={inputCls}>
              <option value="">Select Employee</option>
              {employees.map(e => <option key={e.id} value={e.name}>{e.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Amount ($) *</label>
              <input name="amount" type="number" step="0.01" required className={inputCls} placeholder="0.00" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Date *</label>
              <input name="date" type="date" required defaultValue={new Date().toLocaleDateString('en-CA')} className={inputCls} />
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={saving}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
              {saving ? 'Saving...' : 'Add Salary'}
            </button>
          </div>
        </form>
      </div>
    </div></ModalPortal>
  )
}

// ── Withdrawal Modal ──────────────────────────────────────────────────────────
function WithdrawalModal({ admins, cities, onClose, onSaved }) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const inputCls = 'input-glass w-full px-3 py-2 text-sm'

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    const fd = new FormData(e.target)
    setSaving(true)
    try {
      await api.addWithdrawal({
        desc: fd.get('description'),
        amount: parseFloat(fd.get('amount')),
        date: fd.get('date'),
        adminName: fd.get('admin'),
        city: fd.get('city') || 'all',
      })
      onSaved()
    } catch (err) {
      setError('Failed to save withdrawal')
    } finally {
      setSaving(false)
    }
  }

  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-md border border-gray-700 animate-fade-in" style={{margin:'auto'}}>
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <h2 className="text-lg font-black text-white">Add Withdrawal</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && <div className="px-4 py-3 rounded-lg bg-red-900/30 border border-red-700 text-red-400 text-sm">{error}</div>}
          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Description *</label>
            <input name="description" required className={inputCls} placeholder="e.g. Office Supplies" />
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Admin *</label>
            <select name="admin" required className={inputCls}>
              <option value="">Select Admin</option>
              {admins.map(a => <option key={a.id} value={a.name}>{a.name}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Amount ($) *</label>
              <input name="amount" type="number" step="0.01" required className={inputCls} placeholder="0.00" />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Date *</label>
              <input name="date" type="date" required defaultValue={new Date().toLocaleDateString('en-CA')} className={inputCls} />
            </div>
          </div>
          <div>
            <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">City</label>
            <select name="city" className={inputCls}>
              <option value="all">All Cities</option>
              {cities.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="px-4 py-2 text-gray-400 hover:text-white text-sm">Cancel</button>
            <button type="submit" disabled={saving}
              className="px-6 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
              {saving ? 'Saving...' : 'Add Withdrawal'}
            </button>
          </div>
        </form>
      </div>
    </div></ModalPortal>
  )
}

function KpiCard({ label, value, color = 'text-white', sub }) {
  return (
    <div className="glass p-5">
      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">{label}</p>
      <p className={`text-3xl font-black ${color}`}>{value}</p>
      {sub && <p className="text-xs text-gray-500 mt-1">{sub}</p>}
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────

// ── Manage Categories Modal ───────────────────────────────────────────────────
function ManageCategoriesModal({ categories, onClose, onRefresh }) {
  const [newName, setNewName] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const handleAdd = async (e) => {
    e.preventDefault()
    if (!newName.trim()) return
    setSaving(true)
    setError('')
    try {
      await api.createSettlementCategory(newName.trim())
      setNewName('')
      onRefresh()
    } catch (err) {
      setError(err?.response?.data?.error || 'Failed to add category')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id) => {
    try {
      await api.deleteSettlementCategory(id)
      onRefresh()
    } catch (err) {
      console.error(err)
    }
  }

  return (
    <ModalPortal><div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.88)',zIndex:9999,overflowY:'auto',display:'flex',alignItems:'flex-start',justifyContent:'center',padding:'1.5rem 1rem'}}>
      <div className="glass-high w-full max-w-sm border border-gray-700 animate-fade-in" style={{margin:'auto'}}>
        <div className="flex items-center justify-between p-5 border-b border-white/10">
          <h2 className="text-lg font-black text-white">Manage Categories</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">&times;</button>
        </div>
        <div className="p-5 space-y-4">
          {error && <div className="px-3 py-2 bg-red-900/30 border border-red-700 text-red-400 text-sm rounded-lg">{error}</div>}
          <div className="space-y-1 max-h-60 overflow-y-auto">
            {categories.length === 0 && <p className="text-gray-500 text-sm text-center py-4">No categories yet.</p>}
            {categories.map(cat => (
              <div key={cat.id} className="flex items-center justify-between bg-gray-900/50 px-3 py-2 rounded-lg">
                <span className="text-white text-sm">{cat.name}</span>
                <button
                  onClick={() => handleDelete(cat.id)}
                  className="text-red-400 hover:text-red-300 font-black text-lg leading-none px-1"
                >&times;</button>
              </div>
            ))}
          </div>
          <form onSubmit={handleAdd} className="flex gap-2">
            <input
              value={newName}
              onChange={e => setNewName(e.target.value)}
              placeholder="New category name..."
              className="input-glass flex-1 px-3 py-2 text-sm"
            />
            <button type="submit" disabled={saving || !newName.trim()}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-bold rounded-xl text-sm">
              Add
            </button>
          </form>
        </div>
      </div>
    </div></ModalPortal>
  )
}

export default function Accounts() {
  const {
    invoices, appointments, technicians, campaigns,
    employees, admins, salaries,
    cities, filterByCity, isDateInRange, globalCityFilter,
    fetchEmployees, fetchAdmins, fetchSalaries,
  } = useApp()

  const [tab, setTab] = useState('settle')
  const [settlements, setSettlements] = useState([])
  const [categories, setCategories] = useState([])
  const [showManageCategories, setShowManageCategories] = useState(false)
  const [loadingSettlements, setLoadingSettlements] = useState(false)
  const [settleModal, setSettleModal] = useState(null) // { invoice, shopCut }
  const [notesModal, setNotesModal] = useState(null)   // settlement object
  const [showSalaryModal, setShowSalaryModal] = useState(false)
  const [showWithdrawalModal, setShowWithdrawalModal] = useState(false)
  const [overview, setOverview] = useState(null)
  const [search, setSearch] = useState('')

  useEffect(() => { fetchEmployees(); fetchAdmins(); fetchSalaries() }, [])

  const fetchCategories = useCallback(async () => {
    try {
      const data = await api.getSettlementCategories()
      setCategories(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Failed to load categories:', err)
      // Fallback to defaults if endpoint not ready
      setCategories([
        { id:1, name:'PayPal' }, { id:2, name:'Chase' },
        { id:3, name:'Cash' }, { id:4, name:'Stripe' },
        { id:5, name:'Zelle' }, { id:6, name:'Bank Transfer' },
      ])
    }
  }, [])

  const fetchSettlements = useCallback(async () => {
    setLoadingSettlements(true)
    try {
      const data = await api.getSettlements()
      setSettlements(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Failed to load settlements:', err)
      setSettlements([])
    } finally {
      setLoadingSettlements(false)
    }
  }, [])

  const loadOverview = useCallback(async () => {
    try {
      const data = await api.getAccountingOverview()
      setOverview(data)
    } catch (err) { console.error(err) }
  }, [])

  useEffect(() => { fetchSettlements(); fetchCategories() }, [fetchSettlements, fetchCategories])
  useEffect(() => { if (tab === 'expenses') loadOverview() }, [tab, loadOverview])

  // ── Computed ─────────────────────────────────────────────────────────────
  const filteredInvoices = useMemo(() => {
    let list = invoices
    if (globalCityFilter !== 'all') {
      list = list.filter(inv => {
        const tech = technicians.find(t => Number(t.id) === Number(inv.techId))
        return tech?.city === globalCityFilter
      })
    }
    return list.filter(inv => isDateInRange(inv.date))
  }, [invoices, technicians, globalCityFilter, isDateInRange])

  const settledInvoiceIds = useMemo(() =>
    new Set(settlements.map(s => Number(s.invoice_id))),
    [settlements])

  // Paid invoices not yet settled = pending settle list
  const pendingSettleInvoices = useMemo(() => {
    let list = filteredInvoices.filter(inv =>
      inv.status === 'Paid' && !settledInvoiceIds.has(Number(inv.id))
    )
    if (search) {
      const q = search.toLowerCase()
      list = list.filter(inv => {
        const tech = technicians.find(t => Number(t.id) === Number(inv.techId)) || { name: '' }
        return String(inv.id).includes(q) || tech.name.toLowerCase().includes(q)
      })
    }
    return list
  }, [filteredInvoices, settledInvoiceIds, search, technicians])

  const filteredSettlements = useMemo(() =>
    settlements.filter(s => {
      const d = normalizeDate(s.date)
      if (!d) return true
      return isDateInRange(d)
    }),
    [settlements, isDateInRange])

  const totalPaidCuts = useMemo(() =>
    filteredInvoices.filter(inv => inv.status === 'Paid').reduce((sum, inv) => {
      const apps = appointments.filter(a => (inv.appointmentIds || []).map(Number).includes(Number(a.id)))
      return sum + apps.reduce((s, a) => s + (Number(a.price || 0) * (Number(a.cutPercent || a.cut_percent || 0) / 100)), 0)
    }, 0), [filteredInvoices, appointments])

  const filteredSalaries = useMemo(() =>
    salaries.filter(s => isDateInRange(s.date) && (globalCityFilter === 'all' || s.city === globalCityFilter || s.city === 'all')),
    [salaries, isDateInRange, globalCityFilter])

  const totalSalariesPaid = useMemo(() =>
    filteredSalaries.filter(s => s.status === 'Paid').reduce((s, r) => s + Number(r.amount || 0), 0),
    [filteredSalaries])

  const totalAdSpent = useMemo(() =>
    filterByCity(campaigns).filter(c => isDateInRange(c.startDate))
      .reduce((s, c) => s + Number(c.spent || 0), 0),
    [campaigns, filterByCity, isDateInRange])

  const totalSettled = useMemo(() =>
    filteredSettlements.reduce((s, r) => s + Number(r.amount || 0), 0),
    [filteredSettlements])

  const netRevenue = totalPaidCuts - totalAdSpent - totalSalariesPaid

  // ── Helpers ───────────────────────────────────────────────────────────────
  const getShopCut = (inv) => {
    const apps = appointments.filter(a => (inv.appointmentIds || []).map(Number).includes(Number(a.id)))
    return apps.reduce((s, a) => s + (Number(a.price || 0) * (Number(a.cutPercent || a.cut_percent || 0) / 100)), 0)
  }

  const handleSettleSaved = async () => {
    setSettleModal(null)
    await fetchSettlements()
  }

  const handleUndoSettlement = async (s) => {
    if (!window.confirm(`Undo settlement of $${Number(s.amount).toFixed(2)}?`)) return
    try {
      await api.deleteSettlement(s.id)
      await fetchSettlements()
    } catch (err) { console.error(err) }
  }

  const handleToggleSalary = async (salary) => {
    const nextStatus = salary.status === 'Paid' ? 'Unpaid' : 'Paid'
    try {
      await fetch(`http://localhost:5000/api/salaries/${salary.id}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      })
      await fetchSalaries()
    } catch (err) { console.error(err) }
  }

  const handleDeleteSalary = async (id) => {
    if (!window.confirm('Delete this salary record?')) return
    try {
      await fetch(`http://localhost:5000/api/salaries/${id}`, { method: 'DELETE' })
      await fetchSalaries()
    } catch (err) { console.error(err) }
  }

  const TABS = [
    { id: 'settle', label: 'Settle Payment' },
    { id: 'overview', label: 'Overview' },
    { id: 'invoices', label: 'Invoices' },
    { id: 'salaries', label: 'Salaries' },
    { id: 'expenses', label: 'Expenses' },
  ]

  return (
    <div className="space-y-6 animate-fade-in">

      {/* Header */}
      <div>
        <h1 className="text-2xl font-black text-white">Accounts</h1>
        <p className="text-gray-400 text-sm">Financial overview & settlements</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Cuts Received" value={`$${totalPaidCuts.toFixed(2)}`} color="text-emerald-400" />
        <KpiCard label="Ad Spend" value={`$${totalAdSpent.toFixed(2)}`} color="text-red-400" />
        <KpiCard label="Salaries Paid" value={`$${totalSalariesPaid.toFixed(2)}`} color="text-yellow-400" />
        <KpiCard label="Net Revenue" value={`$${netRevenue.toFixed(2)}`} color={netRevenue >= 0 ? 'text-blue-400' : 'text-red-400'} />
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-white/10 overflow-x-auto no-scrollbar">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-sm font-medium whitespace-nowrap transition-colors border-b-2 ${
              tab === t.id ? 'text-white border-blue-500' : 'text-gray-400 hover:text-white border-transparent'
            }`}>
            {t.label}
            {t.id === 'settle' && pendingSettleInvoices.length > 0 && (
              <span className="ml-2 text-[10px] bg-emerald-600 text-white px-1.5 py-0.5 rounded-full font-black">
                {pendingSettleInvoices.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* ── Settle Payment Tab ─────────────────────────────────────────────── */}
      {tab === 'settle' && (
        <div className="space-y-6">
          {/* Pending — Paid invoices not yet settled */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-black text-gray-400 uppercase tracking-widest">
                Pending Settlement ({pendingSettleInvoices.length})
              </h2>
              <div className="flex items-center gap-2">
              <button
                onClick={() => setShowManageCategories(true)}
                className="text-xs bg-gray-700 hover:bg-gray-600 text-gray-300 hover:text-white px-3 py-1.5 rounded-lg font-bold transition-colors flex items-center gap-1.5">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                Categories
              </button>
              <input value={search} onChange={e => setSearch(e.target.value)}
                placeholder="Search tech, invoice #..."
                className="input-glass px-3 py-1.5 text-xs w-48" />
              </div>
            </div>
            {loadingSettlements ? (
              <p className="text-gray-500 text-sm py-4">Loading...</p>
            ) : pendingSettleInvoices.length === 0 ? (
              <div className="glass p-8 text-center text-gray-500">
                {search ? 'No invoices match your search.' : 'All paid invoices have been settled. ✓'}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {pendingSettleInvoices.map(inv => {
                  const tech = technicians.find(t => Number(t.id) === Number(inv.techId)) || { name: 'Unknown' }
                  const shopCut = getShopCut(inv)
                  return (
                    <div key={inv.id} className="glass p-4 border border-white/5 hover:border-emerald-500/30 transition-all">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <p className="font-bold text-white">#{inv.id} — {tech.name}</p>
                          <p className="text-xs text-gray-500">{formatDate(inv.date)}</p>
                        </div>
                        <span className="text-[10px] bg-yellow-900/40 text-yellow-400 border border-yellow-500/20 px-2 py-0.5 rounded font-black uppercase">Unsettled</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <p className="text-xl font-black text-emerald-400">${shopCut.toFixed(2)}</p>
                        <button
                          onClick={() => setSettleModal({ invoice: inv, shopCut })}
                          className="bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white px-3 py-1.5 rounded-lg text-xs font-black transition-all border border-emerald-500/30">
                          SETTLE
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Settled History */}
          <div>
            <h2 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-3">
              Settled Transactions ({filteredSettlements.length})
            </h2>
            {filteredSettlements.length === 0 ? (
              <div className="glass p-8 text-center text-gray-500">No settlements recorded yet.</div>
            ) : (
              <div className="glass overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-xs text-gray-400 uppercase border-b border-white/10">
                        <th className="px-4 py-3 text-left">Date</th>
                        <th className="px-4 py-3 text-left">Invoice</th>
                        <th className="px-4 py-3 text-left hidden sm:table-cell">Method</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                        <th className="px-4 py-3 text-center">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSettlements.map(s => (
                        <tr key={s.id} className="border-b border-white/5 hover:bg-white/5">
                          <td className="px-4 py-3 text-gray-400">{formatDate(s.date)}</td>
                          <td className="px-4 py-3">
                            <span className="font-mono text-xs text-gray-400">From Inv #{s.invoice_id}</span>
                          </td>
                          <td className="px-4 py-3 hidden sm:table-cell">
                            <span className="text-xs bg-gray-700 text-gray-300 px-2 py-0.5 rounded font-bold">{s.category || 'Cash'}</span>
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-black text-emerald-400">${Number(s.amount).toFixed(2)}</td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-2">
                              {s.notes && (
                                <button onClick={() => setNotesModal(s)}
                                  className="text-xs text-blue-400 hover:text-blue-300 font-bold">NOTES</button>
                              )}
                              <button onClick={() => handleUndoSettlement(s)}
                                className="text-xs text-red-400 hover:text-red-300 font-bold">UNDO</button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t border-white/10 bg-white/5">
                        <td colSpan={3} className="px-4 py-3 text-xs font-black text-gray-400 uppercase">Total Settled</td>
                        <td className="px-4 py-3 text-right font-mono font-black text-emerald-400">${totalSettled.toFixed(2)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Overview Tab ───────────────────────────────────────────────────── */}
      {tab === 'overview' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[
            { label: 'Paid Invoice Cuts', value: `$${totalPaidCuts.toFixed(2)}`, color: 'text-emerald-400' },
            { label: 'Total Ad Spend', value: `$${totalAdSpent.toFixed(2)}`, color: 'text-red-400' },
            { label: 'Salaries Paid', value: `$${totalSalariesPaid.toFixed(2)}`, color: 'text-yellow-400' },
            { label: 'Total Settled', value: `$${totalSettled.toFixed(2)}`, color: 'text-blue-400' },
          ].map(k => (
            <div key={k.label} className="glass p-5">
              <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">{k.label}</p>
              <p className={`text-3xl font-black ${k.color}`}>{k.value}</p>
            </div>
          ))}
        </div>
      )}

      {/* ── Invoices Tab ───────────────────────────────────────────────────── */}
      {tab === 'invoices' && (
        <div className="glass overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-xs text-gray-400 uppercase border-b border-white/10">
                  <th className="px-4 py-3 text-left">Invoice</th>
                  <th className="px-4 py-3 text-left">Technician</th>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-4 py-3 text-right">Agency Cut</th>
                  <th className="px-4 py-3 text-center">Status</th>
                  <th className="px-4 py-3 text-center">Settled</th>
                </tr>
              </thead>
              <tbody>
                {filteredInvoices.length === 0 ? (
                  <tr><td colSpan={6} className="text-center text-gray-500 py-10">No invoices found.</td></tr>
                ) : filteredInvoices.map(inv => {
                  const tech = technicians.find(t => Number(t.id) === Number(inv.techId)) || { name: 'Unknown' }
                  const cut = getShopCut(inv)
                  const isSettled = settledInvoiceIds.has(Number(inv.id))
                  return (
                    <tr key={inv.id} className="border-b border-white/5 hover:bg-white/5">
                      <td className="px-4 py-3 font-mono text-gray-400 text-xs">#{inv.id}</td>
                      <td className="px-4 py-3 font-medium text-white">{tech.name}</td>
                      <td className="px-4 py-3 text-gray-400">{formatDate(inv.date)}</td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-400 font-bold">${cut.toFixed(2)}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`text-xs font-black uppercase ${inv.status === 'Paid' ? 'text-emerald-400' : 'text-yellow-400'}`}>
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        {inv.status === 'Paid' ? (
                          isSettled
                            ? <span className="text-xs font-black text-blue-400 uppercase">✓ Settled</span>
                            : <button onClick={() => setSettleModal({ invoice: inv, shopCut: cut })}
                                className="text-xs bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white px-2 py-1 rounded font-bold transition-all border border-emerald-500/30">
                                SETTLE
                              </button>
                        ) : <span className="text-gray-600 text-xs">—</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── Salaries Tab ───────────────────────────────────────────────────── */}
      {tab === 'salaries' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-gray-400 text-sm">{filteredSalaries.length} records</p>
            <button onClick={() => setShowSalaryModal(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-sm">
              + Add Salary
            </button>
          </div>
          <div className="glass overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-gray-400 uppercase border-b border-white/10">
                    <th className="px-4 py-3 text-left">Employee</th>
                    <th className="px-4 py-3 text-left">Date</th>
                    <th className="px-4 py-3 text-left hidden sm:table-cell">City</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-center">Status</th>
                    <th className="px-4 py-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSalaries.length === 0 ? (
                    <tr><td colSpan={6} className="text-center text-gray-500 py-10">No salary records found.</td></tr>
                  ) : filteredSalaries.map(s => (
                    <tr key={s.id} className="border-b border-white/5 hover:bg-white/5">
                      <td className="px-4 py-3 font-medium text-white">{s.employee_name || s.name}</td>
                      <td className="px-4 py-3 text-gray-400">{formatDate(s.date)}</td>
                      <td className="px-4 py-3 text-gray-400 hidden sm:table-cell">{s.city || 'All'}</td>
                      <td className="px-4 py-3 text-right font-mono text-white">${Number(s.amount || 0).toFixed(2)}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`text-xs font-black uppercase ${s.status === 'Paid' ? 'text-emerald-400' : 'text-yellow-400'}`}>{s.status}</span>
                      </td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button onClick={() => handleToggleSalary(s)}
                            className={`text-xs font-bold px-2 py-1 rounded transition-colors ${s.status === 'Paid' ? 'text-yellow-400 hover:text-yellow-300' : 'text-emerald-400 hover:text-emerald-300'}`}>
                            {s.status === 'Paid' ? 'Mark Unpaid' : 'Mark Paid'}
                          </button>
                          <button onClick={() => handleDeleteSalary(s.id)} className="text-xs text-red-400 hover:text-red-300 font-bold">Del</button>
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

      {/* ── Expenses Tab ───────────────────────────────────────────────────── */}
      {tab === 'expenses' && (
        <div className="space-y-4">
          <div className="glass p-5">
            <h3 className="text-sm font-black text-white uppercase tracking-widest mb-4">Ad Spend Summary</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {filterByCity(campaigns).map(c => (
                <div key={c.id} className="bg-white/5 rounded-xl p-3 border border-white/5">
                  <p className="text-xs text-gray-400 truncate">{c.name}</p>
                  <p className="text-lg font-bold text-red-400">${Number(c.spent || 0).toFixed(2)}</p>
                  <p className="text-[10px] text-gray-500">{c.city}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-white/10 flex justify-between">
              <span className="text-sm font-bold text-gray-400">Total Ad Spend</span>
              <span className="text-sm font-black text-red-400">${totalAdSpent.toFixed(2)}</span>
            </div>
          </div>

          <div className="glass p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-black text-white uppercase tracking-widest">Withdrawals</h3>
              <button onClick={() => setShowWithdrawalModal(true)} className="text-xs text-blue-400 hover:text-blue-300 font-bold">+ Add</button>
            </div>
            {overview?.withdrawals?.length > 0 ? (
              <div className="space-y-2">
                {overview.withdrawals.map((w, i) => (
                  <div key={i} className="flex justify-between items-center bg-white/5 p-3 rounded-xl border border-white/5">
                    <div>
                      <p className="text-sm font-medium text-white">{w.description || w.admin_name}</p>
                      <p className="text-xs text-gray-500">{formatDate(w.date)} · {w.city || 'All'}</p>
                    </div>
                    <span className="font-mono font-bold text-yellow-400">${Number(w.amount || 0).toFixed(2)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-sm">No withdrawals found.</p>
            )}
          </div>
        </div>
      )}

      {/* ── Modals ─────────────────────────────────────────────────────────── */}
      {showManageCategories && (
        <ManageCategoriesModal
          categories={categories}
          onClose={() => setShowManageCategories(false)}
          onRefresh={() => fetchCategories()}
        />
      )}

      {settleModal && (
        <SettleModal
          invoice={settleModal.invoice}
          shopCut={settleModal.shopCut}
          technicians={technicians}
          categories={categories}
          onClose={() => setSettleModal(null)}
          onSaved={handleSettleSaved}
        />
      )}

      {notesModal && (
        <NotesModal notes={notesModal.notes} onClose={() => setNotesModal(null)} />
      )}

      {showSalaryModal && (
        <SalaryModal
          employees={employees}
          onClose={() => setShowSalaryModal(false)}
          onSaved={async () => { setShowSalaryModal(false); await fetchSalaries() }}
        />
      )}

      {showWithdrawalModal && (
        <WithdrawalModal
          admins={admins}
          cities={cities}
          onClose={() => setShowWithdrawalModal(false)}
          onSaved={async () => { setShowWithdrawalModal(false); await loadOverview() }}
        />
      )}
    </div>
  )
}