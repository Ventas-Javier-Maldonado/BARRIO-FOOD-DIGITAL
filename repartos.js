(() => {
  "use strict";

  const config = window.BARRIO_FOOD_CONFIG || {};
  const apiUrl = String(config.supabaseUrl || "").replace(/\/$/, "");
  const apiKey = String(config.supabasePublishableKey || "");
  const repartoUrl = "https://ventasrodrigomaldonado-ux.github.io/BARRIO-FOOD-REPARTO/";
  const overlay = document.getElementById("deliveryOverlay");
  const form = document.getElementById("deliveryRequestForm");
  const message = document.getElementById("deliveryMessage");
  const submit = document.getElementById("deliveryRequestButton");

  if (!overlay || !form || !message || !submit) return;

  function openRequest(event) {
    event?.preventDefault();
    overlay.hidden = false;
    document.body.classList.add("delivery-modal-open");
    message.textContent = "";
    message.classList.remove("is-error");
    window.setTimeout(() => form.elements.customer_name.focus(), 30);
  }

  function closeRequest() {
    overlay.hidden = true;
    document.body.classList.remove("delivery-modal-open");
  }

  for (const id of ["deliveryOpenLink", "deliveryOpenMobile"]) {
    const link = document.getElementById(id);
    if (!link) continue;
    link.href = "#solicitar-repartidor";
    link.addEventListener("click", event => {
      openRequest(event);
      const mobileNav = document.getElementById("mobileNav");
      if (mobileNav) mobileNav.hidden = true;
      const menuToggle = document.getElementById("menuToggle");
      if (menuToggle) menuToggle.setAttribute("aria-expanded", "false");
    });
  }

  document.getElementById("deliveryPromoButton")?.addEventListener("click", openRequest);

  document.getElementById("deliveryClose")?.addEventListener("click", closeRequest);
  overlay.addEventListener("click", event => {
    if (event.target === overlay) closeRequest();
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !overlay.hidden) closeRequest();
  });
  document.getElementById("deliveryAccountLink")?.addEventListener("click", event => {
    event.preventDefault();
    window.open(repartoUrl, "_blank", "noopener");
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (!apiUrl || !apiKey) {
      message.textContent = "La conexión de solicitudes no está configurada. Intenta más tarde.";
      message.classList.add("is-error");
      return;
    }
    const values = new FormData(form);
    const payload = {
      p_customer_name: String(values.get("customer_name") || "").trim(),
      p_customer_phone: String(values.get("customer_phone") || "").trim(),
      p_destination: String(values.get("destination") || "").trim(),
      p_zone: String(values.get("zone") || "").trim(),
      p_details: String(values.get("details") || "").trim(),
      p_offered_amount: Number(values.get("offered_amount") || 60)
    };
    submit.disabled = true;
    submit.textContent = "PUBLICANDO…";
    message.textContent = "";
    message.classList.remove("is-error");
    try {
      const response = await fetch(apiUrl + "/rest/v1/rpc/bfd_create_public_delivery_request", {
        method: "POST",
        headers: {
          "apikey": apiKey,
          "Authorization": "Bearer " + apiKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify(payload)
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        const detail = result?.message || result?.details || result?.hint || "No se pudo publicar la solicitud.";
        throw new Error(detail);
      }
      const record = Array.isArray(result) ? result[0] : result;
      if (!record?.folio) throw new Error("El servidor no confirmó el folio de la solicitud.");
      form.reset();
      message.textContent = "¡Solicitud publicada! Folio: " + record.folio + ". Los repartidores ya pueden revisarla.";
    } catch (error) {
      message.textContent = error?.message || "No se pudo enviar la solicitud. Intenta de nuevo.";
      message.classList.add("is-error");
    } finally {
      submit.disabled = false;
      submit.textContent = "PUBLICAR SOLICITUD";
    }
  });
})();