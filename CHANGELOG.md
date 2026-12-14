# Cambios

## 1.17.2

- Al autocompactarse la conversación, CLI Claude ahora lo dice en el chat: "Conversación autocompactada".

## 1.17.1

- `/cuenta` ya no abre la pantalla completa de Claude Code: muestra el enlace de inicio de sesión en CLI Claude y abre el navegador.

## 1.17.0

- `/cuenta`: inicia sesión con otra cuenta (suscripción, API o SSO) abriendo el navegador, o con Bedrock, Vertex y Foundry; muestra la cuenta actual y cierra sesión.

## 1.16.0

- Seguridad: en Windows los programas se lanzan con su ruta completa; un `git.exe` o `powershell.exe` falso dentro de un proyecto ya no se ejecuta.
- Seguridad: las carpetas con hooks, servidores MCP o permisos propios piden `/confiar` antes de usar Claude.
- Seguridad: no se consulta `git status` si el `.git/config` del proyecto define filtros.
- Antivirus: el acceso directo ya no usa comandos codificados y `Ctrl+R` respeta la política de PowerShell del equipo.
- Modo empresa (`"empresa": true`) que apaga `/movil`, y guía para TI en `docs/para-ti.md`.

## 1.15.0
- **`/remote-control` ahora es la misma conversación:** lo que escribes en el IDE se ve en la app de Claude y al revés, sin crear copias ni salir del IDE. Necesita que CLI Claude siga abierto.

## 1.14.2
- Diagnóstico temporal: un clic en el chat avisa en qué fila cayó y si hay botón de copiar ahí.

## 1.14.1
- El botón que presionas cambia a **✓ copiado** por unos segundos. Si el portapapeles de Windows falla, aparece un aviso.

## 1.14.0
- **Botones ⧉ copiar:** en cada mensaje, y además en cada bloque de código y en cada tabla. En la computadora se usan con un clic y en el celular con un toque. Las tablas se copian listas para pegar en Excel.

## 1.13.0
- **Hora de reinicio:** junto a las barras de uso (5 horas y semanal) aparece a qué hora se reinician, también en el celular.
- **Chat con formato:** negritas, `código`, viñetas y tablas alineadas, en la computadora y en el celular.

## 1.12.1
- **Arreglado: pegar un párrafo ya no lo manda en varios mensajes.** El cuadro de entrada muestra hasta 6 líneas, y el mensaje conserva sus saltos de línea.

## 1.12.0
- **Límites de uso para tus programas:** con `limitsCommand` en `~/.cli-claude.json`, CLI Claude le pasa el uso de 5 horas y semanal como JSON (solo Windows).

## 1.11.0
- **El celular se ve como el CLI:** con los colores de tu tema, en tu idioma y con los +/− en verde y rojo.
- **Foto desde el celular:** toma una o elige de la galería y Claude la ve.
- **`/movil fuera`:** úsalo desde cualquier red por un túnel cifrado de Cloudflare (necesita `cloudflared`). Clave de 8 caracteres; se anula tras 5 intentos fallidos y el modo Todo queda bloqueado desde fuera.
- **Avisos más suaves** en el chat: solo la marca lleva color.
- **Arreglado:** al leer una foto temporal, el explorador ya no se cambia a la carpeta temporal.

## 1.10.1
- **Arreglo para la pantalla descuadrada tras `/actualizar`:** el reinicio deja la terminal limpia, el tamaño de la ventana se revisa solo y, si no cuadra, el texto se recorta en vez de desplazar la pantalla.
- Reiniciar ya no deja ocupado el puerto de `/movil`.

## 1.10.0
- **`/movil`: el mismo chat desde el celular.** Escribe `/movil`, abre la dirección que aparece en tu celular (misma WiFi) y escribe la clave de 6 dígitos. Ves la conversación y escribes a Claude, y `Parar` detiene la respuesta. `/movil-off` lo apaga. La clave vence en 5 minutos y sirve una sola vez. Los comandos con `/` se escriben en la computadora.

## 1.9.2
- **Arreglado:** el IDE se cerraba al empezar a esperar la respuesta de Claude (error `WORDS is not defined`).

## 1.9.1
- **Más textos en inglés:** avisos, errores, menús de cambios, terminal, control remoto y las listas de skills y modelos.

## 1.9.0
- **Idioma:** CLI Claude usa el idioma de tu equipo (español o inglés). Cámbialo con `/idioma en` o `/idioma es`; se recuerda. Ya está en inglés: menú de comandos, modos, ayuda de teclas, tutorial, pantalla de inicio, barras y nombres de modelos. Los avisos y errores siguen en español por ahora.

## 1.8.0
- **Orquestador (`/orquestar`):** cada modelo hace lo suyo para gastar menos.
  - Las preguntas cortas van a Haiku y las tareas chicas directo a Sonnet, sin pasos de más.
  - Las tareas grandes pasan por cuatro etapas: Haiku decide qué buscar, el IDE busca en tus archivos sin gastar tokens, Opus arma un plan que puedes ajustar y Sonnet lo ejecuta.
  - Haiku y Opus corren sin herramientas y con instrucciones mínimas: ~3k tokens en vez de ~28k.

## 1.7.1
- **Búscalo como cmd:** `cli-claude --install-menu` lo agrega al menú Inicio con su ícono (en Linux, al menú de aplicaciones). Tecla Windows → "CLI Claude" → Enter. `--uninstall-menu` lo quita.

## 1.7.0
- **Tutorial de bienvenida:** la primera vez que abres CLI Claude, 5 pasos cortos te enseñan lo esencial (las tres partes de la pantalla, cómo pedirle cosas a Claude, comandos y modos, cómo no perder tu trabajo y atajos). → o Enter avanzan, ← regresa, Esc lo salta. `/tutorial` lo vuelve a mostrar.

## 1.6.7
- **`/compact` dentro del IDE:** ya no abre Claude Code completo. Resume la conversación en segundo plano y muestra cuánto bajó (`26k → 6.3k tokens`).
- **`/init`, `/review` y `/security-review`** también corren dentro del IDE.
- **Arreglado:** las skills y los comandos con `/` no se reconocían porque el contexto del IDE iba antes del comando. Ahora va después.

## 1.6.6
- **+ en verde y − en rojo** en cada edición de Claude (`› Edit app.js +5 −1`).
- **Conteo exacto:** en archivos grandes con cambios separados salían números enormes (`+2401 −2342`). Ahora se usa el algoritmo de Myers (el de `git diff`) y cada edición cuenta solo sus propias líneas.

## 1.6.5
- **Inicio con tus sesiones recientes:** al abrir CLI Claude, el panel central muestra las últimas 7 conversaciones. ↑↓ y Enter (o 1-9) para continuar; empieza a escribir para una nueva. Se desactiva con `"startScreen": false` en `~/.cli-claude.json`.
- **Sin avisos de revisión:** Claude cambia los archivos directo, sin el aviso "Alt+A aceptar / Alt+R rechazar". Si algo no te gusta, `/rewind` o `/rechazar` siguen disponibles.
- `/resume` y el inicio ya no muestran conversaciones de la carpeta temporal (temas viejos de `/create-theme`, pruebas).

## 1.6.4
- **`/create-theme` ya no deja conversaciones sueltas:** la llamada que genera los colores no se guarda, así que no aparece en `/resume`.

## 1.6.3
- **CLI Claude en el menú de Windows Terminal:** `cli-claude --install-terminal` lo agrega con su ícono, junto a PowerShell; `--uninstall-terminal` lo quita. No modifica tu configuración.

## 1.6.2
- **Todos los comandos a la vista:** al escribir `/`, con ↑↓ recorres la lista completa (comandos y skills). La lista avanza sola, muestra cuántos hay (`13 de 107`) y Enter ejecuta el que tengas marcado.

## 1.6.1 · seguridad
- **Claude se lanza sin shell:** antes, en Linux y macOS, una carpeta llamada `$(comando)` podía ejecutar ese comando al usar `/add-dir`, imágenes o el control remoto.
- **Modelos e ids de sesión validados:** un modelo como `--dangerously-skip-permissions` ya no puede colarse como opción.
- **Texto neutralizado al dibujar:** un archivo, un nombre de archivo o una respuesta ya no pueden mandar códigos de control a la terminal (por ejemplo, OSC 52 para cambiar el portapapeles).
- **`Ctrl+R` con nombres especiales:** el nombre del archivo se escapa y ya no puede ejecutar comandos.
- **Git con `core.fsmonitor` desactivado:** abrir un repo descargado ya no puede ejecutar código.
- **Temporales privados:** las imágenes y el estado van a una carpeta propia `0700` que se borra al cerrar.
- `SECURITY.md` y 4 pruebas de seguridad nuevas.

## 1.6.0
- **Seleccionar texto:** con `Shift+flechas`, arrastrando el mouse o con `Ctrl+A`. `Ctrl+C` / `Ctrl+X` copian y cortan al portapapeles de tu sistema.
- **Aceptar o rechazar los cambios de Claude** en cada archivo: `Alt+A` / `Alt+R`, o `/revisar`, `/aceptar` y `/rechazar` para todos.
- **Terminal integrada abajo:** `Ctrl+T` y `Ctrl+R` corren los comandos en un panel sin salir del IDE. `Alt+T` lo muestra u oculta, y `Ctrl+C` detiene el comando.
- **Buscar en todo el proyecto:** `Alt+F` o `/buscar`.
- **Mandar código a Claude:** selecciona y presiona `Ctrl+K`; se agrega como `[app.js:10-20]`.
- **`@archivo`** en el chat, con autocompletado.
- **Imágenes como etiqueta** `[Imagen 1]` dentro del texto: `Backspace` la quita.
- **`/copiar`** copia el último código que escribió Claude.
- **Rama de Git en la barra**, con el servidor (GitHub, Gitea, GitLab…) y commits por subir (↑) o por bajar (↓).
- **Aviso con sonido** cuando termina una respuesta larga.
- **Colores para Kotlin, Dart, C# y Lua.**
- **Pruebas automáticas:** `npm test`.

## 1.5.0
- **Imágenes:** `Alt+V` (o `/imagen`) pega una imagen o captura del portapapeles en el chat, y también puedes arrastrar un archivo de imagen a la terminal. Claude la ve y responde sobre ella.
- **Sin parpadeo:** la pantalla se dibuja de una sola vez y el cursor ya no parpadea mientras Claude trabaja.
- **Rueda del mouse:** desplaza el archivo sin mover el cursor; cualquier tecla te regresa a donde estabas.
- **`Alt+1…9`** salta directo a una pestaña.
- **`/resume` abre la carpeta del proyecto:** si la conversación empezó en un disco o carpeta grande, el explorador va directo a la carpeta donde trabajó Claude.

## 1.4.2
- **Arreglado:** el modo (Manual, Auto, Plan o Todo) y el modelo ahora se recuerdan al volver a abrir.
- **Arreglado:** `/actualizar` también detecta cuando la carpeta ya tiene una versión más nueva que la que está abierta (por ejemplo, después de un `git pull` a mano) y la carga sin cerrar. El aviso ⬆ aparece solo en menos de un minuto.

## 1.4.1
- **Arreglado:** con `/remote-control` encendido, los mensajes del IDE fallaban con *"That session is running in the background"*. Ahora el control remoto usa una copia de la conversación, y si el error vuelve a aparecer, el IDE reenvía el mensaje en una copia sin mostrar el error.

## 1.4.0
- **Control remoto sin salir del IDE:** `/remote-control` corre en segundo plano y te da el link. `/remote-off` lo apaga.
- **Mientras Claude trabaja:** palabra animada, tiempo, tokens en vivo y `Esc` para detener.
- **Mensajes en cola:** lo que escribas mientras trabaja se envía solo al terminar.
- **Modos Manual, Auto, Plan y Todo**, con ⇧Tab o `/modo`.
- **Barra de uso:** tu límite de 5 horas y el semanal.
- **Tokens y consejos:** lo que gasta cada respuesta, avisos cuando la conversación es larga y `/consejos`.
- **Skills:** `/skills` y marcadas con ★ en la lista de `/`.
- **Marcas de cambios:** barra verde junto a las líneas que cambió Claude y `+N −N` en cada edición.
- **Git en el explorador:** archivos modificados, nuevos y borrados.
- **Mouse:** clic en archivos, pestañas y código, y rueda para desplazar.
- **11 temas** y `/create-theme` para que Claude cree el tuyo.
- **RAM en la barra inferior** y `/rendimiento`.
- **Archivos grandes más fluidos:** caché del colorido de sintaxis.

## 1.3.0
- `/actualizar` se aplica sin cerrar: reinicio en caliente que conserva pestañas, cursor, cambios sin guardar y chat.
- `/tema` con vista previa en vivo.

## 1.2.x
- `/resume` agrupado por fecha, con buscador y sin duplicados.
- Soporte para Linux.
- La versión se ve en la barra superior y con `/version`.

## 1.1.0
- `/rewind`, selector de modelo y actualizaciones con `/actualizar`.

## 1.0.0
- Primera versión: explorador, editor y chat con Claude.
