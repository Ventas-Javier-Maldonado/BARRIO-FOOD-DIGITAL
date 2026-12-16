(() => {
  "use strict";

  const config = window.BARRIO_FOOD_CONFIG || {};
  const apiUrl = String(config.supabaseUrl || "").replace(/\/$/, "");
  const apiKey = config.supabasePublishableKey || "";

  const elements = {
    search: document.getElementById("dishSearch"),
    searchButton: document.getElementById("searchButton"),
    categoryList: document.getElementById("categoryList"),
    restaurantList: document.getElementById("restaurantList"),
    resultsTitle: document.getElementById("resultsTitle"),
    resultsCount: document.getElementById("resultsCount"),
    locationButton: document.getElementById("locationButton"),
    locationStatus: document.getElementById("locationStatus"),
    mapCaption: document.getElementById("mapCaption"),
    toast: document.getElementById("toast"),
    menuToggle: document.getElementById("menuToggle"),
    mobileNav: document.getElementById("mobileNav")
  };

  const state = {
    categories: [],
    restaurants: [],
    userLocation: null,
    map: null,
    markers: [],
    toastTimeout: null
  };

  function showToast(message) {
    elements.toast.textContent = message;
    elements.toast.classList.add("visible");
    window.clearTimeout(state.toastTimeout);
    state.toastTimeout = window.setTimeout(() => {
      elements.toast.classList.remove("visible");
    }, 3400);
  }

  async function apiRequest(path, options = {}) {
    if (!apiUrl || !apiKey) {
      throw new Error("La conexión pública todavía no está configurada.");
    }

    const response = await fetch(apiUrl + path, {
      ...options,
      headers: {
        apikey: apiKey,
        Authorization: "Bearer " + apiKey,
        "Content-Type": "application/json",
        ...(options.headers || {})
      }
    });

    if (!response.ok) {
      const detail = await response.text();
      throw new Error("Error de conexión (" + response.status + "): " + detail.slice(0, 180));
    }

    return response.status === 204 ? null : response.json();
  }

  function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]);
  }

  function safeUrl(value) {
    try {
      const url = new URL(value);
      return ["https:", "http:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }

  function formatDistance(meters) {
    if (meters === null || meters === undefined || !Number.isFinite(Number(meters))) {
      return "";
    }

    const distance = Number(meters);
    return distance < 1000
      ? Math.round(distance) + " m"
      : (distance / 1000).toFixed(1) + " km";
  }

  function categoryIcon(name) {
    const value = String(name || "").toLowerCase();
    const icons = [
      { match: /marisco|pescado|ceviche/, art: '<path d="M12 7c-3.7-3.2-7.3-2.4-9-1.5 1.1 1.4 1.1 3.1 0 4.5 1.7.9 5.3 1.7 9-1.5 2.2 2 4.2 2.2 6.2 1.7L22 12l-3.8 1.8c-2 .5-4 .3-6.2-1.8Z" fill="#f58a55" stroke="#8e492d" stroke-width="1.3" stroke-linejoin="round"/><circle cx="7" cy="8.5" r=".8" fill="#fff"/><path d="M12 7c1.2-2 2.7-2.8 4.3-3" fill="none" stroke="#8e492d" stroke-width="1.3" stroke-linecap="round"/><path d="M5 17c1.4-1.5 2.8-1.5 4.2 0s2.8 1.5 4.2 0 2.8-1.5 4.2 0" fill="none" stroke="#42a6a0" stroke-width="1.8" stroke-linecap="round"/>' },
      { match: /snack|botana|antojito/, art: '<path d="m5 7 14 0-2.2 12H7.2L5 7Z" fill="#f4c64f" stroke="#986d25" stroke-width="1.3" stroke-linejoin="round"/><path d="m7 7 1.2-3 2.2 3 2.1-3 2.2 3 2.2-3 1.1 3" fill="#f7df8b" stroke="#986d25" stroke-width="1.2" stroke-linejoin="round"/><path d="M8 11h8M8.5 14h7" stroke="#fff4c8" stroke-width="1.5" stroke-linecap="round"/><circle cx="17.5" cy="5" r="2" fill="#e8784c"/>' },
      { match: /taco/, art: '<path d="M3.5 14.5a8.5 8.5 0 0 1 17 0v1H3.5v-1Z" fill="#f4c45b" stroke="#986d25" stroke-width="1.3"/><path d="M5.5 13c1.8-2.2 3.2-1.5 4.4-.2 1.4-2 3.2-1.8 4.3-.1 1.4-1.4 3-1.2 4.3.3" fill="none" stroke="#4f9a55" stroke-width="2" stroke-linecap="round"/><path d="M7 16.5h10" stroke="#d98742" stroke-width="1.5" stroke-linecap="round"/><circle cx="9" cy="12" r="1" fill="#c75c3e"/><circle cx="15.5" cy="11.5" r="1" fill="#c75c3e"/>' },
      { match: /torta|sandwich|sándwich/, art: '<path d="M4 10c.5-3.5 3.5-5.5 8-5.5s7.5 2 8 5.5H4Z" fill="#e8ad55" stroke="#95632c" stroke-width="1.3"/><path d="M4.5 11h15l-1.2 2.5H5.7L4.5 11Z" fill="#5a9b55" stroke="#38713d" stroke-width="1"/><path d="M5.7 14h12.6l1.2 2.3c-1.5 2-4.1 3-7.5 3s-6-1-7.5-3L5.7 14Z" fill="#e8ad55" stroke="#95632c" stroke-width="1.3"/><path d="M7 10h10" stroke="#f9df9a" stroke-width="1.2" stroke-linecap="round"/>' },
      { match: /hamburguesa|burger/, art: '<path d="M4 10a8 6 0 0 1 16 0H4Z" fill="#e8a34d" stroke="#925b2a" stroke-width="1.3"/><path d="M4 11h16v2H4z" fill="#62a44e" stroke="#39723c" stroke-width="1"/><path d="M4 13h16l-1.5 2.5h-13L4 13Z" fill="#f2c34d" stroke="#a4772c" stroke-width="1"/><path d="M5 16h14c-.5 2-3 3-7 3s-6.5-1-7-3Z" fill="#d98742" stroke="#925b2a" stroke-width="1.3"/><path d="M8 6.5h.1M12 5.5h.1M16 6.5h.1" stroke="#fff0c8" stroke-width="2" stroke-linecap="round"/>' },
      { match: /china|asi[aá]tic|oriental/, art: '<path d="M4 10h16c-.5 5.5-3.2 8-8 8s-7.5-2.5-8-8Z" fill="#f3eee1" stroke="#8e5a43" stroke-width="1.3"/><path d="M5 10c2-2 4-2 6 0s4 2 6 0 2-1 3 0" fill="none" stroke="#e39a43" stroke-width="2" stroke-linecap="round"/><path d="m14 4 5 5M17 3l4 4" stroke="#8b5b3e" stroke-width="1.5" stroke-linecap="round"/><path d="M7 13c1 1 2 1 3 0m3 1c1 1 2 1 3 0" fill="none" stroke="#69a65a" stroke-width="1.4" stroke-linecap="round"/>' },
      { match: /pizza/, art: '<path d="M4 5c5-3 11-3 16 0l-7.2 15.5c-.5 1-1.1 1-1.6 0L4 5Z" fill="#f2c45a" stroke="#986d25" stroke-width="1.3" stroke-linejoin="round"/><path d="M5.5 6.5c4-2 9-2 13 0" stroke="#d75e43" stroke-width="2" stroke-linecap="round"/><circle cx="9" cy="8" r="1.4" fill="#d75e43"/><circle cx="14.5" cy="7.5" r="1.4" fill="#d75e43"/><circle cx="12.5" cy="12" r="1.4" fill="#d75e43"/><path d="m12 19 1 2" stroke="#8e5b32" stroke-width="1.2" stroke-linecap="round"/>' }
    ];
    const selected = icons.find(icon => icon.match.test(value));
    const art = selected ? selected.art : '<circle cx="12" cy="12" r="8" fill="#c9e86b" stroke="#397354" stroke-width="1.4"/><path d="M8 12h8M12 8v8" stroke="#397354" stroke-width="1.7" stroke-linecap="round"/>';
    return '<svg class="category-art" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + art + '</svg>';
  }

  function renderCategories() {
    if (!state.categories.length) {
      elements.categoryList.innerHTML = "";
      return;
    }

    elements.categoryList.innerHTML = state.categories.map(category => (
      '<button class="category-chip" type="button" data-category="' +
      escapeHtml(category.name) + '">' +
      '<span class="category-icon-wrap">' + categoryIcon(category.name) + '</span>' +
      '<span class="category-name">' + escapeHtml(category.name) + '</span>' +
      "</button>"
    )).join("");

    elements.categoryList.querySelectorAll("[data-category]").forEach(button => {
      button.addEventListener("click", () => {
        elements.search.value = button.dataset.category;
        elements.categoryList.querySelectorAll(".category-chip").forEach(chip => {
          chip.classList.toggle("active", chip === button);
        });
        searchRestaurants();
      });
    });
  }

  function normalizeRestaurant(row, isSearchResult = false) {
    if (isSearchResult) {
      return {
        id: row.restaurant_id,
        name: row.restaurant_name,
        description: row.short_description,
        logo: row.logo_url,
        cover: row.cover_url,
        branch: {
          id: row.branch_id,
          name: row.branch_name,
          address: row.address,
          neighborhood: row.neighborhood,
          city: row.city,
          state: row.state,
          latitude: row.branch_latitude,
          longitude: row.branch_longitude,
          menuUrl: row.public_menu_url
        },
        match: row.matched_item_name,
        category: row.matched_category_name,
        distance: row.distance_meters
      };
    }

    const branches = (row.bfd_branches || []).filter(branch => branch.is_active);
    const branch = branches.find(item => item.is_main) || branches[0] || null;
    const categoryNames = (row.bfd_restaurant_categories || [])
      .map(item => item.bfd_categories?.name)
      .filter(Boolean);

    return {
      id: row.id,
      name: row.name,
      description: row.short_description,
      logo: row.logo_url,
      cover: row.cover_url,
      branch: branch ? {
        id: branch.id,
        name: branch.name,
        address: branch.address,
        neighborhood: branch.neighborhood,
        city: branch.city,
        state: branch.state,
        latitude: branch.latitude,
        longitude: branch.longitude,
        menuUrl: branch.public_menu_url
      } : null,
      category: categoryNames.join(" · "),
      match: "",
      distance: null
    };
  }

  function restaurantCard(restaurant) {
    const branch = restaurant.branch || {};
    const photo = safeUrl(restaurant.cover) || safeUrl(restaurant.logo);
    const menuUrl = safeUrl(branch.menuUrl);
    const address = [
      branch.address,
      branch.neighborhood,
      branch.city,
      branch.state
    ].filter(Boolean).join(", ");
    const distance = formatDistance(restaurant.distance);
    const initials = restaurant.name
      ? restaurant.name.trim().slice(0, 1).toUpperCase()
      : "B";

    return `
      <article class="restaurant-card">
        <div class="restaurant-photo">
          ${photo
            ? '<img src="' + escapeHtml(photo) + '" alt="Imagen de ' + escapeHtml(restaurant.name) + '" loading="lazy">'
            : escapeHtml(initials)}
        </div>
        <div class="restaurant-info">
          <p class="restaurant-category">${escapeHtml(restaurant.category || "Restaurante")}</p>
          <h3>${escapeHtml(restaurant.name)}</h3>
          ${restaurant.description
            ? '<p class="restaurant-description">' + escapeHtml(restaurant.description) + "</p>"
            : ""}
          ${address
            ? '<p class="restaurant-address">' + escapeHtml(address) + "</p>"
            : ""}
          ${restaurant.match
            ? '<p class="match-line">Platillo encontrado: ' + escapeHtml(restaurant.match) + "</p>"
            : ""}
        </div>
        <div class="restaurant-actions">
          ${distance ? '<span class="distance-label">' + escapeHtml(distance) + " de ti</span>" : ""}
          ${menuUrl
            ? '<a class="menu-link" href="' + escapeHtml(menuUrl) + '" target="_blank" rel="noopener noreferrer">VER MENÚ</a>'
            : '<span class="distance-label">Menú no disponible</span>'}
        </div>
      </article>
    `;
  }

  function renderRestaurants(restaurants, title, countText) {
    state.restaurants = restaurants;
    elements.resultsTitle.textContent = title;
    elements.resultsCount.textContent = countText;

    if (!restaurants.length) {
      elements.restaurantList.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">B</span>
          <h3>No encontramos resultados publicados</h3>
          <p>Prueba con otro platillo o categoría. El directorio solo muestra negocios con anuncio activo.</p>
        </div>
      `;
    } else {
      elements.restaurantList.innerHTML = restaurants.map(restaurantCard).join("");
    }

    updateMap(restaurants);
  }

  async function loadCategories() {
    const data = await apiRequest(
      "/rest/v1/bfd_categories?select=id,name,slug,icon_key&is_active=eq.true&order=sort_order.asc"
    );
    state.categories = data || [];
    renderCategories();
  }

  async function loadPublishedRestaurants() {
    const select = [
      "id",
      "name",
      "short_description",
      "logo_url",
      "cover_url",
      "bfd_branches(id,name,address,neighborhood,city,state,latitude,longitude,public_menu_url,is_main,is_active)",
      "bfd_restaurant_categories(bfd_categories(name))"
    ].join(",");

    const data = await apiRequest(
      "/rest/v1/bfd_restaurants?select=" + encodeURIComponent(select) + "&order=name.asc"
    );

    const restaurants = (data || [])
      .map(row => normalizeRestaurant(row))
      .filter(item => item.branch);

    renderRestaurants(
      restaurants,
      "Restaurantes para descubrir",
      restaurants.length ? restaurants.length + " restaurantes" : "Directorio en crecimiento"
    );
  }

  async function searchRestaurants() {
    const term = elements.search.value.trim();

    if (!term) {
      await loadPublishedRestaurants();
      return;
    }

    elements.searchButton.disabled = true;
    elements.searchButton.textContent = "BUSCANDO";

    try {
      const response = await apiRequest("/rest/v1/rpc/bfd_search_menu_items", {
        method: "POST",
        body: JSON.stringify({
          p_query: term,
          p_lat: state.userLocation?.latitude ?? null,
          p_lng: state.userLocation?.longitude ?? null,
          p_limit: 50
        })
      });

      const restaurants = (response || []).map(row => normalizeRestaurant(row, true));
      renderRestaurants(
        restaurants,
        "Resultados para “" + term + "”",
        restaurants.length + (restaurants.length === 1 ? " resultado" : " resultados")
      );
    } catch (error) {
      showToast("No pudimos completar la búsqueda. " + error.message);
    } finally {
      elements.searchButton.disabled = false;
      elements.searchButton.textContent = "BUSCAR";
    }
  }

  function updateMap(restaurants) {
    if (!window.L) {
      elements.mapCaption.textContent = "El mapa no pudo cargarse. Revisa tu conexión a internet.";
      return;
    }

    if (!state.map) {
      state.map = L.map("restaurantMap", {
        scrollWheelZoom: false
      }).setView([20.6534, -105.2253], 13);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap"
      }).addTo(state.map);
    }

    state.markers.forEach(marker => marker.remove());
    state.markers = [];

    const bounds = [];

    restaurants.forEach(restaurant => {
      const branch = restaurant.branch || {};
      const latitude = Number(branch.latitude);
      const longitude = Number(branch.longitude);

      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return;
      }

      const marker = L.marker([latitude, longitude]).addTo(state.map);
      const menuUrl = safeUrl(branch.menuUrl);
      const link = menuUrl
        ? '<br><a href="' + escapeHtml(menuUrl) + '" target="_blank" rel="noopener noreferrer">Ver menú</a>'
        : "";

      marker.bindPopup(
        "<strong>" + escapeHtml(restaurant.name) + "</strong><br>" +
        escapeHtml([branch.address, branch.neighborhood, branch.city].filter(Boolean).join(", ")) +
        link
      );

      state.markers.push(marker);
      bounds.push([latitude, longitude]);
    });

    if (bounds.length > 0) {
      state.map.fitBounds(bounds, {
        padding: [35, 35],
        maxZoom: 15
      });
      elements.mapCaption.textContent = "Mostrando " + bounds.length +
        (bounds.length === 1 ? " ubicación publicada." : " ubicaciones publicadas.");
    } else {
      state.map.setView([20.6534, -105.2253], 13);
      elements.mapCaption.textContent = "Aún no hay restaurantes publicados para mostrar en el mapa.";
    }

    window.setTimeout(() => state.map.invalidateSize(), 100);
  }

  function requestLocation() {
    if (!navigator.geolocation) {
      showToast("Este navegador no permite compartir la ubicación.");
      return;
    }

    elements.locationButton.disabled = true;
    elements.locationButton.textContent = "Obteniendo ubicación…";

    navigator.geolocation.getCurrentPosition(
      position => {
        state.userLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude
        };
        elements.locationStatus.textContent = "Ubicación activada. Ordenaremos los resultados por cercanía.";
        elements.locationButton.textContent = "Ubicación activada";
        elements.locationButton.disabled = false;

        if (elements.search.value.trim()) {
          searchRestaurants();
        } else {
          showToast("Ubicación activada. Busca un platillo para ver los lugares más cercanos.");
        }
      },
      () => {
        elements.locationButton.textContent = "Usar mi ubicación";
        elements.locationButton.disabled = false;
        showToast("No se obtuvo permiso de ubicación. Puedes buscar normalmente.");
      },
      {
        enableHighAccuracy: false,
        timeout: 10000,
        maximumAge: 300000
      }
    );
  }

  function bindEvents() {
    elements.searchButton.addEventListener("click", searchRestaurants);
    elements.search.addEventListener("keydown", event => {
      if (event.key === "Enter") {
        searchRestaurants();
      }
    });

    elements.locationButton.addEventListener("click", requestLocation);

    elements.menuToggle.addEventListener("click", () => {
      const isOpen = elements.menuToggle.getAttribute("aria-expanded") === "true";
      elements.menuToggle.setAttribute("aria-expanded", String(!isOpen));
      elements.mobileNav.hidden = isOpen;
    });

    elements.mobileNav.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        elements.mobileNav.hidden = true;
        elements.menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  async function init() {
    bindEvents();

    if (!apiUrl || !apiKey) {
      showToast("Falta configurar la conexión pública de Barrio Food.");
      return;
    }

    try {
      await Promise.all([
        loadCategories(),
        loadPublishedRestaurants()
      ]);
    } catch (error) {
      elements.restaurantList.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">!</span>
          <h3>No pudimos conectar con el directorio</h3>
          <p>La página está preparada, pero la API pública necesita estar habilitada y disponible.</p>
        </div>
      `;
      elements.resultsCount.textContent = "Conexión pendiente";
      showToast(error.message);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();