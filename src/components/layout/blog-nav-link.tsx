"use client"

import { Globe } from "lucide-react"

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { contactConfig } from "@/config/contact.config"

import { ICON_NAV_ICON_CLASSES, ICON_NAV_LINK_CLASSES } from "./icon-nav-link"

/**
 * Acceso al blog institucional desde la barra superior, entre favoritos y
 * listas. Solo ícono, como sus vecinos: un texto visible rompía el ritmo de
 * la fila. El tooltip «Ir al blog» lo nombra al pasar el ratón o al tabular.
 *
 * El blog vive en el sitio corporativo: `<a>` externo en pestaña nueva, y el
 * lector de pantalla lo oye en la etiqueta. Por debajo de `md` la barra de
 * íconos no se muestra; ahí el blog sigue en el footer.
 */
export function BlogNavLink() {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <a
          href={contactConfig.blogUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Ir al blog (abre en una pestaña nueva)"
          className={ICON_NAV_LINK_CLASSES}
        >
          <Globe className={ICON_NAV_ICON_CLASSES} aria-hidden />
        </a>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        Ir al blog
      </TooltipContent>
    </Tooltip>
  )
}
