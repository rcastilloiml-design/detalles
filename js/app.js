/* ==========================================================================
   MIL Y UN DETALLES — LÓGICA PRINCIPAL PÚBLICA + INTRO (js/app.js)
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  const {
    BRAND,
    FALLBACK_PRODUCTS,
    isConfigured,
    supabase,
    escapeHtml,
    formatPrice,
    buildWhatsAppUrl
  } = window.MYD;

  const state = {
    products: [],
    featured: [],
    activeBouquetIndex: 0,
    activeCategory: "Todos"
  };

  // Referencias del DOM
  const introReveal = document.getElementById("introReveal");
  const introVideo = document.getElementById("introVideo");
  const introSkipBtn = document.getElementById("introSkipBtn");

  const stickyNav = document.getElementById("stickyNav");
  const menuToggle = document.getElementById("menuToggle");
  const navLinks = document.getElementById("navLinks");
  const bouquetStage = document.getElementById("bouquetStage");
  const bouquetDots = document.getElementById("bouquetDots");
  const categoryFilters = document.getElementById("categoryFilters");
  const catalogGrid = document.getElementById("catalogGrid");
  const productSelect = document.getElementById("codigo_producto");
  const inquiryForm = document.getElementById("inquiryForm");
  const inquiryFeedback = document.getElementById("inquiryFeedback");
  const submitInquiryBtn = document.getElementById("submitInquiryBtn");

  // Lightbox
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxCaption = document.getElementById("lightboxCaption");
  const lightboxClose = document.getElementById("lightboxClose");

  /* ------------------------------------------------------------------------
     0. CORTINILLA DE BIENVENIDA CINEMATOGRÁFICA (PROPUESTA A)
  ------------------------------------------------------------------------ */
  function initIntroReveal() {
    if (!introReveal) return;

    const alreadySeen = document.documentElement.classList.contains("intro-seen");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isDirectAdmin = window.location.hash === "#admin";

    if (alreadySeen || reducedMotion || isDirectAdmin) {
      introReveal.classList.add("is-gone");
      return;
    }

    let closed = false;
    let fallbackTimer = null;

    document.body.style.overflow = "hidden";

    function closeIntro() {
      if (closed) return;
      closed = true;

      if (fallbackTimer) clearTimeout(fallbackTimer);

      try {
        sessionStorage.setItem("myd_intro_seen", "1");
      } catch (e) {}

      document.documentElement.classList.add("intro-seen");
      introReveal.classList.add("is-exiting");

      const adminOpen = document.getElementById("adminModal")?.classList.contains("is-open");
      if (!adminOpen) {
        document.body.style.overflow = "";
      }

      setTimeout(() => {
        introReveal.classList.add("is-gone");
        if (introVideo) {
          introVideo.pause();
        }
      }, 850);
    }

    // Botón "Saltar intro" y cierre con tecla Escape
    introSkipBtn?.addEventListener("click", closeIntro);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !closed) closeIntro();
    });

    // Seguro máximo de 4.8 s para el video de 4 s (evita bloqueos si falla autoplay)
    fallbackTimer = setTimeout(closeIntro, 4800);

    if (introVideo) {
      introVideo.muted = true;

      // Cierra suavemente apenas termina el video
      introVideo.addEventListener("ended", closeIntro, { once: true });

      // Si el archivo aún no existe o no carga, muestra el logo estático 2 s y cierra
      introVideo.addEventListener(
        "error",
        () => {
          clearTimeout(fallbackTimer);
          fallbackTimer = setTimeout(closeIntro, 2000);
        },
        { once: true }
      );

      const playPromise = introVideo.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          clearTimeout(fallbackTimer);
          fallbackTimer = setTimeout(closeIntro, 2200);
        });
      }
    }
  }

  /* ------------------------------------------------------------------------
     1. PARTÍCULAS DORADAS AMBIENTALES (CANVAS LIGERO)
  ------------------------------------------------------------------------ */
  function initGoldDust() {
    const canvas = document.getElementById("goldDust");
    if (!canvas || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const ctx = canvas.getContext("2d");
    let particles = [];
    const count = window.innerWidth < 768 ? 24 : 46;

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }

    function createParticles() {
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * canvas.width,
        y: Math.random() * canvas.height,
        r: Math.random() * 1.8 + 0.6,
        vy: -(Math.random() * 0.28 + 0.08),
        vx: (Math.random() - 0.5) * 0.16,
        alpha: Math.random() * 0.5 + 0.15
      }));
    }

    function animate() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const p of particles) {
        p.y += p.vy;
        p.x += p.vx;
        if (p.y < -10) {
          p.y = canvas.height + 10;
          p.x = Math.random() * canvas.width;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(246, 231, 190, ${p.alpha})`;
        ctx.fill();
      }
      requestAnimationFrame(animate);
    }

    resize();
    createParticles();
    animate();
    window.addEventListener("resize", () => {
      resize();
      createParticles();
    });
  }

  /* ------------------------------------------------------------------------
     2. NAVEGACIÓN FLOTANTE Y MENÚ MÓVIL
  ------------------------------------------------------------------------ */
  function initNavigation() {
    const onScroll = () => {
      if (window.scrollY > 280) {
        stickyNav.classList.add("is-visible");
      } else {
        stickyNav.classList.remove("is-visible");
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    menuToggle.addEventListener("click", () => {
      const open = navLinks.classList.toggle("is-open");
      menuToggle.classList.toggle("is-active", open);
      menuToggle.setAttribute("aria-expanded", String(open));
    });

    navLinks.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        navLinks.classList.remove("is-open");
        menuToggle.classList.remove("is-active");
        menuToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* ------------------------------------------------------------------------
     3. CARGA DEL CATÁLOGO (SUPABASE + RESPALDO AUTOMÁTICO)
  ------------------------------------------------------------------------ */
  async function loadProducts() {
    let data = null;

    if (isConfigured && supabase) {
      try {
        const response = await supabase
          .from("productos")
          .select("*")
          .eq("activo", true)
          .order("orden", { ascending: true })
          .order("created_at", { ascending: false });

        if (!response.error && Array.isArray(response.data) && response.data.length > 0) {
          data = response.data;
        }
      } catch (err) {
        console.warn("Usando catálogo local de respaldo:", err);
      }
    }

    state.products = data || FALLBACK_PRODUCTS;

    const featured = state.products.filter((p) => p.destacado_bouquet);
    state.featured = featured.length > 0 ? featured : state.products.slice(0, 3);
    state.activeBouquetIndex = Math.floor(state.featured.length / 2);

    renderBouquet();
    renderCategoryFilters();
    renderCatalog();
    populateProductSelect();
  }

  // Exponer recarga para que el Panel Admin actualice la web en vivo
  window.MYD.reloadCatalog = loadProducts;

  /* ------------------------------------------------------------------------
     4. MOTOR DEL BOUQUET RADIAL (CLIC + DESLIZAMIENTO TÁCTIL)
  ------------------------------------------------------------------------ */
  function getPetalPosition(index, activeIndex, total) {
    if (total === 1) return "center";
    if (total === 2) return index === activeIndex ? "center" : "right";

    let diff = (index - activeIndex + total) % total;
    if (diff > total / 2) diff -= total;

    if (diff === 0) return "center";
    if (diff === -1) return "left";
    if (diff === 1) return "right";
    if (diff === -2) return "far-left";
    if (diff === 2) return "far-right";
    return "hidden";
  }

  function renderBouquet() {
    if (!bouquetStage || !bouquetDots) return;
    const items = state.featured;

    bouquetStage.innerHTML = items
      .map((item, idx) => {
        const pos = getPetalPosition(idx, state.activeBouquetIndex, items.length);
        return `
          <article class="bouquet-petal" data-index="${idx}" data-position="${pos}" data-code="${escapeHtml(item.codigo)}">
            <div class="petal-frame">
              <img src="${escapeHtml(item.imagen_detalle)}" alt="${escapeHtml(item.codigo)} - ${escapeHtml(item.nombre)}" loading="eager" />
              <div class="petal-overlay">
                <span class="petal-code">${escapeHtml(item.codigo)}</span>
                <h3 class="petal-title">${escapeHtml(item.nombre)}</h3>
                <span class="petal-cta">Ver en catálogo →</span>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    bouquetDots.innerHTML = items
      .map(
        (item, idx) => `
          <button
            class="bouquet-dot ${idx === state.activeBouquetIndex ? "is-active" : ""}"
            data-target="${idx}"
            role="tab"
            aria-selected="${idx === state.activeBouquetIndex}"
          >
            ${escapeHtml(item.codigo)}
          </button>
        `
      )
      .join("");

    // Eventos en cada pétalo
    bouquetStage.querySelectorAll(".bouquet-petal").forEach((petal) => {
      petal.addEventListener("click", () => {
        const idx = Number(petal.dataset.index);
        if (idx !== state.activeBouquetIndex) {
          setBouquetActive(idx);
        } else {
          const code = petal.dataset.code;
          scrollToProductCard(code);
        }
      });
    });

    // Eventos en selectores inferiores
    bouquetDots.querySelectorAll(".bouquet-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        setBouquetActive(Number(dot.dataset.target));
      });
    });
  }

  function setBouquetActive(newIndex) {
    const total = state.featured.length;
    if (total === 0) return;

    state.activeBouquetIndex = (newIndex + total) % total;

    bouquetStage.querySelectorAll(".bouquet-petal").forEach((petal) => {
      const idx = Number(petal.dataset.index);
      petal.dataset.position = getPetalPosition(idx, state.activeBouquetIndex, total);
    });

    bouquetDots.querySelectorAll(".bouquet-dot").forEach((dot) => {
      const active = Number(dot.dataset.target) === state.activeBouquetIndex;
      dot.classList.toggle("is-active", active);
      dot.setAttribute("aria-selected", String(active));
    });
  }

  function initBouquetSwipe() {
    if (!bouquetStage) return;
    let startX = 0;

    bouquetStage.addEventListener(
      "touchstart",
      (e) => {
        startX = e.changedTouches[0].clientX;
      },
      { passive: true }
    );

    bouquetStage.addEventListener(
      "touchend",
      (e) => {
        const deltaX = e.changedTouches[0].clientX - startX;
        if (Math.abs(deltaX) > 40) {
          if (deltaX < 0) {
            setBouquetActive(state.activeBouquetIndex + 1);
          } else {
            setBouquetActive(state.activeBouquetIndex - 1);
          }
        }
      },
      { passive: true }
    );
  }

  function scrollToProductCard(code) {
    state.activeCategory = "Todos";
    renderCategoryFilters();
    renderCatalog();

    const target = document.getElementById(`prod-${code}`);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "center" });
    } else {
      document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" });
    }
  }

  /* ------------------------------------------------------------------------
     5. FILTROS Y TARJETAS DEL CATÁLOGO
  ------------------------------------------------------------------------ */
  function renderCategoryFilters() {
    if (!categoryFilters) return;
    const categories = ["Todos", ...new Set(state.products.map((p) => p.categoria || "Colección"))];

    categoryFilters.innerHTML = categories
      .map(
        (cat) => `
          <button
            class="filter-chip ${cat === state.activeCategory ? "is-active" : ""}"
            data-category="${escapeHtml(cat)}"
            role="tab"
            aria-selected="${cat === state.activeCategory}"
          >
            ${escapeHtml(cat)}
          </button>
        `
      )
      .join("");

    categoryFilters.querySelectorAll(".filter-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeCategory = btn.dataset.category;
        renderCategoryFilters();
        renderCatalog();
      });
    });
  }

  function renderCatalog() {
    if (!catalogGrid) return;

    const list =
      state.activeCategory === "Todos"
        ? state.products
        : state.products.filter((p) => (p.categoria || "Colección") === state.activeCategory);

    if (list.length === 0) {
      catalogGrid.innerHTML = `<div class="catalog-loading">Pronto incorporaremos nuevas piezas en esta categoría.</div>`;
      return;
    }

    catalogGrid.innerHTML = list
      .map((item) => {
        const specs = Array.isArray(item.especificaciones) ? item.especificaciones : [];
        const hasAmbiente = Boolean(item.imagen_ambiente && item.imagen_ambiente.trim() !== "");
        const waText = `Hola ${BRAND.contactName}, visito la web de ${BRAND.name} y me interesa reservar el modelo ${item.codigo} (${item.nombre}).`;

        return `
          <article class="product-card" id="prod-${escapeHtml(item.codigo)}">
            <div class="product-media">
              <span class="product-badge">${escapeHtml(item.etiqueta || item.categoria || "Exclusivo")}</span>
              <button class="zoom-btn" type="button" aria-label="Ampliar foto de ${escapeHtml(item.nombre)}">⤢</button>
              <img
                src="${escapeHtml(item.imagen_detalle)}"
                data-detalle="${escapeHtml(item.imagen_detalle)}"
                data-ambiente="${escapeHtml(item.imagen_ambiente || "")}"
                alt="${escapeHtml(item.codigo)} - ${escapeHtml(item.nombre)}"
                class="product-img"
                loading="lazy"
              />
              ${
                hasAmbiente
                  ? `
                <div class="view-switcher">
                  <button type="button" class="switch-btn is-active" data-view="detalle">Detalle</button>
                  <button type="button" class="switch-btn" data-view="ambiente">En Puerta</button>
                </div>`
                  : ""
              }
            </div>

            <div class="product-body">
              <span class="product-code">${escapeHtml(item.codigo)} • ${escapeHtml(item.categoria || "Exclusivo")}</span>
              <h3>${escapeHtml(item.nombre)}</h3>
              ${item.subtitulo ? `<p class="product-tagline">${escapeHtml(item.subtitulo)}</p>` : ""}

              ${
                specs.length > 0
                  ? `<ul class="specs-list">${specs.map((s) => `<li>${escapeHtml(s)}</li>`).join("")}</ul>`
                  : ""
              }

              <div class="product-footer">
                <span class="price-tag">${escapeHtml(formatPrice(item.precio))}</span>
                <div class="product-actions">
                  <button
                    type="button"
                    class="btn-gold-sm js-reserve-btn"
                    data-code="${escapeHtml(item.codigo)} - ${escapeHtml(item.nombre)}"
                  >
                    Reservar
                  </button>
                  <a
                    href="${buildWhatsAppUrl(waText)}"
                    target="_blank"
                    rel="noopener"
                    class="btn-wa-mini"
                    title="Consultar este modelo por WhatsApp"
                    aria-label="WhatsApp ${escapeHtml(item.codigo)}"
                  >
                    <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18"><path d="M12.03 2a10 10 0 0 0-8.65 15.01L2 22l5.15-1.35A10 10 0 1 0 12.03 2zm5.82 14.12c-.25.7-1.45 1.34-2 1.42-.51.08-1.15.11-1.85-.11-.43-.14-.98-.32-1.69-.63-2.98-1.29-4.92-4.29-5.07-4.49-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.59-.37.79-.37.2 0 .39.01.56.01.18.01.42-.07.66.5.25.59.84 2.05.91 2.2.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.38-.45.51-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.05 1.13 1.01 2.09 1.32 2.39 1.47.3.15.47.12.64-.08.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.72.81 2.02.96.3.15.49.22.56.34.08.13.08.73-.17 1.43z"/></svg>
                  </a>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    bindCatalogCardEvents();
  }

  function bindCatalogCardEvents() {
    catalogGrid.querySelectorAll(".product-card").forEach((card) => {
      const img = card.querySelector(".product-img");
      const title = card.querySelector("h3")?.textContent || "";
      const code = card.querySelector(".product-code")?.textContent || "";

      card.querySelectorAll(".switch-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          const view = btn.dataset.view;
          const nextSrc = view === "ambiente" ? img.dataset.ambiente : img.dataset.detalle;
          if (!nextSrc) return;

          img.src = nextSrc;
          card.querySelectorAll(".switch-btn").forEach((b) => b.classList.remove("is-active"));
          btn.classList.add("is-active");
        });
      });

      card.querySelector(".zoom-btn")?.addEventListener("click", () => {
        openLightbox(img.src, `${code} — ${title}`);
      });

      card.querySelector(".js-reserve-btn")?.addEventListener("click", (e) => {
        const value = e.currentTarget.dataset.code;
        if (productSelect) {
          productSelect.value = value;
        }
        document.getElementById("consultas")?.scrollIntoView({ behavior: "smooth" });
        setTimeout(() => document.getElementById("nombre_cliente")?.focus(), 550);
      });
    });
  }

  function populateProductSelect() {
    if (!productSelect) return;
    const currentVal = productSelect.value;

    const options = state.products
      .map((p) => {
        const label = `${p.codigo} - ${p.nombre}`;
        return `<option value="${escapeHtml(label)}">${escapeHtml(label)}</option>`;
      })
      .join("");

    productSelect.innerHTML = `
      <option value="">Selecciona un modelo...</option>
      ${options}
      <option value="Pedido Personalizado">Pedido personalizado / Varios modelos</option>
    `;

    if (currentVal) productSelect.value = currentVal;
  }

  /* ------------------------------------------------------------------------
     6. LIGHTBOX (VISOR DE FOTOS)
  ------------------------------------------------------------------------ */
  function openLightbox(src, caption) {
    lightboxImg.src = src;
    lightboxCaption.textContent = caption;
    lightbox.classList.add("is-open");
    lightbox.setAttribute("aria-hidden", "false");
  }

  function closeLightbox() {
    lightbox.classList.remove("is-open");
    lightbox.setAttribute("aria-hidden", "true");
  }

  lightboxClose?.addEventListener("click", closeLightbox);
  lightbox?.addEventListener("click", (e) => {
    if (e.target === lightbox) closeLightbox();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && lightbox?.classList.contains("is-open")) {
      closeLightbox();
    }
  });

  /* ------------------------------------------------------------------------
     7. FORMULARIO DE CONSULTAS Y PEDIDOS → SUPABASE
  ------------------------------------------------------------------------ */
  function setFeedback(el, message, type) {
    el.textContent = message;
    el.classList.remove("is-success", "is-error");
    if (type) el.classList.add(type);
  }

  inquiryForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    setFeedback(inquiryFeedback, "", null);

    const payload = {
      nombre_cliente: document.getElementById("nombre_cliente").value.trim(),
      telefono: document.getElementById("telefono").value.trim(),
      email: document.getElementById("email").value.trim() || null,
      ciudad: document.getElementById("ciudad").value.trim(),
      codigo_producto: document.getElementById("codigo_producto").value,
      cantidad: Number(document.getElementById("cantidad").value) || 1,
      mensaje: document.getElementById("mensaje").value.trim() || null
    };

    if (!payload.nombre_cliente || !payload.telefono || !payload.ciudad || !payload.codigo_producto) {
      setFeedback(
        inquiryFeedback,
        "Por favor completa los campos obligatorios marcados con *.",
        "is-error"
      );
      return;
    }

    submitInquiryBtn.disabled = true;
    submitInquiryBtn.textContent = "Registrando solicitud...";

    try {
      if (isConfigured && supabase) {
        const { error } = await supabase.from("consultas").insert([payload]);
        if (error) throw error;

        inquiryForm.reset();
        setFeedback(
          inquiryFeedback,
          `¡Gracias, ${payload.nombre_cliente}! Tu consulta quedó registrada. ${BRAND.contactName} se pondrá en contacto contigo muy pronto.`,
          "is-success"
        );
      } else {
        const waMsg = `Hola ${BRAND.contactName}, registro mi pedido desde ${BRAND.name}:\n• Nombre: ${payload.nombre_cliente}\n• Celular: ${payload.telefono}\n• Ciudad: ${payload.ciudad}\n• Producto: ${payload.codigo_producto} (Cant: ${payload.cantidad})\n• Mensaje: ${payload.mensaje || "Sin adicionales"}`;
        window.open(buildWhatsAppUrl(waMsg), "_blank", "noopener");
        setFeedback(
          inquiryFeedback,
          "Configura tus claves de Supabase en js/config.js para guardar en base de datos. Mientras tanto, abrimos tu solicitud en WhatsApp.",
          "is-success"
        );
      }
    } catch (err) {
      console.error("Error registrando consulta:", err);
      setFeedback(
        inquiryFeedback,
        "No pudimos guardar tu consulta en este momento. Por favor escríbenos directo por WhatsApp al 956 778 238.",
        "is-error"
      );
    } finally {
      submitInquiryBtn.disabled = false;
      submitInquiryBtn.textContent = "Enviar Consulta y Reservar";
    }
  });

  // Inicialización general
  initIntroReveal();
  initGoldDust();
  initNavigation();
  initBouquetSwipe();
  loadProducts();
});