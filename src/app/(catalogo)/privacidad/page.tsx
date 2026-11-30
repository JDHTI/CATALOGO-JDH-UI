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
      <SectionHeader title={titulo} />
      <Markdown className="mt-6">{cuerpo}</Markdown>
    </CatalogoPage>
  )
}
