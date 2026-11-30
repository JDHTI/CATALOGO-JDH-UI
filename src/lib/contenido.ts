import "server-only"

import { readFile } from "node:fs/promises"
import path from "node:path"
import { cache } from "react"

/**
 * Contenido editorial en Markdown (`contenido/` en la raíz del repo): textos
 * institucionales que cambia gente que no programa — política de datos, y
 * mañana términos o preguntas frecuentes. Editar el `.md` y desplegar es todo
 * el trámite; ver `contenido/README.md`.
 *
 * Se lee con `fs` en el SERVIDOR. Las páginas que lo usan son estáticas, así
 * que la lectura ocurre en `next build` y el texto queda dentro del HTML: en
 * la imagen Docker (standalone, sin código fuente) el `.md` ya no hace falta.
 * Si una de esas páginas pasara a ser dinámica, habría que sumar `contenido/`
 * a `outputFileTracingIncludes` en `next.config.ts`.
 */
const RAIZ_CONTENIDO = path.join(process.cwd(), "contenido")

export interface DocumentoMarkdown {
  /** Texto del único `# Título` del archivo: `<h1>` de la página y `<title>`. */
  titulo: string
  /** El resto del Markdown, sin la línea del título. */
  cuerpo: string
}

/**
 * `ruta` es relativa a `contenido/` y siempre un literal del código (nunca
 * entrada del usuario). `cache` evita leer dos veces el mismo archivo cuando
 * `generateMetadata` y la página lo piden en el mismo render.
 */
export const leerDocumento = cache(
  async (ruta: string): Promise<DocumentoMarkdown> => {
    const texto = (await readFile(path.join(RAIZ_CONTENIDO, ruta), "utf8"))
      // Editores de Windows (Bloc de notas, Word → .md) dejan BOM y CRLF.
      .replace(/^﻿/, "")
      .replace(/\r\n/g, "\n")

    const titulo = texto.match(/^#\s+(.+)$/m)
    if (!titulo) {
      throw new Error(
        `contenido/${ruta}: falta el título. La primera línea debe ser "# Título del documento".`
      )
    }

    return {
      titulo: titulo[1].trim(),
      cuerpo: texto.replace(titulo[0], "").trim(),
    }
  }
)
