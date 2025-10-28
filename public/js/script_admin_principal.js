// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeNavigation();
    initializeSidebarToggle();
    loadDashboardData();
    resizeCIFrame(); //COMUNICACION INTERNA
    resizeRAFrame(); //RESERVA de AREAS
    resizeTKFrame(); //TICKETS y MANTENIMIENTO
    resizeRCFrame(); //RECURSOS y CONSUMO
    
});

document.addEventListener('DOMContentLoaded', async() => {
    try {
        const res = await fetch("/api/perfil", {
        credentials: "include",
        });
        if (!res.ok) throw new Error("No autenticado");
        const data = await res.json();

        const nameDiv = document.querySelector(".name");
        const mailDiv = document.querySelector(".mail");
        if (nameDiv && mailDiv) {
            nameDiv.textContent = `Hola Administrador, ${data.nombre} ${data.apellido}`;
            mailDiv.textContent = `${data.correo}`;
        }

        const avatarDiv = document.querySelector(".user-profile");
        if (avatarDiv && data.nombre && data.apellido) {
        avatarDiv.textContent = data.nombre.charAt(0).toUpperCase() + data.apellido.charAt(0).toUpperCase();
        }
    } catch (err) {
        console.error("Error cargando perfil:", err);
        window.location.href = "/"; // -> "/" para redirigir al inicio de sesion
    }
} )

// Navigation between modules
function initializeNavigation() {
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            this.classList.add('active');

            document.querySelectorAll('.module-section').forEach(section => {
                section.classList.remove('active');
            });
            
            const target = this.getAttribute('data-target');
            document.getElementById(target).classList.add('active');
            
            //PARA LLAMAR LAS PANTALLAS
            if (target === 'dashboard') {
                loadDashboardData();
            } else if (target === 'usuarios') {
                loadUsers();
            } else if (target === 'residencias') {
                loadResidences();
            } else if (target === 'comunicacion'){
                resizeCIFrame();
            } else if (target === 'reservas'){
                resizeRAFrame();
            } else if (target === 'tickets_mantenimiento'){
                resizeTKFrame();
            } else if (target === 'consumo'){
                resizeRCFrame();
            }
        });
    });
}

// Sidebar para moviles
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
function resizeCIFrame() {
  const iframe = document.getElementById('ciFrame');
  if (!iframe) return;

  const nav = document.querySelector('.navbar');
  const navH = nav ? nav.offsetHeight : 0;

  // margen superior+inferior aproximado dentro de la card
  const padding = 60;
  iframe.style.height = `${window.innerHeight - navH - padding}px`;
}
window.addEventListener('resize', resizeCIFrame);

//RESERVA de AREAS
function resizeRAFrame() {
  const iframe = document.getElementById('raFrame');
  if (!iframe) return;

  const nav = document.querySelector('.navbar');
  const navH = nav ? nav.offsetHeight : 0;

  // margen superior+inferior aproximado dentro de la card
  const padding = 60;
  iframe.style.height = `${window.innerHeight - navH - padding}px`;
}
window.addEventListener('resize', resizeRAFrame);

//TICKETS y MANTENIMIENTOS
function resizeTKFrame() {
  const iframe = document.getElementById('tkFrame');
  if (!iframe) return;

  const nav = document.querySelector('.navbar');
  const navH = nav ? nav.offsetHeight : 0;

  const padding = 60;
  iframe.style.height = `${window.innerHeight - navH - padding}px`;
}
window.addEventListener('resize', resizeTKFrame);

//RECURSOS y CONSUMO
function resizeRCFrame() {
  const iframe = document.getElementById('rcFrame');
  if (!iframe) return;

  const nav = document.querySelector('.navbar');
  const navH = nav ? nav.offsetHeight : 0;

  // margen superior+inferior aproximado dentro de la card
  const padding = 60;
  iframe.style.height = `${window.innerHeight - navH - padding}px`;
}
window.addEventListener('resize', resizeRCFrame);


function initializeCharts() {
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


function showAlert(message, type) {
    document.querySelectorAll('.custom-alert').forEach(alert => alert.remove());
    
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
    
    document.body.appendChild(alertDiv);
    setTimeout(() => {
        if (alertDiv.parentNode) {
            alertDiv.parentNode.removeChild(alertDiv);
        }
    }, 3000);
}


// ====================== Gestion de Usuarios ======================
const API_BASE = "/api";

let userModal, userModalEl;

document.addEventListener('DOMContentLoaded', () => {
  userModalEl = document.getElementById('userModal');
  if (userModalEl) userModal = new bootstrap.Modal(userModalEl);

  // Botón "Nuevo Usuario"
  const newUserBtn = document.querySelector('#usuarios .btn.btn-primary[data-bs-target="#userModal"]');
  if (newUserBtn) {
    newUserBtn.addEventListener('click', () => {
      resetUserForm();
      const titleEl = document.getElementById('userModalLabel');
      if (titleEl) titleEl.textContent = 'Nuevo Usuario';
    });
  }

  // Crear/Actualizar
  const saveBtn = document.getElementById('saveUser');
  if (saveBtn) saveBtn.addEventListener('click', onSaveUser);

  // Búsqueda
  const searchInput = document.getElementById('userSearch');
  if (searchInput) {
    searchInput.addEventListener('input', debounce(async (e) => {
      const q = e.target.value.trim();
      if (!q) { loadUsers(); return; }
      try {
        const res = await fetch(`${API_BASE}/users/search?q=${encodeURIComponent(q)}`, { credentials: 'include' });
        const data = await res.json();
        renderUsersTable(data);
      } catch (err) {
        console.error(err);
        showAlert && showAlert("No se pudo buscar usuarios", "error");
      }
    }, 300));
  }
});

function resetUserForm(){
  document.getElementById('editingUserId').value = "";
  document.getElementById('userNombre').value = "";
  document.getElementById('userApellido').value = "";
  document.getElementById('userEmail').value = "";
  document.getElementById('userPassword').value = "";
  document.getElementById('userPhone').value = "";
  document.getElementById('userGenero').value = "";
  document.getElementById('userPais').value = "";
  document.getElementById('userCiudad').value = "";
  document.getElementById('userDepto').value = "";
  document.getElementById('userType').value = "";
  document.getElementById('userStatusSwitch').checked = true;
}

async function loadUsers(){
  try {
    const res = await fetch(`${API_BASE}/users`, { credentials: 'include' });
    if (!res.ok) throw new Error("Error cargando usuarios");
    const data = await res.json();
    renderUsersTable(data);
  } catch (err) {
    console.error(err);
    showAlert && showAlert("No se pudo cargar usuarios", "error");
  }
}

function renderUsersTable(users){
  const tbody = document.getElementById('userTableBody');
  if (!tbody) return;
  tbody.innerHTML = "";

  users.forEach(u => {
    const rol = u.type || u.role || "";
    const depto = u.departamento_numero || "";
    const genero = u.genero || "";
    const pais = u.pais || "";
    const ciudad = u.ciudad || "";

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td>${u.id}</td>
      <td>${escapeHtml(u.name || "")}</td>
      <td>${escapeHtml(u.email || "")}</td>
      <td>${escapeHtml(u.phone || "")}</td>
      <td>${escapeHtml(genero)}</td>
      <td>${escapeHtml(pais)}</td>
      <td>${escapeHtml(ciudad)}</td>
      <td>${escapeHtml(rol)}</td>
      <td>${escapeHtml(depto)}</td>
      <td>
        <span class="badge badge-status ${u.status === 'active' ? 'bg-success' : 'bg-secondary'}">
          ${u.status === 'active' ? 'Activo' : 'Inactivo'}
        </span>
      </td>
      <td>
        <button class="btn btn-sm btn-outline-primary action-btn btn-icon" title="Ver/Editar" data-action="edit" data-id="${u.id}">
          <i class="fas fa-pen"></i>
        </button>
        <button class="btn btn-sm btn-outline-warning action-btn btn-icon" title="${u.status==='active'?'Deshabilitar':'Habilitar'}" data-action="toggle" data-id="${u.id}" data-status="${u.status}">
          <i class="fas ${u.status==='active'?'fa-user-slash':'fa-user-check'}"></i>
        </button>
        <button class="btn btn-sm btn-outline-danger action-btn btn-icon" title="Eliminar" data-action="delete" data-id="${u.id}">
          <i class="fas fa-trash"></i>
        </button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll('button.action-btn').forEach(btn => {
    btn.addEventListener('click', onUserRowAction);
  });
}

async function onUserRowAction(e){
  const btn = e.currentTarget;
  const id = btn.getAttribute('data-id');
  const action = btn.getAttribute('data-action');

  if (action === 'edit'){
    try {
      const res = await fetch(`${API_BASE}/users/${id}`, { credentials:'include' });
      if (!res.ok) throw new Error();
      const u = await res.json();

      const full = (u.name || "").trim();
      const parts = full.split(" ");
      const nombre = parts.shift() || "";
      const apellido = parts.join(" ");

      document.getElementById('editingUserId').value = u.id;
      document.getElementById('userNombre').value = nombre;
      document.getElementById('userApellido').value = apellido;
      document.getElementById('userEmail').value = u.email || "";
      document.getElementById('userPassword').value = "";
      document.getElementById('userPhone').value = u.phone || "";
      document.getElementById('userGenero').value = u.genero || "";
      document.getElementById('userPais').value = u.pais || "";
      document.getElementById('userCiudad').value = u.ciudad || "";
      document.getElementById('userDepto').value = u.departamento_numero || "";
      document.getElementById('userType').value = (u.type === 'resident' ? 'residente' : u.type) || "";
      document.getElementById('userStatusSwitch').checked = (u.status === 'active');

      const titleEl = document.getElementById('userModalLabel');
      if (titleEl) titleEl.textContent = 'Editar Usuario';
      userModal.show();
    } catch(err){
      console.error(err);
      showAlert && showAlert("No se pudo cargar el usuario", "error");
    }
  } else if (action === 'toggle'){
    const current = btn.getAttribute('data-status');
    const next = current === 'active' ? 'inactive' : 'active';
    if (!confirm(`¿Seguro que deseas ${next==='inactive'?'deshabilitar':'habilitar'} este usuario?`)) return;
    try {
      const res = await fetch(`${API_BASE}/users/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type':'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status: next })
      });
      if (!res.ok) throw new Error();
      showAlert && showAlert("Estado actualizado", "success");
      loadUsers();
    } catch(err){
      console.error(err);
      showAlert && showAlert("No se pudo actualizar el estado", "error");
    }
  } else if (action === 'delete'){
    if (!confirm("Esta acción es permanente. ¿Eliminar usuario?")) return;
    try {
      const res = await fetch(`${API_BASE}/users/${id}`, { method:'DELETE', credentials:'include' });
      if (!res.ok) throw new Error();
      showAlert && showAlert("Usuario eliminado", "success");
      loadUsers();
    } catch(err){
      console.error(err);
      showAlert && showAlert("No se pudo eliminar", "error");
    }
  }
}

async function onSaveUser(){
  const id = document.getElementById('editingUserId').value;

  const nombre   = document.getElementById('userNombre').value.trim();
  const apellido = document.getElementById('userApellido').value.trim();
  const email    = document.getElementById('userEmail').value.trim();
  const password = document.getElementById('userPassword').value;
  const phone    = document.getElementById('userPhone').value.trim();
  const genero   = document.getElementById('userGenero').value.trim();
  const pais     = document.getElementById('userPais').value.trim();
  const ciudad   = document.getElementById('userCiudad').value.trim();
  const departamento_numero = document.getElementById('userDepto').value.trim();
  let   type     = document.getElementById('userType').value;
  type = (type === 'resident') ? 'residente' : type;
  const status   = document.getElementById('userStatusSwitch').checked ? 'active' : 'inactive';

  if (!nombre || !apellido || !email || !type){
    showAlert && showAlert("Completa nombre, apellido, correo y rol", "error");
    return;
  }

  const payload = {
    name: `${nombre} ${apellido}`.trim(),
    nombre, apellido, email,
    phone, type, genero, pais, ciudad,
    departamento_numero, status
  };

  if (!id && !password) {
    showAlert && showAlert("Para crear un usuario debes establecer una contraseña.", "error");
    return;
  }
  if (password) payload.password = password;

  try {
    const url = id ? `${API_BASE}/users/${id}` : `${API_BASE}/users`;
    const method = id ? 'PUT' : 'POST';
    const res = await fetch(url, {
      method,
      headers: { 'Content-Type':'application/json' },
      credentials: 'include',
      body: JSON.stringify(payload)
    });
    if (!res.ok) throw new Error();
    showAlert && showAlert(id ? "Usuario actualizado" : "Usuario creado", "success");
    userModal.hide();
    loadUsers();
  } catch(err){
    console.error(err);
    showAlert && showAlert("No se pudo guardar", "error");
  }
}

function debounce(fn, delay){ let t; return (...args)=>{ clearTimeout(t); t=setTimeout(()=>fn(...args), delay); }; }
function escapeHtml(str){
  if (str===null || str===undefined) return "";
  return String(str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
    .replace(/"/g,"&quot;").replace(/'/g,"&#039;");
}
