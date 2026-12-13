# CLI Claude: guía para el área de TI

Editor de código en la terminal. Es un solo archivo de JavaScript (`bin/cli-claude.js`) sin dependencias, que se puede leer y auditar completo. No instala servicios, controladores ni tareas programadas, y no pide permisos de administrador.

## Qué ejecuta

| Programa | Cuándo |
|---|---|
| `node.exe` | Es el proceso del editor |
| `claude.exe` (Claude Code) | Al usar el chat o el control remoto |
| `git.exe` | Estado del proyecto abierto y revisión de actualizaciones |
| `powershell.exe` | Copiar al portapapeles, pegar imágenes y crear el acceso directo (comandos legibles, sin codificar) |
| `taskkill.exe` | Detener un proceso que el editor inició |
| `cloudflared.exe` | Solo con `/movil fuera` |
| Lo que escriba la persona | `Ctrl+T`, `Ctrl+R` y las herramientas que Claude Code use según su modo de permisos |

## Qué escribe

- Los archivos del proyecto que se editen.
- `%USERPROFILE%\.cli-claude.json` (preferencias).
- Una carpeta temporal `cli-claude-*` en `%TEMP%`, que se borra al cerrar.
- Solo si se pide: el acceso directo del menú Inicio o el perfil de Windows Terminal.

## A dónde se conecta

- Anthropic, a través de Claude Code (chat y `/remote-control`).
- GitHub, con `git fetch`, para avisar si hay versión nueva. Nada se instala sin escribir `/actualizar`.
- `/movil` abre un servidor HTTP **sin cifrar** en la red local (puerto 8765). `/movil fuera` abre un túnel de Cloudflare. Ambos están apagados por defecto.

## Modo empresa

En `%USERPROFILE%\.cli-claude.json` agregar:

```json
{ "empresa": true }
```

Desactiva `/movil` y `/movil fuera`. No desactiva `/remote-control`, que es la función de Anthropic; para restringirla, hacerlo desde la administración de la cuenta de Claude. Es una preferencia del usuario, no un bloqueo que impida cambiarla.

## Antivirus y protección (Acronis, Symantec y similares)

CLI Claude no intenta esconderse de estas herramientas ni evitarlas. No se ha probado contra las políticas de ningún producto en particular. Si alguno detiene algo, lo correcto es que TI revise la detección y decida si autoriza:

- la carpeta donde se clonó CLI Claude,
- `node.exe` y `claude.exe` al modificar archivos en las carpetas de proyectos (la protección contra ransomware vigila cambios de archivos en serie, y un asistente de código puede hacerlos).

Conviene autorizar lo mínimo necesario en vez de excluir carpetas enteras del análisis.
