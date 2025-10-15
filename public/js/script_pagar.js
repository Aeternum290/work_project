
/* ===== JS (scopeado al bloque .payment) ===== */
(() => {
    const root = document.querySelector(".payment");
    const card = root.querySelector(".card");
    const cardNumber = root.querySelector(".card-number");
    const cardHolder = root.querySelector(".card-name");
    const cardValidity = root.querySelector(".card-validity");
    const cardCvv = root.querySelector(".card-cvv");
    const inputs = root.querySelectorAll("input");
    const cvvInput = root.querySelector("#cvv");

    const dummy = {
    number: "0000 0000 0000 0000",
    name: "NAME SURNAME",
    validity: "00/00",
    cvv: "000",
    };

    inputs.forEach((elem) => {
    elem.addEventListener("input", () => {
        const id = elem.getAttribute("id");
        const map = {
        number: cardNumber,
        name: cardHolder,
        validity: cardValidity,
        cvv: cardCvv,
        };
        if (elem.value.trim() === "") {
        map[id].innerText = dummy[id];
        }
    });
    });

    window.UpdateAccountNumber = (input) => {
    let v = input.value.replace(/\D/g, "");
    v = v.slice(0, 16);
    let out = "";
    for (let i = 0; i < v.length; i++) {
        if (i > 0 && i % 4 === 0) out += "\u00A0";
        out += v[i];
    }
    input.value = out;
    cardNumber.innerText = out || dummy.number;
    };

    window.updateCardHolder = (input) => {
    let v = input.value.replace(/[^A-Z a-z]/g, "");
    input.value = v.toUpperCase();
    cardHolder.innerText = input.value || dummy.name;
    };

    window.updateValidity = (input) => {
    let v = input.value.replace(/\D/g, "").slice(0, 4);
    let out = "";
    for (let i = 0; i < v.length; i++) {
        const d = parseInt(v[i]);
        if (
        (i === 0 && d > 1) ||
        (i === 1 && parseInt(v[0]) === 1 && d > 2)
        )
        break;
        if (i === 2) out += "/";
        out += d;
    }
    input.value = out;
    cardValidity.innerText = out || dummy.validity;
    };

    window.updateCardCvv = (input) => {
    let v = input.value.replace(/\D/g, "").slice(0, 4);
    input.value = v;
    cardCvv.innerText = v || dummy.cvv;
    };

    cvvInput.addEventListener("focus", () => card.classList.add("flipped"));
    cvvInput.addEventListener("blur", () =>
    card.classList.remove("flipped")
    );
})();
