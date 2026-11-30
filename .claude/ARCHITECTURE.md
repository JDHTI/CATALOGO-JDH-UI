# ARCHITECTURE.md

Registro vivo de decisiones y cambios arquitectónicos de Catálogo JDH. A diferencia de `DESIGN.md` (sistema visual) y `CLAUDE.md` (guía operativa para agentes), este documento existe para responder **por qué** el proyecto está estructurado como está — no qué hace el código (eso se lee en el código) sino qué alternativas se descartaron y qué se rompería si se revierte la decisión.

## Cuándo añadir una entrada

Añade una entrada cuando un cambio:

- introduce o retira una dependencia estructural (framework, librería de datos, sistema de auth, ORM, etc.);
- cambia una convención transversal (estructura de carpetas, patrón de fetching, estrategia de caché, autenticación, despliegue);
- se desvía deliberadamente de una recomendación por defecto (de Next.js, de una librería, de DESIGN.md) y esa desviación no es obvia leyendo el código.

No documentes aquí bugs puntuales, cambios de UI sin impacto estructural, ni nada que ya se explique solo con `git log`/`git blame`.

**Formato de entrada:**

```markdown
## YYYY-MM-DD — Título corto en imperativo

**Contexto:** qué problema o pregunta motivó esto.
**Decisión:** qué se hizo, y qué alternativas se consideraron.
**Consecuencias:** qué implica hacia adelante (para quién, en qué casos, qué queda pendiente).
```

Las entradas nuevas van **al final** (orden cronológico ascendente) para que el historial se lea como una narrativa.

---

## Stack vigente (resumen, no fuente de verdad — ver entradas para el detalle)

| Área               | Elección                                                              |
| ------------------ | --------------------------------------------------------------------- |
| Framework          | Next.js 16 (App Router, Turbopack por defecto)                        |
| Lenguaje           | TypeScript estricto                                                   |
| Gestor de paquetes | pnpm                                                                  |
| Estilos            | Tailwind CSS v4 (config CSS-first, sin `tailwind.config.js`)          |
| Componentes UI     | shadcn/ui (base Radix, preset `radix-nova`, color base `neutral`)     |
| Sistema de diseño  | `DESIGN.md` (monocromo corporativo JDH) — fuente de verdad visual     |
| Datos / caché      | TanStack Query (patrón SSR-safe para App Router)                      |
| Tablas             | TanStack Table (vía `components/data/data-table.tsx`)                 |
| Tema claro/oscuro  | next-themes, activado por clase `.dark`                               |
| Validación         | Zod                                                                   |
| Notificaciones     | Sonner (vía `components/ui/sonner.tsx`)                               |
| Animación          | Motion + Lenis                                                        |
| Skeletons          | boneyard-js (huesos capturados del DOM real)                          |
| Formato            | Prettier + `prettier-plugin-tailwindcss`                              |
| Auth               | Better Auth 1.6.25 — Entra ID (personal JDH) + email/clave (clientes) |

---

## 2026-08-19 — Adoptar `INTRANET-JDH-UI` como base del proyecto

**Contexto:** el repositorio era un scaffold pelado de `create-next-app`. Ya existía un proyecto hermano (`INTRANET-JDH-UI`) con un sistema de diseño implementado, un catálogo de componentes fiel a `DESIGN.md`, y una arquitectura de módulos verticales probada. Construir el catálogo desde cero habría significado re-derivar todo eso y arriesgar dos dialectos visuales distintos para la misma marca.

**Decisión:** portar la base completa del proyecto hermano en vez de reimplementarla:

- **Diseño:** `.claude/DESIGN.md` y el `src/app/globals.css` que lo implementa (primitivos → semántica → remapeo sobre los tokens de shadcn), Centrale Sans en `.woff2`, logos e iconos PWA generados, escala de z-index por `data-slot`.
- **Componentes:** el catálogo `Jdh*` completo (`components/{common,layout,navigation,forms,cards,data,modals,motion,icons}`) más `components/ui/` de shadcn, sin modificaciones — así un cambio en el sistema de diseño se puede aplicar en los dos proyectos con el mismo diff.
- **Estructura:** capa de rutas delgada + módulos verticales dirigidos por registro (`src/modules/` + `src/config/modules.ts`), misma convención y mismo contrato (`src/modules/README.md`).
- **Infraestructura:** `typedRoutes`, ESLint con el patrón `^_`, Prettier con el plugin de Tailwind, `pnpm`, TanStack Query/Table, Zod, Motion + Lenis, boneyard-js.

Se descartó lo que es exclusivo de la intranet: módulos de negocio (noticias, directorio, vacaciones…), la integración con Strapi, Microsoft Graph (fotos de empleado), notificaciones y el flujo de onboarding.

**Consecuencias:** los dos proyectos comparten dialecto, así que moverse entre ellos no cuesta re-aprender nada, pero también quedan **acoplados por copia**: una mejora en un componente `Jdh*` no se propaga sola. Si esa divergencia empieza a doler, el siguiente paso natural es extraer `components/` + `globals.css` a un paquete compartido — no se hizo ahora porque un monorepo para dos consumidores es más ceremonia que beneficio.

`better-auth` quedó **fijado a `1.6.25`** (sin `^`): la 1.7.0 cambió los tipos de `mapProfileToUser` / `BetterAuthOptions` y rompe la inferencia de `additionalFields` con el patrón `satisfies BetterAuthOptions` que usan los dos proyectos. Al subir de versión hay que hacerlo en ambos y a la vez.

## 2026-08-19 — Un solo árbol de rutas para catálogo público y de clientes; el precio es la única costura

**Contexto:** el producto tiene tres frentes: catálogo **público**, ingreso de **clientes** y **panel de administración**. Los dos primeros comparten estructura: la diferencia real es de dónde salen los precios (lista pública vs. lista negociada) y algunas preferencias de visualización.

**Decisión:** un único route group `(catalogo)` sirve a ambas audiencias — mismas rutas, mismo shell, mismos componentes. La audiencia se resuelve **una vez por request** en `src/lib/precios/getPriceContext()`, que lee la sesión y devuelve un `PriceContext` (`audiencia`, `clienteId`, `listaPrecioId`, `mostrarIva`). Ese contexto se pasa **explícitamente** como argumento a cada query del módulo; ninguna query lee la sesión por su cuenta.

Alternativas descartadas:

- **Dos route groups** (`(publico)` y `(clientes)`) con rutas espejo: duplicaría todo el mantenimiento del catálogo (y sus metadatos y su SEO) para variar un número.
- **Que cada query lea la sesión**: hace la query impura respecto a la audiencia, imposible de cachear por lista, y convierte "olvidé comprobar la sesión" en una fuga de precios negociados a la superficie pública.
- **Resolver el precio en el cliente**: expondría la lista completa en el payload.

**Consecuencias:**

- La regla dura del proyecto: **una query de catálogo recibe `PriceContext`, nunca lo deduce**. `priceCacheKey()` da la clave estable para `cacheTag()` y para las query keys de TanStack Query, de modo que el precio público y el de cada lista no se contaminen entre sí.
- Que un componente sepa la audiencia es aceptable solo para **copy** (ver `CatalogoView`), no para estructura. Si algún día la estructura divergiera de verdad, eso justifica dos vistas, no un `if`.
- **Coste real y ya visible:** `/` y `/productos` salen del build como rutas **dinámicas** (`ƒ`), no prerenderizadas, porque `getPriceContext()` lee la sesión (y por tanto cookies) en todo request, incluido el anónimo. Para un catálogo público con aspiraciones de SEO eso es un problema de rendimiento a resolver: la salida natural es partir la página en un shell estático + un límite de Suspense que resuelva solo el precio, o servir la variante pública desde una ruta cacheada y la del cliente desde una dinámica. Queda pendiente y merecerá su propia entrada.
- `PROTECTED_PREFIXES` en `src/proxy.ts` es la lista de lo privado; añadir una página pública no requiere tocar ese archivo, añadir un área privada sí.

## 2026-08-19 — Auth con dos proveedores: Entra ID para personal, email/clave para clientes

**Contexto:** la intranet usa Better Auth + Microsoft Entra ID single-tenant, lo que funciona porque todos sus usuarios están en el tenant de JDH. Los **clientes** del catálogo son externos: no tienen cuenta corporativa, así que Entra no puede ser su vía de ingreso.

**Decisión:** un solo Better Auth con dos proveedores. `socialProviders.microsoft` (Entra, single-tenant, App Roles → `roles`) para asesores y administradores; `emailAndPassword` para cuentas de cliente. Una sola pantalla `/ingreso` presenta ambas: el formulario de cliente como acción primaria y "Soy personal JDH" como secundaria (DESIGN.md §4.3 — un solo botón primario por bloque de decisión).

`emailAndPassword.disableSignUp: true` a propósito: la cuenta de un cliente la crea el panel de administración, que es lo único capaz de vincularla a su `clienteId` en el ERP. Un auto-registro no puede verificar que quien se inscribe sea realmente ese cliente, y de esa vinculación dependen los precios negociados.

El RBAC añade un rol `anonimo` que **no** viene de ningún proveedor de identidad: es el conjunto de permisos que se usa cuando `getCurrentUser()` devuelve `null` (`ANONYMOUS_PERMISSIONS`). Por eso las superficies que sirven a anónimos deben usar `getEffectivePermissions()` y no `user?.permissions ?? []`, que ocultaría el catálogo por falta de sesión.

**Consecuencias:**

- El error de credenciales es deliberadamente genérico: no distingue "no existe" de "contraseña incorrecta", para no ofrecer un oráculo de enumeración de cuentas.
- **Pendiente, no implementado:** el flujo por el que un admin crea la cuenta de un cliente y le asigna `clienteId`/`listaPrecioId` (hoy son `additionalFields` con `input: false`, escribibles solo vía `internalAdapter.updateUser`), y la recuperación de contraseña para clientes (requiere decidir el envío de correo). Sin esos dos, ningún cliente puede ingresar todavía.
- `src/proxy.ts` es **público-primero**, el inverso del de la intranet. Es la decisión correcta para una vitrina, pero significa que un área privada nueva **no** queda protegida por defecto: hay que añadirla a `PROTECTED_PREFIXES`. El chequeo autoritativo sigue siendo `requirePermissions` en el layout o la Server Action.
- La infraestructura de datos aún no está definida: `DATABASE_URL` es un placeholder sintácticamente válido para que `next dev`/`next build` arranquen (Better Auth construye su `Pool` al importar el módulo, pero no conecta hasta la primera lectura de sesión). Ninguna sesión funciona de verdad hasta que exista Postgres y se corra `pnpm auth:migrate`.

## 2026-08-26 — Consumir productos reales de jdh-catalogo-api desde el cliente, con mock conmutable por env

**Contexto:** el backend del catálogo (`jdh-catalogo-api`, NestJS en `http://localhost:8080/api/v1`) empieza a exponer productos y proveedores. El catálogo es SOLO referencia visual para vendedores y clientes — sin venta, sin carrito y sin precios (llegarán después). El contrato es provisional: los nombres de campos pueden ajustarse cuando el backend cierre sus módulos, y `imagenUrl` (bucket S3) será `null` para muchos productos al inicio. El listado necesita búsqueda, filtro por proveedor y paginación interactivas.

**Decisión:** el módulo `catalogo` consume el API público **desde el cliente** con TanStack Query (`hooks/use-productos.ts`), no vía `server/queries.ts`: los endpoints son públicos (sin sesión — `backend-fetch.ts` sería incorrecto porque fuerza identidad) y la interactividad búsqueda/filtro/página se beneficia del caché por query key y `keepPreviousData`. La frontera con el API vive en dos capas para absorber renombres: `schemas/api.ts` valida el DTO con zod (tolerante: nullish, ids coercionados) y lo mapea a los tipos de dominio de `types.ts`; `api/client.ts` es el único lugar que conoce URLs, `NEXT_PUBLIC_API_URL` y el formato de error NestJS. Un mock local (`mock/productos.mock.ts`) replica la semántica confirmada del contrato (search sobre nombre/sku/marca, `supplierId`, `{ data, meta }`) y se conmuta con `NEXT_PUBLIC_CATALOGO_MOCK=1`; pasa por los MISMOS mappers que el cliente real. El estado del listado (q/proveedor/pagina) vive en la URL, así el buscador del header (`/productos?q=…`) cae en el mismo mecanismo. Los precios NO existen en estos tipos ni en la UI: las cards y el detalle dejan el slot comentado, y cuando el backend los defina entrarán por el mapper + `PriceContext`, nunca improvisados en componentes. Alternativas descartadas: fetch en Server Components (perdería el caché interactivo y la página ya es dinámica por la sesión) y mantener el dataset visual anterior (se retiró junto con sus filtros decorativos).

**Consecuencias:**

- Un rename de campos del backend se ajusta SOLO en `schemas/api.ts`; componentes y hooks no ven DTOs.
- `next.config.ts` permite imágenes remotas de cualquier host HTTPS de forma temporal; hay que restringirlo al dominio real del bucket S3 cuando exista.
- El detalle de producto se resuelve en cliente: el `<title>` de `/productos/[id]` es genérico. Si el catálogo necesita SEO real por producto, habrá que mover esa lectura a servidor (con `generateMetadata`) — merecerá su propia entrada.
- Apagar el mock es poner `NEXT_PUBLIC_CATALOGO_MOCK=0` (o quitarla); es una variable de build, no de runtime.

> **Superada el 2026-08-26 por la entrada siguiente:** el mock y su variable de entorno se eliminaron por completo, y la clasificación por categorías se reemplazó por proveedor + marca.

## 2026-08-26 — Eliminar todo dato de producto inventado y clasificar solo por proveedor y marca

**Contexto:** el catálogo arrastraba tres generaciones de datos falsos: el mock del módulo `catalogo` (recién añadido, con su switch por env), un dataset de marketing en `modules/inicio` con productos que tenían **precio y botón de carrito**, y una lista de 10 **categorías inventadas** en `src/config/search.config.ts` que alimentaba el buscador del header, la barra de navegación, los banners del listado y la grilla del homepage. Ninguna categoría existía en los datos reales: el backend tiene las columnas pero sin datos, y `/productos?categoria=…` nunca fue un filtro real — todos esos enlaces eran destinos muertos. El backend confirmó además la escala real (~9.000 productos, hasta 645 proveedores) y que los ids son enteros.

**Decisión:** los únicos ejes de clasificación son **proveedor** (`supplierId`) y **marca** (`brandId`, tabla propia en el backend, `GET /brands?supplierId=`); las categorías desaparecen de la UI hasta que existan datos. Se borraron `mock/productos.mock.ts`, `mock/inicio.mock.ts`, `search.config.ts`, `category-dropdown.tsx`, `categories-section.tsx`, `modules/inicio/types.ts` y las cards de marketing `components/cards/product-card.tsx` + `product-detail-modal.tsx` (eran el único sitio con precio y "Añadir al carrito"). El API es ahora la única fuente de productos: sin `NEXT_PUBLIC_CATALOGO_MOCK`, sin datos de relleno. Consecuencias por superficie:

- **Panel de filtros** (`catalog-filters.tsx`): dos ejes, selección única cada uno (el API acepta un id por eje), con **búsqueda local** y tope de 50 filas renderizadas — una lista de 645 radios no es usable ni barata en DOM. Las marcas se acotan al proveedor elegido, y cambiar de proveedor limpia la marca (puede no existir en el nuevo).
- **Buscador del header**: perdió el segmento de categoría; solo transporta el término a `/productos?q=`.
- **Barra de navegación inferior**: se alimenta de `GET /brands` (las 6 marcas con más referencias). Se eligió marca sobre proveedor porque es el eje con el que un comprador reconoce el portafolio de un vistazo.
- **Banners del listado**: se quedaron como pieza visual y perdieron su CTA, en vez de inventarles un destino.
- **Homepage**: las cuatro secciones que dependían del mock ahora piden sus datos al API **desde el cliente**, lo que mantiene `/` estática y sin depender de que el API esté arriba en build.

**Sobre los estados vacíos** — el error que corrigió esta entrada: la primera versión OCULTABA cada sección de la homepage sin datos. Con el backend en base vacía eso borró todo el cuerpo de la página y se leyó, correctamente, como una página averiada. Ahora cada sección **conserva su encabezado** y muestra un `SectionEmpty` con altura parecida a la grilla que sustituye, distinguiendo "aún no hay datos publicados" de "no pudimos cargar" (`section-empty.tsx`). La regla general: en la homepage, la ausencia de datos es un estado que se comunica, no una sección que desaparece; en `/productos`, donde el usuario fue a buscar productos, el error es explícito y con reintento.

**Consecuencias:**

- Sin backend arriba no hay catálogo que mostrar, a propósito. Es el comportamiento pedido: antes que un dato inventado, un estado vacío honesto.
- El eje marca degrada solo: si `/brands` responde 404, `useMarcas` lo marca `noImplementado`, la UI oculta ese eje y **nunca envía `brandId`** — así un backend sin ese filtro no recibe un param que podría rechazar con 400.
- `logoDeMarca` en `brands-section.tsx` mapea el nombre real de la marca a los logos de `public/photos/marcas/` por slug; si no hay asset, la celda es tipográfica. Los logos son assets, no datos: la sección nunca depende de que exista el archivo.
- **Verificado contra el servicio vivo** (base vacía): la UI emite `?page=1&limit=12&search=…&supplierId=…&brandId=…` tal cual, y el detalle resuelve el 404 tanto de un id inexistente como de uno malformado. `pnpm build` deja `/` y `/productos` estáticas.
- **Error de hidratación en `/productos` (resuelto).** `MainNav` y el panel de filtros comparten la query de marcas, y la hidratación diferida del `Suspense` ocurre cuando esa query ya resolvió: el cliente pintaba el estado con datos donde el SSR había puesto el esqueleto. Primero se dejó pasar por ser solo de `next dev`, pero un error rojo en cada carga es ruido que tapa problemas reales, así que `catalog-filters.tsx` fuerza el estado de carga en el primer render del cliente con `useMontado()` (`useSyncExternalStore`, no un `useEffect` con `setState` — lo prohíbe `react-hooks/set-state-in-effect`). Cuesta un fotograma de esqueleto y deja la consola limpia. Ojo si alguna vez el layout comparte otra query con contenido dentro de ese `Suspense`: reaparecería el mismo patrón.
- **Los nombres comerciales llegan del ERP en MAYÚSCULAS SOSTENIDAS y con forma jurídica** ("LOCERIA COLOMBIANA S.A.", "ACO UNILEVER"); el backend guarda el texto crudo del datawarehouse a propósito. `formatNombreComercial()` en `src/lib/format.ts` los presenta en capitalización de título preservando siglas ("S.A.", "S.A.S.") y nombres que empiezan por dígito ("3M"), y no toca un texto que ya venga bien capitalizado. Es SOLO presentación: el dominio conserva el valor crudo, que es contra lo que se casan los logos de marca y lo que se filtra localmente. Por lo mismo se retiró el `uppercase` del eyebrow de marca en la card, el detalle y el placeholder de imagen: sobre un nombre que ya viene en alta y puede traer forma jurídica, forzarlo otra vez lo hace ilegible.
- **Slots de logo y grillas fantasma (2026-08-26, tras revisión del usuario).** Habrá logos almacenados para marcas y proveedores, así que `Proveedor`/`Marca` declaran `logoUrl` (pedido al backend, aún no publicado; `nullish` en el schema para que las respuestas actuales sigan validando). `LogoComercial` es el único punto que resuelve una imagen de entidad, con tres respaldos: `logoUrl` → asset local por slug en `public/photos/marcas/` → monograma de iniciales. La caja mide lo mismo en los tres casos, así que la página no cambia de layout cuando los logos empiecen a llegar. Y el estado sin datos dejó de ser un cartel: cada sección dibuja su GRILLA FANTASMA con esos mismos slots, porque con la base vacía la homepage se veía rota — ver la cabecera de `section-empty.tsx`, que guarda las tres iteraciones de este problema. Dos detalles que solo se vieron mirando la página: el truco hairline de `gap-px` sobre fondo gris deja un bloque gris cuando la última fila queda incompleta (ahora cada celda dibuja sus líneas con `box-shadow`), y el monograma reducía "3M" a "3" (un nombre de ≤3 caracteres se muestra entero).
- **Gotcha de Next 16 con las imágenes locales:** `images.dangerouslyAllowLocalIP` es `false` por defecto y `/_next/image` rechaza con 400 `"url" parameter is not allowed` cualquier host local ANTES de evaluar `remotePatterns` — un patrón correcto para `localhost` no basta. Como el MinIO de desarrollo vive en `localhost:9000`, sin habilitarlo no carga ni un logo ni una foto en local. Se habilita solo fuera de producción, con `ALLOW_LOCAL_IMAGE_HOSTS=1` como salida para probar un build de producción contra el MinIO local. Verificado: con la opción activa, el bucket correcto pasa y tanto un bucket ajeno como otro puerto local siguen rechazados.
- Rate limit del API: 100 req/60s por IP. Cada carga de `/productos` hace 4 llamadas (productos, proveedores, marcas globales del nav y marcas del proveedor); los ejes se cachean 5 minutos en TanStack Query para no repetirlas.

## 2026-08-26 — Buscador del header como combobox con sugerencias, y altura del chrome medida en runtime

**Contexto:** el buscador del header solo transportaba el término a `/productos?q=`: había que enviar la búsqueda, esperar la página completa y recién ahí ver si el producto existía. Con ~9.000 referencias cuyos nombres vienen del ERP ("ARROZ DIANA X 500G"), acertar el término a la primera es improbable, y cada intento fallido costaba una navegación entera. En paralelo, la franja de contacto y el label de "Mi cuenta" seguían presentes en móvil, y la barra del menú mostraba el texto de "Menú" pero recortaba a solo-icono los dos accesos que sí necesitan leerse ("Explorar catálogo", "Promociones") — el reparto inverso al que ya se había validado en `dev`.

**Decisión:**

- **El buscador es un combobox ARIA**, no un input con submit. `ProductSearchBar` mantiene el input, el debounce (220ms), el índice activo del teclado y el ciclo de apertura/cierre; el panel de sugerencias vive en el módulo (`modules/catalogo/components/busqueda-sugerencias.tsx`) y es **presentacional**. La query (`useBusquedaProductos`) se dispara desde el layout porque el combobox necesita el número de opciones para acotar las flechas — pasarla al módulo obligaría a devolver ese conteo hacia arriba por callback. El módulo aporta lo que es suyo: cómo se identifica un producto de un vistazo y a dónde navega.
- **Dos caminos deliberados y no redundantes:** el panel resuelve "quiero ESTE producto" (navega al detalle) y el submit resuelve "quiero VER lo que hay" (navega al listado con `?q=`, conservando proveedor y marca). Por eso el panel **siempre** termina en un enlace al catálogo completo, incluso cuando no hay sugerencias.
- **La búsqueda del header es por nombre de producto.** Es el único eje que un comprador tiene en la cabeza al escribir; proveedor y marca siguen siendo cosa del panel de filtros. Se descartó filtrar client-side los resultados que el backend devuelve por sku o marca: dejaría el panel vacío en casos válidos y desalinearía el conteo de "ver todo". Cuando el API exponga un modo de búsqueda acotado, el cambio es un param en `listarProductos`.
- **`--catalogo-chrome-height` se mide en runtime**, no se escribe por breakpoint. `CatalogoChrome` observa con un `ResizeObserver` el alto real de `AppHeader` + `MainNav` y le suma la franja de contacto solo cuando de verdad ocupa espacio (`md`+). El header pasa de dos filas en móvil a una desde `lg`, así que ningún número a mano puede ser correcto en todos los anchos: el valor de `globals.css` queda solo como fallback pre-hidratación.
- **Reparto del chrome en móvil** (recuperado del estado de `dev`): la franja aviso + contacto no se muestra bajo `md` (`hidden md:block`, sin desmontar para no tirar los motion values); "Mi cuenta" queda en solo-icono bajo `sm`; y en la barra del menú el label que se sacrifica es el de "Menú" — es el trigger más reconocible por su icono — para que "Explorar catálogo" y "Promociones" lleven texto completo siempre. Los tres quedan equidistantes con un único `justify-evenly`, sin divisores, y desde `lg` la columna de marcas absorbe el sobrante y devuelve el layout de escritorio.

**Concurrencia y caché — el buscador es el endpoint más caliente de la tienda.** Se dispara mientras se teclea, en todas las rutas del catálogo, y con el escenario objetivo (~500 visitantes simultáneos) es el que peor escala si se deja con los valores por defecto. El presupuesto se acota en capas, de la más barata a la más caro:

| Capa    | Medida                                                               | Qué evita                                                |
| ------- | -------------------------------------------------------------------- | -------------------------------------------------------- |
| Entrada | Mínimo de 2 caracteres (`MIN_CARACTERES_BUSQUEDA`)                   | Que un caracter pida media bodega                        |
| Entrada | Debounce de 220ms                                                    | Una petición por palabra, no por letra                   |
| Entrada | La query se ata a que el panel esté ABIERTO                          | Teclear tras un Escape no consume peticiones             |
| Payload | `limit=5` (`LIMITE_SUGERENCIAS`)                                     | Traer 12 filas para pintar 5                             |
| Caché   | `staleTime` 5 min + `gcTime` 30 min, clave con espaciado normalizado | Repetir un término de la misma sesión                    |
| Red     | El `queryFn` propaga el `AbortSignal` a `fetch`                      | Tres peticiones vivas compitiendo mientras se teclea     |
| Fallo   | `retry: false` en sugerencias                                        | Multiplicar la carga cuando el backend ya está sufriendo |

Dos de esas decisiones se subieron al `QueryClient` global (`src/lib/query-client.ts`) porque el problema no es del buscador sino de la escala:

- **Reintentos:** el default de TanStack Query son 3 ante CUALQUIER error. Con un rate limit por IP, un 429 o un 5xx puntual se convierte en 4× la carga justo en el peor momento — reintentos como causa de que la caída siga. Ahora **4xx nunca se reintenta** (un 429 solo empeora repitiendo) y 5xx/red se reintenta **una** vez. El código se lee por duck typing sobre `statusCode` y no importando `CatalogoApiError`: `src/lib/` no debe depender de un módulo.
- **`refetchOnWindowFocus: false`:** el catálogo cambia por una sincronización del ERP, no de un segundo a otro. El default refresca TODAS las queries vivas al volver a la pestaña, lo que con muchos usuarios es un pico correlacionado (todos vuelven a la vez) que no aporta datos nuevos.

**Lo que la UI NO puede resolver, y hay que hacer en el API/infra:** todo lo anterior recorta las peticiones **por usuario**; nada de eso hace que 500 usuarios buscando "arroz" compartan trabajo, porque la caché de TanStack Query es por pestaña y se pierde al recargar. Eso solo lo da HTTP:

1. `Cache-Control: public, max-age=30, s-maxage=300, stale-while-revalidate=60` en `GET /products` (hoy no manda ningún header de caché, así que ni el navegador guarda nada).
2. Un CDN o reverse proxy delante del API. Con `s-maxage`, los términos populares se sirven desde el borde y el origen ve una fracción del tráfico. Es la medida con más impacto de toda la lista.
3. Rate limit **por endpoint**, no global por IP: 100 req/60s compartidos duelen detrás de un NAT corporativo o de operador móvil, donde muchos usuarios salen por la misma IP.
4. Índice para la búsqueda por nombre (`pg_trgm` con índice GIN si es `ILIKE '%…%'`): 50 rps de escaneo secuencial sobre ~9.000 filas es barato, pero deja de serlo con el catálogo creciendo.

**Consecuencias:**

- **Límite de 5 sugerencias = panel sin scroll.** Con la fila de alto fijo (76px: miniatura de 56 + `py-2.5`) la lista mide exactamente 380px y se lee entera de un vistazo. Para que ese alto sea fijo, el nombre va a **una línea** (`truncate`, no `line-clamp-2`): a dos líneas la fila pasa a 88px y las 5 ya no caben. El `max-h-[min(70svh,25rem)]` con `overflow` queda como válvula para un viewport corto de verdad (móvil en horizontal), no como modo normal.
- El panel es la primera superficie que muestra imágenes de producto en miniatura: `ProductoImagen` ganó `variant="miniatura"`, que reduce el placeholder al ícono. En un recuadro de 56px el texto de apoyo del placeholder de card no se lee y solo ensucia la fila.
- La normalización de la clave de caché toca el espaciado pero **no la caja**: si el backend distinguiera mayúsculas, bajarlas cambiaría los resultados, y los nombres del ERP vienen en alta sostenida. Queda por verificar contra el servicio vivo si la búsqueda es `ILIKE`; si lo es, bajar la caja de una vez multiplica el acierto de caché (propio y del CDN).
- El panel scrollea por dentro y lleva `data-lenis-prevent`: sin eso el scroll smooth global se queda el gesto y la lista no se puede recorrer.
- Un `Link` con `role="option"` es deliberado: mantiene clic medio y "abrir en pestaña nueva", y `tabIndex={-1}` deja el recorrido a las flechas desde el input. Los estados (cargando, error, vacío) van FUERA del `role="listbox"` — no son opciones.
- Al medir el chrome en runtime, cualquier cambio de altura en `AppHeader` o `MainNav` se propaga solo al hero y a los `sticky` del listado. Si alguna vez se añade una cuarta franja fija, tiene que entrar dentro del `div` medido o sumarse explícitamente, como ya hace la franja de contacto.

## 2026-09-01 — Hero y banners del homepage desde el bucket, por convención de URL (sin API)

**Contexto:** el hero y la franja publicitaria eran assets del repo (`public/photos/…`), así que cambiar la publicidad de la portada exigía un commit y un despliegue. Se pidió consumirlos del bucket: `site/hero/`, de donde se publica una pieza, y `site/banners/`, con las piezas que rotan (dos formatos por pieza, `-desktop` / `-mobile`).

**Decisión: la UI arma las URLs por CONVENCIÓN, no consultando un endpoint.** La primera versión de esta entrada documentaba lo contrario —un `GET /site/:carpeta` que listara la carpeta— y estaba equivocada: el API ya tiene el módulo `site-images` y su diseño es explícito en `site-images.service.ts` y `docs/site-images.md`, **"sin controlador HTTP a propósito… el frontend arma la URL por convención (`S3_PUBLIC_URL` + key fija)"**. Alinearse con eso, y no pedir un endpoint nuevo, es lo que hace esta entrada.

- **El slug nombra el PLACEMENT, no la campaña** (`home-desktop-1`, no `blackfriday-2026`). Esa es la pieza clave del diseño del backend y lo que hace que los nombres puedan vivir en el código sin perder el objetivo: la URL nunca cambia, mercadeo **sobreescribe** el objeto con `pnpm site-images:upload` (repo del API) y el sitio cambia sin desplegar. Los huecos se declaran en `modules/inicio/placements.ts` — el único archivo a tocar para añadir o quitar un banner.
- **`NEXT_PUBLIC_ASSETS_CDN_URL` en la UI** — mismo valor que `S3_PUBLIC_URL` en el `.env` del API. **Sin valor por defecto:** un default (el MinIO local, por ejemplo) haría que un entorno mal configurado apuntara en silencio a un bucket equivocado y diera 404 en todas las piezas, más difícil de diagnosticar que no mostrarlas. Sin la variable, la portada usa sus respaldos. Productos y logos NO la necesitan: llegan con URL completa desde el API.
- **Un `HEAD` por pieza para saber si está subida.** Sin endpoint no hay listado: la UI conoce el nombre del placement pero no si el archivo existe. Sin esa comprobación un placement vacío daría imagen rota y el hero no podría caer a su respaldo. Van cacheados con `revalidate: 300` — **los mismos 5 minutos del `Cache-Control` con que el API sube estas piezas**; recordar la respuesta más tiempo que el propio objeto solo retrasaría ver un reemplazo.
- **El hero se resuelve por lista de candidatos** (`HERO_SLUGS`, hoy `["home-desktop", "home"]`): se publica el primero que exista. Es lo más cerca de "la primera pieza de la carpeta" que se puede estar sin listar, conserva el efecto útil (dejar el arte de la próxima campaña subido y activarlo renombrando) y tolera que un operador haya usado el slug de ejemplo de la documentación del API. Las comprobaciones van en serie porque la primera acierta casi siempre; los banners, en paralelo, porque son placements independientes.
- **Estas lecturas se hacen en el SERVIDOR, al revés que el resto de las secciones del home.** El hero es el LCP: descubrirlo tras hidratar significa pedir la imagen más grande del sitio en la segunda vuelta y pintar un reemplazo a la vista. Se resuelven en `page.tsx` y bajan como props; al ir cacheadas, `/` sigue prerenderizada. **Verificado con `pnpm build`: `/` sale `○ (Static)`.**
- **Sin respaldo local, y eso fue una corrección.** La primera versión caía a `public/photos/hero-alimentos.png`, hasta que se vio que la rama `feature/08-imagenes-productos` **borra ese archivo** al mover los assets al bucket: el respaldo habría dejado el hero roto justo en el caso que pretendía cubrir. Ahora, sin pieza subida, la sección se dibuja sin imagen (el copy es negro sobre fondo claro, legible y con el mismo alto) y los banners no se dibujan — una franja publicitaria vacía no comunica nada. Ningún fallo de red se propaga (`resolverImagenSitio` devuelve `null`). El precio es que el hero **depende** de que la pieza exista en el bucket.

**Consecuencias:**

- **El `alt` de los banners vive en el CÓDIGO** (`placements.ts`), no en el bucket: sin API no hay metadato que acompañe al objeto. Es la costura incómoda de este diseño — cambiar el arte no requiere desplegar, cambiar su texto alternativo sí. Y el arte lleva el mensaje horneado, así que ese texto es lo único que un lector de pantalla recibe de la pieza; hoy es un respaldo genérico y hay que transcribir el texto real de cada creativo.
- **Añadir un tercer banner sí requiere despliegue**, porque es un placement nuevo. Cambiar los dos existentes, no. Si mercadeo necesita un número variable de piezas, ahí sí hace falta el endpoint de listado que este cambio descartó.
- El módulo `inicio` dejó de ser solo presentación: ahora tiene `placements.ts`, `types.ts` y `server/`. Su barrel **no** re-exporta `server/queries.ts` (importa `server-only` y el barrel llega a `config/modules.ts`, que sí viaja al cliente); las rutas lo importan por deep path.
- `docs/brand/imagenes.md` sigue siendo la fuente de las MEDIDAS, pero la ubicación ya no es `public/`: es el bucket, y el nombre del archivo tiene que ser el slug del placement o el sitio no lo encuentra.
- **`images.remotePatterns` se DERIVA de `NEXT_PUBLIC_ASSETS_CDN_URL`** (`patronDelBucket()` en `next.config.ts`), en vez del comodín `{ protocol: "https", hostname: "**" }` que pasaba cualquier host. Así mover el bucket a un Custom Domain no exige recordar un segundo archivo — el fallo típico, con `/_next/image` devolviendo 400 sin explicación. Sin la variable se cae al comodín, para no dejar sin imágenes a un entorno a medio configurar. El pattern cubre también las imágenes de producto y los logos, que salen del mismo bucket.
- **Verificado contra el bucket real** (R2, dominio público `pub-….r2.dev`, que sirve la RAÍZ del bucket sin su nombre en la ruta): las cinco piezas responden 200 en `image/webp` — `site/hero/home-desktop.webp` (399 KB) y `site/banners/home-{desktop,mobile}-{1,2}.webp`. Ojo con el orden del nombre: **el formato va ANTES del índice** (`home-desktop-1`, no `home-1-desktop`), que es lo contrario de lo que sugería la primera lectura del requisito. r2.dev no permite listar, así que un cambio de nombres solo se detecta porque la pieza deja de aparecer.
- Descartado en el camino: extraer el transporte del API público (`apiGet`, `CatalogoApiError`) a `src/lib/api/`. Se hizo mientras esto iba contra un endpoint y se revirtió al desaparecer el segundo consumidor — `modules/catalogo/api/` queda como estaba.

## 2026-09-03 — Cerrar el ciclo de autenticación: base propia, registro de clientes, foto de Entra y bienvenida

**Contexto:** el andamiaje de Better Auth existía desde el arranque del proyecto, pero no había forma de iniciar sesión de verdad: `DATABASE_URL` apuntaba a un Postgres inexistente (`localhost:5432`), el registro estaba cerrado por configuración y el ingreso con Entra no traía perfil. Se pidió cerrar el ciclo completo para las dos audiencias, sin exponer ningún token en almacenamiento del navegador.

**Decisión:**

- **Base de sesiones `jdh_auth`, en el Postgres del API.** Mismo contenedor (`jdh-catalogo-postgres`, puerto 5435), base distinta. Se descartó un esquema `auth` dentro de `jdh_catalogo` —permitiría JOINs, pero un `prisma migrate reset` del API borra la base entera y se llevaría sesiones y contraseñas— y también un contenedor propio, que añade un servicio que mantener a cambio de un aislamiento que la base separada ya da. La crea `docker/postgres/init/01-crear-base-auth.sh` en el repo del API; el esquema lo aplica `pnpm auth:migrate`.

- **Auto-registro ABIERTO, invirtiendo el `disableSignUp: true` original.** La objeción de entonces —nadie demuestra en un formulario que es tal cliente del ERP— sigue en pie, pero se resuelve donde de verdad importa, que es el PRECIO y no la existencia de la cuenta: una cuenta nueva nace sin `clienteId` ni `listaPrecioId` (ambos `input: false`, solo escribibles vía `internalAdapter`), así que `getPriceContext()` la trata como pública y ve la misma lista que un anónimo. Registrarse da identidad (favoritos, listas, pedidos); vincularla al ERP, y con ello abrir precios negociados, sigue siendo exclusivo del panel de administración. **Ésta es la invariante que no se puede romper al tocar el registro.**

- **La política de contraseña vive en `lib/auth/registro.ts` y la aplica una Server Action, no el cliente.** Better Auth solo sabe imponer largo mínimo y máximo; si el formulario llamara a `/api/auth/sign-up/email` directamente, un `fetch` a mano se saltaría composición, lista de bloqueo y la regla de no derivarla del nombre o del correo. `lib/auth/acciones.ts` valida con el MISMO esquema zod que pinta los errores en pantalla, así que el mensaje y la regla no pueden desincronizarse. La lista de bloqueo exige que el término **domine** la contraseña (≥60% de su longitud), no que aparezca: rechazar por subcadena tumbaba `Bodega2026xy!!QwErTy` —20 caracteres, cuatro familias— por llevar "qwerty" dentro. El mismo criterio alimenta el medidor de fuerza, para que no diga "muy fuerte" sobre algo que el formulario va a rechazar.

- **La foto de Entra se sirve desde `/api/perfil/foto`, no como data URL en `user.image`.** Better Auth sabe traerla (`disableProfilePhoto: false`) pero la guarda en base64 en la fila del usuario, y `setCookieCache` serializa la fila CRUDA (`parseUserOutput`), no lo que devuelve `customSession`: no hay forma de filtrarla después. Una foto de 120×120 ronda los 10 KB, la cookie de sesión se parte en trozos (`MAX_COOKIE_SIZE` = 4050 B) y esos trozos viajan en cada petición que atraviesa el matcher de `proxy.ts`. En su lugar `user.image` guarda la ruta fija (18 caracteres) y el handler resuelve los bytes contra Graph con el access token de `auth.api.getAccessToken` —que refresca solo, porque hay `offline_access`— y los cachea un día en el navegador. La ruta no recibe identificador: sirve la foto de QUIEN PIDE, resuelta desde su cookie, así que no se pueden enumerar fotos ajenas. Sin foto en el directorio, sin cuenta de Microsoft o con Graph caído responde 404 y el avatar cae a iniciales, que es la respuesta correcta para los tres casos.

- **Límite de peticiones con `storage: "database"`.** El contador en memoria por defecto es POR PROCESO: con varias réplicas detrás de un balanceador, el atacante multiplica sus intentos por el número de instancias. 5 intentos/minuto en `/sign-in/email`, 3 en `/sign-up/email`. La tabla `rateLimit` la crea `pnpm auth:migrate`, y por eso `scripts/auth-schema.ts` tiene que declarar también esta opción.

- **`--primary` se INVIERTE en tema oscuro.** Era `var(--color-ink)` en ambos temas, igual que `--background` en oscuro: el botón primario era literalmente del color del fondo, visible solo por su texto. Se introdujo el par `--color-primary-surface` / `--color-on-primary-surface`, propio y no un alias de `--color-ink*`, porque el chrome negro sí se queda negro en los dos temas y el botón primario no puede. De paso se corrigió `--color-border-strong` en oscuro: DESIGN.md §2.3 lo define con MENOS presencia que `--color-border` (08 vs 12) y se había replicado literal, dejando los controles delineados a ~1.1:1 contra el lienzo, por debajo del 3:1 que exige WCAG 2.2 SC 1.4.11 para el límite visual de un componente. Ahora es `--neutral-500` (5.3:1). **Pendiente ratificar ambas correcciones en DESIGN.md §2.3.**

- **Bienvenida en una sola pieza.** `WelcomeCurtain` es la animación del salto al catálogo: se dispara con `?bienvenida=1` —en la URL y no en `sessionStorage`, porque el ingreso con Entra sale del navegador y vuelve por una redirección de Microsoft, y `callbackURL` es lo único que sobrevive al viaje—. Es `aria-hidden` porque funciona como cromo de transición; bajo `prefers-reduced-motion` conserva el saludo y reemplaza el desplazamiento por un fundido breve.

- **Tras ingresar, todo el mundo aterriza en `/`,** también el personal JDH, que antes caía en `/admin`. El catálogo es el producto; administración es una herramienta a la que se entra a propósito, y pasa a ser una entrada explícita del menú de perfil condicionada a `admin:access` — sin el permiso no se dibuja, porque `/admin` responde 404 a quien no lo tiene y anunciarla filtraría que existe.

- **`/ingreso` gana un conmutador y reordena su marca.** El conmutador ingresar/registrarse son dos ENLACES con el modo en la URL, no estado de React: es enlazable, sobrevive a una recarga y deja la página como Server Component que decide qué formulario renderizar. El bloque de proveedores cambia con el modo — al ingresar se ofrece Entra ID, que es como entra el personal JDH; al registrarse no, porque una cuenta de JDH la aprovisiona el directorio y lo que corresponde ahí son los proveedores externos. El lockup se mueve del panel de tinta a la columna de credenciales, y su hueco en el panel lo ocupa la salida al catálogo (`BackToCatalog`, delineada sobre tinta con un velo para conservar contraste sobre cualquiera de las tres fotografías).

**Consecuencias:**

- **Verificado de extremo a extremo contra el Postgres real:** alta, sesión, cierre, ingreso, clave incorrecta (401 `INVALID_EMAIL_OR_PASSWORD`), rutas protegidas (307 a `/ingreso?redirectTo=…`) y públicas (200). Las cookies salen `HttpOnly; SameSite=Lax`. La URL de autorización de Entra apunta al tenant correcto con `scope=openid profile email User.Read offline_access`, `prompt=select_account` y PKCE `S256`. La política de contraseña se probó con diez casos, incluidos los de acento (`Contraseña123` cae por normalización NFD) y los derivados del nombre o del correo.
- **`pnpm build` mantiene `/` y `/productos` como `○ (Static)`.** `WelcomeCurtain` lee el parámetro desde `window.location` y solo usa `usePathname`, así que no necesita `Suspense` ni arrastra las rutas del grupo a renderizado dinámico.
- **Nada de la sesión pasa por `localStorage`.** Lo único que Better Auth escribe ahí es `better-auth.message`, un ping entre pestañas cuyo contenido es `{ event: "session", data: { trigger } }` — sin token ni datos de usuario (verificado en `client/session-refresh.mjs`). El token de sesión **sí** viaja en el cuerpo JSON de las respuestas de `sign-in`/`sign-up`: es inherente a Better Auth 1.6.25, no existe opción para omitirlo, y el cliente no lo persiste en ningún sitio; la autoridad es siempre la cookie.
- **El callback `http://localhost:3000/api/auth/callback/microsoft` tiene que estar registrado** como Redirect URI (tipo Web) en el App Registration de Entra, y su equivalente para cada entorno desplegado. Es el único paso del ciclo que no se puede verificar sin credenciales reales; si falta, Microsoft devuelve `AADSTS50011`.
- **Google y Microsoft externos son MAQUETA.** Están `disabled` de verdad, con el motivo escrito debajo en vez de comunicado solo por la opacidad. No se reutilizó el proveedor `microsoft` existente porque valida el tenant de JDH (`assertJdhTenant`) y rechazaría justo a la audiencia que ese bloque dice atender: conectarlos exige proveedores nuevos en `socialProviders`.
- **Sin infraestructura de correo quedan dos costuras abiertas:** `requireEmailVerification` está en `false` (exigirlo dejaría a toda cuenta nueva sin poder entrar) y el registro **sí revela** si un correo ya existe. Es un oráculo de enumeración conocido y aceptado: la alternativa que preserva el secreto —aceptar el alta en silencio y avisar por correo al dueño de la dirección— necesita ese envío. Cambiar ambas cosas a la vez cuando exista.
- Cambiar `--primary` afecta a todo lo que pinta `bg-primary`: chips seleccionados, badges, `JdhCard` en tinta, `CtaBanner`, checkbox y radio marcados, `InitialsAvatar` en tono `ink`. En oscuro ahora se invierten, que es el comportamiento correcto de un tema monocromo. Las reglas `dark:border-[var(--color-ink-border)]` que compensaban una tarjeta negra sobre fondo negro quedan como no-op inofensivos: sobre una superficie blanca ese borde blanco no se ve, y la tarjeta ya no necesita ayuda para separarse del fondo.
- `InitialsAvatar` gana un tercer tono, `on-ink`, para cuando el avatar mismo se apoya sobre el chrome negro (menú de perfil, cortina). `ink` seguía siendo `bg-primary`, que sobre tinta era invisible en tema claro.

## 2026-09-07 — Preparar el despliegue en Vercel: `baseURL` derivada y el pool dimensionado para funciones

**Contexto:** se fijó Vercel como destino de la UI y salieron dos preguntas que la configuración de entonces no respondía: qué valor lleva `BETTER_AUTH_URL` cuando cada despliegue de preview tiene un host distinto, y por qué un "frontend" declara un `DATABASE_URL`. La segunda tiene respuesta corta —esta app **es** el servidor de autenticación, Better Auth corre dentro del servidor de Next— pero no estaba escrita en ningún sitio, así que parecía una fuga de configuración de backend.

**Decisión:**

- **`baseURL` se DERIVA en cascada, no se fija.** `resolveBaseURL()` en `src/lib/auth/server.ts`: `BETTER_AUTH_URL` → `VERCEL_PROJECT_PRODUCTION_URL` (solo en producción) → `VERCEL_URL` → `undefined` (Better Auth lo saca del request). Se descartó dejarla siempre en manos de la variable: un valor escrito a mano apunta todos los previews al host de otro despliegue, y dejarla vacía en producción delega en la detección por request, que en el flujo de OAuth es exactamente donde no se quiere adivinar. En producción **sí** se fija explícitamente, no porque el paso 2 falle, sino porque `VERCEL_PROJECT_PRODUCTION_URL` es "el custom domain más corto" y deja de ser determinista con dos dominios — y Entra compara el Redirect URI carácter a carácter (`AADSTS50011`).

- **`trustedOrigins` con los tres hosts de Vercel.** Un despliegue responde a la vez por el host del despliegue, el alias de rama y el de producción, y el navegador usa el que el usuario abrió, no el que eligió la cascada. Sin la lista, entrar por el alias de rama falla con "Invalid callbackURL". Se omite la clave cuando la lista sale vacía (fuera de Vercel) para no pisar el valor por defecto de Better Auth, que es confiar solo en `baseURL`.

- **`pg.Pool` con `max: 3`, no el 10 por defecto.** En un despliegue sin servidor cada instancia de función tiene su propio pool, y hay tantas instancias como concurrencia: 10 × N agota el `max_connections` de Postgres (100 por defecto) con muy poco tráfico. De ahí también que el `DATABASE_URL` de producción tenga que apuntar al **pooler en modo transacción** y no al puerto directo — Better Auth consulta con sentencias parametrizadas sin nombre, que ese modo admite. Se añaden `idleTimeoutMillis` y `connectionTimeoutMillis` cortos: una instancia congelada entre invocaciones no debe retener una conexión, y un fallo de red debe fallar rápido en vez de agotar el timeout de la función. Los dos caminos que consultan ya degradan bien (`proxy.ts` lo trata como "sin sesión", el route handler como 503).

- **`vercel.json` en el repo, no solo ajustes en el dashboard:** región `iad1` (la de menor latencia hacia Colombia entre las disponibles) y framework declarado. `engines.node: ">=22"` en `package.json` fija el runtime dejando que Vercel elija el mayor soportado del rango.

- **La guía operativa vive en `docs/despliegue.md`,** no en este archivo ni en `.env.example`: aquí va el por qué, en `.env.example` el detalle de cada variable, y allí la matriz de qué se define en qué entorno y el orden de los pasos.

**Consecuencias:**

- **El ingreso con Entra no funciona en un preview arbitrario.** Azure no admite comodines en el Redirect URI y la URL de un preview cambia en cada despliegue, así que no se puede pre-registrar. En preview se prueba con cuentas de cliente (email + contraseña); si hace falta Entra, se registra el **alias de rama**, que sí es estable. Es la razón por la que `VERCEL_BRANCH_URL` está en `trustedOrigins`.
- **La Deployment Protection de Vercel rompe el flujo de OAuth en preview:** su SSO se interpone antes de la app y el callback no llega. Hay que desactivarla en ese despliegue o usar un bypass token.
- **`pnpm auth:migrate` no corre en el build.** El esquema se aplica a mano contra cada base, desde una máquina que la alcance. Un entorno nuevo sin ese paso arranca y sirve el catálogo público, pero cualquier operación de sesión responde 503.
- **La base de datos tiene que estar en `iad1` también.** Con la región de la función fijada y la base en otra, cada lectura de sesión que no cubra el `cookieCache` paga el viaje entre regiones.
- **El bloqueante real del despliegue no es la autenticación, es el API.** `NEXT_PUBLIC_API_URL` es la única fuente de productos (no hay mock, por decisión previa) y es `NEXT_PUBLIC_*`, o sea que se incrusta en tiempo de build y en producción debe ser HTTPS: una página servida por HTTPS no puede llamar a un `http://` ni a `localhost`. Mientras `jdh-catalogo-api` viva solo en el compose local, un despliegue de Vercel sirve el catálogo entero en estado de error. La autenticación, en cambio, degrada limpio.
- **`BACKEND_API_URL` sigue documentada pero no es obligatoria:** `src/lib/api/backend-fetch.ts` existe y nadie lo llama todavía. Pasa a obligatoria con el primer endpoint privado.
- Al escribir esta entrada, `backend-fetch.ts` todavía preveía que el API validara la sesión leyendo la tabla `session` de `jdh_auth`. Eso se revisó el mismo día: ver la entrada siguiente.
- **Sin cabeceras de seguridad propias** (CSP, HSTS, `X-Frame-Options`). Queda deliberadamente fuera: una CSP tiene que contemplar el host del bucket derivado de `NEXT_PUBLIC_ASSETS_CDN_URL` y los estilos en línea que emite Next, y añadirla a ciegas rompe imágenes en silencio. Es una entrada propia cuando se haga.

## 2026-09-07 — El API no toca `jdh_auth`: identidad por JWT firmado, no por base compartida

**Contexto:** al preparar el despliegue se cuestionó por qué esta app declara un `DATABASE_URL`. La respuesta a la pregunta literal es que **esta app es el servidor de autenticación** —Better Auth corre dentro del servidor de Next, `src/lib/auth/server.ts` lleva `server-only` y la cadena no entra en ningún bundle de cliente—, así que el "frontend" no toca la base: el backend de Next sí, y es su base. Pero la objeción destapó un acoplamiento real un archivo más allá: `backend-fetch.ts` reenviaba el token de sesión para que `jdh-catalogo-api` **validara la fila de `session` en ese mismo Postgres**. Dos servicios leyendo un esquema que es propiedad de una librería del otro. Se revisó antes de que el API tuviera nada de auth (solo guards de rate limit), cuando cambiarlo era barato.

**Decisión:**

- **Firma asimétrica con el plugin `jwt` de Better Auth.** `backendFetch` pide un JWT a `auth.api.getToken` y lo reenvía como `Authorization: Bearer`; el API verifica la firma contra la clave **pública** de `GET /api/auth/jwks`. El API deja de necesitar credenciales de la base, deja de compartir `BETTER_AUTH_SECRET` —que era un secreto compartido imposible de rotar por separado— y deja de depender del esquema interno de Better Auth, donde una migración que renombre una columna lo rompía en silencio. Añade la tabla `jwks` a `jdh_auth` (clave privada cifrada con el secreto), así que `scripts/auth-schema.ts` declara el plugin y hay que volver a correr `pnpm auth:migrate`.

- **Se descartó que el API llamara a `GET /api/auth/get-session`.** No necesita criptografía y la revocación sería inmediata, pero añade un salto de red por cada petición autenticada y convierte a esta app en dependencia dura del API. Con JWT el API sigue en pie aunque el despliegue de Next esté caído.

- **Se descartó mover la autenticación al API de Nest,** que es la lectura intuitiva de "no metas la base en el frontend". No resuelve nada: la misma base, el mismo servicio con credenciales, más el problema de la cookie. La sesión es una cookie `HttpOnly` porque el requisito era que ningún token pase por almacenamiento del navegador (entrada del 2026-09-03), y una cookie solo la puede poner el origen que responde; con la autenticación en `api.jdh.com.co` el callback de Entra aterriza en otro origen y harían falta cookies `SameSite=None` —que Safari y Chrome ya bloquean como terceros— o un traspaso de token a mano. Además obligaría a rehacer en Nest el ciclo OIDC con PKCE, la política de contraseña y el rate limit que ya están verificados.

- **La opción de sacar la identidad de los dos servicios existe y no es esta:** Entra External ID para las cuentas de cliente. Ahí desaparece la base de sesiones de ambos lados y nadie guarda contraseñas. Es la respuesta correcta a largo plazo y la más cara hoy; queda anotada, no descartada.

- **`iss` y `aud` son identificadores lógicos** (`jdh-catalogo-ui` / `jdh-catalogo-api`), no URLs. La convención OIDC pediría que `iss` fuera `baseURL` para poder descubrir el JWKS desde el token, pero en Vercel ese host cambia en cada preview: el API tendría que aceptar un `iss` distinto por despliegue. La URL del JWKS la recibe el API por su propia variable de entorno.

- **`disableSettingJwtHeader: true`.** Por defecto el plugin firma un JWT y lo devuelve en la cabecera `set-auth-jwt` de **cada** `/get-session` — o sea en cada carga de página de un usuario con sesión, y legible desde JavaScript del cliente. El único consumidor es `backend-fetch.ts`, que corre en el servidor y pide el token explícitamente: firmar en cada carga sería trabajo desperdiciado, y entregar un bearer al navegador contradice que la autoridad sea siempre la cookie.

**Consecuencias:**

- **Verificado contra el Postgres real:** `/api/auth/jwks` sirve solo la clave pública (sin el componente `d`); el token sale `EdDSA` con el `kid` del JWKS, `iss`/`aud` correctos y `exp - iat = 300s`; `jose.jwtVerify` con `createRemoteJWKSet` lo acepta, **rechaza** un payload manipulado (`ERR_JWS_SIGNATURE_VERIFICATION_FAILED`) y **rechaza** un `audience` ajeno (`ERR_JWT_CLAIM_VALIDATION_FAILED`). Una cuenta recién creada trae `clienteId: null` y `listaPrecioId: null`, que es la invariante de precios del 2026-09-03 sobreviviendo al cambio de transporte.
- **`permissions` se deriva DOS veces y con la misma función.** El plugin `jwt` toma la sesión cruda del `sessionMiddleware`, no la salida de `customSession`, así que `definePayload` llama a `permissionsForRoles(normalizeRoles(...))` igual que el plugin de sesión. Si alguna vez se cambia cómo se derivan los permisos, hay que tocar los dos sitios — están juntos en el mismo archivo por eso.
- **`clienteId` y `listaPrecioId` viajan en el token,** que es lo que permite al API resolver precios negociados sin consultar `jdh_auth`. Siguen siendo `input: false` y los firma esta app, la única autoridad sobre esos campos; pero el API debe tratar `listaPrecioId` como una **referencia a verificar** contra su propio catálogo de listas, nunca como un permiso ya concedido.
- **Ventana de propagación de 5 minutos:** si un admin desvincula un cliente, el API puede seguir viendo su `listaPrecioId` hasta que caduque el token. Es a propósito el mismo TTL que `session.cookieCache`, que ya tenía ese desfase, así que no introduce una latencia nueva. Un cambio que exija revocación inmediata tiene que bajar los dos números, no solo uno.
- **`/api/auth/jwks` es un endpoint público que lee la base.** Está cubierto por el rate limit global de Better Auth (activo solo en producción) y `jose` lo cachea en el cliente, pero es superficie nueva: no añadir ahí nada que no sea clave pública.
- **Pendiente en el repo del API:** un guard de Nest que verifique el token contra el JWKS. `docs/despliegue.md` §9 lleva el contrato exacto (claims, `iss`, `aud`, algoritmo, variable de entorno). Mientras no exista, `backendFetch` no tiene a quién llamar — no lo llama nadie todavía.
- **Cada entorno firma con su propia clave**, porque la tabla `jwks` vive en su base. Compartir `DATABASE_URL` entre preview y producción haría que un token de preview validara contra producción: es una razón más para que sean bases distintas, además de las sesiones.

---

## 2026-09-08 — Ordenar por imagen en el servidor y degradar cuando el API no lo soporta

**Contexto:** el API empezó a servir imágenes de producto desde R2 (`imagenUrl` + galería `imagenes[]` con variantes thumb/card/full). El usuario pidió que los productos CON imagen aparezcan primero en explorar-catálogo y en la vitrina de la home. Hoy son 35 productos con foto sobre ~9.000 activos, así que el placeholder es el caso normal, no el borde.

**Decisión:** el ordenamiento sale del `ORDER BY` del backend, no del cliente. El listado pagina del lado del servidor, así que reordenar la página ya recortada no movería nada: la página 1 alfabética no trae ninguna foto. Se pidió al API un parámetro **opt-in** `?orderBy=conImagen` en vez de cambiar el orden por defecto, porque hay tres consumidores de ese endpoint y el tercero — las sugerencias del buscador (`useBusquedaProductos`) — no lo quiere: son 5 filas sobre un término que el usuario ya escribió, y tener foto no debería adelantar a una coincidencia de nombre más cercana. Con el flag la decisión es por call site y se revierte sin desplegar el API.

La vitrina de la home NO usa `orderBy` sino un endpoint propio, `GET /products/destacados`. Con "los primeros N con imagen" la home mostraría siempre las mismas 8 referencias de una sola marca; el criterio (reparto por marca, rotación con semilla del día) necesita ver todo el conjunto, que es información que solo tiene el backend. Devuelve el mismo `{ data, meta }` que el listado a propósito, para reusar `paginaProductosDtoSchema` sin schema nuevo. Se descartó la curaduría manual desde el panel admin: con 35 candidatos no hay nada que curar, y si algún día se retoma es un filtro más en el mismo endpoint.

Ambas llamadas **degradan solas** en `api/client.ts`: un 400 al `orderBy` reintenta sin el parámetro, y un 404 en destacados cae al listado. Mismo criterio que el 404 de `/brands` en `useMarcas`.

**Consecuencias:**

- **La degradación no es defensa hipotética.** Al enchufar esto contra el API sin reiniciar (build anterior al merge), el listado devolvía 0 cards y la home quedaba vacía: una preferencia de ORDEN dejaba el catálogo en blanco. UI y API se despliegan por separado, así que ese desfase es un estado normal del sistema. Cualquier parámetro nuevo que se añada a un endpoint existente debería seguir esta forma.
- **El desempate de la paginación era un bug real, no del orden nuevo.** El `ORDER BY name asc` no tenía criterio de desempate y hay 17 nombres repetidos entre productos activos del ERP: entre dos páginas Postgres podía repetir una fila y saltarse otra. El API añadió `id asc` **también al orden por defecto**. Si alguna vez se toca ese `ORDER BY`, el desempate no es opcional.
- **`imagenes[]` es una promesa de Postgres, no del bucket.** Auditadas las 122 filas contra R2 el 2026-09-08: las 35 primarias responden, pero **59 de 87 secundarias dan 404** (25 productos con TODAS sus secundarias rotas, 10 completos — nunca a medias). Por eso `ProductoGaleria` descarta la miniatura que falla en vez de pintar un recuadro vacío y clicable. Ese filtro es robustez permanente, no un parche a este incidente: un objeto puede faltar en el bucket por muchas razones y la ficha debe degradar a la foto que sí existe.
- **`alt` viaja en el contrato pero siempre llega `null`** (0 de 122 filas) y el backend no piensa poblarlo — no hay fuente. La UI genera la etiqueta: el recuadro grande usa `alt` si existe y si no el nombre del producto; las miniaturas van con `alt=""` porque el botón ya se anuncia como "Ver imagen N de M". Repetir el nombre en las cuatro imágenes es ruido para un lector de pantalla.
- **Pendiente:** verificar el orden nuevo y la vitrina de punta a punta — quedaron sin comprobar porque el API local servía un build anterior al merge. El código de la UI ya está enchufado y degradado, así que la verificación no bloquea nada.

## 2026-09-08 — Servir contenido editorial y SEO desde el servidor

**Contexto:** API PR #6 añade `descripcionLarga` y `seo` nullable a productos,
listados y destacados. La ficha solo consultaba datos en cliente, por lo que
su HTML inicial y metadatos no identificaban el producto.

**Decisión:** el detalle pasa a una lectura pública en servidor compartida por
la página y `generateMetadata` mediante `React.cache`, por request y con timeout.
La galería conserva su interacción en cliente; el listado mantiene TanStack
Query. Solo un 404 significa producto ausente; otros errores permiten reintentar
con `retry`, la API de los boundaries de Next 16.3. Un fallo de consulta publica
`noindex` aunque la respuesta ya haya empezado a transmitirse con HTTP 200.

La descripción larga se renderiza como párrafos de texto escapado: el contrato
del importador prohíbe HTML, por lo que no hace falta incorporar un sanitizador
de HTML enriquecido. Los metadatos pendientes usan únicamente el nombre y el
JSON-LD omite cualquier atributo sin fuente, incluidos precios y reseñas.
`NEXT_PUBLIC_SITE_URL` centraliza el origen canónico existente y evita derivarlo
de hosts temporales de preview.

Se añaden Vitest 4 y React Testing Library, por la solicitud de pruebas de esta
integración, y una prueba HTTP con Next real para comprobar SSR, metadatos y
serialización. Vitest 4 satisface los peer ranges de Better Auth; los paquetes
de prueba son dependencias de desarrollo. `server-only` se declara explícitamente
para proteger y resolver los imports del nuevo módulo de consultas.

**Consecuencias:** desplegar la UI antes del API no rompe productos antiguos;
los nuevos campos ausentes se normalizan a `null`. Las fichas dependen de que
el servidor de Next alcance el API público. No se incorporan credenciales ni
precios negociados a esta lectura. Detalles operativos y comandos en
`docs/product-content.md`.

---

## 2026-09-10 — Favoritos: la primera superficie autenticada, vía route handlers

**Contexto:** el usuario pidió que un cliente con sesión pueda guardar productos, verlos en una página propia y ver un contador en el header. Es la primera funcionalidad de la app que necesita **datos por usuario del catálogo**, y hasta ahora todo el tráfico de catálogo era público y anónimo.

**Decisión:** los favoritos viven en el **API del catálogo**, no en la base de la UI. Son datos de catálogo (referencian productos) y `jdh_auth` es de autenticación; meter ahí una tabla que apunta a ids de otra base habría creado una relación entre dos Postgres que nadie puede garantizar. El API guarda el claim `sub` del JWT como string opaco y nunca consulta `jdh_auth`, que es justo lo que permite el token asimétrico.

El navegador **no llama al API**. Llama a route handlers de esta app (`/api/favoritos/*`) que reenvían con `backendFetch`. Es el primer consumidor real de ese helper, que existía sin llamadores. La razón es de seguridad y está en `docs/despliegue.md` §9: el JWT es de vida corta y no debe llegar al cliente — hacia el navegador la autoridad es siempre la cookie de sesión. `src/app/api/favoritos/_backend.ts` es el único punto donde se cruzan las dos autoridades.

Se descartó exponer el JWT al cliente para llamar al API directo (contradice el modelo de sesión) y usar Server Actions para las lecturas (TanStack Query necesita una consulta cacheable e invalidable; las mutaciones sí podrían ser acciones, pero mezclar dos transportes para la misma entidad complica la invalidación).

**`GET /favorites/ids` devuelve ids + total en una sola petición** en lugar de un endpoint de conteo y otro de comprobación por producto. De ahí salen las dos cosas que la UI necesita a la vez: el contador del header y qué corazones van marcados en un grid de 12 cards. Con endpoints separados serían 13 peticiones por página y, peor, el contador y los corazones podrían contradecirse.

**Consecuencias:**

- **El API necesita un guard JWT que hoy no existe**, y debe ser **opt-in por ruta**: `/products`, `/suppliers` y `/brands` son públicos y la UI los consume sin sesión. Un guard global rompería el catálogo anónimo entero.
- **Degrada como el resto del catálogo.** Sin `BACKEND_API_URL`, o con el API sin publicar favoritos, los handlers responden 501 y la UI esconde corazones y contador en vez de romper el header. Verificado: visitante anónimo ve el catálogo intacto y `/favoritos` redirige a `/ingreso`.
- **El corazón no se pinta para quien no puede usarlo** — anónimo, sin permiso `favoritos:read`, o endpoint ausente. Un corazón que al pulsarlo manda a iniciar sesión es una promesa rota.
- **En la card va como HERMANO del enlace, no dentro.** La card entera es un `<a>` al detalle; un `<button>` anidado en un `<a>` es HTML inválido y deja el foco y los lectores de pantalla en un estado ambiguo. Se superpone con `absolute` y detiene la propagación del clic.
- **El toggle es optimista** sobre la caché de ids, con reversión al valor exacto anterior. Por eso el alta y la baja del API tienen que ser **idempotentes**: un doble clic o un reintento no pueden producir un error que el usuario no pueda resolver.
- **El badge crece a lo ancho** (`min-w-4` + `px-1`) para que quepa "99+", y está posicionado en absoluto: el ícono y el área táctil no cambian de tamaño con el número. El recorte a "99+" es visual — la etiqueta accesible lleva el número exacto.
- **Los tests de card y ficha necesitan `QueryClientProvider`.** `tests/render-con-providers.tsx` lo aporta, porque `FavoritoBoton` usa TanStack Query igual que en la app; renderizar esos componentes pelados probaba un árbol que no existe en ninguna parte.
- **Pendiente:** todo el camino autenticado está sin verificar de punta a punta — no hay endpoint todavía ni `BACKEND_API_URL` configurada en local. Lo verificado es la degradación y el comportamiento anónimo.

## 2026-09-28 — Mostrar la taxonomía propuesta de categorías como lista estática del front

**Contexto:** el homepage debía mostrar las categorías futuras del e-commerce en lugar de la grilla de proveedores. La taxonomía existe solo en `CategorizacionEcommerce.xlsx`: el esquema del API tiene `categoria`/`subcategoria`, pero los productos no traen datos y no hay endpoint de categorías.

**Decisión:** las 21 categorías navegables del Excel (se excluyen "Combos y surtidos" y "Registros administrativos") viven como constante en `src/modules/catalogo/categorias.ts`, con su código, ícono y subcategorías. El homepage muestra solo 9 destacadas (`CODIGOS_DESTACADAS`, las de mayor volumen de referencias según el Excel). `CategoriasSection` las pinta **sin enlaces**: `/productos` no lee `?categoria=`, y enlazar llevaría al catálogo completo sin filtrar. Se descartó esperar al API (dejaba el homepage con proveedores) y enlazar a una búsqueda por texto (daría resultados engañosos).

**Consecuencias:**

- Cuando el API publique las categorías, la constante se reemplaza por una query en `catalogo/hooks/` y las tarjetas pasan a `<Link>`. El `codigo` del Excel es la llave para cruzarlas.
- `ProveedoresSection` se retiró del homepage. Los proveedores siguen en la cinta (`ProviderMarquee`) y en los filtros de `/productos`.
- **Desviación de DESIGN.md:** el botón flotante de WhatsApp (`WhatsappFlotante`) usa el verde de marca (`--color-whatsapp`), una excepción al monocromo igual que `--destructive`, porque ese verde es lo que el usuario reconoce al instante. El token no se usa en ningún otro componente.

## 2026-10-01 — Tablero de logos de marca desde el manifiesto del bucket, leído en servidor

**Contexto:** la grilla de marcas del homepage pintaba `GET /brands` (monograma + nombre, enlazada a `/productos?marca=`) y casi ninguna marca tenía logo. El API ahora publica 73 logos monocromáticos y un índice `{S3_PUBLIC_URL}/brands/manifest.json` (`{ marcas: [{ slug, logo }] }`, `max-age=60`, URLs de logo inmutables con hash; contrato en `jdh-catalogo-api/docs/brand-media.md`). La lista crece sin despliegue. El bucket **no devuelve CORS**, así que el navegador no puede hacer `fetch` del manifiesto (los `<img>` sí cargan).

**Decisión:** `listarLogosMarcas()` (`inicio/server/queries.ts`) lee el manifiesto en la RUTA con `revalidate: 60`, igual que hero y banners, y lo pasa como prop; `/` sigue estática. `BrandsSection` pasa a ser un tablero de 4 filas fijas (3/4/5 columnas → 12/16/20 celdas) que rota 2–3 celdas cada 3 s con desfase de 150 ms, recorriendo todo el pool sin repetir un logo visible (`useTablero`: los primeros N del arreglo son las celdas, el resto es una cola FIFO). Sin texto por celda y **sin enlaces**: el manifiesto no trae el id de marca del catálogo, y cruzar por nombre es frágil. Se descartó pedir CORS en R2: otra pieza de infraestructura que mantener, y el cliente tendría que pedir el manifiesto después de hidratar.

**Consecuencias:**

- La rotación se detiene con `prefers-reduced-motion`, con la pestaña oculta y con la sección fuera de vista. Se baraja al montar, no en el servidor: rompería la hidratación y sería el mismo orden para todos hasta el siguiente `revalidate`.
- Tema oscuro: `invert` + `opacity-90` sobre el mismo archivo. Se descartó `brightness-0 invert` porque aplanaba los logos de formas sólidas en manchas blancas. Los que traen fondo sólido (`apancol`, `mdc`, `fortex`) se siguen viendo como un cuadro claro en oscuro; eso se corrige en el asset, no aquí.
- `GET /brands` sigue alimentando los filtros de `/productos`; el homepage ya no lo usa.
- `alt` = nombre derivado del slug (`nombreDesdeSlug`), con un mapa corto para acentos. Si el API añade `nombre` al manifiesto, se usa ese y el mapa sobra.

## 2026-10-19 — La marca es una ruta propia (`/marcas/[slug]`); los filtros siguen en query params

**Contexto:** se quería que los logos del tablero del home llevaran a la página de su marca, y se revisó si `/productos?proveedor=…&marca=…` era la forma correcta. Esos params no llevan códigos del ERP sino el **id autoincremental de Postgres** (`Supplier.id`, `Brand.id`): un detalle interno que cambia si se reconstruye la BD y que no dice nada en un enlace compartido o indexado. Además, el manifiesto de logos solo traía el slug del ARCHIVO, sin relación con la tabla `Brand`.

**Decisión:**

- **Filtros combinables → query params**, sin cambios: `?q=&proveedor=&marca=&pagina=` en `/productos`. Es estado de UI combinable (AND entre ejes), compartible y con botón atrás.
- **La marca → ruta propia `/marcas/[slug]`.** Una página de marca es un lugar, no un filtro: tiene su propio `h1`, metadata y canonical, y sigue valiendo cuando llegue la categorización. El slug lo define el API (`Brand.slug`, único, `LogosService.slug(nombre)`; contrato en `jdh-catalogo-api/docs/brands.md`) y se resuelve con `GET /brands/:slug` en servidor (`obtenerMarcaPublica`). La página reutiliza `CatalogoView` con `marca` fija. Ahí, el panel de filtros **navega** en vez de filtrar: otra marca lleva a su página, y un proveedor o "Todas las marcas" a `/productos` (la misma regla de siempre: cambiar de proveedor descarta la marca).
- **Logo → marca lo cruza el API**, no la UI: `brands:ingest` agrega `marca: { id, slug, nombre }` a la entrada del manifiesto solo si hay una marca con productos activos, el mismo criterio con el que `/brands/:slug` responde 200. Se descartó cruzar `slug(nombre)` en la UI: duplica la regla del API y falla en silencio cuando el archivo no se llama como la marca.
- El tablero **se pausa con el puntero o el foco encima**: un enlace que rota bajo el cursor lleva a una marca que el usuario no eligió, y uno que rota con foco lo pierde.

**Consecuencias:**

- Todo es degradable: contra un API sin `slug`, `/marcas/*` responde 404 y los logos se pintan sin enlace. Los enlaces aparecen solos cuando operaciones corre `pnpm brands:ingest -- --solo-manifiesto` con el API nuevo desplegado.
- El DWH manda un renombre de marca como marca nueva, así que el slug viejo pasa a 404. Si eso se vuelve frecuente, el API necesitará un historial de slugs con redirección.
- **Pendiente:** `?proveedor=` y `?marca=` en `/productos` siguen llevando el id de la BD. Lo propuesto es pasar el proveedor a `Supplier.code` (código del ERP, ya único) y la marca a su slug; necesita que `/products` acepte esas claves.

## 2026-10-28 — Categorías del API como única taxonomía: panel, megamenú e inicio

**Contexto:** el megamenú y la home pintaban una taxonomía provisional de 21 categorías copiada del Excel (`categorias.ts`), que no coincide con la real. El API ya publica la suya (`GET /categories`: categoría → subcategoría, con conteos de productos activos) y acepta `categoryIds` / `subcategoryIds` en `/products`.
**Decisión:** la fuente de verdad es `GET /categories`, vía `useCategorias`; la UI no inventa ni cachea categorías propias. `categorias.ts` conserva solo cómo se PINTA una categoría: un mapa `slug → ícono` con ícono por defecto, para que una categoría nueva nunca rompa el menú. Las consumen tres superficies: el panel de filtros (Categorías + Subcategorías jerárquico), el megamenú (categorías con hasta 6 subcategorías, y las secciones de marcas y proveedores intactas) y la grilla de la home (las 9 de mayor volumen, ahora enlaces). Estado en la URL con el vocabulario ya existente: `?categoria=<id>&subcategoria=<id>` (no `categoryIds`, que es el nombre del API, igual que `proveedor`/`marca` no son `supplierIds`/`brandIds`). Los conteos del panel se piden con `supplierIds`/`brandIds` activos; cambiar de categoría limpia la subcategoría, porque una subcategoría ajena a la categoría elegida deja el listado en 0 resultados. Si `/categories` falla, no hay datos o responde 404 (API anterior), cada superficie oculta su sección en vez de romper — mismo criterio que `/brands`. Alternativa descartada: slugs en la URL; el API filtra por id y el slug obligaría a resolverlo contra el árbol antes de pedir productos.
**Consecuencias:** renombrar, reordenar u ocultar categorías en el backend se refleja sin desplegar la UI (el API cachea 300 s, `staleTime` aquí 5 min). Los productos aún sin categoría (6 al momento de escribir esto) salen en el listado sin filtros pero no bajo ningún filtro de categoría. En una página de marca (`/marcas/[slug]`) categoría y subcategoría filtran en el sitio y refinan la marca; "Limpiar filtros" sigue saliendo a `/productos`. Si se filtra por categoría y luego se cambia de proveedor, la categoría puede quedar con 0 productos y desaparecer del árbol aunque siga activa en la URL: se limpia desde "Todas las categorías" o "Limpiar filtros". **Pendiente:** el panel no tiene búsqueda cruzada categoría↔`q` (`/categories` no acepta `q`, así que los conteos no se acotan por búsqueda).

## 2026-11-12 — Dominio público `tienda.jdh.com.co` con certificado ACME; la CA interna se queda en `jdh.local`

**Contexto:** las suites de Entra pasaron sus callbacks de `jdh.local` a `jdh.com.co`. En la VM, `TIENDA_HOST` define a la vez el sitio de Caddy, `BETTER_AUTH_URL`, `NEXT_PUBLIC_SITE_URL`, `/media` y `S3_PUBLIC_URL`. Cambiarlo a `tienda.jdh.com.co` se probó y falla: la CA interna tiene name constraints (`DNS:jdh.local`), así que el certificado que Caddy emite con `tls internal` da `permitted subtree violation` y `deploy.sh` no puede verificar el sitio.
**Decisión:** una variable nueva, `PUBLIC_HOST`, opcional, en `deploy/.env` del repo del API (CATALOGO-JDH-API#22). Con valor, pasa a ser el dominio canónico (`BETTER_AUTH_URL`, `NEXT_PUBLIC_*`, `S3_PUBLIC_URL`) y Caddy lo sirve SIN `tls internal`, con ACME; `TIENDA_HOST` sigue con la CA interna y es por donde `deploy.sh` verifica. Esta app no cambia de código: ya leía `BETTER_AUTH_URL` y `NEXT_PUBLIC_SITE_URL`. Alternativas descartadas: reemitir la CA interna con `jdh.com.co` permitido (hay que redistribuirla por GPO a todos los equipos y no sirve a quien entra desde internet) y cambiar solo `BETTER_AUTH_URL` (el callback saldría en un host sin certificado válido).
**Consecuencias:** requiere DNS público de `tienda.jdh.com.co` hacia la VM y los puertos 80/443 llegando a Caddy (reto HTTP-01). El personal debe entrar por el dominio canónico: `trustedOrigins` solo conoce las variables de Vercel y el OAuth arma el callback con `BETTER_AUTH_URL`, así que entrar por la IP o por `tienda.jdh.local` rompe el flujo de Entra (la cookie de estado queda en otro host). El ingreso de clientes (email + contraseña) no depende de esto. **Pendiente:** si se quiere que `tienda.jdh.local` también inicie sesión, hay que leer una lista de orígenes de confianza desde una variable de entorno en `resolveTrustedOrigins()`.

## 2026-11-17 — Precio de empleados por un claim `empleado` y un puente `/api/productos`

**Contexto:** la intranet calcula una lista de precios para empleados (costo / (1 − 13 %)) que el API guarda y añade a `/products*` como `precioEmpleado`, pero **solo** a un JWT con `empleado: true`. Hacía falta decidir cómo marca la UI a un empleado y cómo llegan esos productos al navegador sin sacar el token del servidor.

**Decisión:**

- **Identidad, no rol.** `user.empleado` es un `additionalField` (`boolean`, `input: false`) que solo escribe `enrichFromEntra` en cada login de Entra; `definePayload` lo emite como claim. Se descartó derivarlo de `roles` (un empleado sin App Role cae en `cliente`, igual que un externo) y consultar `account.providerId` dentro de `definePayload` (una lectura de base por token firmado). El campo además viaja en la sesión cliente, que es lo que necesitan los hooks para elegir fuente. Requiere `pnpm auth:migrate`; una sesión de Entra anterior al despliegue no ve el precio hasta su siguiente ingreso.
- **`PriceContext` gana la audiencia `empleado`.** La ficha (SSR) resuelve el contexto en la ruta y pide con `backendFetch` (`modules/catalogo/server/empleado.ts`); metadatos y JSON-LD siguen saliendo de la lectura pública.
- **Fuente por petición en el cliente.** `useFuenteProductos()` elige `publico` (directo al API, cacheable) o `empleado` (route handler `/api/productos[/destacados|/:id]` que reenvía con el JWT, `Cache-Control: private, no-store`). La fuente va al final de cada queryKey para que una respuesta con precio nunca comparta caché con la pública. No se espera a la sesión: los anónimos no pagan el ida y vuelta, y al empleado le aparece el precio un instante después sin volver a esqueleto (`soloCambioDeFuente`). El buscador sigue siendo público (no pinta precios).
- **El componente decide por el dato.** `PrecioEmpleado` no lee sesión: `undefined` no pinta nada, `null` pinta "Sin precio de empleado". Valores en centavos como el resto (`aPrecioEmpleado` convierte los pesos enteros del API).
- **IVA: 0 no es null.** `ivaPct` vale 19, 5 o 0 (Sin IVA, tarifa conocida) o `null` (tarifa desconocida, «IVA por confirmar»). Se compara siempre contra `null`, nunca por falsedad, y se pinta la `ivaEtiqueta` del API tal cual (el mapper solo la deriva si un API anterior no la manda). «IVA incluido» y el desglose sin IVA solo aparecen con tarifa mayor que 0. Solo IVA: IBUA y consumo no vienen todavía y no se inventan. El carrito sumará IVA por línea agrupado por tarifa (`summarizeCart` del API), nunca `precioConIva × cantidad`.
- Si el puente falla por algo ajeno al producto (401/501/502/503) el cliente y la ficha caen a la lectura pública: el empleado pierde el precio, no el catálogo.

**Consecuencias:** `/productos/[id]` lee la sesión en cada request (ya era dinámica). Favoritos y listas traen productos de sus propios endpoints, que hoy no incluyen `precioEmpleado`: sus cards no muestran precio hasta que el API lo añada ahí.

## 2026-11-17 — Carrito y pedido de empleados por puentes con lista blanca

**Contexto:** el API publicó `/cart*` y `/orders*` solo para empleados (JWT con `empleado: true`; sin token 401, cliente 403): carrito convencional, compra de una lista completa, pedido sin pasarela que el API registra y envía por correo.

**Decisión:**

- **Superficie solo de empleados.** `requireEmpleado()` en el facade (404 para el resto, igual que `requirePermissions`) protege `/carrito`, `/carrito/finalizar` y `/pedidos/[id]`; `/pedidos` se suma a `PROTECTED_PREFIXES`. El ícono del header y el de la barra móvil solo aparecen para empleados. En card y ficha el botón de agregar se decide por el dato (`precioEmpleado != null`), sin leer sesión, igual que el precio.
- **Puentes con lista blanca.** `/api/carrito/[[...ruta]]` y `/api/pedidos/[[...ruta]]` reenvían con `backendFetch` mediante `src/lib/api/puente.ts`; cada ruta y método tiene un único destino en `/cart*` u `/orders*`, lo demás es 404 sin tocar el API. El token no sale del servidor.
- **QueryClient global explícito.** Los hooks del carrito usan `getQueryClient()` y no el del contexto: la vista de listas monta su propio `QueryClientProvider` aislado, y sin esto «Comprar esta lista» no actualizaba el contador del header. Toda operación devuelve el carrito completo y se reemplaza en caché; la UI no calcula totales.
- **Impuestos.** El carrito muestra solo importes antes de impuestos. Finalizar muestra subtotal, impuestos y total en un solo renglón, sin desglose por tarifa. El total mostrado viaja como `totalEsperado`; ante un 409 de precios la UI pinta el resumen nuevo (o lo vuelve a pedir si el 409 no lo trae) y pide confirmar otra vez.
- «¿Olvidaste algo?» reutiliza la vitrina de recomendados de la ficha (`OlvidasteAlgoSection`), tomando el primer producto del carrito como referencia y excluyendo los que ya están.

**Consecuencias:** con un correo fallido o apagado (`correo !== "enviado"`) la confirmación dice que el pedido quedó registrado y no pide repetirlo. No hay historial de pedidos en la UI todavía (`GET /orders` ya tiene puente).

## 2026-11-26 — Primera escritura pública anónima: contacto del homepage por Server Action y `publicFetch`

**Contexto:** el homepage gana un formulario de contacto tipo newsletter (nombre, correo, celular, ciudad, identificación opcional). Los datos se guardan en el API (`POST /api/v1/contact-leads`, PR #25 de `CATALOGO-JDH-API`). Es la primera escritura que no exige sesión: quien deja sus datos en la portada casi nunca la tiene.

**Decisión:**

- **Server Action, no `fetch` desde el navegador.** `enviarContacto` (`modules/inicio/server/acciones.ts`) valida con el esquema isomórfico `modules/inicio/schemas/contacto.ts`, normaliza (celular a diez dígitos, correo en minúsculas, `""` a `null`) y envía exactamente los ocho campos del contrato, porque el API rechaza campos de más (`forbidNonWhitelisted`). Es la misma forma que el registro de clientes: el esquema que pinta los errores es el que decide.
- **`publicFetch` (`lib/api/public-fetch.ts`), separado de `backendFetch`.** `backendFetch` exige sesión y firma un JWT, así que no sirve aquí. `publicFetch` usa la misma base (`BACKEND_API_URL`, con `NEXT_PUBLIC_API_URL` absoluta como respaldo local), no manda identidad y corta a los 8 s. Solo se usa para escrituras públicas. Las lecturas públicas siguen yendo directo al API desde el cliente del catálogo.
- **Antispam en dos capas.** El API limita a 5 envíos cada 10 minutos por IP. Como la llamada sale del servidor de Next, la acción reenvía la IP del visitante como último valor de `X-Forwarded-For`, que el API lee con `TRUST_PROXY`. La UI añade un campo trampa oculto (`sitioWeb`): si llega lleno, responde éxito sin enviar nada.
- **Habeas data explícito.** La autorización (Ley 1581 de 2012) es una casilla obligatoria que arranca sin marcar, y el API guarda cuándo se aceptó. La respuesta es `201 { ok: true }`, sin id, para no revelar si el correo ya estaba registrado (el API hace upsert por correo).

**Consecuencias:** los datos solo se guardan; no hay lectura ni exportación todavía. El enlace a `/privacidad` del formulario y del footer apunta a una página que aún no existe. Con `BACKEND_API_URL` sin configurar y `NEXT_PUBLIC_API_URL` relativa, el formulario responde con un error genérico y lo registra en el log del servidor.

En la misma tanda, sin impacto estructural:

- El hero quedó a media altura.
- La cinta de proveedores (`ProviderMarquee`) se retiró del homepage, y los proveedores quedan solo en los filtros de `/productos`.
- La barra inferior del header pasó de marcas a categorías: muestra solo las que caben, medidas con `useDesbordados`.
- La vista previa de producto pasó de `HoverCard` a un modal centrado que se abre tras 1 s de hover (empezó en 2 s; se sentía lenta).
- `/promociones` existe como módulo y solo muestra un estado vacío.

## 2026-11-26 — Ámbito `.tema-invertido`: un bloque en el tema contrario al de la página

**Contexto:** la tarjeta del formulario de contacto del homepage debe verse oscura en el tema claro y clara en el oscuro. Los controles comunes (`JdhInput`, `JdhSelect`, `JdhCheckbox`, `JdhButton`) no tienen variantes "sobre tinta", y crearlas para un solo bloque duplicaría estilos.

**Decisión:** la clase `.tema-invertido` (en `globals.css`) reasigna los tokens semánticos en su subárbol.

- **En el tema claro** recibe los valores del bloque `.dark`: se agregó como segundo selector de ese bloque.
- **En el tema oscuro** recibe un bloque propio con los valores claros, solo de los tokens que `.dark` sobreescribe.
- **El mapeo shadcn** (`--background`, `--primary`…) se redeclara en el ámbito con los mismos selectores. Si no, heredaría lo que ya resolvió `html`.
- **Alternativa descartada:** cambiar el `@custom-variant dark` para que también respete el ámbito. Habría subido la especificidad de todas las utilidades `dark:` de la app.

**Consecuencias:**

- El variant `dark:` sigue el tema de la página, no el del ámbito. El único caso que lo nota, el tinte `dark:bg-input/30` de inputs, select y checkbox, se neutraliza con una regla fuera de capa.
- No meter en el ámbito componentes que dependan de `dark:` para su color principal.
- Los portales (el desplegable del select, los toasts) salen del ámbito y se ven en el tema de la página.

## 2026-11-30 — Contenido institucional en Markdown (`contenido/`)

**Contexto:** la política de tratamiento de datos vivía en la tienda Shopify (`jdh.com.co/pages/copia-de-tratamiento-de-datos`), y el footer y el formulario de contacto ya enlazaban `/privacidad`, que era un 404. Hacía falta una página que cualquier persona pudiera actualizar sin saber React.

**Decisión:** los textos institucionales viven como `.md` en `contenido/` (raíz del repo). `leerDocumento()` (`src/lib/contenido.ts`, `server-only`) los lee con `fs`, toma el `# Título` para el `<h1>` y el `<title>`, y `<Markdown>` (`src/components/common/markdown.tsx`) los pinta con `react-markdown` + `remark-gfm`, con un mapeo de clases por elemento sobre los tokens de DESIGN.md. Primera página: `/privacidad`.

- Se descartó **MDX**: permite JSX dentro del texto, que es justo lo que no debe tocar quien edita una política. También se descartó **`@tailwindcss/typography`**, porque trae su propia escala y sus propios colores, que habría que pisar uno a uno para volver al monocromo.
- Se descartó un **CMS o el API**: hoy hay una sola página y cambia poco. Git ya da historial, revisión y autoría de cada cambio legal.
- El **HTML crudo se ignora** (no hay `rehype-raw`). Nadie puede colar un `<script>` ni romper el layout desde el contenido.
- No es un módulo del registro: no tiene nav, permisos ni datos de dominio. Es infraestructura compartida, como lo serán `/terminos` y `/faq`.

**Consecuencias:**

- Las páginas son **estáticas** (`○` en `next build`): el `.md` se lee en el build y queda dentro del HTML. Un cambio de texto llega con el siguiente despliegue. Si una de estas páginas pasara a dinámica, la imagen standalone no trae `contenido/` y habría que sumarlo a `outputFileTracingIncludes`.
- `.dockerignore` excluye `*.md` y ahora tiene la excepción `!contenido/**/*.md`. Sin ella, el build de la imagen falla con ENOENT.
- Guía para quien edita: `contenido/README.md`.
