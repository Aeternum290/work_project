// Base URL para las APIs
const API_BASE = 'https://localhost:3001/api';

// Sample data (como fallback)
let users = [
    { id: 1, name: "María González", email: "maria@email.com", phone: "555-1234", type: "resident", status: "active" },
    { id: 2, name: "Carlos López", email: "carlos@email.com", phone: "555-5678", type: "resident", status: "active" },
    { id: 3, name: "Ana Martínez", email: "ana@email.com", phone: "555-9012", type: "resident", status: "inactive" },
    { id: 4, name: "Jorge Silva", email: "jorge@email.com", phone: "555-3456", type: "admin", status: "active" },
    { id: 5, name: "Laura Díaz", email: "laura@email.com", phone: "555-7890", type: "staff", status: "active" }
];

let residences = [
    { id: 1, address: "Calle Principal 123", rooms: 3, bathrooms: 2, area: 120, price: 350, status: "occupied" },
    { id: 2, address: "Avenida Central 456", rooms: 2, bathrooms: 1, area: 80, price: 280, status: "occupied" },
    { id: 3, address: "Plaza Mayor 789", rooms: 4, bathrooms: 3, area: 150, price: 420, status: "available" },
    { id: 4, address: "Calle Secundaria 321", rooms: 3, bathrooms: 2, area: 110, price: 320, status: "occupied" },
    { id: 5, address: "Avenida Norte 654", rooms: 2, bathrooms: 1, area: 75, price: 260, status: "maintenance" }
];

// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeNavigation();
    initializeSidebarToggle();
    initializeEventListeners();
    loadDashboardData();
    resizeCIFrame(); //COMUNICACION INTERNA

    
});

document.addEventListener('DOMContentLoaded', async() => {
    try {
        const res = await fetch("/api/perfil", {
        credentials: "include",
        });
        if (!res.ok) throw new Error("No autenticado");
        const data = await res.json();

        // Actualiza el nombre en el header
        const nameDiv = document.querySelector(".name");
        const mailDiv = document.querySelector(".mail");
        if (nameDiv && mailDiv) {
            nameDiv.textContent = `Hola Administrador, ${data.nombre} ${data.apellido}`;
            mailDiv.textContent = `${data.correo}`;
        }

        // (Opcional) cambia el avatar inicial
        const avatarDiv = document.querySelector(".user-profile");
        if (avatarDiv && data.nombre && data.apellido) {
        avatarDiv.textContent = data.nombre.charAt(0).toUpperCase() + data.apellido.charAt(0).toUpperCase();
        }
    } catch (err) {
        console.error("Error cargando perfil:", err);
        // si no está autenticado, redirige al login
        window.location.href = "/";
    }
} )

// Navigation between modules
function initializeNavigation() {
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            
            // Remove active class from all links
            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            
            // Add active class to clicked link
            this.classList.add('active');
            
            // Hide all sections
            document.querySelectorAll('.module-section').forEach(section => {
                section.classList.remove('active');
            });
            
            // Show the target section
            const target = this.getAttribute('data-target');
            document.getElementById(target).classList.add('active');
            
            // Load data for the active section
            //PARA LLAMAR LAS PANTALLAS
            if (target === 'dashboard') {
                loadDashboardData();
            } else if (target === 'usuarios') {
                loadUsers();
            } else if (target === 'residencias') {
                loadResidences();
            } else if (target === 'comunicacion'){
                resizeCIFrame();
            }
        });
    });
}

// Toggle sidebar on mobile
function initializeSidebarToggle() {
    const sidebarToggle = document.getElementById('sidebarToggle');
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', function() {
            const sidebar = document.querySelector('.sidebar');
            const mainContent = document.querySelector('.main-content');
            const navbar = document.querySelector('.navbar');
            
            sidebar.classList.toggle('expanded');
            mainContent.classList.toggle('expanded');
            navbar.classList.toggle('expanded');
        });
    }
}

// Handle window resize
function handleResize() {
    const sidebar = document.querySelector('.sidebar');
    const mainContent = document.querySelector('.main-content');
    const navbar = document.querySelector('.navbar');
    
    if (window.innerWidth > 768) {
        sidebar.classList.remove('expanded');
        mainContent.classList.remove('expanded');
        navbar.classList.remove('expanded');
    }
}

window.addEventListener('resize', handleResize);

//COMUNICACION INTERNA
// ---- Ajuste de alto del iframe de Comunicación Interna ----
function resizeCIFrame() {
  const iframe = document.getElementById('ciFrame');
  if (!iframe) return;

  const nav = document.querySelector('.navbar');
  const navH = nav ? nav.offsetHeight : 0;

  // margen superior+inferior aproximado dentro de la card
  const padding = 60;
  iframe.style.height = `${window.innerHeight - navH - padding}px`;
}

// Recalcular al cambiar tamaño de ventana
window.addEventListener('resize', resizeCIFrame);


// Initialize charts
function initializeCharts() {
    // Revenue chart
    const revenueCtx = document.getElementById('revenueChart');
    if (revenueCtx) {
        const revenueChart = new Chart(revenueCtx.getContext('2d'), {
            type: 'line',
            data: {
                labels: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago'],
                datasets: [{
                    label: 'Ingresos en MXN',
                    data: [18500, 20200, 19800, 23400, 22000, 25100, 23800, 24850],
                    backgroundColor: 'rgba(52, 152, 219, 0.2)',
                    borderColor: 'rgba(52, 152, 219, 1)',
                    borderWidth: 2,
                    tension: 0.3,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    tooltip: {
                        mode: 'index',
                        intersect: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: {
                            drawBorder: false
                        },
                        ticks: {
                            callback: function(value) {
                                return '$' + value.toLocaleString();
                            }
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }

    // Status chart
    const statusCtx = document.getElementById('statusChart');
    if (statusCtx) {
        const statusChart = new Chart(statusCtx.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: ['Completados', 'Pendientes', 'Rechazados'],
                datasets: [{
                    data: [72, 15, 13],
                    backgroundColor: [
                        'rgba(39, 174, 96, 0.8)',
                        'rgba(243, 156, 18, 0.8)',
                        'rgba(231, 76, 60, 0.8)'
                    ],
                    borderColor: [
                        'rgba(39, 174, 96, 1)',
                        'rgba(243, 156, 18, 1)',
                        'rgba(231, 76, 60, 1)'
                    ],
                    borderWidth: 1
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 20,
                            usePointStyle: true
                        }
                    }
                },
                cutout: '65%'
            }
        });
    }
}

// Initialize event listeners
function initializeEventListeners() {
    // User management
    const saveUserBtn = document.getElementById('saveUser');
    if (saveUserBtn) {
        saveUserBtn.addEventListener('click', saveUser);
    }
    
    // Residence management
    const saveResidenceBtn = document.getElementById('saveResidence');
    if (saveResidenceBtn) {
        saveResidenceBtn.addEventListener('click', saveResidence);
    }
    
    // Search functionality
    const userSearch = document.getElementById('userSearch');
    if (userSearch) {
        userSearch.addEventListener('input', searchUsers);
    }
    
    const residenceSearch = document.getElementById('residenceSearch');
    if (residenceSearch) {
        residenceSearch.addEventListener('input', searchResidences);
    }
    
    // Modal reset on hide
    const userModal = document.getElementById('userModal');
    if (userModal) {
        userModal.addEventListener('hidden.bs.modal', resetUserModal);
    }
    
    const residenceModal = document.getElementById('residenceModal');
    if (residenceModal) {
        residenceModal.addEventListener('hidden.bs.modal', resetResidenceModal);
    }
}

// API Functions
async function apiRequest(endpoint, options = {}) {
    try {
        const response = await fetch(`${API_BASE}${endpoint}`, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        return await response.json();
    } catch (error) {
        console.error('API Request failed:', error);
        showAlert('Error de conexión con el servidor', 'error');
        throw error;
    }
}

// Dashboard functions
async function loadDashboardData() {
    try {
        // Load stats
        const stats = await apiRequest('/residences/stats');
        updateDashboardStats(stats);
        
        // Load recent payments (you'll need to create this API endpoint)
        // const payments = await apiRequest('/payments/recent');
        // updateRecentPayments(payments);
        
        initializeCharts(stats);
    } catch (error) {
        // Fallback to static data
        console.log('Using fallback data for dashboard');
        initializeCharts();
    }
}

function updateDashboardStats(stats) {
    const { active_residents, monthly_income, occupied_residences, total_residences, pending_issues } = stats;
    
    // Update stats cards
    const statsCards = document.querySelectorAll('.stats-card .number');
    if (statsCards.length >= 4) {
        statsCards[0].textContent = active_residents || '142';
        statsCards[1].textContent = `$${monthly_income?.toLocaleString() || '24,850'}`;
        
        const occupancyRate = total_residences ? Math.round((occupied_residences / total_residences) * 100) : 85;
        statsCards[2].textContent = `${occupancyRate}%`;
        statsCards[3].textContent = pending_issues || '7';
    }
}

// Load users from API
async function loadUsers() {
    try {
        users = await apiRequest('/users');
        renderUsers(users);
    } catch (error) {
        // Fallback to static data
        console.log('Using fallback data for users');
        renderUsers(users);
    }
}

// Load residences from API
async function loadResidences() {
    try {
        residences = await apiRequest('/residences');
        renderResidences(residences);
    } catch (error) {
        // Fallback to static data
        console.log('Using fallback data for residences');
        renderResidences(residences);
    }
}

// Render users in table
function renderUsers(usersArray) {
    const tableBody = document.getElementById('userTableBody');
    if (!tableBody) return;
    
    tableBody.innerHTML = '';
    
    usersArray.forEach(user => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${user.id}</td>
            <td>${user.name}</td>
            <td>${user.email}</td>
            <td>${user.phone || ''}</td>
            <td>${getUserTypeLabel(user.type)}</td>
            <td><span class="badge ${user.status === 'active' ? 'bg-success' : 'bg-secondary'}">${user.status === 'active' ? 'Activo' : 'Inactivo'}</span></td>
            <td>
                <button class="btn btn-sm btn-outline-secondary action-btn toggle-status" 
                        data-id="${user.id}" 
                        data-status="${user.status}" 
                        title="${user.status === 'active' ? 'Deshabilitar usuario' : 'Habilitar usuario'}">
                    <i class="fas ${user.status === 'active' ? 'fa-user-slash' : 'fa-user-check'}"></i>
                </button>
                <button class="btn btn-sm btn-outline-primary action-btn edit-user" data-id="${user.id}">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn btn-sm btn-outline-danger action-btn delete-user" data-id="${user.id}">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        tableBody.appendChild(row);
    });
    
    // Add event listeners to action buttons
    document.querySelectorAll('.edit-user').forEach(btn => {
        btn.addEventListener('click', function() {
            const userId = this.getAttribute('data-id');
            editUser(userId);
        });
    });
    
    document.querySelectorAll('.delete-user').forEach(btn => {
        btn.addEventListener('click', function() {
            const userId = this.getAttribute('data-id');
            deleteUser(userId);
        });
    });

    document.querySelectorAll('.toggle-status').forEach(btn => {
        btn.addEventListener('click', async function () {
            const userId = this.getAttribute('data-id');
            const currentStatus = this.getAttribute('data-status'); // 'active' | 'inactive'
            await toggleUserStatus(userId, currentStatus);
        });
    });
}

// Render residences in table
function renderResidences(residencesArray) {
    const tableBody = document.getElementById('residenceTableBody');
    if (!tableBody) return;
    
    tableBody.innerHTML = '';
    
    residencesArray.forEach(residence => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${residence.id}</td>
            <td>${residence.address}</td>
            <td>${residence.rooms}</td>
            <td>${residence.bathrooms}</td>
            <td>${residence.area}</td>
            <td>$${residence.price}</td>
            <td><span class="badge ${getResidenceStatusClass(residence.status)}">${getResidenceStatusLabel(residence.status)}</span></td>
            <td>
                <button class="btn btn-sm btn-outline-primary action-btn edit-residence" data-id="${residence.id}">
                    <i class="fas fa-edit"></i>
                </button>
                <button class="btn btn-sm btn-outline-danger action-btn delete-residence" data-id="${residence.id}">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        `;
        tableBody.appendChild(row);
    });
    
    // Add event listeners to action buttons
    document.querySelectorAll('.edit-residence').forEach(btn => {
        btn.addEventListener('click', function() {
            const residenceId = this.getAttribute('data-id');
            editResidence(residenceId);
        });
    });
    
    document.querySelectorAll('.delete-residence').forEach(btn => {
        btn.addEventListener('click', function() {
            const residenceId = this.getAttribute('data-id');
            deleteResidence(residenceId);
        });
    });
}

// User management functions
async function saveUser() {
    const name = document.getElementById('userName').value;
    const email = document.getElementById('userEmail').value;
    const phone = document.getElementById('userPhone').value;
    const type = document.getElementById('userType').value;
    
    if (name && email && type) {
        const saveUserBtn = document.getElementById('saveUser');
        const editId = saveUserBtn.getAttribute('data-edit-id');
        
        try {
            if (editId) {
                // Update existing user
                await apiRequest(`/users/${editId}`, {
                    method: 'PUT',
                    body: JSON.stringify({ name, email, phone, type, status: 'active' })
                });
                showAlert('Usuario actualizado exitosamente', 'success');
            } else {
                // Add new user
                await apiRequest('/users', {
                    method: 'POST',
                    body: JSON.stringify({ name, email, phone, type, status: 'active' })
                });
                showAlert('Usuario agregado exitosamente', 'success');
            }
            
            loadUsers();
            
            // Close modal and reset form
            const userModal = bootstrap.Modal.getInstance(document.getElementById('userModal'));
            if (userModal) {
                userModal.hide();
            }
            
        } catch (error) {
            showAlert('Error al guardar el usuario', 'error');
        }
    } else {
        showAlert('Por favor complete todos los campos requeridos', 'error');
    }
}

async function editUser(userId) {
    try {
        const user = await apiRequest(`/users/${userId}`);
        if (user) {
            document.getElementById('userName').value = user.name;
            document.getElementById('userEmail').value = user.email;
            document.getElementById('userPhone').value = user.phone || '';
            document.getElementById('userType').value = user.type;
            
            document.getElementById('userModalLabel').textContent = 'Editar Usuario';
            const saveUserBtn = document.getElementById('saveUser');
            saveUserBtn.textContent = 'Actualizar';
            
            // Store the user ID for update
            saveUserBtn.setAttribute('data-edit-id', userId);
            
            const modal = new bootstrap.Modal(document.getElementById('userModal'));
            modal.show();
        }
    } catch (error) {
        showAlert('Error al cargar el usuario', 'error');
    }
}

async function deleteUser(userId) {
    if (confirm('¿Está seguro de que desea eliminar este usuario?')) {
        try {
            await apiRequest(`/users/${userId}`, { method: 'DELETE' });
            showAlert('Usuario eliminado exitosamente', 'success');
            loadUsers();
        } catch (error) {
            showAlert('Error al eliminar el usuario', 'error');
        }
    }
}

async function toggleUserStatus(userId, currentStatus) {
    const newStatus = currentStatus === 'active' ? 'inactive' : 'active';
    await apiRequest(`/users/${userId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus })
    });
    showAlert(`Usuario ${newStatus === 'active' ? 'habilitado' : 'deshabilitado'} correctamente`, 'success');
    loadUsers();
}

// Residence management functions
async function saveResidence() {
    const address = document.getElementById('residenceAddress').value;
    const rooms = document.getElementById('residenceRooms').value;
    const bathrooms = document.getElementById('residenceBathrooms').value;
    const area = document.getElementById('residenceArea').value;
    const price = document.getElementById('residencePrice').value;
    
    if (address && rooms && bathrooms && area && price) {
        const saveResidenceBtn = document.getElementById('saveResidence');
        const editId = saveResidenceBtn.getAttribute('data-edit-id');
        
        try {
            if (editId) {
                // Update existing residence
                await apiRequest(`/residences/${editId}`, {
                    method: 'PUT',
                    body: JSON.stringify({ address, rooms, bathrooms, area, price, status: 'available' })
                });
                showAlert('Residencia actualizada exitosamente', 'success');
            } else {
                // Add new residence
                await apiRequest('/residences', {
                    method: 'POST',
                    body: JSON.stringify({ address, rooms, bathrooms, area, price, status: 'available' })
                });
                showAlert('Residencia agregada exitosamente', 'success');
            }
            
            loadResidences();
            
            // Close modal and reset form
            const residenceModal = bootstrap.Modal.getInstance(document.getElementById('residenceModal'));
            if (residenceModal) {
                residenceModal.hide();
            }
            
        } catch (error) {
            showAlert('Error al guardar la residencia', 'error');
        }
    } else {
        showAlert('Por favor complete todos los campos requeridos', 'error');
    }
}

async function editResidence(residenceId) {
    try {
        const residence = await apiRequest(`/residences/${residenceId}`);
        if (residence) {
            document.getElementById('residenceAddress').value = residence.address;
            document.getElementById('residenceRooms').value = residence.rooms;
            document.getElementById('residenceBathrooms').value = residence.bathrooms;
            document.getElementById('residenceArea').value = residence.area;
            document.getElementById('residencePrice').value = residence.price;
            
            document.getElementById('residenceModalLabel').textContent = 'Editar Residencia';
            const saveResidenceBtn = document.getElementById('saveResidence');
            saveResidenceBtn.textContent = 'Actualizar';
            
            // Store the residence ID for update
            saveResidenceBtn.setAttribute('data-edit-id', residenceId);
            
            const modal = new bootstrap.Modal(document.getElementById('residenceModal'));
            modal.show();
        }
    } catch (error) {
        showAlert('Error al cargar la residencia', 'error');
    }
}

async function deleteResidence(residenceId) {
    if (confirm('¿Está seguro de que desea eliminar esta residencia?')) {
        try {
            await apiRequest(`/residences/${residenceId}`, { method: 'DELETE' });
            showAlert('Residencia eliminada exitosamente', 'success');
            loadResidences();
        } catch (error) {
            showAlert('Error al eliminar la residencia', 'error');
        }
    }
}

// Search functions
async function searchUsers() {
    const searchTerm = document.getElementById('userSearch').value;
    if (searchTerm.length === 0) {
        loadUsers();
        return;
    }
    
    try {
        const filteredUsers = await apiRequest(`/users/search?q=${encodeURIComponent(searchTerm)}`);
        renderUsers(filteredUsers);
    } catch (error) {
        // Fallback to client-side search
        const filteredUsers = users.filter(user => 
            user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            user.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
            (user.phone && user.phone.includes(searchTerm)) ||
            getUserTypeLabel(user.type).toLowerCase().includes(searchTerm.toLowerCase())
        );
        renderUsers(filteredUsers);
    }
}

async function searchResidences() {
    const searchTerm = document.getElementById('residenceSearch').value;
    if (searchTerm.length === 0) {
        loadResidences();
        return;
    }
    
    try {
        const filteredResidences = await apiRequest(`/residences/search?q=${encodeURIComponent(searchTerm)}`);
        renderResidences(filteredResidences);
    } catch (error) {
        // Fallback to client-side search
        const filteredResidences = residences.filter(residence => 
            residence.address.toLowerCase().includes(searchTerm.toLowerCase()) ||
            residence.rooms.toString().includes(searchTerm) ||
            residence.price.toString().includes(searchTerm) ||
            getResidenceStatusLabel(residence.status).toLowerCase().includes(searchTerm.toLowerCase())
        );
        renderResidences(filteredResidences);
    }
}

// Helper functions
function getUserTypeLabel(type) {
    const types = {
        'admin': 'Administrador',
        'resident': 'Residente',
        'staff': 'Personal'
    };
    return types[type] || type;
}

function getResidenceStatusClass(status) {
    const classes = {
        'occupied': 'bg-success',
        'available': 'bg-primary',
        'maintenance': 'bg-warning'
    };
    return classes[status] || 'bg-secondary';
}

function getResidenceStatusLabel(status) {
    const labels = {
        'occupied': 'Ocupada',
        'available': 'Disponible',
        'maintenance': 'Mantenimiento'
    };
    return labels[status] || status;
}

// Modal reset functions
function resetUserModal() {
    document.getElementById('userForm').reset();
    document.getElementById('userModalLabel').textContent = 'Nuevo Usuario';
    const saveUserBtn = document.getElementById('saveUser');
    saveUserBtn.textContent = 'Guardar';
    saveUserBtn.removeAttribute('data-edit-id');
}

function resetResidenceModal() {
    document.getElementById('residenceForm').reset();
    document.getElementById('residenceModalLabel').textContent = 'Nueva Residencia';
    const saveResidenceBtn = document.getElementById('saveResidence');
    saveResidenceBtn.textContent = 'Guardar';
    saveResidenceBtn.removeAttribute('data-edit-id');
}

// Utility function to show alerts
function showAlert(message, type) {
    // Remove existing alerts
    document.querySelectorAll('.custom-alert').forEach(alert => alert.remove());
    
    // Create alert element
    const alertDiv = document.createElement('div');
    alertDiv.className = `custom-alert alert alert-${type === 'error' ? 'danger' : 'success'} alert-dismissible fade show`;
    alertDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 9999;
        min-width: 300px;
    `;
    alertDiv.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    // Add to page
    document.body.appendChild(alertDiv);
    
    // Auto remove after 3 seconds
    setTimeout(() => {
        if (alertDiv.parentNode) {
            alertDiv.parentNode.removeChild(alertDiv);
        }
    }, 3000);
}