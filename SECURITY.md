# Seguridad

## Reportar una vulnerabilidad

Si encuentras una falla de seguridad, **no abras un issue público**. Usa la pestaña **Security → Report a vulnerability** de este repositorio en GitHub (reporte privado). Incluye la versión (`/version`), tu sistema operativo y los pasos para reproducirla.

## Cómo protege CLI Claude tu equipo

- **Sin cuentas ni claves propias:** usa tu instalación de Claude Code y tu sesión. El proyecto no guarda credenciales ni envía datos a servidores propios.
- **Claude se lanza sin shell:** CLI Claude busca el ejecutable de `claude` y lo llama directo, así ningún nombre de carpeta, de sesión ni de modelo puede interpretarse como comando. Los modelos e ids de sesión se validan y nunca empiezan con `-`.
- **Texto neutralizado:** todo lo que se dibuja (archivos, nombres, respuestas de Claude, salida de la terminal) pasa por un filtro que quita los caracteres de control. Un archivo malicioso no puede mandar órdenes ocultas a tu terminal, como cambiar tu portapapeles.
- **Git seguro al abrir carpetas:** CLI Claude consulta Git para mostrar la rama y los cambios, siempre con `core.fsmonitor` desactivado, y si el `.git/config` del proyecto define filtros no pide el estado de los archivos.
- **Programas con ruta completa:** en Windows, `git`, `powershell`, `cloudflared` y lo demás se buscan solo en las carpetas del `PATH`, nunca en la carpeta abierta. Un `git.exe` falso dentro de un proyecto no se ejecuta.
- **Confianza por carpeta:** si un proyecto trae hooks, servidores MCP o permisos en `.claude/` o `.mcp.json`, no se envía nada a Claude hasta que escribas `/confiar`. Si esos ajustes cambian, vuelve a preguntar.
- **Archivos temporales privados:** las imágenes pegadas y el estado al actualizar van a una carpeta temporal propia (permisos `0700`) que se borra al cerrar.
- **Permisos de Claude visibles:** el modo (Manual, Auto, Plan o Todo) siempre se ve abajo del chat. **Todo** permite que Claude ejecute comandos sin preguntar: úsalo solo en proyectos en los que confíes.

## Lo que no puede proteger

- **Los comandos que tú corres** con `Ctrl+T` o `Ctrl+R` se ejecutan tal cual, como en cualquier terminal.
- **El acceso desde el celular por WiFi** (`/movil`) usa HTTP sin cifrar: úsalo solo en redes tuyas. En un equipo de trabajo, actívale el [modo empresa](docs/para-ti.md).
- **Las actualizaciones** (`/actualizar`) descargan el código de este repositorio con `git pull`. Instala CLI Claude solo desde una fuente en la que confíes.
