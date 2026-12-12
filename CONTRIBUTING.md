# Cómo contribuir

¡Gracias por querer mejorar CLI Claude!

## Reglas del proyecto

1. **Cero dependencias.** Todo vive en `bin/cli-claude.js` y usa solo módulos de Node. Es lo que lo hace ligero; un PR que agregue dependencias no se aceptará.
2. **Rápido primero.** Cada cambio debe mantener la RAM cerca de 40 MB. Revísalo con `/rendimiento`.
3. **En español.** La interfaz y los mensajes están en español claro.
4. **Windows, macOS y Linux.** Si algo depende del sistema operativo, usa `IS_WIN` y prueba los dos caminos.

## Probar tus cambios

```bash
node --check bin/cli-claude.js            # que no tenga errores de sintaxis
node bin/cli-claude.js                    # abrirlo de verdad
CLI_CLAUDE_SNAPSHOT=1 node bin/cli-claude.js mi-carpeta   # dibuja una pantalla y sale (sirve para pruebas)
```

Variables útiles en el modo de prueba: `CLI_CLAUDE_SIZE=150x38`, `CLI_CLAUDE_OPEN=archivo`, `CLI_CLAUDE_FOCUS=chat|editor|tree`, `CLI_CLAUDE_INPUT=/`, `CLI_CLAUDE_CONFIG=ruta.json`.

## Temas

¿Hiciste un tema bonito con `/create-theme`? Cópialo de `~/.cli-claude.json` (`customThemes`) y propónlo en un PR dentro de `THEMES`.

## Reportar errores

Abre un issue con tu sistema operativo, tu terminal, la versión (`/version`) y los pasos para que ocurra.
