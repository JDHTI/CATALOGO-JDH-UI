/**
 * Los HUECOS de imagen del homepage y el slug que ocupa cada uno en el
 * bucket. Es el único archivo que hay que tocar para añadir o quitar un
 * banner; el arte de un hueco existente se cambia SUBIENDO el archivo, sin
 * pasar por aquí:
 *
 *     pnpm site-images:upload -- --categoria=banners --slug=home-1-desktop --archivo=./pieza.png
 *
 * (el comando vive en el repo del API, `jdh-catalogo-api`.)
 *
 * Los slugs siguen la convención del backend: nombran el PLACEMENT, no la
 * campaña — `home-desktop-1`, no `blackfriday-2026`. Los de abajo son los que
 * de verdad están en el bucket, verificados uno por uno con `HEAD`; el formato
 * va ANTES del índice (`home-desktop-1`, no `home-1-desktop`).
 */

import type { Route } from "next"

import type { AlineacionTexto, TextoHero } from "./types"

/**
 * Las piezas del hero, EN ORDEN DE ROTACIÓN: se publican TODAS las que estén
 * subidas y el hero las alterna solo. Antes era una lista de candidatos y se
 * publicaba solo la primera que existiera; ahora el hueco es un carrusel, así
 * que un slug que falte se omite en vez de tapar a los siguientes.
 *
 * El texto del hero **ya no está horneado en el arte**: lo pone el componente
 * (`components/hero-section.tsx`) y es el mismo sobre las dos piezas. Por eso
 * el arte que va aquí tiene que venir SIN tipografía — si no, se leerían dos
 * mensajes superpuestos.
 *
 * `home-desktop` (la pieza vieja, con el copy quemado) queda FUERA de la lista
 * a propósito: sigue en el bucket pero ya no se publica.
 *
 * Cada pieza trae su versión de móvil (`home-mobile-N`, vertical 390×844): en
 * `<md` se muestra esa en vez de recortar la de escritorio. Las de escritorio
 * miden 1920×458 (4,2:1).
 */
export const PIEZAS_HERO: PiezaHeroDeclarada[] = [
  {
    slug: "home-desktop-1",
    movil: "home-mobile-1",
    alineacion: "left",
    // Sin `texto`: usa TEXTO_HERO_POR_DEFECTO (el mensaje institucional).
  },
  {
    slug: "home-desktop-2",
    movil: "home-mobile-2",
    alineacion: "right",
    // Texto de muestra para el canal institucional / HoReCa. Reemplazar por el
    // aprobado por mercadeo.
    texto: {
      titulo: "Abastece tu restaurante u hotel sin complicaciones,",
      bajada:
        "Pedidos en línea, entregas puntuales y un portafolio completo para el canal institucional,",
      bajadaEnfasis: "todo en un solo lugar.",
    },
  },
  {
    slug: "home-desktop-3",
    movil: "home-mobile-3",
    alineacion: "left",
    // Texto de muestra (HoReCa). Reemplazar por el aprobado por mercadeo.
    texto: {
      titulo: "Todo para la cocina de tu negocio,",
      bajada:
        "Alimentos, menaje, aseo y desechables para cocinas profesionales,",
      bajadaEnfasis: "con más de 30 años de respaldo.",
    },
  },
]

/**
 * Copy que usa una pieza que no declara `texto`, y el de la banda negra cuando
 * no hay ninguna pieza subida.
 */
export const TEXTO_HERO_POR_DEFECTO: TextoHero = {
  titulo: "Acompañar en todo momento a nuestros clientes,",
  bajada: "Y garantizar un servicio con los mejores estándares,",
  bajadaEnfasis: "ha sido y será nuestra mayor promesa.",
}

/** Una pieza del hero tal como se declara aquí, antes de resolverla contra el
 *  bucket. La resuelta (`PiezaHero` en `types.ts`) le añade la URL. */
export interface PiezaHeroDeclarada {
  /** Slug en `site/hero/`. Nombra el placement, no la campaña. */
  slug: string
  /**
   * Slug de la pieza vertical de móvil (`<md`) en `site/hero/`. Si está
   * subida, en móvil se muestra ella y la de escritorio queda oculta. Si falta,
   * se recorta la de escritorio con `encuadreMovil`.
   */
  movil?: string
  /**
   * Respaldo cuando NO hay pieza de móvil: `object-position` de la pieza de
   * escritorio en `<md`, como clase de Tailwind. En un viewport angosto
   * `object-cover` deja ver apenas un tercio del master a lo ancho, y dónde
   * cae ese tercio depende de dónde compuso el motivo cada fotografía.
   */
  encuadreMovil?: string
  /**
   * Alineación del texto sobre esta pieza, desde `md` (en móvil el copy va
   * siempre abajo, a la izquierda). Por defecto `"left"`. Debe coincidir con
   * dónde dejó aire el arte: `"right"` para una pieza con el motivo a la
   * izquierda, `"center"` para una con el centro libre.
   */
  alineacion?: AlineacionTexto
  /** Copy de esta pieza. Por defecto, `TEXTO_HERO_POR_DEFECTO`. */
  texto?: TextoHero
}

/** Un hueco publicitario: dos archivos, uno por formato. */
export interface PlacementBanner {
  /** El placement sin sufijo de formato. Identifica el hueco. */
  id: string
  /** Slug de la pieza ancha (≥768px). Obligatoria. */
  escritorio: string
  /**
   * Slug de la pieza de móvil (<768px). Opcional: sin ella la ancha se
   * recorta al centro, aceptable para un fondo pero no para texto horneado.
   */
  movil?: string
  /**
   * Texto alternativo. Si el arte lleva texto horneado, TRANSCRÍBELO aquí: es
   * lo único que un lector de pantalla recibe de la pieza. Cambiarlo SÍ
   * requiere despliegue — ver `types.ts`.
   */
  alt: string
  /**
   * A dónde lleva el clic sobre el banner. Por defecto el listado del catálogo
   * (`RUTA_CATALOGO`). Admite cualquier ruta interna, p. ej. una categoría
   * (`/productos?categoria=…`) o `/promociones`.
   */
  href?: Route
}

/** Destino por defecto del clic en un banner: el catálogo completo. */
export const RUTA_CATALOGO: Route = "/productos"

/**
 * Los dos huecos publicitarios del homepage, en el orden en que rotan.
 *
 * Un hueco cuyo archivo de escritorio no esté subido se OMITE (no se dibuja
 * un recuadro vacío), así que declarar aquí un banner futuro no rompe nada:
 * aparece solo cuando existe su pieza.
 */
export const PLACEMENTS_BANNER: PlacementBanner[] = [
  {
    id: "home-1",
    escritorio: "home-desktop-1",
    movil: "home-mobile-1",
    alt: "Insumos que impulsan tu cocina. Calidad y rendimiento en cada presentación para hoteles, restaurantes y cafeterías. Explorar catálogo.",
    href: RUTA_CATALOGO,
  },
  {
    id: "home-2",
    escritorio: "home-desktop-2",
    movil: "home-mobile-2",
    alt: "Inspira tu menú con los mejores ingredientes. Soluciones culinarias que potencian el sabor de todas tus preparaciones. Explorar catálogo.",
    href: RUTA_CATALOGO,
  },
]
