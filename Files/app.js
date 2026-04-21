let services = [];
let editingAppointmentId = null;
let salaries = []; // Global state for database salaries


async function fetchCities() {
  try {
    const response = await fetch("http://localhost:5000/api/cities");
    if (!response.ok) throw new Error("Failed to fetch cities");

    cities = await response.json();

    if (currentUser) {
      populateCityDropdowns();
      rerenderCurrentView();
    }
  } catch (error) {
    console.error("fetchCities error:", error);
  }
}
async function fetchInvoices() {
  const response = await fetch("http://localhost:5000/api/invoices");
  const contentType = response.headers.get("content-type");

  if (!response.ok || !contentType || !contentType.includes("application/json")) {
    console.error("fetchInvoices failed: Server returned non-JSON response or error status", response.status);
    return;
  }

  const data = await response.json();

  console.log("Invoices from API:", data);

  invoices = data.map(inv => ({
    id: Number(inv.id),
    techId: inv.tech_id ? Number(inv.tech_id) : null,
    type: inv.type || 'tech_payout',
    date: inv.date || "",
    status: inv.status || "Unpaid",
    totalAmount: Number(inv.total_amount || 0),
    appointmentIds: inv.appointment_ids || []
  }));

  if (currentUser) {
    // Ensure technicians are loaded or at least try to render
    renderInvoices();
    updateNotificationBadge();
  }
}

async function fetchTechnicians() {
  const response = await fetch("http://localhost:5000/api/technicians");
  const data = await response.json();

  technicians = data.map(t => ({
    ...t,
    id: t.id ? Number(t.id) : (t.tech_id ? Number(t.tech_id) : null),
    serviceAreas: t.service_areas || t.serviceAreas || ""
  }));

  if (currentUser) {
    renderTechnicians();
    renderAppointments();
    renderInvoices(); // Render invoices after techs are loaded to resolve names
  }
}
async function fetchCampaigns() {
  const response = await fetch("http://localhost:5000/api/campaigns");
  const data = await response.json();

  campaigns = data.map(c => ({
    ...c,
    spent: Number(c.spent || 0),
    daily: Number(c.daily || 0),
    startDate: c.start_date || "",
    endDate: c.end_date || ""
  }));

  if (currentUser) {
    renderAdSpent();
    renderDashboard();
  }
}

async function fetchAppointments() {
  const response = await fetch("http://localhost:5000/api/appointments");
  const data = await response.json();

  appointments = data.map(a => ({
    ...a,
    id: Number(a.id),
    price: Number(a.price || 0),
    serviceId: a.service_id, 
    serviceIds: a.service_ids || (a.service_id ? [a.service_id] : []),
    cutPercent: Number(a.cut_percent || 0),
    campaignId: a.campaign_id,
    tech_id: a.tech_id ? Number(a.tech_id) : null,
    cutStatus: a.cut_status,
    notes: a.notes || "",
    date: a.date || "",
    time: a.time || ""
  }));

  if (currentUser) {
    renderAppointments();
    renderDashboard();
    updateNotificationBadge();
  }
}

async function fetchSalaries() {
    try {
        const response = await fetch("http://localhost:5000/api/salaries");
        const contentType = response.headers.get("content-type");
        
        if (response.ok && contentType && contentType.includes("application/json")) {
            salaries = await response.json();
        }
    } catch (e) {
        console.error("fetchSalaries error:", e);
    }
}

// --- UTILITIES ---
function normalizeDate(val) {
    if (!val) return null;
    if (val instanceof Date) {
        return val.getFullYear() + '-' + String(val.getMonth() + 1).padStart(2, '0') + '-' + String(val.getDate()).padStart(2, '0');
    }
    const str = String(val).split(/[T ]/)[0];
    const parts = str.split('-');
    if (parts.length === 3) {
        return `${parts[0]}-${parts[1].padStart(2, '0')}-${parts[2].padStart(2, '0')}`;
    }
    return str;
}

async function deleteService(id) {
    openConfirmationModal('Delete Service', 'Are you sure you want to delete this service?', async () => {
        const response = await fetch(`http://localhost:5000/api/services/${id}`, {
            method: "DELETE",
        });

        if (response.ok) {
            await fetchServices();
        } else {
            const errText = await response.text();
            console.error("Delete failed:", errText);
            openAlertModal('Error', "Failed to delete service.");
        }
    });
}

// --- STATE MANAGEMENT ---
let companyDetails = {
    name: 'LinkUp Detailers',
    logo: './logo.jpeg',
    address: 'Auto Mobile Detailers'
};
let cities = [];


let currentUser = null;

async function fetchServices() {
  const response = await fetch("http://localhost:5000/api/services");
  const data = await response.json();

  services = data;

  if (currentUser) {
    renderServices();
  }
}

let technicians = [];

let campaigns = [];

let appointments = [];

let invoices = [];
let employees = [];
let admins = [];

let globalCityFilter = 'all';
let citySearchTargetInput = null;
let globalDateStart = null;
let globalDateEnd = null;
let reportDateStart = null;
let reportDateEnd = null;
let notificationSearchTerm = '';
let notificationTypeFilter = 'all';
let accountsUnsettledSearchTerm = '';
let currentAccountsTab = 'dashboard';
let currentView = 'dashboard';

// --- NAVIGATION ---
async function switchView(viewName) {
    currentView = viewName;
    if (!currentUser) return;

    const isAdmin = currentUser.role === 'admin';
    const isEmployee = currentUser.role === 'employee';

    // Permission Check
    if (!isAdmin) {
        if (isEmployee) {
            // Employees cannot access these specific views
            const restricted = ['dashboard', 'adspent', 'reports', 'accounts'];
            if (restricted.includes(viewName)) return;
        } else {
            // Technicians access appointments and invoices
            const allowed = ['appointments', 'invoices'];
            if (!allowed.includes(viewName)) return;
        }
    }

    // 1. Hide all views
    document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));
    
    // 2. Show target view
    const target = document.getElementById(`view-${viewName}`);
    if (target) {
        target.classList.remove('hidden');
        // Reset animation
        target.classList.remove('animate-fade-in');
        void target.offsetWidth; // trigger reflow
        target.classList.add('animate-fade-in');
    }

    // 3. Update Nav Buttons
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.classList.remove('bg-white/10', 'text-blue-400');
        btn.classList.add('text-gray-400');
    });
    
    const activeBtn = document.getElementById(`nav-${viewName}`);
    if (activeBtn) {
        activeBtn.classList.add('bg-white/10', 'text-blue-400');
        activeBtn.classList.remove('text-gray-400');
    }

    applyRolePermissions(); 
    
    // If switching to accounts, fetch employees to populate dropdowns
    if (viewName === 'accounts') {
        await Promise.all([fetchEmployees(), fetchAdmins(), fetchSalaries()]);
    }
    
    rerenderCurrentView();
}

function rerenderCurrentView() {
    if (!currentUser) return;
    if(currentView === 'dashboard') renderDashboard();
    if(currentView === 'appointments') renderAppointments();
    if(currentView === 'adspent') renderAdSpent();
    if(currentView === 'technicians') renderTechnicians();
    if(currentView === 'services') renderServices();
    if(currentView === 'invoices') renderInvoices();
    if(currentView === 'reports') renderReports();
    if(currentView === 'accounts') renderAccounts();
    // if(currentView === 'notifications') renderNotificationsPage(); // Now handled by toggleNotificationsWindow
    updateNotificationBadge();
}

// --- 1. SERVICES LOGIC ---
function renderServices() {
    const list = document.getElementById('service-list');
    const searchTerm = document.getElementById('service-search') ? document.getElementById('service-search').value.toLowerCase() : '';
    let filteredServices = globalCityFilter === 'all' ? services : services.filter(s => s.city === globalCityFilter);

    if (searchTerm) {
        filteredServices = filteredServices.filter(s => s.name.toLowerCase().includes(searchTerm) || s.description.toLowerCase().includes(searchTerm));
    }

    if (filteredServices.length === 0) list.innerHTML = '<p class="text-gray-500">No services found for this city.</p>';
  else list.innerHTML = filteredServices.map(s => `
<div class="glass p-5 rounded-xl border border-white/5 hover:border-primary/50 transition-all shadow-xl group">
    
    <div class="flex justify-between items-start mb-2">
        <h4 class="font-black text-lg tracking-tight group-hover:text-primary transition-colors">
            ${s.name}
            <span class="text-[10px] text-muted-foreground bg-white/5 px-2 py-0.5 rounded ml-2 uppercase font-black tracking-widest">
                ${s.city}
            </span>
        </h4>

        <p class="text-lg font-bold text-blue-400">
            $${Number(s.price).toFixed(2)}
        </p>
    </div>

    <p class="text-gray-400 text-sm mb-3">
        ${s.description || ""}
    </p>
<div class="flex justify-end gap-4 text-xs">

${currentUser.role === 'admin' ? `<button onclick="editService(${services.indexOf(s)})"
class="text-blue-400 hover:text-blue-300">
Edit
</button>

<button onclick="deleteService(${s.id})"
class="text-red-400 hover:text-red-300">
Remove
</button>` : ''}

</div>

</div>
`).join('');
}

function handleServiceModalSubmit(e) {
    e.preventDefault();

    const fd = new FormData(e.target);
    const index = parseInt(document.getElementById('service-edit-index').value);

    const serviceData = {
        name: fd.get('name'),
        description: fd.get('desc'),
        price: parseFloat(fd.get('price')),
        city: fd.get('city')
    };

    if (index === -1) {

        fetch("http://localhost:5000/api/services", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(serviceData)
        })
        .then(res => res.json())
        .then(() => fetchServices());

    } else {

        const id = services[index].id;

        fetch(`http://localhost:5000/api/services/${id}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(serviceData)
        })
        .then(res => res.json())
        .then(() => fetchServices());

    }

    closeServiceModal();
}



function openServiceModal(isEdit = false) {
    document.getElementById('service-modal').classList.remove('hidden');
    document.getElementById('service-modal').classList.add('flex');
    
    if(!isEdit) {
        document.getElementById('service-form').reset();
        document.getElementById('service-edit-index').value = "-1";
        document.getElementById('service-modal-title').innerText = "New Service";
    }
}

function closeServiceModal() {
    document.getElementById('service-modal').classList.add('hidden');
    document.getElementById('service-modal').classList.remove('flex');
}

function editService(index) {
    openServiceModal(true);
    const service = services[index];
    const f = document.getElementById('service-form');
    
    document.getElementById('service-edit-index').value = index;
    document.getElementById('service-modal-title').innerText = "Edit Service";

    f.name.value = service.name;
    f.desc.value = service.description;
    f.price.value = service.price;
    f.city.value = service.city;
}

// --- 2. TECHNICIANS LOGIC ---
function renderTechnicians() {
    const grid = document.getElementById('tech-grid');
    const searchInput = document.getElementById('tech-search-input');
    const searchTerm = searchInput ? searchInput.value.toLowerCase() : '';

    const filteredByCity = globalCityFilter === 'all' ? technicians : technicians.filter(t => t.city === globalCityFilter);
    
    const filteredByName = filteredByCity.filter(t => 
        t.name.toLowerCase().includes(searchTerm)
    );

    if (filteredByName.length === 0) {
        grid.innerHTML = `<p class="text-gray-500 col-span-full text-center">No technicians found.</p>`;
        return; 
    }
    grid.innerHTML = filteredByName.map(t => {
        const techApps = appointments.filter(app => (Number(app.tech_id) === Number(t.id) || (app.tech === t.name && app.city === t.city)) && isDateInRange(app.date));
        const totalJobsCount = techApps.length;
        const totalRevenueAmount = techApps
            .filter(app => app.status === 'Done')
            .reduce((sum, app) => {
                const agencyCut = Number(app.price || 0) * (Number(app.cutPercent || app.cut_percent || 0) / 100);
                return sum + (Number(app.price || 0) - agencyCut);
            }, 0);

        const initial = t.name ? t.name.charAt(0).toUpperCase() : '?';

        return `
        <div class="glass rounded-[2.5rem] shadow-2xl overflow-hidden transition-all hover:scale-[1.03] hover:border-blue-500/50 cursor-pointer group" onclick="showTechDetails('${t.id}')">
            <div class="p-6">
                <div class="flex items-center gap-4">
                    <div class="w-20 h-20 rounded-3xl bg-blue-600 flex items-center justify-center text-white text-3xl font-black border-2 border-blue-500/30 shadow-xl group-hover:rotate-3 transition-transform">
                        ${initial}
                    </div>
                    <div>
                        <h3 class="text-2xl font-black text-white tracking-tighter">${t.name}</h3>
                        <p class="text-xs text-blue-400 font-bold uppercase tracking-widest">${t.city || 'No City'}</p>
                        <div class="flex flex-col gap-0.5 mt-2">
                            <div class="flex items-center gap-2 text-sm text-gray-400">
                                <svg class="w-3.5 h-3.5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path></svg>
                                <span>${t.phone || 'N/A'}</span>
                            </div>
                            <div class="flex items-center gap-2 text-sm text-gray-400">
                                <svg class="w-3.5 h-3.5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg>
                                <span class="truncate max-w-[150px]" title="${t.email || ''}">${t.email || 'N/A'}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="mt-6 grid grid-cols-2 gap-4 bg-white/5 p-4 rounded-2xl border border-white/5">
                    <div class="text-center">
                        <p class="text-[10px] text-gray-500 uppercase font-black tracking-widest">Total Jobs</p>
                        <p class="text-xl font-bold text-white">${totalJobsCount}</p>
                    </div>
                    <div class="text-center border-l border-white/10">
                        <p class="text-[10px] text-gray-500 uppercase font-black tracking-widest">Revenue</p>
                        <p class="text-xl font-bold text-emerald-400">$${totalRevenueAmount.toFixed(2)}</p>
                    </div>
                </div>

                <div class="mt-4">
                    <p class="text-sm text-gray-300 mb-2">${t.description}</p>
                    <div class="text-xs">
                        <span class="font-bold text-gray-400">Service Areas:</span>
                        <span class="text-gray-500">${t.serviceAreas}</span>
                    </div>
                </div>
            </div>
            ${currentUser.role === 'admin' ? `<div class="bg-white/5 p-3 flex justify-end gap-3 border-t border-white/5">
                <button onclick="event.stopPropagation(); editTech(${technicians.indexOf(t)})" class="text-xs text-blue-400 hover:underline">Edit</button>
                <button onclick="event.stopPropagation(); deleteTech(${technicians.indexOf(t)})" class="text-xs text-red-400 hover:underline">Delete</button>
            </div>` : ''}
        </div>
    `}).join('');
}
async function handleTechModalSubmit(e) {
  e.preventDefault();

  const fd = new FormData(e.target);
  const index = parseInt(document.getElementById('tech-edit-index').value);

  const payload = {
    name: fd.get('name'),
    avatar: fd.get('avatar'),
    description: fd.get('description'),
    serviceAreas: fd.get('serviceAreas'),
    phone: fd.get('phone'),
    address: fd.get('address'),
    email: fd.get('email'),
    city: fd.get('city')
  };

  const password = fd.get('password')?.trim();

  // only send password when creating, or when user typed a new one
  if (index === -1 || password) {
    payload.password = password;
  }

  const url = index === -1
    ? "http://localhost:5000/api/technicians"
    : `http://localhost:5000/api/technicians/${technicians[index].id}`;

  const method = index === -1 ? "POST" : "PUT";

  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error("Technician save failed:", errText);
    openAlertModal("Error", "Failed to save technician");
    return;
  }

  closeTechModal();
  await fetchTechnicians();
}
async function deleteTech(index) {
  const tech = technicians[index];
  if (!tech) return;

  openConfirmationModal('Delete Technician', `Delete technician ${tech.name}?`, async () => {
    const response = await fetch(`http://localhost:5000/api/technicians/${tech.id}`, {
      method: "DELETE"
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Technician delete failed:", errText);
      openAlertModal("Error", "Failed to delete technician");
      return;
    }

    await fetchTechnicians();
  });
}

function openTechModal(isEdit = false) {
    populateCityDropdowns();

    document.getElementById('tech-modal').classList.remove('hidden');
    document.getElementById('tech-modal').classList.add('flex');

    const form = document.getElementById('tech-form');
    const passwordInput = form.querySelector('input[name="password"]');

    if (!isEdit) {
        form.reset();
        document.getElementById('tech-edit-index').value = "-1";
        document.getElementById('tech-modal-title').innerText = "New Technician";
        passwordInput.required = true;
        passwordInput.placeholder = 'Set Password';
    }
}


function closeTechModal() {
    document.getElementById('tech-modal').classList.add('hidden');
    document.getElementById('tech-modal').classList.remove('flex');
}

function editTech(index) {
    openTechModal(true);
    const tech = technicians[index];
    const f = document.getElementById('tech-form');

    document.getElementById('tech-edit-index').value = index;
    document.getElementById('tech-modal-title').innerText = "Edit Technician";

    f.name.value = tech.name || '';
    f.avatar.value = tech.avatar || '';
    f.description.value = tech.description || '';
    f.serviceAreas.value = tech.serviceAreas || tech.service_areas || '';
    f.phone.value = tech.phone || '';
    f.address.value = tech.address || '';
    f.email.value = tech.email || '';
    f.password.value = tech.password || '';
    f.password.required = true;
    f.password.placeholder = 'Password';
    f.city.value = tech.city || '';
}
// New functions for detail modal
function showTechDetails(techId) {
    // Use loose equality or cast to ensure comparison works regardless of type (string vs number)
    const tech = technicians.find(t => Number(t.id) === Number(techId));
    
    // Show modal early so the user sees feedback immediately
    const modal = document.getElementById('tech-detail-modal');
    if (modal) modal.classList.remove('hidden');

    if (!tech) return;

    const techAppointments = appointments.filter(app => Number(app.tech_id) === Number(tech.id) || (app.tech === tech.name && app.city === tech.city));
    const completedApps = techAppointments.filter(app => app.status === 'Done');
    
    const totalJobsCount = techAppointments.length;
    const completedJobsCount = completedApps.length;
    const totalRevenueAmount = completedApps.reduce((sum, app) => {
        const agencyCut = Number(app.price || 0) * (Number(app.cutPercent || app.cut_percent || 0) / 100);
        return sum + (Number(app.price || 0) - agencyCut);
    }, 0);

    // Populate details
    const initial = tech.name ? tech.name.charAt(0).toUpperCase() : '?';
    document.getElementById('detail-tech-avatar').textContent = initial;
    document.getElementById('detail-tech-name').textContent = tech.name;
    document.getElementById('detail-tech-city').textContent = tech.city || 'No City';
    document.getElementById('detail-tech-contact').innerHTML = `
        <div class="flex items-center gap-2 text-sm text-gray-400">
            <svg class="w-3.5 h-3.5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"></path></svg>
            <span>${tech.phone || 'N/A'}</span>
        </div>
        <div class="flex items-center gap-2 text-sm text-gray-400">
            <svg class="w-3.5 h-3.5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg>
            <span class="truncate max-w-[200px]" title="${tech.email || ''}">${tech.email || 'N/A'}</span>
        </div>
    `;
    document.getElementById('detail-tech-description').textContent = tech.description;
    document.getElementById('detail-tech-service-areas').textContent = tech.serviceAreas;

    // Populate summary stats
    document.getElementById('detail-tech-total-jobs').textContent = totalJobsCount;
    document.getElementById('detail-tech-completed-jobs').textContent = completedJobsCount;
    document.getElementById('detail-tech-total-revenue').textContent = `$${totalRevenueAmount.toFixed(2)}`;

    document.getElementById('customer-invoice-btn').onclick = () => openCustomerInvoiceModal(techId);
    document.getElementById('tech-invoice-btn').onclick = () => openTechInvoiceModal(techId);

    // Populate appointments table
    const appointmentsBody = document.getElementById('detail-tech-appointments-body');
    if (techAppointments.length === 0) {
        appointmentsBody.innerHTML = `<tr><td colspan="4" class="text-center text-gray-500 p-4">No appointments assigned.</td></tr>`;
    } else {
        appointmentsBody.innerHTML = techAppointments.map(app => {
            const service = services.find(s => s.id === app.serviceId) || { name: 'N/A' };
            const statusColor = app.status === 'Done' ? 'text-emerald-400' :
                                app.status === 'Cancelled' ? 'text-red-400' : 
                                app.status === 'Rescheduled' ? 'text-yellow-400' : 'text-blue-400';
            return `
                <tr class="hover:bg-gray-800">
                    <td class="px-4 py-2">${app.name}</td>
                    <td class="px-4 py-2">${formatDateOnly(app.date)}<br><span class="text-xs text-gray-500">${formatTimeAMPM(app.time)}</span></td>
                    <td class="px-4 py-2">${service.name}</td>
                    <td class="px-4 py-2 font-bold ${statusColor}">${app.status}</td>
                </tr>
            `;
        }).join('');
    }

    // Show modal
    setTimeout(() => {
        modal.querySelector('.transform').classList.remove('translate-x-full');
    }, 10);
}

function closeTechDetailModal() {
    const modal = document.getElementById('tech-detail-modal');
    modal.querySelector('.transform').classList.add('translate-x-full');
    setTimeout(() => {
        modal.classList.add('hidden');
    }, 300);
}

function showAppointmentDetails(id) {
    const app = appointments.find(a => a.id === id);
    if (!app) return;

    const selectedServices = services.filter(s => (app.serviceIds || []).map(Number).includes(Number(s.id)));
    const serviceNames = selectedServices.map(s => s.name).join(', ') || 'N/A';
    const invoice = invoices.find(inv => inv.appointmentIds.map(Number).includes(Number(app.id)));

    // Find campaign name
    const campaign = campaigns.find(c => Number(c.id) === Number(app.campaignId));
    const campaignName = campaign ? campaign.name : 'None (Organic)';
    
    let message = `
        <div class="text-left space-y-6">
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div class="space-y-4">
                    <div>
                        <p class="text-gray-500 text-[10px] uppercase font-black tracking-widest">Client Information</p>
                        <p class="text-white font-bold text-lg">${app.name}</p>
                        <p class="text-blue-400 font-mono">${app.number || 'No Number'}</p>
                    </div>
                    <div>
                        <p class="text-gray-500 text-[10px] uppercase font-black tracking-widest">Location</p>
                        <p class="text-gray-300 text-sm">${app.address || 'No Address'}</p>
                        <p class="text-gray-300 text-sm">${app.city}</p>
                    </div>
                    <div>
                        <p class="text-gray-500 text-[10px] uppercase font-black tracking-widest">Vehicle</p>
                        <p class="text-white font-medium">${app.vehicle}</p>
                    </div>
                </div>
                <div class="space-y-4">
                    <div>
                        <p class="text-gray-500 text-[10px] uppercase font-black tracking-widest">Schedule</p>
                        <p class="text-white font-bold">${formatDateOrdinal(app.date)}</p>
                        <p class="text-gray-400">${formatTimeAMPM(app.time)}</p>
                    </div>
                    <div>
                        <p class="text-gray-500 text-[10px] uppercase font-black tracking-widest">Technician</p>
                        <p class="text-white font-medium">${app.tech || 'Unassigned'}</p>
                    </div>
                    <div>
                        <p class="text-gray-500 text-[10px] uppercase font-black tracking-widest">Status</p>
                        <p class="${app.status === 'Done' ? 'text-emerald-400' : app.status === 'Cancelled' ? 'text-red-400' : 'text-blue-400'} font-black uppercase text-sm">${app.status}</p>
                    </div>
                    <div>
                        <p class="text-gray-500 text-[10px] uppercase font-black tracking-widest">Lead Source</p>
                        <p class="text-white font-medium">${campaignName}</p>
                    </div>
                </div>
            </div>
            <div class="border-t border-white/10 pt-4">
                <p class="text-gray-500 text-[10px] uppercase font-black tracking-widest mb-2">Services Rendered</p>
                <p class="text-blue-200 font-bold">${serviceNames}</p>
            </div>
            <div class="grid grid-cols-2 gap-4 border-t border-white/10 pt-4">
                <div>
                    <p class="text-gray-500 text-[10px] uppercase font-black tracking-widest">Financial Summary</p>
                    <p class="text-white font-bold">Total: $${Number(app.price).toFixed(2)}</p>
                    <p class="text-xs text-gray-500">Shop Cut: $${(Number(app.price) * (Number(app.cutPercent) / 100)).toFixed(2)} (${app.cutPercent}%)</p>
                </div>
                ${invoice ? `
                <div class="bg-blue-500/10 p-3 rounded-lg border border-blue-500/30 flex flex-col items-center justify-center">
                    <p class="text-blue-400 font-bold text-xs uppercase tracking-tighter text-center">Invoiced<br><span class="text-lg">#${invoice.id}</span></p>
                    <p class="text-[10px] font-black uppercase ${invoice.status === 'Paid' ? 'text-emerald-400' : 'text-yellow-400'}">${invoice.status}</p>
                </div>` : '<div></div>'}
            </div>
            <div>
                <p class="text-gray-500 text-[10px] uppercase font-black tracking-widest">Internal Notes</p>
                <p class="text-gray-300 italic">"${app.notes || 'No notes'}"</p>
            </div>
        </div>
    `;

    document.getElementById('confirm-modal-title').textContent = 'Appointment Details';
    document.getElementById('confirm-modal-message').innerHTML = message;
    
    const cancelBtn = document.getElementById('confirm-modal-cancel-btn');
    if (cancelBtn) {
        cancelBtn.classList.remove('hidden');
        cancelBtn.textContent = 'Close';
        cancelBtn.onclick = () => closeConfirmationModal();
    }

    const confirmBtn = document.getElementById('confirm-modal-btn');
    if (app.status !== 'Done' && app.status !== 'Cancelled') {
        confirmBtn.textContent = 'Mark as Done';
        confirmBtn.onclick = () => markAppointmentAsDone(app.id);
    } else {
        confirmBtn.textContent = 'OK';
        confirmBtn.onclick = () => closeConfirmationModal();
    }

    const modal = document.getElementById('confirmation-modal');
    const modalContent = modal.querySelector('div');
    if (modalContent) {
        modalContent.classList.remove('max-w-sm');
        modalContent.classList.add('max-w-2xl', 'w-full');
    }
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

async function markAppointmentAsDone(id) {
    const app = appointments.find(a => a.id === id);
    if (!app) return;
    const payload = { ...app, status: 'Done', service_id: app.serviceId, service_ids: app.serviceIds, tech_id: app.tech_id, cut_percent: app.cutPercent, cut_status: app.cutStatus, campaign_id: app.campaignId };
    try {
        const response = await fetch(`http://localhost:5000/api/appointments/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
        if (response.ok) {
            await fetchAppointments();
            closeConfirmationModal();
            if (typeof renderDashboard === 'function') renderDashboard();
        } else {
            openAlertModal("Error", "Failed to update status to Done.");
        }
    } catch (e) {
        console.error("Mark done error:", e);
        openAlertModal("Error", "Server connection failed.");
    }
}

// --- 3. AD SPENT LOGIC ---
function renderAdSpent() {
    const tbody = document.getElementById('ad-body');
    const thead = document.getElementById('ad-head');
    const totalDisplay = document.getElementById('total-ad-spend-display');
    const searchTerm = document.getElementById('ad-search') ? document.getElementById('ad-search').value.toLowerCase() : '';
    const dateFrom = document.getElementById('ad-date-from')?.value;
    const dateTo = document.getElementById('ad-date-to')?.value;

    if (thead) {
        thead.innerHTML = `
            <tr class="text-xs uppercase tracking-wider text-gray-400 border-b border-white/10">
                <th class="p-3 text-left">Campaign</th>
                <th class="p-3 text-left">Period</th>
                <th class="p-3 text-center">Appts</th>
                <th class="p-3 text-center">Type</th>
                <th class="p-3 text-right">Daily</th>
                <th class="p-3 text-right">Total Spent</th>
                <th class="p-3 text-center">Actions</th>
            </tr>
        `;
    }

    let filteredCampaigns = globalCityFilter === 'all' ? campaigns : campaigns.filter(c => c.city === globalCityFilter);
    
    // Admin uses global sync, others use local inputs if available
    if (currentUser.role === 'admin') {
        filteredCampaigns = filteredCampaigns.filter(c => isDateInRange(c.startDate));
    } else if (dateFrom || dateTo) {
        if (dateFrom) filteredCampaigns = filteredCampaigns.filter(c => String(c.startDate).split(/[T ]/)[0] >= dateFrom);
        if (dateTo) filteredCampaigns = filteredCampaigns.filter(c => (c.endDate ? String(c.endDate).split(/[T ]/)[0] <= dateTo : true));
    }

    if (searchTerm) {
        filteredCampaigns = filteredCampaigns.filter(c => c.name.toLowerCase().includes(searchTerm) || c.type.toLowerCase().includes(searchTerm));
    }

    let total = 0;
    tbody.innerHTML = filteredCampaigns.map(c => {
        total += c.spent;
        const appointmentCount = appointments.filter(a => Number(a.campaignId) === Number(c.id)).length;
        return `
        <tr class="hover:bg-gray-800 border-b border-gray-700">
            <td class="p-3 font-medium">${c.name}<div class="text-xs text-gray-500">${c.city}</div></td>
            <td class="p-3 text-xs text-gray-400">${formatDateOnly(c.startDate)} <span class="text-gray-600">to</span> ${c.endDate ? formatDateOnly(c.endDate) : 'Ongoing'}</td>
            <td class="p-3 text-center font-bold text-lg text-blue-400">${appointmentCount}</td>
            <td class="p-3 text-center"><span class="bg-gray-700 px-2 py-1 rounded text-xs">${c.type}</span></td>
            <td class="p-3 text-right">$${c.daily.toFixed(2)}</td>
            <td class="p-3 text-right font-bold text-blue-400">$${c.spent.toFixed(2)}</td>
            <td class="p-3 text-center">
                <button onclick="editCampaign(${campaigns.indexOf(c)})" class="text-blue-400 hover:text-blue-300 mr-2">Edit</button>
                <button onclick="deleteCampaign(${campaigns.indexOf(c)})" class="text-red-400 hover:text-red-300">Del</button>
            </td>
        </tr>`;
    }).join('');
    
    totalDisplay.textContent = `$${total.toFixed(2)}`;

    // Populate Ad Spent ROI Calculator
    const adspentCampSelect = document.getElementById('adspent-campaign-select');
    if (adspentCampSelect) {
        const currentCampSelection = adspentCampSelect.value;

        let campOptions = '<option value="all">All Campaigns</option>';
        filteredCampaigns.forEach(c => {
            campOptions += `<option value="${c.id}">${c.name}</option>`;
        });
        adspentCampSelect.innerHTML = campOptions;
        if(currentCampSelection) adspentCampSelect.value = currentCampSelection;
        handleRoiCalculatorChange('adspent');
    }
}

function toggleAllCampaignCheckboxes(source) {
    const checkboxes = document.querySelectorAll('.campaign-checkbox');
    checkboxes.forEach(cb => cb.checked = source.checked);
}

async function handleAdSubmit(e) {
  e.preventDefault();

  const fd = new FormData(e.target);
  const index = parseInt(document.getElementById('ad-edit-index').value);

  const payload = {
    name: fd.get('campaign'),
    type: fd.get('type'),
    spent: Number(fd.get('spent') || 0),
    daily: Number(fd.get('daily') || 0),
    start_date: fd.get('startDate') || null,
    end_date: fd.get('endDate') || null,
    city: fd.get('city')
  };

  const url = index === -1
    ? "http://localhost:5000/api/campaigns"
    : `http://localhost:5000/api/campaigns/${campaigns[index].id}`;

  const method = index === -1 ? "POST" : "PUT";

  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errText = await response.text();
    console.error("Campaign save failed:", errText);
    openAlertModal("Error", "Failed to save campaign");
    return;
  }

  closeAdModal();
  await fetchCampaigns();
}

async function deleteCampaign(index) {
  const campaign = campaigns[index];
  if (!campaign) return;

  openConfirmationModal('Delete Campaign', 'Delete this campaign?', async () => {
    const response = await fetch(`http://localhost:5000/api/campaigns/${campaign.id}`, {
      method: "DELETE"
    });

    if (!response.ok) {
      const errText = await response.text();
      console.error("Campaign delete failed:", errText);
      openAlertModal("Error", "Failed to delete campaign");
      return;
    }

    await fetchCampaigns();
  });
}

function openAdModal(isEdit = false) {
    document.getElementById('ad-spend-modal').classList.remove('hidden');
    document.getElementById('ad-spend-modal').classList.add('flex');
    
    if(!isEdit) {
        document.getElementById('ad-form').reset();
        document.getElementById('ad-edit-index').value = "-1";
        document.getElementById('ad-modal-title').innerText = "New Campaign";
    }
}

function closeAdModal() {
    document.getElementById('ad-spend-modal').classList.add('hidden');
    document.getElementById('ad-spend-modal').classList.remove('flex');
}

function editCampaign(index) {
    openAdModal(true);
    const campaign = campaigns[index];
    const f = document.getElementById('ad-form');
    
    document.getElementById('ad-edit-index').value = index;
    document.getElementById('ad-modal-title').innerText = "Edit Campaign";

    f.campaign.value = campaign.name;
    f.type.value = campaign.type;
    f.spent.value = campaign.spent;
    f.daily.value = campaign.daily;

    const parseDateForInput = (d) => {
        if (!d) return '';
        return (String(d).includes('T') || String(d).includes(':'))
            ? new Date(d).toLocaleDateString('en-CA')
            : String(d).split(/[T ]/)[0];
    };

    f.startDate.value = parseDateForInput(campaign.startDate);
    f.endDate.value = parseDateForInput(campaign.endDate);
    f.city.value = campaign.city;
}

// --- 4. APPOINTMENTS LOGIC ---
function formatTimeAMPM(timeString) {
    if (!timeString) return '';
    const [hourString, minute] = timeString.split(':');
    let hour = parseInt(hourString, 10);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    hour = hour % 12;
    hour = hour ? hour : 12; // the hour '0' should be '12'
    return `${hour}:${minute} ${ampm}`;
}

function formatDateOnly(dateString) {
    if (!dateString) return '';
    // Extract YYYY-MM-DD directly from string to avoid timezone shifts
    const datePart = String(dateString).split(/[T ]/)[0];
    const [year, month, day] = datePart.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return `${days[date.getDay()]} ${date.getDate()} ${months[date.getMonth()]}`;
}

function getOrdinalSuffix(day) {
    if (day >= 11 && day <= 13) return 'th';
    switch (day % 10) {
        case 1: return 'st';
        case 2: return 'nd';
        case 3: return 'rd';
        default: return 'th';
    }
}

function formatDateOrdinal(dateString) {
    if (!dateString) return '';
    // Extract YYYY-MM-DD directly from string to avoid timezone shifts
    const datePart = String(dateString).split(/[T ]/)[0];
    const [year, month, day] = datePart.split('-').map(Number);
    const date = new Date(year, month - 1, day);
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return `${days[date.getDay()]} ${date.getDate()}${getOrdinalSuffix(date.getDate())} ${months[date.getMonth()]}`;
}

function renderAppointments() {
     if (!currentUser) return;

  const thead = document.getElementById("appointments-head");
  const tbody = document.getElementById("appointments-body");

  if (!thead || !tbody) return;

    let appointmentsToRender;
    if (currentUser.role === 'admin' || currentUser.role === 'employee') {
        // Admin sees appointments based on the global city filter
        appointmentsToRender = globalCityFilter === 'all' ? 
            appointments 
            : appointments.filter(a => a.city === globalCityFilter);
    } else {
        // Technician sees only their own appointments
        appointmentsToRender = appointments.filter(app => 
            (app.tech_id && currentUser.id && app.tech_id === currentUser.id) || 
            (app.tech === currentUser.name));
    }

    // Apply Global Date Filter (Month Filter)
    appointmentsToRender = appointmentsToRender.filter(a => isDateInRange(a.date));

    // Apply Filters
    const searchTerm = document.getElementById('appt-search') ? document.getElementById('appt-search').value.toLowerCase() : '';
    const statusFilter = document.getElementById('appt-status-filter') ? document.getElementById('appt-status-filter').value : 'all';
    const techFilterEl = document.getElementById('appt-tech-filter');
    const techFilter = techFilterEl ? techFilterEl.value : 'all';
    // Date range filter
    const dateFrom = document.getElementById('appt-date-from') ? document.getElementById('appt-date-from').value : null;
    const dateTo = document.getElementById('appt-date-to') ? document.getElementById('appt-date-to').value : null;


    // Populate Tech Filter if needed (Admin only)
    if (techFilterEl && (currentUser.role === 'admin' || currentUser.role === 'employee')) {
        const currentVal = techFilterEl.value;
        let html = '<option value="all">All Technicians</option>';
        const techsForFilter = globalCityFilter === 'all' ?
            technicians :
            technicians.filter(t => t.city === globalCityFilter);

        techsForFilter.forEach(t => html += `<option value="${t.id}">${t.name}</option>`);

        if (techFilterEl.innerHTML !== html) {
            techFilterEl.innerHTML = html;
            // If the previously selected tech is not in the new list, reset to 'all'
            const currentSelectionStillExists = [...techFilterEl.options].some(opt => opt.value === currentVal);
            if (currentSelectionStillExists) {
                techFilterEl.value = currentVal;
            } else {
                techFilterEl.value = 'all';
            }
        }
    }

    if (searchTerm) {
        appointmentsToRender = appointmentsToRender.filter(a => {
            const nameMatch = a.name.toLowerCase().includes(searchTerm);
            const vehicleMatch = a.vehicle.toLowerCase().includes(searchTerm);
            const numberMatch = a.number && a.number.includes(searchTerm);
            const dateMatch = formatDateOnly(a.date).toLowerCase().includes(searchTerm);
            
            return nameMatch || vehicleMatch || numberMatch || dateMatch;
        }
        );
    }
    if (statusFilter !== 'all') {
        appointmentsToRender = appointmentsToRender.filter(a => a.status === statusFilter);
    }
    if (techFilter && techFilter !== 'all') {
        appointmentsToRender = appointmentsToRender.filter(a => {
            // Match by ID if available, otherwise match by name (legacy support)
            if (a.tech_id == techFilter) return true;
            const filterTech = technicians.find(t => t.id == techFilter);
            return filterTech && a.tech === filterTech.name;
        });
    }
    // Apply Date Range Filter (Local inputs for Techs/Employees)
    if (dateFrom) appointmentsToRender = appointmentsToRender.filter(a => String(a.date).split(/[T ]/)[0] >= dateFrom);
    if (dateTo) appointmentsToRender = appointmentsToRender.filter(a => String(a.date).split(/[T ]/)[0] <= dateTo);

    // Update Status Counts for Appointments Page
    const booked = appointmentsToRender.filter(a => a.status === 'Booked').length;
    const completed = appointmentsToRender.filter(a => a.status === 'Done').length;
    const rescheduled = appointmentsToRender.filter(a => a.status === 'Rescheduled').length;
    const cancelled = appointmentsToRender.filter(a => a.status === 'Cancelled').length;

    document.getElementById('appt-kpi-booked').textContent = booked;
    document.getElementById('appt-kpi-completed').textContent = completed;
    document.getElementById('appt-kpi-rescheduled').textContent = rescheduled;
    document.getElementById('appt-kpi-cancelled').textContent = cancelled;

    if (currentUser.role === 'admin' || currentUser.role === 'employee') {
        thead.innerHTML = `
            <tr class="luxury-grid text-[10px] uppercase tracking-[0.2em] text-blue-400/70 font-black px-6 py-3">
                <th class="text-left">#</th>
                <th class="text-left">Client</th>
                <th class="text-center">Date & Time</th>
                <th class="text-center">Service</th>
                <th class="text-center">Tech</th>
                <th class="text-center">Status</th>
                <th class="text-right">Price</th>
                <th class="text-right">Shop Cut</th>
                <th class="text-center">Cut Status</th>
                <th class="text-left px-2">Notes</th>
                <th class="text-right">Actions</th>
            </tr>
        `;
        if (appointmentsToRender.length === 0) {
            tbody.innerHTML = `<tr class="luxury-grid px-6 py-8"><td style="grid-column: span 11;" class="text-center text-gray-500 font-medium tracking-wide">No appointments found for the selected criteria.</td></tr>`;
            return;
        }
        tbody.innerHTML = appointmentsToRender.map((app, idx) => {
            const service = services.find(s => s.id == app.serviceId) || { name: 'Unknown' };
            const campaign = campaigns.find(c => Number(c.id) === Number(app.campaignId));
            const campaignName = campaign ? campaign.name : '';

            const statusColor = app.status === 'Done' ? 'text-emerald-400' : app.status === 'Cancelled' ? 'text-red-400' : app.status === 'Rescheduled' ? 'text-yellow-400' : 'text-blue-400';
            const cutColor = app.cutStatus === 'Received' ? 'text-emerald-400' : 'text-yellow-400';
            
            // Calculate Tech Workload and Shop Cut
            const techName = app.tech || 'N/A';
            const shopCutAmount = (Number(app.price || 0) * (Number(app.cutPercent || 0) / 100)).toFixed(2);

            return `
            <tr class="luxury-row luxury-grid px-6 transition-all cursor-pointer" onclick="showAppointmentDetails(${app.id})">
                <td class="text-left text-gray-500 font-mono text-xs">${idx + 1}</td>
                <td class="text-left">
                    <div class="client-name-wrap">${app.name}</div>
                    <div class="text-[10px] text-blue-400 font-black uppercase tracking-widest mt-1">${app.number || 'N/A'} • ${app.vehicle} • ${app.city}</div>
                    ${campaignName ? `<div class="text-[9px] text-gray-500 font-bold uppercase mt-0.5 tracking-tighter">Campaign: ${campaignName}</div>` : ''}
                </td>
                <td class="text-center">
                    <div class="text-sm text-gray-300 font-bold">${formatDateOrdinal(app.date)}</div>
                    <div class="text-[10px] text-gray-500 font-medium">${formatTimeAMPM(app.time)}</div>
                </td>
                <td class="text-center text-sm text-blue-200 font-bold leading-tight px-1">${service.name}</td>
                <td class="text-center text-white font-bold text-xs">${techName}</td>
                <td class="text-center">
                    <span class="px-3 py-1 rounded-md border border-current bg-white/5 text-[10px] font-black shadow-sm ${statusColor}">${app.status}</span>
                </td>
                <td class="text-right text-xs font-mono text-white">$${Number(app.price).toFixed(2)}</td>
                <td class="text-right text-xs font-mono text-emerald-400">$${shopCutAmount} <span class="text-[9px] text-gray-500">(${app.cutPercent}%)</span></td>
                <td class="text-center">
                    <span class="text-[10px] font-black uppercase tracking-tighter ${cutColor}">${app.cutStatus || 'Pending'}</span>
                </td>
                <td class="text-left text-[11px] text-gray-400 italic px-2 line-clamp-2" title="${app.notes || ''}">${app.notes || '-'}</td>
                <td class="text-right flex justify-end gap-2">
  <button onclick="event.stopPropagation(); editAppointment(${app.id})" class="p-2 bg-blue-500/10 text-blue-400 rounded-lg hover:bg-blue-500 hover:text-white transition-all"><svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" /></svg></button>
  <button onclick="event.stopPropagation(); downloadAppointmentDetails(${app.id})" class="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg hover:bg-emerald-500 hover:text-white transition-all"><svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg></button>
  <button onclick="event.stopPropagation(); deleteAppointment(${app.id})" class="p-2 bg-red-500/10 text-red-400 rounded-lg hover:bg-red-500 hover:text-white transition-all"><svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg></button>
</td>
            </tr>`;
        }).join('');
    } else { // Technician view
        thead.innerHTML = `
            <tr class="text-xs uppercase tracking-wider text-gray-400 border-b border-white/10">
                <th class="px-4 py-3 text-left">#</th>
                <th class="px-4 py-3">Client</th>
                <th class="px-4 py-3">Date & Time</th>
                <th class="px-4 py-3 hidden md:table-cell">Notes</th>
                <th class="px-4 py-3 hidden sm:table-cell">Vehicle</th>
                <th class="px-4 py-3">Service</th>
                <th class="px-4 py-3">Status</th>
                <th class="px-4 py-3">Contact</th>
                <th class="px-4 py-3 text-right hidden sm:table-cell">Price</th>
                <th class="px-4 py-3 text-right">Your Payout</th>
                <th class="px-4 py-3 text-center">Actions</th>
            </tr>
        `;
        if (appointmentsToRender.length === 0) {
            tbody.innerHTML = `<tr><td colspan="9" class="p-4 text-center text-gray-500">You have no appointments.</td></tr>`;
            return;
        }
        tbody.innerHTML = appointmentsToRender.map((app, idx) => {
            const service = services.find(s => s.id === app.serviceId) || { name: 'N/A' };
            const agencyCut = Number(app.price || 0) * (Number(app.cutPercent || 0) / 100);
            const techPayout = Number(app.price || 0) - agencyCut;
            const statusColor = app.status === 'Done' ? 'text-[#10b981]' : app.status === 'Cancelled' ? 'text-[#ef4444]' : app.status === 'Rescheduled' ? 'text-[#eab308]' : 'text-[#3b82f6]';
            return `
                <tr class="hover:bg-white/5 transition-all border-b border-white/5 last:border-0 text-sm whitespace-nowrap cursor-pointer" onclick="showAppointmentDetails(${app.id})">
                    <td class="px-4 py-3 text-left text-gray-500 font-mono text-sm">${idx + 1}</td>
                    <td class="px-4 py-3">
                        <div class="font-bold text-white">${app.name}</div>
                        <div class="text-xs text-gray-500">${app.address || ''}</div>
                        <div class="sm:hidden text-xs text-gray-400 mt-1">${app.vehicle}</div>
                    </td>
                    <td class="px-4 py-3 text-sm text-gray-300">
                        ${formatDateOnly(app.date)}<br>
                        <span class="text-xs text-gray-500">${formatTimeAMPM(app.time)}</span>
                    </td>
                    <td class="px-4 py-3 text-xs text-gray-400 hidden md:table-cell">${app.notes}</td>
                    <td class="px-4 py-3 text-sm text-gray-300 hidden sm:table-cell">${app.vehicle}</td>
                    <td class="px-4 py-3 text-sm text-gray-300">${service.name}</td>
                    <td class="px-4 py-3 font-bold ${statusColor}">${app.status}</td>
                    <td class="px-4 py-3 text-sm text-gray-300">
                        ${app.number}
                        <a href="tel:${app.number}" class="block sm:hidden text-blue-400 text-xs mt-1">Call</a>
                    </td>
                    <td class="px-4 py-3 text-right font-mono hidden sm:table-cell">$${app.price.toFixed(2)}</td>
                    <td class="px-4 py-3 text-right font-mono text-emerald-400">
                        $${techPayout.toFixed(2)}
                        <div class="sm:hidden text-xs text-gray-500">Total: $${app.price.toFixed(2)}</div>
                    </td>
                    <td class="px-4 py-3 text-center">
                        <button onclick="event.stopPropagation(); downloadAppointmentDetails(${app.id})" class="text-emerald-400 hover:text-emerald-300">Download</button>
                    </td>
                </tr>
            `;
        }).join('');
    }
}

// Modal Functions
function openModal(isEdit = false) {
    // Clear dependent dropdowns, they will be populated when a city is selected.
    updateModalDropdownsByCity('');
    document.getElementById('main-modal').classList.remove('hidden');
    document.getElementById('main-modal').classList.add('flex');
    
    if (!isEdit) {
        editingAppointmentId = null;
        document.getElementById('appointment-form').reset();
        document.getElementById('edit-index').value = "-1";
        document.getElementById('modal-title').innerText = "New Appointment";
    }
}
function updateModalDropdownsByCity(selectedCity) {
    const techSel = document.getElementById('modal-tech');
    const campSel = document.getElementById('modal-campaign');

    const filteredTechs = technicians.filter(t => {
        if (!t.city) return false;
        const citiesArr = t.city.split(',').map(c => c.trim().toLowerCase());
        return citiesArr.includes('all') || citiesArr.includes(selectedCity.toLowerCase());
    });
    const filteredCampaigns = campaigns.filter(c => {
        if (!c.city) return false;
        const citiesArr = c.city.split(',').map(c => c.trim().toLowerCase());
        return citiesArr.includes('all') || citiesArr.includes(selectedCity.toLowerCase());
    });

    // Update HTML
    if (techSel) {
        techSel.innerHTML = '<option value="">Assign Tech</option>' +
            filteredTechs.map(t => `<option value="${t.id}">${t.name}</option>`).join('');
    }

    if (campSel) {
        campSel.innerHTML = '<option value="">Select Campaign</option>' + 
            filteredCampaigns.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    }

    // Reset service selections in the form when city changes
    const hiddenSelect = document.getElementById('modal-service-hidden');
    const textDisplay = document.getElementById('selected-services-text');
    if (hiddenSelect && textDisplay) {
        hiddenSelect.innerHTML = '';
        textDisplay.textContent = "Select Services...";
    }
}

function closeModal() {
    editingAppointmentId = null;
    document.getElementById('main-modal').classList.add('hidden');
    document.getElementById('main-modal').classList.remove('flex');
}

// --- SERVICE SELECTION MODAL LOGIC ---
function openServiceSelectionModal() {
    const cityInput = document.querySelector('#appointment-form [name="city"]');
    const city = cityInput ? cityInput.value : '';
    
    if (!city) {
        openAlertModal("City Required", "Please select a city first.");
        return;
    }

    const container = document.getElementById('service-selection-list');
    const filteredServices = services.filter(s => s.city === city);
    
    // Get currently selected IDs from the hidden select to check existing boxes
    const hiddenSelect = document.getElementById('modal-service-hidden');
    const selectedIds = Array.from(hiddenSelect.selectedOptions).map(opt => opt.value);

    if (filteredServices.length === 0) {
        container.innerHTML = '<p class="text-gray-500 text-sm text-center py-4">No services found for this city.</p>';
    } else {
        container.innerHTML = filteredServices.map(s => `
            <label class="flex items-center gap-3 bg-gray-800/50 p-3 rounded-lg border border-gray-700 hover:bg-gray-700 transition cursor-pointer group">
                <input type="checkbox" value="${s.id}" data-name="${s.name}" data-price="${s.price}" 
                    ${selectedIds.includes(String(s.id)) ? 'checked' : ''} 
                    class="service-checkbox form-checkbox h-5 w-5 bg-gray-900 border-gray-600 text-blue-500 rounded focus:ring-blue-500">
                <div class="flex-grow">
                    <p class="text-white font-medium group-hover:text-blue-400 transition-colors">${s.name}</p>
                    <p class="text-xs text-gray-500">$${Number(s.price).toFixed(2)}</p>
                </div>
            </label>
        `).join('');
    }

    document.getElementById('service-selection-modal').classList.remove('hidden');
    document.getElementById('service-selection-modal').classList.add('flex');
}

function closeServiceSelectionModal() {
    document.getElementById('service-selection-modal').classList.add('hidden');
    document.getElementById('service-selection-modal').classList.remove('flex');
}

function confirmServiceSelection() {
    const checkboxes = document.querySelectorAll('.service-checkbox:checked');
    const hiddenSelect = document.getElementById('modal-service-hidden');
    const textDisplay = document.getElementById('selected-services-text');

    hiddenSelect.innerHTML = '';
    const names = [];
    checkboxes.forEach(cb => {
        const opt = new Option(cb.dataset.name, cb.value, true, true);
        opt.dataset.price = cb.dataset.price;
        hiddenSelect.add(opt);
        names.push(cb.dataset.name);
    });

    textDisplay.textContent = names.length > 0 ? names.join(', ') : "Select Services...";
    updatePriceFromService();
    closeServiceSelectionModal();
}

// When service changes in modal, auto-update price
function updatePriceFromService() {
    const select = document.getElementById('modal-service-hidden');
    const priceInput = document.getElementById('modal-price');
    
    let totalPrice = 0;
    Array.from(select.selectedOptions).forEach(opt => {
        totalPrice += parseFloat(opt.dataset.price || 0);
    });
    
    if(totalPrice > 0) priceInput.value = totalPrice.toFixed(2);
}

function handleAppointmentStatusChange(statusSelect) {
    const form = statusSelect.closest('form');
    const cutStatusSelect = form.querySelector('select[name="cut_status"]');
    const receivedOption = cutStatusSelect.querySelector('option[value="Received"]');

    if (statusSelect.value !== 'Done') {
        receivedOption.disabled = true;
        // If 'Received' was selected, revert to 'Pending'
        if (cutStatusSelect.value === 'Received') {
            cutStatusSelect.value = 'Pending';
        }
    } else {
        receivedOption.disabled = false;
    }
}
async function handleAppointmentSubmit(e) {
  e.preventDefault();

  const form = e.target;
  const fd = new FormData(form);

  const serviceIds = fd.getAll("services").map(id => parseInt(id));
  if (serviceIds.length === 0) {
    openAlertModal("Validation Error", "Please select a valid service.");
    return;
  }

  const techId = fd.get("tech") ? parseInt(fd.get("tech")) : null;
  if (!techId) {
    openAlertModal("Validation Error", "Please assign a technician.");
    return;
  }

  // Get Tech Name for legacy DB column support
  const techSelect = form.querySelector('select[name="tech"]');
  const techName = techSelect.options[techSelect.selectedIndex].text;
  const status = fd.get("status");

  // Validation: Prevent changing status to non-completed if already invoiced
  if (editingAppointmentId) {
      const linkedInvoice = invoices.find(inv => (inv.appointmentIds || []).map(Number).includes(Number(editingAppointmentId)));
      if (linkedInvoice && ['Booked', 'Rescheduled', 'Cancelled'].includes(status)) {
          openAlertModal("Invoiced Appointment", `This appointment is part of Invoice #${linkedInvoice.id}. You must undo or delete the invoice before changing the status to ${status}.`);
          return;
      }
  }

  // Validation: Only check date if status is 'Done'
  if (status === 'Done') {
    const dateStr = fd.get('date');
    const timeStr = fd.get('time');

    if (dateStr && timeStr) {
        const selectedDateTime = new Date(`${dateStr}T${timeStr}`);
        if (selectedDateTime > new Date()) {
            openAlertModal("Validation Error", "Cannot mark an appointment as 'Done' before its scheduled date and time.");
            return;
        }
    }
  }

  const payload = {
    name: fd.get("name"),
    number: fd.get("number"),
    vehicle: fd.get("vehicle"),
    address: fd.get("address"),
    city: fd.get("city"),
    notes: fd.get("notes") || "",
    service_id: serviceIds[0],
    service_ids: serviceIds,
    tech_id: techId,
    tech: techName, // Send Name for 'tech' column
    status: status,
    date: fd.get("date") || null,
    time: fd.get("time") || null,
    price: Number(fd.get("price") || 0),
    cut_percent: Number(fd.get("cut_percent") || 0),
    cut_status: fd.get("cut_status") || "Pending",
    campaign_id: fd.get("campaign") ? parseInt(fd.get("campaign")) : null
  };

  console.log("Payload being sent to server:", payload);

  const url = editingAppointmentId
    ? `http://localhost:5000/api/appointments/${editingAppointmentId}`
    : `http://localhost:5000/api/appointments`;

  const method = editingAppointmentId ? "PUT" : "POST";

  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errText = await response.text();
    let errMsg = "Failed to save appointment";
    try {
        const errObj = JSON.parse(errText);
        errMsg = errObj.error || errMsg;
    } catch (e) {
        errMsg += ": " + errText;
    }
    console.error("Save failed:", errText);
    openAlertModal("Error", errMsg);
    return;
  }

  editingAppointmentId = null;
  form.reset();
  closeModal();

  await fetchAppointments();
  renderAppointments();
  renderDashboard();
}
function editAppointment(id) {
    const app = appointments.find(a => a.id === id);
    if (!app) return;

    editingAppointmentId = app.id;

    openModal(true);
    const f = document.getElementById('appointment-form');

    document.getElementById('modal-title').innerText = "Edit Appointment";

    updateModalDropdownsByCity(app.city);

    f.name.value = app.name || '';
    f.number.value = app.number || '';
    f.city.value = app.city || '';
    f.vehicle.value = app.vehicle || '';

    f.date.value = app.date 
        ? ((String(app.date).includes('T') || String(app.date).includes(':')) 
            ? new Date(app.date).toLocaleDateString('en-CA') 
            : String(app.date).split(/[T ]/)[0])
        : '';

    f.time.value = app.time || '';
    f.address.value = app.address || '';
    f.notes.value = app.notes || '';
    
    // Rebuild and select multiple services in hidden select
    const hiddenSelect = document.getElementById('modal-service-hidden');
    hiddenSelect.innerHTML = '';
    app.serviceIds.forEach(sid => {
        const service = services.find(s => s.id == sid);
        if (service) {
            const opt = new Option(service.name, service.id, true, true);
            opt.dataset.price = service.price;
            hiddenSelect.add(opt);
        }
    });
    
    const selectedNames = Array.from(hiddenSelect.selectedOptions).map(o => o.text);
    document.getElementById('selected-services-text').textContent = selectedNames.length > 0 ? selectedNames.join(', ') : "Select Services...";

    updatePriceFromService();

    // Legacy Support: If tech_id is missing, try to find tech by name
    let tId = app.tech_id;
    if (!tId && app.tech) {
         const t = technicians.find(tech => tech.name === app.tech);
         if (t) tId = t.id;
    }
    f.tech.value = tId || '';

    f.status.value = app.status || 'Booked';
    f.campaign.value = app.campaign_id || app.campaignId || '';
    f.price.value = app.price || 0;
    f.cut_percent.value = app.cut_percent || app.cutPercent || 0;
    f.cut_status.value = app.cut_status || app.cutStatus || 'Pending';

    handleAppointmentStatusChange(f.status);
}
async function deleteAppointment(id) {
    const app = appointments.find(a => a.id === id);
    if (!app) return;

    openConfirmationModal(
        'Delete Appointment',
        `Are you sure you want to delete the appointment for ${app.name}? This action cannot be undone.`,
        async () => {
            const response = await fetch(`http://localhost:5000/api/appointments/${id}`, {
                method: "DELETE"
            });

            if (!response.ok) {
                const errText = await response.text();
                console.error("Delete failed:", errText);
                openAlertModal("Error", "Failed to delete appointment");
                return;
            }

            await fetchAppointments();
            renderAppointments();
            renderDashboard();
        }
    );
}

// --- TECHNICIAN INVOICE LOGIC ---
function openTechInvoiceModal(techId, type = 'tech_payout') {
    const tech = technicians.find(t => Number(t.id) === Number(techId));
    if (!tech) return;

    const modal = document.getElementById('tech-invoice-modal');
    modal.dataset.techId = techId;
    modal.dataset.invoiceType = type;
    const isCustomer = type === 'customer';

    document.getElementById('tech-invoice-name').textContent = `${isCustomer ? 'Customer' : tech.name}`;

    // Appointments already inside active invoices OF THE SAME TYPE
    const invoicedAppointmentIds = invoices
        .filter(inv => inv.type === type)
        .flatMap(inv => inv.appointmentIds || []);

    const doneAppointments = appointments.filter(app => {
        const matchTech = (app.tech_id === tech.id || app.tech === tech.name);
        const isDone = app.status === 'Done';
        
        // Ensure IDs are compared as Numbers to avoid type mismatch
        const appId = Number(app.id);
        const notInvoiced = !invoicedAppointmentIds.some(id => Number(id) === appId);
        
        // Rely primarily on the invoices table record for both types
        // Using customer_invoiced flag as a fallback for customer type
        const customerCheck = (type === 'customer') ? (!app.customer_invoiced && notInvoiced) : notInvoiced;

        return matchTech && isDone && customerCheck;
    });

    const listContainer = document.getElementById('tech-invoice-appointments-list');

    if (doneAppointments.length === 0) {
        listContainer.innerHTML = `<p class="text-gray-500 text-center">No uninvoiced completed appointments found for this technician.</p>`;
    } else {
        const selectAllHtml = isCustomer ? '' : `
            <div class="sticky top-0 z-10 bg-gray-800 pb-2 mb-2 border-b border-gray-700">
                <label class="flex items-center justify-between w-full bg-gray-700/30 hover:bg-gray-700/50 p-3 rounded-lg cursor-pointer transition-colors border border-gray-600/30 group">
                    <span class="font-bold text-gray-300 select-none group-hover:text-white transition-colors">Select All Appointments</span>
                    <input type="checkbox" id="invoice-select-all" class="form-checkbox h-5 w-5 bg-gray-800 border-gray-500 text-blue-500 rounded focus:ring-offset-gray-900 focus:ring-2 focus:ring-blue-500 transition-transform transform group-active:scale-95" onchange="toggleAllInvoiceCheckboxes(this)">
                </label>
            </div>
        `;

        listContainer.innerHTML = selectAllHtml + doneAppointments.map(app => {
            const service = services.find(s => s.id == app.serviceId) || { name: 'N/A' };
            const agencyCut = Number(app.price || 0) * (Number(app.cutPercent || 0) / 100);
            const displayAmount = isCustomer ? Number(app.price || 0) : Number(app.price || 0) - agencyCut;
            const inputType = isCustomer ? 'radio' : 'checkbox';

            return `
                <label class="flex items-center bg-gray-900/40 p-3 rounded-lg hover:bg-gray-700/60 cursor-pointer border border-transparent hover:border-gray-600 transition-all mb-2">
                    <input type="${inputType}" name="invoice_item" class="form-${inputType} h-5 w-5 bg-gray-700 border-gray-600 text-blue-600 focus:ring-blue-500 rounded" value="${app.id}">
                    <div class="ml-4 flex-grow">
                        <div class="font-bold text-gray-200">${app.name} - <span class="text-blue-400">${service.name}</span></div>
                        <div class="text-xs text-gray-400 mt-0.5">${formatInvoiceDateOnly(app.date)} • ${isCustomer ? 'Total' : 'Earned'}: $${displayAmount.toFixed(2)}</div>
                    </div>
                </label>
            `;
        }).join('');
    }

    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function toggleAllInvoiceCheckboxes(source) {
    const checkboxes = document.querySelectorAll('#tech-invoice-appointments-list input[name="invoice_item"]');
    checkboxes.forEach(cb => cb.checked = source.checked);
}

function closeTechInvoiceModal() {
    document.getElementById('tech-invoice-modal').classList.add('hidden');
    document.getElementById('tech-invoice-modal').classList.remove('flex');
}

function formatInvoiceDateOnly(dateValue) {
    if (!dateValue) return '';
    // Split to get YYYY-MM-DD part only to avoid UTC shifts
    const datePart = String(dateValue).split(/[T ]/)[0];
    const parts = datePart.split('-');
    if (parts.length !== 3) return datePart;

    const [year, month, day] = parts;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${day}-${months[parseInt(month, 10) - 1]}-${year}`;
}


function getNextInvoiceNumber() {
    if (!invoices.length) return 1001;
    return Math.max(...invoices.map(inv => Number(inv.id) || 0)) + 1;
}

function buildInvoicePdf(invoice) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    const tech = technicians.find(t => t.id === invoice.techId);
    if (!tech) {
        openAlertModal('Error', 'Technician for this invoice not found!');
        return null;
    }

    const isCustomer = invoice.type === 'customer';
    const selectedApps = appointments.filter(app => (invoice.appointmentIds || []).includes(app.id));

    // --- PDF STYLING ---
    const primaryColor = '#2563EB'; // Blue-600
    const textColor = '#1F2937'; // Gray-800
    const secondaryColor = '#6B7280'; // Gray-500
    const headerBgColor = '#F3F4F6'; // Gray-100
    const borderColor = '#E5E7EB'; // Gray-200
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();

    // --- HEADER ---
    const logoImg = document.getElementById('nav-logo');
    if (logoImg && logoImg.src) {
        try {
            const imgFormat = logoImg.src.includes('png') ? 'PNG' : 'JPEG';
            doc.addImage(logoImg, imgFormat, 15, 12, 22, 22);
        } catch (e) {
            console.error("Error adding logo to PDF:", e);
        }
    }
    doc.setFontSize(24);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(primaryColor);
    doc.text(companyDetails.name, 40, 22);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(secondaryColor);
    doc.text(companyDetails.address, 40, 28);

     doc.setFontSize(isCustomer ? 20 : 28);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(textColor);
    doc.text(isCustomer ? 'CUSTOMER INVOICE' : 'INVOICE', pageW - 15, 25, { align: 'right' });

    // --- INVOICE & BILLING INFO ---
    let y = 50;
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(textColor);
    doc.text(isCustomer ? 'CUSTOMER:' : 'BILL TO:', 15, y);
    doc.text('INVOICE #:', pageW - 60, y);
    doc.text('DATE:', pageW - 60, y + 5);
    doc.text('STATUS:', pageW - 60, y + 10);

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(secondaryColor);
    if (isCustomer && selectedApps.length > 0) {
        const app = selectedApps[0];
        doc.text(app.name || '', 15, y + 5);
        doc.text(`${app.address || ''}${app.city ? ', ' + app.city : ''}`, 15, y + 10);
        doc.text(app.number || '', 15, y + 15);
    } else {
        doc.text(tech.name || '', 15, y + 5);
        doc.text(`${tech.address || ''}${tech.city ? ', ' + tech.city : ''}`, 15, y + 10);
        doc.text(tech.phone || '', 15, y + 15);
    }

    doc.text(String(invoice.id), pageW - 15, y, { align: 'right' });
    doc.text(formatInvoiceDateOnly(invoice.date), pageW - 15, y + 5, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(invoice.status === 'Paid' ? '#10B981' : '#F59E0B'); // Emerald-500 or Amber-500
    doc.text(invoice.status.toUpperCase(), pageW - 15, y + 10, { align: 'right' });

    y += 25;

    // --- TABLE HEADER ---
    const drawTableHeader = () => {
        doc.setFillColor(headerBgColor);
        doc.rect(15, y, pageW - 25, 10, 'F');
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(textColor);
        doc.text('Date', 18, y + 7);
        doc.text('Appointment Details', 45, y + 7);
        if (!isCustomer) {
            doc.text('Job Price', 135, y + 7, { align: 'right' });
            doc.text('Shop Cut', 165, y + 7, { align: 'right' });
        }
        doc.text(isCustomer ? "Total" : "Earned", pageW - 15, y + 7, { align: 'right' });
        y += 10;
    };
    drawTableHeader();

    // --- TABLE ROWS ---
    let rowNum = 0;
    let totalShopCut = 0;
    selectedApps.forEach(app => {
        const service = services.find(s => s.id == app.serviceId) || { name: 'N/A' };
        const jobPrice = Number(app.price || 0);
        const cutP = Number(app.cutPercent || app.cut_percent || 0);
        const agencyCut = jobPrice * (cutP / 100);
        const displayAmount = isCustomer ? jobPrice : jobPrice - agencyCut;
        totalShopCut += agencyCut;

        const dateText = formatInvoiceDateOnly(app.date);
        const clientServiceText = `${app.name} - ${service.name}`;
        const detailsWidth = isCustomer ? 140 : 85; // Fixed overlap glitch
        const wrappedClientService = doc.splitTextToSize(clientServiceText, detailsWidth);
        const textHeight = doc.getTextDimensions(wrappedClientService.join('\n')).h;
        const rowHeight = Math.max(15, textHeight + 8); // Add 8 for vertical padding

        if (y + rowHeight > pageH - 40) { // check for page break
            doc.addPage();
            y = 20;
            drawTableHeader(); // Redraw header on new page
        }

        // Alternating row color
        if (rowNum % 2 === 1) {
            doc.setFillColor('#FFFFFF'); // White
            doc.rect(15, y, pageW - 25, rowHeight, 'F');
        } else {
            doc.setFillColor(headerBgColor); // Light Gray
            doc.rect(15, y, pageW - 25, rowHeight, 'F');
        }
        
        const textY = y + 9; // Top margin for text inside row

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(secondaryColor);
        doc.text(dateText, 18, textY);
        doc.setTextColor(textColor);
        doc.text(wrappedClientService, 45, textY);
        
        if (!isCustomer) {
            doc.setTextColor(secondaryColor);
            doc.text(`$${jobPrice.toFixed(2)}`, 135, textY, { align: 'right' });
            doc.setTextColor('#F87171'); // Reddish for deduction
            doc.text(`-$${agencyCut.toFixed(2)}`, 165, textY, { align: 'right' });
        }
        
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(textColor);
        doc.text(`$${displayAmount.toFixed(2)}`, pageW - 15, textY, { align: 'right' });

        y += rowHeight;
        rowNum++;
    });

    // --- TOTALS ---
    if (y > pageH - 50) { // Add a page break if totals are too close to the edge
        doc.addPage();
        y = 25;
    }
    y += 8;
    doc.setLineWidth(0.5);
    doc.setDrawColor(borderColor);
    doc.line(pageW / 2, y, pageW - 15, y);
    y += 7;

    if (!isCustomer) {
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(secondaryColor);
        doc.text("Total Shop Cut:", pageW - 75, y);
        doc.text(`$${totalShopCut.toFixed(2)}`, pageW - 15, y, { align: 'right' });
        y += 7;
    }

    doc.setFontSize(12);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(textColor);
    doc.text(isCustomer ? "Total Amount Due:" : "Total Tech Earns:", pageW - 75, y);
    
    doc.setFontSize(14);
    doc.setTextColor(primaryColor);
    doc.text(`$${Number(invoice.totalAmount || 0).toFixed(2)}`, pageW - 15, y, { align: 'right' });

    // --- FOOTER ---
    const footerY = pageH - 20;
    doc.setLineWidth(0.2);
    doc.setDrawColor(borderColor);
    doc.line(15, footerY, pageW - 15, footerY);
    doc.setFontSize(9);
    doc.setTextColor(secondaryColor);
    doc.text("Thank you for your partnership!", 15, footerY + 8);
    doc.text(`Invoice generated on ${new Date().toLocaleDateString()}`, pageW - 15, footerY + 8, { align: 'right' });

    return doc;
}

async function generateTechInvoicePDF() {
    const modal = document.getElementById('tech-invoice-modal');
    const techId = parseInt(modal.dataset.techId);
    const invoiceType = modal.dataset.invoiceType || 'tech_payout';
    const tech = technicians.find(t => t.id === techId);

    if (!tech) {
        openAlertModal("Error", "Technician not found.");
        return;
    }

    const selectedCheckboxes = document.querySelectorAll(
        '#tech-invoice-appointments-list input[name="invoice_item"]:checked'
    );

    if (selectedCheckboxes.length === 0) {
        openAlertModal("Selection Required", 'Please select at least one appointment.');
        return;
    }

    const selectedAppIds = Array.from(selectedCheckboxes).map(cb => parseInt(cb.value));
    const selectedApps = appointments.filter(app => selectedAppIds.includes(app.id));

    let totalInvoiceAmount = 0;
    if (invoiceType === 'customer') {
        totalInvoiceAmount = selectedApps.reduce((sum, app) => sum + Number(app.price || 0), 0);
    } else {
        selectedApps.forEach(app => {
            const cutP = Number(app.cutPercent || app.cut_percent || 0);
            const agencyCut = Number(app.price || 0) * (cutP / 100);
            totalInvoiceAmount += Number(app.price || 0) - agencyCut;
        });
    }

  const payload = {
    tech_id: tech.id,
    type: invoiceType,
    date: new Date().toLocaleDateString('en-CA'), 
    status: 'Unpaid',
    total_amount: totalInvoiceAmount,
    appointment_ids: selectedAppIds
};

    const response = await fetch("http://localhost:5000/api/invoices", {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        let errorMsg = "Failed to save invoice to database";
        try {
            const errData = await response.json();
            errorMsg = errData.error || errorMsg;
        } catch (e) {}
        console.error("Invoice save failed:", errorMsg);
        openAlertModal("Error", errorMsg);
        return;
    }

    const savedInvoice = await response.json();

    const newInvoice = {
        id: Number(savedInvoice.id),
        techId: Number(savedInvoice.tech_id),
        type: savedInvoice.type,
        date: savedInvoice.date,
        appointmentIds: selectedAppIds,
        status: savedInvoice.status || 'Unpaid',
        totalAmount: Number(savedInvoice.total_amount || 0)
    };

    const doc = buildInvoicePdf(newInvoice);
    if (doc) {
        doc.save(`invoice-${newInvoice.id}.pdf`);
    }

    await fetchInvoices();
    await fetchAppointments(); // Ensure customer_invoiced flag is updated locally
    renderInvoices();
    renderDashboard();
    updateNotificationBadge();
    closeTechInvoiceModal();
}
function downloadInvoicePDF(invoiceId) {
    const invoice = invoices.find(inv => inv.id === invoiceId);
    if (!invoice) {
        openAlertModal('Error', 'Invoice not found!');
        return;
    }

    const doc = buildInvoicePdf(invoice);
    if (doc) {
        doc.save(`invoice-${invoice.id}.pdf`);
    }
}

function downloadAppointmentDetails(id, showCut = false) {
    const app = appointments.find(a => a.id === id);
    if (!app) return;
    const service = services.find(s => s.id == app.serviceId) || { name: 'Unknown' };
    
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const pageW = doc.internal.pageSize.getWidth();

    // --- PDF STYLING ---
    const primaryColor = '#2563EB'; // Blue-600
    const secondaryColor = '#4B5563'; // Gray-600
    const lightGray = '#F3F4F6'; // Gray-100
    const textColor = '#1F2937'; // Gray-800

    // --- HEADER ---
    const logoImg = document.getElementById('nav-logo');
    if (logoImg && logoImg.src) {
        try {
            const imgFormat = logoImg.src.includes('png') ? 'PNG' : 'JPEG';
            doc.addImage(logoImg, imgFormat, 15, 12, 22, 22);
        } catch (e) { console.error("Error adding logo to PDF:", e); }
    }
    doc.setFontSize(24);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(primaryColor);
    doc.text(companyDetails.name, 40, 22);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(secondaryColor);
    doc.text(companyDetails.address, 40, 28);

    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(textColor);
    doc.text('Appointment Details', pageW - 15, 25, { align: 'right' });
    doc.setFontSize(10);
    doc.setTextColor(secondaryColor);
    doc.text(`ID: #${app.id}`, pageW - 15, 31, { align: 'right' });

    // --- BODY ---
    let y = 50;

    // Helper to draw a section
    const drawSection = (title, fields) => {
        doc.setFillColor(lightGray);
        doc.roundedRect(15, y, pageW - 30, 10, 3, 3, 'F');
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(primaryColor);
        doc.text(title, 20, y + 7);
        y += 15;

        doc.setFontSize(11);
        doc.setTextColor(textColor);
        
        fields.forEach(([label, value]) => {
            doc.setFont('helvetica', 'bold');
            doc.text(`${label}:`, 20, y);
            doc.setFont('helvetica', 'normal');
            const wrappedValue = doc.splitTextToSize(String(value), pageW - 95);
            doc.text(wrappedValue, 65, y);
            y += Math.max(8, wrappedValue.length * 5);
        });
        y += 5; // padding after section
    };

    drawSection("Client Information", [
        ["Name", app.name],
        ["Contact", app.number || "N/A"],
        ["Vehicle", app.vehicle],
        ["Location", `${app.address || ''}, ${app.city}`]
    ]);

    drawSection("Job Details", [
        ["Date & Time", `${formatDateOnly(app.date)} at ${formatTimeAMPM(app.time)}`],
        ["Assigned Tech", app.tech || "N/A"],
        ["Service", service.name],
        ["Status", app.status],
        ["Notes", app.notes || "No additional notes."]
    ]);

    y += 5;
    doc.setLineWidth(0.5);
    doc.setDrawColor(lightGray);
    doc.line(15, y, pageW - 15, y);
    y += 10;

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(textColor);
    doc.text("Total Job Price:", pageW - 60, y, { align: 'right' });
    doc.setFontSize(16);
    doc.setTextColor(primaryColor);

    const displayPrice = Number(app.price || 0);
    doc.text(`$${displayPrice.toFixed(2)}`, pageW - 15, y, { align: 'right' });

    const pageH = doc.internal.pageSize.getHeight();
    doc.setLineWidth(0.2);
    doc.setDrawColor(secondaryColor);
    doc.line(15, pageH - 20, pageW - 15, pageH - 20);
    doc.setFontSize(9);
    doc.setTextColor(secondaryColor);
    doc.text("Thank you for your business!", pageW / 2, pageH - 12, { align: 'center' });

    doc.save(`appointment-${app.id}-${app.name}.pdf`);
}

// --- INVOICE MANAGEMENT ---
function renderInvoices() {
    const tbody = document.getElementById('invoices-body');
    const totalDisplay = document.getElementById('total-invoices-amount-display');
    const searchTerm = document.getElementById('invoice-search')
        ? document.getElementById('invoice-search').value.toLowerCase().trim()
        : '';

    let filteredInvoices = invoices;

    if (currentUser.role === 'technician') {
        filteredInvoices = invoices.filter(inv => Number(inv.techId) === Number(currentUser.id));
    } else if (globalCityFilter !== 'all') {
        filteredInvoices = invoices.filter(inv => {
            const tech = technicians.find(t => t.id === inv.techId);
            return tech && tech.city === globalCityFilter;
        });
    }

    // Strictly respect Global Time Filter
    filteredInvoices = filteredInvoices.filter(inv => isDateInRange(inv.date));

    // Sort by status: Unpaid first, then by ID descending
    // This ensures that invoices needing attention stay at the top.
    filteredInvoices.sort((a, b) => {
        if (a.status === 'Unpaid' && b.status !== 'Unpaid') return -1;
        if (a.status !== 'Unpaid' && b.status === 'Unpaid') return 1;
        return b.id - a.id;
    });

    if (searchTerm) {
        filteredInvoices = filteredInvoices.filter(inv => {
            const tech = technicians.find(t => t.id === inv.techId) || { name: '' };
            const formattedDate = formatInvoiceDateOnly(inv.date).toLowerCase();
            return String(inv.id).includes(searchTerm) ||
                   tech.name.toLowerCase().includes(searchTerm) ||
                   String(inv.status || '').toLowerCase().includes(searchTerm) ||
                   formattedDate.includes(searchTerm);
        });
    }

    if (filteredInvoices.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="p-4 text-center text-gray-500">No invoices found.</td></tr>`;
        if (totalDisplay) totalDisplay.textContent = '$0.00';
        return;
    }

    let totalInvoicedAmount = 0;
    tbody.innerHTML = filteredInvoices.map(inv => {
        const tech = technicians.find(t => t.id === Number(inv.techId)) || { name: 'Unknown' };
        
        // Calculate Total Jobs Amount (Sum of full Prices)
        const relatedApps = appointments.filter(app => (inv.appointmentIds || []).map(Number).includes(Number(app.id)));
        const totalJobsAmount = relatedApps.reduce((sum, app) => sum + Number(app.price || 0), 0);
        
        const statusColor = inv.status === 'Paid' ? 'text-emerald-400' : 'text-yellow-400';
        totalInvoicedAmount += totalJobsAmount;
        const typeLabel = inv.type === 'customer' ? '<span class="text-[10px] bg-emerald-900/50 text-emerald-400 px-1 rounded ml-1">CUST</span>' : '';

        let statusButton = '';
        if (currentUser.role !== 'technician') {
            statusButton = inv.status === 'Unpaid' 
                ? `<button onclick="toggleInvoiceStatus(${inv.id}, 'Unpaid')" class="text-xs bg-emerald-600 text-white font-semibold py-1 px-3 rounded hover:bg-emerald-700 transition-colors">Mark Paid</button>`
                : `<button onclick="toggleInvoiceStatus(${inv.id}, 'Paid')" class="text-xs bg-yellow-600 text-white font-semibold py-1 px-3 rounded hover:bg-yellow-700 transition-colors">Mark Unpaid</button>`;
        }

        return `
            <tr class="hover:bg-white/5 transition-all border-b border-white/5 last:border-0">
                <td class="px-4 py-3 text-xs text-gray-400 font-mono">#${inv.id}${typeLabel}</td>
                <td class="px-4 py-3 text-sm">${formatInvoiceDateOnly(inv.date)}</td>
                <td class="px-4 py-3 font-medium hidden sm:table-cell">${tech.name}</td>
                <td class="px-4 py-3 text-right font-mono font-bold">$${totalJobsAmount.toFixed(2)}</td>
                <td class="px-4 py-3 text-center font-bold ${statusColor}">${inv.status}</td>
                <td class="px-4 py-3 text-center">
                    ${statusButton}
                    <button onclick="viewInvoiceDetails(${inv.id})" class="ml-2 text-xs bg-gray-700 text-white font-semibold py-1 px-3 rounded hover:bg-gray-600">Details</button>
                    <button onclick="downloadInvoicePDF(${inv.id})" class="ml-2 text-xs bg-gray-600 text-gray-200 font-semibold py-1 px-3 rounded hover:bg-gray-500">Download</button>
                    ${(currentUser.role === 'admin' || currentUser.role === 'employee') ? `<button onclick="undoInvoice(${inv.id})" class="ml-2 text-xs bg-red-800 text-red-300 font-semibold py-1 px-3 rounded hover:bg-red-700 hover:text-white">Undo</button>` : ''}
                </td>
            </tr>
        `;
    }).join('');

    if (totalDisplay) totalDisplay.textContent = `$${totalInvoicedAmount.toFixed(2)}`;
}
async function toggleInvoiceStatus(invoiceId, currentStatus) {
    const invoice = invoices.find(inv => inv.id === invoiceId);
    if (!invoice) return;

    const nextStatus = currentStatus === 'Paid' ? 'Unpaid' : 'Paid';
    openConfirmationModal(
        `Mark as ${nextStatus}`,
        `Are you sure you want to mark invoice #${invoiceId} as ${nextStatus}?`,
        async () => {
            const response = await fetch(`http://localhost:5000/api/invoices/${invoiceId}/status`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: nextStatus })
            });

            if (!response.ok) {
                const errText = await response.text();
                console.error("Mark paid failed:", errText);
                openAlertModal("Error", "Failed to mark invoice as paid");
                return;
            }

            await fetchInvoices();
            await fetchAppointments();
            renderInvoices();
            renderAppointments();
            updateNotificationBadge();
            renderDashboard();
        }
    );
}

function undoInvoice(invoiceId) {
    openConfirmationModal(
        'Undo Invoice',
        `Are you sure you want to undo invoice #${invoiceId}? This will mark the jobs as unpaid and remove the invoice.`,
        async () => {
            const response = await fetch(`http://localhost:5000/api/invoices/${invoiceId}`, {
                method: "DELETE"
            });

            if (!response.ok) {
                const errText = await response.text();
                console.error("Undo invoice failed:", errText);
                openAlertModal("Error", "Failed to undo invoice: " + errText);
                return;
            }

            // Also remove any associated bank receipt from local storage
            const fullData = JSON.parse(localStorage.getItem('accountingData') || '{}');
            let dataModified = false;
            for (const monthKey in fullData) {
                for (const cityKey in fullData[monthKey]) {
                    const cityData = fullData[monthKey][cityKey];
                    if (cityData.bankReceipts && Array.isArray(cityData.bankReceipts)) {
                        const originalLength = cityData.bankReceipts.length;
                        cityData.bankReceipts = cityData.bankReceipts.filter(r => r.invoiceId != invoiceId);
                        if (cityData.bankReceipts.length < originalLength) {
                            dataModified = true;
                        }
                    }
                }
            }
            if (dataModified) {
                localStorage.setItem('accountingData', JSON.stringify(fullData));
            }

            await fetchInvoices();
            await fetchAppointments(); // Refetch to update cut_status
            rerenderCurrentView(); // This will call renderInvoices, renderAppointments, etc.
        }
    );
}

function viewInvoiceDetails(invoiceId) {
    const invoice = invoices.find(inv => inv.id === invoiceId);
    if (!invoice) return;

    const tech = technicians.find(t => t.id === invoice.techId) || { name: 'Unknown' };
    
    const relatedApps = appointments.filter(app => (invoice.appointmentIds || []).map(Number).includes(Number(app.id)));
    const totalShopCut = relatedApps.reduce((sum, app) => {
        return sum + (Number(app.price || 0) * (Number(app.cutPercent || app.cut_percent || 0) / 100));
    }, 0);

    document.getElementById('detail-invoice-id').textContent = invoice.id;
    document.getElementById('detail-invoice-tech').textContent = tech.name;
    document.getElementById('detail-invoice-total').textContent = `$${totalShopCut.toFixed(2)}`;

    const tbody = document.getElementById('detail-invoice-appointments-body');

    if (relatedApps.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="p-4 text-center text-gray-500">No appointments found.</td></tr>`;
    } else {
        tbody.innerHTML = relatedApps.map(app => {
            const service = services.find(s => s.id === app.serviceId) || { name: 'N/A' };
            const shopCut = Number(app.price || 0) * (Number(app.cutPercent || app.cut_percent || 0) / 100);
            
            return `
                <tr class="hover:bg-gray-800 border-b border-gray-700/50 last:border-0">
                    <td class="px-4 py-2 text-gray-300">${formatInvoiceDateOnly(app.date)}</td>
                    <td class="px-4 py-2">
                        <div class="text-white font-bold">${app.name}</div>
                        <div class="text-xs text-gray-500">${app.vehicle}</div>
                    </td>
                    <td class="px-4 py-2 text-gray-300">${service.name}</td>
                    <td class="px-4 py-2 text-right font-mono text-gray-400">$${Number(app.price).toFixed(2)}</td>
                    <td class="px-4 py-2 text-right font-mono text-emerald-400">$${shopCut.toFixed(2)}</td>
                </tr>
            `;
        }).join('');
    }

    const modal = document.getElementById('invoice-details-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeInvoiceDetailsModal() {
    const modal = document.getElementById('invoice-details-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

function openDeletePaidInvoicesModal() {
    const list = document.getElementById('paid-invoices-list');
    list.innerHTML = '';
    
    // Filter for Paid invoices only
    const paidInvoices = invoices.filter(inv => inv.status === 'Paid');
    
    if (paidInvoices.length === 0) {
        list.innerHTML = '<p class="text-gray-400 text-center py-4">No paid invoices found.</p>';
    } else {
        paidInvoices.forEach(inv => {
            const tech = technicians.find(t => t.id === inv.techId) || { name: 'Unknown' };
            const div = document.createElement('div');
            div.className = 'flex items-center gap-3 bg-gray-800 p-3 rounded border border-gray-700 hover:bg-gray-700 transition';
            div.innerHTML = `
                <input type="checkbox" value="${inv.id}" class="paid-invoice-checkbox form-checkbox h-5 w-5 bg-gray-700 border-gray-600 text-red-500 rounded focus:ring-red-500 cursor-pointer">
                <div class="flex-grow cursor-default">
                    <p class="text-white font-bold text-sm">Invoice #${inv.id} - ${tech.name}</p>
                    <p class="text-xs text-gray-400">Date: ${formatInvoiceDateOnly(inv.date)} • Amount: $${Number(inv.totalAmount).toFixed(2)}</p>
                </div>
            `;
            list.appendChild(div);
        });
    }
    
    document.getElementById('delete-paid-invoices-modal').classList.remove('hidden');
    document.getElementById('delete-paid-invoices-modal').classList.add('flex');
}

function closeDeletePaidInvoicesModal() {
    document.getElementById('delete-paid-invoices-modal').classList.add('hidden');
    document.getElementById('delete-paid-invoices-modal').classList.remove('flex');
}

async function deleteSelectedPaidInvoices() {
    const checkboxes = document.querySelectorAll('.paid-invoice-checkbox:checked');
    if (checkboxes.length === 0) {
        openAlertModal("Selection Required", "Please select at least one invoice to delete.");
        return;
    }
    
    openConfirmationModal('Delete Invoices', `Are you sure you want to PERMANENTLY delete ${checkboxes.length} invoices AND their associated appointments? This cannot be undone.`, async () => {
        const idsToDelete = Array.from(checkboxes).map(cb => cb.value);
    
        // Process deletions sequentially to avoid overwhelming server or race conditions
        for (const id of idsToDelete) {
            try {
                const response = await fetch(`http://localhost:5000/api/invoices/${id}/cascade`, {
                    method: "DELETE"
                });
                
                if (!response.ok) {
                    const err = await response.text();
                    console.error(`Failed to delete invoice ${id}:`, err);
                }
            } catch (error) {
                console.error(`Error deleting invoice ${id}:`, error);
            }
        }

        closeDeletePaidInvoicesModal();
        
        // Refresh all relevant data
        await fetchInvoices();
        await fetchAppointments();
        renderInvoices();
        renderAppointments();
        renderDashboard();
        updateNotificationBadge();
    });
}
// --- 5. DASHBOARD LOGIC ---
// --- 6. ACCOUNTS LOGIC (Unified Replacement) ---
async function renderAccounts() {
    const accountsData = getAccountsLocalData();
    switchAccountsTab(currentAccountsTab, false);

    // Common Calculations
    const filteredInvoices = (globalCityFilter === 'all' ? invoices : invoices.filter(inv => {
        const tech = technicians.find(t => t.id === inv.techId);
        return tech && tech.city === globalCityFilter;
    })).filter(inv => isDateInRange(inv.date));

    const settledInvoicesIds = new Set(accountsData.settlements.map(s => Number(s.invoiceId)));
    let pendingPaidInvoices = filteredInvoices.filter(inv => inv.status === 'Paid' && !settledInvoicesIds.has(inv.id));

    // Apply search filter for unsettled invoices
    if (accountsUnsettledSearchTerm) {
        pendingPaidInvoices = pendingPaidInvoices.filter(inv => {
            const tech = technicians.find(t => t.id === Number(inv.techId)) || { name: 'Unknown' };
            return String(inv.id).includes(accountsUnsettledSearchTerm) || 
                   tech.name.toLowerCase().includes(accountsUnsettledSearchTerm);
        });
    }

    const categoryFilter = document.getElementById('settled-category-filter');
    if (categoryFilter && categoryFilter.options.length <= 1) {
        accountsData.categories.forEach(cat => {
            const opt = new Option(cat, cat);
            categoryFilter.add(opt);
        });
    }

    const selectedCategory = categoryFilter?.value || 'all';
    const baseFilteredSettlements = accountsData.settlements.filter(s => isDateInRange(s.date) && (globalCityFilter === 'all' || s.city === globalCityFilter || s.city === 'all'));

    let filteredSettlements = baseFilteredSettlements;
    
    if (selectedCategory !== 'all') {
        filteredSettlements = filteredSettlements.filter(s => s.category === selectedCategory);
    }

    const filteredAdPayments = accountsData.adPayments.filter(p => isDateInRange(p.date) && (globalCityFilter === 'all' || p.city === globalCityFilter || p.city === 'all'));
    const filteredSalaries = salaries.filter(s => isDateInRange(s.date) && (globalCityFilter === 'all' || s.city === globalCityFilter || s.city === 'all'));
    const filteredWithdrawals = accountsData.withdrawals.filter(w => isDateInRange(w.date) && (globalCityFilter === 'all' || w.city === globalCityFilter || w.city === 'all'));
    const filteredOthers = accountsData.others.filter(o => isDateInRange(o.date) && (globalCityFilter === 'all' || o.city === globalCityFilter || o.city === 'all'));

    // NEW: Calculate Revenue based on Cut from Paid Invoices (not manual settlements)
    const paidInvoices = filteredInvoices.filter(inv => inv.status === 'Paid');
    const totalPaidCuts = paidInvoices.reduce((sum, inv) => {
        const relatedApps = appointments.filter(app => (inv.appointmentIds || []).map(Number).includes(Number(app.id)));
        const invCut = relatedApps.reduce((appSum, app) => {
            const price = Number(app.price || 0);
            const percent = Number(app.cutPercent || app.cut_percent || 0);
            return appSum + (price * (percent / 100));
        }, 0);
        return sum + invCut;
    }, 0);

    const totalExpenses = filteredAdPayments.reduce((sum, p) => sum + Number(p.amount), 0) + 
                          filteredSalaries.filter(s => s.status === 'Paid').reduce((sum, s) => sum + Number(s.amount), 0) + 
                          filteredWithdrawals.reduce((sum, w) => sum + Number(w.amount), 0) + 
                          filteredOthers.reduce((sum, o) => sum + Number(o.amount), 0);

    const netRevenue = totalPaidCuts - totalExpenses;

    if (currentAccountsTab === 'dashboard') {
        document.getElementById('accounts-kpi-revenue').textContent = `$${netRevenue.toFixed(2)}`;
        document.getElementById('accounts-kpi-settled').textContent = `$${totalPaidCuts.toFixed(2)}`;
        document.getElementById('accounts-kpi-expenses').textContent = `$${totalExpenses.toFixed(2)}`;
        updateAccountsCharts(baseFilteredSettlements, filteredAdPayments, filteredSalaries, filteredWithdrawals, filteredOthers);
    } else {
        const pendingList = document.getElementById('accounts-pending-invoices');
        pendingList.innerHTML = pendingPaidInvoices.length === 0 ? '<p class="col-span-full text-center text-gray-500 py-4">No pending paid invoices found.</p>' : 
            pendingPaidInvoices.map(inv => {
                const tech = technicians.find(t => t.id === inv.techId) || { name: 'Unknown' };
                
                // Calculate actual Shop Cut for display
                const relatedApps = appointments.filter(app => (inv.appointmentIds || []).map(Number).includes(Number(app.id)));
                const shopCut = relatedApps.reduce((sum, app) => {
                    return sum + (Number(app.price || 0) * (Number(app.cutPercent || app.cut_percent || 0) / 100));
                }, 0);

                return `<div class="glass p-4 rounded-xl border border-white/5 flex justify-between items-center group"><div><p class="font-bold text-white">#${inv.id} - ${tech.name}</p><p class="text-xs text-gray-500">${formatInvoiceDateOnly(inv.date)}</p></div><div class="text-right"><p class="text-emerald-400 font-mono font-bold">$${shopCut.toFixed(2)}</p><button onclick="settleInvoiceFromAccounts(${inv.id})" class="mt-1 bg-emerald-600/20 hover:bg-emerald-600 text-emerald-400 hover:text-white px-3 py-1 rounded text-[10px] font-bold transition-all border border-emerald-500/30">SETTLE</button></div></div>`;
            }).join('');

        document.getElementById('accounts-settled-table').innerHTML = filteredSettlements.length === 0 ? '<tr><td colspan="6" class="p-4 text-center text-gray-500">No settled transactions found.</td></tr>' : 
            filteredSettlements.map((s, idx) => `<tr class="hover:bg-gray-800/50">
                <td class="p-3 text-xs text-gray-400">${s.date}</td><td class="p-3">From Inv #${s.invoiceId}</td>
                <td class="p-3"><span class="px-2 py-0.5 rounded bg-gray-700 text-[10px] text-gray-300 font-bold">${s.category || 'General'}</span></td>
                <td class="p-3 text-right text-emerald-400 font-mono font-bold">$${Number(s.amount).toFixed(2)}</td>
                <td class="p-3 text-center"><span class="text-[10px] font-black uppercase text-emerald-500">SETTLED</span></td>
                <td class="p-3 text-center flex items-center justify-center gap-2">
                    <button onclick="viewSettlementNotes(${idx})" class="text-blue-400 hover:text-blue-300 text-[10px] font-bold" title="View Notes">NOTES</button>
                    <button onclick="undoSettlement(${idx})" class="text-red-500 hover:text-red-400 text-[10px] font-bold">UNDO</button>
                </td></tr>`).join('');

        const systemTotalAdSpent = campaigns.filter(c => isDateInRange(c.startDate) && (globalCityFilter === 'all' || c.city === globalCityFilter)).reduce((sum, c) => sum + Number(c.spent), 0);
        const totalAdPaid = filteredAdPayments.reduce((sum, p) => sum + Number(p.amount), 0);
        document.getElementById('accounts-ad-system-total').textContent = `$${systemTotalAdSpent.toFixed(2)}`;
        document.getElementById('accounts-ad-paid-total').textContent = `$${totalAdPaid.toFixed(2)}`;

        // Populate Campaign Dropdown in Ad Spent Tracker
        const adCampSelect = document.querySelector('#view-accounts select[name="campaignId"]');
        if (adCampSelect) {
            const currentVal = adCampSelect.value;
            const filteredCamps = globalCityFilter === 'all' ? campaigns : campaigns.filter(c => c.city === globalCityFilter);
            adCampSelect.innerHTML = '<option value="">Select Campaign</option>' + 
                filteredCamps.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
            if (currentVal) adCampSelect.value = currentVal;
        }

        // Render Ad Payment History
        const adHistoryContainer = document.getElementById('accounts-ad-payments-list');
        if (adHistoryContainer) {
            adHistoryContainer.innerHTML = accountsData.adPayments.map((p, idx) => {
                if (!isDateInRange(p.date) || (globalCityFilter !== 'all' && p.city !== globalCityFilter && p.city !== 'all')) return '';
                const camp = campaigns.find(c => Number(c.id) === Number(p.campaignId));
                const campDisplay = camp ? camp.name : 'Unknown Campaign';
                return `<div class="flex justify-between items-center bg-white/5 p-2 rounded text-[10px] border border-white/5 mb-1 group">
                    <div class="flex-grow">
                        <div class="flex justify-between items-baseline mb-0.5">
                            <span class="text-gray-400 font-medium">${p.date} • <span class="text-blue-400">${campDisplay}</span></span>
                            <span class="text-white font-black">$${Number(p.amount).toFixed(2)}</span>
                        </div>
                        <p class="text-gray-500 italic truncate max-w-[150px]">${p.notes || ''}</p>
                    </div>
                    <button onclick="deleteAccountsAdPayment(${idx})" class="text-red-500 hover:text-red-400 font-bold ml-2 opacity-0 group-hover:opacity-100 transition-opacity">&times;</button>
                </div>`;
            }).join('');
        }

        document.getElementById('accounts-salaries-table').innerHTML = (filteredSalaries.length === 0 && filteredWithdrawals.length === 0) ? '<tr><td colspan="4" class="py-4 text-center text-gray-600">No records found.</td></tr>' : 
            [...filteredSalaries.map(s => ({...s, display: s.employee_name || s.name, type: 'salary'})), ...accountsData.withdrawals.map((w, idx) => ({...w, display: w.desc, type: 'withdrawal', originalIdx: idx}))]
            .filter(item => isDateInRange(item.date) && (globalCityFilter === 'all' || item.city === globalCityFilter || !item.city || item.city === 'all'))
            .map(item => `<tr><td class="py-2"><p class="text-white font-medium">${item.display}</p><p class="text-[10px] text-gray-500">${item.date}</p></td><td class="py-2 text-right font-mono text-red-400">$${Number(item.amount).toFixed(2)}</td><td class="py-2 text-center"><div class="flex items-center justify-center gap-2"><span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${item.status === 'Paid' ? 'bg-green-900/50 text-green-400' : (item.type === 'withdrawal' ? 'bg-blue-900/50 text-blue-400' : 'bg-yellow-900/50 text-yellow-400')}">${item.status || 'PROCESSED'}</span>${item.type === 'withdrawal' ? `<button onclick="deleteAccountsWithdrawal(${item.originalIdx})" class="text-red-500 ml-1 font-bold hover:text-red-400 transition-colors">&times;</button>` : ''}</div></td></tr>`).join('');

        document.getElementById('accounts-others-table').innerHTML = accountsData.others.length === 0 ? '<tr><td colspan="4" class="py-4 text-center text-gray-500">No expenses found.</td></tr>' : 
            accountsData.others.map((o, idx) => {
                if (!isDateInRange(o.date) || (globalCityFilter !== 'all' && o.city !== globalCityFilter && o.city !== 'all')) return '';
                return `<tr><td class="py-2 text-gray-400">${o.date}</td><td class="py-2 text-white">${o.desc}</td><td class="py-2 text-right text-purple-400">$${Number(o.amount).toFixed(2)}</td><td class="py-2 text-center"><button onclick="deleteAccountsOtherExpense(${idx})" class="text-red-500 hover:text-red-400 font-bold transition-colors">&times;</button></td></tr>`;
            }).join('');
        
        const expenseTypeSelect = document.querySelector('#view-accounts select[name="type"]');
        if (expenseTypeSelect) handleAccountsExpenseTypeChange(expenseTypeSelect.value);
    }
}

function handleAccountsUnsettledSearch(val) {
    accountsUnsettledSearchTerm = val.toLowerCase();
    renderAccounts();
}

function switchAccountsTab(tab, shouldRender = true) {
    currentAccountsTab = tab;
    ['dashboard', 'operations'].forEach(t => {
        const btn = document.getElementById(`accounts-tab-btn-${t}`);
        const div = document.getElementById(`accounts-tab-${t}`);
        if (btn && div) {
            if (t === tab) { btn.className = "px-4 py-2 text-sm font-medium text-white border-b-2 border-blue-500"; div.classList.remove('hidden'); }
            else { btn.className = "px-4 py-2 text-sm font-medium text-gray-400 hover:text-white border-b-2 border-transparent"; div.classList.add('hidden'); }
        }
    });
    if (shouldRender) renderAccounts();
}

function getAccountsLocalData() {
    return JSON.parse(localStorage.getItem('accountsData') || '{"settlements":[], "adPayments":[], "withdrawals":[], "others":[], "categories":["PayPal", "Chase", "Cash", "Stripe"]}');
}
function saveAccountsLocalData(accountsData) { localStorage.setItem('accountsData', JSON.stringify(accountsData)); renderAccounts(); }

async function settleInvoiceFromAccounts(invoiceId) {
    const inv = invoices.find(i => i.id === invoiceId);
    if (!inv) return;
    
    const data = getAccountsLocalData();
    const modal = document.getElementById('settlement-modal');
    const form = modal.querySelector('form');
    const select = document.getElementById('settlement-category-select');
    
    // Calculate shop cut for pre-filling
    const relatedApps = appointments.filter(app => (inv.appointmentIds || []).map(Number).includes(Number(app.id)));
    const totalShopCut = relatedApps.reduce((sum, app) => {
        return sum + (Number(app.price || 0) * (Number(app.cutPercent || app.cut_percent || 0) / 100));
    }, 0);

    form.invoiceId.value = invoiceId;
    form.date.value = new Date().toLocaleDateString('en-CA');
    form.amount.value = totalShopCut.toFixed(2);
    select.innerHTML = data.categories.map(c => `<option value="${c}">${c}</option>`).join('');
    
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeSettlementModal() {
    document.getElementById('settlement-modal').classList.add('hidden');
    document.getElementById('settlement-modal').classList.remove('flex');
}

async function handleSettlementSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const invoiceId = Number(fd.get('invoiceId'));
    const inv = invoices.find(i => i.id === invoiceId);
    if (!inv) return;

    const accountsData = getAccountsLocalData();
    const tech = technicians.find(t => t.id === inv.techId);

    accountsData.settlements.push({
        invoiceId: inv.id,
        date: fd.get('date'),
        amount: Number(fd.get('amount')),
        category: fd.get('category'),
        notes: fd.get('notes') || "",
        city: tech ? tech.city : 'all'
    });
    
    saveAccountsLocalData(accountsData);
    closeSettlementModal();
}

function undoSettlement(idx) {
    openConfirmationModal("Undo Settlement", "Remove this transaction from settled records?", () => {
        const accountsData = getAccountsLocalData();
        accountsData.settlements.splice(idx, 1);
        saveAccountsLocalData(accountsData);
    });
}

function viewSettlementNotes(idx) {
    const accountsData = getAccountsLocalData();
    const settlement = accountsData.settlements[idx];
    openAlertModal('Settlement Notes', settlement.notes || 'No notes recorded for this transaction.');
}

function handleAccountsAdPayment(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const accountsData = getAccountsLocalData();
    accountsData.adPayments.push({ date: fd.get('date'), amount: parseFloat(fd.get('amount')), notes: fd.get('notes'), campaignId: fd.get('campaignId'), city: globalCityFilter === 'all' ? 'all' : globalCityFilter });
    saveAccountsLocalData(accountsData); e.target.reset();
}

function deleteAccountsAdPayment(idx) {
    const data = getAccountsLocalData();
    data.adPayments.splice(idx, 1);
    saveAccountsLocalData(data);
}

function handleAccountsExpenseTypeChange(type) {
    const container = document.getElementById('accounts-expense-subject-container');
    if (!container) return;
    if (type === 'salary') {
        container.innerHTML = `<label class="text-[10px] font-bold text-gray-500 uppercase ml-1">Employee</label><select name="subject" required class="w-full input-glass p-2 text-sm">${employees.map(e => `<option value="${e.name}" data-city="${e.city}" data-salary="${e.salary}">${e.name}</option>`).join('')}</select>`;
    } else if (type === 'withdrawal') {
        container.innerHTML = `
            <label class="text-[10px] font-bold text-gray-500 uppercase ml-1">Admin</label>
            <select name="subject" required class="w-full input-glass p-2 text-sm mb-3">${admins.map(a => `<option value="${a.name}">${a.name}</option>`).join('')}</select>
        `;
    } else {
        container.innerHTML = `<label class="text-[10px] font-bold text-gray-500 uppercase ml-1">Description</label><input type="text" name="subject" placeholder="e.g. Office Supplies" required class="w-full input-glass p-2 text-sm">`;
    }
}

async function handleAccountsExpenseSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const type = fd.get('type');
    const subject = fd.get('subject');
    const amount = parseFloat(fd.get('amount'));
    const date = fd.get('date');
    let city = 'all'; 

    // If it's a salary, try to get the assigned city from the selected employee option
    if (type === 'salary') {
        const select = e.target.querySelector('select[name="subject"]');
        const selectedOption = select.options[select.selectedIndex];
        if (selectedOption) city = selectedOption.dataset.city || 'all';

        await fetch("http://localhost:5000/api/salaries", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ employee_name: subject, amount, date, city, status: 'Unpaid' }) });
        await fetchSalaries();
    } else if (type === 'withdrawal') {
        const accountsData = getAccountsLocalData();
        accountsData.withdrawals.push({ desc: subject, amount, date, city });
        saveAccountsLocalData(accountsData);
    } else {
        const accountsData = getAccountsLocalData();
        accountsData.others.push({ desc: subject, amount, date, city });
        saveAccountsLocalData(accountsData);
    }
    e.target.reset(); renderAccounts();
}

function deleteAccountsWithdrawal(idx) {
    const data = getAccountsLocalData();
    data.withdrawals.splice(idx, 1);
    saveAccountsLocalData(data);
}

function deleteAccountsOtherExpense(idx) {
    const data = getAccountsLocalData();
    data.others.splice(idx, 1);
    saveAccountsLocalData(data);
}

function openManageCategoriesModal() {
    const data = getAccountsLocalData();
    const list = data.categories.map(c => `<div class="flex justify-between items-center bg-gray-900/50 p-2 rounded mb-1"><span>${c}</span><button onclick="removeAccountsCategory('${c}')" class="text-red-500 font-bold">&times;</button></div>`).join('');
    document.getElementById('categories-list').innerHTML = list;
    document.getElementById('manage-categories-modal').classList.remove('hidden');
    document.getElementById('manage-categories-modal').classList.add('flex');
}

function closeManageCategoriesModal() {
    document.getElementById('manage-categories-modal').classList.add('hidden');
    document.getElementById('manage-categories-modal').classList.remove('flex');
}

function removeAccountsCategory(name) {
    const data = getAccountsLocalData();
    data.categories = data.categories.filter(c => c !== name);
    saveAccountsLocalData(data);
    openManageCategoriesModal();
}

function handleAddCategory(e) {
    e.preventDefault();
    const name = new FormData(e.target).get('categoryName');
    const data = getAccountsLocalData();
    if (!data.categories.includes(name)) {
        data.categories.push(name);
        saveAccountsLocalData(data);
        openManageCategoriesModal();
    }
    e.target.reset();
}

let accountsTrendChart = null;
let accountsDistChart = null;
let accountsCategoryChart = null;

function updateAccountsCharts(settlements, ads, salaries, withdrawals, others) {
    const trendCtx = document.getElementById('accounts-trend-chart');
    const distCtx = document.getElementById('accounts-dist-chart');
    const catCtx = document.getElementById('accounts-category-chart');
    if (!trendCtx || !distCtx || !catCtx) return;
    if (accountsTrendChart) accountsTrendChart.destroy();
    if (accountsDistChart) accountsDistChart.destroy();
    if (accountsCategoryChart) accountsCategoryChart.destroy();

    const totalWithdrawals = withdrawals.reduce((sum, w) => sum + Number(w.amount), 0);
    const totalSalaries = salaries.filter(s => s.status === 'Paid').reduce((sum, s) => sum + Number(s.amount), 0);
    const totalOthers = others.reduce((sum, o) => sum + Number(o.amount), 0);
    const totalAds = ads.reduce((sum, p) => sum + Number(p.amount), 0);

    accountsDistChart = new Chart(distCtx, {
        type: 'doughnut',
        data: {
            labels: ['Ad Spent', 'Salaries', 'Withdrawals', 'General'],
            datasets: [{
                data: [totalAds, totalSalaries, totalWithdrawals, totalOthers],
                backgroundColor: ['#ef4444', '#3b82f6', '#f59e0b', '#8b5cf6'],
                borderWidth: 0
            }]
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: '#9ca3af', font: { size: 10 } } } } }
    });

    accountsTrendChart = new Chart(trendCtx, {
        type: 'bar',
        data: {
            labels: ['Current Period'],
            datasets: [
                { label: 'Revenue (Settled)', data: [settlements.reduce((sum, s) => sum + Number(s.amount), 0)], backgroundColor: '#10b981' },
                { label: 'Expenses (Total)', data: [totalAds + totalSalaries + totalWithdrawals + totalOthers], backgroundColor: '#ef4444' }
            ]
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { x: { ticks: { color: '#9ca3af' } }, y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#9ca3af' } } }, plugins: { legend: { labels: { color: '#9ca3af' } } } }
    });

    const categoryTotals = {};
    settlements.forEach(s => {
        const cat = s.category || 'General';
        categoryTotals[cat] = (categoryTotals[cat] || 0) + Number(s.amount);
    });

    accountsCategoryChart = new Chart(catCtx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(categoryTotals),
            datasets: [{
                data: Object.values(categoryTotals),
                backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { position: 'bottom', labels: { color: '#9ca3af', font: { size: 10 } } }
            }
        }
    });
}

function openCustomerInvoiceModal(techId) {
    openTechInvoiceModal(techId, 'customer');
}

// --- 7. REPORTS ---
function generateReportData(startDate, endDate) {
    // Helper to check if a date is within the report's specific range
    const isDateInReportRange = (dateStr) => {
        const target = normalizeDate(dateStr);
        if (!target) return false;
        const start = normalizeDate(startDate);
        const end = normalizeDate(endDate);

        if (start && target < start) return false;
        if (end && target > end) return false;
        return true;
    };

    // Apply city filter first
    const cityFilteredAppointments = globalCityFilter === 'all' ? appointments : appointments.filter(a => a.city === globalCityFilter);
    const cityFilteredTechs = globalCityFilter === 'all' ? technicians : technicians.filter(t => t.city === globalCityFilter);

    const filteredAppointments = cityFilteredAppointments.filter(a => isDateInReportRange(a.date));

    // Get all financial records from ledger
    const accountsData = getAccountsLocalData();
    const recordedAdPayments = (accountsData.adPayments || []).filter(p => 
        isDateInReportRange(p.date) && (globalCityFilter === 'all' || p.city === globalCityFilter || p.city === 'all')
    );

    // User requested: Agency cut received when invoice is marked as PAID in the selected window
    const paidInvoicesInRange = invoices.filter(inv => 
        inv.status === 'Paid' && 
        isDateInReportRange(inv.date) &&
        (globalCityFilter === 'all' || cityFilteredTechs.some(t => t.id === inv.techId))
    );
    
    let cutsReceived = 0;
    paidInvoicesInRange.forEach(inv => {
        const relatedApps = appointments.filter(app => (inv.appointmentIds || []).map(Number).includes(Number(app.id)));
        relatedApps.forEach(app => {
            cutsReceived += (Number(app.price || 0) * (Number(app.cutPercent || app.cut_percent || 0) / 100));
        });
    });

    // --- Calculations ---
    const totalAppointments = filteredAppointments.length;
    const statusCounts = {
        booked: filteredAppointments.filter(a => a.status === 'Booked').length,
        completed: filteredAppointments.filter(a => a.status === 'Done').length,
        rescheduled: filteredAppointments.filter(a => a.status === 'Rescheduled').length,
        cancelled: filteredAppointments.filter(a => a.status === 'Cancelled').length,
    };

    const completedAppointments = filteredAppointments.filter(a => a.status === 'Done');
    const grossRevenue = completedAppointments.reduce((sum, a) => sum + Number(a.price || 0), 0);

    // Show performance for all campaigns active in the period
    const start = normalizeDate(startDate);
    const end = normalizeDate(endDate);

    const filteredCampaigns = campaigns.filter(c => {
        const cityMatch = globalCityFilter === 'all' || c.city === globalCityFilter;
        if (!cityMatch) return false;
        
        if (!start && !end) return true; // All Time
        
        const cStart = normalizeDate(c.start_date || c.startDate);
        if (!cStart) return false;

        // Campaign shows up if it started before or during the end of the report range
        if (end && cStart > end) return false;
        return true;
    });

    // Ad Spend comes from ledger payments in the period
    let totalAdSpent = recordedAdPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    // Fallback: If selecting a month/range but ledger is empty, use the static totals of active campaigns
    if (totalAdSpent === 0) {
        totalAdSpent = filteredCampaigns.reduce((sum, c) => sum + Number(c.spent || 0), 0);
    }
    
    // Potential cuts from jobs done in range but not necessarily settled yet
    const potentialCuts = completedAppointments.reduce((sum, a) => sum + (Number(a.price || 0) * (Number(a.cutPercent || 0) / 100)), 0);

    const netProfit = cutsReceived - totalAdSpent;

    const appointmentsByCampaign = filteredCampaigns.map(c => {
        const apps = filteredAppointments.filter(a => a.campaignId && Number(a.campaignId) === Number(c.id));
        // Calculate actual spend for this campaign from ledger in the period
        let periodSpend = recordedAdPayments.filter(p => Number(p.campaignId) === Number(c.id)).reduce((sum, p) => sum + Number(p.amount), 0);
        // Fallback for All Time if ledger is empty
        if (periodSpend === 0) periodSpend = Number(c.spent || 0);

        const cpa = apps.length > 0 ? (periodSpend / apps.length) : 0;
        return {
            name: c.name,
            spent: periodSpend,
            appointments: apps.length,
            cpa: cpa
        };
    });

    const techPerformance = [];
    cityFilteredTechs.forEach(tech => {
        // Robust matching using ID with fallback to case-insensitive name
        const techAppointments = filteredAppointments.filter(app => 
            (app.tech_id && Number(app.tech_id) === Number(tech.id)) || 
            (app.tech && app.tech.trim().toLowerCase() === tech.name.trim().toLowerCase())
        );
        const completedJobs = techAppointments.filter(app => app.status === 'Done');
        
        techPerformance.push({
            name: tech.name,
            totalJobs: techAppointments.length,
            completedJobs: completedJobs.length,
            revenue: completedJobs.reduce((sum, app) => sum + Number(app.price || 0), 0)
        });
    });

    return {
        startDate,
        endDate,
        totalAppointments,
        statusCounts,
        grossRevenue,
        potentialCuts,
        totalAdSpent,
        cutsReceived,
        netProfit,
        appointmentsByCampaign,
        techPerformance
    };
}

function renderReports() {
    // Use global dates if local overrides aren't set
    const start = reportDateStart || globalDateStart;
    const end = reportDateEnd || globalDateEnd;

    const reportData = generateReportData(start, end);
    const wrapper = document.getElementById('report-content-wrapper');
    const showTechAnalysis = document.getElementById('report-tech-analysis-checkbox')?.checked;

    // Fixed: Convert string dates to Date objects safely for formatting
    const formatDateForReport = (dateVal) => {
        if (!dateVal) return 'N/A';
        const datePart = String(dateVal).split(/[T ]/)[0];
        const [year, month, day] = datePart.split('-').map(Number);
        const d = new Date(year, month - 1, day);
        return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    };

    let techAnalysisHtml = '';
    if (showTechAnalysis) {
        techAnalysisHtml = `
            <h4 class="text-xl font-bold text-white mb-4 mt-8 border-b border-gray-700 pb-2">Technician Performance</h4>
            <div class="overflow-x-auto">
                <table class="min-w-full text-sm text-left">
                    <thead class="bg-gray-800/50 text-gray-300 uppercase font-medium">
                        <tr>
                            <th class="px-4 py-3">Technician</th>
                            <th class="px-4 py-3 text-right">Total Jobs</th>
                            <th class="px-4 py-3 text-right">Completed Jobs</th>
                            <th class="px-4 py-3 text-right">Revenue Generated</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-gray-700">
                        ${reportData.techPerformance.length === 0 ? `<tr><td colspan="4" class="text-center p-4 text-gray-500">No technician data for this period.</td></tr>` : reportData.techPerformance.map(t => `
                            <tr class="hover:bg-gray-800">
                                <td class="px-4 py-3 font-medium">${t.name}</td>
                                <td class="px-4 py-3 text-right">${t.totalJobs}</td>
                                <td class="px-4 py-3 text-right">${t.completedJobs}</td>
                                <td class="px-4 py-3 text-right">$${t.revenue.toFixed(2)}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;
    }

    if (reportData.totalAppointments === 0 && reportData.cutsReceived === 0 && reportData.totalAdSpent === 0) {
        wrapper.innerHTML = `<div class="text-center py-12"><p class="text-gray-400 text-lg">No data found for the selected period and city.</p></div>`;
        return;
    }

    wrapper.innerHTML = `
        <div id="report-content-to-print">
            <div class="text-center mb-8">
                <h3 class="text-2xl font-bold text-white">Business Report</h3>
                <p class="text-gray-400">For the period of ${formatDateForReport(reportData.startDate)} to ${formatDateForReport(reportData.endDate)}</p>
                ${globalCityFilter !== 'all' ? `<p class="text-gray-500 text-sm">City: ${globalCityFilter}</p>` : ''}
            </div>

            <!-- KPIs -->
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                <div class="bg-gray-800/50 p-4 rounded-lg text-center"><p class="text-sm text-blue-300">Gross Revenue</p><p class="text-2xl font-bold text-white">$${reportData.grossRevenue.toFixed(2)}</p></div>
                <div class="bg-gray-800/50 p-4 rounded-lg text-center"><p class="text-sm text-red-300">Ad Spend</p><p class="text-2xl font-bold text-white">$${reportData.totalAdSpent.toFixed(2)}</p></div>
                <div class="bg-gray-800/50 p-4 rounded-lg text-center"><p class="text-sm text-emerald-300">Cuts Settled (Cash)</p><p class="text-2xl font-bold text-white">$${reportData.cutsReceived.toFixed(2)}</p><p class="text-[10px] text-gray-500 mt-1">Pending: $${(reportData.potentialCuts - reportData.cutsReceived).toFixed(2)}</p></div>
                <div class="bg-gray-800/50 p-4 rounded-lg text-center"><p class="text-sm ${reportData.netProfit >= 0 ? 'text-green-400' : 'text-red-400'}">Net Profit</p><p class="text-2xl font-bold ${reportData.netProfit >= 0 ? 'text-green-400' : 'text-red-400'}">$${reportData.netProfit.toFixed(2)}</p></div>
            </div>

            <!-- Appointments Summary -->
            <h4 class="text-xl font-bold text-white mb-4 mt-8 border-b border-gray-700 pb-2">Appointments Summary</h4>
            <div class="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div class="bg-gray-800/50 p-4 rounded-lg text-center"><p class="text-sm text-gray-400">Total</p><p class="text-2xl font-bold text-white">${reportData.totalAppointments}</p></div>
                <div class="bg-gray-800/50 p-4 rounded-lg text-center"><p class="text-sm text-gray-400">Completed</p><p class="text-2xl font-bold text-white">${reportData.statusCounts.completed}</p></div>
                <div class="bg-gray-800/50 p-4 rounded-lg text-center"><p class="text-sm text-gray-400">Booked</p><p class="text-2xl font-bold text-white">${reportData.statusCounts.booked}</p></div>
                <div class="bg-gray-800/50 p-4 rounded-lg text-center"><p class="text-sm text-gray-400">Rescheduled</p><p class="text-2xl font-bold text-white">${reportData.statusCounts.rescheduled}</p></div>
                <div class="bg-gray-800/50 p-4 rounded-lg text-center"><p class="text-sm text-gray-400">Cancelled</p><p class="text-2xl font-bold text-white">${reportData.statusCounts.cancelled}</p></div>
            </div>

            <!-- Campaign Performance -->
            <h4 class="text-xl font-bold text-white mb-4 mt-8 border-b border-gray-700 pb-2">Campaign Performance</h4>
            <div class="overflow-x-auto">
                <table class="min-w-full text-sm text-left">
                    <thead class="bg-gray-800/50 text-gray-300 uppercase font-medium">
                        <tr>
                            <th class="px-4 py-3">Campaign</th>
                            <th class="px-4 py-3 text-right">Appointments</th>
                            <th class="px-4 py-3 text-right">Total Spent</th>
                            <th class="px-4 py-3 text-right">Cost Per Appointment (CPA)</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-gray-700">
                        ${reportData.appointmentsByCampaign.length === 0 ? `<tr><td colspan="4" class="text-center p-4 text-gray-500">No campaign data for this period.</td></tr>` : reportData.appointmentsByCampaign.map(c => `
                            <tr class="hover:bg-gray-800">
                                <td class="px-4 py-3 font-medium">${c.name}</td>
                                <td class="px-4 py-3 text-right">${c.appointments}</td>
                                <td class="px-4 py-3 text-right">$${c.spent.toFixed(2)}</td>
                                <td class="px-4 py-3 text-right">$${c.cpa.toFixed(2)}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
            ${techAnalysisHtml}
        </div>
    `;
}

function downloadReportPDF() {
    const start = reportDateStart || globalDateStart;
    const end = reportDateEnd || globalDateEnd;

    const reportData = generateReportData(start, end);
    const showTechAnalysis = document.getElementById('report-tech-analysis-checkbox')?.checked;
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 15;
    
    const formatDateForReport = (dateVal) => {
        if (!dateVal) return 'N/A';
        const d = new Date(String(dateVal).split(/[T ]/)[0] + 'T12:00:00');
        return d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    };

    // --- PDF STYLING (Dark Theme) ---
    const bgDark = '#111827'; // gray-900 (Main Background)
    const bgCard = '#1F2937'; // gray-800 (Card Background)
    const primaryColor = '#60A5FA'; // blue-400
    const textColor = '#F3F4F6'; // gray-100
    const secondaryColor = '#9CA3AF'; // gray-400
    const greenColor = '#34D399'; // emerald-400
    const redColor = '#F87171'; // red-400
    const borderColor = '#374151'; // gray-700
    
    let y = 20;

    // Helper: Add Dark Background to Page
    const addBackground = () => {
        doc.setFillColor(bgDark);
        doc.rect(0, 0, pageW, pageH, 'F');
    };
    
    // Helper: Check Page Break with Background
    const checkPageBreak = (currentY, buffer = 10) => {
        if (currentY > pageH - 20 - buffer) {
            doc.addPage();
            addBackground();
            return 20;
        }
        return currentY;
    };

    // Helper: Draw Section Header
    const drawSectionHeader = (text) => {
        y = checkPageBreak(y, 20);
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(primaryColor);
        doc.text(text, 15, y);
        y += 2;
        doc.setLineWidth(0.5);
        doc.setDrawColor(borderColor);
        doc.line(15, y, pageW - 15, y);
        return y + 8;
    };

    // Initialize First Page
    addBackground();

    // --- HEADER ---
    doc.setFontSize(22);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(textColor);
    doc.text('Business Performance Report', pageW / 2, y, { align: 'center' });
    y += 8;
    doc.setFontSize(12);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(secondaryColor);
    doc.text(`For the period of ${formatDateForReport(reportData.startDate)} to ${formatDateForReport(reportData.endDate)}`, pageW / 2, y, { align: 'center' });
    y += 6;
    if (globalCityFilter !== 'all') {
        doc.setFontSize(10);
        doc.text(`City: ${globalCityFilter}`, pageW / 2, y, { align: 'center' });
    }
    y += 15;

    // --- KPIs ---
    const kpiCardWidth = (pageW - (margin * 2) - (3 * 5)) / 4;
    let x = margin;

    const drawKpiCard = (title, value, titleColor, valueColor) => {
        doc.setFillColor(bgCard);
        doc.setDrawColor(borderColor);
        doc.roundedRect(x, y, kpiCardWidth, 20, 3, 3, 'FD');
        
        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(titleColor);
        doc.text(title, x + kpiCardWidth / 2, y + 7, { align: 'center' });
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(valueColor);
        doc.text(value, x + kpiCardWidth / 2, y + 15, { align: 'center' });
        x += kpiCardWidth + 5;
    };

    drawKpiCard('Gross Revenue', `$${reportData.grossRevenue.toFixed(2)}`, primaryColor, textColor);
    drawKpiCard('Ad Spend', `$${reportData.totalAdSpent.toFixed(2)}`, redColor, textColor);
    drawKpiCard('Agency Cuts', `$${reportData.cutsReceived.toFixed(2)}`, greenColor, textColor);
    drawKpiCard('Net Profit', `$${reportData.netProfit.toFixed(2)}`, reportData.netProfit >= 0 ? greenColor : redColor, reportData.netProfit >= 0 ? greenColor : redColor);
    
    y += 30;
    x = margin;

    // --- Appointments Summary ---
    y = drawSectionHeader('Appointments Summary');
    const appSummaryCardWidth = (pageW - (margin * 2) - (4 * 5)) / 5;

    const drawAppSummaryCard = (title, value) => {
        doc.setFillColor(bgCard);
        doc.setDrawColor(borderColor);
        doc.roundedRect(x, y, appSummaryCardWidth, 20, 3, 3, 'FD');

        doc.setFontSize(9);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(secondaryColor);
        doc.text(title, x + appSummaryCardWidth / 2, y + 7, { align: 'center' });
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(textColor);
        doc.text(String(value), x + appSummaryCardWidth / 2, y + 15, { align: 'center' });
        x += appSummaryCardWidth + 5;
    };

    drawAppSummaryCard('Total', reportData.totalAppointments);
    drawAppSummaryCard('Completed', reportData.statusCounts.completed);
    drawAppSummaryCard('Booked', reportData.statusCounts.booked);
    drawAppSummaryCard('Rescheduled', reportData.statusCounts.rescheduled);
    drawAppSummaryCard('Cancelled', reportData.statusCounts.cancelled);

    y += 30;

    // --- CAMPAIGN PERFORMANCE ---
    if (reportData.appointmentsByCampaign.length > 0) {
        y = drawSectionHeader('Campaign Performance');
        
        // Table Header
        doc.setFillColor(bgCard); 
        doc.rect(margin, y, pageW - (margin * 2), 8, 'F');

        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(secondaryColor);

        const headerTextY = y + 5;
        doc.text('Campaign', margin + 2, headerTextY);
        doc.text('Appointments', pageW - 85, headerTextY, { align: 'right' });
        doc.text('Total Spent', pageW - 50, headerTextY, { align: 'right' });
        doc.text('CPA', pageW - margin - 2, headerTextY, { align: 'right' });
        
        y += 8;
        doc.setLineWidth(0.2);
        doc.setDrawColor(borderColor);
        doc.line(margin, y, pageW - margin, y);
        
        y += 5;

        // Table Body
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(textColor);

        reportData.appointmentsByCampaign.forEach(c => {
            y = checkPageBreak(y, 7);
            doc.text(c.name, margin + 2, y);
            doc.text(String(c.appointments), pageW - 85, y, { align: 'right' });
            doc.text(`$${c.spent.toFixed(2)}`, pageW - 50, y, { align: 'right' });
            doc.text(`$${c.cpa.toFixed(2)}`, pageW - margin - 2, y, { align: 'right' });
            y += 7;
        });
        y += 5;
    }

    // --- Technician Performance ---
    if (showTechAnalysis && reportData.techPerformance.length > 0) {
        y = checkPageBreak(y);
        y = drawSectionHeader('Technician Performance');
        
        // Table Header
        doc.setFillColor(bgCard);
        doc.rect(margin, y, pageW - (margin * 2), 8, 'F');
        
        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(secondaryColor);

        const headerTextY = y + 5;
        doc.text('Technician', margin + 2, headerTextY);
        doc.text('Total Jobs', pageW - 85, headerTextY, { align: 'right' });
        doc.text('Completed', pageW - 50, headerTextY, { align: 'right' });
        doc.text('Revenue', pageW - margin - 2, headerTextY, { align: 'right' });
        
        y += 8;
        doc.setLineWidth(0.2);
        doc.setDrawColor(borderColor);
        doc.line(margin, y, pageW - margin, y);
        
        y += 5;

        // Table Body
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(textColor);

        reportData.techPerformance.forEach(t => {
            y = checkPageBreak(y, 7);
            doc.text(t.name, margin + 2, y);
            doc.text(String(t.totalJobs), pageW - 85, y, { align: 'right' });
            doc.text(String(t.completedJobs), pageW - 50, y, { align: 'right' });
            doc.text(`$${t.revenue.toFixed(2)}`, pageW - margin - 2, y, { align: 'right' });
            y += 7;
        });
    }

    const fDate = (d) => d ? String(d).split(/[T ]/)[0] : 'AllTime';
    doc.save(`Report-${fDate(reportData.startDate)}-to-${fDate(reportData.endDate)}.pdf`);
}

function renderDashboard() {
    const filteredAppointments = globalCityFilter === 'all' 
        ? appointments 
        : appointments.filter(a => a.city === globalCityFilter);
        
    const filteredCampaigns = globalCityFilter === 'all'
        ? campaigns
        : campaigns.filter(c => c.city === globalCityFilter);

    // Apply Date Filter to Dashboard Data
    const dateFilteredApps = filteredAppointments.filter(a => isDateInRange(a.date));
    const dateFilteredCamps = filteredCampaigns.filter(c => isDateInRange(c.startDate));
    
    // Populate Dashboard Campaign Dropdown
    const dashboardCampSelect = document.getElementById('dashboard-campaign-select');
    const currentCampSelection = dashboardCampSelect.value;
    
    let campOptions = '<option value="all">All Campaigns</option>';
    dateFilteredCamps.forEach(c => {
        campOptions += `<option value="${c.id}">${c.name}</option>`;
    });
    dashboardCampSelect.innerHTML = campOptions;
    if(currentCampSelection) dashboardCampSelect.value = currentCampSelection; // Try to preserve selection if valid
    handleRoiCalculatorChange('dashboard'); // Recalculate CPA based on current selection

    // Counts
    const booked = dateFilteredApps.filter(a => a.status === 'Booked').length;
    const completed = dateFilteredApps.filter(a => a.status === 'Done').length;
    const rescheduled = dateFilteredApps.filter(a => a.status === 'Rescheduled').length;
    const cancelled = dateFilteredApps.filter(a => a.status === 'Cancelled').length;

    document.getElementById('kpi-booked').textContent = booked;
    document.getElementById('kpi-rescheduled').textContent = rescheduled;
    document.getElementById('kpi-completed').textContent = completed;
    document.getElementById('kpi-cancelled').textContent = cancelled;

    // Financials - Revenue = Total Price of 'Done' jobs
 const revenue = dateFilteredApps
  .filter(a => a.status === 'Done')
  .reduce((sum, a) => sum + Number(a.price || 0), 0);

const totalAdSpent = dateFilteredCamps
  .reduce((sum, c) => sum + Number(c.spent || 0), 0);

const cutsReceived = dateFilteredApps
  .filter(a => a.cutStatus === 'Received')
  .reduce((sum, a) => {
    return sum + (Number(a.price || 0) * (Number(a.cutPercent || 0) / 100));
  }, 0);

    const businessProfit = cutsReceived - totalAdSpent;
    
    document.getElementById('kpi-cut-received').textContent = `$${cutsReceived.toFixed(2)}`;
    
    document.getElementById('kpi-revenue').textContent = `$${revenue.toFixed(2)}`;
    document.getElementById('kpi-profit').textContent = `$${businessProfit.toFixed(2)}`;
    
    // Color profit red if negative
    const profitEl = document.getElementById('kpi-profit');
    if(businessProfit < 0) {
        profitEl.classList.remove('text-blue-400');
        profitEl.classList.add('text-red-400');
    } else {
        profitEl.classList.remove('text-red-400');
        profitEl.classList.add('text-blue-400');
    }
}

function handleRoiCalculatorChange(prefix) {
    const campSelect = document.getElementById(`${prefix}-campaign-select`);
    const statusFilterSelect = document.getElementById(`${prefix}-roi-status-filter`);
    const display = document.getElementById(`${prefix}-cpa-display`);

    if (!campSelect || !statusFilterSelect || !display) return;

    const campValue = campSelect.value;
    const statusFilter = statusFilterSelect.value;
    
    if(!campValue) {
        display.textContent = '$0.00';
        return;
    }

    let relevantApps = [];
    let totalSpent = 0;
    let campaignName = "";

    if (campValue === 'all') {
        const filteredCamps = campaigns.filter(c => {
            const cityMatch = globalCityFilter === 'all' || c.city === globalCityFilter;
            return cityMatch && isDateInRange(c.startDate);
        });
        totalSpent = filteredCamps.reduce((sum, c) => sum + Number(c.spent || 0), 0);
        const campIds = new Set(filteredCamps.map(c => c.id));
        relevantApps = appointments.filter(a => campIds.has(Number(a.campaignId)));
        campaignName = "All Filtered Campaigns";
    } else {
        const campId = parseInt(campValue);
        const campaign = campaigns.find(c => c.id === campId);
        if (!campaign) return;
        totalSpent = Number(campaign.spent || 0);
        relevantApps = appointments.filter(a => Number(a.campaignId) === Number(campId));
        campaignName = campaign.name;
    }

    const filteredApps = relevantApps.filter(a => {
        if (statusFilter === 'exclude-cancelled' && a.status === 'Cancelled') return false;
        if (statusFilter === 'done' && a.status !== 'Done') return false;
        if (statusFilter === 'booked' && a.status !== 'Booked') return false;
        return true;
    });

    const appCount = filteredApps.length;
    const cpa = appCount > 0 ? (totalSpent / appCount) : 0;
    display.textContent = `$${cpa.toFixed(2)}`;

    // START of new logic for appointments table
    if (prefix === 'adspent') {
        const appointmentsContainer = document.getElementById('ad-campaign-appointments-container');
        const appointmentsCampaignName = document.getElementById('ad-campaign-appointments-name');
        const appointmentsBody = document.getElementById('ad-campaign-appointments-body');

        if (appointmentsContainer && appointmentsCampaignName && appointmentsBody) {
            appointmentsCampaignName.textContent = campaignName;
            appointmentsContainer.classList.remove('hidden');

            if (filteredApps.length === 0) {
                appointmentsBody.innerHTML = `<tr><td colspan="5" class="p-4 text-center text-gray-500">No appointments found for this selection.</td></tr>`;
            } else {
                appointmentsBody.innerHTML = filteredApps.map(app => {
                    const service = services.find(s => s.id == app.serviceId) || { name: 'Unknown' };
                    const statusColor = app.status === 'Done' ? 'text-emerald-400' : app.status === 'Cancelled' ? 'text-red-400' : app.status === 'Rescheduled' ? 'text-yellow-400' : 'text-blue-400';

                    return `
                        <tr class="hover:bg-gray-800">
                            <td class="px-4 py-3">
                                <div class="font-bold text-white">${app.name}</div>
                                <div class="text-xs text-gray-400">${app.vehicle}</div>
                            </td>
                            <td class="px-4 py-3 text-sm text-gray-300">${formatDateOnly(app.date)}<br><span class="text-xs text-gray-500">${formatTimeAMPM(app.time)}</span></td>
                            <td class="px-4 py-3 text-gray-300 text-sm">${service.name}</td>
                            <td class="px-4 py-3 font-bold ${statusColor}">${app.status}</td>
                            <td class="px-4 py-3 text-right font-mono">$${app.price.toFixed(2)}</td>
                        </tr>
                    `;
                }).join('');
            }
        }
    }
}

// --- GLOBAL FILTERS ---
function populateCityDropdowns() {
  const selects = document.querySelectorAll('.city-dropdown, .page-city-filter');

  selects.forEach(select => {
    const currentValue = select.value;
    const isPageFilter = select.classList.contains('page-city-filter');
    
    let citiesToRender = cities;
    let isRestricted = false;
    if (currentUser && currentUser.role === 'employee' && currentUser.city && currentUser.city !== 'all') {
        const allowedCities = currentUser.city.split(',').map(c => c.trim());
        citiesToRender = cities.filter(c => allowedCities.includes(c.name));
        isRestricted = true;
    }

    select.innerHTML = (isPageFilter && !isRestricted)
      ? '<option value="all">All Cities</option>'
      : (isPageFilter ? '' : '<option value="">Select City</option>');

    citiesToRender.forEach(city => {
      const option = document.createElement('option');
      const labelParts = [city.name];
      if (city.state) labelParts.push(city.state);
      if (city.country) labelParts.push(city.country);

      option.value = city.name;
      option.textContent = labelParts.join(', ');

      select.appendChild(option);
    });

    if (isRestricted && isPageFilter) {
        select.value = currentUser.city;
    } else {
        if ([...select.options].some(opt => opt.value === currentValue)) {
            select.value = currentValue;
        }
    }
  });
}
function handleAddCity() {
    document.getElementById('city-modal').classList.remove('hidden');
    document.getElementById('city-modal').classList.add('flex');
}

function closeCityModal() {
    const modal = document.getElementById('city-modal');
    const form = document.getElementById('city-form');
    
    form.reset();
    document.getElementById('city-modal-title').textContent = 'Add Location';
    document.getElementById('city-form-submit-btn').textContent = 'Add';
    document.getElementById('city-edit-id').value = '';

    document.getElementById('city-modal').classList.add('hidden');
    document.getElementById('city-modal').classList.remove('flex');
}

async function handleCityFormSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const fd = new FormData(e.target);
  const cityId = fd.get("city-edit-id");
  const city = fd.get("city")?.trim();
  const state = fd.get("state")?.trim();
  const country = fd.get("country")?.trim();
  if (!city) {
    openAlertModal("Validation Error", "City name is required");
    return;
  }
  const payload = {
    name: city,
    state: state || null,
    country: country || null
  };
  const isEditing = !!cityId;
  const url = isEditing
    ? `http://localhost:5000/api/cities/${cityId}`
    : "http://localhost:5000/api/cities";
  const method = isEditing ? "PUT" : "POST";
  try {
    const response = await fetch(url, {
      method: method,
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });
    const data = await response.json();
    if (!response.ok) {
      openAlertModal("Error", data.error || `Failed to ${isEditing ? 'update' : 'add'} city`);
      return;
    }
    if (isEditing) {
        // A city name could have changed, which affects all other data sets.
        await Promise.all([
            fetchCities(),
            fetchAppointments(),
            fetchTechnicians(),
            fetchServices(),
            fetchCampaigns(),
            fetchInvoices()
        ]);
    } else {
        await fetchCities();
    }
    e.target.reset();
    closeCityModal();
    // Refresh search results if the modal is open
    const searchInput = document.getElementById('city-search-input');
    if (searchInput) {
        renderCitySearchResults(searchInput.value);
    }
  } catch (error) {
    console.error("handleCityFormSubmit error:", error);
    openAlertModal("Error", `An error occurred while saving the city.`);
  }
}
// --- GENERIC CONFIRMATION MODAL ---
function openConfirmationModal(title, message, onConfirm) {
    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-message').textContent = message;
    
    const cancelBtn = document.getElementById('confirm-modal-cancel-btn');
    cancelBtn.classList.remove('hidden');

    const confirmBtn = document.getElementById('confirm-modal-btn');
    confirmBtn.textContent = 'Confirm';
    confirmBtn.onclick = () => {
        onConfirm();
        closeConfirmationModal();
    };

    const modal = document.getElementById('confirmation-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function openAlertModal(title, message) {
    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-message').textContent = message;
    
    const cancelBtn = document.getElementById('confirm-modal-cancel-btn');
    cancelBtn.classList.add('hidden');

    const confirmBtn = document.getElementById('confirm-modal-btn');
    confirmBtn.textContent = 'OK';
    confirmBtn.onclick = () => closeConfirmationModal();

    const modal = document.getElementById('confirmation-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeConfirmationModal() {
    const modal = document.getElementById('confirmation-modal');
    const modalContent = modal.querySelector('div');
    if (modalContent) modalContent.classList.replace('max-w-2xl', 'max-w-sm');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

function promptUser(title, message, type = 'text', defaultValue = '') {
    return new Promise((resolve) => {
        document.getElementById('prompt-modal-title').textContent = title;
        document.getElementById('prompt-modal-message').textContent = message;
        const input = document.getElementById('prompt-modal-input');
        input.type = type;
        input.value = defaultValue;
        
        const modal = document.getElementById('prompt-modal');
        modal.classList.remove('hidden');
        modal.classList.add('flex');
        
        const confirmBtn = document.getElementById('prompt-modal-confirm');
        const cancelBtn = document.getElementById('prompt-modal-cancel');
        
        // Clone buttons to remove old event listeners
        const newConfirm = confirmBtn.cloneNode(true);
        const newCancel = cancelBtn.cloneNode(true);
        confirmBtn.parentNode.replaceChild(newConfirm, confirmBtn);
        cancelBtn.parentNode.replaceChild(newCancel, cancelBtn);
        
        newConfirm.onclick = () => {
            const val = input.value;
            modal.classList.add('hidden');
            modal.classList.remove('flex');
            resolve(val);
        };
        
        newCancel.onclick = () => {
            modal.classList.add('hidden');
            modal.classList.remove('flex');
            resolve(null);
        };
        
        input.focus();
    });
}

function handleCityFilterChange(event) {
    globalCityFilter = event.target.value;
    // Sync all page-level city filters
    document.querySelectorAll('.page-city-filter').forEach(select => {
        select.value = globalCityFilter;
    });
    rerenderCurrentView();

    // If notification window is open, re-render it with the new city filter
    const notifWindow = document.getElementById('notifications-window');
    if (notifWindow && !notifWindow.classList.contains('hidden')) {
        renderNotificationsPage();
    }
}

// --- DATE & MONTH FILTERS ---
function populateMonthFilter() {
    // Populate all date filters (dashboard + accounting)
    const filters = document.querySelectorAll('.month-filter-dropdown');
    filters.forEach(filter => {
        if (!filter) return;
        
        // Clear existing (except maybe custom logic, but safer to rebuild)
        filter.innerHTML = '<option value="all">All Time</option>';
        
        const customOpt = document.createElement('option');
        customOpt.value = 'custom';
        customOpt.textContent = 'Custom Range';
        filter.appendChild(customOpt);

        const now = new Date();
        const thisMonthOpt = document.createElement('option');
        thisMonthOpt.value = 'thisMonth';
        thisMonthOpt.textContent = 'This Month';
        filter.appendChild(thisMonthOpt);

        const lastMonthOpt = document.createElement('option');
        lastMonthOpt.value = 'lastMonth';
        lastMonthOpt.textContent = 'Last Month';
        filter.appendChild(lastMonthOpt);

        const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        for (let i = 0; i < 12; i++) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const label = `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
            const opt = document.createElement('option');
            opt.value = value;
            opt.textContent = label;
            filter.appendChild(opt);
        }

        // Fix: Inject custom date inputs for EACH filter location (Dashboard and Accounting)
        const wrapper = filter.parentElement.parentElement;
        if (!wrapper.querySelector('.custom-date-container')) {
            const container = document.createElement('div');
            container.className = 'custom-date-container hidden flex items-center gap-2 ml-2';
            container.innerHTML = `
                <input type="date" class="custom-start-date bg-gray-800 text-white border border-gray-600 rounded px-2 py-1 text-xs" onchange="handleCustomDateChange(this)">
                <span class="text-gray-400">-</span>
                <input type="date" class="custom-end-date bg-gray-800 text-white border border-gray-600 rounded px-2 py-1 text-xs" onchange="handleCustomDateChange(this)">
            `;
            wrapper.appendChild(container);
        }
    });
}

function handleMonthFilterChange(event) {
    const toDateString = (d) => {
        if (!d) return '';
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    };
    const val = event.target.value;
    const allContainers = document.querySelectorAll('.custom-date-container');
    const now = new Date();

    // Sync both dropdowns
    document.querySelectorAll('.month-filter-dropdown').forEach(el => {
        if (el !== event.target) {
            el.value = val;
        }
    });
    
    // Update report internal state to match global filter
    reportDateStart = null; reportDateEnd = null;

    if (val === 'custom') {
        allContainers.forEach(c => c.classList.remove('hidden'));
        return; // Wait for user to pick dates
    }
    
    allContainers.forEach(c => c.classList.add('hidden'));

    if (val === 'all') {
        globalDateStart = null;
        globalDateEnd = null;
    } else if (val === 'thisMonth') {
        globalDateStart = toDateString(new Date(now.getFullYear(), now.getMonth(), 1));
        globalDateEnd = toDateString(new Date(now.getFullYear(), now.getMonth() + 1, 0));
    } else if (val === 'lastMonth') {
        globalDateStart = toDateString(new Date(now.getFullYear(), now.getMonth() - 1, 1));
        globalDateEnd = toDateString(new Date(now.getFullYear(), now.getMonth(), 0));
    } else {
        // Specific month YYYY-MM
        const [year, month] = val.split('-').map(Number);
        globalDateStart = toDateString(new Date(year, month - 1, 1));
        globalDateEnd = toDateString(new Date(year, month, 0));
    }
    rerenderCurrentView();
}

function handleCustomDateChange(input) {
    const container = input.closest('.custom-date-container');
    const s = container.querySelector('.custom-start-date').value;
    const e = container.querySelector('.custom-end-date').value;

    // Sync all other custom date inputs in the app
    document.querySelectorAll('.custom-date-container').forEach(c => {
        if (c !== container) {
            c.querySelector('.custom-start-date').value = s;
            c.querySelector('.custom-end-date').value = e;
        }
    });

    if (s) globalDateStart = s; // Store as string to avoid UTC timezone shifts
    if (e) globalDateEnd = e;
    rerenderCurrentView();
}

function isDateInRange(dateStr) {
    if (!dateStr) return false;
    if (!globalDateStart && !globalDateEnd) return true;
    
    const target = normalizeDate(dateStr);
    const start = normalizeDate(globalDateStart);
    const end = normalizeDate(globalDateEnd);

    if (start && target < start) return false;
    if (end && target > end) return false;
    return true;
}

// --- COMPANY SETTINGS ---
function openCompanySettingsModal() {
    const modal = document.getElementById('company-settings-modal');
    document.getElementById('settings-company-name').value = companyDetails.name;
    document.getElementById('settings-company-address').value = companyDetails.address;
    document.getElementById('settings-logo-preview').src = companyDetails.logo;
    
    const fileInput = document.getElementById('settings-company-logo');
    fileInput.value = ''; // Clear file input
    fileInput.onchange = () => {
        const file = fileInput.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                document.getElementById('settings-logo-preview').src = e.target.result;
            };
            reader.readAsDataURL(file);
        }
    };

    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeCompanySettingsModal() {
    const modal = document.getElementById('company-settings-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

function handleCompanySettingsSubmit(event) {
    event.preventDefault();
    const form = event.target;
    companyDetails.name = form.companyName.value;
    companyDetails.address = form.companyAddress.value;
    const logoFile = form.companyLogo.files[0];

    if (logoFile) {
        const reader = new FileReader();
        reader.onload = function(e) {
            companyDetails.logo = e.target.result;
            updateCompanyUI();
        };
        reader.readAsDataURL(logoFile);
    } else {
        updateCompanyUI();
    }

    closeCompanySettingsModal();
}

function updateCompanyUI() {
    // Nav bar
    document.getElementById('nav-company-name').textContent = ' ' + companyDetails.name;
    document.getElementById('nav-logo').src = companyDetails.logo;
    // Login screen
    document.getElementById('login-logo').src = companyDetails.logo;
}

// --- NOTIFICATION SYSTEM ---
function getActiveNotifications() {
    const notifs = [];
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const tomorrowStr = tomorrow.toLocaleDateString('en-CA');
    const todayStr = today.toLocaleDateString('en-CA');

    // 1. Appointment Reminders (Today & Tomorrow)
    appointments.forEach(app => {
        if (app.status === 'Cancelled' || app.status === 'Done') return;
        // Strip T/Z to avoid shift
        const appDate = app.date ? String(app.date).split(/[T ]/)[0] : '';
        
        if (appDate && appDate <= todayStr) {
            const isOverdue = appDate < todayStr;
            notifs.push({
                id: `today-appt-${app.id}`,
                text: `${isOverdue ? '<span class="text-red-400 font-bold">OVERDUE:</span> ' : ''}Appointment with <strong>${app.name}</strong> (${app.vehicle}) ${isOverdue ? 'was on ' + appDate : 'today'} at ${formatTimeAMPM(app.time)}`,
                type: 'today',
                city: app.city
            });
        } else if (appDate === tomorrowStr) {
            notifs.push({
                id: `reminder-appt-${app.id}`,
                text: `Reminder for <strong>${app.name}</strong> (${app.vehicle}) tomorrow at ${formatTimeAMPM(app.time)}`,
                type: 'reminder',
                city: app.city
            });
        }
    });

    // 2. Tech Payout Alerts (Jobs Done but not yet Invoiced)
    // Find all appointment IDs that are specifically in a Tech Payout invoice
    const payoutInvoicedIds = new Set();
    (invoices || []).forEach(inv => {
        if (inv.type === 'tech_payout' || !inv.type) {
            (inv.appointmentIds || []).forEach(id => payoutInvoicedIds.add(id));
        }
    });

    // Group uninvoiced done jobs by tech
    const techReadyForInvoice = {}; // by tech ID
    (appointments || []).forEach(app => {
        const techKey = app.tech_id || app.tech;
        if (app.status === 'Done' && !payoutInvoicedIds.has(app.id) && techKey) {
            if (!techReadyForInvoice[techKey]) techReadyForInvoice[techKey] = { count: 0 };
            techReadyForInvoice[techKey].count++;
        }
    });

    for (const [techId, data] of Object.entries(techReadyForInvoice)) {
        const techObj = (technicians || []).find(t => t.id == techId || t.name === techId);
        if (techObj) {
            notifs.push({
                id: `tech-payout-pending-${techObj.id}`,
                text: `<strong>Appointment Payment Pending:</strong> ${techObj.name} (${data.count} jobs)`,
                type: 'alert',
                city: techObj.city // Use tech's city for filtering
            });
        }
    }

    // 3. Unpaid Invoice Alerts
    (invoices || []).forEach(inv => {
        if (inv.status === 'Unpaid' && (inv.type === 'tech_payout' || !inv.type)) {
            const techObj = technicians.find(t => t.id == inv.techId);
            notifs.push({
                id: `unpaid-invoice-alert-${inv.id}`,
                text: `<strong>Invoice Payment Pending:</strong> #${inv.id} for ${techObj ? techObj.name : 'Unknown'}`,
                type: 'alert',
                city: techObj ? techObj.city : 'all'
            });
        }
    });

    // 4. Custom Lead Alerts
    let customNotifs = JSON.parse(localStorage.getItem('customNotifications') || '[]');
    
    // Cleanup invalid notifications and remove expired ones (date < todayStr)
    const validCustomNotifs = customNotifs.filter(n => {
        if (!n || !n.text || !n.date) return false;
        return n.date >= todayStr;
    });

    if (validCustomNotifs.length !== customNotifs.length) {
        localStorage.setItem('customNotifications', JSON.stringify(validCustomNotifs));
        customNotifs = validCustomNotifs;
    }

    customNotifs.forEach(n => {
        if (n.date <= todayStr || n.date === tomorrowStr) {
            const baseText = n.text.includes('<strong>') ? n.text : `Reminder: <strong>${n.text.replace('Lead Alert: ', '')}</strong>`;
            notifs.push({
                ...n,
                text: baseText,
                type: 'custom' // Blue icon
            });
        }
    });

    return notifs;
}

function markNotificationRead(id) {
    const readIds = JSON.parse(localStorage.getItem('readNotifications') || '[]');
    if (!readIds.includes(id)) {
        readIds.push(id);
        localStorage.setItem('readNotifications', JSON.stringify(readIds));
        renderNotificationsPage();
        updateNotificationBadge();
    }
}

function clearNotification(id) {
    const clearedIds = JSON.parse(localStorage.getItem('clearedNotifications') || '[]');
    if (!clearedIds.includes(id)) {
        clearedIds.push(id);
        localStorage.setItem('clearedNotifications', JSON.stringify(clearedIds));
        renderNotificationsPage();
        updateNotificationBadge();
    }
}

function resetNotifications() {
    openConfirmationModal(
        'Reset Notifications',
        'This will show all of today\'s and tomorrow\'s notifications again, marking them as new. Are you sure?',
        () => {
            const activeNotifIds = getActiveNotifications().map(n => n.id);

            let readIds = JSON.parse(localStorage.getItem('readNotifications') || '[]');
            let clearedIds = JSON.parse(localStorage.getItem('clearedNotifications') || '[]');

            // Remove active notification IDs from the read and cleared lists
            const newReadIds = readIds.filter(id => !activeNotifIds.includes(id));
            const newClearedIds = clearedIds.filter(id => !activeNotifIds.includes(id));

            localStorage.setItem('readNotifications', JSON.stringify(newReadIds));
            localStorage.setItem('clearedNotifications', JSON.stringify(newClearedIds));

            renderNotificationsPage();
            updateNotificationBadge();
        }
    );
}

function handleNotificationSearch(value) {
    notificationSearchTerm = value.toLowerCase();
    renderNotificationsPage();
}

function setNotificationFilter(type) {
    notificationTypeFilter = type;
    renderNotificationsPage();
}

function renderNotificationsPage() {
    const container = document.getElementById('notifications-list-container');
    if (!container) return;

    // Update Filter Buttons Styling
    const filters = ['all', 'today', 'reminder', 'alert', 'custom'];
    filters.forEach(f => {
        const btn = document.getElementById(`notif-filter-${f}`);
        if (btn) {
            if (f === notificationTypeFilter) {
                btn.className = 'px-3 py-1 rounded-full text-xs font-medium bg-blue-600 text-white whitespace-nowrap transition-colors shadow-lg shadow-blue-900/50';
            } else {
                btn.className = 'px-3 py-1 rounded-full text-xs font-medium bg-gray-800 text-gray-400 hover:bg-gray-700 whitespace-nowrap transition-colors border border-gray-700 hover:text-gray-200';
            }
        }
    });

    const allNotifs = getActiveNotifications();
    const readIds = JSON.parse(localStorage.getItem('readNotifications') || '[]');
    const clearedIds = JSON.parse(localStorage.getItem('clearedNotifications') || '[]');
    
    // Filter by City
    const cityFilteredNotifs = globalCityFilter === 'all' 
        ? allNotifs 
        : allNotifs.filter(n => n.city === globalCityFilter || n.city === 'all');

    // Filter Cleared
    const notifs = cityFilteredNotifs.filter(n => !clearedIds.includes(n.id));
    
    // --- Update KPIs (Before search/type filter to show accurate counts for the user context) ---
    const unreadNotifs = notifs.filter(n => !readIds.includes(n.id));
    document.getElementById('notif-kpi-today').textContent = unreadNotifs.filter(n => n.type === 'today').length;
    document.getElementById('notif-kpi-tomorrow').textContent = unreadNotifs.filter(n => n.type === 'reminder').length;
    document.getElementById('notif-kpi-alerts').textContent = unreadNotifs.filter(n => n.type === 'alert').length;

    // --- Apply Search Filter ---
    let displayedNotifs = notifs;
    if (notificationSearchTerm) {
        displayedNotifs = displayedNotifs.filter(n => n.text.toLowerCase().includes(notificationSearchTerm));
    }

    // --- Apply Type Filter ---
    if (notificationTypeFilter !== 'all') {
        displayedNotifs = displayedNotifs.filter(n => n.type === notificationTypeFilter);
    }

    if (displayedNotifs.length === 0) {
        container.innerHTML = `
            <div class="text-center py-12 px-6">
                <svg class="mx-auto h-12 w-12 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                <h3 class="mt-4 text-lg font-medium text-white">No Notifications</h3>
                <p class="mt-1 text-sm text-gray-500">No matching notifications found.</p>
            </div>
        `;
    } else {
        container.innerHTML = displayedNotifs.map(n => {
            const isRead = readIds.includes(n.id);
            const typeInfo = {
                'alert': { color: 'red', icon: `<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />` },
                'reminder': { color: 'yellow', icon: `<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />` },
                'today': { color: 'green', icon: `<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />` },
                'custom': { color: 'blue', icon: `<circle cx="12" cy="12" r="10" stroke-width="1" fill="rgba(59, 130, 246, 0.2)"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />` }
            };
            const info = typeInfo[n.type] || typeInfo['custom'];

            const readStyles = isRead ? 'opacity-50' : '';
            const actionButtons = `
                <div class="flex-shrink-0 flex items-center gap-2" onclick="event.stopPropagation()">
                    ${!isRead ? `<button onclick="markNotificationRead('${n.id}')" title="Mark as Read" class="p-2 rounded-full hover:bg-gray-600 text-gray-400 hover:text-white transition-colors">
                        <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" /></svg>
                    </button>` : `<span class="text-xs font-bold text-green-400/80 px-2">Read</span>`}
                    <button onclick="clearNotification('${n.id}')" title="Clear Notification" class="p-1.5 rounded-full hover:bg-red-500/20 text-gray-400 hover:text-red-400 transition-colors">
                        <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" /></svg>
                    </button>
                </div>
            `;

            return `
                <div onclick="openNotificationDetails('${n.id}')" class="cursor-pointer glass p-4 rounded-xl flex items-center gap-4 border-l-4 border-${info.color}-500 transition-all duration-300 hover:bg-white/10 shadow-2xl group ${readStyles}">
                    <div class="flex-shrink-0 w-10 h-10 rounded-lg bg-${info.color}-500/20 flex items-center justify-center border border-${info.color}-500/30 backdrop-blur-md">
                        <svg class="w-6 h-6 text-${info.color}-400 drop-shadow-[0_0_8px_rgba(59,130,246,0.5)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">${info.icon}</svg>
                    </div>
                    <div class="flex-grow min-w-0">
                        <p class="text-sm font-semibold text-white leading-snug">${n.text}</p>
                    </div>
                    ${actionButtons}
                </div>
            `;
        }).join('');
    }
}

async function updateNotificationBadge() {
    if (!currentUser || (currentUser.role !== 'admin' && currentUser.role !== 'employee')) return;

    const activeNotifs = getActiveNotifications();
    const readIds = JSON.parse(localStorage.getItem('readNotifications') || '[]');
    const unreadCount = activeNotifs.filter(n => !readIds.includes(n.id)).length;

    const badge = document.getElementById('notif-badge');
    if (unreadCount > 0) {
        badge.innerText = unreadCount;
        badge.classList.remove('hidden');
    } else {
        badge.classList.add('hidden');
    }
}

function toggleNotificationsWindow() {
    const windowEl = document.getElementById('notifications-window');
    if (!windowEl) return;

    const isHidden = windowEl.classList.contains('hidden');
    const navBtn = document.getElementById('nav-notifications');

    if (isHidden) {
        renderNotificationsPage(); // Refresh content before showing
        windowEl.classList.remove('hidden');
        navBtn.classList.add('bg-white/10', 'text-blue-400');
    } else {
        windowEl.classList.add('hidden');
        navBtn.classList.remove('bg-white/10', 'text-blue-400');
    }
}

function openNotificationDetails(id) {
    const allNotifs = getActiveNotifications();
    const notif = allNotifs.find(n => n.id === id);
    if (!notif) return;

    const modal = document.getElementById('notification-detail-modal');
    const iconContainer = document.getElementById('notif-detail-icon');
    const title = document.getElementById('notif-detail-title');
    const content = document.getElementById('notif-detail-content');
    const footer = document.getElementById('notif-detail-footer');

    // Set styling based on type
    let colorClass = 'bg-blue-500/20 text-blue-400';
    let iconSvg = '';
    
    if (notif.type === 'alert') {
        colorClass = 'bg-red-500/20 text-red-400';
        iconSvg = `<svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>`;
        title.textContent = 'Payout Alert';
    } else if (notif.type === 'reminder' || notif.type === 'today') {
        colorClass = notif.type === 'today' ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400';
        iconSvg = `<svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`;
        title.textContent = notif.type === 'today' ? 'Appointment Today' : 'Upcoming Appointment';
    } else {
        // Custom
        iconSvg = `<svg class="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" /></svg>`;
        title.textContent = 'Reminder Details';
    }

    iconContainer.className = `w-14 h-14 rounded-full flex items-center justify-center mb-4 mx-auto ${colorClass}`;
    iconContainer.innerHTML = iconSvg;

    // Generate Content
    let html = `<p class="font-medium text-white text-lg text-center mb-6 leading-relaxed">${notif.text}</p>`;
    let footerHtml = `<button onclick="closeNotificationDetailModal()" class="px-4 py-2 text-gray-300 hover:text-white rounded-lg hover:bg-gray-700 transition-colors">Close</button>`;

    if (notif.type === 'today' || notif.type === 'reminder') {
        const apptId = parseInt(id.split('-').pop());
        const app = appointments.find(a => a.id === apptId);
        if (app) {
            footerHtml += `<button onclick="sendAppointmentMessage(${apptId}, ${notif.type === 'reminder'})" class="bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2 px-4 rounded-lg transition-colors flex items-center gap-2">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"></path></svg>
                Send Message
            </button>`;
            footerHtml += `<button onclick="downloadAppointmentDetails(${apptId})" class="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-4 rounded-lg transition-colors">Download PDF</button>`;

            const service = services.find(s => s.id === app.serviceId);
            html += `
                <div class="glass p-4 rounded-lg space-y-2 text-left border border-gray-700">
                    <div class="grid grid-cols-3 gap-2">
                        <span class="text-gray-500">Client:</span> <span class="col-span-2 text-white font-bold">${app.name}</span>
                        <span class="text-gray-500">Phone:</span> <span class="col-span-2 text-blue-400 hover:text-blue-300"><button onclick="showPhoneOptions('${app.name.replace(/'/g, "\\'")}', '${app.number}', ${app.id}, ${notif.type === 'reminder'})" class="hover:underline">${app.number}</button></span>
                        <span class="text-gray-500">Vehicle:</span> <span class="col-span-2 text-gray-200">${app.vehicle}</span>
                        <span class="text-gray-500">Location:</span> <span class="col-span-2 text-gray-200">${app.address || 'N/A'}, ${app.city}</span>
                        <span class="text-gray-500">Service:</span> <span class="col-span-2 text-gray-200">${service ? service.name : 'Unknown'}</span>
                        <span class="text-gray-500">Time:</span> <span class="col-span-2 text-white font-mono">${formatTimeAMPM(app.time)}</span>
                    </div>
                    ${app.notes ? `<div class="mt-3 pt-3 border-t border-gray-700/50"><p class="text-xs text-gray-400 uppercase tracking-wider mb-1">Notes</p><p class="text-gray-300 italic">"${app.notes}"</p></div>` : ''}
                </div>
            `;
        }
    } else if (notif.type === 'alert') {
        // Tech alert - Calculate details on the fly
        let techId;
        if (id.startsWith('tech-payout-pending-')) {
            techId = parseInt(id.replace('tech-payout-pending-', ''));
        } else if (id.startsWith('unpaid-invoice-alert-')) {
            const invId = parseInt(id.replace('unpaid-invoice-alert-', ''));
            const inv = invoices.find(i => i.id === invId);
            techId = inv ? inv.techId : null;
        }
        const tech = technicians.find(t => t.id === techId);
        
        if (!tech) {
            html = `<p class="font-medium text-white text-lg text-center mb-6 leading-relaxed">Technician not found for this payout alert. The associated technician might have been deleted or data is inconsistent.</p>`;
            footerHtml = `<button onclick="closeNotificationDetailModal()" class="px-4 py-2 text-gray-300 hover:text-white rounded-lg hover:bg-gray-700 transition-colors">Close</button>`;
            content.innerHTML = html;
            footer.innerHTML = footerHtml;
            modal.classList.remove('hidden');
            modal.classList.add('flex');
            return;
        }

        // Identify which appointments have which type of invoice
        const payoutInvoicedIds = new Set();
        const customerInvoicedIds = new Set();
        invoices.forEach(inv => {
            if (inv.type === 'customer') inv.appointmentIds.forEach(id => customerInvoicedIds.add(id));
            else inv.appointmentIds.forEach(id => payoutInvoicedIds.add(id));
        });

        // 1. Find existing Unpaid Invoices for this tech
        const unpaidInvoices = invoices.filter(inv => inv.techId === tech?.id && inv.status === 'Unpaid');
        
        // 2. Find Pending (Uninvoiced) Jobs for this tech (using tech.id directly now that we know tech exists)
        // A job is "pending" if it lacks either a Payout OR a Customer Invoice
        const uninvoicedApps = appointments.filter(app => 
            app.tech_id === tech.id &&
            app.status === 'Done' && 
            (!payoutInvoicedIds.has(app.id) || (!customerInvoicedIds.has(app.id) && !app.customer_invoiced))
        );

        // Block 1: Invoiced Jobs (Download PDF)
        if (unpaidInvoices.length > 0) {
            html += `
                <div class="mb-4 glass p-4 rounded-lg border border-gray-700">
                    <p class="text-xs text-gray-400 mb-3 uppercase tracking-wider font-bold">Generated Invoices (Unpaid)</p>
                    <div class="space-y-2">`;
            
            unpaidInvoices.forEach(inv => {
                // Calculate Agency Cut for the invoice
                const invApps = appointments.filter(a => inv.appointmentIds.includes(a.id));
                const invCut = invApps.reduce((sum, a) => {
                    const price = Number(a.price || 0);
                    const percent = Number(a.cut_percent || a.cutPercent || 0);
                    return sum + (price * (percent / 100));
                }, 0);

                html += `
                <div class="flex justify-between items-center bg-gray-900/30 p-2 rounded border border-gray-700/50">
                    <div>
                        <div class="text-white font-bold text-sm">Invoice #${inv.id}</div>
                        <div class="text-xs text-gray-500">${formatInvoiceDateOnly(inv.date)} • ${inv.appointmentIds.length} Jobs</div>
                    </div>
                    <div class="flex items-center gap-3">
                        <span class="text-emerald-400 font-mono font-bold text-sm">$${invCut.toFixed(2)}</span>
                        <button onclick="downloadInvoicePDF(${inv.id})" class="bg-emerald-600/20 hover:bg-emerald-600 hover:text-white text-emerald-400 border border-emerald-600/50 text-xs font-bold py-1.5 px-3 rounded transition-all flex items-center gap-1">
                            <svg class="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
                            PDF
                        </button>
                    </div>
                </div>`;
            });
            html += `</div></div>`;
        }

        // Block 2: Pending Jobs (Generate Invoice)
        if (uninvoicedApps.length > 0) {
            const potentialTotal = uninvoicedApps.reduce((sum, a) => {
                const price = Number(a.price || 0);
                const percent = Number(a.cut_percent || a.cutPercent || 0);
                return sum + (price * (percent / 100));
            }, 0);

            html += `
                <div class="glass p-4 rounded-lg text-left border border-gray-700">
                    <div class="flex justify-between items-center mb-3">
                        <div>
                            <p class="text-xs text-gray-400 uppercase tracking-wider font-bold">Pending Jobs (Uninvoiced)</p>
                            <p class="text-xs text-blue-400 font-mono mt-0.5">Est. Agency Cut: $${potentialTotal.toFixed(2)}</p>
                        </div>
                        ${tech ? `
                            <div class="flex gap-2">
                                <button onclick="handleGenerateInvoiceFromNotif(${tech.id}, 'tech_payout')" class="bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold py-1.5 px-2 rounded transition-colors">Tech Payout</button>
                                <button onclick="handleGenerateInvoiceFromNotif(${tech.id}, 'customer')" class="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold py-1.5 px-2 rounded transition-colors">Customer Inv</button>
                            </div>
                        ` : ''}
                    </div>
                    <div class="max-h-40 overflow-y-auto pr-1 space-y-2 custom-scrollbar">`;
            uninvoicedApps.forEach(a => {
                const jobCut = (Number(a.price || 0) * (Number(a.cut_percent || a.cutPercent || 0) / 100));
                html += `
                    <div class="flex justify-between items-center bg-gray-900/50 p-2 rounded border border-gray-700/30">
                        <div>
                            <p class="text-white font-bold text-sm">${a.name}</p>
                            <p class="text-xs text-gray-500">${formatDateOnly(a.date)}</p>
                        </div>
                        <span class="text-emerald-400 font-mono text-sm">$${jobCut.toFixed(2)}</span>
                    </div>`;
            });
            html += `</div></div>`;
        }
    }

    content.innerHTML = html;
    footer.innerHTML = footerHtml;
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function showPhoneOptions(name, number, apptId, isReminder) {
    const cleanPhone = number.replace(/[^\d+]/g, '');
    document.getElementById('confirm-modal-title').textContent = 'Contact Method';
    document.getElementById('confirm-modal-message').innerHTML = `
        <div class="py-2">
            <p class="text-gray-300 text-sm mb-4 text-center">How would you like to contact <strong>${name}</strong>?</p>
        </div>
    `;
    const cancelBtn = document.getElementById('confirm-modal-cancel-btn');
    cancelBtn.classList.remove('hidden');
    cancelBtn.textContent = 'Call';
    cancelBtn.onclick = () => {
        window.location.href = `tel:${cleanPhone}`;
        closeConfirmationModal();
    };
    const confirmBtn = document.getElementById('confirm-modal-btn');
    confirmBtn.textContent = 'Text';
    confirmBtn.onclick = () => {
        sendAppointmentMessage(apptId, isReminder);
        closeConfirmationModal();
    };
    const modal = document.getElementById('confirmation-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeNotificationDetailModal() {
    const modal = document.getElementById('notification-detail-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

async function sendAppointmentMessage(apptId, isTomorrow) {
    const app = appointments.find(a => a.id === apptId);
    if (!app || !app.number) {
        openAlertModal("Error", "Appointment or phone number not found.");
        return;
    }

    const timeLabel = isTomorrow ? 'tomorrow' : 'today';
    const message = `Hey ${app.name}, just a healthy reminder of your appointment for ${timeLabel} for your ${app.vehicle}.\nLooking Forward to see you😊`;
    
    // Clean phone number (remove non-digits except +)
    const phone = app.number.replace(/[^\d+]/g, '');
    
    try {
        // Copy to clipboard as a reliable fallback for desktop environments
        await navigator.clipboard.writeText(message);
        
        // Attempt to trigger the standard SMS protocol
        window.location.href = `sms:${phone}?body=${encodeURIComponent(message)}`;
        
        // Alert the user so they know they can paste the text if the app failed to open
        openAlertModal("Message Ready", `Reminder for ${app.name} copied to clipboard! If your messaging app didn't open, you can now paste the message manually.`);
    } catch (err) {
        console.error("SMS Error:", err);
        openAlertModal("Error", "Could not prepare the message. Please try copying the text manually.");
    }
}

function handleGenerateInvoiceFromNotif(techId, type = 'tech_payout') {
    closeNotificationDetailModal();
    showTechDetails(techId);
    // A small delay is needed for the side panel to animate in before the modal opens
    setTimeout(() => {
        openTechInvoiceModal(techId, type);
    }, 350); // 300ms is the animation time for the side panel
}

// --- AUTHENTICATION & UI ---
async function handleLogin(event) {
  event.preventDefault();

  const email = event.target.email.value.trim();
  const password = event.target.password.value;

  try {
    const res = await fetch("http://localhost:5000/api/auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ email, password })
    });

    const data = await res.json();

    if (!res.ok) {
      openAlertModal("Login Failed", data.error || "Invalid credentials");
      return;
    }

    currentUser = data;
    
    // Reset global state on login to prevent "messed up" filters from previous sessions
    globalDateStart = null;
    globalDateEnd = null;
    globalCityFilter = 'all';
    
    // Enforce city filter immediately upon login if restricted
    if (currentUser.role === 'employee' && currentUser.city && currentUser.city !== 'all') {
        globalCityFilter = currentUser.city;
    }

    document.getElementById('login-view').classList.add('hidden');
    document.getElementById('main-app-view').classList.remove('hidden');

    populateCityDropdowns();
    renderUIForRole();
  } catch (err) {
    console.error("Login failed:", err);
    openAlertModal("Login Failed", "An error occurred during login.");
  }
}

function handleLogout() {
    currentUser = null;
    document.getElementById('main-app-view').classList.add('hidden');
    document.getElementById('login-view').classList.remove('hidden');
}

function renderUIForRole() {
    if (!currentUser) return;

    updateCompanyUI();
    renderUserProfileInNav();
    const isAdmin = currentUser.role === 'admin';
    const isEmployee = currentUser.role === 'employee';

    // Show/Hide elements based on role
    document.querySelectorAll('.admin-only').forEach(el => {
        el.style.display = isAdmin ? '' : 'none';
    });

    // Add the new notifications view to the logic
    updateNotificationBadge();

    // Reset restricted buttons (ensure they are visible for admin)
    const restrictedButtons = ['btn-add-tech', 'btn-add-service', 'btn-delete-paid-invoices'];
    restrictedButtons.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = '';
    });

    if (isAdmin) {
        // Admin sees everything, default to dashboard
        switchView('dashboard');
    } else if (isEmployee) {
        // Employee Access Logic
        const employeeAccess = [
            'nav-appointments', 'view-appointments',
            'nav-invoices', 'view-invoices',
            'nav-technicians', 'view-technicians',
            'nav-services', 'view-services',
            'nav-notifications', 'notifications-window',
            'appt-controls',
            'main-modal',
            'tech-invoice-modal',
            'invoice-details-modal',
            'btn-delete-paid-invoices',
            'delete-paid-invoices-modal'
        ];
        
        employeeAccess.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = '';
        });

        // Hide restricted buttons for employees
        const restrictedButtons = ['btn-add-tech', 'btn-add-service']; // Invoice deletion unlocked as per request
        restrictedButtons.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.display = 'none';
        });

        switchView('appointments');
    } else {
        // Technician defaults to appointments
        document.getElementById('nav-invoices').style.display = '';
        switchView('appointments');
    }
}

function openCustomNotifModal() {
    const input = document.querySelector('#custom-notif-modal input[name="city"]');
    if (input) {
        input.value = globalCityFilter || 'all';
    }
    document.getElementById('custom-notif-modal').classList.remove('hidden');
    document.getElementById('custom-notif-modal').classList.add('flex');
}

function closeCustomNotifModal() {
    document.getElementById('custom-notif-modal').classList.add('hidden');
    document.getElementById('custom-notif-modal').classList.remove('flex');
}

function handleCustomNotifSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const message = fd.get('message');
    const date = fd.get('date');
    const city = fd.get('city') || 'all';
    if(!message || !date) return;
    
    const newNotif = {
        id: `custom-${Date.now()}`,
        text: `Reminder: <strong>${message}</strong>`,
        date: date,
        city: city
    };
    
    const existing = JSON.parse(localStorage.getItem('customNotifications') || '[]');
    existing.push(newNotif);
    localStorage.setItem('customNotifications', JSON.stringify(existing));
    
    e.target.reset();
    closeCustomNotifModal();
    renderNotificationsPage();
    updateNotificationBadge();
}

function openCitySearchModal() {
    const modal = document.getElementById('city-search-modal');
    const input = document.getElementById('city-search-input');
    
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    input.value = '';

    const footer = document.getElementById('city-search-footer');
    if (citySearchTargetInput && citySearchTargetInput.id === 'emp-city') {
        footer.classList.remove('hidden');
    } else {
        footer.classList.add('hidden');
    }

    setTimeout(() => input.focus(), 50); // Small delay to ensure focus works after flex apply
    
    renderCitySearchResults('');
}

function closeCitySearchModal() {
    document.getElementById('city-search-modal').classList.add('hidden');
    document.getElementById('city-search-modal').classList.remove('flex');
    citySearchTargetInput = null; // Ensure target is cleared on close
}

function renderCitySearchResults(query) {
    const list = document.getElementById('city-search-list');
    const q = query.toLowerCase();
    
    let citiesToSearch = cities;
    let isRestricted = false;
    if (currentUser && currentUser.role === 'employee' && currentUser.city && currentUser.city !== 'all') {
        citiesToSearch = cities.filter(c => c.name === currentUser.city);
        isRestricted = true;
    }

    const matches = citiesToSearch.filter(c =>
        c.name.toLowerCase().includes(q) ||
        (c.state && c.state.toLowerCase().includes(q)) ||
        (c.country && c.country.toLowerCase().includes(q))
    );
    
    const showAllCities = citySearchTargetInput && !citySearchTargetInput.required && !isRestricted;

    if (matches.length === 0 && !showAllCities) {
        list.innerHTML = '<p class="text-center text-gray-500 py-4 text-sm">No locations found.</p>';
        return;
    }

    const groupedByCountry = matches.reduce((acc, city) => {
        const country = city.country || 'Uncategorized';
        if (!acc[country]) {
            acc[country] = [];
        }
        acc[country].push(city);
        return acc;
    }, {});

    let html = '';
    if (showAllCities) {
        html += `
            <div class="w-full text-left px-2 py-0.5">
                <div class="hover:bg-gray-700/50 rounded-lg text-white transition-colors flex justify-between items-center group border border-transparent hover:border-gray-600">
                    <button onclick="selectSearchedCity('all')" class="flex-grow text-left px-2 py-2.5 min-w-0">
                        <span class="font-medium">All Cities</span>
                    </button>
                </div>
            </div>
        `;
    }
    Object.keys(groupedByCountry).sort().forEach(country => {
        html += `
            <div class="px-2 pt-3 pb-1">
                <h4 class="text-xs font-bold uppercase text-gray-500 tracking-wider">${country}</h4>
            </div>
        `;
        
        html += groupedByCountry[country].map(c => {
            const actionButtons = currentView === 'dashboard' ? `
                <div class="flex items-center flex-shrink-0">
                    <button onclick="event.stopPropagation(); openCityEditModal(${c.id})" class="text-blue-400 hover:text-blue-300 p-2 rounded-full hover:bg-blue-500/20 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                        <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M17.414 2.586a2 2 0 00-2.828 0L7 10.172V13h2.828l7.586-7.586a2 2 0 000-2.828z"></path><path fill-rule="evenodd" d="M2 6a2 2 0 012-2h4a1 1 0 010 2H4v10h10v-4a1 1 0 112 0v4a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" clip-rule="evenodd"></path></svg>
                    </button>
                    <button onclick="event.stopPropagation(); confirmDeleteCity(${c.id}, '${c.name.replace(/'/g, "\\'")}')" class="text-red-500 hover:text-red-400 p-2 rounded-full hover:bg-red-500/20 opacity-0 group-hover:opacity-100 transition-opacity z-10 mr-1">
                        <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path fill-rule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clip-rule="evenodd"></path></svg>
                    </button>
                </div>
            ` : '';

            const isSelected = citySearchTargetInput && citySearchTargetInput.value.split(', ').includes(c.name);

            return `
                <div class="w-full text-left px-2 py-0.5">
                    <div class="${isSelected ? 'bg-blue-600/20 border-blue-500/50' : 'hover:bg-gray-700/50 border-transparent'} rounded-lg text-white transition-colors flex justify-between items-center group border hover:border-gray-600">
                        <button onclick="selectSearchedCity('${c.name}')" class="flex-grow text-left px-2 py-2.5 min-w-0">
                            <span class="font-medium">${c.name}</span>
                            <span class="text-xs text-gray-500 group-hover:text-gray-300 ml-2">${c.state || ''}</span>
                            ${isSelected ? '<span class="ml-auto text-blue-400">✓</span>' : ''}
                        </button>
                        ${actionButtons}
                    </div>
                </div>
            `;
        }).join('');
    });

    list.innerHTML = html;
}

function selectSearchedCity(cityName) {
    if (citySearchTargetInput) {
        if (citySearchTargetInput.id === 'emp-city') {
            // Multi-select logic for employee/admin assignment
            let current = citySearchTargetInput.value;
            if (cityName === 'all') {
                citySearchTargetInput.value = 'all';
                closeCitySearchModal();
            } else {
                if (current === 'all' || current === '') {
                    citySearchTargetInput.value = cityName;
                } else {
                    let citiesArr = current.split(', ').filter(s => s !== 'all' && s !== '');
                    if (citiesArr.includes(cityName)) {
                        citiesArr = citiesArr.filter(c => c !== cityName);
                    } else {
                        citiesArr.push(cityName);
                    }
                    citySearchTargetInput.value = citiesArr.join(', ');
                }
                renderCitySearchResults(document.getElementById('city-search-input').value);
            }
            return; // Don't close search yet, user might be picking multiple
        }

        citySearchTargetInput.value = cityName;

        // Load technicians and campaigns when a city is selected for an appointment
        const parentForm = citySearchTargetInput.closest('#appointment-form');
        if (parentForm && citySearchTargetInput.name === 'city') {
            updateModalDropdownsByCity(cityName);
        }

        citySearchTargetInput = null; // Reset target
    } else {
        handleCityFilterChange({ target: { value: cityName } });
    }
    closeCitySearchModal();
}

function openModalCitySearch(element) {
    // The target is the input field. The element could be the input or the button.
    citySearchTargetInput = element.nodeName === 'INPUT' ? element : element.previousElementSibling;
    openCitySearchModal();
}

function openCityEditModal(cityId) {
    // Ensure search modal is fully closed to prevent UI "weirdness"
    const searchModal = document.getElementById('city-search-modal');
    searchModal.classList.add('hidden');
    searchModal.classList.remove('flex');
    
    const city = cities.find(c => c.id === cityId);
    if (!city) return;

    const modal = document.getElementById('city-modal');
    const form = document.getElementById('city-form');
    const nameInput = document.getElementById('city-modal-name-input');
    
    document.getElementById('city-modal-title').textContent = 'Edit Location';
    document.getElementById('city-form-submit-btn').textContent = 'Save Changes';
    document.getElementById('city-edit-id').value = city.id;

    // Data Integrity: Name cannot be edited once created
    if (nameInput) nameInput.readOnly = true;
    if (nameInput) nameInput.classList.add('opacity-50', 'cursor-not-allowed');

    form.city.value = city.name || '';
    form.state.value = city.state || '';
    form.country.value = city.country || '';

    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function confirmDeleteCity(cityId, cityName) {
    openConfirmationModal(
        'Delete City',
        `Are you sure you want to delete "${cityName}"? This can only be done if the city is not in use. This action cannot be undone.`,
        () => deleteCityById(cityId)
    );
}

async function deleteCityById(cityId) {
    try {
        const response = await fetch(`http://localhost:5000/api/cities/${cityId}`, {
            method: 'DELETE'
        });

        const data = await response.json();

        if (!response.ok) {
            openAlertModal('Deletion Failed', data.error || 'Failed to delete city.');
            return;
        }

        const deletedCityName = data.city.name;

        if (globalCityFilter === deletedCityName) {
            handleCityFilterChange({ target: { value: 'all' } });
        } else {
            await fetchCities();
            rerenderCurrentView();
        }
        
        renderCitySearchResults(document.getElementById('city-search-input').value);

    } catch (error) {
        console.error('deleteCityById error:', error);
        openAlertModal('Error', 'An error occurred while deleting the city.');
    }
}

async function fetchEmployees() {
    try {
        const response = await fetch("http://localhost:5000/api/employees");
        if (response.ok) {
            employees = await response.json();
            renderEmployeeList();
            if (currentView === 'accounting') renderAccounting();
        }
    } catch (e) {
        console.error("Failed to fetch employees", e);
    }
}

async function fetchAdmins() {
    try {
        const response = await fetch("http://localhost:5000/api/users?role=admin");
        if (response.ok) {
            const data = await response.json();
            // Ensure we only store users with the 'admin' role
            admins = data.filter(u => u.role && u.role.toLowerCase() === 'admin');
            if (currentView === 'accounting') renderAccounting();
        }
    } catch (e) {
        console.error("Failed to fetch admins", e);
    }
}

let hasInjectedEmployeeModal = false;

// --- USER PROFILE MANAGEMENT ---
function injectUserProfileModal() {
    if (document.getElementById('user-profile-modal')) return;

    const modalHtml = `
    <div id="user-profile-modal" class="fixed inset-0 bg-black/80 hidden items-center justify-center z-[60] backdrop-blur-sm transition-opacity" onclick="if(event.target === this) closeUserProfileModal()">
        <div class="bg-gray-800 p-8 rounded-xl shadow-2xl w-full max-w-sm border border-gray-700 relative transform transition-all scale-100">
            <button onclick="closeUserProfileModal()" class="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors p-1 rounded-full hover:bg-gray-700">
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg>
            </button>
            
            <div class="text-center mb-8">
                <div class="w-24 h-24 bg-gradient-to-br from-blue-600 to-blue-800 rounded-full flex items-center justify-center mx-auto mb-4 text-3xl font-bold text-white shadow-xl border-4 border-gray-800 ring-2 ring-blue-500/50">
                    <span id="profile-initials"></span>
                </div>
                <h2 class="text-2xl font-bold text-white mb-1" id="profile-name"></h2>
                <p class="text-gray-400 text-sm" id="profile-email"></p>
                <div class="mt-3">
                    <span class="px-3 py-1 bg-gray-700/50 text-blue-300 border border-blue-500/20 rounded-full text-xs font-bold uppercase tracking-wider" id="profile-role"></span>
                </div>
            </div>

            <div class="space-y-3 pt-6 border-t border-gray-700">
                 <button id="profile-manage-employees-btn" onclick="openEmployeeListModal()" class="w-full py-2.5 px-4 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-bold transition-all flex items-center justify-center gap-2 group hidden">
                    <svg class="w-5 h-5 text-gray-400 group-hover:text-white transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"></path></svg>
                    Manage Employees
                </button>
                 <button onclick="handleLogoutAndClose()" class="w-full py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white rounded-lg font-bold transition-all shadow-lg shadow-red-900/20 flex items-center justify-center gap-2 group">
                    <svg class="w-5 h-5 group-hover:-translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"></path></svg>
                    Sign Out
                </button>
            </div>
        </div>
    </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}

function injectEmployeeListModal() {
    if (document.getElementById('employee-list-modal')) return;
    
    const modalHtml = `
    <div id="employee-list-modal" class="fixed inset-0 bg-black/80 hidden items-center justify-center z-[65] backdrop-blur-sm transition-opacity opacity-0 pointer-events-none" onclick="if(event.target === this) closeEmployeeListModal()">
        <div class="bg-gray-800 p-8 rounded-xl shadow-2xl w-full max-w-4xl border border-gray-700 relative transform transition-all scale-95 flex flex-col max-h-[90vh]">
            <div class="flex flex-col md:flex-row justify-between items-center mb-4 gap-4">
                <h2 class="text-2xl font-bold text-white">Employees</h2>
            </div>
            
            <!-- Tabs -->
            <div class="flex space-x-1 border-b border-gray-700 mb-4">
                <button onclick="switchEmployeeTab('list')" id="emp-tab-btn-list" class="px-4 py-2 text-sm font-medium text-white border-b-2 border-blue-500 transition-colors">Employees List</button>
                <button onclick="switchEmployeeTab('payments')" id="emp-tab-btn-payments" class="px-4 py-2 text-sm font-medium text-gray-400 hover:text-white border-b-2 border-transparent hover:border-gray-600 transition-colors">Payment Records</button>
            </div>

            <!-- Tab Content: List -->
            <div id="emp-tab-list" class="flex flex-col flex-grow overflow-hidden">
                <div class="flex flex-col md:flex-row items-start md:items-center gap-2 mb-4">
                    <input type="text" id="emp-search" oninput="renderEmployeeList()" placeholder="Search employees..." class="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 w-full md:w-48">
                    <select id="emp-filter-city" onchange="renderEmployeeList()" class="bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 cursor-pointer">
                        <option value="all">All Cities</option>
                    </select>
                    <button onclick="openAddEmployeeModal()" class="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold text-sm transition-colors flex items-center gap-2 whitespace-nowrap ml-auto">
                        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
                        Add
                    </button>
                </div>

                <div class="overflow-y-auto custom-scrollbar flex-grow">
                    <table class="min-w-full text-left text-sm text-gray-300">
                        <thead class="bg-gray-700/50 text-xs uppercase font-medium text-gray-400 sticky top-0 backdrop-blur-md">
                            <tr>
                                <th class="px-4 py-3 rounded-tl-lg">Name</th>
                                <th class="px-4 py-3">Email</th>
                                <th class="px-4 py-3 text-right">Salary</th>
                                <th class="px-4 py-3">Password</th>
                                <th class="px-4 py-3 text-center">City</th>
                                <th class="px-4 py-3 text-center rounded-tr-lg">Actions</th>
                            </tr>
                        </thead>
                        <tbody id="employee-list-body" class="divide-y divide-gray-700">
                            <!-- Rows injected here -->
                        </tbody>
                    </table>
                </div>
            </div>
            
            <!-- Tab Content: Payments -->
            <div id="emp-tab-payments" class="hidden flex-grow flex items-center justify-center p-8">
                <div class="text-center">
                    <svg class="w-16 h-16 text-gray-600 mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                    </svg>
                    <h3 class="text-xl font-medium text-gray-400">Payment Records</h3>
                    <p class="text-gray-500 mt-2">This feature will be available soon.</p>
                </div>
            </div>

            <div class="mt-6 flex justify-end pt-4 border-t border-gray-700">
                <button onclick="closeEmployeeListModal()" class="px-4 py-2 text-gray-300 hover:text-white transition-colors">Close</button>
            </div>
        </div>
    </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
}

function switchEmployeeTab(tabName) {
    // Update buttons
    document.getElementById('emp-tab-btn-list').className = tabName === 'list' 
        ? "px-4 py-2 text-sm font-medium text-white border-b-2 border-blue-500 transition-colors"
        : "px-4 py-2 text-sm font-medium text-gray-400 hover:text-white border-b-2 border-transparent hover:border-gray-600 transition-colors";
        
    document.getElementById('emp-tab-btn-payments').className = tabName === 'payments'
        ? "px-4 py-2 text-sm font-medium text-white border-b-2 border-blue-500 transition-colors"
        : "px-4 py-2 text-sm font-medium text-gray-400 hover:text-white border-b-2 border-transparent hover:border-gray-600 transition-colors";

    // Show/Hide Content
    if (tabName === 'list') {
        document.getElementById('emp-tab-list').classList.remove('hidden');
        document.getElementById('emp-tab-list').classList.add('flex');
        document.getElementById('emp-tab-payments').classList.add('hidden');
    } else {
        document.getElementById('emp-tab-list').classList.add('hidden');
        document.getElementById('emp-tab-list').classList.remove('flex');
        document.getElementById('emp-tab-payments').classList.remove('hidden');
    }
}

function injectAddEmployeeModal() {
    if (document.getElementById('add-employee-modal')) return;
    
    const modalHtml = `
    <div id="add-employee-modal" class="fixed inset-0 bg-black/80 hidden items-center justify-center z-[70] backdrop-blur-sm transition-opacity opacity-0 pointer-events-none" onclick="if(event.target === this) closeAddEmployeeModal()">
        <div class="bg-gray-800 p-8 rounded-xl shadow-2xl w-full max-w-md border border-gray-700 relative transform transition-all scale-95 max-h-[90vh] overflow-y-auto custom-scrollbar">
            <h2 id="employee-modal-title" class="text-2xl font-bold text-white mb-6">Add New Employee</h2>
            <form id="employee-form" onsubmit="handleAddEmployeeSubmit(event)" class="space-y-4">
                <input type="hidden" id="employee-edit-index" value="-1">
                <div>
                    <label class="block text-sm font-medium text-gray-400 mb-1">Full Name</label>
                    <input type="text" name="name" id="emp-name" required class="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none" placeholder="e.g. John Doe">
                </div>
                <div>
                    <label class="block text-sm font-medium text-gray-400 mb-1">Email Address</label>
                    <input type="email" name="email" id="emp-email" required class="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none" placeholder="john@example.com">
                </div>
                <div>
                    <label class="block text-sm font-medium text-gray-400 mb-1">Password</label>
                    <input type="text" name="password" id="emp-password" required class="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none" placeholder="••••••••">
                </div>
                <div>
                    <label class="block text-sm font-medium text-gray-400 mb-1">Monthly Salary ($)</label>
                    <input type="number" name="salary" id="emp-salary" step="0.01" required class="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none" placeholder="0.00">
                </div>
                <div>
                    <label class="block text-sm font-medium text-gray-400 mb-1">City Assignment</label>
                    <div class="relative">
                        <input type="text" name="city" id="emp-city" placeholder="Select City" required readonly onclick="openModalCitySearch(this)" class="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer">
                        <button type="button" onclick="openModalCitySearch(this)" class="absolute inset-y-0 right-0 px-3 flex items-center text-gray-400 hover:text-white" tabindex="-1"><svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg></button>
                    </div>
                </div>
                <div>
                    <label class="block text-sm font-medium text-gray-400 mb-1">Custom Note</label>
                    <textarea name="customNote" id="emp-custom-note" class="w-full bg-gray-900 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:ring-2 focus:ring-blue-500 outline-none" placeholder="Additional details..." rows="2"></textarea>
                </div>
                <div class="flex justify-end gap-3 mt-6">
                    <button type="button" onclick="closeAddEmployeeModal()" class="px-4 py-2 text-gray-300 hover:text-white transition-colors">Cancel</button>
                    <button type="submit" class="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold transition-all shadow-lg shadow-blue-900/20">Save</button>
                </div>
            </form>
        </div>
    </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
    hasInjectedEmployeeModal = true;
}

function renderUserProfileInNav() {
    let btn = document.getElementById('nav-user-profile-btn');
    
    // If button doesn't exist, try to inject it next to notifications
    if (!btn) {
        const notifBtn = document.getElementById('nav-notifications');
        if (notifBtn && notifBtn.parentNode) {
            const wrapper = document.createElement('div');
            wrapper.className = 'ml-4 flex items-center';
            wrapper.innerHTML = `<button id="nav-user-profile-btn" class="flex items-center gap-3 px-3 py-1.5 rounded-lg hover:bg-gray-800 transition-all border border-transparent hover:border-gray-700 group focus:outline-none"></button>`;
            notifBtn.parentNode.insertBefore(wrapper, notifBtn.nextSibling);
            btn = wrapper.querySelector('button');
        }
    }

    if (btn && currentUser) {
        const initial = (currentUser.name || 'U').charAt(0).toUpperCase();
        btn.onclick = openUserProfileModal;
        btn.innerHTML = `
            <div class="text-right hidden md:block">
                <div class="text-sm font-bold text-white group-hover:text-blue-400 transition-colors">${currentUser.name}</div>
                <div class="text-xs text-gray-500">${currentUser.role}</div>
            </div>
            <div class="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-sm font-bold text-white shadow-md border border-gray-700 ring-2 ring-transparent group-hover:ring-blue-500/50 transition-all">
                ${initial}
            </div>
        `;
    }
}

function openUserProfileModal() {
    if (!currentUser) return;
    
    document.getElementById('profile-name').textContent = currentUser.name;
    document.getElementById('profile-email').textContent = currentUser.email;
    document.getElementById('profile-role').textContent = currentUser.role.toUpperCase();
    document.getElementById('profile-initials').textContent = currentUser.name.charAt(0).toUpperCase();

    const addEmpBtn = document.getElementById('profile-manage-employees-btn');
    if (addEmpBtn) {
        if (currentUser.role === 'admin') {
            addEmpBtn.classList.remove('hidden');
        } else {
            addEmpBtn.classList.add('hidden');
        }
    }

    const modal = document.getElementById('user-profile-modal');
    modal.classList.remove('hidden');
    modal.classList.add('flex');
}

function closeUserProfileModal() {
    const modal = document.getElementById('user-profile-modal');
    modal.classList.add('hidden');
    modal.classList.remove('flex');
}

function openEmployeeListModal() {
    closeUserProfileModal(); // Close profile modal if open
    
    const modal = document.getElementById('employee-list-modal');
    modal.classList.remove('hidden', 'pointer-events-none', 'opacity-0');
    modal.classList.add('flex', 'opacity-100', 'pointer-events-auto');
    const modalContent = modal.querySelector('div');
    modalContent.classList.remove('scale-95');
    modalContent.classList.add('scale-100');
    
    switchEmployeeTab('list');
    populateEmployeeModalFilters();
    fetchEmployees();
}

function populateEmployeeModalFilters() {
    const select = document.getElementById('emp-filter-city');
    if (!select) return;
    select.innerHTML = '<option value="all">All Cities</option>';
    cities.forEach(city => {
        const opt = document.createElement('option');
        opt.value = city.name;
        opt.textContent = city.name;
        select.appendChild(opt);
    });
}

function closeEmployeeListModal() {
    const modal = document.getElementById('employee-list-modal');
    modal.classList.remove('opacity-100', 'pointer-events-auto');
    modal.classList.add('opacity-0', 'pointer-events-none');
    const modalContent = modal.querySelector('div');
    modalContent.classList.remove('scale-100');
    modalContent.classList.add('scale-95');
    setTimeout(() => {
        modal.classList.remove('flex');
        modal.classList.add('hidden');
    }, 200);
}

function openAddEmployeeModal(isEdit = false) {
    const modal = document.getElementById('add-employee-modal');
    modal.classList.remove('hidden', 'pointer-events-none', 'opacity-0');
    modal.classList.add('flex', 'opacity-100', 'pointer-events-auto');
    const modalContent = modal.querySelector('div');
    modalContent.classList.remove('scale-95');
    modalContent.classList.add('scale-100');
    
    const form = document.getElementById('employee-form');
    if (!isEdit) {
        form.reset();
        document.getElementById('employee-edit-index').value = "-1";
        document.getElementById('employee-modal-title').textContent = "Add New Employee";
        // Clear city input specifically if reset didn't catch it nicely or for logic clarity
        if(form.city) form.city.value = '';
    }
}

function closeAddEmployeeModal() {
    const modal = document.getElementById('add-employee-modal');
    modal.classList.remove('opacity-100', 'pointer-events-auto');
    modal.classList.add('opacity-0', 'pointer-events-none');
    const modalContent = modal.querySelector('div');
    modalContent.classList.remove('scale-100');
    modalContent.classList.add('scale-95');
    setTimeout(() => {
        modal.classList.remove('flex');
        modal.classList.add('hidden');
    }, 200);
}

function renderEmployeeList() {
    const tbody = document.getElementById('employee-list-body');
    const searchInput = document.getElementById('emp-search');
    const cityFilter = document.getElementById('emp-filter-city');
    
    const searchTerm = searchInput ? searchInput.value.toLowerCase() : '';
    const selectedCity = cityFilter ? cityFilter.value : 'all';

    let filtered = employees;

    if (selectedCity !== 'all') {
        filtered = filtered.filter(e => {
            if (!e.city) return false;
            const cityList = e.city.split(',').map(c => c.trim());
            return cityList.includes('all') || cityList.includes(selectedCity);
        });
    }

    if (searchTerm) {
        filtered = filtered.filter(e => e.name.toLowerCase().includes(searchTerm) || e.email.toLowerCase().includes(searchTerm));
    }

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="p-4 text-center text-gray-500">No employees found.</td></tr>`;
        return;
    }
    
    tbody.innerHTML = filtered.map((emp) => `
        <tr class="hover:bg-gray-800/50 transition-colors border-b border-gray-700/50 last:border-0">
            <td class="px-4 py-3 font-medium text-white">${emp.name}</td>
            <td class="px-4 py-3 text-gray-400">${emp.email}</td>
            <td class="px-4 py-3 text-right font-mono text-emerald-400">$${Number(emp.salary || 0).toFixed(2)}</td>
            <td class="px-4 py-3 text-gray-500 font-mono tracking-widest">${emp.password || '••••••••'}</td>
            <td class="px-4 py-3 text-gray-400 text-sm text-center">${emp.city || 'All'}</td>
            <td class="px-4 py-3 text-center flex justify-center gap-3">
                <button onclick="editEmployee(${employees.indexOf(emp)})" class="text-blue-400 hover:text-blue-300 text-xs font-bold transition-colors">Edit</button>
                <button onclick="deleteEmployee(${emp.id})" class="text-red-400 hover:text-red-300 text-xs font-bold transition-colors">Delete</button>
            </td>
        </tr>
    `).join('');
}

function editEmployee(index) {
    const emp = employees[index];
    openAddEmployeeModal(true);
    
    document.getElementById('employee-edit-index').value = index;
    document.getElementById('employee-modal-title').textContent = "Edit Employee";
    
    document.getElementById('emp-name').value = emp.name;
    document.getElementById('emp-email').value = emp.email;
    document.getElementById('emp-salary').value = emp.salary;
    document.getElementById('emp-password').value = emp.password || ''; // If backend sends it
    document.getElementById('emp-custom-note').value = emp.custom_note || '';
    const roleSelect = document.getElementById('emp-role');
    if (roleSelect) roleSelect.value = emp.role || 'employee';
    document.getElementById('emp-city').value = emp.city || 'all';
}

async function handleAddEmployeeSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const index = parseInt(document.getElementById('employee-edit-index').value);
    
    const payload = {
        name: fd.get('name'),
        email: fd.get('email'),
        password: fd.get('password'),
        salary: parseFloat(fd.get('salary')),
        custom_note: fd.get('customNote'),
        city: fd.get('city'),
        role: fd.get('role') || 'employee'
    };

    const url = index === -1 
        ? "http://localhost:5000/api/employees" 
        : `http://localhost:5000/api/employees/${employees[index].id}`;
    const method = index === -1 ? "POST" : "PUT";

    try {
        const response = await fetch(url, {
            method: method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        if (!response.ok) throw new Error(await response.text());

        // openAlertModal("Success", index === -1 ? "Employee added successfully." : "Employee updated.");
        e.target.reset();
        closeAddEmployeeModal();
        fetchEmployees();
    } catch (err) {
        console.error("Save employee failed:", err);
        openAlertModal("Error", "Failed to save employee. " + err.message);
    }
}

async function deleteEmployee(id) {
    openConfirmationModal("Delete Employee", "Are you sure you want to delete this employee?", async () => {
        try {
            const response = await fetch(`http://localhost:5000/api/employees/${id}`, {
                method: "DELETE"
            });
            
            if (!response.ok) throw new Error(await response.text());
            
            fetchEmployees();
        } catch (err) {
            console.error("Delete employee failed:", err);
            openAlertModal("Error", "Failed to delete employee.");
        }
    });
}

function handleLogoutAndClose() {
    closeUserProfileModal();
    handleLogout();
}

function applyRolePermissions() {
    if (!currentUser) return;

    const isAdmin = currentUser.role === 'admin';
    const isEmployee = currentUser.role === 'employee';

    // Handle visibility of admin-only elements
    document.querySelectorAll('.admin-only').forEach(el => {
        // Check if element is a stateful container (view, modal, popup)
        // These should not be forcefully unhidden by permission logic; they manage their own visibility.
        const isStateful = el.classList.contains('view-section') || 
                           el.id === 'notifications-window' || 
                           (el.id && el.id.includes('modal'));

        if (isAdmin) {
            if (!isStateful) el.classList.remove('hidden');
            el.style.display = '';
        } else if (isEmployee || currentUser.role === 'technician') {
            // Allow specific roles to see certain admin-only elements
            const employeeAllowed = [
                'nav-invoices', 'view-invoices',
                'nav-technicians', 'view-technicians',
                'nav-services', 'view-services',
                'nav-notifications', 'notifications-window',
                'appt-controls',
                'main-modal',
                'tech-invoice-modal',
                'invoice-details-modal',
                'btn-delete-paid-invoices',
                'delete-paid-invoices-modal'
            ];
            
            const techAllowed = ['nav-invoices', 'view-invoices'];
            const allowedIds = isEmployee ? employeeAllowed : techAllowed;

            if (el.id && allowedIds.includes(el.id)) {
                if (!isStateful) el.classList.remove('hidden');
                el.style.display = '';
            } else {
                el.classList.add('hidden');
                el.style.display = 'none';
            }
        } else {
            // Technicians see no admin elements
            el.classList.add('hidden');
            el.style.display = 'none'; // Force hide
        }
    });

    // Also handle non-admin-only but role-specific elements
    const employeeRestricted = ['btn-add-tech', 'btn-add-service'];
    employeeRestricted.forEach(id => {
        const btn = document.getElementById(id);
        if (btn) {
            if (isEmployee) {
                btn.style.display = 'none';
            } else if (isAdmin) {
                btn.style.display = ''; // Ensure it's visible for admin
            }
        }
    });

    // Date filters in Appointments and Ad Spent views:
    // - Admin uses global dashboard filter (hide local inputs to avoid confusion/duplication)
    // - Employees/Techs use local inputs (since they don't have dashboard)
    const apptDateFilters = ['appt-date-from', 'appt-date-to', 'ad-date-from', 'ad-date-to'];
    apptDateFilters.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.style.display = isAdmin ? 'none' : '';
        }
    });
}

// --- COLOR ADJUSTMENT (THEME) MANAGEMENT ---
// Initialize
document.addEventListener('DOMContentLoaded', () => {
    // Initially, just show the login page.
    fetchCities();
    fetchServices();
    fetchAppointments();
    fetchCampaigns();
    fetchTechnicians();
    fetchInvoices();
    document.getElementById('login-view').classList.remove('hidden');
    document.getElementById('main-app-view').classList.add('hidden');
    
    populateMonthFilter();
    injectUserProfileModal();
    injectEmployeeListModal();
    injectAddEmployeeModal();
    
    // Remove any redundant legacy logout buttons if they exist
    document.querySelectorAll('#nav-logout, .logout-btn').forEach(el => {
        el.style.display = 'none';
    });

    document.addEventListener('click', (event) => {
        const notifWindow = document.getElementById('notifications-window');
        const notifButton = document.getElementById('nav-notifications');
        if (notifWindow && !notifWindow.classList.contains('hidden')) {
            // Check if the click is outside the window, not on the button, and not on another modal
            if (!notifWindow.contains(event.target) && !notifButton.contains(event.target) && !event.target.closest('.fixed.inset-0')) {
                toggleNotificationsWindow();
            }
        }
    });

    // Auto-refresh notifications every minute to handle date changes
    setInterval(() => {
        if (currentUser) {
            updateNotificationBadge();
            // If notification window is open, refresh it
            const notifWindow = document.getElementById('notifications-window');
            if (notifWindow && !notifWindow.classList.contains('hidden')) {
                renderNotificationsPage();
            }
        }
    }, 60000);
});

let expenseCompChart = null;
function updateExpenseComparisonChart(data) {
    const ctx = document.getElementById('expense-comparison-chart');
    if (!ctx) return;
    if (expenseCompChart) expenseCompChart.destroy();
    expenseCompChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: ['Withdrawals', 'Salaries', 'Other'],
            datasets: [{
                data: [data.withdrawals, data.salaries, data.other],
                backgroundColor: ['#ef4444', '#3b82f6', '#8b5cf6'],
                borderRadius: 6,
                barThickness: 40
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: { grid: { display: false }, ticks: { color: '#9ca3af', font: { size: 10 } } },
                y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#ffffff', font: { size: 11, weight: 'bold' } } }
            },
            plugins: { legend: { display: false } }
        }
    });
}
