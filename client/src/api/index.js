import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000',
  headers: { 'Content-Type': 'application/json' },
})

// AUTH
export const login = (email, password) =>
  api.post('/api/auth/login', { email, password }).then(r => r.data)

// APPOINTMENTS
export const getAppointments = () =>
  api.get('/api/appointments').then(r => r.data)
export const createAppointment = (data) =>
  api.post('/api/appointments', data).then(r => r.data)
export const updateAppointment = (id, data) =>
  api.put(`/api/appointments/${id}`, data).then(r => r.data)
export const deleteAppointment = (id) =>
  api.delete(`/api/appointments/${id}`).then(r => r.data)

// TECHNICIANS
export const getTechnicians = () =>
  api.get('/api/technicians').then(r => r.data)
export const createTechnician = (data) =>
  api.post('/api/technicians', data).then(r => r.data)
export const updateTechnician = (id, data) =>
  api.put(`/api/technicians/${id}`, data).then(r => r.data)
export const deleteTechnician = (id) =>
  api.delete(`/api/technicians/${id}`).then(r => r.data)

// SERVICES
export const getServices = () =>
  api.get('/api/services').then(r => r.data)
export const createService = (data) =>
  api.post('/api/services', data).then(r => r.data)
export const updateService = (id, data) =>
  api.put(`/api/services/${id}`, data).then(r => r.data)
export const deleteService = (id) =>
  api.delete(`/api/services/${id}`).then(r => r.data)

// CAMPAIGNS
export const getCampaigns = () =>
  api.get('/api/campaigns').then(r => r.data)
export const createCampaign = (data) =>
  api.post('/api/campaigns', data).then(r => r.data)
export const updateCampaign = (id, data) =>
  api.put(`/api/campaigns/${id}`, data).then(r => r.data)
export const deleteCampaign = (id) =>
  api.delete(`/api/campaigns/${id}`).then(r => r.data)

// INVOICES
export const getInvoices = () =>
  api.get('/api/invoices').then(r => r.data)
export const createInvoice = (data) =>
  api.post('/api/invoices', data).then(r => r.data)
export const updateInvoice = (id, data) =>
  api.put(`/api/invoices/${id}`, data).then(r => r.data)
export const toggleInvoiceStatus = (id, status) =>
  api.patch(`/api/invoices/${id}/status`, { status }).then(r => r.data)
export const deleteInvoice = (id) =>
  api.delete(`/api/invoices/${id}`).then(r => r.data)
export const deleteInvoiceCascade = (id) =>
  api.delete(`/api/invoices/${id}/cascade`).then(r => r.data)

// EMPLOYEES
export const getEmployees = () =>
  api.get('/api/employees').then(r => r.data)
export const createEmployee = (data) =>
  api.post('/api/employees', data).then(r => r.data)
export const updateEmployee = (id, data) =>
  api.put(`/api/employees/${id}`, data).then(r => r.data)
export const deleteEmployee = (id) =>
  api.delete(`/api/employees/${id}`).then(r => r.data)

// USERS / ADMINS
export const getUsers = () =>
  api.get('/api/users').then(r => r.data)
export const createAdmin = (data) =>
  api.post('/api/users', data).then(r => r.data)
export const updateAdmin = (id, data) =>
  api.put(`/api/users/${id}`, data).then(r => r.data)
export const deleteAdmin = (id) =>
  api.delete(`/api/users/${id}`).then(r => r.data)

// CITIES
export const getCities = () =>
  api.get('/api/cities').then(r => r.data)
export const createCity = (data) =>
  api.post('/api/cities', data).then(r => r.data)
export const updateCity = (id, data) =>
  api.put(`/api/cities/${id}`, data).then(r => r.data)
export const deleteCity = (id) =>
  api.delete(`/api/cities/${id}`).then(r => r.data)

// ACCOUNTING
export const getAccounts = () =>
  api.get('/api/accounting/accounts').then(r => r.data)
export const createAccount = (data) =>
  api.post('/api/accounting/accounts', data).then(r => r.data)
export const getTransactions = () =>
  api.get('/api/accounting/transactions').then(r => r.data)
export const addTransaction = (data) =>
  api.post('/api/accounting/transactions', data).then(r => r.data)
export const getAccountingOverview = (month, city) =>
  api.get('/api/accounting/overview', { params: { month, city } }).then(r => r.data)
export const addWithdrawal = (data) =>
  api.post('/api/accounting/withdrawals', data).then(r => r.data)

// SALARIES
export const getSalaries = () =>
  api.get('/api/salaries').then(r => r.data)

// NOTIFICATIONS
export const getUnreadCount = () =>
  api.get('/api/notifications/unread-count').then(r => r.data)
// SETTLEMENTS
export const getSettlements = () =>
  api.get('/api/settlements').then(r => r.data)
export const createSettlement = (data) =>
  api.post('/api/settlements', data).then(r => r.data)
export const deleteSettlement = (id) =>
  api.delete(`/api/settlements/${id}`).then(r => r.data)

// SETTLEMENT CATEGORIES
export const getSettlementCategories = () =>
  api.get('/api/settlement-categories').then(r => r.data)
export const createSettlementCategory = (name) =>
  api.post('/api/settlement-categories', { name }).then(r => r.data)
export const deleteSettlementCategory = (id) =>
  api.delete(`/api/settlement-categories/${id}`).then(r => r.data)