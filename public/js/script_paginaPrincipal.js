document.addEventListener("DOMContentLoaded", async () => {
    function openModal() {
        document.getElementById("modal").classList.add("show");
    }
    function closeModal() {
        document.getElementById("modal").classList.remove("show");
    }
    const btnLogout = document.getElementById("btnLogout");
    if (btnLogout) {
        btnLogout.addEventListener("click", async (e) => {
        e.preventDefault();
        try {
            const res = await fetch("/api/logout", {
            method: "POST",
            credentials: "include",
            });
            if(confirm('¿Seguro que quiere cerrar sesion?', res.ok));
                if (res.ok) {
                    // Redirigir al login
                    window.location.href = "/";
                } else {
                    console.error("Error al cerrar sesión");
                    alert("No se pudo cerrar la sesión.");
                }
        } catch (err) {
            console.error("Error en logout:", err);
            alert("Error al cerrar sesión.");
        }
        });
    }
    try {
        const res = await fetch("/api/perfil", {
        credentials: "include",
        });
        if (!res.ok) throw new Error("No autenticado");
        const data = await res.json();

        // Actualiza el nombre en el header
        const nameDiv = document.querySelector(".user-info .name");
        const correoDiv = document.querySelector(".user-info .userCorreo");
        if (nameDiv && correoDiv) {
            nameDiv.textContent = `Bienvenido, ${data.nombre} ${data.apellido}`;
            correoDiv.textContent = `${data.correo}`;
        }

        // (Opcional) cambia el avatar inicial
        const avatarDiv = document.querySelector(".user .avatar");
        if (avatarDiv && data.nombre) {
        avatarDiv.textContent = data.nombre.charAt(0).toUpperCase();
        }
    } catch (err) {
        console.error("Error cargando perfil:", err);
        // si no está autenticado, redirige al login
        window.location.href = "/";
    }
});