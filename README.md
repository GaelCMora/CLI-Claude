<div align="center">

# ◆ CLI Claude

**Un IDE ligero para la terminal con Claude adentro.**
Explorador, editor con colores y un chat con Claude que lee y edita tu código, todo en una sola ventana.

![Node](https://img.shields.io/badge/node-%3E%3D18-3c873a?style=flat-square)
![Dependencias](https://img.shields.io/badge/dependencias-0-d97757?style=flat-square)
![Tamaño](https://img.shields.io/badge/tama%C3%B1o-~60%20KB-d97757?style=flat-square)
![Plataformas](https://img.shields.io/badge/Windows%20%C2%B7%20macOS%20%C2%B7%20Linux-lightgrey?style=flat-square)
![Licencia](https://img.shields.io/badge/licencia-MIT-blue?style=flat-square)

<img src="docs/hero.svg" alt="CLI Claude: Claude agregando soporte de teclado a una calculadora mientras el código aparece en el editor" width="100%">

</div>

---

## ¿Qué es?

CLI Claude junta en tu terminal las tres partes de un editor tipo VS Code:

| Explorador | Editor | Chat con Claude |
|---|---|---|
| Solo los archivos de tu proyecto. Cambia solo cuando Claude empieza un proyecto nuevo. | Números de línea, colores de sintaxis, pestañas, deshacer y búsqueda. | Le pides cosas y ves cómo edita tus archivos en tiempo real. |

Es **un solo archivo de JavaScript, sin dependencias**. Abre al instante y funciona en cualquier terminal.

> CLI Claude no incluye ninguna cuenta ni clave. Usa el **Claude Code que tú tengas instalado y con tu propia sesión**. Cada persona lo configura con su cuenta, y nada de lo que escribes pasa por terceros.

---

## Instalación

### 1. Requisitos

- **[Node.js](https://nodejs.org) 18 o más reciente**
- **[Claude Code](https://docs.claude.com/en/docs/claude-code)** instalado y con sesión iniciada:

```bash
npm install -g @anthropic-ai/claude-code
claude          # la primera vez te pide iniciar sesión con tu cuenta
```

### 2. Instalar CLI Claude

**Windows** (PowerShell o Windows Terminal):

```powershell
git clone https://github.com/GaelCMora/CLI-Claude.git
cd CLI-Claude
npm link
```

**Linux y macOS:**

```bash
git clone https://github.com/GaelCMora/CLI-Claude.git
cd CLI-Claude
npm link            # si pide permisos: sudo npm link
```

Listo: ya tienes el comando `cli-claude` en cualquier terminal.

> **Linux:** funciona en cualquier terminal moderna (GNOME Terminal, Konsole, Kitty, Alacritty, WezTerm…). Para que `Alt+←/→` y `Alt+↑/↓` funcionen, la terminal debe mandar la tecla Alt como *Meta*, que es lo normal. `Ctrl+R` usa `python3`, y para los `.ps1` usa `pwsh`.

> **Sin instalar:** también puedes correrlo directo con `node bin/cli-claude.js`.

### 3. Abrirlo

```bash
cd mi-proyecto
cli-claude              # abre la carpeta actual
cli-claude ruta/        # abre otra carpeta
cli-claude app.js       # abre un archivo
```

> **Tip:** en Windows se ve mejor en **Windows Terminal**, porque usa colores de 24 bits.

### Actualizar

CLI Claude revisa solo si hay una versión nueva al abrirse. Si la hay, verás **⬆ /actualizar** arriba del chat:

- **Se aplica al momento, sin cerrar:** escribe `/actualizar` y CLI Claude descarga la versión nueva y se reinicia solo en un instante. Conserva tus pestañas, el cursor, los cambios sin guardar y la conversación con Claude. Si Claude está trabajando, espera a que termine para no cortarlo.
- **Para confirmar:** la versión siempre aparece arriba a la izquierda (`◆ CLI Claude v1.3.0`), y también puedes usar `/version`.
- **No borra nada:** tus proyectos, archivos y conversaciones no se tocan. Si modificaste el código de CLI Claude, no se sobrescribe; te avisa para que decidas.
- **Desde la terminal:** también puedes usar `cli-claude --update`.

> **¿Tienes una versión anterior a la 1.3.0?** Esas versiones no se reinician solas al actualizar. Después de `/actualizar`, cierra con `Ctrl+Q` y vuelve a abrir una vez; desde la 1.3.0 ya no hace falta. Si tienes la 1.0.0, que no tenía `/actualizar`, actualiza a mano una vez:
> ```bash
> cd CLI-Claude
> git pull
> ```

---

## Cómo se usa

Al abrirlo, el cursor está en el chat. Escribe lo que necesitas y presiona **Enter**:

```
❯ crea una calculadora en HTML con botones y estilos bonitos
❯ explícame qué hace la función calcular
❯ hay un error en la línea 20, arréglalo
```

Mientras trabaja vas viendo:

- **Cada paso** que da (`› Read app.js`, `› Edit app.js`).
- **El archivo que edita**, que se abre solo en el editor del centro en la línea del cambio.
- **El explorador**, que se cambia solo cuando crea un proyecto nuevo. Presiona `Backspace` en el explorador o escribe `/volver` para regresar a la carpeta anterior.

Claude sabe qué archivo tienes abierto y en qué línea está tu cursor, así que basta con decir *"arregla esto"*.

---

## Comandos del chat

Escribe `/` y aparece la lista de comandos. `Tab` completa y `Enter` ejecuta.

<img src="docs/cmds.svg" alt="Lista de comandos que aparece al escribir / en el chat" width="100%">

| Comando | Qué hace |
|---|---|
| `/resume` | **Seguir una conversación anterior** de cualquier proyecto: carga el historial y abre su carpeta. |
| `/rewind` | **Regresar en el tiempo:** eliges un mensaje anterior y se deshacen los cambios que Claude hizo a tus archivos desde ahí. La conversación también regresa a ese punto. |
| `/remote-control` | **Seguir desde el celular o la web:** activa el control remoto en un solo paso. Abre [claude.ai/code](https://claude.ai/code) o la app de Claude y entra a la sesión. Escribe `/exit` para volver al IDE. |
| `/modelo` | **Selector de modelo:** Opus, Sonnet o Haiku, con las flechas. El modelo activo se ve arriba del chat. |
| `/tema` | **Cambiar colores:** Claude, Medianoche, Bosque, Uva o Claro. Se ven en vivo mientras te mueves por la lista, `Esc` deja los colores que tenías y tu elección se guarda. |
| `/version` | Ver qué versión tienes abierta. |
| `/nuevo` | Empezar una conversación nueva. |
| `/permisos` | Permitir que Claude ejecute comandos (instalar paquetes, correr pruebas…). Vuelve a escribirlo para quitar el permiso. |
| `/add-dir ruta` | Darle acceso a otra carpeta. |
| `/proyecto ruta` · `/volver` | Cambiar de carpeta en el explorador, o regresar a la anterior. |
| `/claude` | Abrir Claude Code completo en la misma conversación. |
| `/compact`, `/init`, `/review`, `/mcp`, `/agents`, `/hooks`, `/memory`, `/config`, `/status`, `/usage`, `/login`, `/doctor`… | Abren Claude Code completo en la misma conversación y corren el comando. Escribe `/exit` para volver al IDE. |

### Seguir donde te quedaste: `/resume`

Tus conversaciones anteriores aparecen agrupadas por fecha (Hoy, Ayer, Esta semana…). En cada una ves el proyecto, cuántos mensajes tiene y el último que enviaste. **Escribe para buscar**, elige con las flechas y presiona `Enter`: se carga el historial y se abre la carpeta del proyecto.

<img src="docs/resume.svg" alt="Selector de /resume con conversaciones agrupadas por fecha y un buscador" width="100%">

### Elegir modelo: `/modelo`

<img src="docs/model.svg" alt="Selector de modelos con Opus, Sonnet y Haiku" width="100%">

### Permisos

| Modo | Claude puede |
|---|---|
| **Normal** (el inicial) | Leer, crear y editar archivos del proyecto. |
| **`/permisos`** | Además, ejecutar comandos en tu terminal **sin preguntarte cada vez**. Úsalo solo en proyectos en los que confíes. |

---

## Atajos de teclado

<img src="docs/help.svg" alt="Pantalla de bienvenida con todos los atajos de teclado" width="100%">

| Atajo | Acción | Atajo | Acción |
|---|---|---|---|
| `Ctrl+L` | Ir al chat / ocultarlo | `Ctrl+E` | Pasar entre explorador, editor y chat |
| `Ctrl+S` | Guardar | `Ctrl+B` | Mostrar u ocultar el explorador |
| `Ctrl+P` | Buscar archivo por nombre | `Ctrl+N` | Nuevo archivo o carpeta (`/` al final) |
| `Ctrl+F` · `F3` | Buscar · siguiente | `Ctrl+G` | Ir a una línea |
| `Ctrl+Z` · `Ctrl+Y` | Deshacer · rehacer | `Ctrl+D` | Duplicar línea |
| `Ctrl+X` · `C` · `V` | Cortar · copiar · pegar línea | `Alt+↑` · `Alt+↓` | Mover línea |
| `Alt+←` · `Alt+→` | Cambiar de pestaña | `Ctrl+W` | Cerrar pestaña |
| `Ctrl+R` | Ejecutar el archivo abierto | `Ctrl+T` | Correr un comando de terminal |
| `Esc` | Detener a Claude mientras responde | `F1` | Ver la ayuda |
| `Ctrl+Q` | Salir | | |

`Ctrl+R` sabe ejecutar: JavaScript, TypeScript, Python, PowerShell, Bash, Batch, Go, Ruby, PHP, Java, Lua y HTML (lo abre en el navegador).

---

## Lenguajes con colores

JavaScript · TypeScript · Python · JSON · HTML/XML · CSS/SCSS · Markdown · PowerShell · Shell · C/C++ · C# · Java · Go · Rust · Kotlin · Swift · PHP · SQL · YAML/TOML

---

## Privacidad

- **Sin cuentas ni claves:** el proyecto no guarda ninguna, ni envía datos a ningún servidor propio.
- **Tu propia sesión:** el chat usa el comando `claude` de tu equipo con la sesión que iniciaste tú. Cada persona usa su cuenta.
- **Tus conversaciones se quedan en tu equipo:** las guarda Claude Code, como siempre, y `/resume` las lee de ahí.

---

## Problemas comunes

<details>
<summary><b>"No pude iniciar claude"</b></summary>

Claude Code no está instalado o no está en el PATH. Instálalo con `npm install -g @anthropic-ai/claude-code` y ejecuta `claude` una vez para iniciar sesión.
</details>

<details>
<summary><b>Claude dice que no tiene permiso para una carpeta</b></summary>

Claude solo trabaja dentro de la carpeta donde abriste `cli-claude`. Ábrelo desde la carpeta de tu proyecto o usa `/add-dir ruta`.
</details>

<details>
<summary><b>"Sin permiso para: Bash / PowerShell"</b></summary>

En el modo normal Claude no ejecuta comandos. Escribe `/permisos` si quieres que pueda hacerlo.
</details>

<details>
<summary><b>Se ven caracteres raros o sin colores</b></summary>

Usa una terminal moderna con color de 24 bits: Windows Terminal, iTerm2, Kitty, Alacritty o la terminal de VS Code.
</details>

---

<div align="center">

Hecho con ◆ para programar sin salir de la terminal · Licencia [MIT](LICENSE)

</div>
