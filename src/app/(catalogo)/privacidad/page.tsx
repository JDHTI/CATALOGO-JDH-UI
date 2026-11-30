import type { Metadata } from "next"

import { SectionHeader } from "@/components/common/section-header"
import { Markdown } from "@/components/common/markdown"
import { CatalogoPage } from "@/components/layout/catalogo-page"
import { leerDocumento } from "@/lib/contenido"

/** El texto se edita en este archivo; la página solo lo pinta. */
const DOCUMENTO = "legal/politica-tratamiento-datos.md"

export async function generateMetadata(): Promise<Metadata> {
  const { titulo } = await leerDocumento(DOCUMENTO)
  return {
    title: titulo,
    description:
      "Cómo Juan D. Hoyos Distribuciones S.A.S. trata los datos personales (Ley 1581 de 2012) y cómo ejercer sus derechos como titular.",
  }
}

export default async function PrivacidadPage() {
  const { titulo, cuerpo } = await leerDocumento(DOCUMENTO)

  return (
    <CatalogoPage className="py-8 md:py-12">
      {/* Columna de lectura centrada: título y texto comparten el ancho de
          65ch del cuerpo (DESIGN.md §2.4), así los márgenes quedan parejos
          en vez de un bloque pegado a la izquierda del contenedor ancho. */}
      <article className="mx-auto max-w-[65ch]">
        <SectionHeader title={titulo} />
        <Markdown className="mt-6">{cuerpo}</Markdown>
      </article>
    </CatalogoPage>
  )
}
