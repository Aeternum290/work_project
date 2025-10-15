document.addEventListener("DOMContentLoaded", async function () {
  const loginForm = document.getElementById("loginForm");

  let intentosFallidos = 0;
  let bloqueado = false;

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
        const sidebar = document.getElementById("twofaSidebar");
        const setupSec = document.getElementById("twofaSetup");
        const verifySec = document.getElementById("twofaVerify");
        const twofaQr = document.getElementById("twofaQr");
        const twofaConfirmBtn = document.getElementById("twofaConfirmBtn");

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
