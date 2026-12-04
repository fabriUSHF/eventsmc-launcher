# EventsMC Studios

Sitio público: <https://fabriushf.github.io/eventsmc-launcher/>

Los eventos públicos se guardan en `public/data/events.json`. El sitio los vuelve a consultar cada 30 segundos y GitHub Pages los publica después de guardar un cambio.

## Administrar eventos

La gestión se hace en GitHub Actions, sin Firebase ni contraseñas guardadas en el sitio:

1. Inicia sesión en GitHub con la cuenta propietaria o una cuenta con permiso de escritura en este repositorio.
2. Abre <https://github.com/fabriUSHF/eventsmc-launcher/actions/workflows/pages.yml> y pulsa **Run workflow** en la rama `main`.
3. Elige **create** para un evento nuevo, **update** para editar o **delete** para eliminar. Al crear no hace falta el ID: se genera automáticamente y cualquier texto que haya en ese campo se ignora. Para editar o eliminar, copia el ID de [`public/data/events.json`](https://github.com/fabriUSHF/eventsmc-launcher/blob/main/public/data/events.json).
4. En **create**, completa título, descripción, fecha (`AAAA-MM-DD`, `AAAA MM DD` o `DD/MM/AAAA`), categoría y enlace HTTPS público de la imagen. En **update**, escribe solo los campos que quieras cambiar; deja la categoría en **sin-cambio** y los demás campos vacíos para conservarlos. El código del launcher es opcional.
5. Pulsa **Run workflow**. El proceso valida los campos, actualiza el JSON y publica el sitio. Al terminar, la web se actualiza automáticamente.

La dirección de Actions no está enlazada desde el sitio público. GitHub exige iniciar sesión y tener permiso de escritura para ejecutar el formulario; no hay una contraseña compartida ni un secreto en el código. Para dar acceso a otra persona, agrégala al repositorio con el permiso mínimo necesario. Todos los eventos del JSON son públicos, incluidos sus códigos e imágenes; no guardes datos privados ahí.

Las imágenes deben tener una URL HTTPS pública. Para usar una imagen del propio repositorio, súbela desde **Code → Add file → Upload files** a `public/images/events/` y luego pega su URL pública (por ejemplo, `https://fabriushf.github.io/eventsmc-launcher/images/events/mi-imagen.png`). No uses enlaces privados o temporales.

## Desarrollo local

Requiere Node.js 22 o superior:

```powershell
npm.cmd ci
npm.cmd run dev
npm.cmd run build
```

El despliegue de producción lo realiza `.github/workflows/pages.yml` tanto al actualizar `main` como al guardar eventos desde Actions.

## Launcher

El instalador conserva el enlace Dropbox del material recibido. No se proporcionó firma digital ni hash para verificarlo; no descargamos ni comprobamos el binario. El sitio no recomienda ignorar SmartScreen ni desactivar protecciones de Windows.
