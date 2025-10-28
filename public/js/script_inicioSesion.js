document.addEventListener("DOMContentLoaded", async function () {
  const loginForm = document.getElementById("loginForm");

  let intentosFallidos = 0;
  let bloqueado = false;
  let twofaTempToken = null;
  let twofaQrCache   = null;

  async function postJSON(url, body) {
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include", // importante para la cookie 'sid'
      body: JSON.stringify(body),
    });
    let data = null;
    try { data = await resp.json(); } catch {}
    return { ok: resp.ok, status: resp.status, data };
  }

  async function handleRedirectByRole(rol) {
    // Usa rutas seguras en el backend en lugar de .html directo
    if (rol === "admin") {
      window.location.href = "/admin";
    } else {
      window.location.href = "/dashboard";
    }
  }

  if (loginForm) {
    loginForm.addEventListener("submit", async function (event) {
      event.preventDefault();

      if (bloqueado) return; // Si está bloqueado, no permitir login
      const correo = document.getElementById("correo")?.value || "";
      const contraseña = document.getElementById("contraseña")?.value || "";
      const recaptchaToken = window.grecaptcha?.getResponse() || "";

      if (!recaptchaToken) {
        mostrarMensajeLogin("Por favor marque la casilla del reCAPTCHA");
        return;
      }

      const { ok, data } = await postJSON("/api/login", {
        correo,
        contraseña,
        recaptchaToken,
      });

      if(!ok){
        intentosFallidos++;
        mostrarMensajeLogin(`Intento fallido ${intentosFallidos}/5`);
        if(intentosFallidos >= 5){
          bloquearLogin();
          intentosFallidos = 0;
          if(window.grecaptcha) grecaptcha.reset();
        }
        return;
      }
      mostrarMensajeLogin("");

      //Sin 2FA -> backend ya creo cookie sid
      if (data && data.requires2FA === false){
        if(window.grecaptcha) grecaptcha.reset();
        await handleRedirectByRole(data.rol || "");
        return;
      }

      // Camino CON 2FA → abrir sidebar y verificar código
      if (data && data.requires2FA === true) {
        twofaTempToken = data.tempToken || null;
        twofaQrCache   = data.qr || null;
        const sidebar = document.getElementById("twofaSidebar");
        const setupSec = document.getElementById("twofaSetup");
        const verifySec = document.getElementById("twofaVerify");
        const twofaQr = document.getElementById("twofaQr");
        const twofaConfirmBtn = document.getElementById("twofaConfirmBtn");
        const btnShowQr = document.getElementById("twofaShowQrBtn");

        // si NO hay setup (usuario ya tenía 2FA), ocultar el botón
        if (!data.needSetup) {
          if (btnShowQr) btnShowQr.style.display = "none";
        } else {
          if (btnShowQr) btnShowQr.style.display = ""; // visible
        }

        // En este login solo verificamos (no hacemos setup aquí)
        if (setupSec) setupSec.style.display = "none";
        if (verifySec) verifySec.style.display = "";
        if (twofaQr) twofaQr.src = "";

        if (sidebar) sidebar.classList.add("open");

        if (twofaConfirmBtn) {
          twofaConfirmBtn.onclick = async () => {
            const totp = document.getElementById("totpCode")?.value?.trim();
            if (!totp || totp.length !== 6) {
              mostrarMensajeLogin("Ingresa el código de 6 dígitos.");
              return;
            }
            const { ok: ok2, data: data2 } = await postJSON("/api/login-2fa", {
              tempToken: data.tempToken,
              totp,
            });
            if (!ok2) {
              mostrarMensajeLogin(data2?.mensaje || "Código inválido");
              return;
            }
            mostrarMensajeLogin(data2?.mensaje || "Inicio de sesión exitoso");
            if (sidebar) sidebar.classList.remove("open");
            if (window.grecaptcha) grecaptcha.reset();
            await handleRedirectByRole(data2?.rol || "");
          };
        }
        return;
      }

      // Cualquier otra respuesta inesperada
      mostrarMensajeLogin("No se pudo iniciar sesión. Inténtalo de nuevo");
    });
  }


  // Referencias a elementos de la modal
  const qrModal       = document.getElementById("qrModal");
  const qrModalImg    = document.getElementById("qrModalImg");
  const qrModalMsg    = document.getElementById("qrModalMsg");
  const qrModalClose  = document.getElementById("qrModalClose");
  const qrModalBackdrop = document.getElementById("qrModalBackdrop");

  // Helper abrir/cerrar modal
  function openQrModal()  { qrModal?.classList.add("open"); }
  function closeQrModal() { qrModal?.classList.remove("open"); if (qrModalMsg) qrModalMsg.textContent = ""; }

  // Cierres
  qrModalClose?.addEventListener("click", closeQrModal);
  qrModalBackdrop?.addEventListener("click", closeQrModal);

  // Botón "Ver código QR"
  document.getElementById("twofaShowQrBtn")?.addEventListener("click", async () => {
    // 1) Si tenemos QR en caché (o backend lo trajo en /api/login), úsalo
    if (twofaQrCache) {
      if (qrModalImg) qrModalImg.src = twofaQrCache;
      openQrModal();
      return;
    }

    // 2) Si no hay cache, consultamos al backend (requiere tempToken válido)
    if (!twofaTempToken) {
      if (qrModalMsg) qrModalMsg.textContent = "No hay sesión temporal de 2FA. Intenta ingresar de nuevo.";
      openQrModal();
      return;
    }

    try {
      const resp = await fetch("/api/2fa/qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ tempToken: twofaTempToken })
      });
      const data = await resp.json();

      if (!resp.ok) {
        if (qrModalMsg) qrModalMsg.textContent = data?.mensaje || "No se pudo obtener el QR.";
        openQrModal();
        return;
      }

      // Esperamos { qr: "data:image/png;base64,..." }
      if (!data?.qr) {
        if (qrModalMsg) qrModalMsg.textContent = "Este usuario ya tiene 2FA configurado o el QR no está disponible.";
        openQrModal();
        return;
      }

      twofaQrCache = data.qr;
      if (qrModalImg) qrModalImg.src = twofaQrCache;
      openQrModal();

    } catch (e) {
      if (qrModalMsg) qrModalMsg.textContent = "Error al solicitar el QR.";
      openQrModal();
    }
  });

});

function bloquearLogin() {
  const loginBtn = document.getElementById("loginBtn");
  bloqueado = true;
  loginBtn.disabled = true;
  let tiempoRestante = 20;
  mostrarMensajeLogin("");
  contadorIntentos.style.display = "block";
  contadorIntentos.textContent = `Intentos fallidos! Espere: ${tiempoRestante} segundos`;

  const intervalo = setInterval(() => {
    tiempoRestante--;
    contadorIntentos.textContent = `Intentos fallidos! Espere: ${tiempoRestante} segundos`;

    if (tiempoRestante <= 0) {
      clearInterval(intervalo);
      intentosFallidos = 0;
      bloqueado = false;
      loginBtn.disabled = false;
      contadorIntentos.style.display = "none";
      mostrarMensajeLogin("");
    }
  }, 1000);
}

// Muestra un mensaje en pantalla
function mostrarMensajeLogin(mensaje) {
  document.getElementById("mensajeLogin").textContent = mensaje;
}
