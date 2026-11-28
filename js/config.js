/* ==========================================================================
   MIL Y UN DETALLES — CONFIGURACIÓN CENTRAL Y RESPALDO (js/config.js)
   ========================================================================== */

(function () {
  // 1. CREDENCIALES DE SUPABASE (YA CONFIGURADAS)
  const SUPABASE_URL = "https://lxmjweicqgjeuxkicsmh.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_UTQFcNxanDDV5Yz3OxZGsg_m2mgQ9pD";

  // 2. DATOS DE CONTACTO DE LA MARCA
  const BRAND = {
    name: "Mil y un Detalles",
    contactName: "Verónica Michue",
    whatsappNumber: "51956778238", // Código de país 51 + número
    storageBucket: "catalogo"
  };

  // 3. CATÁLOGO INICIAL DE RESPALDO (Por si falla la conexión a internet)
  const FALLBACK_PRODUCTS = [
    {
      id: "local-mod-01",
      codigo: "MOD-01",
      nombre: "Elegancia Dorada y Verde",
      categoria: "Navidad 2026",
      subtitulo: "Contraste sofisticado que ilumina entradas modernas con destellos dorados.",
      especificaciones: [
        "Base de malla dorada con purpurina y terciopelo verde «Feliz Navidad».",
        "Lazo voluminoso con nochebuena dorada, bayas rojas y esferas doradas.",
        "Trigo escarchado, bastón de caramelo y versión de doble caída."
      ],
      precio: null,
      etiqueta: "Doble Caída",
      imagen_detalle: "img/mod01-detalle.jpg",
      imagen_ambiente: "img/mod01-puerta.jpg",
      destacado_bouquet: true,
      activo: true,
      orden: 1
    },
    {
      id: "local-mod-02",
      codigo: "MOD-02",
      nombre: "Tradición Escocesa con Papá Noel",
      categoria: "Navidad 2026",
      subtitulo: "El encanto clásico de la Navidad con texturas escocesas y campanas doradas.",
      especificaciones: [
        "Banda continua de doble caída con malla roja brillante y cinta escocesa tartán.",
        "Doble lazo con Papá Noel de tela, botas doradas y campanas colgantes.",
        "Pino, piñas naturales, bayas escarchadas y bastones de caramelo."
      ],
      precio: null,
      etiqueta: "Doble Vista",
      imagen_detalle: "img/mod02-detalle.jpg",
      imagen_ambiente: "img/mod02-puerta.jpg",
      destacado_bouquet: true,
      activo: true,
      orden: 2
    },
    {
      id: "local-mod-03",
      codigo: "MOD-03",
      nombre: "Terciopelo Rojo Clásico con Reno",
      categoria: "Navidad 2026",
      subtitulo: "Terciopelo rojo y follaje de oro artesanal que transforman tu entrada con distinción.",
      especificaciones: [
        "Banda de terciopelo rojo con bordes dorados y cinta verde «Feliz Navidad».",
        "Reno de tela en la parte superior y lazo estructurado con esfera roja mate.",
        "Cascada de ramas doradas, piñas, bayas y bastones de caramelo."
      ],
      precio: null,
      etiqueta: "Terciopelo Premium",
      imagen_detalle: "img/mod03-detalle.jpg",
      imagen_ambiente: "img/mod03-puerta.jpg",
      destacado_bouquet: true,
      activo: true,
      orden: 3
    }
  ];

  // Verificar conexión con la librería de Supabase
  const isConfigured =
    typeof window.supabase !== "undefined" &&
    SUPABASE_URL.startsWith("https://") &&
    SUPABASE_PUBLISHABLE_KEY.length > 25;

  const supabaseClient = isConfigured
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY)
    : null;

  // Utilidades compartidas entre app.js y admin.js
  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatPrice(precio) {
    if (precio === null || precio === undefined || precio === "" || Number(precio) <= 0) {
      return "Consultar precio";
    }
    return `S/ ${Number(precio).toFixed(2)}`;
  }

  function buildWhatsAppUrl(message, customPhone) {
    const phone = customPhone || BRAND.whatsappNumber;
    return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
  }

  function normalizePeruvianPhone(rawPhone) {
    const digits = String(rawPhone || "").replace(/\D/g, "");
    if (digits.length === 9 && digits.startsWith("9")) {
      return `51${digits}`;
    }
    return digits;
  }

  window.MYD = {
    BRAND,
    FALLBACK_PRODUCTS,
    isConfigured,
    supabase: supabaseClient,
    escapeHtml,
    formatPrice,
    buildWhatsAppUrl,
    normalizePeruvianPhone,
    reloadCatalog: null
  };
})();