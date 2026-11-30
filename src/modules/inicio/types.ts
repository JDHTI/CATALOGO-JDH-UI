/**
 * Imágenes editables del homepage: las que mercadeo cambia subiendo un
 * archivo al bucket, sin desplegar. Salen de dos carpetas —`site/hero/` y
 * `site/banners/`— y la UI arma sus URLs por convención, sin API de por medio
 * (ver `src/lib/site-assets.ts`).
 *
 * Aquí solo viven los tipos de DOMINIO. Los placements concretos —qué slug
 * ocupa cada hueco— se declaran en `placements.ts`.
 */

import type { Route } from "next"

/** Una pieza ya resuelta: existe en el bucket y tiene URL servible. */
export interface ImagenSitio {
  /** Slug del placement (`home-1-desktop`). Identidad estable de la pieza. */
  slug: string
  /** URL pública absoluta, servible por `next/image`. */
  url: string
}

/**
 * Una pieza del hero ya resuelta: la declaración de `placements.ts` más la URL
 * del bucket. Lleva su propio encuadre de móvil porque cada fotografía compuso
 * el motivo en un sitio distinto y en un viewport angosto solo se ve un tercio
 * del master — ver `PiezaHeroDeclarada`.
 */
export interface PiezaHero extends ImagenSitio {
  /** Pieza vertical propia de móvil (`<md`), si está subida; si no, `null`. */
  movil: ImagenSitio | null
  /** Respaldo sin pieza de móvil: clase de `object-position` en `<md`. */
  encuadreMovil?: string
  /** Hacia dónde se alinea el texto sobre esta pieza (desde `md`). */
  alineacion: AlineacionTexto
  /** Titular y bajada que se muestran cuando esta pieza está activa. */
  texto: TextoHero
}

/** Alineación horizontal del bloque de texto del hero, desde `md`. */
export type AlineacionTexto = "left" | "center" | "right"

/**
 * El copy de una pieza del hero. Vive en el código (`placements.ts`) por la
 * misma razón que el `alt` de los banners: sin API no hay metadato que viaje
 * con la imagen, así que cambiarlo requiere desplegar.
 */
export interface TextoHero {
  /** Titular (`h1`). Termina en coma si la bajada lo continúa. */
  titulo: string
  /** Bajada, en texto normal. */
  bajada: string
  /** Cierre de la bajada, en negrita. Opcional. */
  bajadaEnfasis?: string
}

/**
 * Un logo del tablero de marcas, del manifiesto `brands/manifest.json` del
 * bucket. `slug` es el del ARCHIVO del logo y `nombre` se deriva de él (alt
 * del logo); ninguno de los dos identifica una marca del catálogo.
 */
export interface LogoMarca {
  slug: string
  nombre: string
  /** URL inmutable (lleva hash): cacheable sin límite. */
  logo: string
  /**
   * La marca del catálogo a la que enlaza el logo (`/marcas/[slug]`). Solo
   * existe si el API la cruzó; sin ella el logo se pinta sin enlace.
   */
  marca?: { slug: string; nombre: string }
}

/**
 * Una pieza publicitaria del homepage. `escritorio` es obligatoria (es la que
 * se recorta si falta la otra) y `movil` opcional — misma regla que ya
 * documenta `docs/brand/imagenes.md`.
 */
export interface BannerSitio {
  /** El placement, sin el sufijo de formato (`home-1`). */
  id: string
  escritorio: ImagenSitio
  movil: ImagenSitio | null
  /**
   * Qué anuncia la pieza. **Vive en el código** (`placements.ts`), no en el
   * bucket: sin API no hay metadato que acompañe al objeto. Es la costura
   * incómoda de este diseño — cambiar el arte no requiere desplegar, pero
   * cambiar su texto alternativo sí.
   */
  alt: string
  /**
   * Destino del clic sobre la pieza (ruta interna). Viene de `placements.ts`,
   * por defecto el catálogo.
   */
  href: Route
}
