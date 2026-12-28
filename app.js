document.addEventListener("DOMContentLoaded", () => {
    const modal = document.getElementById("auth-modal");
    const btnIngresar = document.getElementById("btn-ingresar");
    const btnSuscribirse = document.getElementById("btn-suscribirse");
    const btnClose = document.querySelector(".close-modal");
    const modalTitle = document.getElementById("modal-title");
    const btnAuthAction = document.getElementById("btn-auth-action");
    const confirmGroup = document.getElementById("confirm-group");
    const toggleText = document.getElementById("auth-toggle-text");

    window.isLoginMode = true;

    window.setAuthMode = (login) => {
        window.isLoginMode = login;

        if (login) {
            modalTitle.innerText = "Ingresar";
            btnAuthAction.innerText = "Iniciar sesión";
            confirmGroup.style.display = "none";

            toggleText.innerHTML =
                '¿No tenés cuenta? <span id="toggle-link" onclick="setAuthMode(false)">Crear una aquí</span>';
        } else {
            modalTitle.innerText = "Crear cuenta";
            btnAuthAction.innerText = "Crear cuenta";
            confirmGroup.style.display = "block";

            toggleText.innerHTML =
                '¿Ya tenés cuenta? <span id="toggle-link" onclick="setAuthMode(true)">Volver a iniciar sesión</span>';
        }
    };

    const openModal = (modo) => {
        window.setAuthMode(modo === "ingreso");
        modal.classList.add("active");
        document.body.style.overflow = "hidden";
        document.getElementById("email-input")?.focus();
    };

    const closeModal = () => {
        modal.classList.remove("active");
        document.body.style.overflow = "auto";
        btnIngresar.focus();
    };

    btnIngresar.addEventListener("click", () =>
        openModal("ingreso")
    );

    btnSuscribirse.addEventListener("click", () =>
        openModal("suscripcion")
    );

    btnClose.addEventListener("click", closeModal);
    btnClose.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") closeModal();
    });
    modal.addEventListener("keydown", (event) => {
        if (event.key === "Escape") closeModal();
        if (event.key === "Tab") {
            const controls = [...modal.querySelectorAll('button,input,[tabindex="0"],a[href]')]
                .filter(el => !el.disabled && el.offsetParent !== null);
            const first = controls[0], last = controls.at(-1);
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
    });

    window.addEventListener("click", (e) => {
        if (e.target === modal) {
            closeModal();
        }
    });

    document
        .querySelectorAll(".faq-question")
        .forEach((button) => {
            button.addEventListener("click", () => {
                const faqItem = button.parentElement;
                faqItem.classList.toggle("active");

                const answer =
                    faqItem.querySelector(".faq-answer");

                if (
                    faqItem.classList.contains("active")
                ) {
                    answer.style.maxHeight =
                        answer.scrollHeight + "px";
                } else {
                    answer.style.maxHeight = "0px";
                }
            });
        });
});
