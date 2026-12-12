# Cambios

## 1.5.0
- **Imágenes:** `Alt+V` (o `/imagen`) pega una imagen o captura del portapapeles en el chat, y también puedes arrastrar un archivo de imagen a la terminal. Claude la ve y responde sobre ella.
- **Sin parpadeo:** la pantalla se dibuja de una sola vez y el cursor ya no parpadea mientras Claude trabaja.
- **Rueda del mouse como en VS Code:** desplaza el archivo sin mover el cursor; cualquier tecla te regresa a donde estabas.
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
