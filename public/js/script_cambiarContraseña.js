document.addEventListener("DOMContentLoaded", async function () {
  // Elementos del DOM
  const verificarCodigoDiv = document.getElementById("verificarCodigo");
  const cambiarContraseñaDiv = document.getElementById("cambiarContraseña");
  const enviarCodigoBtn = document.getElementById("enviarCodigoBtn");
  const verificarBtn = document.getElementById("verificarBtn");
  const cambiarBtn = document.getElementById("cambiarBtn");
  const mensaje = document.getElementById("mensaje");
  const nuevaContraseñaInput = document.getElementById("nuevaContraseña");
  const confirmarContraseñaInput = document.getElementById(
    "confirmarContraseña"
  );
  const mensajeContraseña = document.getElementById("mensajeConfirmar");
  const contadorElement = document.getElementById("contador");
  const passwordRequirementsSidebar = document.getElementById(
    "passwordRequirementsSidebar"
  );
  const sidebarOverlay = document.getElementById("sidebarOverlay");

  let correoGuardado = "";
  let codigoIngresado = "";
  let tiempoRestante = 300; // 5 minutos en segundos
  let intervalo;
  let timeout;

  // Event listeners para mostrar/ocultar contraseñas
  document.querySelectorAll(".toggle-password").forEach((button) => {
    button.addEventListener("click", function () {
      const targetId = this.getAttribute("data-target");
      togglePasswordVisibility(targetId);
    });
  });

  //Validar seguridad de la contraseña en tiempo real
  nuevaContraseñaInput.addEventListener("input", function (e) {
    clearTimeout(timeout); // Limpiar el timeout anterior
    timeout = setTimeout(() => {
      const contraseña = e.target.value;
      evaluarContraseña(); // Evalúa fortaleza y requisitos
    }, 300); // Esperar 300 ms después de que el usuario deje de escribir
  });

  // Mostrar sidebar al enfocar el campo de contraseña
  nuevaContraseñaInput.addEventListener("focus", function () {
    passwordRequirementsSidebar.classList.add("visible");
    sidebarOverlay.classList.add("visible");
  });

  // Ocultar sidebar al hacer clic en el overlay
  sidebarOverlay.addEventListener("click", function () {
    passwordRequirementsSidebar.classList.remove("visible");
    sidebarOverlay.classList.remove("visible");
  });

  //Validar si las contraseñas coinciden
  if (nuevaContraseñaInput && confirmarContraseñaInput) {
    confirmarContraseñaInput.addEventListener("input", () => {
      if (nuevaContraseñaInput.value === confirmarContraseñaInput.value) {
        mensajeContraseña.textContent = "Las contraseñas coinciden";
        mensajeContraseña.className = "message success";
        mensajeContraseña.style.display = "block";
      } else {
        mensajeContraseña.textContent = "Las contraseñas no coinciden";
        mensajeContraseña.className = "message error";
        mensajeContraseña.style.display = "block";
      }
    });
  }

  //Enviar código de recuperación
  enviarCodigoBtn.addEventListener("click", async function () {
    const correo = document.getElementById("correo").value.trim();

    if (!correo) {
      mostrarMensaje("Ingresa un correo válido.", "error");
      return;
    }

    try {
      mostrarMensaje("Enviando código de verificación...", "info");

      const response = await fetch("/api/solicitar-recuperacion", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ correo }),
      });

      const resultado = await response.json();

      if (response.ok) {
        mostrarMensaje(resultado.mensaje, "success");
        correoGuardado = correo; // Guardamos el correo para los siguientes pasos
        verificarCodigoDiv.style.display = "block";
        iniciarTemporizador();
      } else {
        mostrarMensaje(
          (resultado.mensaje || "Error al enviar el código"),
          "error"
        );
      }
    } catch (error) {
      console.error("Error al solicitar recuperación:", error);
      mostrarMensaje(
        "Error de conexión. Por favor intente nuevamente.",
        "error"
      );
    }
  });

  //Verificar código ingresado
  verificarBtn.addEventListener("click", async function () {
    const codigoInputs = document.querySelectorAll(".pin-input");
    let codigo = "";
    codigoInputs.forEach((input) => (codigo += input.value));

    if (codigo.length !== 6) {
      mostrarMensaje("Ingresa el código completo de 6 dígitos.", "error");
      return;
    }

    codigoIngresado = codigo;

    try {
      mostrarMensaje("Verificando código...", "info");

      const response = await fetch("/api/verificar-codigo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ correo: correoGuardado, codigo }),
      });

      const resultado = await response.json();

      if (response.ok) {
        mostrarMensaje(resultado.mensaje, "success");
        cambiarContraseñaDiv.style.display = "block";
        clearInterval(intervalo); // Detener el temporizador si el código es correcto
      } else {
        mostrarMensaje(
          (resultado.mensaje || "Código inválido"),
          "error"
        );
      }
    } catch (error) {
      console.error("Error al verificar código:", error);
      mostrarMensaje(
        "Error de conexión. Por favor intente nuevamente.",
        "error"
      );
    }
  });

  //Cambiar la contraseña
  cambiarBtn.addEventListener("click", async function () {
    const nuevaContraseña = nuevaContraseñaInput.value.trim();
    const confirmarContraseña = confirmarContraseñaInput.value.trim();

    if (!nuevaContraseña || !confirmarContraseña) {
      mostrarMensaje(
        "Ingresa la nueva contraseña en ambos campos.",
        "error"
      );
      return;
    }

    if (nuevaContraseña !== confirmarContraseña) {
      mostrarMensaje("Las contraseñas no coinciden.", "error");
      return;
    }

    // Validar fortaleza de la contraseña
    if (!validarSeguridadContraseña(nuevaContraseña)) {
      mostrarMensaje(
        "La contraseña no cumple con los requisitos mínimos.",
        "error"
      );
      return;
    }

    try {
      mostrarMensaje("Cambiando contraseña...", "info");

      const response = await fetch("/api/cambiar-contrasenia", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          correo: correoGuardado,
          codigo: codigoIngresado,
          nuevaContraseña
        }),
      });


      const resultado = await response.json();

      if (response.ok) {
        mostrarMensaje(resultado.mensaje, "success");
        // Ocultar el sidebar de requisitos
        passwordRequirementsSidebar.classList.remove("visible");
        sidebarOverlay.classList.remove("visible");
        setTimeout(() => {
          window.location.href = "index.html"; // Redirigir al login
        }, 2000);
      } else {
        mostrarMensaje(
          (resultado.mensaje || "Error al cambiar la contraseña"),
          "error"
        );
      }
    } catch (error) {
      console.error("Error al cambiar contraseña:", error);
      mostrarMensaje(
        "Error de conexión. Por favor intente nuevamente.",
        "error"
      );
    }
  });

  // Función para iniciar el temporizador de expiración del código
  function iniciarTemporizador() {
    tiempoRestante = 300; // Reiniciar tiempo (5 minutos)
    clearInterval(intervalo); // Evitar múltiples temporizadores

    intervalo = setInterval(() => {
      tiempoRestante--;
      const minutos = Math.floor(tiempoRestante / 60);
      const segundos = tiempoRestante % 60;
      contadorElement.textContent = `Tiempo restante: ${minutos}:${
        segundos < 10 ? "0" : ""
      }${segundos}`;

      if (tiempoRestante <= 0) {
        clearInterval(intervalo);
        mostrarMensaje(
          "El código ha expirado. Solicita uno nuevo.",
          "error"
        );
        verificarCodigoDiv.style.display = "none";
        cambiarContraseñaDiv.style.display = "none";
      }
    }, 1000);
  }

  //Función para validar seguridad de la contraseña
  function validarSeguridadContraseña(contraseña) {
    // Expresiones regulares para validar los requisitos
    const tieneLongitudMinima = contraseña.length >= 8;
    const tieneNumero = /\d/.test(contraseña); // Al menos un número
    const tieneMayuscula = /[A-Z]/.test(contraseña); // Al menos una mayúscula
    const tieneMinuscula = /[a-z]/.test(contraseña); // Al menos una minúscula
    const tieneCaracterEspecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(
      contraseña
    ); // Al menos un carácter especial

    // Verifica si se cumplen todos los requisitos
    return (
      tieneLongitudMinima &&
      tieneNumero &&
      tieneMayuscula &&
      tieneMinuscula &&
      tieneCaracterEspecial
    );
  }

  // Función para evaluar y mostrar los requisitos de la contraseña
  function evaluarRequisitosContraseña() {
    const contraseña = document.getElementById("nuevaContraseña").value;
    const requisitos = [
      { id: "req-length", test: contraseña.length >= 8 },
      { id: "req-number", test: /[0-9]/.test(contraseña) },
      { id: "req-lower", test: /[a-z]/.test(contraseña) },
      { id: "req-upper", test: /[A-Z]/.test(contraseña) },
      { id: "req-special", test: /[^A-Za-z0-9]/.test(contraseña) },
    ];

    let todosCumplidos = true;

    // Actualizar cada requisito visualmente
    requisitos.forEach((req) => {
      const elemento = document.getElementById(req.id);
      if (req.test) {
        elemento.classList.add("met");
      } else {
        elemento.classList.remove("met");
        todosCumplidos = false;
      }
    });

    // Ocultar el sidebar si se cumplen todos los requisitos
    if (todosCumplidos && contraseña.length > 0) {
      setTimeout(() => {
        passwordRequirementsSidebar.classList.remove("visible");
        sidebarOverlay.classList.remove("visible");
      }, 1000);
    }
    return todosCumplidos;
  }

  // Agregar esta función para evaluar la fortaleza de la contraseña
  function evaluarFortalezaContraseña() {
    const contraseña = document.getElementById("nuevaContraseña").value;
    const barra = document.querySelector(".strength-bar");
    const texto = document.querySelector(".strength-text");

    // Remover todas las clases de fortaleza
    barra.classList.remove("weak", "medium", "strong");

    if (contraseña.length === 0) {
      texto.textContent = "Fortaleza de la contraseña";
      return;
    }

    // Criterios de fortaleza
    const criterios = [
      contraseña.length >= 8, // Longitud mínima
      /[0-9]/.test(contraseña), // Al menos un número
      /[a-z]/.test(contraseña), // Al menos una minúscula
      /[A-Z]/.test(contraseña), // Al menos una mayúscula
      /[^A-Za-z0-9]/.test(contraseña), // Al menos un carácter especial
    ];

    // Contar cuántos criterios se cumplen
    const cumplidos = criterios.filter(Boolean).length;

    // Actualizar la barra y el texto según los criterios cumplidos
    if (cumplidos <= 2) {
      barra.classList.add("weak");
      texto.textContent = "Contraseña muy débil";
    } else if (cumplidos <= 4) {
      barra.classList.add("medium");
      texto.textContent = "Contraseña débil";
    } else if (cumplidos >= 5) {
      barra.classList.add("strong");
      texto.textContent = "Contraseña fuerte";
    }
  }

  // Función combinada para evaluar fortaleza y requisitos
  function evaluarContraseña() {
    evaluarFortalezaContraseña();
    evaluarRequisitosContraseña();
  }

  // Mostrar/ocultar contraseña
  function togglePasswordVisibility(targetId) {
    const input = document.getElementById(targetId);
    const icon = input.nextElementSibling.querySelector("i");

    if (input.type === "password") {
      input.type = "text";
      icon.classList.remove("fa-eye");
      icon.classList.add("fa-eye-slash");
    } else {
      input.type = "password";
      icon.classList.remove("fa-eye-slash");
      icon.classList.add("fa-eye");
    }
  }

  //Función para mostrar mensajes en pantalla
  function mostrarMensaje(texto, tipo = "info") {
    mensaje.textContent = texto;
    mensaje.className = "message";

    switch (tipo) {
      case "success":
        mensaje.classList.add("success");
        break;
      case "error":
        mensaje.classList.add("error");
        break;
      default:
        mensaje.style.color = "#27f4ff";
    }

    mensaje.style.display = "block";
  }

  // Manejar navegación con teclado en PIN
  document.querySelectorAll(".pin-input").forEach((input, index) => {
    input.addEventListener("input", function () {
      if (this.value.length === 1 && index < 5) {
        document.querySelector(`.pin-input[data-index="${index + 1}"]`).focus();
      }
    });

    input.addEventListener("keydown", function (e) {
      if (e.key === "Backspace" && this.value === "" && index > 0) {
        document.querySelector(`.pin-input[data-index="${index - 1}"]`).focus();
      }
    });
  });
});
