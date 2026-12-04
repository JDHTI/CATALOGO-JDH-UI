"use client"

import * as React from "react"
import Autoplay from "embla-carousel-autoplay"
import Image from "next/image"
import { motion, useReducedMotion } from "motion/react"

import {
  Carousel,
  type CarouselApi,
  CarouselContent,
  CarouselItem,
} from "@/components/ui/carousel"
import { cn } from "@/lib/utils"

import { TEXTO_HERO_POR_DEFECTO } from "../placements"
import type { AlineacionTexto, PiezaHero } from "../types"

/**
 * Primer slide del homepage: la fotografía ocupa la mitad del viewport
 * restante bajo el chrome (`(100svh - --catalogo-chrome-height) / 2`).
 *
 * **El copy vuelve a ser TEXTO.** Hasta ahora iba horneado en el arte y el
 * componente no ponía nada encima. Eso tenía dos costos que la pieza actual
 * hizo evidentes: la errata («a nuestro clientes») solo se corregía
 * reexportando la imagen, y en móvil el recorte `object-cover` se comía
 * justamente la columna izquierda donde vivía el mensaje, así que la portada
 * se quedaba muda en el dispositivo mayoritario. Con el texto en el DOM se
 * corrige desplegando, se reflowea por breakpoint, lo lee un lector de
 * pantalla y lo indexa el buscador.
 *
 * En desktop, titular y texto escalan desde la referencia de 1920px:
 * 84px (4.375vw) y 30px (1.5625vw), con topes en rem para conservar
 * legibilidad y respetar el tamaño de fuente del navegador. El escalado
 * comienza por debajo de 1920px, sin mantener letras grandes en laptops.
 *
 * El `h1` es el único de la página —el resto de las secciones abre en `h2`— y
 * ahora sí es visible. Las FOTOS pasan a ser decorativas (`alt=""`): su
 * mensaje ya está escrito al lado.
 *
 * Las piezas ROTAN. Vienen de `site/hero/` en el bucket, las resuelve la ruta
 * en el servidor (ver `../server/queries.ts`) y llegan ya verificadas como
 * prop, así que la primera viaja en el HTML y sigue siendo el LCP. Se publican
 * todas las de `HERO_SLUGS` que estén subidas; con una sola, el carrusel se
 * queda quieto y no se dibujan los dots.
 *
 * El arte tiene que venir **sin tipografía** — ver `../placements.ts`.
 *
 * ENCUADRE: desde `md` todas van centradas —la caja es apaisada y el recorte
 * solo quita arriba y abajo—, pero en móvil cada pieza trae el suyo
 * (`encuadreMovil`, en `../placements.ts`). Las del bucket son de escritorio
 * (16:9) y en un viewport angosto `object-cover` deja ver apenas un tercio del
 * master a lo ancho: dónde tiene que caer ese tercio depende de dónde compuso
 * el motivo cada fotografía, y no hay un valor que sirva para las dos.
 *
 * **Sin respaldo local.** Si no hay pieza subida queda la banda negra del
 * propio `section` con el copy encima: legible, del mismo alto y sin imagen
 * rota. Por eso el fondo es `--color-ink` y no `--color-surface` — el texto es
 * blanco, y sobre el lienzo claro del tema día desaparecería.
 */

/**
 * Alto del hero: la MITAD del viewport que queda bajo el chrome sticky, para
 * que la primera vista ya asome las categorías debajo en vez de ser solo
 * fotografía. El `max()` con 20rem evita que en una pantalla baja (laptop
 * apaisado, móvil horizontal) la banda quede más corta que el copy.
 *
 * La clase va en cada SLIDE
 * y no en un ancestro porque el envoltorio con `overflow-hidden` de `Carousel`
 * no acepta clases — la altura tiene que subir desde los hijos. El `min-h` de
 * la `section` la repite para que la banda conserve su alto cuando no hay
 * ninguna pieza subida y no existe ningún slide.
 *
 * Se escriben las dos LITERALES a propósito: Tailwind escanea el fuente en
 * busca de clases completas y una compuesta (`min-${ALTO_SLIDE}`) no genera
 * CSS.
 */
/**
 * MÓVIL: el slide mide el 75% del alto de la pieza vertical (`home-mobile-N`,
 * 390×844 → 390×633) en vez de la mitad del viewport. Con `object-cover` y
 * `object-top` el recorte, si lo hay, cae en la parte INFERIOR de la foto. Para
 * cambiar el alto, tocar el segundo número (más bajo = más corto).
 * DESKTOP (`md`+): la mitad del viewport, como arriba.
 *
 * El alto mínimo solo aplica desde `md` o si no hay ninguna pieza (banda
 * negra): en móvil con piezas, un mínimo así dejaría una franja negra bajo la
 * foto.
 */
const ALTO_SLIDE =
  "aspect-[390/633] md:aspect-auto md:h-[max(20rem,calc((100svh-var(--catalogo-chrome-height))/2))]"
const ALTO_MINIMO =
  "md:min-h-[max(20rem,calc((100svh-var(--catalogo-chrome-height))/2))]"
const ALTO_MINIMO_SIN_PIEZAS =
  "min-h-[max(20rem,calc((100svh-var(--catalogo-chrome-height))/2))]"

/** Cada cuánto cambia la pieza. Mismo criterio que los banners: es una
 *  fotografía institucional, no un carrusel de navegación, y un cambio rápido
 *  se lee como parpadeo. */
const AUTOPLAY_MS = 7000

/** `stopOnInteraction: false` para que pasar el cursor PAUSE y salir REANUDE,
 *  en vez de detener la rotación para siempre (el default). Mismo ajuste y
 *  mismo motivo que en `promo-banner.tsx`. */
const AUTOPLAY_OPCIONES = {
  delay: AUTOPLAY_MS,
  stopOnInteraction: false,
  stopOnMouseEnter: true,
} as const

/**
 * Cómo se acomoda el copy según `alineacion`, SOLO desde `md` (en móvil va
 * siempre arriba a la izquierda). Cada entrada lleva sus clases COMPLETAS y
 * literales para que Tailwind las genere.
 *  - `velo`: el degradado de legibilidad, SOLO detrás del texto. Se apaga
 *    (`to-transparent`) donde termina la columna del copy —el titular mide
 *    `20ch` desde un margen de `5vw`, ~45% del ancho en desktop—, así el resto
 *    de la fotografía queda sin oscurecer. Antes barría hasta el borde opuesto
 *    con 85%→45% y apagaba la foto entera. En `center` es una elipse alrededor
 *    del bloque en vez de un velo plano a pantalla completa.
 *  - `bloque`: `text-align` del contenedor.
 *  - `item`: empuja el titular y la bajada (que tienen `max-w`) al lado
 *    correspondiente.
 */
const ESTILO_ALINEACION: Record<
  AlineacionTexto,
  { velo: string; bloque: string; item: string }
> = {
  left: {
    velo: "md:bg-gradient-to-r md:from-black/65 md:via-black/35 md:via-30% md:to-transparent md:to-55%",
    bloque: "md:text-left",
    item: "",
  },
  center: {
    velo: "md:bg-radial md:from-black/50 md:via-black/25 md:via-35% md:to-transparent md:to-65%",
    bloque: "md:text-center",
    item: "md:mx-auto",
  },
  right: {
    velo: "md:bg-gradient-to-l md:from-black/65 md:via-black/35 md:via-30% md:to-transparent md:to-55%",
    bloque: "md:text-right",
    item: "md:ml-auto",
  },
}

export function HeroSection({ imagenes }: { imagenes: PiezaHero[] }) {
  const [api, setApi] = React.useState<CarouselApi>()
  const [current, setCurrent] = React.useState(0)

  /** Una sola instancia del plugin para toda la vida del componente: crearla
   *  en el JSX la reconstruía en cada render —y este re-renderiza en cada
   *  cambio de pieza, por `current`—, dejando el temporizador a merced de
   *  cuándo vuelve a pintar React en vez del `delay`. */
  const autoplay = React.useMemo(() => Autoplay(AUTOPLAY_OPCIONES), [])

  /** `prefers-reduced-motion` (DESIGN.md, WCAG 2.2 AA): con la preferencia
   *  activa no se monta el plugin y las piezas solo cambian con los dots. */
  const reduce = useReducedMotion()
  const plugins = React.useMemo(
    () => (reduce ? [] : [autoplay]),
    [reduce, autoplay]
  )

  React.useEffect(() => {
    if (!api) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sincroniza estado local contra la API imperativa de embla al montar; ver .claude/ARCHITECTURE.md 2026-07-22.
    setCurrent(api.selectedScrollSnap())
    api.on("select", () => setCurrent(api.selectedScrollSnap()))
    api.on("reInit", () => setCurrent(api.selectedScrollSnap()))
  }, [api])

  // La pieza activa manda el copy y su alineación. Sin piezas (banda negra) se
  // usa el copy por defecto, alineado a la izquierda.
  const activa = imagenes[current] ?? imagenes[0]
  const texto = activa?.texto ?? TEXTO_HERO_POR_DEFECTO
  const estilo = ESTILO_ALINEACION[activa?.alineacion ?? "left"]

  return (
    <section
      className={cn(
        "relative isolate w-full overflow-hidden bg-[var(--color-ink)]",
        ALTO_MINIMO,
        imagenes.length === 0 && ALTO_MINIMO_SIN_PIEZAS
      )}
    >
      {imagenes.length > 0 ? (
        <Carousel
          setApi={setApi}
          opts={{ loop: true, align: "center" }}
          plugins={plugins}
          aria-label="Fotografías de JDH Distribuciones"
        >
          {/* `ml-0`/`pl-0` anulan el gutter de 16px del primitivo: entre dos
              piezas full-bleed esa franja se vería como una rendija clara. */}
          <CarouselContent className="ml-0">
            {imagenes.map((imagen, i) => (
              <CarouselItem
                key={imagen.slug}
                className={cn("relative basis-full pl-0", ALTO_SLIDE)}
              >
                {imagen.movil ? (
                  // Pieza vertical propia de móvil: se muestra bajo `md` y la
                  // de escritorio queda oculta, como en `promo-banner.tsx`.
                  <Image
                    src={imagen.movil.url}
                    alt=""
                    fill
                    priority={i === 0}
                    sizes="100vw"
                    // `object-top`: si hay recorte, cae abajo.
                    className="object-cover object-top md:hidden"
                  />
                ) : null}
                <Image
                  src={imagen.url}
                  alt=""
                  fill
                  // Solo la primera se ve sin esperar a la rotación, y es el
                  // LCP de la portada.
                  priority={i === 0}
                  sizes="100vw"
                  // Sin pieza de móvil, el encuadre lo trae cada pieza
                  // (`placements.ts`): en un viewport angosto solo se ve un
                  // tercio del master.
                  className={cn(
                    "object-cover md:object-center",
                    imagen.movil ? "hidden md:block" : imagen.encuadreMovil
                  )}
                />
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
      ) : null}

      {/* Velo de legibilidad. Cambia de EJE con el breakpoint porque el texto
          también lo hace: en móvil el copy va ABAJO, a la izquierda, así que el
          velo sube desde el borde inferior; desde `md` barre hacia el lado de
          la `alineacion`, que es donde el arte deja el aire. En ambos casos
          se apaga donde termina el texto: la mitad superior de la foto en
          móvil queda limpia. */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-black/70 via-black/35 via-25% to-transparent to-50%",
          estilo.velo
        )}
      />

      {/* `pointer-events-none` en el bloque de texto: encima va el arrastre del
          carrusel, y una capa a pantalla completa lo tragaría entero. En móvil
          se ancla al borde inferior de la foto, por encima de los dots. */}
      <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-end pb-[var(--space-12)] md:justify-center md:pb-0">
        {/* Se sale del `--container-wide` del resto de la página A PROPÓSITO:
            el hero es la única sección full-bleed y el arte original apoyaba
            el copy a ~5% del borde. Metido en el contenedor arrancaba a 13.75%
            en un monitor de 1920 y el titular se leía pequeño y desplazado.

            La escala va a ~2/3 de la que tenía con el hero a pantalla
            completa: con la mitad de alto, titular y texto tienen que caber
            sin tocar los dots.

            El copy cambia con la pieza activa (`texto`) y se alinea según su
            `alineacion`. `key` reinicia el fundido en cada cambio de pieza. */}
        <motion.div
          key={activa?.slug ?? "base"}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5 }}
          className={cn("w-full px-6 md:px-[5vw]", estilo.bloque)}
        >
          <h1
            className={cn(
              "max-w-[20ch] text-[2rem] leading-[0.95] font-bold tracking-[-0.02em] text-[var(--color-on-ink)] sm:text-[2.5rem] md:text-[min(4vw,3.5rem)] lg:text-[clamp(2.25rem,2.9vw,3.5rem)]",
              estilo.item
            )}
          >
            {texto.titulo}
          </h1>
          <p
            className={cn(
              "mt-[var(--space-4)] max-w-[40ch] text-base leading-[1.5] text-[var(--color-on-ink)] md:text-[min(1.6vw,1.25rem)] lg:text-[clamp(1rem,1.05vw,1.25rem)]",
              estilo.item
            )}
          >
            {texto.bajada}
            {texto.bajadaEnfasis ? (
              <>
                {" "}
                <strong className="font-bold">{texto.bajadaEnfasis}</strong>
              </>
            ) : null}
          </p>
        </motion.div>
      </div>

      {/* Los dots son el único control, como en los banners: con dos piezas
          unas flechas pesan más en pantalla que el cambio que disparan. */}
      {imagenes.length > 1 ? (
        <div
          className="absolute inset-x-0 bottom-[var(--space-8)] z-30 flex items-center justify-center gap-2"
          aria-label="Seleccionar fotografía"
        >
          {imagenes.map((imagen, i) => (
            <button
              key={imagen.slug}
              type="button"
              aria-label={`Fotografía ${i + 1} de ${imagenes.length}`}
              aria-pressed={i === current}
              onClick={() => api?.scrollTo(i)}
              className={cn(
                "h-1.5 rounded-full transition-all duration-[var(--duration-base)] focus-visible:ring-2 focus-visible:ring-[var(--color-on-ink)] focus-visible:outline-none",
                i === current
                  ? "w-5 bg-[var(--color-on-ink)]"
                  : "w-1.5 bg-[var(--overlay-on-dark-64)] hover:bg-[var(--color-on-ink)]"
              )}
            />
          ))}
        </div>
      ) : null}
    </section>
  )
}
