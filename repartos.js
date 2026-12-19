(() => {
  "use strict";

  const config = window.BARRIO_FOOD_CONFIG || {};
  const base = String(config.supabaseUrl || "").replace(/\/$/, "");
  const key = config.supabasePublishableKey || "";
  const $ = id => document.getElementById(id);
  const overlay = $("deliveryOverlay");
  const workspace = $("deliveryWorkspace");
  const form = $("deliveryLoginForm");
  const message = $("deliveryMessage");
  const loginButton = $("deliveryLoginButton");
  let session = null;
  let role = "";
  let member = null;
  let courier = null;

  function say(text, error = false) {
    message.textContent = text;
    message.classList.toggle("is-error", error);
  }

  function open() {
    overlay.hidden = false;
    document.body.classList.add("delivery-modal-open");
    $("deliveryEmail").focus();
  }

  function close() {
    overlay.hidden = true;
    document.body.classList.remove("delivery-modal-open");
  }

  async function request(path, options = {}) {
    const response = await fetch(base + path, {
      ...options,
      headers: {
        apikey: key,
        Authorization: "Bearer " + (session?.access_token || key),
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });
    const raw = await response.text();
    let data = null;
    try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
    if (!response.ok) {
      throw new Error(data?.message || data?.msg || data?.hint || "No fue posible completar la operación.");
    }
    return data;
  }

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, c => ({
      "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
    })[c]);
  }

  async function login(email, password) {
    session = await request("/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: key },
      body: JSON.stringify({ email, password })
    });
    const userId = session.user.id;
    const [members, couriers] = await Promise.all([
      request("/rest/v1/bfd_restaurant_members?select=id,restaurant_id,branch_id,member_role,bfd_restaurants(name),bfd_branches(name)&user_id=eq." + userId + "&is_active=eq.true"),
      request("/rest/v1/bfd_couriers?select=id,full_name,availability_status&auth_user_id=eq." + userId)
    ]);
    member = members[0] || null;
    courier = couriers[0] || null;
    if (member) role = "restaurant";
    else if (courier) role = "courier";
    else throw new Error("Tu cuenta aún no tiene un perfil de restaurante ni de repartidor autorizado. Solicita el alta a administración.");
  }

  async function loadServices() {
    const query = role === "restaurant"
      ? "restaurant_id=eq." + member.restaurant_id + "&order=created_at.desc"
      : "or=(status.eq.published,and(status.eq.assigned,courier_id.eq." + courier.id + "))&order=created_at.desc";
    return request("/rest/v1/bfd_delivery_services?select=*,bfd_restaurants(name),bfd_couriers(full_name)&" + query);
  }

  function renderServices(services) {
    if (!services.length) return '<div class="delivery-empty">No hay servicios para mostrar por ahora.</div>';
    return services.map(service => {
      const status = {published:"Disponible",assigned:"Asignado",delivered:"Entregado",cancelled:"Cancelado"}[service.status] || service.status;
      let action = "";
      if (role === "courier" && service.status === "published") {
        action = '<button type="button" data-accept="' + esc(service.id) + '">ACEPTAR SERVICIO</button>';
      } else if (role === "courier" && service.status === "assigned" && service.courier_id === courier.id) {
        action = '<button type="button" data-complete="' + esc(service.id) + '">CONFIRMAR ENTREGA</button>';
      } else if (role === "restaurant" && service.status === "published") {
        action = '<button class="secondary" type="button" data-cancel="' + esc(service.id) + '">CANCELAR SOLICITUD</button>';
      }
      return '<article class="delivery-service-card"><div class="delivery-service-top"><strong>' + esc(service.folio) + '</strong><span>' + esc(status) + '</span></div><h3>' + esc(service.destination) + '</h3><p>' + esc(service.zone || "Zona no especificada") + '</p><p>' + esc(service.details || "Sin detalles adicionales") + '</p><div class="delivery-service-bottom"><strong>$' + Number(service.offered_amount).toFixed(2) + ' MXN</strong>' + action + '</div></article>';
    }).join("");
  }

  async function refresh() {
    const services = await loadServices();
    workspace.querySelector("#deliveryServiceList").innerHTML = renderServices(services);
  }

  async function showWorkspace() {
    form.hidden = true;
    workspace.hidden = false;
    const label = role === "restaurant"
      ? esc(member.bfd_restaurants?.name || "Restaurante")
      : esc(courier.full_name || "Repartidor");
    workspace.innerHTML = '<div class="delivery-session-head"><div><span class="delivery-role-label">' + (role === "restaurant" ? "CUENTA DE RESTAURANTE" : "CUENTA DE REPARTIDOR") + '</span><h3>' + label + '</h3></div><button class="secondary" id="deliveryLogout" type="button">SALIR</button></div>' +
      (role === "restaurant" ? '<form id="deliveryRequestForm" class="delivery-request-form"><h3>Solicitar un reparto</h3><label>Destino<input name="destination" maxlength="240" required placeholder="Dirección o punto de entrega"></label><label>Zona<input name="zone" maxlength="120" placeholder="Colonia o zona"></label><label>Detalles<textarea name="details" maxlength="1000" placeholder="Referencias para localizar la entrega"></textarea></label><label>Pago ofrecido (MXN)<input name="offered_amount" type="number" min="0" step="0.50" required></label><button type="submit">PUBLICAR SERVICIO</button></form>' : '<div class="delivery-courier-note"><p>Disponibilidad: <strong>' + esc(courier.availability_status) + '</strong></p><button class="secondary" id="deliveryAvailability" type="button" ' + (courier.availability_status === "busy" ? "disabled" : "") + '>' + (courier.availability_status === "available" ? "PAUSAR DISPONIBILIDAD" : "PONERME DISPONIBLE") + '</button><p>Los servicios disponibles se muestran abajo. Acepta uno para asignarlo a tu cuenta.</p></div>') +
      '<div class="delivery-list-heading"><h3>' + (role === "restaurant" ? "Servicios de tu restaurante" : "Servicios disponibles y mis entregas") + '</h3><button class="secondary" id="deliveryRefresh" type="button">ACTUALIZAR</button></div><div id="deliveryServiceList" class="delivery-service-list"></div>';
    $("deliveryLogout").addEventListener("click", logout);
    const availabilityButton = $("deliveryAvailability");
    if (availabilityButton) availabilityButton.addEventListener("click", toggleAvailability);
    $("deliveryRefresh").addEventListener("click", () => refresh().catch(error => say(error.message, true)));
    if (role === "restaurant") {
      $("deliveryRequestForm").addEventListener("submit", publish);
    }
    workspace.addEventListener("click", handleActions);
    await refresh();
  }

  async function toggleAvailability() {
    const next = courier.availability_status === "available" ? "unavailable" : "available";
    try {
      courier = await request("/rest/v1/rpc/bfd_set_courier_availability", {
        method: "POST",
        body: JSON.stringify({ p_status: next })
      });
      say(next === "available" ? "Ahora apareces como disponible." : "Tu disponibilidad quedó pausada.");
      await showWorkspace();
    } catch (error) {
      say(error.message, true);
    }
  }

  async function publish(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      const payload = {
        restaurant_id: member.restaurant_id,
        branch_id: member.branch_id,
        requested_by: session.user.id,
        destination: String(data.get("destination")).trim(),
        zone: String(data.get("zone") || "").trim() || null,
        details: String(data.get("details") || "").trim() || null,
        offered_amount: Number(data.get("offered_amount")),
        status: "published"
      };
      await request("/rest/v1/bfd_delivery_services", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify(payload)
      });
      event.currentTarget.reset();
      say("Servicio publicado correctamente.");
      await refresh();
    } catch (error) {
      say(error.message, true);
    }
  }

  async function handleActions(event) {
    const accept = event.target.closest("[data-accept]");
    const complete = event.target.closest("[data-complete]");
    const cancel = event.target.closest("[data-cancel]");
    try {
      if (accept) {
        await request("/rest/v1/rpc/bfd_accept_delivery", {
          method: "POST",
          body: JSON.stringify({ p_service_id: accept.dataset.accept })
        });
        say("Servicio asignado a tu cuenta.");
      } else if (complete) {
        await request("/rest/v1/rpc/bfd_complete_delivery", {
          method: "POST",
          body: JSON.stringify({ p_service_id: complete.dataset.complete, p_notes: null })
        });
        say("Entrega confirmada. Gracias.");
      } else if (cancel) {
        if (!window.confirm("¿Deseas cancelar esta solicitud?")) return;
        await request("/rest/v1/rpc/bfd_cancel_delivery", {
          method: "POST",
          body: JSON.stringify({ p_service_id: cancel.dataset.cancel, p_reason: "Cancelado por el restaurante" })
        });
        say("Solicitud cancelada.");
      } else return;
      await refresh();
    } catch (error) {
      say(error.message, true);
    }
  }

  function logout() {
    session = null;
    member = null;
    courier = null;
    role = "";
    workspace.hidden = true;
    workspace.innerHTML = "";
    form.hidden = false;
    form.reset();
    say("Sesión cerrada.");
  }

  form.addEventListener("submit", async event => {
    event.preventDefault();
    loginButton.disabled = true;
    loginButton.textContent = "VALIDANDO…";
    say("");
    try {
      await login($("deliveryEmail").value.trim(), $("deliveryPassword").value);
      await showWorkspace();
      say("Acceso correcto.");
    } catch (error) {
      session = null;
      say(error.message, true);
    } finally {
      loginButton.disabled = false;
      loginButton.textContent = "ENTRAR";
    }
  });

  $("deliveryOpenLink").addEventListener("click", event => { event.preventDefault(); open(); });
  $("deliveryOpenMobile").addEventListener("click", event => { event.preventDefault(); open(); $("mobileNav").hidden = true; $("menuToggle").setAttribute("aria-expanded", "false"); });
  $("deliveryClose").addEventListener("click", close);
  overlay.addEventListener("click", event => { if (event.target === overlay) close(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape" && !overlay.hidden) close(); });
})();
