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
    mobileNav: document.getElementById("mobileNav"),
    promotionsList: document.getElementById("promotionsList"),
    cityList: document.getElementById("cityList")
  };

  const state = {
    promotions: [],
    categories: [],
    restaurants: [],
    allRestaurants: [],
    selectedCategory: "",
    selectedCity: "",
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

  function calculateDistanceMeters(latitude, longitude, userLocation) {
    if (!userLocation) return null;

    if (latitude === null || latitude === undefined || String(latitude).trim() === "" ||
        longitude === null || longitude === undefined || String(longitude).trim() === "") {
      return null;
    }

    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) ||
        lat < -90 || lat > 90 || lng < -180 || lng > 180 ||
        (lat === 0 && lng === 0)) {
      return null;
    }

    const toRadians = degrees => degrees * Math.PI / 180;
    const earthRadiusMeters = 6371000;
    const latitudeDelta = toRadians(lat - userLocation.latitude);
    const longitudeDelta = toRadians(lng - userLocation.longitude);
    const startLatitude = toRadians(userLocation.latitude);
    const endLatitude = toRadians(lat);
    const a = Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(startLatitude) * Math.cos(endLatitude) *
      Math.sin(longitudeDelta / 2) ** 2;

    return 2 * earthRadiusMeters * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  const categoryPhotos = {
    "mariscos": "https://images.unsplash.com/photo-1761314036709-f6f68a3d7cf1?auto=format&fit=crop&fm=jpg&ixlib=rb-4.1.0&q=80&w=600",
    "snacks": "https://img0.didiglobal.com/static/soda_public/img_af13b09e653e484032afc7304d516732.jpeg4_3",
    "tacos": "https://grupomarmor.com.mx/storage/2026/03/tacos-1.jpg",
    "tortas": "https://snapcalorie-webflow-website.s3.us-east-2.amazonaws.com/media/recipe_pics_v2/medium/achiote_pork_torta_sandwiches.jpg",
    "hamburguesas": "https://www.productionparadise.com/newsletters/1954/photos/89125/web_original/heroburgers175.jpeg",
    "comida china": "https://tb-static.uber.com/prod/image-proc/processed_images/12b8a35ceb23d5555afa6662e51c4142/c67fc65e9b4e16a553eb7574fba090f1.jpeg",
    "pizzas": "https://media-assets.swiggy.com/swiggy/image/upload/f_auto%2Cq_auto%2Cfl_lossy/RX_THUMBNAIL/IMAGES/VENDOR/2025/3/12/1b5d8c35-0d4b-4eab-9d59-4e2c65ca9d7d_129933%20%281%29.jpg",
    "comida casera": "https://raw.githubusercontent.com/Ventas-Javier-Maldonado/DO-A-ESTELA-COCINA/main/assets/platillo_07.webp",
    "cafeterías": "https://raw.githubusercontent.com/rodrigomaldonadophotographer-arch/ELDULCESUE-O-CAFETERIA/main/assets/categorias/1.jpg",
    "repostería": "https://raw.githubusercontent.com/rodrigomaldonadophotographer-arch/ELDULCESUE-O-CAFETERIA/main/assets/categorias/5.jpg"
  };


  const cityOptions = [
    { name: "Tepic", aliases: ["tepic"], latitude: 21.5042, longitude: -104.8946 },
    { name: "Puerto Vallarta", aliases: ["puerto vallarta", "vallarta"], latitude: 20.6534, longitude: -105.2253 },
    { name: "Compostela", aliases: ["compostela"], latitude: 21.2377, longitude: -104.9007 },
    { name: "La Peñita", aliases: ["la penita", "la penita de jaltemba"], latitude: 21.0433, longitude: -105.2490 },
    { name: "Guayabitos", aliases: ["guayabitos", "rincon de guayabitos"], latitude: 21.0260, longitude: -105.2700 },
    { name: "San Pancho", aliases: ["san pancho", "san francisco"], latitude: 20.9009, longitude: -105.4120 },
    { name: "Sayulita", aliases: ["sayulita"], latitude: 20.8694, longitude: -105.4400 },
    { name: "Bucerías", aliases: ["bucerias"], latitude: 20.7560, longitude: -105.3340 },
    { name: "Mezcales", aliases: ["mezcales", "mezacales"], latitude: 20.7310, longitude: -105.2860 },
    { name: "Jarretaderas", aliases: ["jarretaderas"], latitude: 20.6920, longitude: -105.2550 },
    { name: "Ecoterra Paraíso", aliases: ["ecoterra paraiso", "ecoterra"], latitude: 20.74997, longitude: -105.16292 }
  ];

  function restaurantMatchesCity(restaurant, cityName) {
    if (!cityName) return true;
    const option = cityOptions.find(city => city.name === cityName);
    if (!option) return true;
    const branch = restaurant.branch || {};
    const locationText = normalizeSearchText([
      branch.city, branch.neighborhood, branch.name, branch.address
    ].filter(Boolean).join(" "));
    return option.aliases.some(alias => {
      const normalizedAlias = normalizeSearchText(alias);
      return normalizedAlias.split(" ").every(word => locationText.includes(word));
    });
  }

  function selectedCityOption() {
    return cityOptions.find(city => city.name === state.selectedCity) || null;
  }

  function renderCities() {
    if (!elements.cityList) return;
    const allActive = !state.selectedCity;
    const cityRestaurants = state.allRestaurants.filter(restaurant => restaurantMatchesCity(restaurant, state.selectedCity));
    const allCount = cityRestaurants.length;
    const allButton = '<button class="city-card city-card-all' +
      (allActive ? ' active' : '') + '" type="button" data-city="">' +
      '<span class="city-card-kicker">DESCUBRE TODO</span>' +
      '<strong>Todas las ciudades</strong>' +
      '<span class="city-card-bottom">' + allCount + ' negocios <span>↗</span></span></button>';
    elements.cityList.innerHTML = allButton + cityOptions.map((city, index) => {
      const count = state.allRestaurants.filter(restaurant =>
        restaurantMatchesCity(restaurant, city.name)
      ).length;
      const active = state.selectedCity === city.name;
      return '<button class="city-card city-card-' + (index % 4 + 1) +
        (active ? ' active' : '') + '" type="button" data-city="' +
        escapeHtml(city.name) + '">' +
        '<span class="city-card-kicker">BARRIO FOOD · DESTINO</span>' +
        '<strong>' + escapeHtml(city.name) + '</strong>' +
        '<span class="city-card-bottom">' + count + ' negocios <span>↗</span></span></button>';
    }).join("");
    elements.cityList.querySelectorAll("[data-city]").forEach(button => {
      button.addEventListener("click", () => filterByCity(button.dataset.city || ""));
    });
  }

  function filterByCity(cityName) {
    state.selectedCity = cityName;
    state.selectedCategory = "";
    elements.search.value = "";
    const restaurants = state.allRestaurants.filter(restaurant =>
      restaurantMatchesCity(restaurant, cityName)
    );
    renderCities();
    renderCategories();
    renderRestaurants(
      restaurants,
      cityName ? "Negocios en " + cityName : "Restaurantes para descubrir",
      restaurants.length
        ? restaurants.length + (restaurants.length === 1 ? " negocio" : " negocios")
        : "Zona en expansión"
    );
    document.getElementById("mapa")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function renderCategories() {
    if (!state.categories.length) {
      elements.categoryList.innerHTML = "";
      return;
    }

    const cityRestaurants = state.allRestaurants.filter(restaurant => restaurantMatchesCity(restaurant, state.selectedCity));
    const allCount = cityRestaurants.length;
    const allActive = state.selectedCategory === "";
    const allButton = '<button class="category-chip' + (allActive ? ' active' : '') +
      '" type="button" data-category="">' +
      '<img class="category-photo" src="' + escapeHtml(categoryPhotos["mariscos"]) +
      '" alt="" loading="lazy">' +
      '<span class="category-name">Todos los lugares <span class="category-count">' +
      allCount + '</span></span></button>';

    elements.categoryList.innerHTML = allButton + state.categories.map(category => {
      const key = String(category.name || "").toLowerCase();
      const photo = categoryPhotos[key] || categoryPhotos["snacks"];
      const count = cityRestaurants.filter(restaurant =>
        (restaurant.categories || []).some(name =>
          String(name).toLocaleLowerCase("es-MX") === key
        )
      ).length;
      const active = state.selectedCategory === category.name;

      return '<button class="category-chip' + (active ? ' active' : '') +
        '" type="button" data-category="' + escapeHtml(category.name) + '">' +
        '<img class="category-photo" src="' + escapeHtml(photo) +
        '" alt="" loading="lazy">' +
        '<span class="category-name">' + escapeHtml(category.name) +
        ' <span class="category-count">' + count + '</span></span>' +
        '</button>';
    }).join("");

    elements.categoryList.querySelectorAll("[data-category]").forEach(button => {
      button.addEventListener("click", () => {
        elements.search.value = "";
        filterByCategory(button.dataset.category || "");
      });
    });
  }

  function filterByCategory(categoryName) {
    state.selectedCategory = categoryName;
    const restaurants = state.allRestaurants.filter(restaurant =>
      restaurantMatchesCity(restaurant, state.selectedCity) &&
      (!categoryName || (restaurant.categories || []).some(name =>
        String(name).toLocaleLowerCase("es-MX") === categoryName.toLocaleLowerCase("es-MX")
      ))
    );
    renderCategories();
    renderRestaurants(
      restaurants,
      categoryName ? "Lugares de " + categoryName + (state.selectedCity ? " en " + state.selectedCity : "") : (state.selectedCity ? "Negocios en " + state.selectedCity : "Restaurantes para descubrir"),
      restaurants.length ? restaurants.length + (restaurants.length === 1 ? " lugar" : " lugares") : "Aún sin lugares"
    );
  }

  function renderPromotions() {
    if (!elements.promotionsList) return;

    if (!state.promotions.length) {
      elements.promotionsList.innerHTML = `
        <div class="promotions-empty">
          <span class="promotions-empty-icon" aria-hidden="true">%</span>
          <div>
            <h3>Muy pronto encontrarás promociones aquí</h3>
            <p>Estamos preparando las primeras ofertas de los negocios participantes.</p>
          </div>
        </div>
      `;
      return;
    }

    elements.promotionsList.innerHTML = state.promotions.map(promotion => {
      const image = safeUrl(promotion.image_url);
      const restaurant = promotion.bfd_restaurants || {};
      const branches = restaurant.bfd_branches || [];
      const mainBranch = branches.find(branch => branch.is_main && branch.is_active) ||
        branches.find(branch => branch.is_active) || {};
      const menuUrl = safeUrl(promotion.menu_url) || safeUrl(mainBranch.public_menu_url) ||
        safeUrl(promotion.destination_url);
      const phone = String(restaurant.whatsapp_public || restaurant.phone_public || "")
        .replace(/[^0-9]/g, "");
      const orderUrl = phone.length >= 10
        ? "https://wa.me/" + phone + "?text=" + encodeURIComponent(
          "Hola, quiero ordenar la promoción " + promotion.title +
          (promotion.promotional_price !== null && promotion.promotional_price !== undefined
            ? " por $" + Number(promotion.promotional_price).toFixed(2) + " MXN"
            : "") + ". ¿Me pueden apoyar?"
        )
        : "";
      const price = promotion.promotional_price !== null && promotion.promotional_price !== undefined
        ? '<strong class="promotion-price">$' + Number(promotion.promotional_price).toFixed(2) + ' MXN</strong>'
        : "";
      const regularPrice = promotion.regular_price !== null && promotion.regular_price !== undefined
        ? '<span class="promotion-regular-price">Precio normal: $' + Number(promotion.regular_price).toFixed(2) + ' MXN</span>'
        : "";
      const conditions = promotion.ends_at
        ? '<span class="promotion-validity">Vigencia hasta ' + escapeHtml(new Date(promotion.ends_at).toLocaleDateString("es-MX")) + '</span>'
        : "";

      return `
        <article class="promotion-card promotion-card-detail">
          ${image
            ? '<img class="promotion-card-image" src="' + escapeHtml(image) + '" alt="Promoción de ' + escapeHtml(restaurant.name || "restaurante") + '" loading="lazy">'
            : '<span class="promotion-card-image promotion-card-image-fallback"></span>'}
          <span class="promotion-card-shade"></span>
          <div class="promotion-card-copy">
            <span class="promotion-card-label">PROMOCIÓN ACTIVA</span>
            <h3>${escapeHtml(promotion.title)}</h3>
            <p class="promotion-restaurant-name">${escapeHtml(restaurant.name || "Negocio participante")}</p>
            ${promotion.description ? '<p class="promotion-description">' + escapeHtml(promotion.description) + '</p>' : ""}
            <div class="promotion-pricing">${price}${regularPrice}</div>
            ${conditions}
            <div class="promotion-actions">
              ${orderUrl
                ? '<a class="promotion-action promotion-action-whatsapp" href="' + escapeHtml(orderUrl) + '" target="_blank" rel="noopener noreferrer">ORDENAR POR WHATSAPP</a>'
                : '<span class="promotion-action promotion-action-disabled">WHATSAPP NO DISPONIBLE</span>'}
              ${menuUrl
                ? '<a class="promotion-action promotion-action-menu" href="' + escapeHtml(menuUrl) + '" target="_blank" rel="noopener noreferrer">VER MENÚ DIGITAL</a>'
                : ""}
            </div>
          </div>
        </article>
      `;
    }).join("");
  }

  async function loadActivePromotions() {
    const now = new Date().toISOString();
    const select = [
      "id",
      "title",
      "description",
      "image_url",
      "destination_url",
      "menu_url",
      "promotional_price",
      "regular_price",
      "ends_at",
      "sort_order",
      "bfd_restaurants(name,logo_url,whatsapp_public,phone_public,bfd_branches(public_menu_url,is_main,is_active))"
    ].join(",");

    const data = await apiRequest(
      "/rest/v1/bfd_promotions?select=" + encodeURIComponent(select) +
      "&is_active=eq.true&starts_at=lte." + encodeURIComponent(now) +
      "&ends_at=gt." + encodeURIComponent(now) +
      "&order=sort_order.asc,ends_at.asc"
    );

    state.promotions = data || [];
    renderPromotions();
  }

  function normalizeRestaurant(row, isSearchResult = false) {
    if (isSearchResult) {
      return {
        id: row.restaurant_id,
        slug: row.restaurant_slug || (row.restaurant_name === "El Dulce Sueño" ? "dulce-sueno" : ""),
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
          menuUrl: row.public_menu_url,
          openingTime: row.opening_time,
          closingTime: row.closing_time,
          servicePeriod: row.service_period || []
        },
        match: row.matched_item_name,
        category: row.matched_category_name,
        categories: row.matched_category_name ? [row.matched_category_name] : [],
        demo: false,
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
      slug: row.slug || "",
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
        menuUrl: branch.public_menu_url,
        openingTime: branch.opening_time,
        closingTime: branch.closing_time,
        servicePeriod: branch.service_period || []
      } : null,
      category: categoryNames.join(" · "),
      categories: categoryNames,
      demo: row.is_demo === true,
      match: "",
      distance: null
    };
  }


  function restaurantCard(restaurant) {
    const branch = restaurant.branch || {};
    const cover = safeUrl(restaurant.cover);
    const logo = safeUrl(restaurant.logo);
    const menuUrl = safeUrl(branch.menuUrl);
    const description = restaurant.description || restaurant.name;
    const location = [branch.neighborhood, branch.city, branch.state].filter(Boolean).join(" · ");
    const distance = formatDistance(restaurant.distance);
    const initials = restaurant.name
      ? restaurant.name.trim().split(/\s+/).slice(0, 2).map(word => word.charAt(0)).join("").toUpperCase()
      : "B";
    const menuLabel = "VER MENÚ";
    const brandClass = restaurant.slug === "dulce-sueno" ? " restaurant-theme-dulce-sueno" : "";

    return `
      <article class="restaurant-card${brandClass}">
        <div class="restaurant-cover">
          ${cover
            ? '<img class="restaurant-cover-image" src="' + escapeHtml(cover) + '" alt="Portada gastronómica de ' + escapeHtml(restaurant.name) + '" loading="lazy">'
            : '<span class="restaurant-cover-fallback"></span>'}
          <div class="restaurant-card-shade"></div>
          ${restaurant.demo ? '<span class="demo-tag">MENÚ OFICIAL</span>' : ""}
          <div class="restaurant-logo">
            ${logo
              ? '<img src="' + escapeHtml(logo) + '" alt="Logo oficial de ' + escapeHtml(restaurant.name) + '" loading="lazy">'
              : '<span>' + escapeHtml(initials) + '</span>'}
          </div>
          <div class="restaurant-card-copy">
            <p class="restaurant-category">${escapeHtml(restaurant.category || "Restaurante")}</p>
            <h3>${escapeHtml(restaurant.name)}</h3>
            <p class="restaurant-description">${escapeHtml(description)}</p>
            ${location ? '<p class="restaurant-description">' + escapeHtml(location) + '</p>' : ""}
            ${distance ? '<span class="distance-label">' + escapeHtml(distance) + " de ti</span>" : ""}
            ${menuUrl
              ? '<a class="menu-link" href="' + escapeHtml(menuUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(menuLabel) + '</a>'
              : '<span class="distance-label">Menú no disponible</span>'}
          </div>
        </div>
      </article>
    `;
  }

  function renderRestaurants(restaurants, title, countText) {
    const orderedRestaurants = restaurants.map(restaurant => {
      const branch = restaurant.branch || {};
      const distance = calculateDistanceMeters(
        branch.latitude,
        branch.longitude,
        state.userLocation
      );
      return {
        ...restaurant,
        distance: distance === null ? restaurant.distance : distance
      };
    });

    if (state.userLocation) {
      orderedRestaurants.sort((a, b) => {
        const distanceA = a.distance !== null && a.distance !== undefined &&
          Number.isFinite(Number(a.distance)) ? Number(a.distance) : Infinity;
        const distanceB = b.distance !== null && b.distance !== undefined &&
          Number.isFinite(Number(b.distance)) ? Number(b.distance) : Infinity;
        return distanceA - distanceB;
      });
    }

    state.restaurants = orderedRestaurants;
    elements.resultsTitle.textContent = title;
    elements.resultsCount.textContent = countText;

    if (!restaurants.length) {
      elements.restaurantList.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon">B</span>
          <h3>${state.selectedCity ? "¡Estamos llegando a " + escapeHtml(state.selectedCity) + "!" : (state.selectedCategory ? "Aún no hay lugares en esta categoría" : "No encontramos resultados publicados")}</h3>
          <p>${state.selectedCity
            ? "Esta zona ya está en el mapa de Barrio Food. Muy pronto encontrarás aquí negocios locales, menús y promociones."
            : (state.selectedCategory
              ? "Estamos incorporando más negocios a esta sección. Por ahora puedes explorar otra categoría."
              : "Prueba con otro platillo o categoría. Aquí aparecerán los restaurantes publicados y las fichas de muestra.")}</p>
          ${state.selectedCity ? '<a class="empty-city-link" href="#anuncia">¿Tienes un negocio en esta zona? Súmate a Barrio Food</a>' : ""}
        </div>
      `;
    } else {
      elements.restaurantList.innerHTML = orderedRestaurants.map(restaurantCard).join("");
    }

    updateMap(orderedRestaurants);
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
      "slug",
      "is_demo",
      "cover_url",
      "bfd_branches(id,name,address,neighborhood,city,state,latitude,longitude,public_menu_url,opening_time,closing_time,service_period,is_main,is_active)",
      "bfd_restaurant_categories(bfd_categories(name))"
    ].join(",");

    const data = await apiRequest(
      "/rest/v1/bfd_restaurants?select=" + encodeURIComponent(select) + "&order=name.asc"
    );

    state.allRestaurants = (data || [])
      .map(row => normalizeRestaurant(row))
      .filter(item => item.branch);
    state.selectedCategory = "";
    renderCities();
    renderCategories();
    const initialRestaurants = state.allRestaurants.filter(restaurant => restaurantMatchesCity(restaurant, state.selectedCity));
    renderRestaurants(
      initialRestaurants,
      state.selectedCity ? "Negocios en " + state.selectedCity : "Restaurantes para descubrir",
      initialRestaurants.length ? initialRestaurants.length + " lugares" : "Directorio en crecimiento"
    );
  }

  function normalizeSearchText(value) {
    return String(value || "")
      .toLocaleLowerCase("es-MX")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim()
      .replace(/\s+/g, " ");
  }

  const searchAliases = {
    "mariscos": "marisco mariscos seafood pescado pescados camaron camarones langostino langostinos pulpo pulpos calamar calamares ostion ostiones almeja almejas callo callos jaiba jaibas cangrejo cangrejos ceviche ceviches aguachile aguachiles coctel cocteles coctel de camaron tostada tostadas pescado zarandeado zarandeada filete mojarra atun salmon",
    "hamburguesas": "hamburguesa hamburguesas burger burgers hamburgueseria comida rapida fast food papas papas fritas hot dog hotdogs",
    "cafeterias": "cafeteria cafeterias cafe cafes coffee frappes frappe malteadas malteada bebidas chocolate capuchino cappuccino latte te tisana",
    "reposteria": "reposteria pastel pasteles pastelillo pastelillos postre postres panaderia pan dulce galletas galleta pays pay cheesecake tartas tarta cupcakes gelatina gelatinas",
    "comida casera": "comida casera desayunos desayuno chilaquiles chilaquil tortas torta guisados guisado comida corrida sopas sopa caldo caldos pozole menudo enchiladas",
    "tacos": "taco tacos taqueria pastor suadero barbacoa birria carnitas tripa lengua cabeza",
    "pizzas": "pizza pizzas pizzeria pepperoni queso",
    "tortas": "torta tortas lonche lonches sandwich sandwiches",
    "carnes": "carne carnes carne asada asada asado parrilla parrillada arrachera ribeye costilla costillas bistec cecina chorizo longaniza tripa tripitas suadero pastor birria barbacoa carnitas",
    "snacks": "snack snacks antojitos elotes esquites papas nachos boneless alitas wings dedos queso"
  };

  const businessAliases = {
    "la rusti k food": "rustik rusti k hamburguesa hamburguesas burger burgers carne asada chorizo tripa parrilla comida rapida",
    "mar y chelas": "mariscos ceviche ceviches aguachile aguachiles camaron camarones pulpo pescado zarandeado cocteles tostadas",
    "el dulce sueno": "dulce sueno cafeteria cafe coffee postres reposteria pasteles frappes malteadas bebidas",
    "pasteleria artesanal": "pasteleria pasteles pastel postres reposteria pan dulce galletas",
    "dona estela": "desayunos chilaquiles comida casera tortas guisados sopas pozole menudo"
  };

  const regionalSearchAliases = {
    "Tepic": "Tepic Nayarit",
    "Puerto Vallarta": "Puerto Vallarta Vallarta Jalisco",
    "Riviera Nayarit": "Riviera Nayarit Compostela Las Varas La Peñita de Jaltemba Rincon de Guayabitos Guayabitos Chacala Los Ayala Monteon Lo de Marcos San Pancho San Francisco Sayulita Punta de Mita Punta Mita Higuera Blanca La Cruz de Huanacaxtle Cruz de Huanacaxtle Bucerias Mezcales Mezacales Jarretaderas Nuevo Nayarit Bahia de Banderas",
    "Bahía de Banderas": "Bahia de Banderas Bucerias Mezcales Jarretaderas San Vicente San Jose del Valle San Juan de Abajo San Juan San Juen San Ignacio Valle de Banderas El Porvenir El Colomo Mezcalitos La Cruz de Huanacaxtle Punta de Mita Sayulita San Pancho Lo de Marcos"
  };

  const bahiaBanderasCities = [
    "bahia de banderas", "bucerias", "mezcales", "jarretaderas",
    "san vicente", "san jose del valle", "san juan de abajo",
    "san juan", "san ignacio", "valle de banderas", "la mision", "el porvenir",
    "el colomo", "mezcalitos", "la cruz de huanacaxtle",
    "punta de mita", "sayulita", "san pancho", "san francisco",
    "lo de marcos", "nuevo nayarit"
  ];

  const rivieraNayaritCities = [
    "compostela", "las varas", "la penita", "la penita de jaltemba",
    "rincon de guayabitos", "guayabitos", "chacala", "los ayala",
    "monteon", "lo de marcos", "san pancho", "san francisco",
    "sayulita", "punta de mita", "higuera blanca",
    "la cruz de huanacaxtle", "bucerias", "mezcales",
    "jarretaderas", "nuevo nayarit", "san ignacio"
  ];

  function matchesRestaurantSearch(restaurant, term) {
    const branch = restaurant.branch || {};
    const baseText = normalizeSearchText([
      restaurant.name,
      restaurant.description,
      restaurant.category,
      ...(restaurant.categories || []),
      branch.name,
      branch.neighborhood,
      branch.city,
      branch.state,
      branch.openingTime,
      branch.closingTime,
      ...(branch.servicePeriod || [])
    ].join(" "));
    const normalizedName = normalizeSearchText(restaurant.name);
    const normalizedCategories = (restaurant.categories || [])
      .map(normalizeSearchText);
    const aliases = [];

    normalizedCategories.forEach(category => {
      if (searchAliases[category]) aliases.push(searchAliases[category]);
    });

    Object.entries(businessAliases).forEach(([business, words]) => {
      if (normalizedName.includes(business) ||
          business.includes(normalizedName)) {
        aliases.push(words);
      }
    });

    Object.entries(regionalSearchAliases).forEach(([region, words]) => {
      const city = normalizeSearchText(branch.city);
      const state = normalizeSearchText(branch.state);
      const normalizedRegion = normalizeSearchText(region);
      const isBahiaBusiness = state === "nayarit" && bahiaBanderasCities.includes(city);
      const isRivieraBusiness = state === "nayarit" && rivieraNayaritCities.includes(city);
      if (
        city === normalizedRegion ||
        (normalizedRegion === "bahia de banderas" && isBahiaBusiness) ||
        (normalizedRegion === "riviera nayarit" && isRivieraBusiness)
      ) {
        aliases.push(words);
      }
    });

    const periods = (branch.servicePeriod || []).map(normalizeSearchText);
    if (periods.some(period => ["diurno", "dia", "manana", "desayuno"].includes(period))) {
      aliases.push("dia diurno manana temprano desayuno almuerzo");
    }
    if (periods.some(period => ["vespertino", "tarde"].includes(period))) {
      aliases.push("tarde vespertino merienda");
    }
    if (periods.some(period => ["nocturno", "noche", "cena"].includes(period))) {
      aliases.push("noche nocturno nocturna cena cenar tarde noche");
    }
    if (periods.some(period => ["madrugada", "24 horas", "24h"].includes(period))) {
      aliases.push("madrugada noche nocturno 24 horas abierto siempre");
    }

    const searchableText = normalizeSearchText(
      [baseText, ...aliases].join(" ")
    );
    const words = normalizeSearchText(term).split(" ").filter(Boolean);

    if (!words.length) return false;

    return words.every(word =>
      searchableText.split(" ").some(token =>
        token === word || token.startsWith(word) || word.startsWith(token)
      )
    );
  }

  async function searchRestaurants() {
    const term = elements.search.value.trim();

    if (!term) {
      await loadPublishedRestaurants();
      return;
    }

    if (!state.allRestaurants.length) {
      await loadPublishedRestaurants();
    }

    elements.searchButton.disabled = true;
    elements.searchButton.textContent = "BUSCANDO";

    try {
      const businessMatches = state.allRestaurants.filter(restaurant =>
        restaurantMatchesCity(restaurant, state.selectedCity) && matchesRestaurantSearch(restaurant, term)
      );

      let menuMatches = [];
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
        menuMatches = (response || []).map(row => normalizeRestaurant(row, true));
      } catch (menuSearchError) {
        console.warn("La búsqueda por platillos no respondió; se muestran coincidencias de negocios.", menuSearchError);
      }

      const displayedRestaurants = [];
      const foundIds = new Set();

      [...businessMatches, ...menuMatches.filter(restaurant => restaurantMatchesCity(restaurant, state.selectedCity))].forEach(restaurant => {
        if (restaurant.id && !foundIds.has(restaurant.id)) {
          foundIds.add(restaurant.id);
          displayedRestaurants.push(restaurant);
        }
      });

      state.selectedCategory = "";
      renderCategories();
      renderRestaurants(
        displayedRestaurants,
        "Resultados para “" + term + "”" + (state.selectedCity ? " en " + state.selectedCity : ""),
        displayedRestaurants.length + (displayedRestaurants.length === 1 ? " resultado" : " resultados")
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

    const selectedArea = selectedCityOption();
    const mapCenter = selectedArea
      ? [selectedArea.latitude, selectedArea.longitude]
      : [20.6534, -105.2253];

    if (!state.map) {
      state.map = L.map("restaurantMap", {
        scrollWheelZoom: false
      }).setView(mapCenter, selectedArea ? 14 : 10);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap"
      }).addTo(state.map);
    } else if (selectedArea) {
      state.map.setView(mapCenter, 14);
    }

    state.markers.forEach(marker => marker.remove());
    state.markers = [];

    const bounds = [];
    let restaurantMarkerCount = 0;

    if (selectedArea) {
      const areaMarker = L.marker(mapCenter).addTo(state.map);
      areaMarker.bindPopup("<strong>" + escapeHtml(selectedArea.name) + "</strong><br>Zona Barrio Food<br><span>Estamos sumando negocios a esta comunidad.</span>");
      state.markers.push(areaMarker);
      bounds.push(mapCenter);
    }

    restaurants.forEach(restaurant => {
      const branch = restaurant.branch || {};
      if (branch.latitude === null || branch.latitude === undefined ||
          branch.longitude === null || branch.longitude === undefined ||
          String(branch.latitude).trim() === "" || String(branch.longitude).trim() === "") {
        return;
      }

      const latitude = Number(branch.latitude);
      const longitude = Number(branch.longitude);

      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
          latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180 ||
          (latitude === 0 && longitude === 0)) {
        return;
      }

      // Evita que coordenadas vacías o mal capturadas alejen el mapa hasta mostrar el mundo.
      if (selectedArea &&
          (Math.abs(latitude - selectedArea.latitude) > 0.65 ||
           Math.abs(longitude - selectedArea.longitude) > 0.65)) {
        return;
      }

      const marker = L.marker([latitude, longitude]).addTo(state.map);
      const menuUrl = safeUrl(branch.menuUrl);
      const link = menuUrl
        ? '<br><a href="' + escapeHtml(menuUrl) + '" target="_self">Ver menú</a>'
        : "";

      marker.bindPopup(
        "<strong>" + escapeHtml(restaurant.name) + "</strong><br>" +
        escapeHtml([branch.address, branch.neighborhood, branch.city].filter(Boolean).join(", ")) +
        link
      );

      state.markers.push(marker);
      restaurantMarkerCount += 1;
      bounds.push([latitude, longitude]);
    });

    if (restaurantMarkerCount > 0) {
      if (selectedArea) {
        state.map.fitBounds(bounds, {
          padding: [35, 35],
          maxZoom: 14
        });
      } else {
        state.map.fitBounds(bounds, {
          padding: [35, 35],
          maxZoom: 15
        });
      }
      elements.mapCaption.textContent = "Mostrando " + restaurantMarkerCount +
        (restaurantMarkerCount === 1 ? " negocio en " : " negocios en ") +
        (selectedArea ? selectedArea.name + "." : "el directorio.");
    } else if (selectedArea) {
      state.map.setView(mapCenter, 14);
      elements.mapCaption.textContent = "Este es " + selectedArea.name + ". Todavía no hay negocios publicados aquí; pronto podrás descubrir los comercios de esta zona.";
    } else {
      state.map.setView([20.6534, -105.2253], 10);
      elements.mapCaption.textContent = "Elige una ciudad para ver su ubicación y los negocios publicados en esa zona.";
    }

    window.setTimeout(() => state.map.invalidateSize(), 250);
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
          renderRestaurants(
            state.restaurants,
            elements.resultsTitle.textContent,
            elements.resultsCount.textContent
          );
          showToast("Ubicación activada. Los negocios se ordenaron por cercanía.");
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

  let refreshInProgress = false;

  async function refreshLiveData() {
    if (refreshInProgress || !apiUrl || !apiKey || document.visibilityState === "hidden") return;
    refreshInProgress = true;
    try {
      await Promise.all([
        loadCategories(),
        loadPublishedRestaurants(),
        loadActivePromotions()
      ]);
    } catch (error) {
      console.warn("No se pudieron actualizar los datos en vivo:", error);
    } finally {
      refreshInProgress = false;
    }
  }

  function registerPwa() {
    if (!("serviceWorker" in navigator) || window.Capacitor) return;
    navigator.serviceWorker.register("./service-worker.js", { scope: "./" })
      .then(registration => registration.update())
      .catch(error => console.warn("No se pudo registrar el modo PWA:", error));
  }

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refreshLiveData();
  });

  window.addEventListener("online", refreshLiveData);

  async function init() {
    bindEvents();
    registerPwa();

    if (!apiUrl || !apiKey) {
      showToast("Falta configurar la conexión pública de Barrio Food.");
      return;
    }

    try {
      await Promise.all([
        loadCategories(),
        loadPublishedRestaurants(),
        loadActivePromotions()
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