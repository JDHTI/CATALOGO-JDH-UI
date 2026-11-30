import * as React from "react"
import ReactMarkdown, { type Components } from "react-markdown"
import remarkGfm from "remark-gfm"

import { cn } from "@/lib/utils"

/**
 * Renderiza Markdown con la tipografía de DESIGN.md (§2.4 cuerpo y títulos,
 * §4.4 enlaces), sin `@tailwindcss/typography`: cada elemento se mapea a sus
 * clases aquí, con los mismos tokens que el resto de la app, y el tema oscuro
 * sale gratis de las variables semánticas.
 *
 * Server Component: `react-markdown` no usa hooks, así que el HTML sale del
 * servidor y no viaja ningún parser al navegador.
 *
 * El HTML crudo dentro del `.md` se IGNORA (no hay `rehype-raw`). Así nadie
 * puede colar un `<script>` ni romper el layout editando el contenido, y la
 * sintaxis que hay que aprender se reduce a Markdown. `remark-gfm` suma
 * tablas, listas de tareas y enlaces automáticos (un correo o una URL escritos
 * tal cual ya quedan clicables).
 */
export function Markdown({
  children,
  className,
}: {
  children: string
  className?: string
}) {
  return (
    <div className={cn("max-w-[65ch] text-base leading-relaxed", className)}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={componentes}>
        {children}
      </ReactMarkdown>
    </div>
  )
}

/** Texto plano de un nodo React, para derivar el `id` de un título. */
function textoPlano(nodo: React.ReactNode): string {
  if (typeof nodo === "string" || typeof nodo === "number") return String(nodo)
  if (Array.isArray(nodo)) return nodo.map(textoPlano).join("")
  if (React.isValidElement<{ children?: React.ReactNode }>(nodo)) {
    return textoPlano(nodo.props.children)
  }
  return ""
}

/**
 * `## 9. Derechos de los titulares` → `#9-derechos-de-los-titulares`, para
 * poder enlazar una sección concreta (p. ej. desde un correo al titular).
 */
function anclaDe(nodo: React.ReactNode): string {
  return textoPlano(nodo)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
}

// Compensa el chrome pegado arriba al saltar a un ancla (mismo cálculo que
// `#contacto` en el footer).
const ANCLA = "scroll-mt-[calc(var(--catalogo-chrome-height)+1rem)]"

const componentes: Components = {
  // El `<h1>` lo pone la página (también va al `<title>`); si el cuerpo trae
  // otro, se degrada a `<h2>` para no tener dos títulos de página.
  h1: ({ node: _node, children, ...props }) => (
    <h2
      id={anclaDe(children)}
      className={cn("mt-12 text-xl font-bold tracking-tight", ANCLA)}
      {...props}
    >
      {children}
    </h2>
  ),
  h2: ({ node: _node, children, ...props }) => (
    <h2
      id={anclaDe(children)}
      className={cn(
        "mt-12 border-t border-border pt-8 text-xl font-bold tracking-tight text-balance first:mt-0 first:border-t-0 first:pt-0",
        ANCLA
      )}
      {...props}
    >
      {children}
    </h2>
  ),
  h3: ({ node: _node, children, ...props }) => (
    <h3
      id={anclaDe(children)}
      className={cn("mt-8 text-lg font-bold text-balance", ANCLA)}
      {...props}
    >
      {children}
    </h3>
  ),
  h4: ({ node: _node, ...props }) => (
    <h4 className="mt-6 text-base font-medium" {...props} />
  ),
  p: ({ node: _node, ...props }) => <p className="mt-4" {...props} />,
  ul: ({ node: _node, ...props }) => (
    <ul
      className="mt-4 list-disc space-y-2 pl-6 marker:text-muted-foreground [&_ol]:mt-2 [&_ul]:mt-2"
      {...props}
    />
  ),
  ol: ({ node: _node, ...props }) => (
    <ol
      className="mt-4 list-decimal space-y-2 pl-6 marker:text-muted-foreground [&_ol]:mt-2 [&_ul]:mt-2"
      {...props}
    />
  ),
  li: ({ node: _node, ...props }) => <li className="pl-1" {...props} />,
  // DESIGN.md §2.4: el énfasis es peso, nunca color, subrayado ni cursiva.
  strong: ({ node: _node, ...props }) => (
    <strong className="font-bold" {...props} />
  ),
  a: ({ node: _node, href, children, ...props }) => {
    const externo = href?.startsWith("http")
    return (
      <a
        href={href}
        className="break-words underline decoration-1 underline-offset-2 transition-[text-decoration-thickness] hover:decoration-2"
        {...(externo ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        {...props}
      >
        {children}
        {externo ? (
          <span className="sr-only"> (abre en una pestaña nueva)</span>
        ) : null}
      </a>
    )
  },
  blockquote: ({ node: _node, ...props }) => (
    <blockquote
      className="mt-4 border-l-2 border-[var(--color-border-strong)] pl-4 text-muted-foreground"
      {...props}
    />
  ),
  hr: ({ node: _node, ...props }) => (
    <hr className="my-8 border-border" {...props} />
  ),
  // En móvil la tabla hace scroll dentro de su caja, no la página entera.
  table: ({ node: _node, ...props }) => (
    <div className="mt-4 overflow-x-auto">
      <table className="w-full border-collapse text-sm" {...props} />
    </div>
  ),
  th: ({ node: _node, ...props }) => (
    <th
      className="border border-border bg-muted px-3 py-2 text-left font-medium"
      {...props}
    />
  ),
  td: ({ node: _node, ...props }) => (
    // `min-w` evita que una fecha (31-05-2017) se parta en sus guiones; si la
    // tabla no cabe, scrollea dentro de su caja.
    <td
      className="min-w-[10ch] border border-border px-3 py-2 align-top"
      {...props}
    />
  ),
}
