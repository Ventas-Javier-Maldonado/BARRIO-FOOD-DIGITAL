(() => {
  "use strict";
  const repartoUrl = "https://ventasrodrigomaldonado-ux.github.io/BARRIO-FOOD-REPARTO/";
  for (const id of ["deliveryOpenLink", "deliveryOpenMobile"]) {
    const link = document.getElementById(id);
    if (!link) continue;
    link.href = repartoUrl;
    link.addEventListener("click", event => {
      event.preventDefault();
      window.location.assign(repartoUrl);
    });
  }
})();
