import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import * as api from '../api'

const AppContext = createContext(null)

export function AppProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem('linkup_user')
    return saved ? JSON.parse(saved) : null
  })

  const [cities, setCities] = useState([])
  const [appointments, setAppointments] = useState([])
  const [technicians, setTechnicians] = useState([])
  const [services, setServices] = useState([])
  const [campaigns, setCampaigns] = useState([])
  const [invoices, setInvoices] = useState([])
  const [employees, setEmployees] = useState([])
  const [admins, setAdmins] = useState([])
  const [salaries, setSalaries] = useState([])
  const [globalCityFilter, setGlobalCityFilter] = useState('all')
  const [globalDateStart, setGlobalDateStart] = useState(null)
  const [globalDateEnd, setGlobalDateEnd] = useState(null)
  const [globalMonthFilter, setGlobalMonthFilter] = useState('all')
  const [loading, setLoading] = useState(false)

  // Normalize appointment from API shape to app shape
  const normalizeAppointment = (a) => ({
    ...a,
    id: Number(a.id),
    price: Number(a.price || 0),
    serviceId: a.service_id,
    serviceIds: a.service_ids || (a.service_id ? [a.service_id] : []),
    cutPercent: Number(a.cut_percent || 0),
    campaignId: a.campaign_id,
    tech_id: a.tech_id ? Number(a.tech_id) : null,
    cutStatus: a.cut_status,
    notes: a.notes || '',
    date: a.date || '',
    time: a.time || '',
  })

  // Normalize invoice from API shape
  const normalizeInvoice = (inv) => ({
    ...inv,
    id: Number(inv.id),
    techId: inv.tech_id ? Number(inv.tech_id) : null,
    type: inv.type || 'tech_payout',
    date: inv.date || '',
    status: inv.status || 'Unpaid',
    totalAmount: Number(inv.total_amount || 0),
    appointmentIds: inv.appointment_ids || [],
  })

  const normalizeCampaign = (c) => ({
    ...c,
    spent: Number(c.spent || 0),
    daily: Number(c.daily || 0),
    startDate: c.start_date || '',
    endDate: c.end_date || '',
  })

  const normalizeTechnician = (t) => ({
    ...t,
    id: t.id ? Number(t.id) : null,
    serviceAreas: t.service_areas || t.serviceAreas || '',
  })

  // Fetch all core data
  const fetchAll = useCallback(async () => {
    if (!currentUser) return
    setLoading(true)
    try {
      const [
        citiesData,
        appsData,
        techsData,
        svcsData,
        campsData,
        invsData,
      ] = await Promise.all([
        api.getCities(),
        api.getAppointments(),
        api.getTechnicians(),
        api.getServices(),
        api.getCampaigns(),
        api.getInvoices(),
      ])
      setCities(citiesData)
      setAppointments(appsData.map(normalizeAppointment))
      setTechnicians(techsData.map(normalizeTechnician))
      setServices(svcsData)
      setCampaigns(campsData.map(normalizeCampaign))
      setInvoices(invsData.map(normalizeInvoice))
    } catch (err) {
      console.error('fetchAll error:', err)
    } finally {
      setLoading(false)
    }
  }, [currentUser])

  const fetchEmployees = useCallback(async () => {
    try {
      const data = await api.getEmployees()
      setEmployees(data)
    } catch (err) {
      console.error('fetchEmployees error:', err)
    }
  }, [])

  const fetchAdmins = useCallback(async () => {
    try {
      const data = await api.getUsers()
      setAdmins(data.filter(u => u.role === 'admin'))
    } catch (err) {
      console.error('fetchAdmins error:', err)
    }
  }, [])

  const fetchSalaries = useCallback(async () => {
    try {
      const data = await api.getSalaries()
      setSalaries(data)
    } catch (err) {
      console.error('fetchSalaries error:', err)
    }
  }, [])

  // Login / logout
  const loginUser = useCallback(async (email, password) => {
    const user = await api.login(email, password)
    setCurrentUser(user)
    localStorage.setItem('linkup_user', JSON.stringify(user))
    return user
  }, [])

  const logoutUser = useCallback(() => {
    setCurrentUser(null)
    localStorage.removeItem('linkup_user')
  }, [])

  // Load data once user is set
  useEffect(() => {
    if (currentUser) fetchAll()
  }, [currentUser, fetchAll])

  // Role helpers
  const isAdmin = currentUser?.role === 'admin'
  const isEmployee = currentUser?.role === 'employee'
  const isTechnician = currentUser?.role === 'technician'

  // City filter helper
  const filterByCity = useCallback((items) => {
    if (globalCityFilter === 'all') return items
    return items.filter(item => item.city === globalCityFilter)
  }, [globalCityFilter])

  // Date range helper
  const isDateInRange = useCallback((date) => {
    if (!date) return true
    const d = String(date).split(/[T ]/)[0]
    if (globalDateStart && d < globalDateStart) return false
    if (globalDateEnd && d > globalDateEnd) return false
    return true
  }, [globalDateStart, globalDateEnd])

  return (
    <AppContext.Provider value={{
      currentUser, loginUser, logoutUser,
      isAdmin, isEmployee, isTechnician,
      cities, setCities,
      appointments, setAppointments, normalizeAppointment,
      technicians, setTechnicians,
      services, setServices,
      campaigns, setCampaigns,
      invoices, setInvoices, normalizeInvoice,
      employees, setEmployees,
      admins, setAdmins,
      salaries, setSalaries,
      globalCityFilter, setGlobalCityFilter,
      globalDateStart, setGlobalDateStart,
      globalDateEnd, setGlobalDateEnd,
      globalMonthFilter, setGlobalMonthFilter,
      loading,
      fetchAll, fetchEmployees, fetchAdmins, fetchSalaries,
      filterByCity, isDateInRange,
    }}>
      {children}
    </AppContext.Provider>
  )
}

export const useApp = () => useContext(AppContext)