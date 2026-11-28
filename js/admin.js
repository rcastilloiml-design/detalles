/* ==========================================================================
   MIL Y UN DETALLES — PANEL PRIVADO DE ADMINISTRACIÓN (js/admin.js)
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  const {
    BRAND,
    isConfigured,
    supabase,
    escapeHtml,
    formatPrice,
    buildWhatsAppUrl,
    normalizePeruvianPhone
  } = window.MYD;

  // Referencias del Modal Admin
  const openAdminBtn = document.getElementById("openAdminBtn");
  const closeAdminBtn = document.getElementById("closeAdminBtn");
  const adminModal = document.getElementById("adminModal");
  const adminLogoutBtn = document.getElementById("adminLogoutBtn");

  const adminLoginView = document.getElementById("adminLoginView");
  const adminDashboard = document.getElementById("adminDashboard");
  const adminLoginForm = document.getElementById("adminLoginForm");
  const adminLoginFeedback = document.getElementById("adminLoginFeedback");

  // Pestañas
  const tabs = document.querySelectorAll(".admin-tab");
  const panels = document.querySelectorAll(".admin-panel");
  const countConsultas = document.getElementById("countConsultas");
  const countProductos = document.getElementById("countProductos");

  // Consultas
  const filterEstadoConsulta = document.getElementById("filterEstadoConsulta");
  const refreshConsultasBtn = document.getElementById("refreshConsultasBtn");
  const adminConsultasList = document.getElementById("adminConsultasList");

  // Productos
  const newProductForm = document.getElementById("newProductForm");
  const saveProductBtn = document.getElementById("saveProductBtn");
  const productFeedback = document.getElementById("productFeedback");
  const adminProductsList = document.getElementById("adminProductsList");

  let consultasCache = [];

  /* ------------------------------------------------------------------------
     1. APERTURA, CIERRE Y ACCESO POR URL (#admin)
  ------------------------------------------------------------------------ */
  async function openAdmin() {
    adminModal.classList.add("is-open");
    adminModal.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
    await syncAuthSession();
  }

  function closeAdmin() {
    adminModal.classList.remove("is-open");
    adminModal.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
    if (window.location.hash === "#admin") {
      history.replaceState(null, "", window.location.pathname);
    }
  }

  openAdminBtn?.addEventListener("click", openAdmin);
  closeAdminBtn?.addEventListener("click", closeAdmin);
  adminModal?.addEventListener("click", (e) => {
    if (e.target === adminModal) closeAdmin();
  });

  if (window.location.hash === "#admin") {
    openAdmin();
  }

  /* ------------------------------------------------------------------------
     2. AUTENTICACIÓN PRIVADA CON SUPABASE AUTH
  ------------------------------------------------------------------------ */
  async function syncAuthSession() {
    if (!isConfigured || !supabase) {
      showLoginView();
      adminLoginFeedback.textContent =
        "Primero pega tu SUPABASE_URL y SUPABASE_ANON_KEY en el archivo js/config.js.";
      adminLoginFeedback.className = "form-feedback is-error";
      return;
    }

    const { data } = await supabase.auth.getSession();
    if (data?.session) {
      showDashboardView();
      await Promise.all([fetchConsultas(), fetchAdminProducts()]);
    } else {
      showLoginView();
    }
  }

  function showLoginView() {
    adminLoginView.classList.remove("hidden");
    adminDashboard.classList.add("hidden");
    adminLogoutBtn.classList.add("hidden");
  }

  function showDashboardView() {
    adminLoginView.classList.add("hidden");
    adminDashboard.classList.remove("hidden");
    adminLogoutBtn.classList.remove("hidden");
  }

  adminLoginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    adminLoginFeedback.textContent = "";

    if (!isConfigured || !supabase) {
      adminLoginFeedback.textContent = "Configura Supabase en js/config.js antes de ingresar.";
      adminLoginFeedback.className = "form-feedback is-error";
      return;
    }

    const email = document.getElementById("adminEmail").value.trim();
    const password = document.getElementById("adminPassword").value;

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      adminLoginFeedback.textContent = "Credenciales incorrectas o usuario no autorizado.";
      adminLoginFeedback.className = "form-feedback is-error";
      return;
    }

    adminLoginForm.reset();
    await syncAuthSession();
  });

  adminLogoutBtn?.addEventListener("click", async () => {
    if (supabase) await supabase.auth.signOut();
    showLoginView();
  });

  // Cambio de pestañas dentro del panel
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const target = tab.dataset.tab;
      tabs.forEach((t) => t.classList.toggle("is-active", t === tab));
      panels.forEach((p) => p.classList.toggle("is-active", p.id === `tab-${target}`));
    });
  });

  /* ------------------------------------------------------------------------
     3. GESTIÓN DE CONSULTAS Y PEDIDOS DE VISITANTES
  ------------------------------------------------------------------------ */
  async function fetchConsultas() {
    adminConsultasList.innerHTML = `<p class="admin-intro">Cargando consultas...</p>`;

    const { data, error } = await supabase
      .from("consultas")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      adminConsultasList.innerHTML = `<p class="form-feedback is-error">Error al cargar consultas: ${escapeHtml(error.message)}</p>`;
      return;
    }

    consultasCache = data || [];
    countConsultas.textContent = String(consultasCache.length);
    renderConsultas();
  }

  function renderConsultas() {
    const estadoFiltro = filterEstadoConsulta.value;
    const list =
      estadoFiltro === "Todos"
        ? consultasCache
        : consultasCache.filter((c) => c.estado === estadoFiltro);

    if (list.length === 0) {
      adminConsultasList.innerHTML = `<p class="admin-intro">No hay consultas en este estado todavía.</p>`;
      return;
    }

    adminConsultasList.innerHTML = list
      .map((c) => {
        const fecha = new Date(c.created_at).toLocaleString("es-PE", {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit"
        });
        const clientWa = normalizePeruvianPhone(c.telefono);
        const replyText = `Hola ${c.nombre_cliente}, te saludamos de ${BRAND.name}. Recibimos tu consulta sobre ${c.codigo_producto || "nuestro catálogo"} (Cant: ${c.cantidad || 1}).`;

        return `
          <article class="admin-item" data-id="${escapeHtml(c.id)}">
            <div class="admin-item-head">
              <span class="admin-item-title">${escapeHtml(c.nombre_cliente)} — ${escapeHtml(c.codigo_producto || "Consulta general")} (x${escapeHtml(c.cantidad || 1)})</span>
              <span class="status-badge status-${escapeHtml(c.estado)}">${escapeHtml(c.estado)}</span>
            </div>

            <div class="admin-item-meta">
              <span>📞 ${escapeHtml(c.telefono)}</span>
              ${c.email ? `<span>✉️ ${escapeHtml(c.email)}</span>` : ""}
              <span>📍 ${escapeHtml(c.ciudad || "Sin ciudad")}</span>
              <span>🕒 ${escapeHtml(fecha)}</span>
            </div>

            ${c.mensaje ? `<div class="admin-item-msg">${escapeHtml(c.mensaje)}</div>` : ""}

            <div class="admin-item-actions">
              <select class="js-status-select" data-id="${escapeHtml(c.id)}" aria-label="Cambiar estado">
                ${["Nuevo", "Contactado", "Confirmado", "Entregado", "Cancelado"]
                  .map(
                    (st) =>
                      `<option value="${st}" ${c.estado === st ? "selected" : ""}>${st}</option>`
                  )
                  .join("")}
              </select>

              <a
                href="${buildWhatsAppUrl(replyText, clientWa)}"
                target="_blank"
                rel="noopener"
                class="btn-ghost"
              >
                Responder por WhatsApp
              </a>

              <button type="button" class="btn-danger-sm js-delete-consulta" data-id="${escapeHtml(c.id)}">
                Eliminar
              </button>
            </div>
          </article>
        `;
      })
      .join("");

    // Actualizar estado
    adminConsultasList.querySelectorAll(".js-status-select").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const id = sel.dataset.id;
        const estado = sel.value;
        const { error } = await supabase.from("consultas").update({ estado }).eq("id", id);
        if (!error) await fetchConsultas();
      });
    });

    // Eliminar consulta
    adminConsultasList.querySelectorAll(".js-delete-consulta").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm("¿Eliminar este registro de consulta permanentemente?")) return;
        const { error } = await supabase.from("consultas").delete().eq("id", btn.dataset.id);
        if (!error) await fetchConsultas();
      });
    });
  }

  filterEstadoConsulta?.addEventListener("change", renderConsultas);
  refreshConsultasBtn?.addEventListener("click", fetchConsultas);

  /* ------------------------------------------------------------------------
     4. GESTIÓN ESCALABLE DEL CATÁLOGO (SUBIR FOTOS Y AGREGAR PRODUCTOS)
  ------------------------------------------------------------------------ */
  async function uploadCatalogImage(file, codePrefix) {
    const ext = file.name.split(".").pop().toLowerCase() || "jpg";
    const safeCode = codePrefix.toLowerCase().replace(/[^a-z0-9-_]/g, "");
    const filePath = `${safeCode}-${Date.now()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from(BRAND.storageBucket)
      .upload(filePath, file, { cacheControl: "3600", upsert: false });

    if (uploadError) throw uploadError;

    const { data } = supabase.storage.from(BRAND.storageBucket).getPublicUrl(filePath);
    return data.publicUrl;
  }

  newProductForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    productFeedback.textContent = "";

    const codigo = document.getElementById("prodCodigo").value.trim().toUpperCase();
    const nombre = document.getElementById("prodNombre").value.trim();
    const categoria = document.getElementById("prodCategoria").value.trim() || "Colección";
    const etiqueta = document.getElementById("prodEtiqueta").value.trim() || "Edición Exclusiva";
    const precioRaw = document.getElementById("prodPrecio").value.trim();
    const orden = Number(document.getElementById("prodOrden").value) || 10;
    const subtitulo = document.getElementById("prodSubtitulo").value.trim() || null;
    const specsRaw = document.getElementById("prodSpecs").value.trim();
    const destacado_bouquet = document.getElementById("prodDestacado").checked;

    const detalleFile = document.getElementById("prodImgDetalleFile").files[0];
    const ambienteFile = document.getElementById("prodImgAmbienteFile").files[0];

    if (!codigo || !nombre || !detalleFile) {
      productFeedback.textContent = "Completa el código, el nombre y la foto principal.";
      productFeedback.className = "form-feedback is-error";
      return;
    }

    saveProductBtn.disabled = true;
    saveProductBtn.textContent = "Subiendo fotos y publicando...";

    try {
      const imagen_detalle = await uploadCatalogImage(detalleFile, `${codigo}-det`);
      const imagen_ambiente = ambienteFile
        ? await uploadCatalogImage(ambienteFile, `${codigo}-amb`)
        : null;

      const especificaciones = specsRaw
        ? specsRaw
            .split("\n")
            .map((line) => line.trim())
            .filter(Boolean)
        : [];

      const { error } = await supabase.from("productos").insert([
        {
          codigo,
          nombre,
          categoria,
          etiqueta,
          precio: precioRaw !== "" ? Number(precioRaw) : null,
          orden,
          subtitulo,
          especificaciones,
          imagen_detalle,
          imagen_ambiente,
          destacado_bouquet,
          activo: true
        }
      ]);

      if (error) throw error;

      newProductForm.reset();
      productFeedback.textContent = `¡Producto ${codigo} publicado correctamente en la web!`;
      productFeedback.className = "form-feedback is-success";

      await fetchAdminProducts();
      if (typeof window.MYD.reloadCatalog === "function") {
        await window.MYD.reloadCatalog();
      }
    } catch (err) {
      console.error("Error creando producto:", err);
      productFeedback.textContent = `No se pudo guardar: ${err.message || "verifica que el código no esté repetido."}`;
      productFeedback.className = "form-feedback is-error";
    } finally {
      saveProductBtn.disabled = false;
      saveProductBtn.textContent = "Publicar Producto en la Web";
    }
  });

  async function fetchAdminProducts() {
    adminProductsList.innerHTML = `<p class="admin-intro">Cargando catálogo...</p>`;

    const { data, error } = await supabase
      .from("productos")
      .select("*")
      .order("orden", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      adminProductsList.innerHTML = `<p class="form-feedback is-error">Error al cargar productos.</p>`;
      return;
    }

    const products = data || [];
    countProductos.textContent = String(products.length);

    adminProductsList.innerHTML = products
      .map(
        (p) => `
          <article class="admin-item">
            <div class="admin-item-head">
              <span class="admin-item-title">${escapeHtml(p.codigo)} — ${escapeHtml(p.nombre)}</span>
              <span class="status-badge ${p.activo ? "status-Confirmado" : "status-Cancelado"}">
                ${p.activo ? "Visible" : "Oculto"}
              </span>
            </div>
            <div class="admin-item-meta">
              <span>Campaña: ${escapeHtml(p.categoria)}</span>
              <span>Precio: ${escapeHtml(formatPrice(p.precio))}</span>
              <span>Bouquet portada: ${p.destacado_bouquet ? "Sí ✦" : "No"}</span>
            </div>
            <div class="admin-item-actions">
              <button
                type="button"
                class="btn-ghost js-toggle-bouquet"
                data-id="${escapeHtml(p.id)}"
                data-next="${!p.destacado_bouquet}"
              >
                ${p.destacado_bouquet ? "Quitar del Bouquet" : "Destacar en Bouquet"}
              </button>
              <button
                type="button"
                class="btn-ghost js-toggle-active"
                data-id="${escapeHtml(p.id)}"
                data-next="${!p.activo}"
              >
                ${p.activo ? "Ocultar de la web" : "Mostrar en la web"}
              </button>
              <button type="button" class="btn-danger-sm js-delete-prod" data-id="${escapeHtml(p.id)}">
                Eliminar
              </button>
            </div>
          </article>
        `
      )
      .join("");

    // Destacar o quitar del Bouquet
    adminProductsList.querySelectorAll(".js-toggle-bouquet").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const nextVal = btn.dataset.next === "true";
        const { error: err } = await supabase
          .from("productos")
          .update({ destacado_bouquet: nextVal })
          .eq("id", btn.dataset.id);
        if (!err) {
          await fetchAdminProducts();
          await window.MYD.reloadCatalog?.();
        }
      });
    });

    // Ocultar o mostrar en catálogo público
    adminProductsList.querySelectorAll(".js-toggle-active").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const nextVal = btn.dataset.next === "true";
        const { error: err } = await supabase
          .from("productos")
          .update({ activo: nextVal })
          .eq("id", btn.dataset.id);
        if (!err) {
          await fetchAdminProducts();
          await window.MYD.reloadCatalog?.();
        }
      });
    });

    // Eliminar producto
    adminProductsList.querySelectorAll(".js-delete-prod").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm("¿Seguro que deseas eliminar este producto del catálogo?")) return;
        const { error: err } = await supabase.from("productos").delete().eq("id", btn.dataset.id);
        if (!err) {
          await fetchAdminProducts();
          await window.MYD.reloadCatalog?.();
        }
      });
    });
  }
});