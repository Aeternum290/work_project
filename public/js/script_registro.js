//Seccion que pertenece a las animaciones del login
// Código original de animación (sin cambios)
const container = document.querySelector(".container");
const loginlink = document.querySelector(".signinlink");
const signuplink = document.querySelector(".signuplink");
signuplink.addEventListener("click", () => {
  container.classList.add("active");
});
loginlink.addEventListener("click", () => {
  container.classList.remove("active");
});

document.addEventListener("DOMContentLoaded", async function () {

  // Agregar listener para la contraseña de registro
  document
    .getElementById("contraseniaRegistro")
    .addEventListener("input", evaluarContraseña);

  // Validar contraseñas en tiempo real
  document
    .getElementById("confirmarContrasenia")
    .addEventListener("input", validarContraseñas);

  // Event listeners para mostrar/ocultar contraseñas
  document.querySelectorAll(".toggle-password").forEach((button) => {
    button.addEventListener("click", function () {
      const targetId = this.getAttribute("data-target");
      togglePasswordVisibility(targetId);
    });
  });

  document.querySelectorAll(".pin-input").forEach((input, index, inputs) => {
    input.addEventListener("input", (e) => {
      if (e.target.value.length === 1 && index < inputs.length - 1) {
        inputs[index + 1].focus();
      }
    });

    // Opcional: Permitir borrar con Backspace y retroceder
    input.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !e.target.value && index > 0) {
        inputs[index - 1].focus();
      }
    });
  });

  // Elementos del DOM
  const contrasenia = document.getElementById("contraseniaRegistro");
  const registroForm = document.getElementById("registroForm");
  const verificarBtnCorreo = document.getElementById("verificarBtnCorreo");
  const confirmarBtnPin = document.getElementById("confirmarBtnPin");
  const registroBtn = document.getElementById("registroBtn");
  const contadorElement = document.getElementById("contador");
  const contraseniaInput = document.getElementById("contraseniaRegistro");
  const confirmarContraseniaInput = document.getElementById(
    "confirmarContrasenia"
  );
  const paisSelect = document.getElementById("pais");
  const ciudadSelect = document.getElementById("ciudad");
  const telefonoInput = document.getElementById("telefono");
  const passwordRequirementsSidebar = document.getElementById("passwordRequirementsSidebar");
  const sidebarOverlay = document.getElementById("sidebarOverlay");

  // Datos de ciudades y códigos por país
  const ciudadesPorPais = {
    Argentina: ["Buenos Aires", "Cordoba", "Rosario", "Mar de Plata", "San Miguel de Tucuman", "Salta", "Santa Fe", "Corrientes", "Bahia Blanca", "Resistencia"],
    Bolivia: ["La Paz", "Cochabamba", "Santa Cruz", "Tarija", "Oruro", "Potosi", "Sucre", "Beni", "Pando"],
    Brasil: ["Sao Paulo", "Rio de Janeiro", "Brasilia", "Fortaleza", "Salvador", "Belo Horizonte", "Manaus", "Curitiba", "Recife", "Goiania", "Porto Alegre", "Belem", "Campinas", "Aguas de Lindoia"],
    Chile: ["Santiago", "Valparaíso", "Concepción", "Viña del Mar", "Antofagasta", "Temuco", "Rancagua", "Talca", "Arica", "Puerto Montt"],
    Colombia: ["Bogotá", "Medellín", "Cali", "Barranquilla", "Cartagena", "Cúcuta", "Bucaramanga", "Pereira", "Santa Marta", "Ibagué"],
    Ecuador: ["Quito", "Guayaquil", "Cuenca", "Santo Domingo", "Machala", "Manta", "Portoviejo", "Ambato", "Riobamba", "Esmeraldas"],
    Paraguay: ["Asunción", "Ciudad del Este", "San Lorenzo", "Luque", "Capiatá", "Lambaré", "Fernando de la Mora", "Encarnación", "Pedro Juan Caballero", "Itauguá"],
    Peru: ["Lima", "Arequipa", "Trujillo", "Chiclayo", "Piura", "Iquitos", "Cusco", "Huancayo", "Chimbote", "Tacna"],
    Uruguay: ["Montevideo", "Salto", "Paysandú", "Maldonado", "Rivera", "Las Piedras", "Tacuarembó", "Melo", "Mercedes", "Artigas"],
    Venezuela: ["Caracas", "Maracaibo", "Valencia", "Barquisimeto", "Maracay", "Ciudad Guayana", "Maturín", "Barcelona", "Turmero", "San Cristóbal"]
  };

  const codigosPorPais = {
    Argentina: "+54 ",
    Bolivia: "+591 ",
    Brasil: "+55 ",
    Chile: "+56 ",
    Colombia: "+57 ",
    Ecuador: "+593 ",
    Paraguay: "+595 ",
    Peru: "+51 ",
    Uruguay: "+598 ",
    Venezuela: "+58 ",
  };

  // Variables para el contador de PIN
  let tiempoRestante = 300;
  let intervalo;
  let timeout;

  // Evento para actualizar ciudades y código de teléfono cuando se selecciona un país
  paisSelect.addEventListener("change", function () {
    const paisSeleccionado = paisSelect.value;
    if (paisSeleccionado) {
      // Habilitar campos de ciudad y teléfono
      ciudadSelect.disabled = false;
      telefonoInput.disabled = false;
      // Actualizar el código de teléfono
      const codigoPais = codigosPorPais[paisSeleccionado];
      telefonoInput.value = codigoPais;
      // Limpiar y actualizar las ciudades
      ciudadSelect.innerHTML = '<option value="">Ciudad</option>';
      const ciudades = ciudadesPorPais[paisSeleccionado];
      ciudades.forEach((ciudad) => {
        const option = document.createElement("option");
        option.value = ciudad;
        option.textContent = ciudad;
        ciudadSelect.appendChild(option);
      });
    } else {
      // Si no se selecciona un país, deshabilitar campos de ciudad y teléfono
      ciudadSelect.disabled = true;
      telefonoInput.disabled = true;
      ciudadSelect.innerHTML = '<option value="">Ciudad</option>';
      telefonoInput.value = "";
    }
  });

  // Función para verificar la contraseña en tiempo real
  contrasenia.addEventListener("input", function (e) {
    clearTimeout(timeout); // Limpiar el timeout anterior
    timeout = setTimeout(() => {
      const contraseña = e.target.value;
      //verificarContraseña(contraseña);
      evaluarContraseña();
    }, 300); // Esperar 300 ms después de que el usuario deje de escribir
  });

  // Mostrar sidebar al enfocar el campo de contraseña
  contraseniaInput.addEventListener("focus", function() {
      passwordRequirementsSidebar.classList.add("visible");
      sidebarOverlay.classList.add("visible");
  });

  // Ocultar sidebar al hacer click en cualquier parte excepto en el sidebar
  document.addEventListener("click", function(event) {
    // Verificar si el click NO fue en el campo de contraseña NI en el sidebar
    if (!contraseniaInput.contains(event.target) && 
        !passwordRequirementsSidebar.contains(event.target)) {
        passwordRequirementsSidebar.classList.remove("visible");
        sidebarOverlay.classList.remove("visible");
    }
  });

  // Manejo del botón "Verificar" (Enviar PIN)
  if (verificarBtnCorreo) {
    verificarBtnCorreo.addEventListener("click", async function () {
      // Validar que las contraseñas coincidan
      if (contraseniaInput.value !== confirmarContraseniaInput.value) {
        mostrarMensaje("Las contraseñas no coinciden.");
        return;
      }

      // Validar fortaleza de la contraseña
      if (!verificarContraseña(contraseniaInput.value)) {
        mostrarMensaje(
          "La contraseña no cumple con los requisitos mínimos."
        );
        return;
      }

      // Recopilar datos del usuario
      const datosUsuario = {
        nombre: document.getElementById("nombre").value,
        apellido: document.getElementById("apellido").value,
        correo: document.getElementById("correoRegistro").value,
        contraseña: contraseniaInput.value,
        genero: document.getElementById("genero").value,
        telefono: document.getElementById("telefono").value,
        pais: document.getElementById("pais").value,
        ciudad: document.getElementById("ciudad").value,
      };

      // Validar que todos los campos requeridos estén llenos
      if (
        !datosUsuario.nombre ||
        !datosUsuario.apellido ||
        !datosUsuario.correo ||
        !datosUsuario.contraseña ||
        !datosUsuario.genero ||
        !datosUsuario.telefono ||
        !datosUsuario.pais ||
        !datosUsuario.ciudad
      ) {
        mostrarMensaje("Por favor complete todos los campos requeridos.");
        return;
      }

      try {
        mostrarMensaje("Enviando PIN de verificación...");

        // Enviar solicitud al backend para generar y enviar el PIN
        const response = await fetch("/api/generar-pin", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify(datosUsuario),
        });

        const resultado = await response.json();

        if (response.ok) {
          mostrarMensaje(resultado.mensaje);
          // Mostrar sección de verificación de PIN
          document.getElementById("verificacion").style.display = "block";
          // Iniciar contador
          tiempoRestante = 300; // 5 minutos
          clearInterval(intervalo);
          intervalo = setInterval(actualizarContador, 1000);
        } else {
          mostrarMensaje(
            (resultado.mensaje || "Error al enviar el PIN.")
          );
        }
      } catch (error) {
        console.error("Error al enviar PIN:", error);
        mostrarMensaje("Error de conexión. Por favor intente nuevamente.");
      }
    });
  }

  // Manejo del botón "Confirmar PIN"
  if (confirmarBtnPin) {
    confirmarBtnPin.addEventListener("click", async function () {
      const correo = document.getElementById("correoRegistro").value;
      const pinInputs = document.querySelectorAll(".pin-input");
      const pin = Array.from(pinInputs).reduce(
        (acc, input) => acc + input.value,
        ""
      );

      // Validar que se haya ingresado un PIN
      if (!pin) {
        mostrarMensaje("Por favor ingrese el PIN.");
        return;
      }

      try {
        mostrarMensaje("Verificando PIN...");

        // Enviar solicitud al backend para verificar el PIN
        const response = await fetch("/api/verificar-pin", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({ correo, pin }),
        });

        const resultado = await response.json();

        if (response.ok) {
          mostrarMensaje(resultado.mensaje);
          // Habilitar botón de registro
          registroBtn.disabled = false;
        } else {
          mostrarMensaje("❌ " + (resultado.mensaje || "PIN inválido."));
          // Deshabilitar botón de registro
          registroBtn.disabled = true;
        }
      } catch (error) {
        console.error("Error al verificar PIN:", error);
        mostrarMensaje("Error de conexión. Por favor intente nuevamente.");
      }
    });
  }

  // Manejo del botón "Registrarse" (Guardado en BD)
  if (registroForm) {
    registroForm.addEventListener("submit", async function (event) {
      event.preventDefault();

      // Verificar que el PIN haya sido confirmado
      if (registroBtn.disabled) {
        mostrarMensaje("Debes verificar tu PIN antes de registrarte.");
        return;
      }

      const correo = document.getElementById("correoRegistro").value;

      try {
        mostrarMensaje("Registrando usuario...");

        // Enviar solicitud al backend para registrar al usuario
        const response = await fetch("/api/registro", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify({ correo }),
        });

        const resultado = await response.json();

        if (response.ok) {
          mostrarMensaje(resultado.mensaje);
          // Redirigir al usuario a la página de inicio de sesión o dashboard
          setTimeout(() => {
            window.location.href = "index.html"; // O la página que corresponda
          }, 2000);
        } else {
          mostrarMensaje(
            (resultado.mensaje || "Error al registrar usuario.")
          );
        }
      } catch (error) {
        console.error("Error en el registro:", error);
        mostrarMensaje("Error de conexión. Por favor intente nuevamente.");
      }
    });
  }

  // Función para actualizar el contador del PIN
  function actualizarContador() {
    tiempoRestante--;
    contadorElement.textContent = `Tiempo restante: ${Math.floor(
      tiempoRestante / 60
    )}:${(tiempoRestante % 60).toString().padStart(2, "0")} minutos`;

    if (tiempoRestante <= 0) {
      clearInterval(intervalo);
      mostrarMensaje(
        "El PIN ha expirado. Presiona 'Verificar' para obtener uno nuevo."
      );
      registroBtn.disabled = true;
    }
  }

});

// Función para mostrar mensajes en pantalla
function mostrarMensaje(mensaje) {
  const mensajeElement = document.getElementById("mensaje");
  if (mensajeElement) {
    mensajeElement.textContent = mensaje;
  } else {
    console.log(mensaje); // Fallback a consola si no hay elemento
  }
}

// Función para verificar la contraseña
function verificarContraseña(contraseña) {
  // Expresiones regulares para validar los requisitos
  const tieneLongitudMinima = contraseña.length >= 8;
  const tieneNumero = /\d/.test(contraseña); // Al menos un número
  const tieneMayuscula = /[A-Z]/.test(contraseña); // Al menos una mayúscula
  const tieneMinuscula = /[a-z]/.test(contraseña); // Al menos una minúscula
  const tieneCaracterEspecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(
    contraseña
  ); // Al menos un carácter especial

  // Verifica si se cumplen todos los requisitos
  if (
    tieneLongitudMinima &&
    tieneNumero &&
    tieneMayuscula &&
    tieneMinuscula &&
    tieneCaracterEspecial
  ) {
    mostrarMensajeC("La contraseña es válida.", "verde");
    return true;
  } else {
    // Mensaje de error detallado
    let mensajeError =
      "La contraseña no cumple con los siguientes requisitos:";
    if (!tieneLongitudMinima)
      mensajeError += "• Longitud mínima de 8 caracteres.";
    if (!tieneNumero) mensajeError += "• Al menos un número.";
    if (!tieneMayuscula) mensajeError += "• Al menos una letra mayúscula.";
    if (!tieneMinuscula) mensajeError += "• Al menos una letra minúscula.";
    if (!tieneCaracterEspecial)
      mensajeError += "• Al menos un carácter especial.";
    mostrarMensajeC(mensajeError, "rojo");
    return false;
  }
}
// Función para evaluar y mostrar los requisitos de la contraseña
function evaluarRequisitosContraseña() {
    const contraseña = document.getElementById('contraseniaRegistro').value;
    const requisitos = [
        { id: 'req-length', test: contraseña.length >= 8 },
        { id: 'req-number', test: /[0-9]/.test(contraseña) },
        { id: 'req-lower', test: /[a-z]/.test(contraseña) },
        { id: 'req-upper', test: /[A-Z]/.test(contraseña) },
        { id: 'req-special', test: /[^A-Za-z0-9]/.test(contraseña) }
    ];
    
    let todosCumplidos = true;
    
    // Actualizar cada requisito visualmente
    requisitos.forEach(req => {
        const elemento = document.getElementById(req.id);
        if (req.test) {
            elemento.classList.add('met');
        } else {
            elemento.classList.remove('met');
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

// Función para mostrar mensajes con color
function mostrarMensajeC(mensaje, color) {
  const mensajeElement = document.getElementById("mensaje");
  if (mensajeElement) {
    mensajeElement.textContent = mensaje;
    mensajeElement.style.color = color === "verde" ? "green" : "red";
  } else {
    console.log(mensaje); // Si no hay un elemento en el DOM, muestra el mensaje en la consola
  }
}

// Agregar esta función para evaluar la fortaleza de la contraseña
function evaluarFortalezaContraseña() {
  const contraseña = document.getElementById("contraseniaRegistro").value;
  const barra = document.querySelector(".strength-bar");
  const texto = document.querySelector(".strength-text");

  // Remover todas las clases de fortaleza
  barra.classList.remove("weak", "medium", "strong");

  if (contraseña.length === 0) {
    texto.textContent = "¿Que tan segura es tu contraseña?";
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
  if (cumplidos <= 1) {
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

// Validar contraseñas
function validarContraseñas() {
  const pass1 = document.getElementById("contraseniaRegistro").value;
  const pass2 = document.getElementById("confirmarContrasenia").value;
  const mensaje = document.getElementById("mensajeContraseña");

  if (pass1 !== pass2) {
    mensaje.textContent = "Las contraseñas no coinciden";
    mensaje.className = "message error";
    mensaje.style.display = "block";
    return false;
  } else {
    mensaje.style.display = "none";
    return true;
  }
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
