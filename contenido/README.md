# Contenido editable del catálogo

Textos institucionales que se muestran en la web y que puede actualizar
cualquier persona, sepa programar o no. Cada archivo `.md` es una página.

| Archivo                               | Página en la web |
| ------------------------------------- | ---------------- |
| `legal/politica-tratamiento-datos.md` | `/privacidad`    |

## Cómo cambiar un texto

1. Abra el archivo `.md` (en GitHub basta con el ícono del lápiz, ✏️).
2. Edite el texto como en un documento normal. Guarde (en GitHub: _Commit changes_).
3. El cambio aparece en la web en el siguiente despliegue.

## Formato básico (Markdown)

| Para obtener…                 | Escriba…                                          |
| ----------------------------- | ------------------------------------------------- |
| Título de la página           | `# Título` (solo uno, en la primera línea)        |
| Sección (con línea divisoria) | `## 1. Nombre de la sección`                      |
| Subsección                    | `### 1.1 Nombre`                                  |
| Negrita                       | `**texto**`                                       |
| Lista con viñetas             | `- elemento` (un elemento por línea)              |
| Lista numerada                | `1. elemento`                                     |
| Enlace                        | `[texto visible](https://direccion.com)`          |
| Correo o URL clicables        | Escríbalos tal cual: `protecciondatos@jdh.com.co` |
| Párrafo nuevo                 | Deje una línea en blanco entre párrafos           |

Tablas, si hacen falta:

```
| Columna A | Columna B |
| --------- | --------- |
| dato      | dato      |
```

No se puede pegar HTML. Si lo pega, la web lo ignora. Así nadie rompe la
página por accidente.

## Agregar una página nueva (requiere a alguien de desarrollo)

Cree el `.md` aquí y pídale a desarrollo una ruta que lo lea con
`leerDocumento("<carpeta>/<archivo>.md")`. Use `src/app/(catalogo)/privacidad/page.tsx`
como modelo; son unas 25 líneas.
