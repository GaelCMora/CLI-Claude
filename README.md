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

CLI Claude junta en tu terminal las tres partes de un editor de código de escritorio:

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

### Tenerlo en el menú de Windows Terminal

```powershell
cli-claude --install-terminal
```

Cierra y vuelve a abrir Windows Terminal: **CLI Claude** aparece con su ícono en el menú **˅**, junto a PowerShell y Símbolo del sistema. No modifica tu configuración; para quitarlo usa `cli-claude --uninstall-terminal`.

### Buscarlo desde el menú Inicio

```powershell
cli-claude --install-menu
```

Presiona la tecla **Windows**, escribe **CLI Claude** y Enter, igual que con cmd. Puedes anclarlo a Inicio o a la barra de tareas con clic derecho. En Linux aparece en tu menú de aplicaciones. Para quitarlo: `cli-claude --uninstall-menu`.

### Desde el celular: `/movil`

<img src="docs/movil.png" alt="CLI Claude visto desde el celular" width="320">

**Lo que puedes hacer desde el celular:**
- Ver y seguir **la misma conversación** que en tu computadora, con tu tema y tu idioma.
- Escribirle a Claude, **parar** una respuesta y **ejecutar el plan** del orquestador.
- **Tomar una foto** o elegirla de la galería para que Claude la vea.
- Ver negritas, código y **tablas** con formato, y los cambios de cada archivo en verde y rojo.
- **Copiar** un mensaje, un bloque de código o una tabla con los botones **⧉**.
- Ver tu **uso** de 5 horas y semanal, con la hora en que se reinicia.
- Usarlo desde cualquier red con `/movil fuera`.

Es la misma conversación en tu celular: se ve como el CLI, con tu tema, y puedes escribir, mandar fotos, parar a Claude y ejecutar un plan del orquestador.

| Comando | Desde dónde funciona |
|---|---|
| `/movil` | Tu misma red WiFi |
| `/movil fuera` | Cualquier red (datos móviles incluidos) |
| `/movil-off` | Lo apaga |

Aparece una dirección y una clave. Abre la dirección en el navegador del celular y escribe la clave.

**Para `/movil fuera`** instala una sola vez `cloudflared` (gratis, sin cuenta) y abre CLI Claude de nuevo:

```powershell
winget install --id Cloudflare.cloudflared
```

El túnel sale desde tu computadora: no abre puertos ni muestra tu IP. La dirección cambia cada vez.

**Seguridad**
- Quien tenga la dirección y la clave puede pedirle cambios a Claude en tu computadora: no las compartas.
- La clave vence en 5 minutos, sirve una vez y se anula tras 5 intentos fallidos.
- Los comandos con `/` no se aceptan desde el celular, y desde fuera tampoco el modo Todo.
- El tráfico del túnel pasa por Cloudflare, que lo cifra hasta sus servidores y de ahí a tu computadora.
- En una computadora del trabajo, revisa que las reglas de tu empresa permitan túneles.

### Límites de uso para otros programas

Si quieres mostrar tu uso en otro lado (luces del teclado, un widget), agrega a `~/.cli-claude.json` un comando como lista:

```json
"limitsCommand": ["py", "C:\\ruta\\mi_script.py", "limites"]
```

Cada vez que Claude informa los límites, CLI Claude lo ejecuta y le manda por stdin un JSON con `five_hour` y `seven_day`. Solo en Windows; si falla, se ignora.

### Copiar lo que te responde Claude

Cada mensaje tiene un botón **⧉ copiar**: haz clic y queda en tu portapapeles. Los bloques de código y las tablas tienen su propio botón (las tablas se pegan directo en Excel). `/copiar` sigue copiando el último bloque de código sin usar el mouse.

### Idioma

CLI Claude usa el idioma de tu equipo: español o inglés. Para cambiarlo escribe `/idioma en` o `/idioma es`, o `/idioma` para elegirlo con las flechas. Se recuerda para la próxima vez.

### Actualizar

CLI Claude revisa solo si hay una versión nueva al abrirse. Si la hay, verás **↑ /actualizar** arriba del chat:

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

La primera vez, un **tutorial de 5 pasos** te enseña lo esencial; lo puedes volver a ver con `/tutorial`.

Después, al abrirlo, el panel central muestra **tus conversaciones recientes**: con ↑↓ y Enter (o el número 1-9) sigues donde te quedaste, con la carpeta del proyecto ya abierta. Si prefieres empezar de cero, solo escribe lo que necesitas y presiona **Enter**:

```
❯ crea una calculadora en HTML con botones y estilos bonitos
❯ explícame qué hace la función calcular
❯ hay un error en la línea 20, arréglalo
```

Mientras trabaja vas viendo:

- **Qué está haciendo y cuánto lleva:** `✻ Cocinando… 12s · ↓ 1.4k tokens · Esc para detener`.
- **Cada paso** que da, con las líneas que agregó y quitó: `› Edit app.js +5 −1`.
- **El archivo que edita**, que se abre solo en el editor del centro, con una **barra verde** junto a cada línea que cambió. Si no te gusta el cambio, `Ctrl+Z` en el editor lo deshace.
- **El explorador**, que se cambia solo cuando crea un proyecto nuevo. Presiona `Backspace` en el explorador o escribe `/volver` para regresar a la carpeta anterior.
- **Al terminar:** cuántos tokens gastó y qué tan grande va la conversación.

**¿Quieres mostrarle algo?** Copia una captura (`Win+Shift+S` en Windows) y presiona **`Alt+V`** en el chat, o arrastra un archivo de imagen a la terminal. Aparece **`[Imagen 1]`** en tu mensaje; con `Backspace` la quitas.

**¿Quieres que vea un pedazo de código?** Selecciónalo en el editor y presiona **`Ctrl+K`**: se agrega como `[app.js:10-20]`. También puedes escribir **`@`** y el nombre de un archivo, con autocompletado.

### Si un cambio de Claude no te gusta

Claude edita los archivos directo y una barra verde marca las líneas que cambió. Para deshacer:

- **`/rewind`** regresa archivos y conversación a un mensaje anterior.
- **`/rechazar`** deshace todos los cambios de la última respuesta; **`Alt+R`** solo los del archivo abierto.
- **`/revisar`** lista los archivos que cambió.

### Terminal integrada

`Ctrl+T` abre un panel abajo del editor para correr comandos (`npm run dev`, `git status`…) sin salir del IDE, y `Ctrl+R` ejecuta ahí el archivo abierto. `Alt+T` muestra u oculta el panel y `Ctrl+C` detiene el comando. Para programas que te piden escribir algo (interactivos), usa `/claude` o tu terminal normal.

**¿Se te ocurrió otra cosa mientras trabaja?** Escríbela y presiona Enter: queda **en cola (◷)** y se envía sola en cuanto termine.

Claude sabe qué archivo tienes abierto y en qué línea está tu cursor, así que basta con decir *"arregla esto"*.

### Modos: Manual, Auto, Plan y Todo

Cambia de modo con **⇧Tab** en el chat o con `/modo`. El modo activo se ve abajo del chat:

| Modo | Claude puede |
|---|---|
| **▸ Manual** (el inicial) | Leer, crear y editar archivos. No ejecuta comandos. |
| **⏵⏵ Auto** | Decide solo: edita y ejecuta lo que es seguro. |
| **‖ Plan** | Solo analiza y te propone un plan, sin cambiar nada. Ideal antes de un cambio grande. |
| **↯ Todo** | Edita y ejecuta cualquier comando sin preguntar. Úsalo solo en proyectos en los que confíes. |

### Barra de uso

Junto al modo aparece cuánto llevas de tu límite de Claude: **5h ▰▰▰▰▰▱▱▱▱▱ 51%** y **sem ▰▰▰▰▱▱▱▱▱▱ 46%**. Se pone amarilla después del 60% y roja después del 85%, para que no te quedes sin mensajes a la mitad de algo. Al lado de cada barra, **↻** indica a qué hora se reinicia ese límite (con el día si no es hoy).

### Orquestador: `/orquestar` (ahorra tokens)

Cada modelo hace lo que mejor le sale, y lo caro se usa poco:

| Pedido | Qué pasa |
|---|---|
| Pregunta corta ("¿qué hace esta función?") | Va directo a **Haiku**, el más barato. |
| Tarea chica ("cambia el color del botón") | Va directo a **Sonnet**. No se orquesta, para no gastar de más. |
| Tarea grande ("implementa un sistema de usuarios") | **Haiku** decide qué buscar → el IDE busca en tus archivos (**0 tokens**) → **Opus** arma un plan → tú lo revisas → **Sonnet** lo ejecuta. |

- Elegir el camino lo decide el IDE con reglas, sin gastar tokens.
- Haiku y Opus corren sin herramientas y con instrucciones mínimas: Opus planea con ~3–5k tokens, cuando Claude Code completo arranca con ~28k.
- Cuando aparece el plan: **Enter** lo ejecuta, escribe ajustes y Enter para corregirlo, o `/cancelar`.
- `/orquestar` lo enciende o apaga (se recuerda). `/orquestar <tarea>` fuerza el plan completo para esa tarea aunque parezca chica.
- En modo Plan se queda en el plan de Opus, sin cambiar nada.

#### Con y sin orquestador

| | Sin orquestador | Con orquestador |
|---|---|---|
| **Pregunta corta** | Usa el modelo que elegiste en `/modelo` (si es Opus, lo pagas como Opus) | Haiku directo |
| **Tarea chica** | El modelo que elegiste | Sonnet directo, sin pasos extra |
| **Tarea grande** | Un solo modelo explora, piensa y edita todo | Haiku busca, Opus solo planea, Sonnet edita |
| **Explorar el código** | El modelo busca y lee archivos, y cada búsqueda vuelve a enviar todo lo anterior | El IDE busca en tus archivos: **0 tokens** |
| **Arranque de cada llamada** | ~28k tokens (instrucciones y herramientas de Claude Code) | Haiku y Opus: ~600 tokens; Sonnet sí arranca completo porque es el que edita |
| **Uso de Opus** | Todo el trabajo, si lo tienes elegido | Solo el plan: ~3–5k tokens |
| **Antes de cambiar archivos** | Empieza directo | Ves el plan y lo puedes ajustar |
| **Cuándo conviene** | Tareas de un paso, o si quieres un solo modelo de principio a fin | Uso diario, sobre todo si se te acaban los límites |

**Mediciones reales en este repo:**
- Dejar a un modelo explorar libre para ubicar dónde agregar un comando: **~300k tokens** de entrada en 12 búsquedas.
- Con el orquestador, para la misma tarea, el plan de Opus usó **3.3k tokens** de entrada y salió con archivos, funciones y líneas exactas.

Los números cambian según tu proyecto y tu pedido.

**Cuándo apagarlo:** si una tarea necesita que el mismo modelo piense *mientras* edita, por ejemplo depurar algo difícil probando y corrigiendo, usa `/orquestar` para apagarlo y elige Opus en `/modelo`.

### Gasta menos tokens

CLI Claude te avisa cuando una conversación ya es muy larga y te sugiere `/compact` o `/nuevo`. `/consejos` muestra lo que llevas gastado y las mejores prácticas:

- **Un tema por conversación:** cada mensaje reenvía toda la conversación anterior.
- **Sé específico:** "en `src/app.js`, la función `calcular`…" evita que Claude lea de más.
- **Elige el modelo según la tarea:** Haiku o Sonnet para cambios simples, Opus para lo difícil.
- **Abre el IDE en la carpeta del proyecto**, no en todo el disco.

---

## Comandos del chat

Escribe `/` y aparece la lista de comandos. `Tab` completa y `Enter` ejecuta.

<img src="docs/cmds.svg" alt="Lista de comandos que aparece al escribir / en el chat" width="100%">

| Comando | Qué hace |
|---|---|
| `/resume` | **Seguir una conversación anterior** de cualquier proyecto: carga el historial y abre su carpeta. |
| `/rewind` | **Regresar en el tiempo:** eliges un mensaje anterior y se deshacen los cambios que Claude hizo a tus archivos desde ahí. La conversación también regresa a ese punto. |
| `/remote-control` | **La misma conversación en la app de Claude:** lo que escribes en el IDE se ve en el celular y al revés. El chat te da el link; ábrelo en la app de Claude o en [claude.ai/code](https://claude.ai/code). Deja CLI Claude abierto mientras lo usas; `/remote-off` lo apaga. |
| `/skills` | **Tus skills:** las tuyas, las del proyecto y las de plugins, agrupadas y con buscador. También aparecen marcadas con ★ al escribir `/`. |
| `/orquestar` | **Orquestador:** Haiku busca, Opus planea y Sonnet ejecuta. Lo chico va directo, sin gastar de más. |
| `/modelo` | **Selector de modelo:** Opus, Sonnet o Haiku, con las flechas. El modelo activo se ve arriba del chat. |
| `/cuenta` | **Cambiar de cuenta:** suscripción de Claude, API (Anthropic Console) o SSO, abriendo tu navegador; para Bedrock, Vertex o Foundry abre la pantalla oficial. También muestra la cuenta actual y cierra sesión. El cambio aplica a todo Claude Code en tu equipo. |
| `/modo` | Manual, Auto, Plan o Todo (también con ⇧Tab). |
| `/tema` | **11 temas** con vista previa en vivo. `Esc` deja los colores que tenías y tu elección se guarda. |
| `/create-theme …` | **Describe tu tema y Claude lo crea:** `/create-theme cyberpunk morado con verde neón`. Se guarda y aparece en `/tema` con ★. |
| `/consejos` | Tokens gastados en la sesión y cómo gastar menos. |
| `/rendimiento` | RAM y CPU que está usando CLI Claude. |
| `/version` | Ver qué versión tienes abierta. |
| `/nuevo` | Empezar una conversación nueva. |
| `/add-dir ruta` | Darle acceso a otra carpeta. |
| `/proyecto ruta` · `/volver` | Cambiar de carpeta en el explorador, o regresar a la anterior. |
| `/claude` | Abrir Claude Code completo en la misma conversación. |
| `/compact` | **Resume la conversación sin salir del IDE**, y te dice cuánto bajó (por ejemplo `26k → 6.3k tokens`). Claude conserva lo importante. |
| `/init`, `/review`, `/security-review` y tus skills | Corren dentro del IDE, como cualquier mensaje. |
| `/mcp`, `/agents`, `/hooks`, `/memory`, `/config`, `/status`, `/usage`, `/login`, `/doctor`… | Necesitan la pantalla de Claude Code: la abren en la misma conversación. Escribe `/exit` para volver al IDE. |

### Seguir donde te quedaste: `/resume`

Tus conversaciones anteriores aparecen agrupadas por fecha (Hoy, Ayer, Esta semana…). En cada una ves el proyecto, cuántos mensajes tiene y el último que enviaste. **Escribe para buscar**, elige con las flechas y presiona `Enter`: se carga el historial y se abre la carpeta del proyecto. Aunque la conversación haya empezado en `E:\`, el explorador va directo a la carpeta donde trabajó Claude, por ejemplo `E:\Calculator widget`.

<img src="docs/resume.svg" alt="Selector de /resume con conversaciones agrupadas por fecha y un buscador" width="100%">

### Elegir modelo: `/modelo`

<img src="docs/model.svg" alt="Selector de modelos con Opus, Sonnet y Haiku" width="100%">

### Temas: `/tema` y `/create-theme`

Claude, Medianoche, Bosque, Uva, Océano, Atardecer, Ártico, Neón, Café, Alto contraste y Claro. También puedes crear el tuyo describiéndolo con `/create-theme`.

<img src="docs/themes.svg" alt="Selector de temas con vista previa" width="100%">

Los temas creados se guardan en `~/.cli-claude.json`, en `customThemes`. Puedes editarlos a mano o compartirlos.

---

## Ligero de verdad

| | RAM aproximada |
|---|---|
| **CLI Claude** | **~40 MB** (medido con un proyecto abierto; `/rendimiento` te muestra el tuyo) |
| Un editor de escritorio típico con extensiones | cientos de MB a más de 1 GB, según extensiones y proyecto |

La RAM de CLI Claude se ve siempre en la esquina inferior derecha. Mientras Claude responde, el proceso `claude` usa su propia memoria aparte y se cierra al terminar cada respuesta.

**Y además:**
- **Mouse:** clic en archivos, pestañas y código. La rueda desplaza el archivo sin mover el cursor y arrastrar selecciona código. Para seleccionar con la terminal (por ejemplo, el texto del chat), mantén `Shift` mientras arrastras.
- **Git:** los archivos modificados se ven en amarillo (`M`), los nuevos en verde (`U`) y los borrados en rojo (`D`). Abajo a la derecha ves la rama, el servidor (GitHub, Gitea, GitLab…) y cuántos commits faltan por subir (↑) o por bajar (↓).
- **Seleccionar y copiar:** `Shift+flechas`, arrastrar el mouse o `Ctrl+A`; `Ctrl+C` copia al portapapeles de tu sistema.
- **Buscar en todo el proyecto:** `Alt+F`.
- **Archivos grandes:** los colores de sintaxis se guardan en caché, así que el editor no se traba.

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
| `Ctrl+X` · `Ctrl+C` | Cortar · copiar (selección o línea) | `Alt+↑` · `Alt+↓` | Mover línea |
| `Alt+←` · `Alt+→` | Cambiar de pestaña | `Ctrl+W` | Cerrar pestaña |
| `Alt+1…9` | Ir a la pestaña 1…9 | `Alt+V` | Pegar imagen en el chat |
| `Shift+flechas` | Seleccionar texto | `Ctrl+A` | Seleccionar todo |
| `Ctrl+K` | Mandar la selección a Claude | `Alt+F` | Buscar en todo el proyecto |
| `Alt+A` · `Alt+R` | Aceptar · rechazar el cambio de Claude | `Alt+T` | Mostrar / ocultar la terminal |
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
- **Carpetas de confianza:** si un proyecto trae ajustes que ejecutan cosas solas, te avisa y espera a que escribas `/confiar`.
- **Equipos de empresa:** la [guía para TI](docs/para-ti.md) explica qué ejecuta, qué escribe y a dónde se conecta, y cómo activar el modo empresa.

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

En el modo **Manual** Claude no ejecuta comandos. Cambia a **Auto** o **Todo** con ⇧Tab.
</details>

<details>
<summary><b>Claude dejó de responder o dice que tu sesión venció</b></summary>

Tu sesión de Claude Code caducó. Ejecuta `claude auth login` en una terminal, inicia sesión y vuelve a abrir CLI Claude.
</details>

<details>
<summary><b>Se ven caracteres raros o sin colores</b></summary>

Usa una terminal moderna con color de 24 bits: Windows Terminal, iTerm2, Kitty, Alacritty, WezTerm o GNOME Terminal.
</details>

---

<div align="center">

Hecho con ◆ para programar sin salir de la terminal · Licencia [MIT](LICENSE)

</div>
